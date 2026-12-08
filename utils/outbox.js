// Durable queue of writes that have not reached the server yet.
//
// Every change is stored on the device before it is sent, and leaves the queue
// only after the server confirms it. A change the server refuses is kept, so a
// bad connection or a bug cannot silently lose a diary.
//
// An op is { type, id, ... }; see KINDS for the types.
import { upsertById, removeWhere } from './localEdits.js';

const KINDS = {
  upsertLog: 'log', deleteLog: 'log',
  upsertExpense: 'expense', deleteExpense: 'expense',
  upsertGoods: 'goods', deleteGoods: 'goods',
  logLinks: 'logLinks', // the goods worn at one match
  goodsLinks: 'goodsLinks', // the matches one goods item was worn to
  upsertCharacter: 'character', // the whole closet, one row per user
};

const keyOf = (op) => `${KINDS[op.type]}:${op.id}`;

// Postgres rejected this particular row (bad data, broken reference, no
// permission). Later ops may still go through, so do not hold them up. Anything
// else (offline, timeout, expired session) stops the flush until next time.
const isRowRejection = (error) => /^(22|23|42)/.test(error?.code || '');

// Adds an op, folding it into what is already waiting for the same entity.
export function addOp(queue, op) {
  let next = queue;
  // A delete cascades on the server, so waiting writes that point at the
  // deleted row could never succeed.
  if (op.type === 'deleteLog') {
    next = next
      .filter((o) => !(o.type === 'upsertExpense' && o.item.matchId === op.id))
      .filter((o) => !(o.type === 'logLinks' && o.id === op.id))
      .map((o) => (o.type === 'goodsLinks' ? { ...o, logIds: o.logIds.filter((id) => id !== op.id) } : o));
  }
  if (op.type === 'deleteGoods') {
    next = next
      .filter((o) => !(o.type === 'goodsLinks' && o.id === op.id))
      .map((o) => {
        if (o.type === 'logLinks') return { ...o, goodsIds: o.goodsIds.filter((id) => id !== op.id) };
        if (o.type === 'upsertExpense' && o.item.goodsId === op.id) return { ...o, item: { ...o.item, goodsId: null } };
        return o;
      });
  }
  const at = next.findIndex((o) => keyOf(o) === keyOf(op));
  // An edit of a waiting upsert keeps its place: later ops may depend on it.
  if (at >= 0 && next[at].type === op.type && op.type.startsWith('upsert')) {
    return next.map((o, i) => (i === at ? op : o));
  }
  return [...next.filter((_, i) => i !== at), op];
}

// Shows waiting changes on top of a list read from the server or the cache.
export function applyOps(name, rows, ops) {
  return ops.reduce((list, op) => {
    if (name === 'logs') {
      if (op.type === 'upsertLog') return upsertById(op.item)(list);
      if (op.type === 'deleteLog') return removeWhere((row) => row.id === op.id)(list);
    }
    if (name === 'expenses') {
      if (op.type === 'upsertExpense') return upsertById(op.item)(list);
      if (op.type === 'deleteExpense') return removeWhere((row) => row.id === op.id)(list);
      if (op.type === 'deleteLog') return removeWhere((row) => row.matchId === op.id)(list);
    }
    if (name === 'goods') {
      if (op.type === 'upsertGoods') {
        const { id, name: title, category, photoUrl } = op.item;
        return upsertById({ id, name: title, category, photo_url: photoUrl })(list);
      }
      if (op.type === 'deleteGoods') return removeWhere((row) => row.id === op.id)(list);
    }
    if (name === 'links') {
      if (op.type === 'logLinks') {
        return [...list.filter((row) => row.diary_log_id !== op.id), ...op.goodsIds.map((goodsId) => ({ goods_id: goodsId, diary_log_id: op.id }))];
      }
      if (op.type === 'goodsLinks') {
        return [...list.filter((row) => row.goods_id !== op.id), ...op.logIds.map((logId) => ({ goods_id: op.id, diary_log_id: logId }))];
      }
      if (op.type === 'deleteLog') return removeWhere((row) => row.diary_log_id === op.id)(list);
      if (op.type === 'deleteGoods') return removeWhere((row) => row.goods_id === op.id)(list);
    }
    return list;
  }, rows);
}

// load/save persist the queue; send(op) must throw unless the server accepted it.
export function createOutbox({ load, save, send }) {
  let queue = [];
  let stopped = false;
  let running = null;
  let again = false;

  const ready = Promise.resolve()
    .then(load)
    .then((stored) => {
      // Anything added while loading goes after what was already stored.
      if (Array.isArray(stored)) queue = queue.reduce(addOp, stored);
    })
    .catch(() => {});

  // Writes are chained so an older snapshot can never land after a newer one.
  let saving = Promise.resolve();
  const persist = () => {
    saving = saving.then(() => save(queue)).catch(() => {});
    return saving;
  };

  async function drain() {
    await ready;
    do {
      again = false;
      const tried = new Set();
      for (;;) {
        if (stopped) return;
        const op = queue.find((o) => !tried.has(o));
        if (!op) break;
        tried.add(op);
        try {
          await send(op);
        } catch (error) {
          console.warn(`[outbox] ${op.type} ${op.id} 대기:`, error?.message);
          if (isRowRejection(error)) continue;
          return;
        }
        if (stopped) return;
        // By identity: a newer edit made while sending must stay queued.
        queue = queue.filter((o) => o !== op);
        await persist();
      }
    } while (again);
  }

  const flush = () => {
    if (running) {
      again = true;
      return running;
    }
    running = drain().finally(() => { running = null; });
    return running;
  };

  return {
    ready,
    flush,
    pending: () => queue,
    // Resolves once the ops are on the device; sending carries on by itself.
    // An edit made just before stop() is still stored.
    async push(...ops) {
      if (stopped) return;
      await ready;
      queue = ops.reduce(addOp, queue);
      await persist();
      void flush();
    },
    // No more sending. Resolves once storage writes already queued are done.
    async stop() {
      stopped = true;
      await ready;
      await saving;
    },
  };
}

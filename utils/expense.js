export const MAX_AMOUNT = 10000000;
export const MAX_MEMO = 30;

// What an amount field holds after typing: digits only. Going over the limit
// keeps what was there and says why.
export function amountInput(text, previous, alert) {
  const digits = text.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '');
  if (Number(digits) <= MAX_AMOUNT) return digits;
  alert('금액을 확인해 주세요', '한 번에 1,000만원까지 적을 수 있어요.');
  return previous;
}

// The expense a filled-in form stands for. A linked match decides the date and
// title; without one, `date` from the form is used. An edit keeps everything
// the form does not show (which goods the spending was for, the saved title).
export function expenseFromForm({ editing, log, matchId, date, category, amount, memo, newId }) {
  const sameMatch = editing && (editing.matchId || '') === (matchId || '');
  return {
    id: editing ? editing.id : newId,
    matchId: matchId || null,
    matchTitle: log ? `${log.homeTeam} VS ${log.awayTeam}` : (sameMatch && editing.matchTitle) || 'K리그 직관',
    date: log ? log.date : date,
    category,
    amount: parseInt(amount, 10),
    memo: memo.trim(),
    goodsId: editing?.goodsId || null,
  };
}

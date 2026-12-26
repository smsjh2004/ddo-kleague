// Pick a club, press the matches you went to, keep the card. Nothing leaves the phone.
import { countUp, seasonOf, shortOf, TEAMS, verdict, YEAR } from './count.js';
import { drawCard, drawStand, inkOn } from './card.js';

const $ = (id) => document.getElementById(id);
const DAYS = '일월화수목금토';
const SAVED = `recap-${YEAR}`;

let games = null;
let team = null;
let season = [];
let picked = new Set();
let file = null;

// Some browsers inside other apps have no storage; the page then simply forgets.
function recall(id) {
  try { return new Set(JSON.parse(localStorage.getItem(SAVED))?.[id] ?? []); } catch { return new Set(); }
}
function remember() {
  try { localStorage.setItem(SAVED, JSON.stringify({ ...JSON.parse(localStorage.getItem(SAVED)), [team]: [...picked] })); } catch { /* see recall */ }
}

const make = (tag, className, words) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (words !== undefined) el.textContent = words;
  return el;
};

for (const division of [1, 2]) {
  const clubs = Object.entries(TEAMS).filter(([, t]) => t[4] === division).sort((a, b) => a[1][1].localeCompare(b[1][1], 'ko'));
  $(`k${division}`).append(...clubs.map(([id, [name, short, a, b]]) => {
    const link = make('a', '', short);
    link.href = `#${id}`;
    link.setAttribute('aria-label', name);
    link.style.setProperty('--a', a);
    link.style.setProperty('--b', b);
    return link;
  }));
}

function tally() {
  const canvas = $('stand');
  const [w, h] = [canvas.clientWidth, canvas.clientHeight];
  const sharp = Math.min(3, window.devicePixelRatio || 1);
  [canvas.width, canvas.height] = [w * sharp, h * sharp];
  const c = canvas.getContext('2d');
  c.scale(sharp, sharp);
  const ground = TEAMS[team][2];
  drawStand(c, season, picked, { x: 0, y: 0, w, h, rows: w > 700 ? 2 : 3, ground, ink: inkOn(ground) });
  $('make').disabled = picked.size === 0;
  $('make').textContent = picked.size ? `${picked.size}경기 결산 보기` : '직관한 경기를 눌러요';
  const home = season.filter((g) => g.atHome);
  $('allHome').textContent = home.every((g) => picked.has(g.id)) ? '홈경기 모두 빼기' : '홈경기 모두 고르기';
}

function press(button, g) {
  if (picked.has(g.id)) picked.delete(g.id); else picked.add(g.id);
  button.setAttribute('aria-pressed', picked.has(g.id));
  remember();
  tally();
}

function listMatches() {
  const months = Map.groupBy ? Map.groupBy(season, (g) => g.date.slice(5, 7)) : season.reduce((m, g) => m.set(g.date.slice(5, 7), [...(m.get(g.date.slice(5, 7)) ?? []), g]), new Map());
  $('months').replaceChildren(...[...months].map(([month, list]) => {
    const part = make('section');
    part.append(make('h3', '', `${Number(month)}월`));
    part.append(...list.map((g) => {
      const button = make('button', 'match');
      button.type = 'button';
      button.dataset.id = g.id;
      button.setAttribute('aria-pressed', picked.has(g.id));
      const day = make('span', 'day', String(Number(g.date.slice(8))));
      day.append(make('small', '', DAYS[new Date(`${g.date}T00:00:00`).getDay()]));
      const what = make('span', 'what');
      what.append(make('b', '', `${shortOf(g.home)} ${g.homeScore} : ${g.awayScore} ${shortOf(g.away)}`), make('small', '', g.stadium));
      button.append(day, what, make('span', 'tick'));
      button.onclick = () => press(button, g);
      return button;
    }));
    return part;
  }));
}

$('allHome').onclick = () => {
  const home = season.filter((g) => g.atHome);
  const out = home.every((g) => picked.has(g.id));
  for (const g of home) if (out) picked.delete(g.id); else picked.add(g.id);
  for (const b of $('months').querySelectorAll('.match')) b.setAttribute('aria-pressed', picked.has(Number(b.dataset.id)));
  remember();
  tally();
};
$('make').onclick = () => { location.hash = `${team}/card`; };
$('again').onclick = () => { location.hash = team; };

async function showCard() {
  const sum = countUp(season, picked);
  const mine = team;
  $('picture').removeAttribute('src');
  file = null;
  $('share').hidden = true;
  $('save').disabled = true;
  const canvas = await drawCard({ name: TEAMS[team][0], colour: TEAMS[team][2] }, season, picked, sum);
  const blob = await new Promise((done) => { canvas.toBlob(done, 'image/png'); });
  if (mine !== team || !location.hash.endsWith('/card')) return;
  file = new File([blob], `또직관-${YEAR}-직관결산.png`, { type: 'image/png' });
  // A data address, because a long press inside Instagram or KakaoTalk cannot save a blob one.
  $('picture').src = canvas.toDataURL('image/png');
  $('picture').alt = `${verdict(sum).join(' ')}. 직관 ${sum.games}번, ${sum.wins}승 ${sum.draws}무 ${sum.losses}패, 승률 ${sum.rate}%`;
  $('share').hidden = !navigator.canShare?.({ files: [file] });
  $('save').disabled = false;
}

$('share').onclick = () => {
  navigator.share({ files: [file], text: '내 2026 직관 결산\nhttps://ddojik.com/recap/' }).catch(() => { /* closed without sharing */ });
};
$('save').onclick = () => {
  const link = make('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
};

async function route() {
  const [id, view] = location.hash.slice(1).split('/');
  const known = Object.hasOwn(TEAMS, id);
  if (known && !games) {
    document.body.dataset.view = 'wait';
    try {
      const answer = await fetch('../schedule.json');
      if (!answer.ok) throw new Error(answer.status);
      ({ games } = await answer.json());
    } catch {
      document.body.dataset.view = 'fail';
      return;
    }
    route();
    return;
  }
  if (!known) { team = null; document.body.dataset.view = 'clubs'; window.scrollTo(0, 0); return; }
  const fresh = team !== id;
  if (fresh) {
    team = id;
    season = seasonOf(games, TEAMS[id][0]);
    const kept = recall(id);
    picked = new Set(season.filter((g) => kept.has(g.id)).map((g) => g.id));
    listMatches();
    document.documentElement.style.setProperty('--team', TEAMS[id][2]);
    document.documentElement.style.setProperty('--ink', inkOn(TEAMS[id][2]));
    $('club').textContent = TEAMS[id][0];
  }
  const card = view === 'card' && picked.size > 0;
  document.body.dataset.view = card ? 'card' : 'matches';
  if (card || fresh) window.scrollTo(0, 0);
  if (card) showCard(); else tally();
}

$('retry').onclick = route;
window.addEventListener('hashchange', route);
window.addEventListener('resize', () => { if (document.body.dataset.view === 'matches') tally(); });
document.fonts?.ready.then(() => { if (document.body.dataset.view === 'matches') tally(); });
route();

// Google Play foldable and tablet screenshots. The app is portrait-only, so each
// slide shows the phone captures in phone frames on a wider canvas.
// Tablet slides are 2560x1440 (16:9), valid for both the 7-inch and 10-inch slots.
// Foldable slides cover the required 1:1 unfolded, 4:3 unfolded and 10:16 folded shots.
// Run: node store/graphics/largescreens.mjs
import { writeFileSync, mkdtempSync, copyFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const NAVY = "#0B1F45", CREAM = "#F6F3EC", ORANGE = "#F26A21", YELLOW = "#FFD23F";

const C = {
  ticket: { tag: "직관 일지", title: ["직관의 순간을", "<em>티켓처럼</em> 모아요"], sub: "스코어, 구장, 별점에 사진 한 장까지" },
  deco: { tag: "다꾸 카드 · 캐릭터", title: ["스티커 붙이고", "<em>내 캐릭터</em> 꾸미기"], sub: "직관할수록 쌓이는 포인트로 꾸며요" },
  ana: { tag: "직관 분석", title: ["나는 <em>승리요정</em>일까?", "승률과 도장깨기"], sub: "구장별 승률, 원정 구장 빙고까지" },
  plan: { tag: "일정 · 지출", title: ["경기 일정부터", "<em>직관 지출</em>까지"], sub: "캘린더와 가계부를 한 앱에서" },
  hero: { tag: "또직관", title: ["K리그 직관,", "<em>또</em> 기록해요"], sub: "나만의 직관 일지" },
};

// layout "side": headline on the left, phones on the right. "top": headline above, phones below.
const sets = {
  tablet: [
    { w: 2560, h: 1440, layout: "side", shots: ["diary-ticket", "detail"], ...C.ticket },
    { w: 2560, h: 1440, layout: "side", shots: ["sticker", "closet"], ...C.deco },
    { w: 2560, h: 1440, layout: "side", shots: ["ana", "bingo"], ...C.ana },
    { w: 2560, h: 1440, layout: "side", shots: ["cal", "wal"], ...C.plan },
  ],
  foldable: [
    { w: 2160, h: 2160, layout: "top", shots: ["diary-ticket", "detail"], ...C.ticket, name: "unfolded-1x1" },
    { w: 2400, h: 1800, layout: "side", shots: ["sticker", "closet"], ...C.deco, name: "unfolded-4x3" },
    { w: 1200, h: 1920, layout: "top", shots: ["diary-ticket"], ...C.hero, name: "folded-10x16" },
    { w: 2400, h: 1800, layout: "side", shots: ["ana", "bingo"], ...C.ana, name: "unfolded-4x3-ana" },
    { w: 2160, h: 2160, layout: "top", shots: ["cal", "wal"], ...C.plan, name: "unfolded-1x1-plan" },
  ],
};

const phone = (shot, x, y, sw, dark) => {
  const sh = Math.round(sw * 2400 / 1080), b = Math.round(sw * 24 / 740);
  const r = Math.round(sw * 112 / 740), ri = Math.round(sw * 90 / 740), cam = Math.round(sw * 28 / 740);
  return `<div style="position:absolute;left:${x}px;top:${y}px;padding:${b}px;border-radius:${r}px;
    background:linear-gradient(145deg,#2b2f36,#0d0f12);
    box-shadow:0 0 0 ${Math.max(2, Math.round(b / 6))}px #3a3f47 inset,0 ${Math.round(sw / 15)}px ${Math.round(sw / 8)}px rgba(0,0,0,${dark ? ".45" : ".22"}),0 14px 30px rgba(0,0,0,.2)">
    <div style="width:${sw}px;height:${sh}px;border-radius:${ri}px;overflow:hidden;position:relative;background:#fff">
      <img src="${shot}.png" style="display:block;width:${sw}px;height:${sh}px">
      <div style="position:absolute;top:${Math.round(cam * .93)}px;left:50%;width:${cam}px;height:${cam}px;margin-left:-${cam / 2}px;border-radius:50%;background:#0b0c0e;box-shadow:0 0 0 3px #1c1f24"></div>
    </div></div>`;
};

const page = (s, i) => {
  const { w: W, h: H } = s;
  const dark = i % 2 === 0;
  const bg = dark ? NAVY : CREAM, ink = dark ? "#FFFFFF" : NAVY;
  const accent = dark ? YELLOW : ORANGE, soft = dark ? "rgba(255,255,255,.72)" : "rgba(11,31,69,.66)";
  const side = s.layout === "side";
  // Type scale follows the short side of the canvas.
  const u = Math.min(W, H) / 1080 * (side ? 0.95 : 0.8);
  const h1 = Math.round(78 * u), tag = Math.round(30 * u), sub = Math.round(34 * u);

  let phones = "", head;
  if (side) {
    const textW = Math.round(W * 0.45);
    head = `<div class="head" style="left:${Math.round(W * 0.07)}px;width:${textW}px;top:50%;transform:translateY(-50%);text-align:left">`;
    const area = W - Math.round(W * 0.07) - textW, n = s.shots.length;
    // Frame width is screen width plus two bezels; keep every phone inside the canvas.
    const sw = Math.round(Math.min((area * 0.94) / (n * (1 + 48 / 740) + (n - 1) * 0.14), H * 0.42));
    const gap = Math.round(sw * 0.14), total = n * (sw + 2 * sw * 24 / 740) + (n - 1) * gap;
    const x0 = Math.round(W * 0.07 + textW + (area - total) / 2);
    s.shots.forEach((shot, k) => {
      phones += phone(shot, Math.round(x0 + k * (sw + 2 * sw * 24 / 740 + gap)), Math.round(H * (0.1 + k * 0.08)), sw, dark);
    });
  } else {
    head = `<div class="head" style="left:0;right:0;top:${Math.round(H * 0.055)}px;text-align:center">`;
    const n = s.shots.length;
    const sw = Math.round(n === 1 ? W * 0.62 : Math.min(W * 0.34, H * 0.36));
    const gap = Math.round(sw * 0.16), fw = sw + 2 * sw * 24 / 740, total = n * fw + (n - 1) * gap;
    // Phones start below the headline block: tag, two title lines, subtitle, then a margin.
    const top = Math.round(H * 0.055 + 50 * u + 30 * u + h1 * 1.22 * 2 + 22 * u + sub * 1.5 + 70 * u);
    s.shots.forEach((shot, k) => {
      phones += phone(shot, Math.round((W - total) / 2 + k * (fw + gap)), top + (n > 1 && k === 1 ? Math.round(H * 0.04) : 0), sw, dark);
    });
  }

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  * { margin: 0; box-sizing: border-box; }
  body { width: ${W}px; height: ${H}px; overflow: hidden; position: relative; background: ${bg};
    font-family: "Malgun Gothic", sans-serif; color: ${ink}; }
  .ring { position: absolute; border-radius: 50%; border: ${Math.round(3 * u)}px solid ${ink}; opacity: .06; }
  .head { position: absolute; }
  .tag { display: inline-block; padding: ${Math.round(10 * u)}px ${Math.round(26 * u)}px; border-radius: 999px; font-size: ${tag}px;
    font-weight: 700; letter-spacing: 1px; color: ${dark ? NAVY : "#fff"}; background: ${accent}; }
  h1 { white-space: nowrap; margin-top: ${Math.round(30 * u)}px; font-size: ${h1}px; line-height: 1.22; font-weight: 700; letter-spacing: ${(-2.5 * u).toFixed(1)}px; }
  h1 em { font-style: normal; color: ${accent}; }
  p { margin-top: ${Math.round(22 * u)}px; font-size: ${sub}px; color: ${soft}; letter-spacing: -1px; }
</style></head><body>
  <div class="ring" style="width:${Math.round(H * 0.9)}px;height:${Math.round(H * 0.9)}px;left:${Math.round(W * 0.55)}px;top:${Math.round(H * 0.45)}px"></div>
  <div class="ring" style="width:${Math.round(H * 0.35)}px;height:${Math.round(H * 0.35)}px;left:${Math.round(W * 0.04)}px;top:${Math.round(H * 0.78)}px"></div>
  ${head}
    <span class="tag">${s.tag}</span>
    <h1>${s.title.join("<br>")}</h1>
    <p>${s.sub}</p>
  </div>
  ${phones}
</body></html>`;
};

const tmp = mkdtempSync(join(tmpdir(), "ddo-large-"));
for (const [set, slides] of Object.entries(sets)) {
  const out = join(HERE, set);
  mkdirSync(out, { recursive: true });
  slides.forEach((s, i) => {
    for (const shot of s.shots) copyFileSync(join(HERE, "screens", `${shot}.png`), join(tmp, `${shot}.png`));
    const html = join(tmp, `${set}${i}.html`);
    writeFileSync(html, page(s, i));
    const file = join(out, `${String(i + 1).padStart(2, "0")}-${s.name ?? s.shots[0]}.png`);
    execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${join(tmp, "profile")}`,
      `--window-size=${s.w},${s.h}`, "--force-device-scale-factor=1", "--virtual-time-budget=3000",
      `--screenshot=${file}`, "file:///" + html.replace(/\\/g, "/")], { stdio: "ignore" });
    console.log("wrote", file);
  });
}

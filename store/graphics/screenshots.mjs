// Google Play phone screenshots: 7 slides, 1080x1920 (9:16), each with a
// headline and the app screen inside a phone frame. Renders with headless Chrome.
// Run: node store/graphics/screenshots.mjs
// App Store (6.9 inch, 1290x2796): node store/graphics/screenshots.mjs ios
//   Real iPhone captures go in screens-ios/<shot>.png and are used as they are.
//   Until then the Android screen stands in, with its status bar covered.
import { writeFileSync, mkdtempSync, copyFileSync, mkdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const IOS = process.argv[2] === "ios";
const OUT = join(HERE, IOS ? "screenshots-ios" : "screenshots");
const NAVY = "#0B1F45", CREAM = "#F6F3EC", ORANGE = "#F26A21", YELLOW = "#FFD23F";

// Order is the order shown in the store: the strongest screens come first.
const slides = [
  { shot: "diary-ticket", tag: "직관 일지", title: ["직관의 순간을", "<em>티켓처럼</em> 모아요"], sub: "스코어, 구장, 별점까지 한 장에 담아요" },
  { shot: "detail", tag: "사진 일지", title: ["그날의 직관,", "<em>사진 한 장</em>으로"], sub: "사진과 한 줄 후기로 남기는 나만의 기록" },
  { shot: "closet", tag: "캐릭터", title: ["직관할수록", "<em>자라는</em> 내 캐릭터"], sub: "포인트로 유니폼과 마킹을 꾸며요" },
  { shot: "ana", tag: "직관 분석", title: ["나는 <em>승리요정</em>일까?", "직관 승률 분석"], sub: "홈, 원정, 날씨, 구장별 승률까지" },
  { shot: "bingo", tag: "도장깨기", title: ["원정 구장", "<em>도장깨기</em>"], sub: "다녀온 구장에 도장 쾅, 빙고를 채워요" },
  { shot: "cal", tag: "경기 일정", title: ["내 팀 경기 일정,", "<em>캘린더</em>로 한눈에"], sub: "직관한 날은 초록색으로 표시돼요" },
  { shot: "wal", tag: "직관 지출", title: ["직관에 쓴 돈도", "<em>깔끔하게</em> 정리"], sub: "티켓, 식음료, 굿즈를 항목별로 모아 봐요" },
];

const W = 1080, H = IOS ? 2341 : 1920;
const ZOOM = IOS ? 1290 / W : 1;
const PIXELS = IOS ? "1290,2796" : `${W},${H}`;
const iphone = (shot) => join(HERE, "screens-ios", `${shot}.png`);
// These Android screens show a match we keep out of promotion: iPhone captures only.
const IPHONE_ONLY = ["diary-ticket", "detail", "ana"];
// Phone: screen 740 wide keeps the 1080x2400 ratio; it runs off the bottom edge.
const SW = IOS ? 860 : 740, SH = Math.round(SW * 2400 / 1080), BEZEL = 24, PHONE_TOP = 540;

const iosTop = (shot) => existsSync(iphone(shot)) ? "" : `<div class="bar"><span>9:41</span>
  <svg width="112" height="32" viewBox="0 0 112 32"><path d="M0 20h6v8H0zM9 15h6v13H9zM18 10h6v18h-6zM27 4h6v24h-6z"/>
  <rect x="55" y="6" width="48" height="22" rx="7" fill="none" stroke="#000" stroke-width="2.5" opacity=".5"/><rect x="59" y="10" width="40" height="14" rx="4"/><path d="M106 13v8c3-1 3-7 0-8z" opacity=".5"/></svg></div><div class="island"></div>`;

const page = (s, i) => {
  const dark = i % 2 === 0;
  const bg = dark ? NAVY : CREAM, ink = dark ? "#FFFFFF" : NAVY;
  const accent = dark ? YELLOW : ORANGE, soft = dark ? "rgba(255,255,255,.72)" : "rgba(11,31,69,.66)";
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  * { margin: 0; box-sizing: border-box; }
  html { zoom: ${ZOOM}; }
  body { width: ${W}px; height: ${H}px; overflow: hidden; position: relative; background: ${bg};
    font-family: "Malgun Gothic", sans-serif; color: ${ink}; }
  .ring { position: absolute; border-radius: 50%; border: 3px solid ${ink}; opacity: .06; }
  .head { position: absolute; top: 104px; left: 0; right: 0; text-align: center; }
  .tag { display: inline-block; padding: 10px 26px; border-radius: 999px; font-size: 30px; font-weight: 700;
    letter-spacing: 1px; color: ${dark ? NAVY : "#fff"}; background: ${accent}; }
  h1 { margin-top: 30px; font-size: 78px; line-height: 1.22; font-weight: 700; letter-spacing: -2.5px; }
  h1 em { font-style: normal; color: ${accent}; }
  p { margin-top: 22px; font-size: 34px; color: ${soft}; letter-spacing: -1px; }
  .phone { position: absolute; left: ${(W - SW) / 2 - BEZEL}px; top: ${PHONE_TOP}px; padding: ${BEZEL}px;
    border-radius: 112px; background: linear-gradient(145deg, #2b2f36, #0d0f12);
    box-shadow: 0 0 0 4px #3a3f47 inset, 0 50px 90px rgba(0,0,0,${dark ? ".45" : ".22"}), 0 14px 30px rgba(0,0,0,.2); }
  .screen { width: ${SW}px; height: ${IOS && existsSync(iphone(s.shot)) ? "auto" : `${SH}px`}; border-radius: 90px; overflow: hidden; position: relative; background: #fff; }
  .screen img { display: block; width: ${SW}px; height: ${IOS && existsSync(iphone(s.shot)) ? "auto" : `${SH}px`}; }
  .cam { position: absolute; top: 26px; left: 50%; width: 28px; height: 28px; margin-left: -14px;
    border-radius: 50%; background: #0b0c0e; box-shadow: 0 0 0 3px #1c1f24; }
  .bar { position: absolute; inset: 0 0 auto; height: 92px; background: #fff; color: #000; display: flex;
    justify-content: space-between; padding: 30px 62px 0 78px; font: 600 32px/1 Arial, sans-serif; }
  .island { position: absolute; top: 22px; left: 50%; width: 236px; height: 62px; margin-left: -118px; border-radius: 31px; background: #000; }
</style></head><body>
  <div class="ring" style="width:1300px;height:1300px;left:-110px;top:1180px"></div>
  <div class="ring" style="width:520px;height:520px;left:280px;top:1570px"></div>
  <div class="head">
    <span class="tag">${s.tag}</span>
    <h1>${s.title.join("<br>")}</h1>
    <p>${s.sub}</p>
  </div>
  <div class="phone"><div class="screen"><img src="${s.shot}.png">${IOS ? iosTop(s.shot) : `<div class="cam"></div>`}</div></div>
</body></html>`;
};

mkdirSync(OUT, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "ddo-shots-"));
slides.filter((s) => !IOS || existsSync(iphone(s.shot)) || !IPHONE_ONLY.includes(s.shot)).forEach((s, i) => {
  copyFileSync(IOS && existsSync(iphone(s.shot)) ? iphone(s.shot) : join(HERE, "screens", `${s.shot}.png`), join(tmp, `${s.shot}.png`));
  const html = join(tmp, `s${i}.html`);
  writeFileSync(html, page(s, i));
  const out = join(OUT, `${String(i + 1).padStart(2, "0")}-${s.shot}.png`);
  execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${join(tmp, "profile")}`,
    `--window-size=${PIXELS}`, "--force-device-scale-factor=1", "--virtual-time-budget=3000",
    `--screenshot=${out}`, "file:///" + html.replace(/\\/g, "/")], { stdio: "ignore" });
  // App Store Connect refuses pictures with transparency.
  if (IOS) {
    const flat = join(tmp, "flat.png");
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", out, "-pix_fmt", "rgb24", "-update", "1", flat]);
    copyFileSync(flat, out);
  }
  console.log("wrote", out);
});

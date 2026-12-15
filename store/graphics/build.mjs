// Store graphics for Google Play: the 1024x500 feature graphic and the
// 512x512 app icon. Renders with headless Chrome, like the icon export.
// Run: node store/graphics/build.mjs
import { writeFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { FULL, NAVY } from "../../design-mockups/logo/export-icons.mjs";
import { characterSvg } from "../../utils/characterArt.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const YELLOW = "#FFD23F";

const crew = [
  { animal: "bear", jersey: { colors: ["#D7263D", "#111111"], pattern: "stripes" }, mood: "idle", scarf: ["#D7263D", "#FFFFFF"] },
  { animal: "tiger", jersey: { colors: ["#1E4E9C", "#F6C343"], pattern: "solid" }, mood: "win", hat: ["#1E4E9C", "#F6C343"], marking: { name: "", number: "10" } },
  { animal: "seal", jersey: { colors: ["#59A8E8", "#FFFFFF"], pattern: "hoops" }, mood: "idle" },
].map((c, i) => characterSvg({ ...c, idPrefix: `f${i}` }));

const charImg = (svg, cls) =>
  `<img class="${cls}" src="data:image/svg+xml;base64,${Buffer.from(svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"').replace('xmlns="http://www.w3.org/2000/svg" xmlns="http://www.w3.org/2000/svg"', 'xmlns="http://www.w3.org/2000/svg"')).toString("base64")}">`;

const feature = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  * { margin: 0; box-sizing: border-box; }
  body { width: 1024px; height: 500px; overflow: hidden; background: ${NAVY};
    font-family: "Malgun Gothic", "Apple SD Gothic Neo", sans-serif; position: relative; }
  .pitch { position: absolute; inset: 0; opacity: .07;
    background: radial-gradient(circle at 760px 250px, transparent 118px, #fff 119px, #fff 123px, transparent 124px),
                linear-gradient(90deg, transparent 758px, #fff 758px, #fff 762px, transparent 762px); }
  .glow { position: absolute; width: 560px; height: 560px; right: -40px; top: -30px; border-radius: 50%;
    background: radial-gradient(circle, rgba(255,210,63,.18), transparent 65%); }
  .copy { position: absolute; left: 72px; top: 50%; transform: translateY(-50%); }
  .logo { width: 132px; height: 132px; border-radius: 30px; display: block; margin-bottom: 26px;
    box-shadow: 0 10px 30px rgba(0,0,0,.35); }
  h1 { color: #fff; font-size: 76px; font-weight: 900; letter-spacing: -2px; line-height: 1; }
  p { color: ${YELLOW}; font-size: 30px; font-weight: 700; margin-top: 18px; letter-spacing: -.5px; }
  .c { position: absolute; bottom: 20px; }
  .c1 { width: 205px; left: 488px; bottom: 40px; transform: rotate(-5deg); }
  .c2 { width: 270px; left: 640px; bottom: 22px; z-index: 2; }
  .c3 { width: 175px; left: 838px; bottom: 58px; transform: rotate(6deg); }
</style></head><body>
  <div class="glow"></div><div class="pitch"></div>
  <div class="copy">
    <img class="logo" src="data:image/svg+xml;base64,${Buffer.from(FULL).toString("base64")}">
    <h1>또직관</h1>
    <p>K리그 직관을 티켓처럼 남겨요</p>
  </div>
  ${charImg(crew[0], "c c1")}${charImg(crew[2], "c c3")}${charImg(crew[1], "c c2")}
</body></html>`;

const icon = `<!DOCTYPE html><html><body style="margin:0;width:512px;height:512px;overflow:hidden">
<img style="display:block;width:512px;height:512px" src="data:image/svg+xml;base64,${Buffer.from(FULL).toString("base64")}"></body></html>`;

const tmp = mkdtempSync(join(tmpdir(), "ddo-store-"));
for (const [name, html, w, h] of [["feature-graphic.png", feature, 1024, 500], ["icon-512.png", icon, 512, 512]]) {
  const page = join(tmp, name + ".html");
  writeFileSync(page, html);
  const out = join(HERE, name);
  execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${join(tmp, "profile")}`,
    `--window-size=${w},${h}`, "--force-device-scale-factor=1", "--virtual-time-budget=5000",
    `--screenshot=${out}`, "file:///" + page.replace(/\\/g, "/")], { stdio: "ignore" });
  console.log("wrote", out);
}

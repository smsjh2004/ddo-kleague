// Character drawings for the home page (docs/home). Run: node store/graphics/home-characters.mjs
import { writeFileSync } from "node:fs";
import { characterSvg, characterBackSvg } from "../../utils/characterArt.js";

const W = "#FFFFFF";
const crew = {
  tiger: { jersey: { colors: ["#0B1F45", W], pattern: "solid" }, mood: "win", number: "10" },
  eagle: { jersey: { colors: ["#D7263D", W], pattern: "solid" }, number: "7" },
  seal: { jersey: { colors: ["#59A8E8", W], pattern: "hoops" }, number: "9" },
  magpie: { jersey: { colors: ["#111111", W], pattern: "solid" }, number: "12" },
  squirrel: { jersey: { colors: ["#2E8B57", W], pattern: "solid" }, scarf: ["#2E8B57", W], number: "26" },
  dragon: { jersey: { colors: ["#1E4E9C", W], pattern: "sash" }, mood: "win", number: "11" },
  bear: { jersey: { colors: ["#D7263D", "#111111"], pattern: "stripes" }, scarf: ["#D7263D", W], number: "1" },
  hedgehog: { jersey: { colors: ["#6B3FA0", W], pattern: "solid" }, number: "3" },
  leopard: { jersey: { colors: ["#E8590C", W], pattern: "solid" }, number: "17" },
};
for (const [animal, { number, ...look }] of Object.entries(crew)) {
  const o = { animal, mood: "idle", ...look, marking: { name: "또직관", number } };
  writeFileSync(`docs/home/${animal}.svg`, characterSvg({ ...o, idPrefix: animal }));
  writeFileSync(`docs/home/${animal}-back.svg`, characterBackSvg({ ...o, idPrefix: `${animal}b` }));
}

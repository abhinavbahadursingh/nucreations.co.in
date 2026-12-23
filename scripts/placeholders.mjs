// Lists brand details in src/config/site.ts that are still null.
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../src/config/site.ts", import.meta.url), "utf8");
const names = { city: "City", fssai: "FSSAI licence number" };
const miss = Object.keys(names).filter((k) => new RegExp(`^\\s*${k}: text\\(null\\)`, "m").test(src)).map((k) => names[k]);
if (/flavours: Flavour\[\] = \[\];/.test(src)) miss.push('Flavours (page shows "Flavours coming soon")');
console.log(miss.length ? `\nStill to fill in src/config/site.ts:\n${miss.map((m) => "  - " + m).join("\n")}\n` : "\nAll brand details are filled in.\n");

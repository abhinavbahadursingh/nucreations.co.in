// Reminds you about optional content in src/config/site.ts that is still empty.
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../src/config/site.ts", import.meta.url), "utf8");
if (/flavours: Flavour\[\] = \[\];/.test(src)) console.log('\nNote: no flavours in src/config/site.ts yet, so the page shows "Flavours coming soon".\n');

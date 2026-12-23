// Contact sheet of ./shots for quick review. Usage: node scripts/sheet.mjs <l|p> <cols> <width> <out> [filter]
import sharp from "sharp"; import { readdirSync, statSync } from "node:fs";
const [tag, cols, w, out, f] = process.argv.slice(2), W = +w, C = +cols;
const order = ["hero", "cross", "dive-a", "dive-b", "pop-1heat", "pop-2wait", "pop-3crack", "pop-4burst", "pop-5pop", "pop-6many", "product-a", "product", "why-1", "why-2", "why-3", "why-4", "about", "contact"];
const files = order.filter((n) => (!f || new RegExp(f).test(n)) && readdirSync("shots").includes(`${tag}-${n}.png`)).map((n) => `shots/${tag}-${n}.png`);
const H = Math.round(W * (tag === "l" ? 900 / 1440 : 844 / 390));
const tiles = await Promise.all(files.map(async (p, i) => ({ input: await sharp(p).resize(W, H).toBuffer(), left: (i % C) * (W + 6), top: Math.floor(i / C) * (H + 6) })));
await sharp({ create: { width: C * (W + 6), height: Math.ceil(files.length / C) * (H + 6), channels: 3, background: "#fff" } }).composite(tiles).png().toFile(out);

// Renders the still-version backgrounds and the Open Graph image from the 3D scene in ./out. Run after changing the scene, then build again.
import { spawn } from "node:child_process"; import { mkdirSync } from "node:fs"; import { chromium } from "playwright-core"; import sharp from "sharp";
const stops = [["hero", 0], ["dive", 1.6], ["pop", 2.55], ["product", 3.62], ["why-1", 4], ["why-2", 4.23333], ["why-3", 4.46667], ["why-4", 4.7], ["about", 5.4], ["contact", 6]];
mkdirSync("public/static", { recursive: true });
const port = 5200 + Math.floor(Math.random() * 500), srv = spawn(process.execPath, ["scripts/serve.mjs"], { env: { ...process.env, PORT: port } });
await new Promise((r) => srv.stdout.once("data", r));
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const go = async (tag, o) => {
  const p = await b.newPage(o); await p.goto(`http://localhost:${port}/?q=high`); await p.waitForSelector("html.is-live");
  if (tag === "og") { await p.addStyleTag({ content: ".btn,.snd,.hint,.lead{display:none!important}" }); await p.waitForTimeout(3200); await sharp(await p.screenshot()).jpeg({ quality: 86 }).toFile("public/og.jpg"); return p.close(); }
  await p.addStyleTag({ content: "main,header,footer{opacity:0!important}" });
  for (const [n, t] of stops) {
    await p.evaluate((t) => { const s = document.querySelectorAll("[data-sec]"), i = Math.floor(t + 1e-6), e = s[i]; scrollTo({ top: i === 6 ? e.offsetTop : e.offsetTop + ((t - i) / 0.7) * (e.offsetHeight - innerHeight), behavior: "instant" }); requestAnimationFrame(() => requestAnimationFrame(() => { __nu.t = __nu.target; })); }, t);
    await p.waitForTimeout(n === "hero" ? 3200 : n === "contact" ? 4500 : 450);
    await sharp(await p.screenshot()).webp({ quality: 76 }).toFile(`public/static/${n}-${tag}.webp`);
  }
  await p.close();
};
await Promise.all([go("l", { viewport: { width: 1600, height: 1000 } }), go("p", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })]);
await go("og", { viewport: { width: 1200, height: 630 } });
await b.close(); srv.kill();

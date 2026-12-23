// Screenshots every section of ./out at 1440 and 390 wide. Usage: node scripts/shots.mjs [filter] [--size=l|p] [--query=...]
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
const args = process.argv.slice(2), opt = (k) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const filter = args.find((a) => !a.startsWith("--")), only = opt("size"), query = opt("query") ?? "";
const stops = [["hero", 0], ["hero-mid", 0.35], ["hero-end", 0.62], ["cross", 0.85], ["dive-a", 1.05], ["dive-b", 1.6], ["pop-1heat", 2.1], ["pop-2wait", 2.33], ["pop-3crack", 2.405], ["pop-4burst", 2.45], ["pop-5pop", 2.55], ["pop-6many", 2.69], ["product-a", 3.12], ["product-lid", 3.4], ["product", 3.62], ["why-1", 4], ["why-2", 4.2333], ["why-3", 4.4667], ["why-4", 4.7], ["about", 5.4], ["contact", 6]].filter(([n]) => !filter || new RegExp(filter).test(n));
mkdirSync("shots", { recursive: true });
const port = 4100 + Math.floor(Math.random() * 800);
const srv = spawn(process.execPath, ["scripts/serve.mjs"], { env: { ...process.env, PORT: port } });
await new Promise((r) => srv.stdout.once("data", r));
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const run = async (tag, o) => {
  const ctx = await browser.newContext(o), page = await ctx.newPage(), log = new Set();
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && log.add(`${m.type()}: ${m.text().slice(0, 600)}`));
  page.on("pageerror", (e) => log.add("pageerror: " + e.message)); page.on("requestfailed", (r) => log.add("failed: " + r.url())); page.on("response", (r) => r.status() > 399 && log.add(r.status() + " " + r.url()));
  const t0 = Date.now();
  await page.goto(`http://localhost:${port}/${query}`);
  await page.waitForSelector("html.is-live", { timeout: 30000 }).catch(() => log.add("never went live"));
  const live = Date.now() - t0;
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  for (const [name, t] of stops) {
    await page.evaluate((t) => {
      const s = document.querySelectorAll("[data-sec]"), i = Math.floor(t + 1e-6), e = s[i], f = t - i, hold = Math.max(1, e.offsetHeight - innerHeight);
      const y = i === s.length - 1 ? e.offsetTop : e.offsetTop + (f <= 0.7001 ? (f / 0.7) * hold : hold + ((f - 0.7) / 0.3) * innerHeight);
      scrollTo({ top: Math.round(y), behavior: "instant" });
      requestAnimationFrame(() => requestAnimationFrame(() => { __nu.t = __nu.target; })); // skip the easing, not the maths
    }, t);
    await page.waitForTimeout(name === "hero" ? 5200 : name === "contact" ? 4600 : 1150);
    await page.screenshot({ path: `shots/${tag}-${name}.png` });
  }
  console.log(`[${tag}] live in ${live}ms, overflow-x ${over}px, gpu: ${await page.evaluate(() => { const g = document.createElement("canvas").getContext("webgl2"), e = g?.getExtension("WEBGL_debug_renderer_info"); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "?"; })}\n` + [...log].map((l) => "  " + l).join("\n"));
  await ctx.close();
};
const jobs = [["l", { viewport: { width: 1440, height: 900 } }], ["p", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]].filter(([t]) => !only || t === only);
await Promise.all(jobs.map((j) => run(...j)));
await browser.close(); srv.kill();

// ~35s health check of ./out: frame rate while scrolling, pop reversal, drag, bowl physics, keyboard, still version, console errors.
import { spawn } from "node:child_process"; import { chromium } from "playwright-core";
const port = 5800 + Math.floor(Math.random() * 200), srv = spawn(process.execPath, ["scripts/serve.mjs"], { env: { ...process.env, PORT: port } });
await new Promise((r) => srv.stdout.once("data", r));
const url = `http://localhost:${port}/`, b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const errs = new Set(), watch = (p) => { p.on("console", (m) => m.type() === "error" && errs.add(m.text().slice(0, 300))); p.on("pageerror", (e) => errs.add(e.message)); p.on("response", (r) => r.status() > 399 && errs.add(r.status() + " " + r.url())); };
const fps = (p) => p.evaluate(() => new Promise((done) => {
  const max = document.documentElement.scrollHeight - innerHeight, D = 9000, by = {}; let s, l;
  const f = (n) => { s ??= n; if (l) { (by[Math.min(6, Math.floor(__nu.t))] ??= []).push(n - l); } l = n; scrollTo({ top: Math.min(1, (n - s) / D) * max, behavior: "instant" });
    if (n - s < D + 1500) requestAnimationFrame(f); else done(Object.entries(by).map(([k, v]) => { v.sort((a, b) => a - b); return `${["hero", "dive", "pop", "product", "why", "about", "contact"][k]} ${Math.round(1000 * v.length / v.reduce((a, c) => a + c, 0))}fps(p95 ${Math.round(v[Math.floor(v.length * 0.95)])}ms)`; }).join("  ")); };
  requestAnimationFrame(f); }));
const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); watch(p);
await p.goto(url); await p.waitForSelector("html.is-live"); await p.waitForTimeout(800);
console.log("laptop  ", await fps(p));
const to = async (id, extra = 0) => { await p.evaluate(([id, x]) => scrollTo({ top: document.getElementById(id).offsetTop + x * innerHeight, behavior: "instant" }), [id, extra]); await p.waitForTimeout(1300); };
await to("makhana", 1.7); const y0 = await p.evaluate(() => __nu.yaw);
await p.mouse.move(1000, 450); await p.mouse.down(); await p.mouse.move(1200, 450, { steps: 6 }); const y1 = await p.evaluate(() => __nu.yaw); await p.mouse.up();
await p.focus("#turn"); await p.keyboard.press("ArrowRight"); const v = await p.evaluate(() => __nu.yawV);
console.log("drag    ", (y1 - y0).toFixed(2), "rad; arrow key spin", v.toFixed(2));
await to("hero"); console.log("rewind   t =", await p.evaluate(() => __nu.t.toFixed(3)));
await p.click(".snd"); console.log("sound   ", await p.getAttribute(".snd", "aria-pressed"));
await p.close();
const m = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }); watch(m);
await m.goto(url); await m.waitForSelector("html.is-live"); console.log("phone   ", await fps(m)); await m.close();
for (const [t, w, h] of [["l", 1440, 900], ["p", 390, 844]]) {
  const r = await b.newPage({ viewport: { width: w, height: h }, reducedMotion: "reduce" }); watch(r); await r.goto(url);
  await r.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight) { scrollTo(0, y); await new Promise((d) => setTimeout(d, 60)); } });
  await r.waitForTimeout(400); console.log("still", t, " 3D off:", await r.evaluate(() => !document.documentElement.classList.contains("is-3d") && !document.querySelector("canvas")), " images:", await r.evaluate(() => [...document.images].filter((i) => i.naturalWidth).length));
  await r.screenshot({ path: `shots/still-${t}.png`, fullPage: true }); await r.close();
}
console.log("errors  ", errs.size ? [...errs].join("\n") : "none"); await b.close(); srv.kill();

"use client";
import dynamic from "next/dynamic";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
import { brand } from "@/config/site";
import { clamp, ss } from "@/lib/math";
import { pickQuality, S, type Quality } from "@/lib/store";
import { sound } from "@/lib/sound";

const Scene = dynamic(() => import("@/scene/Scene"), { ssr: false });

class Guard extends Component<{ onFail: () => void; children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch(e: unknown) { console.warn("3D scene stopped, showing the still version.", e); this.props.onFail(); }
  render() { return this.state.bad ? null : this.props.children; }
}

const root = () => document.documentElement;

/** Scroll position -> journey position. Each section holds for 70% of its share, then hands over during the last screen of scroll. */
function measure() {
  const secs = [...document.querySelectorAll<HTMLElement>("[data-sec]")].map((e) => ({ top: e.offsetTop, h: e.offsetHeight }));
  return (y: number, vh: number) => {
    let i = 0;
    while (i < secs.length - 1 && y >= secs[i + 1].top) i++;
    const last = secs.length - 1;
    if (i === last) return { t: last, over: (y - secs[last].top) / vh };
    const hold = Math.max(1, secs[i].h - vh), d = y - secs[i].top;
    return { t: i + (d < hold ? (0.7 * d) / hold : 0.7 + 0.3 * clamp((d - hold) / vh)), over: 0 };
  };
}

export function Experience() {
  const [q, setQ] = useState<Quality | null>(null);
  const [snd, setSnd] = useState(false);
  const loader = useRef<HTMLDivElement>(null);
  const prog = useRef({ v: 0 });
  const clean = useRef<(() => void) | null>(null);

  const fail = () => { clean.current?.(); root().classList.remove("is-3d", "is-live"); delete root().dataset.tone; setQ(null); };

  useEffect(() => {
    if (!root().classList.contains("is-3d")) return;
    setQ(pickQuality());
    // If loading stalls (very slow network, odd driver), don't hold the visitor hostage.
    const to = setTimeout(() => { if (!S.ready) fail(); }, 25000);
    return () => { clearTimeout(to); clean.current?.(); };
  }, []);

  const progress = (p: number) => {
    gsap.to(prog.current, { v: p, duration: 0.2, overwrite: true, onUpdate: () => {
      loader.current?.style.setProperty("--p", prog.current.v.toFixed(3));
      loader.current?.setAttribute("aria-valuenow", String(Math.round(prog.current.v * 100)));
    } });
  };

  const ready = () => {
    progress(1);
    const el = loader.current!;
    const tl = gsap.timeline({ delay: 0.12 });
    tl.set(".l-seed", { animation: "none" })
      .to(".l-seed", { scale: 0.86, duration: 0.07, ease: "power2.in" })
      .set(".l-seed", { autoAlpha: 0 }).set(".l-puff", { autoAlpha: 1, scale: 0.5 })
      .add(() => { el.classList.add("out"); S.ready = true; start(); })
      .to(".l-puff", { scale: 1.7, rotate: 25, duration: 0.16, ease: "back.out(2.2)" })
      .to(".l-puff", { scale: 11, rotate: 50, autoAlpha: 0, duration: 0.34, ease: "power2.in" })
      .fromTo(el, { "--hole": "0%" }, { "--hole": "110%", duration: 0.38, ease: "power2.in" }, "<")
      .add(() => root().classList.add("is-live"))
      .from(".hero-in", { yPercent: 40, opacity: 0, duration: 0.8, stagger: 0.07, ease: "power3.out" }, "<-0.2");
    root().dataset.ready = "1";
    (window as unknown as { __nu: typeof S }).__nu = S; // handy for scripts/shots.mjs
  };

  /** Smooth scroll, scroll mapping, text reveals and pointer. Starts once the loader has popped. */
  function start() {
    gsap.registerPlugin(ScrollTrigger, SplitText);
    const lenis = new Lenis({ lerp: 0.11, anchors: true });
    const raf = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(raf); gsap.ticker.lagSmoothing(0);
    lenis.on("scroll", ScrollTrigger.update);

    let map = measure();
    const main = document.querySelector("main")!;
    const sync = () => { const r = map(window.scrollY, innerHeight); S.target = r.t; S.over = Math.max(0, r.over); };
    const st = ScrollTrigger.create({ trigger: main, start: 0, end: "max", onUpdate: sync, onRefresh: () => { map = measure(); sync(); } });

    const ctx = gsap.context(() => {
      document.querySelectorAll<HTMLElement>("[data-reveal]").forEach((el) => {
        const s = new SplitText(el, { type: "words", mask: "words", wordsClass: "w-in", tag: "span" });
        s.masks.forEach((m) => (m as HTMLElement).classList.add("w-mask"));
        gsap.from(s.words, { yPercent: 125, rotate: 5, duration: 0.95, stagger: 0.055, ease: "power4.out", scrollTrigger: { trigger: el, start: "top 88%", toggleActions: "play none none reverse" } });
      });
      document.querySelectorAll<HTMLElement>("[data-rise]").forEach((el) => {
        gsap.from(el, { y: 34, opacity: 0, duration: 0.9, delay: 0.15, ease: "power3.out", scrollTrigger: { trigger: el, start: "top bottom-=4", toggleActions: "play none none reverse" } });
      });
    });

    // words tied to the exact moment of the pop
    const beats = [...document.querySelectorAll<HTMLElement>("[data-t]")].map((el) => ({ el, k: el.dataset.t!.split(",").map(Number), pop: "pop" in el.dataset, on: -1 }));
    let last = S.t;
    const tick = () => {
      const t = S.t;
      for (const b of beats) {
        const i = ss(t, b.k[0], b.k[1]), o = i * (1 - ss(t, b.k[2], b.k[3]));
        if (o === b.on) continue;
        b.on = o;
        b.el.style.opacity = String(o);
        b.el.style.visibility = o < 0.01 ? "hidden" : "visible";
        b.el.style.translate = `0 ${(1 - i) * (b.pop ? 0 : 30)}px`;
        if (b.pop) b.el.style.scale = String(0.55 + 0.45 * i);
      }
      const h = root(), tone = t < 0.68 ? "pond" : t < 2.43 ? "light" : t < 4.85 ? "husk" : "pond";
      if (h.dataset.tone !== tone) h.dataset.tone = tone;
      if (t < 0.55) h.dataset.atTop = ""; else delete h.dataset.atTop;
      if ((last < 2.41 && t >= 2.41) || (last > 2.41 && t <= 2.41)) { if (Math.abs(t - last) < 0.3) sound.pop(); }
      sound.level(t);
      last = t;
    };
    gsap.ticker.add(tick);

    const move = (e: PointerEvent) => {
      S.mx = (e.clientX / innerWidth) * 2 - 1; S.my = -((e.clientY / innerHeight) * 2 - 1);
      if (e.pointerType === "mouse" || S.t < 1) S.pointerSeen = true;
    };
    addEventListener("pointermove", move, { passive: true });

    // magnetic buttons, mouse only
    const offs: (() => void)[] = [];
    if (matchMedia("(hover: hover) and (pointer: fine)").matches) document.querySelectorAll<HTMLElement>("[data-magnet]").forEach((el) => {
      const x = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3" }), y = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3" });
      const on = (e: PointerEvent) => { const r = el.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * 0.28); y((e.clientY - r.top - r.height / 2) * 0.38); };
      const out = () => { x(0); y(0); };
      el.addEventListener("pointermove", on); el.addEventListener("pointerleave", out);
      offs.push(() => { el.removeEventListener("pointermove", on); el.removeEventListener("pointerleave", out); });
    });

    // turn the pouch
    const turn = document.getElementById("turn")!;
    let px = 0, pt = 0;
    const deg = () => turn.setAttribute("aria-valuenow", String(((Math.round((S.yaw * 180) / Math.PI) % 360) + 360) % 360));
    const td = (e: PointerEvent) => { S.dragging = true; px = e.clientX; pt = e.timeStamp; S.yawV = 0; turn.setPointerCapture(e.pointerId); };
    const tm = (e: PointerEvent) => { if (!S.dragging) return; const d = (e.clientX - px) * 0.0095, dt = Math.max(1, e.timeStamp - pt) / 1000; S.yaw += d; S.yawV = clamp(d / dt, -12, 12) * 0.5 + S.yawV * 0.5; px = e.clientX; pt = e.timeStamp; };
    const tu = () => { S.dragging = false; deg(); };
    const tk = (e: KeyboardEvent) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return; e.preventDefault(); S.yawV += d * 2.4; setTimeout(deg, 400); };
    turn.addEventListener("pointerdown", td); turn.addEventListener("pointermove", tm); turn.addEventListener("pointerup", tu); turn.addEventListener("pointercancel", tu); turn.addEventListener("keydown", tk);

    // flick the makhana
    const flick = document.getElementById("flick")!;
    let fx = 0, fy = 0, ft = 0;
    const nd = (e: PointerEvent) => [(e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1)];
    const fm = (e: PointerEvent) => { const [x, y] = nd(e); if (e.timeStamp - ft < 120 && Math.hypot(x - fx, y - fy) > 0.012) S.flick = { x, y, dx: x - fx, dy: y - fy, tap: false }; fx = x; fy = y; ft = e.timeStamp; };
    const fd = (e: PointerEvent) => { const [x, y] = nd(e); S.flick = { x, y, dx: 0, dy: 0, tap: true }; fx = x; fy = y; ft = e.timeStamp; };
    flick.addEventListener("pointermove", fm); flick.addEventListener("pointerdown", fd);

    const vis = () => { sound.hide(document.hidden); if (document.hidden) lenis.stop(); else lenis.start(); };
    document.addEventListener("visibilitychange", vis);
    ScrollTrigger.refresh();

    clean.current = () => {
      clean.current = null;
      offs.forEach((f) => f()); ctx.revert(); st.kill(); lenis.destroy(); gsap.ticker.remove(raf); gsap.ticker.remove(tick);
      removeEventListener("pointermove", move); document.removeEventListener("visibilitychange", vis);
      beats.forEach((b) => b.el.removeAttribute("style"));
    };
  }

  return (
    <>
      <div id="canvas" aria-hidden="true">
        {q && <Guard onFail={fail}><Scene q={q} onProgress={progress} onReady={ready} onFail={fail} /></Guard>}
      </div>
      <header className="top">
        <a className="mark" href="#top" aria-label={`${brand.name}, back to top`}>{brand.name}</a>
        <button type="button" className="snd" aria-pressed={snd} onClick={() => setSnd(sound.toggle())}>
          <span className="bars" aria-hidden="true"><i /><i /><i /><i /></span>{snd ? "Sound on" : "Sound off"}
        </button>
      </header>
      <div ref={loader} className="loader" role="progressbar" aria-label="Loading" aria-valuemin={0} aria-valuemax={100} style={{ "--p": 0 } as React.CSSProperties}>
        <div className="relative -mt-[8svh] grid place-items-center">
          <div className="l-seed" />
          <svg className="l-puff invisible absolute h-[150px] w-[150px] overflow-visible" viewBox="-75 -75 150 150" aria-hidden="true">
            <path d="M-8-66C18-74 34-58 50-46 72-32 68-10 66 8 66 34 52 44 36 56 14 72-10 66-28 58-54 52-64 32-66 10-72-14-60-32-46-46-34-60-26-62-8-66Z" fill="#fbefd8" />
            <path d="M58 20C50 44 20 60-14 58 20 66 60 50 58 20ZM-40-30c10 8 22 8 34 2-8 12-28 12-34-2Z" fill="#e6c897" />
            <g fill="#8c4425"><ellipse cx="34" cy="-38" rx="13" ry="7" transform="rotate(38 34 -38)" /><circle cx="-30" cy="8" r="3.5" /><circle cx="8" cy="24" r="2.6" /><circle cx="-12" cy="38" r="3" /><circle cx="36" cy="4" r="2.4" /><circle cx="-46" cy="-10" r="2.2" /></g>
          </svg>
        </div>
      </div>
    </>
  );
}

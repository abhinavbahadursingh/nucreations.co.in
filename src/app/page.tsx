import { brand, copy, flavours, hasContact } from "@/config/site";
import { Still, WhatsApp } from "@/components/bits";
import { Experience } from "@/components/Experience";
import { FlavourPicker } from "@/components/FlavourPicker";

const h = (v: string) => ({ "--h": v }) as React.CSSProperties;

export default function Page() {
  const { hero, dive, pop, product, why, about } = copy;
  const contact = hasContact ? copy.contact : { ...copy.closing, hint: null };
  const [n1, ...n2] = brand.name.split(" ");
  return (
    <>
      <a className="skip" href="#contact">{hasContact ? "Skip to contact" : "Skip to the end"}</a>
      <Experience />
      <main id="top">
        <section id="hero" data-sec className="sec dark-ink" style={h("150svh")} aria-label={brand.name}>
          <Still name="hero" />
          <div className="stage pin">
            <div data-t="-2,-1,0.36,0.5" data-portrait>
            <h1 className="h h-xl hero-in mt-[1svh] md:mt-[3svh]"><span className="block">{n1}</span> <span className="block">{n2.join(" ")}</span></h1>
            <div className="mt-[4.5svh] max-w-[31rem] md:mt-[4.5svh]">
              <p className="h hero-in text-[clamp(1.75rem,2.9vw,2.75rem)]">{hero.headline}</p>
            </div>
            </div>
            <div className="hero-in mt-auto flex w-full flex-wrap items-center justify-between gap-4 md:mt-7"><WhatsApp /></div>
            <div className="hero-in absolute inset-x-0 bottom-6 flex justify-center md:bottom-8">
              <a href="#dive" className="dive-cue" data-t="-2,-1,0.02,0.14">
                <svg viewBox="-75 -75 150 150" aria-hidden="true">
                  <path d="M-8-66C18-74 34-58 50-46 72-32 68-10 66 8 66 34 52 44 36 56 14 72-10 66-28 58-54 52-64 32-66 10-72-14-60-32-46-46-34-60-26-62-8-66Z" fill="#fbefd8" />
                  <path d="M58 20C50 44 20 60-14 58 20 66 60 50 58 20ZM-40-30c10 8 22 8 34 2-8 12-28 12-34-2Z" fill="#e6c897" />
                  <g fill="#8c4425"><ellipse cx="34" cy="-38" rx="14" ry="8" transform="rotate(38 34 -38)" /><circle cx="-30" cy="8" r="5" /><circle cx="8" cy="24" r="4" /><circle cx="-12" cy="38" r="4" /></g>
                </svg>
                {hero.hint}
              </a>
            </div>
          </div>
        </section>

        <section id="dive" data-sec className="sec light-ink" style={h("280svh")}>
          <Still name="dive" />
          <div className="stage pin low md:justify-center">
            <h2 className="h h-l copy" data-reveal>{dive.title}</h2>
            <div className="copy mt-6 space-y-4 md:max-w-[29rem]">{dive.body.map((b) => <p key={b} className="lead" data-rise>{b}</p>)}</div>
          </div>
        </section>

        <section id="pop" data-sec className="sec light-ink" style={h("560svh")} aria-label="How a seed becomes makhana">
          <Still name="pop" />
          <div className="stage pin low gap-10 md:justify-center">
            <div className="beat t-in bottom-[7svh] max-w-[29rem] pr-6 md:bottom-auto md:top-1/2 md:-translate-y-1/2" data-t="1.9,2.0,2.17,2.21">
              <h2 className="h h-l">{pop.heat}</h2><p className="lead mt-5">{pop.heatNote}</p>
            </div>
            <p className="beat t-in h h-l bottom-[9svh] md:bottom-auto md:top-1/2 md:max-w-[22rem] md:-translate-y-1/2" data-t="2.23,2.27,2.37,2.395">{pop.wait}</p>
            <div className="beat t-in husk-ink bottom-[5svh] md:bottom-auto md:top-1/2 md:-translate-y-1/2" data-t="2.445,2.475,2.6,2.65" data-pop>
              <p className="h h-pop">{pop.pop}</p><p className="lead mt-7 max-w-[19rem] md:mt-9">{pop.popNote}</p>
            </div>
          </div>
        </section>

        <section id="makhana" data-sec className="sec husk-ink" style={h("300svh")}>
          <Still name="product" />
          <div className="stage pin low md:justify-center">
            <div className="copy t-in relative z-10 md:max-w-[33rem]" data-t="3.1,3.2,8,9">
              <h2 className="h h-l">{product.title}</h2>
              <p className="lead mt-4 md:mt-6" data-rise>{product.body}</p>
              {flavours.length ? <FlavourPicker /> : (
                <p className="lead mt-3 md:mt-5" data-rise><strong className="text-[#9c2350]">{product.soon}.</strong> {product.soonNote}</p>
              )}
              {brand.whatsapp && <div className="mt-6 md:mt-8" data-rise><WhatsApp /></div>}
            </div>
            <div className="zone inset-x-0 top-[9%] h-[50%] md:left-[48%] md:right-0 md:top-[8%] md:h-[84%]" id="turn" role="slider" tabIndex={0} aria-label="Turn the pouch. Use the left and right arrow keys." aria-valuemin={0} aria-valuemax={360} aria-valuenow={0} />
            <p className="hint only-3d pointer-events-none absolute right-[clamp(1.35rem,5.5vw,6rem)] bottom-7 max-md:hidden">{product.drag}</p>
          </div>
        </section>

        <section id="why" data-sec className="sec husk-ink" aria-labelledby="why-title">
          {why.points.map((p, i) => (
            <div key={p.title} className="relative">
              <Still name={`why-${i + 1}`} />
              <div className={`stage low md:justify-center ${i % 2 ? "md:items-end" : ""}`}>
                <div className="copy md:max-w-[33rem]">
                  {i === 0 && <h2 id="why-title" className="lead mb-3 !font-bold text-[#9c2350]" data-rise>{why.title}</h2>}
                  <h3 className="h h-l" data-reveal>{p.title}</h3>
                  <p className="lead mt-5 max-w-[26rem]" data-rise>{p.body}</p>
                </div>
              </div>
            </div>
          ))}
        </section>

        <section id="about" data-sec className="sec dark-ink" style={h("190svh")}>
          <Still name="about" />
          <div className="stage pin low md:justify-center">
            <h2 className="h h-l copy md:max-w-[40rem]" data-reveal>{about.title}</h2>
            <p className="lead mt-6 !font-bold md:mt-8" data-rise>{about.sign}</p>
          </div>
        </section>

        <section id="contact" data-sec className="sec dark-ink">
          <Still name="contact" />
          <div className="stage md:justify-center">
            <div className="zone inset-x-0 bottom-0 h-[48%] md:left-[45%] md:h-full" id="flick" aria-hidden="true" />
            <div className="copy relative z-10 pointer-events-none md:max-w-[34rem] [&_a]:pointer-events-auto">
              <h2 className="h h-l" data-reveal>{contact.title}</h2>
              <p className="lead mt-3 max-w-[27rem] md:mt-6" data-rise>{contact.body}</p>
              {brand.whatsapp && <div className="mt-5 md:mt-8" data-rise><WhatsApp big /></div>}
              {(brand.email || brand.instagram) && (
                <dl className="lead mt-5 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 md:mt-8" data-rise>
                  {brand.email && <><dt>Email</dt><dd><a className="link" href={`mailto:${brand.email}`}>{brand.email}</a></dd></>}
                  {brand.instagram && <><dt>Instagram</dt><dd><a className="link" href={`https://www.instagram.com/${brand.instagram}/`} target="_blank" rel="noopener noreferrer">@{brand.instagram}</a></dd></>}
                </dl>
              )}
            </div>
            {contact.hint && <p className="hint only-3d pointer-events-none absolute bottom-7 right-[clamp(1.35rem,5.5vw,6rem)] max-md:hidden">{contact.hint}</p>}
          </div>
        </section>
      </main>
      <footer className="relative z-[2] flex flex-wrap items-center justify-between gap-x-10 gap-y-3 bg-pond px-[clamp(1.35rem,5.5vw,6rem)] py-8 text-cream">
        <p className="font-display text-3xl leading-none">{brand.name}</p>
        <p>© {new Date().getFullYear()} {brand.name}</p>
      </footer>
    </>
  );
}

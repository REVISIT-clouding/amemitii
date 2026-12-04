"use client";
import { useState } from "react";

const BRAND = "AMENITII"; // placeholder name, swap when decided
const WA_DEMO = "https://wa.me/234XXXXXXXXXX?text=" + encodeURIComponent("Hello, I want to see Roomcraft on my furniture business.");

const STYLES = [
  { n: "Modern Luxury", c: ["#2b2118", "#b8893f", "#e9dccb"] },
  { n: "Minimalist", c: ["#f0efec", "#cfcac2", "#6b6159"] },
  { n: "Contemporary", c: ["#3a4a52", "#d8d3c8", "#1a100a"] },
  { n: "Classic", c: ["#5a4636", "#c9a37a", "#f3ead9"] },
  { n: "Scandinavian", c: ["#f4f4f2", "#b7c4c9", "#8a6a4a"] },
  { n: "Industrial", c: ["#2a2a2a", "#8a5a3a", "#9aa0a3"] },
  { n: "Traditional", c: ["#6b3a2a", "#d9c3a0", "#3c2a1e"] },
  { n: "Modern African", c: ["#a24a22", "#d6a23a", "#2f4a3a"] },
];

const PLANS = [
  { n: "Starter", p: "₦15,000", cr: 30, f: ["30 makeovers a month", "Your logo and colours", "WhatsApp enquiries"] },
  { n: "Growth", p: "₦35,000", cr: 100, hot: true, f: ["100 makeovers a month", "Generation history", "Lead list with each design"] },
  { n: "Pro", p: "₦75,000", cr: 300, f: ["300 makeovers a month", "Everything in Growth", "Priority generation"] },
  { n: "Custom", p: "Let's talk", f: ["Website with makeover built in", "Embed on your existing site", "Volume pricing"] },
];

const FAQ = [
  ["Does the AI keep my customer's room layout?", "Yes. Walls, windows, doors and perspective stay as they are. Furnishings, colours and finishes change."],
  ["What counts as a credit?", "One finished makeover is one credit. If a generation fails, you are not charged."],
  ["How do customers reach me?", "After the result, they tap a button to message you on WhatsApp. The design they generated goes with the enquiry."],
  ["Can I use my own brand?", "Yes. Add your logo, colours and contact details, and the makeover page looks like your business."],
  ["What if I run out of credits?", "Buy extra credits any time, or move to a bigger plan."],
  ["I already have a website. Can I add this?", "Yes. We can embed the makeover on your existing site, or build a new site with it included."],
];

/* ---------- before / after scene (SVG, no external images) ---------- */
function Room({ after }) {
  const wall = after ? "#e6d6c0" : "#cfcac2";
  const floor = after ? "#7a4f33" : "#a8a095";
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" role="img" aria-label={after ? "Redesigned room" : "Original room"}>
      <rect width="800" height="500" fill={wall} />
      <rect y="340" width="800" height="160" fill={floor} />
      <rect y="334" width="800" height="8" fill={after ? "#5e3a24" : "#8f877c"} />
      {/* window */}
      <rect x="80" y="70" width="190" height="190" fill="#dfe9ee" stroke={after ? "#8a6a4a" : "#9a948a"} strokeWidth="8" />
      <path d="M175 70v190M80 165h190" stroke={after ? "#8a6a4a" : "#9a948a"} strokeWidth="5" />
      {/* door */}
      <rect x="640" y="110" width="110" height="232" fill={after ? "#8a6a4a" : "#bdb7ac"} />
      {after && (
        <g>
          <path d="M60 60h40v230H60zM250 60h40v230h-40z" fill="#b8893f" opacity=".85" />
          <rect x="330" y="95" width="120" height="86" fill="#f3ead9" stroke="#5a4636" strokeWidth="6" />
          <path d="M350 160l30-40 25 28 15-16 20 28z" fill="#b8893f" />
          <rect x="170" y="395" width="470" height="70" fill="#d9c3a0" />
          <rect x="230" y="270" width="340" height="96" rx="14" fill="#5a4636" />
          <rect x="210" y="290" width="48" height="90" rx="14" fill="#4a382a" />
          <rect x="542" y="290" width="48" height="90" rx="14" fill="#4a382a" />
          <rect x="262" y="298" width="130" height="62" rx="10" fill="#6b5240" />
          <rect x="408" y="298" width="130" height="62" rx="10" fill="#6b5240" />
          <rect x="360" y="410" width="120" height="14" rx="3" fill="#2b2118" />
          <path d="M385 424v22M455 424v22" stroke="#2b2118" strokeWidth="6" />
          <path d="M610 392v-95" stroke="#2b2118" strokeWidth="5" />
          <path d="M588 297h44l-8-30h-28z" fill="#f3ead9" />
        </g>
      )}
    </svg>
  );
}

function BeforeAfter() {
  const [pos, setPos] = useState(50);
  return (
    <div>
      <div className="ba">
        <Room after />
        <div style={{ position: "absolute", inset: 0, clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          <Room />
        </div>
        <span className="tag b">Original</span>
        <span className="tag a">Redesigned</span>
        <div className="knob" style={{ left: pos + "%" }} />
        <input type="range" min="0" max="100" value={pos} onChange={(e) => setPos(+e.target.value)} aria-label="Compare original and redesigned room" />
      </div>
      <p className="cap">Drag to compare. Same room, new furniture.</p>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <div className="bar">Built for furniture retailers and interior designers in Nigeria</div>

      <div className="w">
        <div className="hd">
          <span className="l" />
          <a className="logo" href="#top"><b>{BRAND}</b><small>AI ROOM MAKEOVERS</small></a>
          <span className="r"><a className="btn sm" href="/login">Log in</a></span>
        </div>
        <nav className="m">
          <a href="#how">How it works</a>
          <a href="#styles">Styles</a>
          <a href="#pricing">Pricing</a>
          <a href="#faq">Questions</a>
        </nav>
      </div>

      <main id="top" className="w">
        <section className="hero">
          <div>
            <h1>Let your customers see their room finished before they buy.</h1>
            <p>Customers upload a photo of their parlour or bedroom, pick a style, and get a redesigned version in under a minute. You get the enquiry on WhatsApp.</p>
            <div className="row">
              <a className="btn dark"  href="/business/${businessSlug}/dashboard">Start free trial</a>
              <a className="btn wa" target="_blank" rel="noopener" href={WA_DEMO}>Chat on WhatsApp</a>
            </div>
          </div>
          <BeforeAfter />
        </section>
      </main>

      <div className="strip">
        <div className="w">
          <h2>Made for showrooms</h2>
          <div className="stripg">
            <div><b>8 design styles</b><span>From Modern Luxury to Modern African</span></div>
            <div><b>Your brand</b><span>Logo, colours and contact details</span></div>
            <div><b>WhatsApp leads</b><span>The design arrives with the enquiry</span></div>
            <div><b>Pay per plan</b><span>Monthly credits, top up any time</span></div>
          </div>
        </div>
      </div>

      <div className="w">
        <section className="sec" id="how">
          <h2>How it works</h2>
          <p className="sub">Four steps for your customer, no app to download.</p>
          <div className="steps">
            <div><h3>Upload a photo</h3><p>A picture of their room, taken on a phone.</p></div>
            <div><h3>Pick a style</h3><p>Choose a style and a colour palette, and add any instructions.</p></div>
            <div><h3>See the result</h3><p>Compare the original and the redesign side by side.</p></div>
            <div><h3>Message you</h3><p>One tap sends you the design on WhatsApp for a quotation.</p></div>
          </div>
        </section>

        <section className="sec" id="styles">
          <h2>Design styles</h2>
          <p className="sub">The room keeps its walls, windows and doors. Everything inside changes.</p>
          <div className="rail">
            {STYLES.map((s) => (
              <div key={s.n}>
                <div className="sw" style={{ background: `linear-gradient(135deg, ${s.c[0]}, ${s.c[1]})` }}>
                  <i>{s.c.map((x) => <s key={x} style={{ background: x }} />)}</i>
                  {s.n}
                </div>
                <span className="nm">{s.n}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="sec">
          <h2>What you get</h2>
          <div className="feat">
            <div><h3>Branded makeover page</h3><p>A page with your logo and colours that you share on WhatsApp, Instagram and your website.</p></div>
            <div><h3>Lead list</h3><p>Every enquiry comes with the customer's name, phone number and the design they made.</p></div>
            <div><h3>Generation history</h3><p>See every makeover, download the images and track your credits.</p></div>
            <div><h3>Website or embed</h3><p>We can build your site with the makeover included, or add it to the one you have.</p></div>
          </div>
        </section>

        <section className="sec" id="pricing">
          <h2>Pricing</h2>
          <p className="sub">Monthly plans with a credit allowance. One finished makeover uses one credit.</p>
          <div className="plans">
            {PLANS.map((p) => (
              <div key={p.n} className={"plan" + (p.hot ? " hot" : "")}>
                <h3>{p.n}</h3>
                <div className="pr">{p.p}{p.cr && <small> / month</small>}</div>
                <ul>{p.f.map((f) => <li key={f}>{f}</li>)}</ul>
                <a className={"btn" + (p.hot ? " dark" : "")} href={p.cr ? "/signup?plan=" + p.n.toLowerCase() : WA_DEMO}>
                  {p.cr ? "Choose " + p.n : "Talk to us"}
                </a>
              </div>
            ))}
          </div>
          <p className="note">Yearly billing available. Website setup is priced separately.</p>
        </section>

        <section className="sec" id="faq">
          <h2>Questions</h2>
          <div className="faq">
            {FAQ.map(([q, a]) => (
              <details key={q}><summary>{q}</summary><p>{a}</p></details>
            ))}
          </div>
        </section>
      </div>

      <section className="cta">
        <div className="w">
          <h2>Show your customers what your furniture can do for their room.</h2>
          <p>Set up your makeover page in minutes.</p>
          <div className="row">
            <a className="btn wa" href="/business/${businessSlug}/dashboard">Start free trial</a>
            <a className="btn" target="_blank" rel="noopener" href={WA_DEMO}>Chat on WhatsApp</a>
          </div>
        </div>
      </section>

      <footer>
        <div className="w"><span>© {BRAND}. AI room visualization for furniture businesses.</span><span>Nigeria</span></div>
      </footer>
    </>
  );
}
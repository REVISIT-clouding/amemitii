"use client";
// Save as: app/business/[slug]/page.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase/client";

const BUCKET = "business-media";

/* ---------- helpers + shared classes ---------- */
const publicUrl = (path) => (path ? supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl || "" : "");

// wa.me needs international digits, no "+" and no leading 0 (Nigerian numbers: 0906... -> 234906...)
const waDigits = (num) => {
  const d = String(num || "").replace(/\D/g, "");
  return d.length === 11 && d.startsWith("0") ? "234" + d.slice(1) : d;
};

const money = (value, currency) => {
  if (value === null || value === undefined || value === "") return "";
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  return `${currency === "NGN" || !currency ? "₦" : currency + " "}${n.toLocaleString()}`;
};

const ph = (name) =>
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 440"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a5236"/><stop offset="1" stop-color="#c9a37a"/></linearGradient></defs><rect width="400" height="440" fill="url(#g)"/><text x="200" y="230" text-anchor="middle" fill="#fff" font-family="Georgia,serif" font-size="26">${String(name || "").replace(/[<>&]/g, "")}</text></svg>`
  );

const H = "font-[family-name:var(--f-head)] font-normal";
const W = "mx-auto max-w-[1380px] px-[clamp(16px,3vw,44px)]";
const SEC = "pt-[clamp(44px,6vw,80px)] pb-2.5";
const SEC_H = `${H} text-center text-[clamp(26px,3.4vw,40px)] uppercase tracking-[.16em]`;
const SUB = "mx-auto mt-3 max-w-[620px] text-center text-[#6b6159]";
const RAIL_ITEM = "shrink-0 basis-[clamp(200px,24vw,300px)] snap-start";
const NOBAR = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
const btn = (kind = "light", sm = false) =>
  `inline-flex cursor-pointer items-center justify-center border font-medium uppercase tracking-[.1em] ${
    sm ? "px-4 py-2.5 text-xs" : "px-[26px] py-3.5 text-sm"
  } ${
    kind === "wa"
      ? "border-[#1faa59] bg-[#1faa59] text-white hover:border-[#168a47] hover:bg-[#168a47]"
      : "border-[#1a100a] bg-white text-[#1a100a] hover:bg-[#1a100a] hover:text-white"
  }`;

const TILE = "relative grid aspect-[1/1.1] place-items-center overflow-hidden p-2.5 text-center text-[22px]";

function Img({ src, name }) {
  return (
    <img
      src={src || ph(name)}
      alt={name}
      loading="lazy"
      onError={(e) => {
        e.currentTarget.onerror = null;
        e.currentTarget.src = ph(name);
      }}
      className="absolute inset-0 z-[1] h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
    />
  );
}

function Price({ p, big = false }) {
  if (!p.price) return <span className={`block ${big ? "mb-3.5 text-base font-medium" : "mt-0.5 text-[13px]"} text-[#6b6159]`}>Ask for price</span>;
  return (
    <span className={`block ${big ? "mb-3.5 text-xl" : "mt-0.5 text-[13px]"} font-bold text-[#1a100a]`}>
      {p.price}
      {p.was && <s className="ml-2 font-normal text-[#8a8179]">{p.was}</s>}
    </span>
  );
}

function Card({ p }) {
  return (
    <a href={"#" + p.s} className={`group block ${RAIL_ITEM}`}>
      <div className={`${TILE} ${H} bg-[#f0efec] text-[#8a7a6a]`}>
        {p.tag && <span className="absolute left-2.5 top-2.5 z-[2] bg-[#b3261e] px-[9px] py-[3px] font-[family-name:var(--f-body)] text-[11px] font-bold tracking-[.08em] text-white">{p.tag}</span>}
        <span>{p.n}</span>
        <Img src={p.img} name={p.n} />
      </div>
      <span className="mt-3 block text-[15px]">{p.n}</span>
      <Price p={p} />
    </a>
  );
}

function Rail({ n, children }) {
  const r = useRef(null);
  const [bar, setBar] = useState({ w: 30, l: 0 });
  const upd = () => {
    const e = r.current;
    if (!e) return;
    const w = Math.max(18, (e.clientWidth / e.scrollWidth) * 100);
    const m = e.scrollWidth - e.clientWidth;
    setBar({ w, l: m > 0 ? (e.scrollLeft / m) * (100 - w) : 0 });
  };
  useEffect(upd, [n]);
  return (
    <div className="relative mt-[30px]">
      <div ref={r} onScroll={upd} className={`flex snap-x snap-mandatory gap-4 overflow-x-auto pb-1.5 ${NOBAR}`}>{children}</div>
      <button aria-label="Scroll right" onClick={() => r.current.scrollBy({ left: r.current.clientWidth * 0.8, behavior: "smooth" })} className="absolute right-1.5 top-[34%] z-[3] grid h-10 w-10 cursor-pointer place-items-center border border-[#e4e0d8] bg-white text-lg shadow-[0_2px_10px_rgba(0,0,0,.12)]">→</button>
      <div className="relative mt-[18px] h-px bg-[#e4e0d8]">
        <i className="absolute -top-px h-[3px] bg-[#1a100a]" style={{ width: bar.w + "%", left: bar.l + "%" }} />
      </div>
    </div>
  );
}

/* ---------- directions modal ---------- */
function Directions({ open, onClose, name, address, dest }) {
  const [from, setFrom] = useState("");
  const [mode, setMode] = useState("d");
  const [src, setSrc] = useState("");
  const [msg, setMsg] = useState("");
  const TRAVEL = { d: "driving", r: "transit", w: "walking" };
  const place = `https://maps.google.com/maps?q=${encodeURIComponent(dest)}&z=16&output=embed`;
  const route = (f, m = mode) => {
    setMsg("");
    setSrc(`https://maps.google.com/maps?saddr=${encodeURIComponent(f)}&daddr=${encodeURIComponent(dest)}&dirflg=${m}&output=embed`);
  };
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", k);
    };
  }, [open, onClose]);
  if (!open) return null;
  const openUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}${from.trim() && from !== "My location" ? "&origin=" + encodeURIComponent(from.trim()) : ""}&travelmode=${TRAVEL[mode]}`;
  const locate = () => {
    if (!navigator.geolocation) return setMsg("Location is not available on this device. Type your starting point instead.");
    setMsg("Finding your location...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFrom("My location");
        route(`${pos.coords.latitude},${pos.coords.longitude}`);
      },
      () => setMsg("We could not get your location. Allow location access or type your starting point."),
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };
  return (
    <div onClick={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-labelledby="dmt" className="fixed inset-0 z-[100] flex items-center justify-center bg-[rgba(13,6,6,.7)] p-4">
      <div className="relative grid max-h-[calc(100vh-32px)] w-[min(920px,100%)] overflow-auto bg-white min-[820px]:grid-cols-[320px_1fr]">
        <button onClick={onClose} aria-label="Close directions" className="absolute right-2 top-1.5 z-[3] h-9 w-9 cursor-pointer border border-[#e4e0d8] bg-white text-[22px] leading-none">×</button>
        <div className="border-[#e4e0d8] p-[26px_22px] min-[820px]:border-r">
          <h2 id="dmt" className={`${H} mb-1.5 text-[26px]`}>Get directions</h2>
          <p className="mb-3.5 text-sm text-[#6b6159]">{address}</p>
          <button type="button" onClick={locate} className={`${btn("wa")} w-full`}>Use my location</button>
          <label htmlFor="dfrom" className="mb-1.5 mt-3.5 block text-xs uppercase tracking-[.1em]">Or type your starting point</label>
          <input id="dfrom" value={from} onChange={(e) => setFrom(e.target.value)} onKeyDown={(e) => e.key === "Enter" && from.trim() && route(from.trim())} placeholder="e.g. Ring Road, Benin City" className="w-full border border-[#1a100a] p-[11px] text-sm" />
          <div className="mb-1.5 mt-3.5 text-xs uppercase tracking-[.1em]">Travel by</div>
          <div className="flex gap-1.5">
            {[["d", "Drive"], ["r", "Transit"], ["w", "Walk"]].map(([k, l]) => (
              <button key={k} type="button" aria-pressed={mode === k} onClick={() => { setMode(k); if (from.trim() && from !== "My location") route(from.trim(), k); }} className={`flex-1 cursor-pointer border px-1 py-[9px] text-[13px] ${mode === k ? "border-[#1a100a] bg-[#1a100a] text-white" : "border-[#e4e0d8] bg-white"}`}>{l}</button>
            ))}
          </div>
          <button type="button" onClick={() => (from.trim() ? route(from.trim()) : setMsg("Type a starting point or tap Use my location."))} className={`${btn()} mt-2.5 w-full`}>Show route</button>
          <a href={openUrl} target="_blank" rel="noopener" className={`${btn()} mt-2.5 w-full`}>Open in Google Maps</a>
          <div role="status" className="mt-2 min-h-[18px] text-[13px] text-[#8a5a1a]">{msg}</div>
        </div>
        <div className="min-h-[420px] bg-[#f0efec]">
          <iframe title={"Map to " + name} src={src || place} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen className="block h-full min-h-[420px] w-full border-0" />
        </div>
      </div>
    </div>
  );
}

/* ---------- AI room preview ---------- */
// Shrinks the photo before upload so it is fast on mobile data and under the server limit.
function resizeImage(file, max = 1280) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read that photo."))), "image/jpeg", 0.85);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that photo. Try a JPG or PNG."));
    };
    img.src = url;
  });
}

function RoomPreview({ onClose, bizSlug, product, waHref }) {
  const [photo, setPhoto] = useState(null);
  const [photoUrl, setPhotoUrl] = useState("");
  const [result, setResult] = useState("");
  const [view, setView] = useState("after");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    document.body.style.overflow = "hidden";
    const k = (e) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", k);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", k);
    };
  }, [onClose, busy]);

  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);

  const pick = async (file) => {
    if (!file) return;
    setErr("");
    setResult("");
    try {
      const blob = await resizeImage(file);
      setPhoto(blob);
      setPhotoUrl(URL.createObjectURL(blob));
    } catch (e) {
      setErr(e.message);
    }
  };

  const generate = async () => {
    if (!photo) return;
    setBusy(true);
    setErr("");
    try {
      const fd = new FormData();
      fd.append("room", photo, "room.jpg");
      fd.append("business", bizSlug);
      fd.append("product", product.s);
      const res = await fetch("/api/room-preview", { method: "POST", body: fd });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not make a preview. Please try again.");
      setResult(json.image);
      setView("after");
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const shown = result && view === "after" ? result : photoUrl;

  return (
    <div onClick={(e) => e.target === e.currentTarget && !busy && onClose()} role="dialog" aria-modal="true" aria-labelledby="rpt" className="fixed inset-0 z-[100] flex items-center justify-center bg-[rgba(13,6,6,.7)] p-4">
      <div className="relative grid max-h-[calc(100vh-32px)] w-[min(980px,100%)] overflow-auto bg-white min-[820px]:grid-cols-[340px_1fr]">
        <button onClick={onClose} disabled={busy} aria-label="Close" className="absolute right-2 top-1.5 z-[3] h-9 w-9 cursor-pointer border border-[#e4e0d8] bg-white text-[22px] leading-none">×</button>

        <div className="border-[#e4e0d8] p-[26px_22px] min-[820px]:border-r">
          <h2 id="rpt" className={`${H} mb-1.5 text-[26px]`}>See it in your room</h2>
          <p className="mb-4 text-sm text-[#6b6159]">Take or upload a photo of your room and we will place the <b>{product.n}</b> in it.</p>

          <div className="flex flex-col gap-2.5">
            <label className={`${btn("wa")} w-full ${busy ? "pointer-events-none opacity-60" : ""}`}>
              <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
              Take a photo
            </label>
            <label className={`${btn()} w-full ${busy ? "pointer-events-none opacity-60" : ""}`}>
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
              Choose a photo
            </label>
            <button type="button" onClick={generate} disabled={!photo || busy} className={`${btn()} w-full !bg-[#1a100a] !text-white hover:!bg-[#5a4636] disabled:cursor-not-allowed disabled:opacity-40`}>
              {busy ? "Placing it in your room..." : result ? "Try again" : "Show me"}
            </button>
          </div>

          {busy && <p role="status" className="mt-3 text-[13px] text-[#6b6159]">This can take up to a minute. Please keep this window open.</p>}
          {err && <p role="alert" className="mt-3 text-[13px] text-[#b3261e]">{err}</p>}

          {result && (
            <div className="mt-5 border-t border-[#e4e0d8] pt-4">
              <div className="flex gap-1.5">
                {[["after", "With furniture"], ["before", "Your room"]].map(([k, l]) => (
                  <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)} className={`flex-1 cursor-pointer border px-1 py-[9px] text-[13px] ${view === k ? "border-[#1a100a] bg-[#1a100a] text-white" : "border-[#e4e0d8] bg-white"}`}>{l}</button>
                ))}
              </div>
              <div className="mt-2.5 flex flex-col gap-2.5">
                <a href={result} download={`${product.s}-in-my-room.png`} className={`${btn("light", true)} w-full`}>Download image</a>
                {waHref && <a target="_blank" rel="noopener" href={waHref} className={`${btn("wa", true)} w-full`}>Order on WhatsApp</a>}
              </div>
            </div>
          )}

          <p className="mt-4 text-[12px] text-[#8a8179]">
            This is an AI preview. Size, colour and placement are approximate. Your photo is only used to make this preview and is not saved.
          </p>
        </div>

        <div className="relative grid min-h-[320px] place-items-center bg-[#f0efec]">
          {shown ? (
            <img src={shown} alt={view === "after" && result ? `${product.n} in your room` : "Your room"} className="block max-h-[calc(100vh-32px)] w-full object-contain" />
          ) : (
            <div className="px-8 text-center">
              {product.img && <img src={product.img} alt={product.n} className="mx-auto mb-4 max-h-[220px] object-contain" />}
              <p className="text-sm text-[#6b6159]">Your room photo will appear here.<br />Stand back so the floor and walls are visible, with good light.</p>
            </div>
          )}
          {busy && <div className="absolute inset-0 grid place-items-center bg-[rgba(255,255,255,.6)] text-sm uppercase tracking-[.1em]">Working...</div>}
        </div>
      </div>
    </div>
  );
}

/* ---------- data loading ---------- */
export default function BusinessLandingPage() {
  const params = useParams();
  const businessSlug = typeof params.slug === "string" ? params.slug : "";
  const [state, setState] = useState({ status: "loading", data: null });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data: biz, error } = await supabase
          .from("businesses")
          .select("id, name, short_name, tagline, slug, phone, whatsapp, address, description, hero_image_id, opening_hours")
          .eq("slug", businessSlug)
          .maybeSingle();
        if (error) throw error;
        if (!biz) return !cancelled && setState({ status: "missing", data: null });

        const [pageRes, catRes, prodRes, heroRes] = await Promise.all([
          supabase.from("business_pages").select("headline, subheadline, is_published").eq("business_id", biz.id).maybeSingle(),
          supabase.from("business_categories").select("id, name, slug, display_order").eq("business_id", biz.id).eq("is_active", true).order("display_order"),
          supabase.from("products").select("*").eq("business_id", biz.id).eq("is_published", true).order("display_order"),
          biz.hero_image_id
            ? supabase.from("media_library").select("storage_path").eq("id", biz.hero_image_id).maybeSingle()
            : Promise.resolve({ data: null }),
        ]);
        for (const r of [pageRes, catRes, prodRes]) if (r.error) throw r.error;
        if (cancelled) return;

        if (!pageRes.data?.is_published) return setState({ status: "unpublished", data: null });

        const catName = Object.fromEntries((catRes.data || []).map((c) => [c.id, c.name]));
        const products = (prodRes.data || []).map((p) => ({
          s: p.slug || p.id,
          c: catName[p.category_id] || "",
          n: p.name,
          l: p.description || "",
          tag: p.tag || "",
          price: money(p.price, p.currency),
          was: p.compare_at_price && Number(p.compare_at_price) > Number(p.price || 0) ? money(p.compare_at_price, p.currency) : "",
          img: publicUrl(p.image_path),
          featured: Boolean(p.is_featured),
        }));

        setState({
          status: "ready",
          data: {
            biz,
            page: pageRes.data,
            cats: (catRes.data || []).map((c) => c.name),
            products,
            hero: publicUrl(heroRes.data?.storage_path),
          },
        });
      } catch (e) {
        if (!cancelled) setState({ status: "error", data: null, message: e.message });
      }
    })();
    return () => { cancelled = true; };
  }, [businessSlug]);

  const note = (t, sub) => (
    <div className="grid min-h-screen place-items-center bg-white px-6 text-center text-[#1a100a] [font-family:var(--f-body),system-ui,sans-serif]">
      <div><h1 className={`${H} text-3xl`}>{t}</h1>{sub && <p className="mt-2 text-[#6b6159]">{sub}</p>}</div>
    </div>
  );
  if (state.status === "loading") return note("Loading...");
  if (state.status === "missing") return note("Page not found", "We could not find this business.");
  if (state.status === "unpublished") return note("Coming soon", "This page has not been published yet.");
  if (state.status === "error") return note("Something went wrong", state.message);
  return <Storefront {...state.data} />;
}

/* ---------- storefront ---------- */
function Storefront({ biz, page, cats, products: P, hero }) {
  const NAME = biz.name;
  const BRAND = (biz.short_name || biz.name).toUpperCase();
  const PHONE = biz.phone || "";
  const WA = waDigits(biz.whatsapp || biz.phone);
  const ADDRESS = biz.address || "";
  const HOURS = biz.opening_hours || "";
  const DEST = [NAME, ADDRESS].filter(Boolean).join(", ");
  const HELLO = `Hello ${NAME}, `;
  const wa = (t) => `https://wa.me/${WA}?text=${encodeURIComponent(t)}`;
  const tel = PHONE ? `tel:${PHONE.replace(/[^\d+]/g, "")}` : "";

  const headline = page.headline || biz.tagline || NAME;
  const sub = page.subheadline || biz.description || "";

  const STEPS = [
    ["Pick a piece", "Browse the pieces above" + (ADDRESS ? " or visit us in person." : ".")],
    ["Message us", "Tap Order on WhatsApp on any piece and send us the message."],
    ["Choose your options", "Tell us the details you prefer, and ask for the price."],
    ["Receive your order", "Collect it from us or ask about delivery."],
  ];
  const FAQ = [
    ADDRESS && ["Where are you located?", `${ADDRESS}. Tap Get directions for a route from where you are.`],
    HOURS && ["When are you open?", HOURS],
    ["How do I get a price?", "Message us on WhatsApp with the piece you like and we will reply with the price."],
    ["Do you deliver?", "Ask us about delivery when you message us, and tell us your location."],
  ].filter(Boolean);

  const [bar, setBar] = useState(true);
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [q, setQ] = useState("");
  const [slug, setSlug] = useState("");
  const [dir, setDir] = useState(false);
  const [toast, setToast] = useState("");
  const [room, setRoom] = useState(false);

  useEffect(() => {
    const h = () => { try { setSlug(decodeURIComponent(location.hash.slice(1))); } catch { setSlug(location.hash.slice(1)); } };
    h();
    window.addEventListener("hashchange", h);
    return () => window.removeEventListener("hashchange", h);
  }, []);

  const product = P.find((x) => x.s === slug);
  useEffect(() => {
    setRoom(false);
    setToast("");
    if (product) window.scrollTo(0, 0);
    else if (slug) document.getElementById(slug)?.scrollIntoView();
  }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(
    () => P.filter((p) => (filter === "All" || p.c === filter) && (!query || (p.n + " " + p.c).toLowerCase().includes(query.toLowerCase()))),
    [P, filter, query]
  );
  const toShop = () => (product ? (location.hash = "shop") : document.getElementById("shop")?.scrollIntoView());
  const setCat = (c) => { setFilter(c); setQuery(""); setQ(""); toShop(); };
  const closeDir = () => setDir(false);
  const link = (s) => location.origin + location.pathname + "#" + s;

  const share = (p) => navigator.share ? navigator.share({ title: `${p.n} | ${NAME}`, text: `${p.n} at ${NAME}`, url: link(p.s) }).catch(() => {}) : copy(p);
  const copy = (p) => navigator.clipboard?.writeText(link(p.s)).then(() => setToast("Link copied."), () => setToast("Press and hold the link above to copy it."));

  const WaBtn = ({ text, label, className = btn("wa") }) =>
    WA ? <a target="_blank" rel="noopener" href={wa(text)} className={className}>{label}</a> : null;

  return (
    <div className="bg-white text-[15px] leading-[1.55] text-[#1a100a] [font-family:var(--f-body),system-ui,sans-serif] [&_a]:no-underline">
      {bar && (ADDRESS || PHONE) && (
        <div className="relative bg-[#5a4636] px-10 py-[9px] text-center text-[13px] text-white">
          {ADDRESS && <>Visit us: {ADDRESS}</>}{ADDRESS && PHONE && " · "}{PHONE && <>Call {PHONE}</>}
          <button aria-label="Close" onClick={() => setBar(false)} className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer text-xl leading-none">×</button>
        </div>
      )}

      <div className={W}>
        <div className="grid grid-cols-[1fr_auto] items-center gap-4 pb-3.5 pt-[22px] min-[760px]:grid-cols-[1fr_auto_1fr]">
          <form role="search" onSubmit={(e) => { e.preventDefault(); setQuery(q); setFilter("All"); toShop(); }} className="order-last col-span-2 flex h-10 border border-[#1a100a] bg-white min-[760px]:order-first min-[760px]:col-span-1 min-[760px]:max-w-[300px]">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="What can we help you find?" aria-label="Search" className="min-w-0 flex-1 bg-transparent px-3 text-[13px] focus:outline-none" />
            <button aria-label="Search" className="grid cursor-pointer place-items-center px-3"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg></button>
          </form>
          <a href="#top" onClick={() => { if (product) location.hash = ""; }} className="text-left min-[760px]:text-center">
            <b className="block pl-0 font-[family-name:var(--f-logo)] text-[clamp(30px,4vw,42px)] font-medium leading-none tracking-[.16em] min-[760px]:pl-[.16em]">{BRAND}</b>
            {biz.short_name && <small className="mx-auto mt-[5px] block max-w-[260px] truncate text-[10px] uppercase tracking-[.3em] text-[#6b6159]">{NAME}</small>}
          </a>
          <div className="flex items-center justify-end gap-[18px]">
            {WA && <a target="_blank" rel="noopener" aria-label={`WhatsApp ${BRAND}`} href={wa(HELLO + "I would like to talk to you about your products.")} className="grid h-[34px] w-[34px] place-items-center"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4 20l1.2-4A8 8 0 1 1 8 18.8z" /><path d="M9 9c0 3 3 6 6 6l1.5-1.5-2-1-1 .8c-1-.4-2-1.4-2.4-2.4l.8-1-1-2z" /></svg></a>}
            {tel && <a href={tel} aria-label="Call" className="grid h-[34px] w-[34px] place-items-center"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z" /></svg></a>}
          </div>
        </div>
        <nav className={`flex gap-[clamp(14px,2.2vw,30px)] overflow-x-auto whitespace-nowrap pb-4 pt-1.5 min-[760px]:justify-center ${NOBAR}`}>
          {["All", ...cats].map((c) => (
            <button key={c} onClick={() => setCat(c)} aria-current={filter === c} className="cursor-pointer px-0.5 py-1.5 text-[13px] font-medium uppercase tracking-[.12em] hover:underline hover:underline-offset-[6px] aria-[current=true]:underline aria-[current=true]:underline-offset-[6px]">{c === "All" ? "Shop all" : c}</button>
          ))}
          {(ADDRESS || HOURS) && <a href="#visit" className="px-0.5 py-1.5 text-[13px] font-medium uppercase tracking-[.12em] hover:underline hover:underline-offset-[6px]">Visit us</a>}
        </nav>
      </div>

      {product ? (
        <div className={W}>
          <div className="py-[18px] text-[13px] text-[#6b6159]"><a href="#shop" className="hover:underline">Shop</a>{product.c && <> / <a href="#shop" onClick={(e) => { e.preventDefault(); setCat(product.c); }} className="hover:underline">{product.c}</a></>} / {product.n}</div>
          <div className="grid gap-[clamp(24px,5vw,64px)] pb-[30px] min-[860px]:grid-cols-[1.3fr_1fr]">
            <div className={`${TILE} ${H} group aspect-[4/3] bg-[#f0efec] text-[30px] text-[#8a7a6a]`}><span>{product.n}</span><Img src={product.img} name={product.n} /></div>
            <div>
              {product.c && <div className="text-xs uppercase tracking-[.16em] text-[#6b6159]">{product.c}</div>}
              <h1 className={`${H} mb-3 mt-1.5 text-[clamp(30px,3.6vw,46px)] leading-[1.1]`}>{product.n}</h1>
              <Price p={product} big />
              {product.l && <p className="whitespace-pre-line text-[#6b6159]">{product.l}</p>}
              <ul className="list-disc pl-[18px] text-[#6b6159]">
                {ADDRESS && <li>Visit us at {ADDRESS}</li>}
                {HOURS && <li>{HOURS}</li>}
                <li>Message us for options and delivery</li>
              </ul>
              <div className="mt-[18px] flex flex-wrap items-center gap-2.5">
                <WaBtn text={`${HELLO}I am interested in the ${product.n}. ${link(product.s)}`} label="Order on WhatsApp" />
                {ADDRESS && <button type="button" onClick={() => setDir(true)} className={btn()}>Get directions</button>}
              </div>
              {product.img && (
                <button type="button" onClick={() => setRoom(true)} className={`${btn()} mt-2.5 w-full !bg-[#1a100a] !text-white hover:!bg-[#5a4636]`}>See it in your room</button>
              )}
              <div className="mt-[26px] border-t border-[#e4e0d8] pt-[18px]">
                <b>Share this piece</b>
                <input readOnly value={link(product.s)} onFocus={(e) => e.target.select()} aria-label="Link to this piece" className="my-2.5 w-full border border-[#e4e0d8] bg-[#f0efec] p-[11px] text-[13px]" />
                <div className="flex flex-wrap items-center gap-2.5">
                  <button className={btn("light", true)} onClick={() => share(product)}>Share</button>
                  <button className={btn("light", true)} onClick={() => copy(product)}>Copy link</button>
                  <a target="_blank" rel="noopener" className={btn("light", true)} href={"https://wa.me/?text=" + encodeURIComponent(`${product.n} at ${NAME}: ${link(product.s)}`)}>Send on WhatsApp</a>
                </div>
                <div role="status" className="mt-1.5 min-h-5 text-[13px] text-[#8a5a1a]">{toast}</div>
              </div>
            </div>
          </div>
          {P.length > 1 && (
            <section className={`${SEC} pb-[90px]`}>
              <h2 className={SEC_H}>More pieces</h2>
              <Rail n={8}>{P.filter((x) => x !== product && x.c === product.c).concat(P.filter((x) => x.c !== product.c)).slice(0, 8).map((p) => <Card key={p.s} p={p} />)}</Rail>
            </section>
          )}
          {WA && (
            <div className="fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom,0px))] z-30 flex gap-2 min-[860px]:hidden">
              {product.img && <button type="button" onClick={() => setRoom(true)} className={`${btn()} flex-1 !bg-[#1a100a] !px-3 !text-white shadow-[0_8px_24px_rgba(0,0,0,.3)]`}>In your room</button>}
              <a target="_blank" rel="noopener" href={wa(`${HELLO}I am interested in the ${product.n}. ${link(product.s)}`)} className={`${btn("wa")} flex-1 !px-3 shadow-[0_8px_24px_rgba(0,0,0,.3)]`}>Order</a>
            </div>
          )}
        </div>
      ) : (
        <>
          <div id="top" className="relative grid h-[min(78vh,720px)] min-h-[460px] place-items-center overflow-hidden bg-[#1a100a] text-center text-white" style={hero ? { background: `url("${hero}") center/cover, #1a100a` } : undefined}>
            <div className="absolute inset-0 bg-[linear-gradient(rgba(14,8,4,.55),rgba(14,8,4,.72)),radial-gradient(circle_at_50%_30%,rgba(184,137,63,.18),transparent_60%)]" />
            <div className="relative z-[2] px-5">
              <div className="text-[clamp(14px,2vw,20px)] font-medium uppercase tracking-[.18em]">{NAME}</div>
              <h1 className={`${H} mb-2 mt-3.5 text-[clamp(40px,8vw,104px)] leading-[1.02]`}>{headline}</h1>
              {sub && <p className="mx-auto mb-[26px] max-w-[720px] text-[clamp(16px,2vw,22px)] tracking-[.05em]">{sub}</p>}
              <div className="flex flex-wrap justify-center gap-3">
                <a href="#shop" className="inline-block cursor-pointer border border-white bg-white px-10 py-3.5 text-sm uppercase tracking-[.14em] text-[#1a100a] hover:bg-[#f0efec]">Shop now</a>
                {ADDRESS && <button type="button" onClick={() => setDir(true)} className="inline-block cursor-pointer border border-white px-10 py-3.5 text-sm uppercase tracking-[.14em] hover:bg-white hover:text-[#1a100a]">Get directions</button>}
              </div>
            </div>
          </div>

          {(HOURS || ADDRESS || WA || PHONE) && (
            <div className="bg-[#0d0606] pb-[38px] pt-[34px] text-center text-white">
              <div className={W}>
                <h2 className={`${H} mb-[26px] flex items-center gap-[26px] text-[clamp(28px,3.4vw,44px)] before:h-px before:flex-1 before:bg-[#4a403c] before:content-[''] after:h-px after:flex-1 after:bg-[#4a403c] after:content-['']`}>Visit us</h2>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-[22px]">
                  {[
                    HOURS && ["Opening hours", HOURS],
                    ADDRESS && ["Find us", ADDRESS],
                    WA && ["Order on WhatsApp", "Send us the piece you like"],
                    PHONE && ["Call us", PHONE],
                  ].filter(Boolean).map(([a, b]) => (
                    <div key={a}><b className={`${H} block text-[clamp(19px,2vw,26px)]`}>{a}</b><span className="text-[13px] text-[#c9beb6]">{b}</span></div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className={W}>
            {cats.length > 0 && (
              <section className={SEC}>
                <h2 className={SEC_H}>Shop by category</h2>
                <Rail n={cats.length}>
                  {cats.map((c) => {
                    const f = P.filter((p) => p.c === c);
                    return (
                      <a key={c} href="#shop" onClick={(e) => { e.preventDefault(); setCat(c); }} className={`group block ${RAIL_ITEM}`}>
                        <div className={`${TILE} ${H} bg-gradient-to-br from-[#7a5236] to-[#c9a37a] text-white`}>
                          <span>{c}</span>{f[0]?.img && <Img src={f[0].img} name={c} />}
                          <span className="absolute bottom-2.5 left-3 z-[2] font-[family-name:var(--f-body)] text-[13px] uppercase tracking-[.06em] [text-shadow:0_1px_6px_rgba(0,0,0,.5)]">{f.length} {f.length === 1 ? "piece" : "pieces"}</span>
                        </div>
                        <span className="mt-3 block text-[15px]">{c}</span>
                      </a>
                    );
                  })}
                </Rail>
              </section>
            )}

            <section id="shop" className={SEC}>
              <h2 className={SEC_H}>{filter === "All" ? "Our pieces" : filter}</h2>
              <p className={SUB}>Open a piece to preview it, then message us to order.</p>
              {list.length ? <Rail n={list.length + filter + query}>{list.map((p) => <Card key={p.s} p={p} />)}</Rail> : <div className="py-10 text-center text-[#6b6159]">{P.length ? "No pieces match that." : "No products have been added yet."}{WA && " Message us on WhatsApp and we will help you find it."}</div>}
            </section>

            <section id="how" className={SEC}>
              <h2 className={SEC_H}>How to order</h2>
              <p className={SUB}>Simple steps from picking a piece to having it at home.</p>
              <div className="mt-[30px] grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-[18px]">
                {STEPS.map(([t, d], i) => (
                  <div key={t} className="bg-[#f0efec] p-[26px_22px]">
                    <div className={`${H} mb-3 grid h-9 w-9 place-items-center rounded-full bg-[#1a100a] text-base text-white`}>{i + 1}</div>
                    <h3 className={`${H} mb-1.5 text-[19px]`}>{t}</h3>
                    <p className="m-0 text-sm text-[#6b6159]">{d}</p>
                  </div>
                ))}
              </div>
            </section>

            <section id="faq" className={SEC}>
              <h2 className={SEC_H}>Questions</h2>
              <div className="mx-auto mt-[30px] max-w-[760px]">
                {FAQ.map(([qn, a]) => (
                  <details key={qn} className="group border-b border-[#e4e0d8] py-4">
                    <summary className={`${H} flex cursor-pointer list-none justify-between gap-4 text-lg [&::-webkit-details-marker]:hidden`}>{qn}<span className="text-[22px] leading-none group-open:hidden">+</span><span className="hidden text-[22px] leading-none group-open:inline">−</span></summary>
                    <p className="mt-2.5 text-[#6b6159]">{a}</p>
                  </details>
                ))}
              </div>
            </section>
          </div>

          {(WA || tel) && (
            <section className="mt-[clamp(44px,6vw,80px)] bg-[#0d0606] py-[clamp(44px,6vw,76px)] text-center text-white">
              <div className={W}>
                <h2 className={`${H} mb-3 text-[clamp(28px,4vw,48px)]`}>Ready to order?</h2>
                <p className="mb-6 text-[#c9beb6]">Send us the piece you like and we will take it from there.</p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <WaBtn text={HELLO + "I would like to talk to you about your products."} label="Chat on WhatsApp" />
                  {tel && <a href={tel} className={btn()}>Call us</a>}
                </div>
              </div>
            </section>
          )}

          {(ADDRESS || HOURS) && (
            <section id="visit" className="bg-[#f0efec] py-[clamp(44px,6vw,80px)]">
              <div className={`${W} grid items-center gap-[clamp(24px,5vw,70px)] min-[860px]:grid-cols-[1.2fr_1fr]`}>
                <div>
                  <h2 className={`${H} text-[clamp(30px,4vw,50px)]`}>Come and see the pieces in person.</h2>
                  <address className="mt-4 whitespace-pre-line not-italic text-[#6b6159]">
                    {ADDRESS}{ADDRESS && HOURS && "\n"}{HOURS}
                    {PHONE && <>{"\n"}<a href={tel}><b>{PHONE}</b></a></>}
                  </address>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <WaBtn text={HELLO + "I would like to visit."} label="WhatsApp us" />
                  {ADDRESS && <button type="button" onClick={() => setDir(true)} className={btn()}>Get directions</button>}
                </div>
              </div>
            </section>
          )}
        </>
      )}

      <footer className="bg-[#0d0606] py-[30px] text-[13px] text-[#b9a89a]">
        <div className={`${W} flex flex-wrap justify-between gap-x-7 gap-y-2`}>
          <span>© {NAME}{ADDRESS && `, ${ADDRESS}`}</span>
          {PHONE && <a href={tel}>{PHONE}</a>}
        </div>
      </footer>

      <Directions open={dir} onClose={closeDir} name={NAME} address={ADDRESS} dest={DEST} />
      {room && product && (
        <RoomPreview
          key={product.s}
          onClose={() => setRoom(false)}
          bizSlug={biz.slug}
          product={product}
          waHref={WA ? wa(`${HELLO}I tried the ${product.n} in my room and I like it. ${link(product.s)}`) : ""}
        />
      )}
    </div>
  );
}
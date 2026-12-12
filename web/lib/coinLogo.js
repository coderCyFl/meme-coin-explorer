// Flat coin logos and brand colours. Does not load three.js or coin3d.js.
const BRAND = { BTC: "#F7931A", ETH: "#8A92B2", SOL: "#9945FF", BNB: "#F0B90B", DOGE: "#C2A633", PEPE: "#4C9540",
  WIF: "#B98C6A", BONK: "#F5A524", SHIB: "#E8452C", XRP: "#9AA4B2", FLOKI: "#D9822B", SUI: "#4DA2FF", TRUMP: "#C9A227",
  NEIRO: "#E9A23B", PNUT: "#B9783F", POPCAT: "#D9C9B6", FET: "#2A3B6E", TURBO: "#6CC24A", MOODENG: "#9B7B6A",
  AVAX: "#E84142", LINK: "#2A5ADA", WLD: "#9AA4B2", ENA: "#9AA4B2", MEW: "#E8414F", PENGU: "#7FB5E8", GOAT: "#8A8A8A",
  BOME: "#5C9A3A", ORDI: "#9AA4B2", MEME: "#D4A13A", FARTCOIN: "#7C8A5A" };
const SWATCH = ["#F0B90B", "#0ECB81", "#3B82F6", "#A855F7", "#F97316", "#14B8A6", "#EC4899", "#94A3B8"];
const learned = {};
function colorFor(base) {
  if (BRAND[base]) return BRAND[base];
  if (learned[base]) return learned[base];
  let h = 0; for (const ch of String(base)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SWATCH[h % SWATCH.length];
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  return "#" + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
/** Most saturated average colour of a logo (for coins without a brand colour). */
function learnColor(base, img) {
  if (BRAND[base] || learned[base]) return;
  try {
    const c = document.createElement("canvas"); c.width = c.height = 24;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0, 24, 24);
    const d = g.getImageData(0, 0, 24, 24).data; let r = 0, gg = 0, b = 0, w = 0;
    for (let i = 0; i < d.length; i += 4) {
      const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
      const sat = mx ? (mx - mn) / mx : 0, wt = (d[i + 3] / 255) * (0.15 + sat);
      r += d[i] * wt; gg += d[i + 1] * wt; b += d[i + 2] * wt; w += wt;
    }
    if (w > 0) learned[base] = "#" + [r / w, gg / w, b / w].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  } catch (_) {}
}

/* ---------------- logos ---------------- */
const LOCAL = new Set(["AVAX", "BNB", "BOME", "BONK", "BTC", "DOGE", "ENA", "ETH", "FARTCOIN", "FET", "FLOKI", "GOAT", "LINK", "MEME",
  "MEW", "MOODENG", "NEIRO", "ORDI", "PENGU", "PEPE", "PNUT", "POPCAT", "SHIB", "SOL", "SUI", "TRUMP", "TURBO", "WIF", "WLD", "XRP"]);
let assets = {}; // base → { n: name, l: logo url } from data/bn_assets.json
function setAssets(a) { assets = a || {}; }
function logoSources(base) {
  const out = [];
  if (globalThis.COIN_LOGOS && globalThis.COIN_LOGOS[base]) out.push(globalThis.COIN_LOGOS[base]);
  else if (LOCAL.has(base) && !globalThis.COIN_LOGOS) out.push("img/coins/" + base + ".png");
  const bn = assets[base] && assets[base].l;
  if (bn) { out.push(bn); out.push("https://images.weserv.nl/?w=256&url=" + encodeURIComponent(bn.replace(/^https?:\/\//, ""))); }
  return out;
}
/** First logo URL for a plain <img> (no CORS needed). */
function logoUrl(base) { return logoSources(base)[0] || null; }

export function coinLogo(base) {
  const c = colorFor(base);
  return { color: c, light: shade(c, 0.25), dark: shade(c, -0.25), logo: logoUrl(base) };
}

export function setCoinAssets(a) {
  setAssets(a);
}

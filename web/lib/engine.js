/* Crypto.M engine for the Next/React screens. Paper trading + scoring state. No three.js / coin3d.js. */
import { coinLogo, setCoinAssets } from "./coinLogo.js";
function I18N() { return globalThis.I18N || { lang: "en", setLang() {} }; }
const Strategy = new Proxy({}, { get: (_, k) => globalThis.Strategy[k] });
const Market = new Proxy({}, { get: (_, k) => globalThis.Market[k] });
function t(key, vars) {
  if (!globalThis.I18N || !globalThis.I18N.t) return key;
  return globalThis.I18N.t(key, vars);
}
const listeners = new Set();
let rev = 0;
function notify() {
  rev += 1;
  for (const fn of listeners) fn();
}
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function getRev() { return rev; }

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
    set(k, v) { try { const raw = JSON.stringify(v); localStorage.setItem(k, raw); return localStorage.getItem(k) === raw; } catch (_) { return false; } },
  };
  const RESCAN_MS = 2 * 60 * 1000, FEE = 0.001, MAX_LEV = 50;
  const LEVS = [1, 2, 3, 5, 10, 20, 50];
  const liqPrice = (entry, lev) => entry * (1 - 0.9 / Math.max(1, lev));
  const isDesk = () => typeof matchMedia === "function" && matchMedia("(min-width: 1080px)").matches;

  /* ---------- formatting ---------- */
  const nf = (d) => new Intl.NumberFormat("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  function fmtPrice(p) {
    if (!isFinite(p)) return "–";
    if (p >= 1000) return "$" + nf(0).format(p);
    if (p >= 1) return "$" + nf(p >= 100 ? 2 : 3).format(p);
    return "$" + Number(p.toPrecision(4)).toString().replace(/e-(\d+)/, (_, x) => "e-" + x);
  }
  const fmtUsd = (v) => (v < 0 ? "−$" : "$") + nf(2).format(Math.abs(v));
  const fmtUsdS = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + "$" + nf(2).format(Math.abs(v));
  const fmtPct = (v, d) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v * 100).toFixed(d ?? 1) + "%";
  const fmtVol = (v) => "$" + (v >= 1e9 ? (v / 1e9).toFixed(2) + "B" : v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : nf(0).format(v));
  const fmtTime = (ms) => new Date(ms).toLocaleTimeString(I18N().lang === "zh" ? "zh-HK" : "en-GB", { hour: "2-digit", minute: "2-digit" });
  const fmtDT = (ms) => new Date(ms).toLocaleString(I18N().lang === "zh" ? "zh-HK" : "en-GB", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const fmtDur = (ms) => { const m = Math.round(ms / 60000); return m < 60 ? m + "m" : Math.floor(m / 60) + "h " + (m % 60) + "m"; };
  function fmtAge(ms) {
    if (!ms) return "";
    const sec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (sec < 60) return t("status.ageSec", { n: sec });
    const min = Math.floor(sec / 60);
    if (min < 60) return t("status.ageMin", { n: min });
    return t("status.ageHr", { n: Math.floor(min / 60) });
  }
  const sign = (v) => (v > 0 ? "up" : v < 0 ? "down" : "flat");

  /* ---------- state ---------- */
  const S = {
    market: null, ticks: {}, series: {}, btc: null, scores: {}, bt: null, scanAt: 0, scanning: false, prog: [0, 0],
    filter: "all", sort: "score", q: "", selected: null, trade: null, podium: null, viewer: null,
    gTicks: {}, gMode: "gainers", gHideLow: false, gAt: 0, gLoading: false, gQ: "",
    mTicks: {}, mAt: 0, mLoading: false,
    awDoc: null, awAt: 0, awLoading: false,
    view: "radar", sheetOpen: false, toast: "", authOpen: false, authErr: "", ask: null,
  };
  const G_TOP = 20, G_VOL_FLOOR = 1e6;
  let closestSig = "", gainerSig = "";
  function softFlash(el) {
    if (!el) return;
    el.classList.remove("soft-flash");
    void el.offsetWidth;
    el.classList.add("soft-flash");
    clearTimeout(el._flashT);
    el._flashT = setTimeout(() => el.classList.remove("soft-flash"), 1100);
  }
  function flashIfMoved(sigRef, key, el) {
    if (!key) return sigRef;
    if (sigRef && sigRef !== key) softFlash(el);
    return key || sigRef;
  }

  /* ================= accounts ================= */
  const AUTH_KEY = "cm2:auth";
  let auth = store.get(AUTH_KEY, { users: {}, session: null });
  if (!auth || typeof auth.users !== "object") auth = { users: {}, session: null };
  const currentUser = () => (auth.session && auth.users[auth.session] ? auth.session : null);
  const normId = (s) => String(s || "").trim().toLowerCase();
  const validId = (u) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(u) || /^[a-z0-9._-]{3,32}$/.test(u);
  async function hashPass(salt, pass) {
    const data = new TextEncoder().encode(salt + ":" + pass);
    if (crypto.subtle) { const h = await crypto.subtle.digest("SHA-256", data); return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join(""); }
    let h = 2166136261; for (const b of data) { h ^= b; h = Math.imul(h, 16777619); } return "f" + (h >>> 0).toString(16);
  }
  const randSalt = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");

  let authMode = "login";
  function openAuth(mode) {
    authMode = mode;
    S.authOpen = true;
    S.authErr = "";
    notify();
  }
  function authError(msg) { S.authErr = msg; notify(); }
  async function submitAuth(idValue, passValue) {
    const u = normId(idValue), pw = passValue;
    if (!validId(u)) return authError(t("auth.e.id"));
    if (String(pw).length < 6) return authError(t("auth.e.pass"));
    auth = store.get(AUTH_KEY, auth);
    const rec = auth.users[u];
    if (authMode === "signup") {
      if (rec) return authError(t("auth.e.taken", { u }));
      const salt = randSalt();
      auth.users[u] = { salt, hash: await hashPass(salt, pw), created: Date.now() };
      const guest = store.get(pfKey(null)); if (guest && !store.get(pfKey(u))) store.set(pfKey(u), guest);
    } else {
      if (!rec) return authError(t("auth.e.none", { u }));
      if ((await hashPass(rec.salt, pw)) !== rec.hash) return authError(t("auth.e.wrong", { u }));
    }
    savePf();
    auth.session = u;
    if (!store.set(AUTH_KEY, auth)) { auth.session = null; return authError(t("auth.e.save")); }
    S.authOpen = false;
    loadPf();
    toast(t(authMode === "signup" ? "auth.ok.signup" : "auth.ok.login", { u }));
    notify();
  }
  function logout() {
    savePf(); auth.session = null; store.set(AUTH_KEY, auth);
    loadPf(); paintAcct(); renderPortfolio(); toast(t("auth.ok.out"));
  }
  function paintAcct() { notify(); }
  async function acctClick() {
    if (currentUser()) { if (await ask(t("acct.askOut", { u: currentUser() }), t("acct.logout"))) logout(); }
    else openAuth("login");
  }
  /** In-page confirm (native confirm() is blocked in some embeds and looks dated on phones). */
  function ask(msg, okLabel) {
    return new Promise((res) => {
      S.ask = { msg, okLabel, res };
      notify();
    });
  }
  function answerAsk(v) {
    const a = S.ask;
    S.ask = null;
    notify();
    if (a && a.res) a.res(!!v);
  }

  /* ================= paper portfolio ================= */
  const pfKey = (u) => "cm2:pf:" + (u || "guest");
  const fresh = (start) => ({ start, cash: start, positions: [], history: [], created: Date.now() });
  let P = fresh(5000);
  function migratePos(x) {
    if (x.auto == null) x.auto = true;
    if (!(x.liq > 0) && x.entry > 0 && x.lev > 0) x.liq = liqPrice(x.entry, x.lev);
    return x;
  }
  function loadPf() {
    const p = store.get(pfKey(currentUser()));
    P = p && Array.isArray(p.positions) ? p : fresh(5000);
    P.positions = (P.positions || []).map(migratePos);
    if (P.cash < 0) P.cash = 0;
  }
  function savePf() { if (Array.isArray(P.history) && P.history.length > 300) P.history.length = 300; if (P.cash < 0) P.cash = 0; store.set(pfKey(currentUser()), P); }
  const priceOf = (sym) => (S.ticks[sym] ? S.ticks[sym].price : NaN);
  const posValue = (x, p) => x.frac * x.margin + x.frac * x.qty * (p - x.entry);
  function equity() { let e = P.cash; for (const x of P.positions) { const p = priceOf(x.sym); e += posValue(x, isFinite(p) ? p : x.entry); } return e; }

  function openTrade(sym, amount, lev, auto) {
    ensureTick(sym);
    const r = S.scores[sym], tk = S.ticks[sym];
    if (!tk) return false;
    lev = Math.min(MAX_LEV, Math.max(1, +lev || 1));
    const price = tk.price, notional = amount * lev, fee = notional * FEE;
    if (amount + fee > P.cash + 1e-9) { toast(t("t.nocash")); return false; }
    const atr = r && r.metrics ? r.metrics.atr : price * 0.02;
    const plan = Strategy.planFor(price, atr);
    const useAuto = auto !== false;
    P.cash -= amount + fee;
    P.positions.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), sym, base: tk.base, entry: price,
      qty: notional / price, margin: amount, lev, liq: liqPrice(price, lev), auto: useAuto,
      stop: plan.stop, t1: plan.t1, t2: plan.t2, half: false, frac: 1,
      openedAt: Date.now(), until: Date.now() + plan.holdHours * 3600e3, score: r ? r.score : 0, realized: -fee, notes: [] });
    savePf(); return true;
  }
  function isTokenizedSym(sym) {
    const base = String(sym || "").replace(/USDT$/, "");
    return !!(S.tokenized && S.tokenized.has(base));
  }
  /** Merge a Gainers-board tick into S.ticks so detail/Buy work outside the score universe. Never re-inject bStocks. */
  function ensureTick(sym) {
    if (isTokenizedSym(sym)) { if (S.ticks[sym]) delete S.ticks[sym]; return null; }
    if (S.ticks[sym]) return S.ticks[sym];
    const g = S.gTicks[sym] || S.mTicks[sym];
    if (g) { S.ticks[sym] = Object.assign({}, g); return S.ticks[sym]; }
    return null;
  }
  function closePart(x, f, price, how) {
    f = Math.min(f, x.frac);
    if (f <= 0) return;
    let exit = price;
    if (how === "liq") {
      const floor = x.liq > 0 ? x.liq : liqPrice(x.entry, x.lev);
      exit = Math.max(price, floor);
    }
    let part = f * x.margin + f * x.qty * (exit - x.entry);
    let fee = f * x.qty * exit * FEE;
    let proceeds = part - fee;
    // Loss incl fees never exceeds remaining margin; cash never goes negative from this close.
    const marginLeft = f * x.margin;
    if (how === "liq" && proceeds < 0) proceeds = 0;
    if (how === "liq" && marginLeft - proceeds > marginLeft + 1e-9) proceeds = 0;
    if (how === "liq") proceeds = Math.max(0, Math.min(marginLeft, proceeds));
    P.cash += proceeds;
    if (P.cash < 0) P.cash = 0;
    x.realized += proceeds - marginLeft;
    x.frac -= f;
    x.notes.push(how);
    if (x.frac <= 1e-9) {
      P.positions = P.positions.filter((y) => y !== x);
      P.history.unshift({ sym: x.sym, base: x.base, entry: x.entry, exit, openedAt: x.openedAt, closedAt: Date.now(),
        pnl: x.realized, pct: x.realized / x.margin, how: x.notes, lev: x.lev, margin: x.margin, auto: !!x.auto });
    }
  }
  /** Exits: always liquidation; when auto on also stop / targets / time. Manual sell is always available. */
  function checkExits() {
    let changed = false;
    for (const x of [...P.positions]) {
      const p = priceOf(x.sym); if (!isFinite(p)) continue;
      const floor = x.liq > 0 ? x.liq : liqPrice(x.entry, x.lev);
      if (p <= floor) { closePart(x, x.frac, p, "liq"); changed = true; continue; }
      if (x.auto === false) continue;
      if (p <= x.stop) { closePart(x, x.frac, x.stop, x.half ? "be" : "stop"); changed = true; continue; }
      if (!x.half && p >= x.t1) { closePart(x, 0.5, x.t1, "t1"); x.half = true; x.stop = x.entry; changed = true; }
      if (x.half && p >= x.t2 && x.frac > 0) { closePart(x, x.frac, x.t2, "t2"); changed = true; continue; }
      if (Date.now() >= x.until && x.frac > 0) { closePart(x, x.frac, p, "time"); changed = true; }
    }
    if (changed) { savePf(); renderPortfolio(); }
  }

  /* ================= market + scoring ================= */
  function rescore() {
    for (const sym in S.series) {
      const s = S.series[sym], tk = S.ticks[sym]; if (!tk) continue;
      S.scores[sym] = Strategy.scoreAt(s, s.n - 1, S.btc, tk.price);
    }
  }
  async function scan() {
    if (S.scanning) return; S.scanning = true; paintStatus();
    try {
      const { ticks, series } = await S.market.scan((d, n) => { S.prog = [d, n]; paintStatus(); });
      S.tokenized = await Market.loadTokenizedBases();
      S.ticks = {}; for (const tk of ticks) { if (!isTokenizedSym(tk.sym)) S.ticks[tk.sym] = tk; }
      S.series = series;
      if (S.series) { for (const sym of Object.keys(S.series)) { if (isTokenizedSym(sym) && sym !== "BTCUSDT") delete S.series[sym]; } }
      S.scores = {}; // drop leftover scores (e.g. SOXSB) from a prior universe
      S.btc = Strategy.indexSeries(series.BTCUSDT);
      if (!S.ticks.BTCUSDT && series.BTCUSDT) { const b = series.BTCUSDT; S.ticks.BTCUSDT = { sym: "BTCUSDT", base: "BTC", name: "Bitcoin", price: b.c[b.n - 1], open24: b.c[b.n - 97], qv24: 0 }; }
      rescore(); S.scanAt = Date.now();
      logSignals();
      if (S.selected && (isTokenizedSym(S.selected) || (!S.ticks[S.selected] && !S.gTicks[S.selected]))) S.selected = null;
      if (!S.selected) { const top = ranked("early")[0] || ranked("all")[0]; if (top && isDesk()) S.selected = top; }
      const snap = takeRadarSnap();
      const closestKey = snap.slice(0, 10).map((x) => x.sym).join(",");
      closestSig = flashIfMoved(closestSig, closestKey, $("#closestList"));
      renderAll();
      setTimeout(() => { S.bt = Strategy.backtest(S.series, S.btc); renderBacktest(); renderHero(); }, 50);
    } catch (e) {
      console.warn("scan failed", e);
      if (S.market.mode === "live") { S.market = Market.demo; toast(t("status.demoWhy")); S.scanning = false; return scan(); }
    } finally { S.scanning = false; paintStatus(); }
  }
  function onPrices(m) {
    for (const sym in m) {
      const raw = m[sym];
      const px = typeof raw === "number" ? raw : +raw.c;
      if (!isFinite(px)) continue;
      const tk = S.ticks[sym];
      if (tk) {
        tk.price = px;
        if (raw && typeof raw === "object") {
          if (isFinite(+raw.o) && +raw.o > 0) tk.open24 = +raw.o;
          if (isFinite(+raw.q) && +raw.q > 0) tk.qv24 = +raw.q;
        }
        const s = S.series[sym]; if (s) { const i = s.n - 1; s.c[i] = px; if (px > s.h[i]) s.h[i] = px; if (px < s.l[i]) s.l[i] = px; }
      }
      const g = S.gTicks[sym];
      if (g) {
        g.price = px;
        if (raw && typeof raw === "object") {
          if (isFinite(+raw.o) && +raw.o > 0) g.open24 = +raw.o;
          if (isFinite(+raw.q) && +raw.q > 0) g.qv24 = +raw.q;
        }
      }
      const mk = S.mTicks[sym];
      if (mk) {
        mk.price = px;
        if (raw && typeof raw === "object") {
          if (isFinite(+raw.o) && +raw.o > 0) mk.open24 = +raw.o;
          if (isFinite(+raw.q) && +raw.q > 0) mk.qv24 = +raw.q;
        }
      }
    }
    checkExits(); scheduleLive(); scheduleGainers();
  }
  let liveT = 0, gLiveT = 0;
  function scheduleLive() {
    if (liveT) return;
    // One rescore → one radar snapshot → podium + Closest refresh together (never lists-only).
    liveT = setTimeout(() => { liveT = 0; rescore(); takeRadarSnap(); notify(); }, 1500);
  }
  /** Gainers board patches ≤1/s so taps are never swallowed. */
  function scheduleGainers() {
    if (gLiveT) return;
    gLiveT = setTimeout(() => { gLiveT = 0; notify(); }, 1000);
  }
  async function loadCatalog() {
    if (!S.market || S.mLoading) return;
    S.mLoading = true;
    try {
      S.tokenized = await Market.loadTokenizedBases();
      const ticks = await S.market.tickersCatalog();
      const map = {};
      for (const tk of ticks) { if (!isTokenizedSym(tk.sym)) map[tk.sym] = tk; }
      S.mTicks = map; S.mAt = Date.now();
    } catch (e) { console.warn("catalog load failed", e); }
    finally { S.mLoading = false; renderLists(); }
  }
  async function loadGainers() {
    if (!S.market || S.gLoading) return;
    S.gLoading = true; renderGainers();
    let movedKey = "";
    try {
      const ticks = await S.market.tickersAll();
      const map = {};
      for (const tk of ticks) map[tk.sym] = tk;
      S.gTicks = map; S.gAt = Date.now();
      movedKey = gainerSyms().join(",");
    } catch (e) { console.warn("gainers load failed", e); }
    finally {
      S.gLoading = false; renderGainers();
      if (movedKey) gainerSig = flashIfMoved(gainerSig, movedKey, $("#gainerList"));
    }
  }
  function coinQueryHit(tk, q) {
    if (!tk || !q) return !q;
    const sym = String(tk.sym || "").toUpperCase();
    const base = String(tk.base || sym.replace(/USDT$/, "")).toUpperCase();
    const name = String(tk.name || "").toUpperCase();
    return sym.includes(q) || base.includes(q) || name.includes(q);
  }
  function gainerSyms() {
    let list = Object.keys(S.gTicks);
    const q = (S.gQ || "").trim().toUpperCase();
    // Non-empty query: full tickersAll / gainerEligible list (no tab slice, no $1M hide, no G_TOP cap).
    if (q) {
      list = list.filter((s) => coinQueryHit(S.gTicks[s], q));
      const exact = (s) => {
        const tk = S.gTicks[s] || {};
        const base = String(tk.base || s.replace(/USDT$/, "")).toUpperCase();
        return (base === q || s === q || s === q + "USDT") ? 1 : 0;
      };
      list.sort((a, b) => exact(b) - exact(a) || (S.gTicks[b].qv24 || 0) - (S.gTicks[a].qv24 || 0));
      return list;
    }
    if (S.gHideLow) list = list.filter((s) => S.gTicks[s].qv24 >= G_VOL_FLOOR);
    const ch = (s) => { const tk = S.gTicks[s]; return tk.open24 > 0 ? tk.price / tk.open24 - 1 : 0; };
    if (S.gMode === "losers") list.sort((a, b) => ch(a) - ch(b));
    else if (S.gMode === "all") list.sort((a, b) => S.gTicks[b].qv24 - S.gTicks[a].qv24);
    else list.sort((a, b) => ch(b) - ch(a));
    // All: full tickersAll list. Gainers / Losers keep a top-20 board when search is empty.
    if (S.gMode === "all") return list;
    return list.slice(0, G_TOP);
  }
  function ranked(filter) {
    const out = [];
    for (const sym in S.scores) {
      const r = S.scores[sym];
      if (!r || !r.stage) continue;
      if (!S.ticks[sym] || isTokenizedSym(sym)) continue; // no leftover bStocks / prior-universe rows
      if (sym === "BTCUSDT" && filter !== "all") continue;
      // Stage chips: exact match only. "all" = every scored stage (early/build/late/quiet).
      if (filter === "all" || r.stage === filter) out.push(sym);
    }
    return out.sort((a, b) => (S.scores[b].score || 0) - (S.scores[a].score || 0));
  }
  /** Freeze ranked("all") scores once so podium + Closest never diverge mid-paint. */
  function takeRadarSnap() {
    const order = ranked("all");
    S.radarSnap = order.map((sym) => {
      const r = S.scores[sym], tk = S.ticks[sym];
      return { sym, score: r.score, stage: r.stage, ret1h: r.metrics.ret1h, base: tk ? tk.base : sym.replace(/USDT$/, "") };
    });
    return S.radarSnap;
  }
  function radarSnap() { return S.radarSnap && S.radarSnap.length ? S.radarSnap : takeRadarSnap(); }

  /* ================= signal log ================= */
  const LOG_KEY = "cm2:siglog";
  function logSignals() {
    const log = store.get(LOG_KEY, []), now = Date.now();
    for (const sym of ranked("early")) {
      if (log.some((x) => x.sym === sym && now - x.t < 4 * 3600e3)) continue;
      log.unshift({ sym, base: S.ticks[sym].base, t: now, price: S.ticks[sym].price, score: S.scores[sym].score, p1: null, p4: null, demo: S.market.mode === "demo" });
    }
    log.length = Math.min(log.length, 200);
    store.set(LOG_KEY, log); checkLog();
  }
  async function checkLog() {
    const log = store.get(LOG_KEY, []), now = Date.now(); let ch = false;
    for (const x of log) {
      for (const [k, h] of [["p1", 1], ["p4", 4]]) {
        if (x[k] != null || now < x.t + h * 3600e3) continue;
        let p = null;
        if (!x.demo && S.market.mode === "live") { try { p = await S.market.priceAt(x.sym, x.t + h * 3600e3); } catch (_) {} }
        if (p == null && x.demo) p = priceOf(x.sym);
        if (p != null && isFinite(p)) { x[k] = p; ch = true; }
      }
    }
    if (ch) store.set(LOG_KEY, log);
    renderLog();
  }

  /* ================= rendering ================= */
  /** Coin thumbnail: the 3D-rendered coin once ready, meanwhile the real logo (or initials) on a flat coin. */
  function badge() { notify(); }
  const thumbWait = new Set(); let thumbT = 0;
  function wantThumb() { notify(); }
  /** Full-body engineer mascot image (3D-rendered), empty until the renderer has made it. */
  function mascotImg() { notify(); }
  /** Swap the flat SVG icons for 3D-rendered ones once the renderer has made them. */
  function load3DIcons() { notify(); }
  function spark(s, w, h) {
    if (!s) return "";
    const n = 96, a = s.c.slice(s.n - n); let lo = Infinity, hi = -Infinity;
    for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const pts = Array.from(a, (v, i) => `${(i / (n - 1) * w).toFixed(1)},${(h - 2 - (v - lo) / (hi - lo || 1) * (h - 4)).toFixed(1)}`).join(" ");
    return `<svg class="spark ${sign(a[n - 1] - a[0])}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}"/></svg>`;
  }
  function scoreRing(score, stage) {
    const r = 17, c = 2 * Math.PI * r, off = c * (1 - score / 100);
    return `<span class="ring ${stage}" aria-label="${t("d.score")} ${score}"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="${r}"/><circle class="v" cx="20" cy="20" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/></svg><b>${score}</b></span>`;
  }
  function reasonChips(r) { return Strategy.reasons(r).map((x) => `<span class="chip ${x.k === "why.late" ? "late" : ""}">${esc(t(x.k, { v: x.v }))}</span>`).join(""); }

  function row(sym) {
    if (!S.scores[sym] || !S.ticks[sym]) return "";
    return `<li><button type="button" class="row ${S.selected === sym ? "sel" : ""}" data-sym="${esc(sym)}">${rowInner(sym)}</button></li>`;
  }
  function rowInner(sym) {
    const r = S.scores[sym], tk = S.ticks[sym]; if (!r || !tk || !r.stage || !r.metrics) return "";
    const ch24 = tk.open24 > 0 ? tk.price / tk.open24 - 1 : 0;
    return `${badge(tk.base)}
      <span class="r-main"><span class="r-top"><b class="sym">${esc(tk.base)}</b><span class="stage ${r.stage}">${t("stage." + r.stage)}</span></span>
        <span class="r-why">${reasonChips(r) || `<span class="muted">${esc(tk.name)}</span>`}</span></span>
      <span class="r-spark">${spark(S.series[sym], 96, 32)}</span>
      <span class="r-px"><b>${fmtPrice(tk.price)}</b><span class="${sign(r.metrics.ret1h)}">${fmtPct(r.metrics.ret1h)} <i>1h</i></span><span class="${sign(ch24)} sub">${fmtPct(ch24)} <i>24h</i></span></span>
      ${scoreRing(r.score, r.stage)}`;
  }
  /** Rebuild a list only when its order changes; otherwise patch rows in place so taps are never lost. */
  function paintList() { notify(); }
  function renderLists() { notify(); }
  function mRow(sym) {
    const tk = S.mTicks[sym] || S.ticks[sym]; if (!tk) return "";
    return `<li><button type="button" class="row ${S.selected === sym ? "sel" : ""}" data-sym="${esc(sym)}">${mRowInner(sym)}</button></li>`;
  }
  function mRowInner(sym) {
    const tk = S.mTicks[sym] || S.ticks[sym]; if (!tk) return "";
    const ch24 = tk.open24 > 0 ? tk.price / tk.open24 - 1 : 0;
    const r = S.scores[sym];
    // Unscored rows: price / 24h / vol only — no fake Early Score.
    const stage = r && r.stage ? `<span class="stage ${r.stage}">${t("stage." + r.stage)}</span>` : "";
    const ring = r && r.stage ? scoreRing(r.score, r.stage) : "";
    const sparkSvg = r && S.series[sym] ? `<span class="r-spark">${spark(S.series[sym], 96, 32)}</span>` : "";
    const why = r ? (reasonChips(r) || `<span class="muted">${esc(tk.name)}</span>`) : `<span class="muted">${esc(tk.name)}</span>`;
    const px1h = r && r.metrics ? `<span class="${sign(r.metrics.ret1h)}">${fmtPct(r.metrics.ret1h)} <i>1h</i></span>` : "";
    return `${badge(tk.base)}
      <span class="r-main"><span class="r-top"><b class="sym">${esc(tk.base)}</b>${stage}</span>
        <span class="r-why">${why}</span></span>
      ${sparkSvg}
      <span class="r-px"><b>${fmtPrice(tk.price)}</b>${px1h}<span class="${sign(ch24)} ${r && r.metrics ? "sub" : ""}">${fmtPct(ch24)} <i>24h</i></span><span class="g-voln">${fmtVol(tk.qv24)}</span></span>
      ${ring}`;
  }
  function paintMarketList() { notify(); }
  function gRow(sym) {
    const tk = S.gTicks[sym] || S.ticks[sym]; if (!tk) return "";
    return `<li><button type="button" class="row g-row ${S.selected === sym ? "sel" : ""}" data-sym="${esc(sym)}">${gRowInner(sym)}</button></li>`;
  }
  function gRowInner(sym) {
    const tk = S.gTicks[sym] || S.ticks[sym]; if (!tk) return "";
    const ch24 = tk.open24 > 0 ? tk.price / tk.open24 - 1 : 0;
    const r = S.scores[sym];
    const chip = r ? `<span class="chip score">${r.score}</span>` : "";
    return `${badge(tk.base)}
      <span class="r-main"><span class="r-top"><b class="sym">${esc(tk.base)}</b>${chip}</span>
        <span class="r-why"><span class="muted">${esc(tk.name)}</span></span></span>
      <span class="r-px"><b>${fmtPrice(tk.price)}</b><span class="${sign(ch24)}">${fmtPct(ch24)} <i>24h</i></span><span class="g-voln">${fmtVol(tk.qv24)}</span></span>`;
  }
  function paintGainerList() { notify(); }
  function renderGainers() { notify(); }


  /* ================= AI Watch (same-origin data/ai_watch.json; 0 client secrets) ================= */
  async function loadAiWatch() {
    S.awLoading = true; renderAiWatch();
    try {
      const r = await fetch("data/ai_watch.json", { cache: "no-store" });
      if (!r.ok) throw new Error("ai_watch " + r.status);
      const doc = await r.json();
      if (!doc || typeof doc !== "object") throw new Error("bad ai_watch");
      S.awDoc = doc; S.awAt = Date.now();
      for (const e of doc.entries || []) {
        if (e && e.symbol) ensureTick(e.symbol);
      }
    } catch (err) {
      console.warn("ai_watch load failed", err);
    }
    S.awLoading = false; renderAiWatch();
  }

  function awVerdictClass(v) {
    if (v === "熱") return "hot";
    if (v === "升溫") return "warm";
    return "cold";
  }

  function awVerdictLabel(v) {
    if (v === "熱") return t("aw.verdict.hot");
    if (v === "升溫") return t("aw.verdict.warm");
    if (v === "冷") return t("aw.verdict.cold");
    return v || "";
  }

  function awLineLabel(line) {
    if (line === "討論急升") return t("aw.line.hot");
    if (line === "討論回暖") return t("aw.line.warm");
    if (line === "討論偏冷") return t("aw.line.cold");
    if (line === "無明確訊號") return t("aw.line.none");
    if (line === "解析失敗") return t("aw.line.parseFail");
    return line || "";
  }

  function awSnapshotStatus(updatedAt, now = Date.now()) {
    const at = typeof updatedAt === "string" ? Date.parse(updatedAt) : NaN;
    const valid = Number.isFinite(at);
    return {
      stale: valid && now - at > 24 * 60 * 60 * 1000,
      // Show the snapshot's time in HKT, never the time this browser fetched it.
      updated: valid ? new Date(at + 8 * 60 * 60 * 1000).toISOString().slice(0, 19).replace("T", " ") + " HKT" : "",
    };
  }

  function renderAiWatch() { notify(); }

  function heroCoins() {
    // Podium = top 3 from the same radarSnap Closest uses. Do not invent Early labels just to fill it.
    return radarSnap().slice(0, 3);
  }
  function renderHero() { notify(); }

  function chart(sym, plan) {
    const s = S.series[sym]; if (!s) return "";
    const W = 600, H = 180, n = 96, a = s.c.slice(s.n - n);
    let lo = Math.min(...a, plan.stop), hi = Math.max(...a, plan.t1);
    const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
    const y = (v) => (H - (v - lo) / (hi - lo) * H).toFixed(1);
    const pts = Array.from(a, (v, i) => `${(i / (n - 1) * W).toFixed(1)},${y(v)}`).join(" ");
    const line = (v, cls) => v <= hi && v >= lo ? `<line class="${cls}" x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}"/>` : "";
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(t("d.chart"))}">
      <defs><linearGradient id="cg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".22"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
      <polygon class="area" points="0,${H} ${pts} ${W},${H}"/>
      ${line(plan.t1, "l-t1")}${line(plan.entry, "l-en")}${line(plan.stop, "l-st")}
      <polyline class="pl" points="${pts}"/></svg>
      <p class="legend"><span class="lg-t1">${t("d.t1")}</span><span class="lg-en">${t("d.entry")}</span><span class="lg-st">${t("d.stop")}</span></p>`;
  }

  function detailHTML(sym) {
    ensureTick(sym);
    const r = S.scores[sym], tk = S.ticks[sym];
    if (!tk) return `<div class="d-empty">${mascotImg()}<p>${esc(t("d.pick"))}</p></div>`;
    const ch24 = tk.open24 > 0 ? tk.price / tk.open24 - 1 : 0;
    const tr = S.trade && S.trade.sym === sym ? S.trade : null;
    // Outside score universe: Buy stays on, no fake Early Score.
    if (!r) {
      const atr = tk.price * 0.02, plan = Strategy.planFor(tk.price, atr);
      return `<div class="d-head">
        <div class="d-3d" data-viewer>${badge(tk.base, 120)}</div>
        <div class="d-id"><span class="stage quiet">${t("stage.quiet")}</span><h2>${esc(tk.base)}</h2><p class="muted">${esc(tk.name)}</p>
          <p class="d-px" data-part="px"><b>${fmtPrice(tk.price)}</b> <span class="${sign(ch24)}">${fmtPct(ch24)} 24h</span></p></div>
      </div>
      <p class="muted" data-part="chart">${t("d.vol")} ${fmtVol(tk.qv24)}</p>
      <div class="d-plan" data-part="plan"><p class="label">${t("d.plan")}</p>
        <dl>
          <div><dt>${t("d.entry")}</dt><dd>${fmtPrice(plan.entry)}</dd></div>
          <div class="up"><dt>${t("d.t1")}</dt><dd>${fmtPrice(plan.t1)} <small>${fmtPct(plan.t1Pct)}</small></dd></div>
          <div class="up"><dt>${t("d.t2")}</dt><dd>${fmtPrice(plan.t2)} <small>${fmtPct(plan.t2Pct)}</small></dd></div>
          <div class="down"><dt>${t("d.stop")}</dt><dd>${fmtPrice(plan.stop)} <small>${fmtPct(-plan.stopPct)}</small></dd></div>
          <div><dt>${t("d.time")}</dt><dd>${t("d.timeV", { h: plan.holdHours })}</dd></div>
        </dl>
      </div>
      <p class="note">${t("g.noScore")}</p>
      ${tr ? tradeHTML(sym, { plan, score: 0, metrics: { atr } }, tr) : `<button type="button" class="btn primary wide" data-buy="${esc(sym)}">${t("d.buy", { c: esc(tk.base) })}</button>`}`;
    }
    const m = r.metrics, plan = r.plan;
    // Mock trading: Buy stays on for every stage (late/quiet included) so users can try high risk.
    // Stage labels + soft risk notes remain; stops / targets / leverage caps are unchanged.
    const parts = [["volume", 25], ["momentum", 20], ["breakout", 15], ["squeeze", 10], ["buyers", 15], ["strength", 15]];
    return `<div class="d-head">
        <div class="d-3d" data-viewer>${badge(tk.base, 120)}</div>
        <div class="d-id"><span class="stage ${r.stage}">${t("stage." + r.stage)}</span><h2>${esc(tk.base)}</h2><p class="muted">${esc(tk.name)}</p>
          <p class="d-px" data-part="px"><b>${fmtPrice(tk.price)}</b> <span class="${sign(m.ret1h)}">${fmtPct(m.ret1h)} 1h</span> <span class="${sign(ch24)}">${fmtPct(ch24)} 24h</span></p></div>
        <div class="d-score" data-part="score">${scoreRing(r.score, r.stage)}<span class="muted">${t("d.score")}</span></div>
      </div>
      <div class="d-chart" data-part="chart"><p class="label">${t("d.chart")} <span class="muted">· ${t("d.vol")} ${fmtVol(tk.qv24)}</span></p>${chart(sym, plan)}</div>
      <div class="d-why" data-part="why"><p class="label">${t("d.why")}</p>
        ${parts.map(([k, mx]) => `<div class="bar"><span>${t("part." + k)}</span><i><em style="width:${Math.round(r.parts[k] / mx * 100)}%"></em></i><b>${Math.round(r.parts[k])}/${mx}</b></div>`).join("")}
      </div>
      <div class="d-plan" data-part="plan"><p class="label">${t("d.plan")}</p>
        <dl>
          <div><dt>${t("d.entry")}</dt><dd>${fmtPrice(plan.entry)}</dd></div>
          <div class="up"><dt>${t("d.t1")}</dt><dd>${fmtPrice(plan.t1)} <small>${fmtPct(plan.t1Pct)}</small></dd></div>
          <div class="up"><dt>${t("d.t2")}</dt><dd>${fmtPrice(plan.t2)} <small>${fmtPct(plan.t2Pct)}</small></dd></div>
          <div class="down"><dt>${t("d.stop")}</dt><dd>${fmtPrice(plan.stop)} <small>${fmtPct(-plan.stopPct)}</small></dd></div>
          <div><dt>${t("d.time")}</dt><dd>${t("d.timeV", { h: plan.holdHours })}</dd></div>
        </dl>
      </div>
      ${r.stage === "late" ? `<p class="note warn">${t("d.lateNote")}</p>` : r.stage === "quiet" ? `<p class="note">${t("d.quietNote")}</p>` : ""}
      ${tr ? tradeHTML(sym, r, tr) : `<button type="button" class="btn primary wide" data-buy="${esc(sym)}">${t("d.buy", { c: esc(tk.base) })}</button>`}`;
  }
  function tradeHTML(sym, r, tr) {
    const tk = S.ticks[sym], plan = r.plan, amt = tr.amt, lev = tr.lev, auto = tr.auto !== false, n = amt * lev;
    const fee = n * FEE * 2, gain1 = n * plan.t1Pct, gain2 = n * (plan.t1Pct + plan.t2Pct) / 2, loss = n * plan.stopPct;
    const liq = liqPrice(tk.price, lev);
    // Capped loss at liquidation: remaining equity floor ~10% of margin, minus open+close fees, never worse than -margin.
    const liqMove = n * (1 - liq / tk.price);
    const liqLoss = Math.min(amt, Math.max(0, liqMove + fee));
    const err = amt < 10 ? t("t.low") : amt + n * FEE > P.cash ? t("t.nocash") : "";
    return `<form class="trade" data-trade="${esc(sym)}" novalidate>
      <label class="label" for="tAmt">${t("t.amount")} <span class="muted">· ${t("t.cash", { v: fmtUsd(P.cash) })}</span></label>
      <div class="amt"><span>$</span><input id="tAmt" type="number" inputmode="decimal" min="10" step="any" value="${amt}"></div>
      <div class="seg chips">${[0.1, 0.25, 0.5, 1].map((f) => `<button type="button" data-frac="${f}">${f === 1 ? "Max" : f * 100 + "%"}</button>`).join("")}</div>
      <p class="label">${t("t.lev")}</p>
      <div class="seg">${LEVS.map((L) => `<button type="button" data-lev="${L}" class="${L === lev ? "on" : ""}">${L}x</button>`).join("")}</div>
      ${lev > 1 ? `<p class="muted small-note">${t("t.levNote")}</p>` : ""}
      <label class="check"><input type="checkbox" data-auto ${auto ? "checked" : ""}> ${t("t.auto")}</label>
      <p class="muted small-note">${auto ? t("t.autoOn") : t("t.autoOff")}</p>
      <dl class="preview">
        <div><dt>${t("t.cost")}</dt><dd>${fmtUsd(amt)}</dd></div>
        ${auto ? `<div class="up"><dt>${t("t.ifT1")}</dt><dd>${fmtUsdS(gain1 / 2 - fee / 2)}</dd></div>
        <div class="up"><dt>${t("t.ifT2")}</dt><dd>${fmtUsdS(gain2 - fee)}</dd></div>
        <div class="down"><dt>${t("t.ifStop")}</dt><dd>${fmtUsdS(-loss - fee)}</dd></div>` : ""}
        ${lev >= 2 ? `<div class="down"><dt>${t("t.ifLiq")}</dt><dd>${fmtUsdS(-liqLoss)} · ${fmtPrice(liq)}</dd></div>` : ""}
      </dl>
      ${err ? `<p class="err">${err}</p>` : ""}
      <div class="trade-go"><button type="button" class="btn ghost" data-cancel>${t("t.cancel")}</button>
      <button type="submit" class="btn primary" ${err ? "disabled" : ""}>${t("t.confirm", { c: esc(tk.base), v: fmtUsd(amt) })}</button></div>
    </form>`;
  }

  function detailHost() { return isDesk() ? $("#detailDesk") : $("#detailMobile"); }
  function renderDetail() { notify(); }
  function select(sym) {
    if (S.selected !== sym) S.trade = null;
    S.selected = sym; ensureTick(sym);
    if (!isDesk()) S.sheetOpen = true;
    notify();
  }

  function renderPortfolio() { notify(); }


  /* ================= Hits (sealed gainer_board scorecard; display only) ================= */
  S.hitsDoc = null; S.hitsAt = 0;
  async function loadHits() {
    try {
      const r = await fetch("data/gainer_board/summary.json", { cache: "no-store" });
      if (!r.ok) throw new Error("hits " + r.status);
      S.hitsDoc = await r.json(); S.hitsAt = Date.now();
    } catch (e) { console.warn("hits load failed", e); }
    renderHits();
  }
  function renderHits() { notify(); }

  function renderBacktest() { notify(); }
  /** "If you followed every Early signal": daily result, each trade using STAKE of the account, vs Cyrus's 20%/day goal. */
  const STAKE = 0.10, GOAL_DAY = 0.20;
  function renderFollow() { notify(); }
  /* ---------- All-in page ---------- */
  function btcFrom(t) {
    const b = S.btc; if (!b) return null;
    let i = 0; while (i < b.n - 1 && b.t[i] < t) i++;
    return b.c[b.n - 1] / b.c[i] - 1;
  }
  function renderAllinNow() { notify(); }
  function renderLog() { notify(); }
  function paintStatus() { notify(); }
  function applyText() { notify(); }
  function renderAll() { applyText(); paintStatus(); paintAcct(); takeRadarSnap(); renderHero(); renderLists(); renderHits(); renderGainers(); renderAiWatch(); renderDetail(true); renderPortfolio(); renderBacktest(); renderLog(); }

  /* ================= routing ================= */

  let toastT = 0;
  function toast(msg) {
    S.toast = msg;
    notify();
    clearTimeout(toastT);
    toastT = setTimeout(() => { S.toast = ""; notify(); }, 3800);
  }

  function setView(page) {
    const ok = ["radar", "gainers", "aiwatch", "allin", "markets", "portfolio", "record"].includes(page) ? page : "radar";
    S.view = ok;
    S.sheetOpen = false;
    if (ok === "aiwatch" && !S.awAt && !S.awLoading) loadAiWatch();
    notify();
  }
  function route() {
    const page = (location.hash || "#radar").slice(1);
    setView(page);
  }
  if (typeof window !== "undefined") window.addEventListener("hashchange", route);

  function beginBuy(sym) {
    const amt = Math.max(10, Math.floor(P.cash * 0.1 / 10) * 10);
    S.trade = { sym, amt, lev: 1, auto: true };
    notify();
  }
  function cancelTrade() { S.trade = null; notify(); }
  function setTradeFrac(frac) {
    if (!S.trade) return;
    S.trade.amt = Math.max(0, Math.floor(P.cash * +frac / (1 + FEE * S.trade.lev)));
    notify();
  }
  function setTradeLev(lev) {
    if (!S.trade) return;
    S.trade.lev = Math.min(MAX_LEV, +lev);
    notify();
  }
  function setTradeAmt(amt) {
    if (!S.trade) return;
    S.trade.amt = Math.max(0, +amt || 0);
    notify();
  }
  function setTradeAuto(auto) {
    if (!S.trade) return;
    S.trade.auto = !!auto;
    notify();
  }
  function confirmTrade(sym) {
    const tk = S.ticks[sym];
    const base = tk ? tk.base : String(sym).replace(/USDT$/, "");
    if (S.trade && S.trade.amt >= 10 && openTrade(sym, S.trade.amt, S.trade.lev, S.trade.auto !== false)) {
      S.trade = null;
      toast(t("t.done", { c: base }));
      if (!isDesk()) S.sheetOpen = false;
      notify();
    }
  }
  function sellPosition(id) {
    const x = P.positions.find((y) => y.id === id);
    if (x) { closePart(x, x.frac, priceOf(x.sym), "manual"); savePf(); notify(); }
  }
  function setAiStart(v) { S.aiStart = +v; notify(); }
  function allinGo(sym) {
    select(sym);
    S.trade = { sym, amt: Math.max(10, Math.floor(P.cash / (1 + FEE))), lev: 1, auto: true };
    notify();
  }
  function setFilter(f) { S.filter = f; notify(); }
  function setGMode(m) { S.gMode = m; notify(); }
  function setSort(s) { S.sort = s; notify(); }
  function setCap(v) { S.cap = +v; notify(); }
  function setLang(lang) { I18N().setLang(lang); notify(); }
  function setMarketQuery(q) { S.q = q; notify(); }
  function setGainerQuery(q) { S.gQ = q; notify(); }
  function setHideLow(v) { S.gHideLow = !!v; notify(); }
  function statusClick() {
    if (!S.market || S.market.mode !== "live") return toast(t("status.demoWhy"));
    return toast(S.scanAt ? t("status.liveAge", { a: fmtAge(S.scanAt) }) : t("status.live"));
  }
  async function resetPortfolio() {
    const v = S.cap || P.start;
    if (await ask(t("p.resetQ", { v: fmtUsd(v) }), t("p.reset"))) { P = fresh(v); savePf(); notify(); }
  }
  function closeSheet() { S.sheetOpen = false; S.trade = null; notify(); }
  function closeAuth() { S.authOpen = false; notify(); }

  /* ================= start ================= */
  async function startEngine() {
    loadPf(); route(); applyText(); paintAcct(); renderPortfolio(); renderLog();
    // Face refresh: no 3D podium, mascot, or 3D nav icons.
    try { const a = await (await fetch("data/bn_assets.json", { cache: "no-store" })).json(); if (a && a.assets) { setCoinAssets(a.assets); Market.setNames(a.assets); } } catch (_) {}
    S.market = await Market.connect(); paintStatus();
    loadGainers();
    loadCatalog();
    loadAiWatch();
    loadHits();
    await scan();
    S.market.stream(onPrices);
    setInterval(() => { if (!document.hidden) scan(); }, RESCAN_MS);
    setInterval(() => { if (!document.hidden) loadGainers(); }, RESCAN_MS);
    setInterval(() => { if (!document.hidden) loadCatalog(); }, RESCAN_MS);
    setInterval(() => { if (!document.hidden) loadAiWatch(); }, RESCAN_MS);
    setInterval(() => { if (S.scanAt && !S.scanning && !document.hidden) paintStatus(); }, 15000);
    setInterval(() => { checkExits(); checkLog(); }, 60000);
  }
  

  // Test seam: same-snapshot radar face (no scoring rules).


export {
  S, startEngine, route, setView, select, beginBuy, cancelTrade, setTradeFrac, setTradeLev, setTradeAmt, setTradeAuto,
  confirmTrade, sellPosition, setAiStart, allinGo, setFilter, setGMode, setSort, setCap, setLang,
  setMarketQuery, setGainerQuery, setHideLow, statusClick, resetPortfolio, closeSheet, closeAuth,
  openAuth, submitAuth, acctClick, answerAsk, ranked, radarSnap, gainerSyms, ensureTick, equity,
  fmtPrice, fmtUsd, fmtUsdS, fmtPct, fmtVol, fmtTime, fmtDT, fmtDur, fmtAge, sign, t as translate,
  isDesk, FEE, LEVS, MAX_LEV, LOG_KEY, STAKE, GOAL_DAY, btcFrom, awVerdictClass, awVerdictLabel, awLineLabel, awSnapshotStatus,
};
export function getPortfolio() { return P; }
export function getAuthMode() { return authMode; }
export function getUser() { return currentUser(); }
export function getLang() { return I18N().lang; }
export function tt(key, vars) { return t(key, vars); }

export function getLog() { return store.get(LOG_KEY, []); }

"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { coinLogo } from "../lib/coinLogo.js";
import * as E from "../lib/engine.js";

const NAV = [
  ["radar", "nav.radar", <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6-6"/></svg>],
  ["gainers", "nav.gainers", <svg viewBox="0 0 24 24"><path d="M4 19V11M10 19V7M16 19v-4M22 19H2"/><path d="M3 8l5-5 4 3 6-6"/></svg>],
  ["aiwatch", "nav.aiwatch", <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/></svg>],
  ["allin", "nav.allin", <svg viewBox="0 0 24 24"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v5c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 11v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/></svg>],
  ["markets", "nav.markets", <svg viewBox="0 0 24 24"><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/></svg>],
  ["portfolio", "nav.portfolio", <svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="14" rx="3"/><path d="M8 6V4h8v2M3 12h18"/></svg>],
  ["record", "nav.record", <svg viewBox="0 0 24 24"><path d="M4 20l5-6 4 3 7-9"/><path d="M15 8h5v5"/></svg>],
];

function useEngine() {
  return useSyncExternalStore(E.subscribe, E.getRev, () => 0);
}

function tt(key, vars) {
  return E.tt(key, vars);
}

function Coin({ base, size }) {
  const info = coinLogo(base || "");
  const sz = size ? { "--s": `${size}px` } : undefined;
  return (
    <span className="coin" style={{ "--c": info.color, "--c2": info.light, "--c3": info.dark, ...sz }}>
      <span>{String(base || "").slice(0, 4)}</span>
      {info.logo ? <img src={info.logo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => e.currentTarget.remove()} /> : null}
    </span>
  );
}

function Spark({ series, w = 96, h = 32 }) {
  if (!series || !series.c) return null;
  const n = 96;
  const a = series.c.slice(series.n - n);
  let lo = Infinity, hi = -Infinity;
  for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const pts = Array.from(a, (v, i) => `${(i / (n - 1) * w).toFixed(1)},${(h - 2 - (v - lo) / (hi - lo || 1) * (h - 4)).toFixed(1)}`).join(" ");
  return (
    <svg className={`spark ${E.sign(a[n - 1] - a[0])}`} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      <polyline points={pts} />
    </svg>
  );
}

function ScoreRing({ score, stage }) {
  const r = 17, c = 2 * Math.PI * r, off = c * (1 - score / 100);
  return (
    <span className={`ring ${stage}`} aria-label={`${tt("d.score")} ${score}`}>
      <svg viewBox="0 0 40 40"><circle cx="20" cy="20" r={r} /><circle className="v" cx="20" cy="20" r={r} strokeDasharray={c.toFixed(1)} strokeDashoffset={off.toFixed(1)} /></svg>
      <b>{score}</b>
    </span>
  );
}

function Reasons({ score }) {
  const list = globalThis.Strategy ? globalThis.Strategy.reasons(score) : [];
  if (!list.length) return null;
  return list.map((x, i) => (
    <span key={i} className={`chip ${x.k === "why.late" ? "late" : ""}`}>{tt(x.k, { v: x.v })}</span>
  ));
}

function RadarRow({ sym }) {
  const S = E.S;
  const r = S.scores[sym], tk = S.ticks[sym];
  if (!r || !tk || !r.stage || !r.metrics) return null;
  const ch24 = tk.open24 > 0 ? tk.price / tk.open24 - 1 : 0;
  const reasons = globalThis.Strategy ? globalThis.Strategy.reasons(r) : [];
  return (
    <li>
      <button type="button" className={`row ${S.selected === sym ? "sel" : ""}`} onClick={() => E.select(sym)}>
        <Coin base={tk.base} />
        <span className="r-main">
          <span className="r-top"><b className="sym">{tk.base}</b><span className={`stage ${r.stage}`}>{tt("stage." + r.stage)}</span></span>
          <span className="r-why">{reasons.length ? <Reasons score={r} /> : <span className="muted">{tk.name}</span>}</span>
        </span>
        <span className="r-spark"><Spark series={S.series[sym]} /></span>
        <span className="r-px">
          <b>{E.fmtPrice(tk.price)}</b>
          <span className={E.sign(r.metrics.ret1h)}>{E.fmtPct(r.metrics.ret1h)} <i>1h</i></span>
          <span className={`${E.sign(ch24)} sub`}>{E.fmtPct(ch24)} <i>24h</i></span>
        </span>
        <ScoreRing score={r.score} stage={r.stage} />
      </button>
    </li>
  );
}

function MarketRow({ sym }) {
  const S = E.S;
  const tk = S.mTicks[sym] || S.ticks[sym];
  if (!tk) return null;
  const ch24 = tk.open24 > 0 ? tk.price / tk.open24 - 1 : 0;
  const r = S.scores[sym];
  return (
    <li>
      <button type="button" className={`row ${S.selected === sym ? "sel" : ""}`} onClick={() => E.select(sym)}>
        <Coin base={tk.base} />
        <span className="r-main">
          <span className="r-top"><b className="sym">{tk.base}</b>{r && r.stage ? <span className={`stage ${r.stage}`}>{tt("stage." + r.stage)}</span> : null}</span>
          <span className="r-why">{r ? <Reasons score={r} /> : <span className="muted">{tk.name}</span>}</span>
        </span>
        {r && S.series[sym] ? <span className="r-spark"><Spark series={S.series[sym]} /></span> : null}
        <span className="r-px">
          <b>{E.fmtPrice(tk.price)}</b>
          {r && r.metrics ? <span className={E.sign(r.metrics.ret1h)}>{E.fmtPct(r.metrics.ret1h)} <i>1h</i></span> : null}
          <span className={`${E.sign(ch24)} ${r && r.metrics ? "sub" : ""}`}>{E.fmtPct(ch24)} <i>24h</i></span>
          <span className="g-voln">{E.fmtVol(tk.qv24)}</span>
        </span>
        {r && r.stage ? <ScoreRing score={r.score} stage={r.stage} /> : null}
      </button>
    </li>
  );
}

function GainerRow({ sym }) {
  const S = E.S;
  const tk = S.gTicks[sym] || S.ticks[sym];
  if (!tk) return null;
  const ch24 = tk.open24 > 0 ? tk.price / tk.open24 - 1 : 0;
  const r = S.scores[sym];
  return (
    <li>
      <button type="button" className={`row g-row ${S.selected === sym ? "sel" : ""}`} onClick={() => E.select(sym)}>
        <Coin base={tk.base} />
        <span className="r-main">
          <span className="r-top"><b className="sym">{tk.base}</b>{r ? <span className="chip score">{r.score}</span> : null}</span>
          <span className="r-why"><span className="muted">{tk.name}</span></span>
        </span>
        <span className="r-px">
          <b>{E.fmtPrice(tk.price)}</b>
          <span className={E.sign(ch24)}>{E.fmtPct(ch24)} <i>24h</i></span>
          <span className="g-voln">{E.fmtVol(tk.qv24)}</span>
        </span>
      </button>
    </li>
  );
}

function HitsCard() {
  const doc = E.S.hitsDoc;
  const roll = doc && doc.scorecard_7d;
  const cards = (doc && doc.scorecards) || [];
  const last = Array.isArray(cards) && cards.length ? cards[cards.length - 1] : null;
  if (!roll && !last) return <p className="muted small-note">{tt("hit.empty")}</p>;
  const days = roll && roll.days != null ? roll.days : (cards.length || 0);
  const hits = roll && roll.early_hits != null ? roll.early_hits : (last && last.early_hits) || 0;
  const flagged = roll && roll.early_flagged != null ? roll.early_flagged : (last && last.early_flagged) || 0;
  const hitRows = last && Array.isArray(last.hits) ? last.hits : [];
  const syms = hitRows.map((h) => h && h.symbol).filter(Boolean);
  return (
    <div className="hits-card">
      <div className="hits-h"><b>{tt("hit.title")}</b></div>
      {syms.length ? (
        <div className="hits-caught">
          <span className="muted small-note">{tt("hit.caught")}</span>
          <div className="hits-syms">{syms.map((s) => <span key={s} className="hit-chip">{s}</span>)}</div>
        </div>
      ) : <p className="hits-caught-empty muted small-note">{tt("hit.caughtEmpty")}</p>}
      <p className="hits-meta">{tt("hit.meta7", { hits, flagged, days })}</p>
    </div>
  );
}

function statusLabel() {
  const S = E.S;
  const live = S.market && S.market.mode === "live";
  if (S.scanning && S.prog[1] > 1) return tt("status.scanning", { d: S.prog[0], n: S.prog[1] });
  if (S.scanAt) return tt(live ? "status.liveAge" : "status.demoAge", { a: E.fmtAge(S.scanAt) });
  return tt(live ? "status.live" : "status.demo");
}

function acctLabel() {
  const u = E.getUser();
  if (!u) return tt("acct.login");
  return u.length > 18 ? u.slice(0, 16) + "…" : u;
}

function NavLinks({ where }) {
  const view = E.S.view;
  return NAV.map(([id, key, icon]) => (
    <a key={where + id} href={`#${id}`} data-nav={id} className={view === id ? "on" : ""}>
      {icon}
      <span>{tt(key)}</span>
    </a>
  ));
}

function LangSwitch() {
  const lang = E.getLang();
  return (
    <div className="lang" role="group" aria-label="Language">
      <button type="button" data-lang="en" className={lang === "en" ? "on" : ""} onClick={() => E.setLang("en")}>EN</button>
      <button type="button" data-lang="zh" className={lang === "zh" ? "on" : ""} onClick={() => E.setLang("zh")}>中</button>
    </div>
  );
}

function Chart({ sym, plan }) {
  const s = E.S.series[sym];
  if (!s || !plan) return null;
  const W = 600, H = 180, n = 96, a = s.c.slice(s.n - n);
  let lo = Math.min(...a, plan.stop), hi = Math.max(...a, plan.t1);
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const y = (v) => (H - (v - lo) / (hi - lo) * H).toFixed(1);
  const pts = Array.from(a, (v, i) => `${(i / (n - 1) * W).toFixed(1)},${y(v)}`).join(" ");
  const line = (v, cls) => v <= hi && v >= lo ? <line className={cls} x1="0" x2={W} y1={y(v)} y2={y(v)} /> : null;
  return (
    <>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={tt("d.chart")}>
        <defs><linearGradient id="cg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--accent)" stopOpacity=".22" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" /></linearGradient></defs>
        <polygon className="area" points={`0,${H} ${pts} ${W},${H}`} />
        {line(plan.t1, "l-t1")}{line(plan.entry, "l-en")}{line(plan.stop, "l-st")}
        <polyline className="pl" points={pts} />
      </svg>
      <p className="legend"><span className="lg-t1">{tt("d.t1")}</span><span className="lg-en">{tt("d.entry")}</span><span className="lg-st">{tt("d.stop")}</span></p>
    </>
  );
}

function TradeForm({ sym }) {
  const S = E.S;
  const tr = S.trade;
  const tk = S.ticks[sym];
  const r = S.scores[sym];
  if (!tr || !tk) return null;
  const P = E.getPortfolio();
  const atr = r && r.metrics ? r.metrics.atr : tk.price * 0.02;
  const plan = r && r.plan ? r.plan : globalThis.Strategy.planFor(tk.price, atr);
  const amt = tr.amt, lev = tr.lev, auto = tr.auto !== false, n = amt * lev;
  const fee = n * E.FEE * 2;
  const gain1 = n * plan.t1Pct, gain2 = n * (plan.t1Pct + plan.t2Pct) / 2, loss = n * plan.stopPct;
  const liq = tk.price * (1 - 0.9 / Math.max(1, lev));
  const liqMove = n * (1 - liq / tk.price);
  const liqLoss = Math.min(amt, Math.max(0, liqMove + fee));
  const err = amt < 10 ? tt("t.low") : amt + n * E.FEE > P.cash ? tt("t.nocash") : "";
  return (
    <form className="trade" onSubmit={(e) => { e.preventDefault(); E.confirmTrade(sym); }}>
      <label className="label" htmlFor="tAmt">{tt("t.amount")} <span className="muted">· {tt("t.cash", { v: E.fmtUsd(P.cash) })}</span></label>
      <div className="amt"><span>$</span><input id="tAmt" type="number" inputMode="decimal" min="10" step="any" value={amt} onChange={(e) => E.setTradeAmt(e.target.value)} /></div>
      <div className="seg chips">{[0.1, 0.25, 0.5, 1].map((f) => <button key={f} type="button" onClick={() => E.setTradeFrac(f)}>{f === 1 ? "Max" : f * 100 + "%"}</button>)}</div>
      <p className="label">{tt("t.lev")}</p>
      <div className="seg">{E.LEVS.map((L) => <button key={L} type="button" data-lev={L} className={L === lev ? "on" : ""} onClick={() => E.setTradeLev(L)}>{L}x</button>)}</div>
      {lev > 1 ? <p className="muted small-note">{tt("t.levNote")}</p> : null}
      <label className="check"><input type="checkbox" checked={auto} onChange={(e) => E.setTradeAuto(e.target.checked)} /> {tt("t.auto")}</label>
      <p className="muted small-note">{auto ? tt("t.autoOn") : tt("t.autoOff")}</p>
      <dl className="preview">
        <div><dt>{tt("t.cost")}</dt><dd>{E.fmtUsd(amt)}</dd></div>
        {auto ? <>
          <div className="up"><dt>{tt("t.ifT1")}</dt><dd>{E.fmtUsdS(gain1 / 2 - fee / 2)}</dd></div>
          <div className="up"><dt>{tt("t.ifT2")}</dt><dd>{E.fmtUsdS(gain2 - fee)}</dd></div>
          <div className="down"><dt>{tt("t.ifStop")}</dt><dd>{E.fmtUsdS(-loss - fee)}</dd></div>
        </> : null}
        {lev >= 2 ? <div className="down"><dt>{tt("t.ifLiq")}</dt><dd>{E.fmtUsdS(-liqLoss)} · {E.fmtPrice(liq)}</dd></div> : null}
      </dl>
      {err ? <p className="err">{err}</p> : null}
      <div className="trade-go">
        <button type="button" className="btn ghost" onClick={() => E.cancelTrade()}>{tt("t.cancel")}</button>
        <button type="submit" className="btn primary" disabled={!!err}>{tt("t.confirm", { c: tk.base, v: E.fmtUsd(amt) })}</button>
      </div>
    </form>
  );
}

function Detail() {
  const S = E.S;
  const sym = S.selected;
  if (sym) E.ensureTick(sym);
  const r = sym ? S.scores[sym] : null;
  const tk = sym ? S.ticks[sym] : null;
  if (!tk) return <div className="d-empty"><p>{tt("d.pick")}</p></div>;
  const ch24 = tk.open24 > 0 ? tk.price / tk.open24 - 1 : 0;
  const tr = S.trade && S.trade.sym === sym ? S.trade : null;
  const parts = [["volume", 25], ["momentum", 20], ["breakout", 15], ["squeeze", 10], ["buyers", 15], ["strength", 15]];
  if (!r) {
    const atr = tk.price * 0.02;
    const plan = globalThis.Strategy.planFor(tk.price, atr);
    return (
      <>
        <div className="d-head">
          <div className="d-3d"><Coin base={tk.base} size={120} /></div>
          <div className="d-id"><span className="stage quiet">{tt("stage.quiet")}</span><h2>{tk.base}</h2><p className="muted">{tk.name}</p>
            <p className="d-px"><b>{E.fmtPrice(tk.price)}</b> <span className={E.sign(ch24)}>{E.fmtPct(ch24)} 24h</span></p></div>
        </div>
        <p className="muted">{tt("d.vol")} {E.fmtVol(tk.qv24)}</p>
        <Plan plan={plan} />
        <p className="note">{tt("g.noScore")}</p>
        {tr ? <TradeForm sym={sym} /> : <button type="button" className="btn primary wide" onClick={() => E.beginBuy(sym)}>{tt("d.buy", { c: tk.base })}</button>}
      </>
    );
  }
  const m = r.metrics, plan = r.plan;
  return (
    <>
      <div className="d-head">
        <div className="d-3d"><Coin base={tk.base} size={120} /></div>
        <div className="d-id"><span className={`stage ${r.stage}`}>{tt("stage." + r.stage)}</span><h2>{tk.base}</h2><p className="muted">{tk.name}</p>
          <p className="d-px"><b>{E.fmtPrice(tk.price)}</b> <span className={E.sign(m.ret1h)}>{E.fmtPct(m.ret1h)} 1h</span> <span className={E.sign(ch24)}>{E.fmtPct(ch24)} 24h</span></p></div>
        <div className="d-score"><ScoreRing score={r.score} stage={r.stage} /><span className="muted">{tt("d.score")}</span></div>
      </div>
      <div className="d-chart"><p className="label">{tt("d.chart")} <span className="muted">· {tt("d.vol")} {E.fmtVol(tk.qv24)}</span></p><Chart sym={sym} plan={plan} /></div>
      <div className="d-why"><p className="label">{tt("d.why")}</p>
        {parts.map(([k, mx]) => (
          <div className="bar" key={k}><span>{tt("part." + k)}</span><i><em style={{ width: `${Math.round((r.parts[k] || 0) / mx * 100)}%` }} /></i><b>{Math.round(r.parts[k] || 0)}/{mx}</b></div>
        ))}
      </div>
      <Plan plan={plan} />
      {r.stage === "late" ? <p className="note warn">{tt("d.lateNote")}</p> : r.stage === "quiet" ? <p className="note">{tt("d.quietNote")}</p> : null}
      {tr ? <TradeForm sym={sym} /> : <button type="button" className="btn primary wide" onClick={() => E.beginBuy(sym)}>{tt("d.buy", { c: tk.base })}</button>}
    </>
  );
}

function Plan({ plan }) {
  if (!plan) return null;
  return (
    <div className="d-plan"><p className="label">{tt("d.plan")}</p>
      <dl>
        <div><dt>{tt("d.entry")}</dt><dd>{E.fmtPrice(plan.entry)}</dd></div>
        <div className="up"><dt>{tt("d.t1")}</dt><dd>{E.fmtPrice(plan.t1)} <small>{E.fmtPct(plan.t1Pct)}</small></dd></div>
        <div className="up"><dt>{tt("d.t2")}</dt><dd>{E.fmtPrice(plan.t2)} <small>{E.fmtPct(plan.t2Pct)}</small></dd></div>
        <div className="down"><dt>{tt("d.stop")}</dt><dd>{E.fmtPrice(plan.stop)} <small>{E.fmtPct(-plan.stopPct)}</small></dd></div>
        <div><dt>{tt("d.time")}</dt><dd>{tt("d.timeV", { h: plan.holdHours })}</dd></div>
      </dl>
    </div>
  );
}

function RadarPage() {
  const S = E.S;
  const snap = E.radarSnap();
  const counts = { early: E.ranked("early").length, build: E.ranked("build").length, late: E.ranked("late").length, all: snap.length };
  const closest = snap.slice(0, 10).map((x) => x.sym);
  const list = E.ranked(S.filter);
  const emptyKey = S.filter === "build" ? "radar.noneBuild" : S.filter === "late" ? "radar.noneLate" : "radar.none";
  return (
    <section className="page" data-page="radar" hidden={S.view !== "radar"}>
      <div className="page-head radar-head">
        <h1>{tt("radar.title")}</h1>
        <p className="hero-meta">{S.scanAt ? tt("radar.updated", { t: E.fmtTime(S.scanAt) }) : ""}</p>
      </div>
      <div className="filters" role="tablist">
        {["early", "build", "late", "all"].map((f) => (
          <button key={f} type="button" className={S.filter === f ? "on" : ""} onClick={() => E.setFilter(f)}>
            <span>{tt("f." + f)}</span><b>{counts[f] || 0}</b>
          </button>
        ))}
      </div>
      <section className="hits-strip" aria-label="Hits"><HitsCard /></section>
      {S.filter === "all" ? (
        <section className="closest">
          <h2 className="closest-title">{tt("radar.closest")}</h2>
          <ul className="list">
            {closest.length ? closest.map((sym) => <RadarRow key={sym} sym={sym} />) : <li className="empty">{S.scanAt ? tt("radar.closestNone") : <span className="loader" />}</li>}
          </ul>
        </section>
      ) : null}
      <ul className="list">
        {list.length ? list.map((sym) => <RadarRow key={"r" + sym} sym={sym} />) : <li className="empty">{S.scanAt ? tt(emptyKey) : <span className="loader" />}</li>}
      </ul>
    </section>
  );
}

function marketSyms() {
  const S = E.S;
  const q = (S.q || "").trim().toUpperCase();
  const mtk = (s) => S.mTicks[s] || S.ticks[s];
  let m = Object.keys(S.mTicks).filter((s) => {
    const tk = S.mTicks[s];
    if (!tk) return false;
    if (!q) return true;
    const base = (tk.base || s.replace(/USDT$/, "")).toUpperCase();
    const name = (tk.name || "").toUpperCase();
    return s.includes(q) || base.includes(q) || name.includes(q);
  });
  const ch = (s) => { const tk = mtk(s); return tk && tk.open24 > 0 ? tk.price / tk.open24 - 1 : 0; };
  const vol = (s) => (mtk(s) && mtk(s).qv24) || 0;
  const sc = (s) => (S.scores[s] && S.scores[s].score) || 0;
  const bySort = S.sort === "change" ? (a, b) => ch(b) - ch(a) : S.sort === "vol" ? (a, b) => vol(b) - vol(a) : (a, b) => sc(b) - sc(a) || vol(b) - vol(a);
  const exact = (s) => {
    const tk = mtk(s) || {};
    const base = String(tk.base || s.replace(/USDT$/, "")).toUpperCase();
    return (base === q || s === q || s === q + "USDT") ? 1 : 0;
  };
  m.sort(q ? (a, b) => exact(b) - exact(a) || bySort(a, b) : bySort);
  return m;
}

function GainersPage() {
  const S = E.S;
  const syms = E.gainerSyms();
  const q = (S.gQ || "").trim();
  return (
    <section className="page" data-page="gainers" hidden={S.view !== "gainers"}>
      <div className="page-head">
        <h1>{tt("nav.gainers")}</h1>
        <div className="tools">
          <input id="gSearch" type="search" autoComplete="off" spellCheck="false" placeholder={tt("g.search")} value={S.gQ || ""} onChange={(e) => E.setGainerQuery(e.target.value)} />
        </div>
      </div>
      <div className="filters g-filters" role="tablist">
        {["gainers", "losers", "all"].map((m) => (
          <button key={m} type="button" className={`${S.gMode === m ? "on" : ""} ${m === "all" ? "g-all" : ""}`} onClick={() => E.setGMode(m)}><span>{tt("g." + m)}</span></button>
        ))}
      </div>
      <label className="check g-vol"><input type="checkbox" checked={!!S.gHideLow} onChange={(e) => E.setHideLow(e.target.checked)} /> <span>{tt("g.hideLow")}</span></label>
      <p className="muted small-note">{S.gAt ? tt(q ? (E.getLang() === "en" && syms.length === 1 ? "g.searchMetaOne" : "g.searchMeta") : "g.meta", { n: syms.length }) : ""}</p>
      <ul className="list">
        {syms.length ? syms.map((sym) => <GainerRow key={sym} sym={sym} />) : <li className="empty">{S.gLoading || !S.gAt ? tt("g.loading") : tt(q ? "g.searchEmpty" : "g.empty")}</li>}
      </ul>
    </section>
  );
}

function AiWatchPage() {
  const S = E.S;
  const doc = S.awDoc;
  const entries = (doc && Array.isArray(doc.entries)) ? doc.entries : [];
  const snapshot = E.awSnapshotStatus(doc && doc.updated_at);
  const cap = doc && doc.cap;
  return (
    <section className="page" data-page="aiwatch" hidden={S.view !== "aiwatch"}>
      <div className="page-head"><h1>{tt("nav.aiwatch")}</h1></div>
      <p className="muted small-note">{S.awAt && doc ? tt("aw.meta", { t: snapshot.updated || tt("aw.timeUnknown"), n: entries.length }) : ""}</p>
      {cap ? <p className={`muted small-note ${cap.cap_reached ? "cap-hit" : ""}`}>{cap.cap_reached ? tt("aw.capHit") : tt("aw.cap", { u: cap.calls_today ?? 0, c: cap.daily_cap ?? 300 })}</p> : null}
      <ul className="list">
        {!entries.length ? <li className="empty">{S.awLoading || !S.awAt ? tt("aw.loading") : tt("aw.empty")}</li> : entries.map((e, i) => {
          const sym = e.symbol;
          const base = e.base || (S.ticks[sym] && S.ticks[sym].base) || String(sym || "").replace(/USDT$/, "");
          const x = e.x || {};
          const g = e.grok || {};
          const verdict = x.verdict || g.verdict || "冷";
          const line = x.one_line || g.one_line || "";
          return (
            <li key={sym || i}>
              <button type="button" className={`row aw-row ${S.selected === sym ? "sel" : ""}`} onClick={() => E.select(sym)}>
                <span className="r-top">
                  <b className="sym">{base}</b>
                  <span className={`aw-verdict ${E.awVerdictClass(verdict)}`}>{E.awVerdictLabel(verdict)}</span>
                  {x.shill_flag ? <span className="chip shill">{tt("aw.shill")}</span> : null}
                  {(e.reason || []).map((r) => <span key={r} className="chip">{tt("aw.reason." + r)}</span>)}
                  {x.spike_ratio != null ? <span className="chip">{tt("aw.spike", { v: Number(x.spike_ratio).toFixed(1) })}</span> : null}
                  {x.posts_last_1h != null ? <span className="chip">{tt("aw.posts", { n: x.posts_last_1h })}</span> : null}
                  {g.tone ? <span className="chip">{tt("aw.tone." + g.tone)}</span> : null}
                </span>
                <span className="aw-line">{E.awLineLabel(line)}</span>
                {g.summary ? <p className="aw-grok"><b>{tt("aw.grok")}</b> · {g.summary}</p> : null}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function MarketsPage() {
  const S = E.S;
  const m = marketSyms();
  const q = (S.q || "").trim();
  return (
    <section className="page" data-page="markets" hidden={S.view !== "markets"}>
      <div className="page-head">
        <h1>{tt("nav.markets")}</h1>
        <div className="tools">
          <input id="mSearch" type="search" autoComplete="off" spellCheck="false" placeholder={tt("m.search")} value={S.q || ""} onChange={(e) => E.setMarketQuery(e.target.value)} />
          <div className="seg">
            {[["score", "m.sScore"], ["change", "m.sChange"], ["vol", "m.sVol"]].map(([id, key]) => (
              <button key={id} type="button" className={S.sort === id ? "on" : ""} onClick={() => E.setSort(id)}>{tt(key)}</button>
            ))}
          </div>
        </div>
      </div>
      <ul className="list">
        {m.length ? m.map((sym) => <MarketRow key={sym} sym={sym} />) : <li className="empty">{(S.mAt || S.scanAt) ? tt(q ? "m.empty" : "m.none") : <span className="loader" />}</li>}
      </ul>
    </section>
  );
}

function PortfolioPage() {
  const P = E.getPortfolio();
  const eq = E.equity();
  const pnl = eq - P.start;
  const wins = P.history.filter((h) => h.pnl > 0).length;
  const S = E.S;
  return (
    <section className="page" data-page="portfolio" hidden={S.view !== "portfolio"}>
      <div className="page-head"><h1>{tt("nav.portfolio")}</h1><p className="muted">{E.getUser() || tt("acct.guest")}</p></div>
      <div className="summary">
        <div className="stat big"><span>{tt("p.equity")}</span><b>{E.fmtUsd(eq)}</b></div>
        <div className="stat"><span>{tt("p.pnl")}</span><b className={E.sign(pnl)}>{E.fmtUsdS(pnl)}</b><small className={E.sign(pnl)}>{E.fmtPct(pnl / P.start, 2)}</small></div>
        <div className="stat"><span>{tt("p.cash")}</span><b>{E.fmtUsd(P.cash)}</b>{P.history.length ? <small>{tt("p.winrate", { v: Math.round(wins / P.history.length * 100) + "%", n: P.history.length })}</small> : null}</div>
      </div>
      <h2>{tt("p.open")}</h2>
      <div>
        {P.positions.length ? <ul className="cards">{P.positions.map((x) => {
          const p = S.ticks[x.sym] ? S.ticks[x.sym].price : NaN;
          const cur = isFinite(p) ? p : x.entry;
          const v = x.frac * x.margin + x.frac * x.qty * (cur - x.entry);
          const up = v - x.frac * x.margin + x.realized;
          return (
            <li className="pos" key={x.id}>
              <div className="pos-top"><Coin base={x.base} size={40} /><div><b>{x.base}</b> <span className="muted">{x.lev > 1 ? x.lev + "x · " : ""}{E.fmtUsd(x.margin)}</span></div>
                <div className="pos-pnl"><b className={E.sign(up)}>{E.fmtUsdS(up)}</b><span className={E.sign(cur - x.entry)}>{E.fmtPct(cur / x.entry - 1)}</span></div></div>
              <button type="button" className="btn ghost sm" onClick={() => E.sellPosition(x.id)}>{tt("p.close")}</button>
            </li>
          );
        })}</ul> : <div className="empty-box"><p>{tt("p.empty")} <a href="#radar">{tt("nav.radar")}</a></p></div>}
      </div>
      <h2>{tt("p.history")}</h2>
      <div>
        {P.history.length ? <ul className="hist">{P.history.slice(0, 40).map((h, i) => (
          <li key={i}><Coin base={h.base} size={30} />
            <span><b>{h.base}</b> <span className="muted small">{E.fmtDT(h.closedAt)}</span><br /><span className="muted small">{(h.how || []).map((k) => tt("x." + k)).join(" → ")}</span></span>
            <span className="h-r"><b className={E.sign(h.pnl)}>{E.fmtUsdS(h.pnl)}</b><span className={`${E.sign(h.pnl)} small`}>{E.fmtPct(h.pct)}</span></span>
          </li>
        ))}</ul> : <p className="empty-box">{tt("p.histEmpty")}</p>}
      </div>
      <div className="reset-row">
        <div className="seg">
          {[1000, 5000, 10000, 50000].map((c) => (
            <button key={c} type="button" className={+ (S.cap || P.start) === c ? "on" : ""} onClick={() => E.setCap(c)}>{c >= 1000 ? `$${c / 1000}k` : c}</button>
          ))}
        </div>
        <button type="button" className="btn ghost" onClick={() => E.resetPortfolio()}>{tt("p.reset")}</button>
      </div>
    </section>
  );
}

function RecordPage() {
  const S = E.S;
  const bt = S.bt;
  const log = E.getLog();
  const liveMode = S.market && S.market.mode === "live";
  const liveRows = log.filter((x) => !x.demo);
  const demoRows = log.filter((x) => x.demo);
  const main = (liveMode ? liveRows : log).slice(0, 60);
  const cell = (x, p) => p == null ? <span className="muted">{tt("r.wait")}</span> : <span className={E.sign(p - x.price)}>{E.fmtPct(p / x.price - 1)}</span>;
  const table = (rows, showDemoTag) => (
    <div className="tbl"><table><thead><tr><th>{tt("r.coin")}</th><th>{tt("r.time")}</th><th>{tt("r.score")}</th><th>{tt("r.after1")}</th><th>{tt("r.after4")}</th></tr></thead><tbody>
      {rows.map((x, i) => <tr key={i}><td><b>{x.base}</b>{showDemoTag && x.demo ? <> <span className="muted small">{tt("r.demo")}</span></> : null}</td><td>{E.fmtDT(x.t)}</td><td>{x.score}</td><td>{cell(x, x.p1)}</td><td>{cell(x, x.p4)}</td></tr>)}
    </tbody></table></div>
  );
  let curve = null;
  if (bt) {
    const tr = [...bt.trades].reverse();
    let cum = 0; const pts = [0];
    for (const x of tr) pts.push(cum += x.ret);
    const W = 600, H = 140, lo = Math.min(0, ...pts), hi = Math.max(0, ...pts);
    const y = (v) => (H - 6 - (v - lo) / (hi - lo || 1) * (H - 12)).toFixed(1);
    curve = tr.length ? <>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Backtest">
        <line className="zero" x1="0" x2={W} y1={y(0)} y2={y(0)} />
        <polyline className={E.sign(cum)} points={pts.map((v, i) => `${(i / (pts.length - 1) * W).toFixed(1)},${y(v)}`).join(" ")} />
      </svg>
      <p className="muted small">{tt("r.total", { n: tr.length, v: E.fmtPct(cum, 1) })}</p>
    </> : null;
  }
  const demo = S.market && S.market.mode === "demo";
  const good = bt && bt.n >= 10 && bt.avg > 0 && bt.avg > bt.baseline.avg;
  return (
    <section className="page" data-page="record" hidden={S.view !== "record"}>
      <div className="page-head"><h1>{tt("r.title")}</h1></div>
      {bt ? <div className="summary">
        <div className="stat"><span>{tt("r.signals")}</span><b>{bt.n}</b>{demo ? <small>{tt("status.demo")}</small> : null}</div>
        <div className="stat"><span>{tt("r.win")}</span><b>{Math.round(bt.win * 100)}%</b></div>
        <div className="stat"><span>{tt("r.avg")}</span><b className={E.sign(bt.avg)}>{E.fmtPct(bt.avg, 2)}</b></div>
        <div className="stat"><span>{tt("r.base")}</span><b className={E.sign(bt.baseline.avg)}>{E.fmtPct(bt.baseline.avg, 2)}</b></div>
      </div> : null}
      {bt ? <p className={`verdict ${demo ? "demo" : good ? "good" : "bad"}`}>{demo ? tt("r.verdictDemo") : tt(good ? "r.verdictGood" : "r.verdictBad")}</p> : null}
      <div className="bt-chart">{curve}</div>
      <h2>{tt("f2.title")}</h2>
      <FollowDays />
      <h2>{tt("r.log")}</h2>
      <div>{main.length ? table(main, !liveMode) : <p className="empty-box">{tt("r.logEmpty")}</p>}
        {liveMode && demoRows.length ? <details className="demo-log"><summary>{tt("r.demoLog")}</summary>{table(demoRows.slice(0, 60), true)}</details> : null}
      </div>
      <details className="how"><summary>{tt("r.how")}</summary><p>{tt("r.howText")}</p></details>
    </section>
  );
}

function FollowDays() {
  const bt = E.S.bt;
  if (!bt) return null;
  const days = new Map();
  for (const x of bt.trades) {
    const k = new Date(x.t).toLocaleDateString(E.getLang() === "zh" ? "zh-HK" : "en-GB", { month: "short", day: "numeric", weekday: "short" });
    const d = days.get(k) || { k, t: x.t, n: 0, ret: 0, wins: 0 };
    d.n++; d.ret += x.ret * E.STAKE; if (x.ret > 0) d.wins++; days.set(k, d);
  }
  const list = [...days.values()].sort((a, b) => a.t - b.t);
  if (!list.length) return null;
  const avg = list.reduce((a, d) => a + d.ret, 0) / list.length;
  const hit = list.filter((d) => d.ret >= E.GOAL_DAY).length;
  const max = Math.max(E.GOAL_DAY, ...list.map((d) => Math.abs(d.ret)));
  const demo = E.S.market && E.S.market.mode === "demo";
  return (
    <>
      <div className="follow-sum">
        <div className="stat"><span>{tt("f2.avgDay")}</span><b className={E.sign(avg)}>{E.fmtPct(avg, 2)}</b>{demo ? <small>{tt("status.demo")}</small> : null}</div>
        <div className="stat"><span>{tt("f2.goal")}</span><b>{hit} / {list.length}</b><small>{tt("f2.days")}</small></div>
      </div>
      <ul className="days">{list.map((d) => (
        <li key={d.k}><span className="dd">{d.k}</span>
          <span className="dbar"><i className="goal" style={{ left: `${(E.GOAL_DAY / max * 50 + 50).toFixed(1)}%` }} /><em className={E.sign(d.ret)} style={d.ret >= 0 ? { left: "50%", width: `${(Math.abs(d.ret) / max * 50).toFixed(1)}%` } : { right: "50%", width: `${(Math.abs(d.ret) / max * 50).toFixed(1)}%` }} /></span>
          <b className={E.sign(d.ret)}>{E.fmtPct(d.ret, 2)}</b><span className="muted small">{d.n} {tt(E.getLang() === "en" && d.n === 1 ? "f2.trade" : "f2.trades")}</span>
        </li>
      ))}</ul>
    </>
  );
}

function AllinPage() {
  const S = E.S;
  const start = S.aiStart || 1000;
  const bt = S.bt;
  const demo = S.market && S.market.mode === "demo";
  let body = <span className="loader" />;
  if (bt) {
    const r = globalThis.Strategy.allIn(bt.trades, start, E.STAKE);
    if (!r.n) body = <p className="empty-box">{tt("ai.empty")}</p>;
    else {
      const t0 = r.curve[0].t, t1 = r.curve[r.curve.length - 1].t, days = Math.max(1, Math.round((t1 - t0) / 864e5));
      const W = 600, H = 170, all = r.curve, stk = r.stakeCurve;
      const vals = all.map((p) => p.v).concat(stk.map((p) => p.v)), lo = Math.min(...vals), hi = Math.max(...vals);
      const x = (ttime) => ((ttime - t0) / ((t1 - t0) || 1) * W).toFixed(1);
      const y = (v) => (H - 8 - (v - lo) / ((hi - lo) || 1) * (H - 16)).toFixed(1);
      const line = (c) => c.map((p) => `${x(Math.min(p.t, t1))},${y(p.v)}`).join(" ");
      const btc = E.btcFrom(t0);
      const cmp = [[tt("ai.cAll"), r.ret], [tt("ai.cStake"), r.stakeRet], [tt("ai.cBtc"), btc]];
      body = (
        <>
          <div className="ai-big">
            <span>{tt("ai.from", { a: E.fmtUsd(start) })}{demo ? <> · <em>{tt("status.demo")}</em></> : null}</span>
            <b className={E.sign(r.ret)}>{E.fmtUsd(r.end)}</b>
            <small className={E.sign(r.ret)}>{E.fmtPct(r.ret, 1)} · {tt("ai.over", { n: r.n, d: days })}</small>
          </div>
          <div className="ai-stats">
            <div><span>{tt("ai.win")}</span><b>{Math.round(r.win * 100)}%</b></div>
            <div><span>{tt("ai.dd")}</span><b className="down">{E.fmtPct(r.maxDD, 1)}</b></div>
            <div><span>{tt("ai.best")}</span><b className="up">{E.fmtPct(r.best, 1)}</b></div>
            <div><span>{tt("ai.worst")}</span><b className="down">{E.fmtPct(r.worst, 1)}</b></div>
          </div>
          <div className="ai-chart">
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={tt("ai.title")}>
              <line className="zero" x1="0" x2={W} y1={y(start)} y2={y(start)} />
              <polyline className="stake" points={line(stk)} /><polyline className="all" points={line(all)} />
            </svg>
            <p className="legend"><span className="lg-all">{tt("ai.cAll")}</span><span className="lg-stake">{tt("ai.cStake")}</span></p>
          </div>
          <div>
            <p className="label">{tt("ai.cmp")}</p>
            <dl className="cmp">{cmp.map(([k, v]) => v == null ? null : <div key={k}><dt>{k}</dt><dd className={E.sign(v)}>{E.fmtUsd(start * (1 + v))} <small>{E.fmtPct(v, 1)}</small></dd></div>)}</dl>
          </div>
          <h2>{tt("ai.list")}</h2>
          <ul className="hist">{[...r.trades].reverse().slice(0, 40).map((x, i) => (
            <li key={i}><Coin base={x.sym.replace(/USDT$/, "")} size={30} />
              <span><b>{x.sym.replace(/USDT$/, "")}</b> <span className="muted small">{E.fmtDT(x.t)} · {tt("d.score")} {x.score}</span></span>
              <span className="h-r"><b className={E.sign(x.ret)}>{E.fmtPct(x.ret, 1)}</b><span className="muted small">{tt("ai.bal")} {E.fmtUsd(x.bal)}</span></span>
            </li>
          ))}</ul>
        </>
      );
    }
  }
  const top = E.ranked("early")[0];
  return (
    <section className="page" data-page="allin" hidden={S.view !== "allin"}>
      <div className="page-head"><h1>{tt("ai.title")}</h1></div>
      <div className="seg">
        {[100, 1000, 10000].map((v) => <button key={v} type="button" className={start === v ? "on" : ""} onClick={() => E.setAiStart(v)}>${v.toLocaleString("en-US")}</button>)}
      </div>
      <div className="ai-hero">{bt ? body : <span className="loader" />}</div>
      <h2>{tt("ai.now")}</h2>
      <div>{!top ? <p className="empty-box">{tt("ai.nowNone")}</p> : (() => {
        const r = S.scores[top], base = S.ticks[top].base, p = r.plan, fee = start * E.FEE * 2;
        return (
          <div className="ai-now"><div className="ai-now-h"><Coin base={base} size={56} /><div><b>{tt("ai.nowIf", { v: E.fmtUsd(start), c: base })}</b>
            <p className="muted small">{tt("d.score")} {r.score} · <Reasons score={r} /></p></div></div>
            <dl className="preview">
              <div className="up"><dt>{tt("t.ifT1")}</dt><dd>{E.fmtUsdS(start * p.t1Pct / 2 - fee / 2)}</dd></div>
              <div className="up"><dt>{tt("t.ifT2")}</dt><dd>{E.fmtUsdS(start * (p.t1Pct + p.t2Pct) / 2 - fee)}</dd></div>
              <div className="down"><dt>{tt("t.ifStop")}</dt><dd>{E.fmtUsdS(-start * p.stopPct - fee)}</dd></div>
            </dl>
            <button type="button" className="btn primary wide" onClick={() => E.allinGo(top)}>{tt("ai.go", { c: base })}</button>
          </div>
        );
      })()}</div>
    </section>
  );
}

function AuthDialog() {
  const S = E.S;
  const ref = useRef(null);
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const mode = E.getAuthMode();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (S.authOpen && !d.open) d.showModal();
    if (!S.authOpen && d.open) d.close();
  }, [S.authOpen]);
  return (
    <dialog className="sheet small" ref={ref} onClose={() => E.closeAuth()}>
      <form onSubmit={(e) => { e.preventDefault(); E.submitAuth(id, pw); }}>
        <button type="button" className="x" aria-label="Close" onClick={() => E.closeAuth()}>✕</button>
        <h2>{tt("auth.title." + mode)}</h2>
        <label htmlFor="authId">{tt("auth.id")}</label>
        <input id="authId" name="username" type="text" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck="false" placeholder={tt("auth.idPh")} value={id} onChange={(e) => setId(e.target.value)} />
        <label htmlFor="authPass">{tt("auth.pass")}</label>
        <input id="authPass" name="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} placeholder={tt("auth.passPh")} value={pw} onChange={(e) => setPw(e.target.value)} />
        {S.authErr ? <p className="err" role="alert">{S.authErr}</p> : null}
        <button type="submit" className="btn primary wide">{tt("auth.go." + mode)}</button>
        <button type="button" className="link" onClick={() => E.openAuth(mode === "login" ? "signup" : "login")}>{tt("auth.switch." + mode)}</button>
        <p className="muted small-note">{tt("auth.note")}</p>
      </form>
    </dialog>
  );
}

function AskDialog() {
  const ask = E.S.ask;
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (ask && !d.open) d.showModal();
    if (!ask && d.open) d.close();
  }, [ask]);
  return (
    <dialog className="sheet small" ref={ref} onClose={() => { if (E.S.ask) E.answerAsk(false); }}>
      <p className="ask-msg">{ask ? ask.msg : ""}</p>
      <div className="ask-go">
        <button type="button" className="btn ghost" onClick={() => E.answerAsk(false)}>{tt("t.cancel")}</button>
        <button type="button" className="btn primary" onClick={() => E.answerAsk(true)}>{ask ? ask.okLabel : ""}</button>
      </div>
    </dialog>
  );
}

function DetailSheet() {
  const S = E.S;
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const desk = window.matchMedia("(min-width: 1080px)").matches;
    if (!desk && S.sheetOpen && !d.open) d.showModal();
    if ((desk || !S.sheetOpen) && d.open) d.close();
  }, [S.sheetOpen, S.selected]);
  return (
    <dialog className="sheet" ref={ref} onClose={() => E.closeSheet()}>
      <button type="button" className="x" aria-label="Close" onClick={() => E.closeSheet()}>✕</button>
      <div><Detail /></div>
    </dialog>
  );
}

export default function CryptoApp() {
  useEngine();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const boot = () => {
      if (cancelled) return;
      if (!globalThis.I18N || !globalThis.Strategy || !globalThis.Market) {
        setTimeout(boot, 30);
        return;
      }
      E.startEngine();
      setReady(true);
    };
    boot();
    return () => { cancelled = true; };
  }, []);
  const S = E.S;
  const lang = typeof window !== "undefined" && globalThis.I18N ? E.getLang() : "en";
  useEffect(() => {
    if (globalThis.I18N) document.documentElement.lang = lang === "zh" ? "zh-Hant-HK" : "en";
  }, [lang, ready]);

  if (!ready) return <div className="app" />;

  return (
    <>
      <div className="app">
        <aside className="side">
          <a className="brand" href="#radar"><span className="mark" aria-hidden="true" /><span className="brand-name">Crypto.M</span></a>
          <span className="chip mock-paper">{tt("aw.mock")}</span>
          <nav className="side-nav" aria-label="Main"><NavLinks where="side" /></nav>
          <div className="side-foot">
            <button className="status" type="button" onClick={() => E.statusClick()}><i />{statusLabel()}</button>
            <div className="side-row"><LangSwitch />
              <button className={`acct ${E.getUser() ? "in" : ""}`} type="button" onClick={() => E.acctClick()}>{acctLabel()}</button></div>
          </div>
        </aside>
        <header className="top">
          <a className="brand" href="#radar"><span className="mark" aria-hidden="true" /><span className="brand-name">Crypto.M</span></a>
          <span className="chip mock-paper">{tt("aw.mock")}</span>
          <button className="status" type="button" onClick={() => E.statusClick()}><i />{statusLabel()}</button>
          <LangSwitch />
          <button className={`acct ${E.getUser() ? "in" : ""}`} type="button" onClick={() => E.acctClick()}>{acctLabel()}</button>
        </header>
        <main className="main">
          <RadarPage />
          <GainersPage />
          <AiWatchPage />
          <AllinPage />
          <MarketsPage />
          <PortfolioPage />
          <RecordPage />
        </main>
        <aside className="detail" aria-live="polite"><Detail /></aside>
        <nav className="bottom" aria-label="Main"><NavLinks where="bottom" /></nav>
      </div>
      <DetailSheet />
      <AuthDialog />
      <AskDialog />
      <div className="toast" role="status" aria-live="polite" hidden={!S.toast}>{S.toast}</div>
    </>
  );
}

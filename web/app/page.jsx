export default function Page() {
  return (
    <>

<div className="app">
  <aside className="side">
    <a className="brand" href="#radar"><span className="mark" aria-hidden="true"><img data-icon="engineerHead" alt="" hidden={true} /></span><span className="brand-name">Crypto.M</span></a>
    <span className="chip mock-paper" data-t="aw.mock"></span>
    <nav className="side-nav" aria-label="Main">
      <a href="#radar" data-nav="radar"><img className="ico3d" data-icon="radar" alt="" hidden={true} /><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6-6"/></svg><span data-t="nav.radar"></span></a>
      <a href="#gainers" data-nav="gainers"><img className="ico3d" data-icon="gainers" alt="" hidden={true} /><svg viewBox="0 0 24 24"><path d="M4 19V11M10 19V7M16 19v-4M22 19H2"/><path d="M3 8l5-5 4 3 6-6"/></svg><span data-t="nav.gainers"></span></a>
      <a href="#aiwatch" data-nav="aiwatch"><img className="ico3d" data-icon="aiwatch" alt="" hidden={true} /><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/></svg><span data-t="nav.aiwatch"></span></a>
      <a href="#allin" data-nav="allin"><img className="ico3d" data-icon="stack" alt="" hidden={true} /><svg viewBox="0 0 24 24"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v5c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 11v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/></svg><span data-t="nav.allin"></span></a>
      <a href="#markets" data-nav="markets"><img className="ico3d" data-icon="markets" alt="" hidden={true} /><svg viewBox="0 0 24 24"><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/></svg><span data-t="nav.markets"></span></a>
      <a href="#portfolio" data-nav="portfolio"><img className="ico3d" data-icon="wallet" alt="" hidden={true} /><svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="14" rx="3"/><path d="M8 6V4h8v2M3 12h18"/></svg><span data-t="nav.portfolio"></span></a>
      <a href="#record" data-nav="record"><img className="ico3d" data-icon="trophy" alt="" hidden={true} /><svg viewBox="0 0 24 24"><path d="M4 20l5-6 4 3 7-9"/><path d="M15 8h5v5"/></svg><span data-t="nav.record"></span></a>
    </nav>
    <div className="side-foot">
      <button className="status" data-status type="button"></button>
      <div className="side-row"><div className="lang" role="group" aria-label="Language"><button type="button" data-lang="en">EN</button><button type="button" data-lang="zh">中</button></div>
      <button className="acct" data-acct type="button"></button></div>
    </div>
  </aside>

  <header className="top">
    <a className="brand" href="#radar"><span className="mark" aria-hidden="true"><img data-icon="engineerHead" alt="" hidden={true} /></span><span className="brand-name">Crypto.M</span></a>
    <span className="chip mock-paper" data-t="aw.mock"></span>
    <button className="status" data-status type="button"></button>
    <div className="lang" role="group" aria-label="Language"><button type="button" data-lang="en">EN</button><button type="button" data-lang="zh">中</button></div>
    <button className="acct" data-acct type="button"></button>
  </header>

  <main className="main">
    {/* Radar */}
    <section className="page" data-page="radar">
      <div className="page-head radar-head">
        <h1 data-t="radar.title"></h1>
        <p className="hero-meta" id="heroMeta"></p>
      </div>
      <div className="filters" role="tablist" id="radarFilters">
        <button type="button" data-f="early"><span data-t="f.early"></span><b data-count="early"></b></button>
        <button type="button" data-f="build"><span data-t="f.build"></span><b data-count="build"></b></button>
        <button type="button" data-f="late"><span data-t="f.late"></span><b data-count="late"></b></button>
        <button type="button" className="on" data-f="all"><span data-t="f.all"></span><b data-count="all"></b></button>
      </div>
      <section className="hits-strip" id="hitsStrip" aria-label="Hits"></section>
      <section className="closest" aria-labelledby="closestTitle">
        <h2 className="closest-title" id="closestTitle" data-t="radar.closest"></h2>
        <ul className="list" id="closestList"></ul>
      </section>
      <ul className="list" id="radarList"></ul>
    </section>


    {/* Gainers */}
    <section className="page" data-page="gainers" hidden={true}>
      <div className="page-head">
        <h1 data-t="nav.gainers"></h1>
        <div className="tools">
          <input id="gSearch" type="search" autoComplete="off" spellCheck="false" data-tph="g.search" />
        </div>
      </div>
      <div className="filters g-filters" role="tablist" id="gMode">
        <button type="button" className="on" data-gmode="gainers"><span data-t="g.gainers"></span></button>
        <button type="button" data-gmode="losers"><span data-t="g.losers"></span></button>
        <button type="button" className="g-all" data-gmode="all"><span data-t="g.all"></span></button>
      </div>
      <label className="check g-vol"><input type="checkbox" id="gHideLow" /> <span data-t="g.hideLow"></span></label>
      <p className="muted small-note" id="gMeta"></p>
      <ul className="list" id="gainerList"></ul>
    </section>


    {/* AI Watch */}
    <section className="page" data-page="aiwatch" hidden={true}>
      <div className="page-head">
        <h1 data-t="nav.aiwatch"></h1>
      </div>
      <p className="note warn" id="awStale" role="status" hidden={true}></p>
      <p className="muted small-note" id="awMeta"></p>
      <p className="muted small-note" id="awCap"></p>
      <ul className="list" id="aiWatchList"></ul>
    </section>

    {/* All-in */}
    <section className="page" data-page="allin" hidden={true}>
      <div className="page-head"><h1 data-t="ai.title"></h1></div>
      <div className="seg" id="aiStart" role="group">
        <button type="button" data-ai-start="100">$100</button><button type="button" data-ai-start="1000">$1,000</button><button type="button" data-ai-start="10000">$10,000</button>
      </div>
      <div className="ai-hero" id="aiHero"></div>
      <div className="ai-chart" id="aiChart"></div>
      <div id="aiCompare"></div>
      <h2 data-t="ai.now"></h2>
      <div id="aiNow"></div>
      <h2 data-t="ai.list"></h2>
      <div id="aiTrades"></div>
    </section>

    {/* Markets */}
    <section className="page" data-page="markets" hidden={true}>
      <div className="page-head">
        <h1 data-t="nav.markets"></h1>
        <div className="tools">
          <input id="mSearch" type="search" autoComplete="off" spellCheck="false" data-tph="m.search" />
          <div className="seg" id="mSort" role="group">
            <button type="button" data-sort="score" data-t="m.sScore"></button>
            <button type="button" data-sort="change" data-t="m.sChange"></button>
            <button type="button" data-sort="vol" data-t="m.sVol"></button>
          </div>
        </div>
      </div>
      <ul className="list" id="marketList"></ul>
    </section>

    {/* Portfolio */}
    <section className="page" data-page="portfolio" hidden={true}>
      <div className="page-head"><h1 data-t="nav.portfolio"></h1><p className="muted" id="pfWho"></p></div>
      <div className="summary" id="pfSummary"></div>
      <h2 data-t="p.open"></h2>
      <div id="pfOpen"></div>
      <h2 data-t="p.history"></h2>
      <div id="pfHist"></div>
      <div className="reset-row">
        <div className="seg" id="pfCap" role="group">
          <button type="button" data-cap="1000">$1k</button><button type="button" data-cap="5000">$5k</button>
          <button type="button" data-cap="10000">$10k</button><button type="button" data-cap="50000">$50k</button>
        </div>
        <button type="button" className="btn ghost" id="pfReset" data-t="p.reset"></button>
      </div>
    </section>

    {/* Track record */}
    <section className="page" data-page="record" hidden={true}>
      <div className="page-head"><h1 data-t="r.title"></h1></div>
      <div className="summary" id="btStats"></div>
      <p className="verdict" id="btVerdict"></p>
      <div className="bt-chart" id="btChart"></div>
      <h2 data-t="f2.title"></h2>
      <div id="followDays"></div>
      <h2 data-t="r.log"></h2>
      <div id="sigLog"></div>
      <details className="how"><summary data-t="r.how"></summary><p data-t="r.howText"></p></details>
    </section>

  </main>

  <aside className="detail" id="detailDesk" aria-live="polite"></aside>

  <nav className="bottom" aria-label="Main">
    <a href="#radar" data-nav="radar"><img className="ico3d" data-icon="radar" alt="" hidden={true} /><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6-6"/></svg><span data-t="nav.radar"></span></a>
    <a href="#gainers" data-nav="gainers"><img className="ico3d" data-icon="gainers" alt="" hidden={true} /><svg viewBox="0 0 24 24"><path d="M4 19V11M10 19V7M16 19v-4M22 19H2"/><path d="M3 8l5-5 4 3 6-6"/></svg><span data-t="nav.gainers"></span></a>
    <a href="#aiwatch" data-nav="aiwatch"><img className="ico3d" data-icon="aiwatch" alt="" hidden={true} /><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/></svg><span data-t="nav.aiwatch"></span></a>
    <a href="#allin" data-nav="allin"><img className="ico3d" data-icon="stack" alt="" hidden={true} /><svg viewBox="0 0 24 24"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v5c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 11v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/></svg><span data-t="nav.allin"></span></a>
    <a href="#markets" data-nav="markets"><img className="ico3d" data-icon="markets" alt="" hidden={true} /><svg viewBox="0 0 24 24"><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/></svg><span data-t="nav.markets"></span></a>
    <a href="#portfolio" data-nav="portfolio"><img className="ico3d" data-icon="wallet" alt="" hidden={true} /><svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="14" rx="3"/><path d="M8 6V4h8v2M3 12h18"/></svg><span data-t="nav.portfolio"></span></a>
    <a href="#record" data-nav="record"><img className="ico3d" data-icon="trophy" alt="" hidden={true} /><svg viewBox="0 0 24 24"><path d="M4 20l5-6 4 3 7-9"/><path d="M15 8h5v5"/></svg><span data-t="nav.record"></span></a>
  </nav>
</div>

<dialog className="sheet" id="detailSheet" aria-label="Coin">
  <button type="button" className="x" data-close aria-label="Close">✕</button>
  <div id="detailMobile"></div>
</dialog>

<dialog className="sheet small" id="authDlg">
  <form id="authForm" novalidate={true}>
    <button type="button" className="x" data-close aria-label="Close">✕</button>
    <h2 id="authTitle"></h2>
    <label htmlFor="authId" data-t="auth.id"></label>
    <input id="authId" name="username" type="text" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck="false" data-tph="auth.idPh" />
    <label htmlFor="authPass" data-t="auth.pass"></label>
    <input id="authPass" name="password" type="password" autoComplete="current-password" data-tph="auth.passPh" />
    <p className="err" id="authErr" role="alert" hidden={true}></p>
    <button type="submit" className="btn primary wide" id="authGo"></button>
    <button type="button" className="link" id="authSwitch"></button>
    <p className="muted small-note" data-t="auth.note"></p>
  </form>
</dialog>

<dialog className="sheet small" id="askDlg">
  <p id="askMsg" className="ask-msg"></p>
  <div className="ask-go"><button type="button" className="btn ghost" id="askNo"></button><button type="button" className="btn primary" id="askOk"></button></div>
</dialog>

<div className="toast" id="toast" role="status" aria-live="polite" hidden={true}></div>

    </>
  );
}

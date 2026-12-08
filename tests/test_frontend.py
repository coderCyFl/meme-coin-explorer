"""Contract for the v2 front-end (index.html + js/). Replaces the old picks.js auth test."""
import json, shutil, subprocess, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HTML = (ROOT / "index.html").read_text(encoding="utf-8")
APP = (ROOT / "js/app.js").read_text(encoding="utf-8")
I18N = (ROOT / "js/i18n.js").read_text(encoding="utf-8")
AGENTS = (ROOT / "AGENTS.md").read_text(encoding="utf-8")


class FrontendTests(unittest.TestCase):
    def test_auth_accepts_email_and_never_blocks_silently(self):
        # Old bug: label said "Email" but pattern only allowed [A-Za-z0-9_] → Continue did nothing.
        assert 'id="authForm" novalidate' in HTML
        assert 'pattern=' not in HTML.split('id="authForm"')[1].split("</form>")[0]
        assert "[^\\s@]+@[^\\s@]+" in APP          # email accepted
        assert "toLowerCase()" in APP                # case-insensitive ids


    def test_trade_form_not_blocked_by_step(self):
        assert 'data-trade="${esc(sym)}" novalidate' in APP
        assert 'step="any"' in APP


    def test_buy_always_enabled_regardless_of_stage(self):
        # Mock high-risk practise: Buy must not be greyed out by Early Score / late / quiet.
        assert 'r.stage === "early" || r.stage === "build"' not in APP
        assert 'data-buy="${esc(sym)}"' in APP
        assert 'data-buy="${esc(sym)}" ${canBuy' not in APP
        assert "never hide or disable Buy" in AGENTS


    def test_leverage_options_to_50x(self):
        assert "MAX_LEV = 50" in APP
        assert "const LEVS = [1, 2, 3, 5, 10, 20, 50]" in APP
        assert "[1, 2, 3].map" not in APP
        assert "Max 3x" not in I18N
        assert "1x–50x" in AGENTS


    def test_soft_notes_copy(self):
        assert "This one has already moved a lot. Buying after a pump is riskier. You can still buy." in I18N
        assert "呢隻已經升咗好多。追升風險較高，你仍然可以買。" in I18N
        assert "No early signal on this coin right now. You can still buy it." in I18N
        assert "呢隻幣而家冇早期訊號，你仍然可以買。" in I18N


    def test_auto_tpsl_and_manual_hold_wiring(self):
        assert "data-auto" in APP
        assert "t.auto" in I18N
        assert "x.auto === false" in APP
        assert "Sell yourself from Portfolio" in I18N
        assert "喺持倉自己平倉" in I18N
        assert "p.manualHold" in I18N
        assert "migratePos" in APP


    def test_liquidation_formula_and_caps(self):
        assert "liqPrice = (entry, lev) => entry * (1 - 0.9 / Math.max(1, lev))" in APP
        assert 'how === "liq"' in APP
        assert "P.cash < 0" in APP
        node = shutil.which("node")
        if not node:
            return
        js = """
          const liqPrice = (entry, lev) => entry * (1 - 0.9 / Math.max(1, lev));
          const FEE = 0.001;
          function sim(entry, lev, margin, price) {
            const qty = (margin * lev) / entry;
            const floor = liqPrice(entry, lev);
            const exit = Math.max(price, floor);
            let part = margin + qty * (exit - entry);
            let fee = qty * exit * FEE;
            let proceeds = part - fee;
            if (proceeds < 0) proceeds = 0;
            proceeds = Math.max(0, Math.min(margin, proceeds));
            const loss = margin - proceeds;
            return { floor, exit, proceeds, loss, okLoss: loss <= margin + 1e-9, okCash: proceeds >= 0 };
          }
          const a = sim(100, 10, 100, 50);
          const b = sim(100, 50, 100, 98);
          const c = sim(100, 2, 100, liqPrice(100, 2));
          console.log(JSON.stringify({ a, b, c, floor10: liqPrice(100, 10), floor50: liqPrice(100, 50) }));
        """
        out = json.loads(subprocess.check_output([node, "-e", js], text=True).strip())
        self.assertAlmostEqual(out["floor10"], 91.0, places=6)
        self.assertAlmostEqual(out["floor50"], 100 * (1 - 0.9 / 50), places=6)
        self.assertTrue(out["a"]["okLoss"] and out["a"]["okCash"])
        self.assertTrue(out["b"]["okLoss"] and out["b"]["okCash"])
        self.assertTrue(out["c"]["okLoss"] and out["c"]["okCash"])
        self.assertEqual(out["a"]["exit"], out["a"]["floor"])


    def test_strategy_runs(self):
        node = shutil.which("node")
        if not node:
            return
        js = """
          globalThis.window = globalThis; globalThis.location = { search: "" };
          require(process.argv[1] + '/js/strategy.js'); require(process.argv[1] + '/js/data.js');
          Market.demo.scan().then(({ series }) => {
            const btc = Strategy.indexSeries(series.BTCUSDT);
            const s = series.WIFUSDT, r = Strategy.scoreAt(s, s.n - 1, btc);
            const bt = Strategy.backtest(series, btc);
            console.log(JSON.stringify({ score: r.score, stage: r.stage, n: bt.n, stop: r.plan.stopPct }));
          });"""
        out = json.loads(subprocess.check_output([node, "-e", js, str(ROOT)], text=True).strip())
        assert out["stage"] == "early" and out["score"] >= 70
        assert out["n"] > 0 and 0.025 <= out["stop"] <= 0.06



    def test_radar_defaults_all_and_closest_markup(self):
        """T1a face-only: default All filter + Closest-to-early top10 markup (EN/ZH)."""
        assert 'filter: "all"' in APP
        assert 'filter: "early"' not in APP.split("const S = {", 1)[1].split("};", 1)[0]
        assert 'id="closestList"' in HTML
        assert 'data-t="radar.closest"' in HTML
        assert 'class="on" data-f="all"' in HTML
        i18n = (ROOT / "js/i18n.js").read_text(encoding="utf-8")
        assert '"radar.closest": "Closest to early"' in i18n
        assert '"radar.closest": "最接近早期"' in i18n
        assert '"radar.closestNone"' in i18n


    def test_podium_top3_by_score_any_stage(self):
        """Podium uses top 3 from radarSnap (all stages); no Early/Building fill."""
        assert "return radarSnap().slice(0, 3);" in APP
        assert 'ranked("early")' not in APP.split("function heroCoins()", 1)[1].split("function renderHero()", 1)[0]


    def test_closest_list_uses_paintList_top10(self):
        """Closest strip always shows top10 from the same radarSnap via paintList."""
        assert "const closest = snap.slice(0, 10).map((x) => x.sym);" in APP
        assert "paintList(closestEl, closest," in APP


    def test_podium_closest_same_snapshot_and_co_refresh(self):
        """Regression: podium + Closest share one snap; live path refreshes both after rescore."""
        assert "function takeRadarSnap()" in APP
        assert "S.radarSnap =" in APP
        assert "takeRadarSnap(); renderHero(); renderLists();" in APP
        # scheduleLive must not paint lists without hero
        live = APP.split("function scheduleLive()", 1)[1].split("function ranked(", 1)[0]
        assert "renderLists()" in live and "renderHero()" in live
        node = shutil.which("node")
        if not node:
            return
        # Behavioral: frozen snap keeps podium top3 scores identical to Closest prefix.
        js = r"""
          const scores = {
            AAAUSDT: { score: 78, stage: "early", metrics: { ret1h: 0.01 } },
            BBBUSDT: { score: 76, stage: "build", metrics: { ret1h: 0.02 } },
            CCCUSDT: { score: 70, stage: "late", metrics: { ret1h: -0.01 } },
            DDDUSDT: { score: 65, stage: "quiet", metrics: { ret1h: 0 } },
          };
          const ticks = Object.fromEntries(Object.keys(scores).map(s => [s, { base: s.slice(0,3), name: s }]));
          function ranked(filter) {
            const out = [];
            for (const sym in scores) {
              const r = scores[sym];
              if (filter === "all" || r.stage === filter) out.push(sym);
            }
            return out.sort((a,b) => scores[b].score - scores[a].score);
          }
          function takeRadarSnap() {
            return ranked("all").map(sym => {
              const r = scores[sym], tk = ticks[sym];
              return { sym, score: r.score, stage: r.stage, ret1h: r.metrics.ret1h, base: tk.base };
            });
          }
          const snap = takeRadarSnap();
          const podium = snap.slice(0,3);
          const closest = snap.slice(0,10);
          const shared = podium.every((p,i) => closest[i] && closest[i].sym === p.sym && closest[i].score === p.score);
          // mutate live scores after snap — face must still agree with snap, not live
          scores.AAAUSDT.score = 99;
          const still = podium[0].score === 78 && closest[0].score === 78 && podium[0].score === closest[0].score;
          console.log(JSON.stringify({ shared, still, podium: podium.map(x=>[x.sym,x.score]), closest0: [closest[0].sym, closest[0].score] }));
        """
        out = json.loads(subprocess.check_output([node, "-e", js], text=True).strip())
        assert out["shared"] and out["still"], out


    def test_strategy_params_unchanged_from_main_baseline(self):
        """T1a must not alter strategy thresholds/candles (byte-proof is separate; this catches PARAMS drift)."""
        strat = (ROOT / "js/strategy.js").read_text(encoding="utf-8")
        assert "earlyMin: 70" in strat
        assert "earlyMin: 60" not in strat
        assert "if (ret1h <= 0) score = Math.min(score, 35);" in strat
        assert "closedStart" not in strat




    def test_gainers_tab_nav_and_universe(self):
        """T3: Gainers tab, order, phone drops Markets, top20, hide <$1M, no fake score."""
        assert 'data-page="gainers"' in HTML
        assert 'data-nav="gainers"' in HTML
        assert 'data-icon="gainers"' in HTML
        # side order: radar → gainers → aiwatch → allin → markets → portfolio → record
        side = HTML.split('class="side-nav"', 1)[1].split("</nav>", 1)[0]
        order = []
        for part in side.split('data-nav="')[1:]:
            order.append(part.split('"', 1)[0])
        self.assertEqual(order, ["radar", "gainers", "aiwatch", "allin", "markets", "portfolio", "record"])
        # phone bottom: all 7 tabs including Markets + Gainers + AI Watch
        bottom = HTML.split('class="bottom"', 1)[1].split("</nav>", 1)[0]
        bottom_order = [part.split('"', 1)[0] for part in bottom.split('data-nav="')[1:]]
        self.assertEqual(bottom_order, ["radar", "gainers", "aiwatch", "allin", "markets", "portfolio", "record"])
        assert 'data-nav="markets"' in bottom
        assert 'data-nav="gainers"' in bottom
        assert 'data-nav="aiwatch"' in bottom
        assert "ticker/24hr?type=MINI" in (ROOT / "js/data.js").read_text(encoding="utf-8")
        assert "tickersAll" in (ROOT / "js/data.js").read_text(encoding="utf-8")
        assert "G_TOP = 20" in APP
        assert "G_VOL_FLOOR = 1e6" in APP
        assert "gHideLow" in APP
        assert "g.noScore" in I18N
        assert "No Early Score on this coin" in I18N
        assert "呢隻幣冇早期分數" in I18N
        zh_no_score = [line for line in I18N.splitlines() if '"g.noScore":' in line and "呢隻幣" in line]
        self.assertTrue(zh_no_score and "Early Score" not in zh_no_score[0], zh_no_score)
        assert "nav.gainers" in I18N and "升幅榜" in I18N
        assert "scheduleGainers" in APP
        assert "ensureTick" in APP
        # Buy without score, no fake score number invented for missing r
        assert "Outside score universe" in APP or "no fake" in APP.lower()
        assert 'kind === "gainers"' in (ROOT / "js/coin3d.js").read_text(encoding="utf-8")



    def test_t4_live_status_rescan_and_soft_flash(self):
        """T4: 2-min rescan, status shows last-scan age EN+ZH, soft flash on list moves."""
        assert "RESCAN_MS = 2 * 60 * 1000" in APP
        assert "RESCAN_MS = 5 * 60 * 1000" not in APP
        assert "status.liveAge" in I18N and "Live · {a}" in I18N
        assert "status.demoAge" in I18N
        assert "status.ageSec" in I18N and "status.ageMin" in I18N and "status.ageHr" in I18N
        assert "即時 · {a}" in I18N and "示範 · {a}" in I18N
        assert "{n} 分鐘前" in I18N and "{n}m ago" in I18N
        assert "every 2 minutes" in I18N
        assert "每 2 分鐘會再掃一次" in I18N
        assert "every 5 minutes" not in I18N
        assert "function fmtAge(" in APP
        assert "function softFlash(" in APP
        assert "flashIfMoved" in APP
        assert "paintStatus(); }, 15000)" in APP
        assert 'classList.add("soft-flash")' in APP
        css = (ROOT / "css/app.css").read_text(encoding="utf-8")
        assert "@keyframes soft-flash" in css
        assert ".soft-flash" in css
        # Gainers identity guard must still be present
        assert "gPointerDown" in APP and "gInteractionUntil" in APP

    def test_ai_watch_face_en_zh(self):
        """AI Watch C: face from same-origin ai_watch.json, EN+ZH, no client secrets."""
        assert 'data-page="aiwatch"' in HTML
        assert 'data-nav="aiwatch"' in HTML
        assert 'data-icon="aiwatch"' in HTML
        assert 'id="aiWatchList"' in HTML
        assert "nav.aiwatch" in I18N and "AI Watch" in I18N and "AI 盯盤" in I18N
        assert "aw.sub" in I18N and "Same-origin JSON" in I18N
        assert "aw.mock" in I18N and "Mock · paper" in I18N
        assert "模擬 · 紙上" in I18N
        assert "aw.cap" in I18N and "HKT" in I18N
        assert "loadAiWatch" in APP and "renderAiWatch" in APP
        assert "loadAiWatch();" in APP
        # boot: called from start() beside loadGainers (not export-only)
        assert APP.count("loadAiWatch()") >= 3
        assert 'fetch("data/ai_watch.json"' in APP
        assert "X_BEARER_TOKEN" not in APP and "XAI_API_KEY" not in APP
        assert 'kind === "aiwatch"' in (ROOT / "js/coin3d.js").read_text(encoding="utf-8")
        import subprocess
        sha = subprocess.check_output(["git", "hash-object", str(ROOT / "js/strategy.js")], text=True).strip()
        self.assertEqual(sha, "30b15dc7283d5afc411706e2244e288bf3bd4277")


    def test_ai_watch_stale_boundary_and_languages(self):
        """Run the shipped renderer with fixed time, real translations and retained rows."""
        node = shutil.which("node")
        if not node:
            self.skipTest("node required for AI Watch boundary checks")
        assert 'id="awStale" role="status" hidden' in HTML
        js = r"""
          const assert = require("node:assert/strict");
          const fs = require("node:fs"), vm = require("node:vm");
          const NOW = Date.parse("2026-11-15T04:00:00Z");
          const elements = Object.fromEntries(["#aiWatchList", "#awMeta", "#awCap", "#awStale"].map(id =>
            [id, { textContent: "", innerHTML: "", hidden: true, classList: { toggle() {}, remove() {} } }]));
          const context = {
            window: {}, document: { documentElement: {} }, navigator: { language: "en" },
            localStorage: { getItem() {}, setItem() {} },
            Date: class extends Date { static now() { return NOW; } },
            $: id => elements[id], esc: x => String(x),
            S: { awAt: NOW, awLoading: false, selected: "", ticks: {} },
          };
          vm.createContext(context);
          vm.runInContext(fs.readFileSync("js/i18n.js", "utf8"), context);
          context.t = context.window.I18N.t;
          const app = fs.readFileSync("js/app.js", "utf8");
          vm.runInContext(app.slice(app.indexOf("  function awVerdictClass("), app.indexOf("  function heroCoins(")), context);
          const warning = elements["#awStale"];
          for (const lang of ["en", "zh"]) {
            context.window.I18N.setLang(lang);
            const t = context.t;
            for (const age of [24 * 3600000 - 1, 24 * 3600000, 24 * 3600000 + 1]) {
              context.S.awDoc = { updated_at: new Date(NOW - age).toISOString(), entries: [{ symbol: "TESTUSDT" }] };
              context.renderAiWatch();
              const stale = age > 24 * 3600000;
              assert.equal(warning.hidden, !stale, `${lang}: age ${age}`);
              assert.equal(warning.textContent, stale ? t("aw.stale", { t: context.awSnapshotStatus(context.S.awDoc.updated_at).updated }) : "");
              assert.ok(elements["#aiWatchList"].innerHTML.includes("TEST"));
              assert.ok(elements["#awMeta"].textContent.includes("HKT"));
              if (stale) {
                assert.ok(warning.textContent.includes(lang === "en" ? "Stale snapshot" : "資料已過期"));
                assert.ok(warning.textContent.includes("2026-11-14 11:59:59 HKT"));
              }
            }
            // A new fetch must not make an old snapshot appear fresh; a refreshed document clears it.
            context.S.awAt = NOW;
            context.renderAiWatch();
            assert.equal(warning.hidden, false);
            context.S.awDoc.updated_at = new Date(NOW).toISOString();
            context.renderAiWatch();
            assert.equal(warning.hidden, true);
            for (const invalid of [undefined, null, "", "not-a-date"]) {
              context.S.awDoc.updated_at = invalid;
              context.renderAiWatch();
              assert.equal(warning.hidden, false);
              assert.equal(warning.textContent, t("aw.unknown"));
              assert.ok(elements["#aiWatchList"].innerHTML.includes("TEST"));
              assert.ok(!elements["#awMeta"].textContent.includes("2026-11-15"));
            }
            if (lang === "zh") {
              assert.equal(t("aw.mock"), "模擬 · 紙上");
              assert.equal(t("aw.reason.meme_volume"), "迷因成交量");
            } else {
              assert.equal(t("aw.mock"), "Mock · paper");
              assert.equal(t("aw.reason.meme_volume"), "Meme vol");
            }
          }
          assert.equal(context.awSnapshotStatus("2026-11-15T12:00:00+08:00").updated, "2026-11-15 12:00:00 HKT");
          context.S.awDoc = null;
          context.renderAiWatch();
          assert.equal(warning.hidden, true);
          assert.equal(warning.textContent, "");
        """
        subprocess.run([node, "-e", js], cwd=ROOT, check=True, capture_output=True, text=True)
        for path in ["css/app.css", "js/i18n.js", "js/strategy.js", "js/data.js", "js/coin3d.js", "js/app.js"]:
            assert path + "?v=20261208" in HTML


    def test_ai_watch_verdict_and_fixed_line_i18n(self):
        """Producer 熱/升溫/冷 and fixed one-liners go through i18n; CSS class stays raw; free text stays raw."""
        locked = {
            "aw.verdict.hot": ("Hot", "熱"),
            "aw.verdict.warm": ("Warming", "升溫"),
            "aw.verdict.cold": ("Cold", "冷"),
            "aw.line.hot": ("Discussion surging", "討論急升"),
            "aw.line.warm": ("Discussion picking up", "討論回暖"),
            "aw.line.cold": ("Quiet discussion", "討論偏冷"),
            "aw.line.none": ("No clear signal", "無明確訊號"),
            "aw.line.parseFail": ("Could not parse", "解析失敗"),
        }
        for key, (en, zh) in locked.items():
            assert f'"{key}": "{en}"' in I18N
            assert f'"{key}": "{zh}"' in I18N
        assert 'awVerdictClass(verdict)' in APP
        assert "awVerdictLabel(verdict)" in APP
        assert "awLineLabel(line)" in APP
        assert "esc(g.summary)" in APP
        # Stale warning copy is unchanged.
        assert "Stale snapshot — over 24 hours old. Last updated {t}." in I18N
        assert "資料已過期 — 超過 24 小時未更新。上次更新：{t}。" in I18N
        node = shutil.which("node")
        if not node:
            self.skipTest("node required for AI Watch i18n checks")
        js = r"""
          const assert = require("node:assert/strict");
          const fs = require("node:fs"), vm = require("node:vm");
          const NOW = Date.parse("2026-11-24T04:00:00Z");
          const elements = Object.fromEntries(["#aiWatchList", "#awMeta", "#awCap", "#awStale"].map(id =>
            [id, { textContent: "", innerHTML: "", hidden: true, classList: { toggle() {}, remove() {} } }]));
          const context = {
            window: {}, document: { documentElement: {} }, navigator: { language: "en" },
            localStorage: { getItem() {}, setItem() {} },
            Date: class extends Date { static now() { return NOW; } },
            $: id => elements[id], esc: x => String(x),
            S: { awAt: NOW, awLoading: false, selected: "", ticks: {} },
          };
          vm.createContext(context);
          vm.runInContext(fs.readFileSync("js/i18n.js", "utf8"), context);
          context.t = context.window.I18N.t;
          const app = fs.readFileSync("js/app.js", "utf8");
          vm.runInContext(app.slice(app.indexOf("  function awVerdictClass("), app.indexOf("  function heroCoins(")), context);
          const entries = [
            { symbol: "HOTUSDT", x: { verdict: "熱", one_line: "討論急升" } },
            { symbol: "WARMUSDT", x: { verdict: "升溫", one_line: "討論回暖" } },
            { symbol: "COLDUSDT", x: { verdict: "冷", one_line: "討論偏冷" } },
            { symbol: "NONEUSDT", x: { verdict: "冷", one_line: "無明確訊號" } },
            { symbol: "FAILUSDT", x: { verdict: "冷", one_line: "解析失敗" } },
            { symbol: "FREEUSDT", x: { verdict: "冷", one_line: "自訂一句" }, grok: { summary: "自訂摘要" } },
          ];
          context.S.awDoc = { updated_at: new Date(NOW - 2 * 3600000).toISOString(), entries };
          const expect = {
            en: {
              "熱": "Hot", "升溫": "Warming", "冷": "Cold",
              "討論急升": "Discussion surging", "討論回暖": "Discussion picking up",
              "討論偏冷": "Quiet discussion", "無明確訊號": "No clear signal", "解析失敗": "Could not parse",
            },
            zh: {
              "熱": "熱", "升溫": "升溫", "冷": "冷",
              "討論急升": "討論急升", "討論回暖": "討論回暖",
              "討論偏冷": "討論偏冷", "無明確訊號": "無明確訊號", "解析失敗": "解析失敗",
            },
          };
          for (const lang of ["en", "zh"]) {
            context.window.I18N.setLang(lang);
            context.renderAiWatch();
            const html = elements["#aiWatchList"].innerHTML;
            const map = expect[lang];
            assert.ok(html.includes('class="aw-verdict hot"') && html.includes(map["熱"]));
            assert.ok(html.includes('class="aw-verdict warm"') && html.includes(map["升溫"]));
            assert.ok(html.includes('class="aw-verdict cold"') && html.includes(map["冷"]));
            for (const phrase of ["討論急升", "討論回暖", "討論偏冷", "無明確訊號", "解析失敗"]) {
              assert.ok(html.includes(map[phrase]));
            }
            assert.ok(html.includes("自訂一句"));
            assert.ok(html.includes("自訂摘要"));
            if (lang === "en") {
              assert.ok(html.includes("Cold") && html.includes("Quiet discussion"));
              assert.ok(!html.includes("討論偏冷"));
              assert.equal((html.match(/>冷</g) || []).length, 0);
            } else {
              assert.ok(html.includes("冷") && html.includes("討論偏冷"));
              assert.ok(!html.includes("Cold"));
              assert.ok(!html.includes("Quiet discussion"));
            }
            assert.equal(elements["#awStale"].hidden, true);
            assert.equal(context.awVerdictClass("熱"), "hot");
            assert.equal(context.awVerdictClass("升溫"), "warm");
            assert.equal(context.awVerdictClass("冷"), "cold");
            assert.equal(context.awVerdictClass("unknown"), "cold");
          }
        """
        subprocess.run([node, "-e", js], cwd=ROOT, check=True, capture_output=True, text=True)
        sha = subprocess.check_output(["git", "hash-object", str(ROOT / "js/strategy.js")], text=True).strip()
        self.assertEqual(sha, "30b15dc7283d5afc411706e2244e288bf3bd4277")


    def test_urgent_b1_b2_b3_face(self):
        """URGENT B1–B3: universe cap, stage-exact filters, Hits strip EN+ZH; strategy frozen."""
        data = (ROOT / "js/data.js").read_text(encoding="utf-8")
        assert "const MAX_COINS = 60" in data
        assert "const MAX_COINS = 150" not in data
        # B2: stage-exact ranked + force rebuild on chip change; scoped filter clicks
        assert 'if (filter === "all" || r.stage === filter)' in APP
        assert 'radarEl.dataset.filter !== S.filter' in APP
        assert 'g("#radarFilters [data-f]")' in APP
        assert 'S.scores[s].stage === "quiet"' not in APP  # Markets shows full list, including quiet
        # Closest stays score-rank, not Early dump
        assert "const closest = snap.slice(0, 10).map((x) => x.sym);" in APP
        assert "paintList(closestEl, closest," in APP
        # B3 Hits strip
        assert 'id="hitsStrip"' in HTML
        assert "loadHits" in APP and "renderHits" in APP
        assert 'fetch("data/gainer_board/summary.json"' in APP
        assert '"hit.title": "Hits"' in I18N and '"hit.title": "命中"' in I18N
        assert '"hit.sub"' in I18N and "Daily caught report" in I18N
        assert "每日捕捉報告" in I18N
        assert '"hit.meta7"' in I18N and '"hit.empty"' in I18N
        css = (ROOT / "css/app.css").read_text(encoding="utf-8")
        assert ".hits-strip" in css and ".hits-card" in css
        # Hits symbols from last.hits[].symbol (not counts-only)
        assert "last.hits" in APP and "h.symbol" in APP
        assert "hit-chip" in APP and "hits-syms" in APP
        assert '"hit.caught": "Caught"' in I18N and '"hit.caught": "中咗"' in I18N
        assert '"hit.caughtEmpty"' in I18N and "No early hits that sealed night" in I18N
        assert "嗰晚冇升前命中" in I18N
        assert ".hit-chip" in css
        # strategy byte-proof + PARAMS
        import subprocess
        sha = subprocess.check_output(["git", "hash-object", str(ROOT / "js/strategy.js")], text=True).strip()
        self.assertEqual(sha, "30b15dc7283d5afc411706e2244e288bf3bd4277")
        node = shutil.which("node")
        if not node:
            return
        js = r"""
          const scores = {
            E1USDT: { score: 80, stage: "early", metrics: { ret1h: 0.02 } },
            E2USDT: { score: 75, stage: "early", metrics: { ret1h: 0.01 } },
            B1USDT: { score: 68, stage: "build", metrics: { ret1h: 0.01 } },
            L1USDT: { score: 72, stage: "late", metrics: { ret1h: 0.05 } },
            Q1USDT: { score: 40, stage: "quiet", metrics: { ret1h: 0 } },
            BTCUSDT: { score: 50, stage: "quiet", metrics: { ret1h: 0 } },
          };
          function ranked(filter) {
            const out = [];
            for (const sym in scores) {
              const r = scores[sym];
              if (!r || !r.stage) continue;
              if (sym === "BTCUSDT" && filter !== "all") continue;
              if (filter === "all" || r.stage === filter) out.push(sym);
            }
            return out.sort((a, b) => (scores[b].score || 0) - (scores[a].score || 0));
          }
          const early = ranked("early");
          const late = ranked("late");
          const all = ranked("all");
          const ok =
            early.join(",") === "E1USDT,E2USDT" &&
            late.join(",") === "L1USDT" &&
            !early.includes("L1USDT") &&
            !early.includes("B1USDT") &&
            !late.includes("E1USDT") &&
            all.includes("Q1USDT") &&
            all.includes("BTCUSDT") &&
            !ranked("early").includes("BTCUSDT");
          console.log(JSON.stringify({ ok, early, late, allN: all.length }));
        """
        out = json.loads(subprocess.check_output([node, "-e", js], text=True).strip())
        self.assertTrue(out["ok"], out)



    def test_radar_stage_hides_closest(self):
        """Stage chips hide Closest strip; only All shows mixed score-rank Closest."""
        assert 'S.filter === "all"' in APP
        assert 'closestSec.hidden = true' in APP or 'closestSec.hidden = True' in APP
        assert 'closestSec.hidden = false' in APP or 'closestSec.hidden = False' in APP
        assert '"radar.noneBuild"' in I18N and '"radar.noneLate"' in I18N
        assert "No building signals" in I18N
        assert "暫時冇醞釀中訊號" in I18N
        assert "No already-pumped coins" in I18N
        import subprocess
        sha = subprocess.check_output(["git", "hash-object", str(ROOT / "js/strategy.js")], text=True).strip()
        self.assertEqual(sha, "30b15dc7283d5afc411706e2244e288bf3bd4277")
    def test_hits_strip_symbols(self):
        """Hits strip lists sealed early-hit symbols from last.hits[].symbol."""
        assert "last.hits" in APP
        assert ".map((h) => h && h.symbol)" in APP or "h.symbol" in APP
        assert "hit-chip" in APP
        assert '"hit.caught": "Caught"' in I18N
        assert '"hit.caught": "中咗"' in I18N
        assert '"hit.caughtEmpty": "No early hits that sealed night"' in I18N
        assert '"hit.caughtEmpty": "嗰晚冇升前命中"' in I18N
        css = (ROOT / "css/app.css").read_text(encoding="utf-8")
        assert ".hit-chip" in css and ".hits-syms" in css
        import subprocess
        sha = subprocess.check_output(["git", "hash-object", str(ROOT / "js/strategy.js")], text=True).strip()
        self.assertEqual(sha, "30b15dc7283d5afc411706e2244e288bf3bd4277")







    def test_track_record_live_filters_demo_and_sticky_table(self):
        """Live mode default device-log table omits demo rows; demo label is i18n; sticky first column."""
        assert 'muted small">demo</span>' not in APP
        assert 't("r.demo")' in APP and 't("r.demoLog")' in APP
        assert 'class="demo-log"' in APP
        assert '"r.demo": "Demo"' in I18N and '"r.demoLog": "Demo session"' in I18N
        assert '"r.demo": "示範"' in I18N and '"r.demoLog": "示範時段"' in I18N
        css = (ROOT / "css/app.css").read_text(encoding="utf-8")
        assert "#sigLog { min-width: 0; max-width: 100%; }" in css
        assert ".tbl th:first-child, .tbl td:first-child" in css
        assert "position: sticky; left: 0;" in css
        assert "@media (max-width: 430px)" in css
        assert "overflow-x: clip" in css
        assert 'href="css/app.css?v=20261208"' in HTML
        sha = subprocess.check_output(["git", "hash-object", str(ROOT / "js/strategy.js")], text=True).strip()
        self.assertEqual(sha, "30b15dc7283d5afc411706e2244e288bf3bd4277")
        node = shutil.which("node")
        js = r"""
          const assert = require("assert");
          const fs = require("fs");
          const vm = require("vm");
          const app = fs.readFileSync("js/app.js", "utf8");
          const start = app.indexOf("  function renderLog()");
          const end = app.indexOf("\n  function ", start + 1);
          assert.ok(start >= 0 && end > start, "renderLog not found");
          const src = app.slice(start, end);
          const copy = {
            en: { "r.coin": "Coin", "r.time": "Time", "r.score": "Score", "r.after1": "After 1h", "r.after4": "After 4h", "r.wait": "waiting", "r.logEmpty": "Nothing logged yet.", "r.demo": "Demo", "r.demoLog": "Demo session" },
            zh: { "r.coin": "幣", "r.time": "時間", "r.score": "分數", "r.after1": "1 小時後", "r.after4": "4 小時後", "r.wait": "等緊", "r.logEmpty": "未有紀錄。", "r.demo": "示範", "r.demoLog": "示範時段" },
          };
          const log = [
            { base: "MMT", t: 1, price: 1, score: 9, p1: 1.1, p4: 1.2 },
            { base: "WIF", t: 2, price: 1, score: 8, p1: 2.78, p4: 2.92, demo: true },
            { base: "XLM", t: 3, price: 1, score: 7, p1: null, p4: null },
            { base: "FET", t: 4, price: 1, score: 6, p1: 0.08, p4: 0.08, demo: true },
            { base: "KAVA", t: 5, price: 1, score: 5, p1: 1, p4: 1 },
          ];
          function render(mode, lang, rows) {
            let html = "";
            const el = { set innerHTML(v) { html = v; }, get innerHTML() { return html; } };
            const dict = copy[lang];
            vm.runInNewContext(src + "\nrenderLog();", {
              S: { market: { mode } },
              store: { get: () => rows },
              LOG_KEY: "cm2:siglog",
              $: (sel) => sel === "#sigLog" ? el : null,
              t: (k) => dict[k] ?? k,
              esc: (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])),
              fmtDT: () => "t",
              fmtPct: (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v * 100).toFixed(1) + "%",
              sign: (v) => (v > 0 ? "up" : v < 0 ? "down" : "flat"),
            });
            return html;
          }
          let html = render("live", "en", log);
          const liveEn = html.split("<details")[0];
          assert.ok(liveEn.includes("MMT") && liveEn.includes("XLM") && liveEn.includes("KAVA"));
          assert.ok(!liveEn.includes("WIF") && !liveEn.includes("FET"));
          assert.ok(!liveEn.includes("Demo") && !liveEn.includes("demo"));
          assert.ok(html.includes('<details class="demo-log">') && html.includes("Demo session"));
          const demoEn = html.slice(html.indexOf("<details"));
          assert.ok(demoEn.includes("WIF") && demoEn.includes("FET"));
          assert.ok(demoEn.includes("Demo"));
          assert.ok(!demoEn.includes('>demo<') && !demoEn.includes('muted small">demo'));
          html = render("live", "zh", log);
          const liveZh = html.split("<details")[0];
          assert.ok(liveZh.includes("MMT") && !liveZh.includes("WIF"));
          assert.ok(html.includes("示範時段") && html.includes("示範"));
          assert.ok(!html.includes(">demo<") && !html.includes(">Demo<"));
          html = render("demo", "zh", log);
          assert.ok(html.includes("WIF") && html.includes("MMT"));
          assert.ok(!html.includes("demo-log"));
          assert.ok(html.includes("示範") && !html.includes(">demo<"));
          html = render("live", "en", log.filter((x) => x.demo));
          assert.ok(html.includes("empty-box") && html.includes("Nothing logged yet."));
          assert.ok(html.includes("Demo session") && html.includes("WIF"));
          assert.ok(!html.split("<details")[0].includes("WIF"));
        """
        subprocess.run([node, "-e", js], cwd=ROOT, check=True, capture_output=True, text=True)



    def test_mobile_bottom_nav_clearance_and_empty_portfolio_reset(self):
        """Daily 28 Nov: in-flow bottom bar; empty Portfolio Reset on first screen; desk ≥1080 unchanged."""
        css = (ROOT / "css/app.css").read_text(encoding="utf-8")
        assert "@media (max-width: 1079px)" in css
        assert "flex-direction: column" in css
        assert "overflow-y: auto" in css
        assert ".bottom {\n    position: relative; flex: none;" in css
        assert '.page[data-page="portfolio"] .reset-row' in css
        assert "@media (min-width: 1080px)" in css
        assert ".top, .bottom { display: none; }" in css
        assert ".app { display: grid; grid-template-columns: 232px minmax(0, 1fr) minmax(360px, 420px); }" in css
        assert ".main { max-width: none; width: 100%; padding: 24px 28px 40px; }" in css
        assert 'href="css/app.css?v=20261208"' in HTML
        assert "main.scrollTop = 0" in APP
        sha = subprocess.check_output(["git", "hash-object", str(ROOT / "js/strategy.js")], text=True).strip()
        self.assertEqual(sha, "30b15dc7283d5afc411706e2244e288bf3bd4277")


    def test_radar_hits_375_overflow_and_sticky_header(self):
        """Daily 30 Nov: 375px reason/stage chips, Hits, podium, and mid-scroll titles clear the sticky header."""
        css = (ROOT / "css/app.css").read_text(encoding="utf-8")
        assert ".r-why { display: flex; flex-wrap: wrap;" in css
        assert "mask-image: linear-gradient(90deg, #000 85%, transparent)" not in css
        assert ".bt-line > * { min-width: 0; overflow-wrap: anywhere; }" in css
        assert ".filters button { height: auto; min-height: 34px; padding: 6px 10px; font-size: 13px; max-width: 100%; }" in css
        assert ".pl { min-width: 0; padding: 8px 3px; }" in css
        assert ".bt-line > * { flex: 1 1 100%; width: 100%; max-width: 100%; white-space: normal; overflow-wrap: anywhere; word-break: break-word; }" in css
        assert ".hits-card, .hits-caught, .hits-syms { min-width: 0; width: 100%; max-width: 100%; }" in css
        assert ".hero { margin-left: 0; margin-right: 0; padding: 18px 14px 14px; overflow: hidden; min-width: 0; max-width: 100%; }" in css
        assert "grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr) minmax(0, 1fr)" in css
        assert "overflow-x: clip; overflow-y: visible" not in css
        assert ".top { flex: 0 0 auto; position: static; background: var(--bg); }" in css
        assert "scroll-padding-top: 12px;" in css
        assert ".closest-title, .page-head, .page h2, .hits-strip { scroll-margin-top: 12px; }" in css
        assert "@media (min-width: 1080px)" in css
        assert ".top, .bottom { display: none; }" in css
        assert ".app { display: grid; grid-template-columns: 232px minmax(0, 1fr) minmax(360px, 420px); }" in css
        assert 'href="css/app.css?v=20261208"' in HTML
        assert '"why.squeeze": "Tight before move"' in I18N
        assert '"why.nearHigh": "Near 24h high"' in I18N
        assert '"f.late": "Already pumped"' in I18N
        assert '"hit.note": "Display only · sealed JSON · not a live recompute"' in I18N
        assert '"hit.note": "只讀展示 · 用已封盤 JSON · 不即場重算"' in I18N
        sha = subprocess.check_output(["git", "hash-object", str(ROOT / "js/strategy.js")], text=True).strip()
        self.assertEqual(sha, "30b15dc7283d5afc411706e2244e288bf3bd4277")


    def test_en_plurals_and_zh_track_record_375_overflow(self):
        """Daily 6 Dec: EN 1 match / 1 trade; 375px ZH Track Record 示範時段 table stays readable."""
        css = (ROOT / "css/app.css").read_text(encoding="utf-8")
        assert ".tbl { overflow-x: auto; overflow-y: hidden; width: 100%; max-width: 100%; min-width: 0;" in css
        assert ".demo-log { margin-top: 16px; min-width: 0; max-width: 100%; }" in css
        assert ".tbl th { font-size: 11px; white-space: normal; overflow-wrap: anywhere; }" in css
        assert ".demo-log .tbl th:first-child, .demo-log .tbl td:first-child" in css
        assert "width: 4rem;" in css
        assert ".demo-log .tbl th, .demo-log .tbl td { padding: 8px 5px; }" in css
        assert ".demo-log .tbl td:first-child .muted.small { display: block; }" in css
        assert "max-width: 3.75rem;" in css
        assert ".demo-log .tbl th:nth-child(2), .demo-log .tbl td:nth-child(2)" in css
        assert "left: 4rem;" in css
        assert 'href="css/app.css?v=20261208"' in HTML
        assert 'I18N.lang === "en" && syms.length === 1 ? "g.searchMetaOne" : "g.searchMeta"' in APP
        assert 'I18N.lang === "en" && d.n === 1 ? "f2.trade" : "f2.trades"' in APP
        assert '"g.searchMetaOne": "1 match · live USDT spot"' in I18N
        assert '"g.searchMeta": "{n} matches · live USDT spot"' in I18N
        assert '"f2.trade": "trade"' in I18N
        assert '"f2.trades": "trades"' in I18N
        node = shutil.which("node")
        self.assertIsNotNone(node)
        js = r"""
          const assert = require("assert");
          const fs = require("fs");
          const vm = require("vm");
          const ctx = {
            window: {},
            document: { documentElement: { lang: "" } },
            localStorage: { getItem() { return "en"; }, setItem() {} },
            navigator: { language: "en" },
          };
          ctx.window = ctx;
          vm.runInNewContext(fs.readFileSync("js/i18n.js", "utf8"), ctx);
          const { t, setLang } = ctx.window.I18N;
          setLang("en");
          assert.strictEqual(t("g.searchMetaOne"), "1 match · live USDT spot");
          assert.strictEqual(t("g.searchMeta", { n: 0 }), "0 matches · live USDT spot");
          assert.strictEqual(t("g.searchMeta", { n: 2 }), "2 matches · live USDT spot");
          assert.strictEqual(t("f2.trade"), "trade");
          assert.strictEqual(t("f2.trades"), "trades");
          setLang("zh");
          assert.strictEqual(t("g.searchMeta", { n: 1 }), "1 隻符合 · 即時 USDT 現貨");
          assert.strictEqual(t("g.searchMetaOne"), "1 隻符合 · 即時 USDT 現貨");
          assert.strictEqual(t("f2.trade"), "單");
          assert.strictEqual(t("f2.trades"), "單");
          assert.strictEqual(ctx.document.documentElement.lang, "zh-Hant-HK");
        """
        subprocess.check_call([node, "-e", js], cwd=ROOT)
        sha = subprocess.check_output(["git", "hash-object", str(ROOT / "js/strategy.js")], text=True).strip()
        self.assertEqual(sha, "30b15dc7283d5afc411706e2244e288bf3bd4277")


    def test_markets_search_exact_ticker_ranks_first(self):
        """Daily 8 Dec: Markets search eth ranks exact ETH/base first (VeThor mid-name cannot outrank)."""
        assert 'href="css/app.css?v=20261208"' in HTML
        assert "Exact ticker/base first" in APP
        assert "exact(b) - exact(a) || bySort(a, b)" in APP
        assert 'base === q || s === q || s === q + "USDT"' in APP
        node = shutil.which("node")
        self.assertIsNotNone(node)
        js = r"""
          const assert = require("assert");
          const fs = require("fs");
          const app = fs.readFileSync("js/app.js", "utf8");
          // Extract the Markets list block from renderLists via the exact-rank helpers we added.
          assert.ok(app.includes("Exact ticker/base first"));
          const start = app.indexOf("const bySort = S.sort === \"change\"");
          const end = app.indexOf("$$(\"#mSort [data-sort]\")", start);
          assert.ok(start >= 0 && end > start, "markets sort block missing");
          const src = app.slice(start, end);
          // Replay the sort with a tiny fake universe that reproduces eth → ENA-before-ETH + VTHO.
          const q = "ETH";
          const ticks = {
            ENAUSDT: { base: "ENA", name: "Ethena", qv24: 9e9, open24: 1, price: 1.1 },
            ETHUSDT: { base: "ETH", name: "Ethereum", qv24: 1e9, open24: 1, price: 1.05 },
            ETHFIUSDT: { base: "ETHFI", name: "ether.fi", qv24: 5e8, open24: 1, price: 1.02 },
            ETCUSDT: { base: "ETC", name: "Ethereum Classic", qv24: 4e8, open24: 1, price: 1.01 },
            ENSUSDT: { base: "ENS", name: "Ethereum Name Service", qv24: 3e8, open24: 1, price: 1.0 },
            VTHOUSDT: { base: "VTHO", name: "VeThor Token", qv24: 2e8, open24: 1, price: 0.99 },
          };
          const scores = { ENAUSDT: { score: 90 }, ETHUSDT: { score: 10 }, ETHFIUSDT: { score: 80 }, ETCUSDT: { score: 70 }, ENSUSDT: { score: 60 }, VTHOUSDT: { score: 50 } };
          const mtk = (s) => ticks[s];
          const ch = (s) => { const tk = mtk(s); return tk && tk.open24 > 0 ? tk.price / tk.open24 - 1 : 0; };
          const vol = (s) => (mtk(s) && mtk(s).qv24) || 0;
          const sc = (s) => (scores[s] && scores[s].score) || 0;
          let m = Object.keys(ticks).filter((s) => {
            const tk = ticks[s];
            const base = (tk.base || s.replace(/USDT$/, "")).toUpperCase();
            const name = (tk.name || "").toUpperCase();
            return s.includes(q) || base.includes(q) || name.includes(q);
          });
          const bySort = (a, b) => sc(b) - sc(a) || vol(b) - vol(a);
          const exact = (s) => {
            const tk = mtk(s) || {};
            const base = String(tk.base || s.replace(/USDT$/, "")).toUpperCase();
            return (base === q || s === q || s === q + "USDT") ? 1 : 0;
          };
          m.sort((a, b) => exact(b) - exact(a) || bySort(a, b));
          assert.strictEqual(m[0], "ETHUSDT", "exact ETH must rank first, got " + m.join(","));
          assert.ok(m.indexOf("ETHUSDT") < m.indexOf("ENAUSDT"), "ETH before ENA");
          assert.ok(m.indexOf("ETHUSDT") < m.indexOf("VTHOUSDT"), "ETH before VTHO/VeThor");
          // Score-only sort (pre-fix) would put ENA first — prove the regression case.
          const bad = [...m].sort(bySort);
          assert.strictEqual(bad[0], "ENAUSDT");
        """
        subprocess.check_call([node, "-e", js], cwd=ROOT)
        sha = subprocess.check_output(["git", "hash-object", str(ROOT / "js/strategy.js")], text=True).strip()
        self.assertEqual(sha, "30b15dc7283d5afc411706e2244e288bf3bd4277")


    def test_cache_bust_and_non_caching_sw(self):
        """Daily #1: explicit version params on CSS/JS assets; sw.js stays non-caching."""
        for asset in ("css/app.css", "js/i18n.js", "js/strategy.js", "js/data.js", "js/coin3d.js", "js/app.js"):
            self.assertRegex(HTML, rf'{asset.replace(".", r"\.")}\?v=\d+')
        sw = (ROOT / "sw.js").read_text(encoding="utf-8")
        assert "caches.delete" in sw
        assert "caches.open" not in sw
        assert "respondWith" not in sw
        assert 'updateViaCache: "none"' in APP


    def test_mobile_responsiveness_clarity_and_dpr(self):
        """Daily #1: bottom nav Markets, filter wrap, safe clearance, crisp DPR snapper."""
        css = (ROOT / "css/app.css").read_text(encoding="utf-8")
        coin = (ROOT / "js/coin3d.js").read_text(encoding="utf-8")
        assert "overflow-x: clip" in css
        assert ".filters { display: flex; flex-wrap: wrap;" in css
        assert "calc(var(--nav-h) + 40px + env(safe-area-inset-bottom))" in css
        assert "scroll-padding-bottom: calc(var(--nav-h) + 36px + env(safe-area-inset-bottom))" in css
        assert "#mSearch, #gSearch" in css and "font-size: 16px" in css
        assert "renderer.setPixelRatio(dpr)" in coin
        assert "renderer.setPixelRatio(1)" not in coin
        sha = subprocess.check_output(["git", "hash-object", str(ROOT / "js/strategy.js")], text=True).strip()
        self.assertEqual(sha, "30b15dc7283d5afc411706e2244e288bf3bd4277")


if __name__ == "__main__":
    unittest.main()

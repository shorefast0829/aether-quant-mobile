/* ==========================================================================
   Aether Quant Mobile v7.0 — 手机端专属液态玻璃量化终端控制器
   - 1:1 复刻 hk-fin-guide (ZA Bank Liquid Glass v3.0) 物理像素滑块与双主题
   - 双模数据源：
     1) 本机/局域网/Tailscale FastAPI 实时引擎（默认）
     2) GitHub Pages 开源静态快照模式（自动无感降级 + 本地自选/模拟仓体验）
   ========================================================================== */

(() => {
  const IS_STATIC_HOST =
    window.location.hostname.endsWith("github.io") ||
    window.location.protocol === "file:";

  const state = {
    apiBase: "",
    isDemoMode: IS_STATIC_HOST,
    dashboard: null,
    activeTab: "cockpit",
    boardMarket: "US",
    boardDir: "ALL",
    boardCache: {},
    anaSub: "rrg",
    btMarket: "US",
    activeCompanyDetail: null,
    klineTf: "5m",
    klineReqSeq: 0,
    klineLiveTimer: null,
    demoKlines: null,
    theme: localStorage.getItem("aether_m_theme") || "light",
    colorMode: localStorage.getItem("aether_color_mode") || "cn",
    wideMode: localStorage.getItem("aether_m_wide") === "1",
  };

  /* ------------------------------------------------------------------------
     物理像素级液态滑块控制器 (Dock + Filter Pills)
     ------------------------------------------------------------------------ */
  function driveGlider(glider, targetBtn, animate = true) {
    if (!glider || !targetBtn) return;
    const x = targetBtn.offsetLeft;
    const w = targetBtn.offsetWidth;
    if (w <= 0) return;
    const first = glider.dataset.ready !== "1";
    const shouldAnim = animate && !first;
    if (!shouldAnim) glider.style.transition = "none";
    glider.style.width = `${w}px`;
    glider.style.transform = `translate3d(${x}px, 0, 0)`;
    glider.style.opacity = "1";
    if (!shouldAnim) {
      void glider.offsetWidth;
      glider.style.transition = "";
      glider.dataset.ready = "1";
    }
  }

  function syncDockGlider(animate = true) {
    const dock = document.getElementById("mainDock");
    if (!dock) return;
    driveGlider(document.getElementById("dockGlider"), dock.querySelector(".dock-tab.active"), animate);
  }

  function syncFilterGlider(container, animate = true) {
    if (!container) return;
    let ind = container.querySelector(".filter-liquid-indicator");
    if (!ind) {
      ind = document.createElement("div");
      ind.className = "filter-liquid-indicator";
      container.prepend(ind);
    }
    const active = container.querySelector(".filter-chip.active");
    if (!active) {
      ind.style.opacity = "0";
      return;
    }
    driveGlider(ind, active, animate);
  }

  function syncAllGliders(animate = false) {
    syncDockGlider(animate);
    document.querySelectorAll(".filter-pills").forEach((el) => syncFilterGlider(el, animate));
  }

  /* ------------------------------------------------------------------------
     主题 & 红涨绿跌切换
     ------------------------------------------------------------------------ */
  function applyThemeAndColors() {
    const isDark = state.theme === "dark";
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    document.documentElement.setAttribute("data-color-mode", state.colorMode === "intl" ? "intl" : "cn");
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute("content", isDark ? "#0b0e14" : "#f4f5f7");

    const tBtn = document.getElementById("themeToggleBtn");
    if (tBtn) tBtn.textContent = isDark ? "☀️" : "🌙";
    const cBtn = document.getElementById("colorModeBtn");
    if (cBtn) cBtn.textContent = state.colorMode === "intl" ? "绿涨" : "红涨";

    const stage = document.getElementById("phoneStage");
    if (stage) stage.classList.toggle("wide-mode", state.wideMode);
    const wBtn = document.getElementById("toggleWideBtn");
    if (wBtn) wBtn.textContent = state.wideMode ? "📱 恢复真机视口" : "↔ 切换宽屏模式";

    requestAnimationFrame(() => {
      syncAllGliders(false);
      redrawVisibleCharts();
    });
  }

  /* ------------------------------------------------------------------------
     通用格式化与双模 API 请求层
     ------------------------------------------------------------------------ */
  const fmtNum = (v, d = 2) => (v == null || Number.isNaN(Number(v)) ? "--" : Number(v).toFixed(d));
  const fmtPct = (v, d = 2, plus = true) => {
    if (v == null || Number.isNaN(Number(v))) return "--";
    const n = Number(v);
    return `${plus && n > 0 ? "+" : ""}${n.toFixed(d)}%`;
  };
  const pnlCls = (v) => (v == null || Number(v) === 0 ? "" : Number(v) > 0 ? "text-bull" : "text-bear");

  function actionPillHtml(code) {
    if (code === "LONG") return `<span class="pill-badge pill-bull">▲ 看涨做多</span>`;
    if (code === "SHORT") return `<span class="pill-badge pill-bear">▼ 看跌做空</span>`;
    if (code === "AVOID_SHORT_WARNING") return `<span class="pill-badge pill-amber">⚠ 高危避险</span>`;
    return `<span class="pill-badge pill-muted">● 观望</span>`;
  }

  async function loadJson(path) {
    const res = await fetch(path);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async function apiFetch(url, options = {}) {
    if (state.isDemoMode) {
      return handleDemoApi(url, options);
    }
    const targetUrl = state.apiBase && url.startsWith("/") ? `${state.apiBase}${url}` : url;
    const res = await fetch(targetUrl, {
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options,
    });
    if (res.status === 401) {
      document.getElementById("authOverlay").classList.add("active");
      throw new Error("请先解锁私人访问口令");
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || `请求异常 (${res.status})`);
    return data;
  }

  /* 静态 GitHub Pages 开源快照模式适配层 */
  function getDemoWatchlist() {
    try {
      const saved = JSON.parse(localStorage.getItem("aether_demo_wl") || "null");
      if (Array.isArray(saved) && saved.length) return saved;
    } catch (_) {}
    return ["NVDA", "AAPL", "TSLA", "0700.HK"];
  }
  function saveDemoWatchlist(arr) {
    localStorage.setItem("aether_demo_wl", JSON.stringify(arr));
  }
  function getDemoPortfolio() {
    try {
      const saved = JSON.parse(localStorage.getItem("aether_demo_pf") || "null");
      if (saved && Array.isArray(saved.positions)) return saved;
    } catch (_) {}
    return {
      initial_capital: 100000,
      positions: [
        { id: "demo-1", symbol: "NVDA", name_zh: "英伟达", direction: "LONG", shares: 100, entry_price: 128.5, latest_price: 138.8, max_profit_pct: 25, max_loss_pct: -10 },
        { id: "demo-2", symbol: "0700.HK", name_zh: "腾讯控股", direction: "LONG", shares: 200, entry_price: 398.0, latest_price: 416.2, max_profit_pct: 20, max_loss_pct: -8 },
      ],
    };
  }

  async function handleDemoApi(url, options = {}) {
    if (url === "/api/auth/status") return { auth_required: false, authenticated: true };
    if (url === "/api/dashboard") return loadJson("./demo_data/dashboard.json");
    if (url === "/api/v6/indices-futures") {
      const d = state.dashboard || (await loadJson("./demo_data/dashboard.json"));
      return d.indices_and_futures;
    }
    if (url.startsWith("/api/v6/market-board/")) {
      const m = url.replace("/api/v6/market-board/", "").split("?")[0] || "CN";
      return loadJson(`./demo_data/board_${m}.json`);
    }
    if (url === "/api/v6/watchlist") {
      let syms = getDemoWatchlist();
      if (options.method === "POST") {
        const body = JSON.parse(options.body || "{}");
        const s = (body.symbol || "").toUpperCase();
        if (s) {
          if (body.action === "add" && !syms.includes(s)) syms.unshift(s);
          else if (body.action === "remove") syms = syms.filter((x) => x !== s);
          else if (body.action === "toggle") syms = syms.includes(s) ? syms.filter((x) => x !== s) : [s, ...syms];
          saveDemoWatchlist(syms);
        }
        return { symbols: syms };
      }
      const allBoards = await Promise.all(["US", "HK"].map((m) => loadJson(`./demo_data/board_${m}.json`).catch(() => ({ post_market_stocks: [] }))));
      const map = new Map();
      allBoards.forEach((b) => (b.post_market_stocks || b.items || []).forEach((it) => map.set(it.symbol.toUpperCase(), it)));
      const items = syms.map((s) => map.get(s.toUpperCase()) || { symbol: s, name_zh: s, latest_close: null, change_1d_pct: 0, composite_score: 50, action: "HOLD", summary_zh: "开源快照模式：本机运行可抓取任意代码实时行情" });
      return { symbols: syms, items };
    }
    if (url.startsWith("/api/v6/portfolio")) {
      const pf = getDemoPortfolio();
      if (options.method === "POST" && url === "/api/v6/portfolio/position") {
        const body = JSON.parse(options.body || "{}");
        const sym = (body.symbol || "").toUpperCase();
        const price = 100;
        pf.positions.unshift({
          id: `demo-${Date.now()}`,
          symbol: sym,
          name_zh: sym,
          direction: body.direction || "LONG",
          shares: Number(body.shares || 10),
          entry_price: price,
          latest_price: price,
          max_profit_pct: Number(body.max_profit_pct || 20),
          max_loss_pct: -10,
        });
        localStorage.setItem("aether_demo_pf", JSON.stringify(pf));
      } else if (options.method === "DELETE") {
        const pid = url.split("/").pop().split("?")[0];
        pf.positions = pf.positions.filter((p) => p.id !== pid);
        localStorage.setItem("aether_demo_pf", JSON.stringify(pf));
      }
      let totalPnl = 0;
      const enriched = pf.positions.map((p) => {
        const dirSign = p.direction === "SHORT" ? -1 : 1;
        const pct = ((p.latest_price - p.entry_price) / (p.entry_price || 1)) * 100 * dirSign;
        const pnl = (p.latest_price - p.entry_price) * p.shares * dirSign;
        totalPnl += pnl;
        return { ...p, pnl_pct: pct, pnl_amount: pnl };
      });
      return {
        initial_capital: pf.initial_capital,
        total_equity: pf.initial_capital + totalPnl,
        total_pnl: totalPnl,
        total_pnl_pct: (totalPnl / (pf.initial_capital || 1)) * 100,
        positions: enriched,
        triggered_alerts: [],
      };
    }
    if (url.startsWith("/api/error-reflection")) {
      return loadJson("./demo_data/error_reflection.json");
    }
    if (url.startsWith("/api/company/")) {
      const sym = decodeURIComponent(url.replace("/api/company/", "")).toUpperCase();
      const boards = await Promise.all(["US", "HK"].map((m) => loadJson(`./demo_data/board_${m}.json`).catch(() => ({ post_market_stocks: [] }))));
      let found = null;
      boards.forEach((b) => (b.post_market_stocks || b.items || []).forEach((it) => { if (it.symbol.toUpperCase() === sym) found = it; }));
      if (!found) {
        const idx = state.dashboard?.indices_and_futures || {};
        const allIdx = [...(idx.indices?.CN || []), ...(idx.indices?.HK || []), ...(idx.indices?.US || []), ...(idx.futures || [])];
        const hit = allIdx.find((x) => x.symbol.toUpperCase() === sym);
        found = hit ? { ...hit, latest_close: hit.price, action: hit.above_ma20 ? "LONG" : "HOLD", composite_score: 65 } : { symbol: sym, name_zh: sym, latest_close: null, action: "HOLD", composite_score: 50 };
      }
      return {
        company: { ...found, in_watchlist: getDemoWatchlist().includes(sym) },
        masters: found.masters || [],
        forensics: found.forensics || null,
        trade_plan: found.trade_plan || null,
        next_day_forecast: found.next_day_forecast || null,
      };
    }
    if (url.startsWith("/api/v6/kline/")) {
      if (!state.demoKlines) state.demoKlines = await loadJson("./demo_data/kline_cache.json").catch(() => ({}));
      const [pathPart, qPart = ""] = url.split("?");
      const sym = decodeURIComponent(pathPart.replace("/api/v6/kline/", "")).toUpperCase();
      const tf = new URLSearchParams(qPart).get("tf") || "1d";
      const daily = state.demoKlines[sym] || [];
      const candles = resampleDemoCandles(daily, tf);
      return {
        symbol: sym,
        candles,
        markers: [],
        note_zh: candles.length ? `离线快照模式：${tf} 重采样走势` : "离线快照暂未收录该标的K线，请确认电脑实时引擎在线",
      };
    }
    if (url === "/api/analyze-custom") {
      throw new Error("开源快照模式下仅支持查看已收录标的；克隆代码在本机运行后可实时抓取全球任意代码！");
    }
    return {};
  }

  function resampleDemoCandles(dailyBars, tf) {
    if (!Array.isArray(dailyBars) || !dailyBars.length || tf === "1d" || tf === "5m") return dailyBars;
    const buckets = new Map();
    dailyBars.forEach((b) => {
      const t = String(b.time || "");
      let key = t;
      if (tf === "1w") {
        const dt = new Date(t);
        if (!Number.isNaN(dt.getTime())) {
          const day = dt.getDay() || 7;
          dt.setDate(dt.getDate() - day + 5);
          key = dt.toISOString().slice(0, 10);
        }
      } else if (tf === "1M") {
        key = t.slice(0, 7);
      } else if (tf === "1Y") {
        key = t.slice(0, 4);
      }
      if (!buckets.has(key)) {
        buckets.set(key, { ...b, time: key });
      } else {
        const cur = buckets.get(key);
        cur.high = Math.max(cur.high, b.high);
        cur.low = Math.min(cur.low, b.low);
        cur.close = b.close;
        cur.volume = (cur.volume || 0) + (b.volume || 0);
        cur.sma50 = b.sma50;
        cur.sma200 = b.sma200;
      }
    });
    return Array.from(buckets.values());
  }

  /* ------------------------------------------------------------------------
     弹窗工具
     ------------------------------------------------------------------------ */
  function openModal(title, html) {
    document.getElementById("infoModalTitle").textContent = title;
    document.getElementById("infoModalBody").innerHTML = html;
    document.getElementById("infoModalBackdrop").classList.add("open");
  }
  function closeModal() {
    document.getElementById("infoModalBackdrop").classList.remove("open");
  }

  /* ------------------------------------------------------------------------
     北京时间状态栏
     ------------------------------------------------------------------------ */
  function updateClockStrip() {
    const nowBj = new Date().toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false });
    const bjEl = document.getElementById("bjClockBadge");
    if (bjEl) bjEl.textContent = `北京时间 ${nowBj}`;

    const mkts = state.dashboard?.cn_sessions?.markets || state.dashboard?.indices_and_futures?.sessions?.markets || {};
    ["HK", "US"].forEach((k) => {
      const m = mkts[k] || {};
      const el = document.getElementById(`clock${k}`);
      if (el) {
        el.className = `pill-badge ${m.is_intraday ? "pill-mint" : "pill-muted"}`;
        el.textContent = `${m.name_zh || k} ${m.status_zh || "休市"}`;
      }
    });
  }

  /* ------------------------------------------------------------------------
     1. 首页渲染：大盘指数 + 全球期货 + 宏观周期
     ------------------------------------------------------------------------ */
  function renderQuoteTile(item) {
    const chg = item.change_1d_pct ?? 0;
    const price = item.price ?? item.latest_close;
    return `
      <div class="quote-tile" data-symbol="${item.symbol}">
        <div class="quote-tile-name">${item.name_zh || item.symbol}</div>
        <div class="quote-tile-price ${pnlCls(chg)}">${fmtNum(price, 2)}</div>
        <div class="quote-tile-meta">
          <span class="${pnlCls(chg)}" style="font-weight:700;">${fmtPct(chg)}</span>
          <span class="text-muted">${item.trend_zh || item.symbol}</span>
        </div>
      </div>
    `;
  }

  function renderCockpit() {
    const d = state.dashboard;
    if (!d) return;
    updateClockStrip();

    const idxData = d.indices_and_futures || {};
    const idxGroups = idxData.indices || {};
    const allIndices = [...(idxGroups.US || []), ...(idxGroups.HK || [])];
    const idxGrid = document.getElementById("majorIndicesGrid");
    if (idxGrid) idxGrid.innerHTML = allIndices.map(renderQuoteTile).join("") || `<div class="text-muted">暂无指数数据</div>`;

    const futGrid = document.getElementById("globalFuturesGrid");
    if (futGrid) futGrid.innerHTML = (idxData.futures || []).map(renderQuoteTile).join("") || `<div class="text-muted">暂无期货数据</div>`;

    // 宏观 KPI
    const macro = d.macro_cockpit || {};
    const macroGrid = document.getElementById("macroKpiGrid");
    if (macroGrid) {
      macroGrid.innerHTML = `
        <div class="quote-tile">
          <div class="quote-tile-name">席勒 CAPE 市盈率</div>
          <div class="quote-tile-price">${fmtNum(macro.cape_pe10, 1)}x</div>
          <div class="quote-tile-meta"><span class="text-mint">百年分位 ${fmtNum(macro.cape_century_percentile, 1)}%</span></div>
        </div>
        <div class="quote-tile">
          <div class="quote-tile-name">恐慌指数 VIX</div>
          <div class="quote-tile-price">${fmtNum(macro.vix_close, 1)}</div>
          <div class="quote-tile-meta"><span class="text-muted">10Y-2Y利差 ${fmtNum(macro.spread_10y_2y_pct, 2)}%</span></div>
        </div>
      `;
    }

    // 156年 CAPE 图表
    const series = d.century_chart_series || [];
    const canvas = document.getElementById("centuryChartCanvas");
    if (canvas && series.length && window.AetherCharts?.renderCenturyChart) {
      window.AetherCharts.renderCenturyChart(canvas, document.getElementById("centuryTooltip"), series, 1950);
    }
  }

  /* ------------------------------------------------------------------------
     2. 三市场选股卡片渲染（1:1 hk-fin-guide 极简卡片流）
     ------------------------------------------------------------------------ */
  function renderStockCard(item, extraBtns = "") {
    const chg = item.day_change_pct ?? item.change_1d_pct ?? 0;
    const price = item.latest_price ?? item.latest_close ?? item.price;
    const action = item.action_code || item.action || "HOLD";
    const score = item.composite_score ?? item.master_blended_score;
    const pred = item.next_day_predicted_price ?? item.next_day_forecast?.predicted_price ?? item.predicted_next_price;
    const predPct = item.next_day_forecast?.expected_return_pct ?? (pred && price ? ((pred - price) / price) * 100 : null);
    const stripCls = action === "LONG" ? "strip-mint" : action === "SHORT" ? "strip-rose" : "strip-amber";
    const summaryText = item.short_tag_zh || item.plain_verdict_zh || item.suitability_zh || item.summary_zh || "多因子与八大大师综合量化评分";

    return `
      <div class="stock-card" data-symbol="${item.symbol}">
        <div class="stock-card-top">
          <div style="min-width:0;">
            <div class="stock-card-title">${item.name_zh || item.symbol}</div>
            <div class="stock-card-sym">${item.symbol} · ${item.sector_zh || item.sector || item.market || "综合"}</div>
          </div>
          <div class="stock-card-right">
            <div class="stock-card-price ${pnlCls(chg)}">${fmtNum(price, 2)}</div>
            <div class="${pnlCls(chg)}" style="font-size:11.5px; font-weight:700;">${fmtPct(chg)}</div>
          </div>
        </div>

        <div class="stock-card-strip ${stripCls}">
          <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${summaryText}</span>
          ${actionPillHtml(action)}
        </div>

        <div class="summary-box-2">
          <div>
            <div class="sum-cell-label">${score != null ? "综合量化评分" : "市盈率 / ROE"}</div>
            <div class="sum-cell-val">${score != null ? `${fmtNum(score, 1)} / 100` : `PE ${fmtNum(item.pe_ttm, 1)} · ROE ${fmtNum(item.roe_pct, 1)}%`}</div>
          </div>
          <div>
            <div class="sum-cell-label">AI 次日预测</div>
            <div class="sum-cell-val ${pnlCls(predPct)}">${pred ? `${fmtNum(pred, 2)} (${fmtPct(predPct)})` : "按收盘跟踪"}</div>
          </div>
        </div>

        <div class="stock-card-foot">
          <span>含多周期K线 · 八大大师诊股</span>
          <div style="display:flex; align-items:center; gap:8px;">
            ${extraBtns}
            <span class="stock-card-link">看详情 ›</span>
          </div>
        </div>
      </div>
    `;
  }

  async function loadAndRenderMarketBoard() {
    const listEl = document.getElementById("marketBoardList");
    if (!listEl) return;
    if (!state.boardCache[state.boardMarket]) {
      listEl.innerHTML = `<div class="lg-surface text-muted" style="text-align:center;">正在加载实时选股数据...</div>`;
      try {
        state.boardCache[state.boardMarket] = await apiFetch(`/api/v6/market-board/${state.boardMarket}`);
      } catch (err) {
        listEl.innerHTML = `<div class="lg-surface text-bear">${err.message}</div>`;
        return;
      }
    }
    const board = state.boardCache[state.boardMarket];
    const noteEl = document.getElementById("boardSessionNote");
    if (noteEl && board.session) {
      noteEl.textContent = `${board.session.name_zh || state.boardMarket} · ${board.session.status_zh || ""}（${board.beijing_now || ""}）`;
    }

    const kw = (document.getElementById("boardSearchInput")?.value || "").trim().toLowerCase();
    let items = board.post_market_stocks || board.items || [];
    if (state.boardDir === "LONG") items = items.filter((x) => (x.action_code || x.action) === "LONG");
    else if (state.boardDir === "SHORT") items = items.filter((x) => ["SHORT", "AVOID_SHORT_WARNING"].includes(x.action_code || x.action));
    if (kw) {
      items = items.filter(
        (x) =>
          (x.symbol || "").toLowerCase().includes(kw) ||
          (x.name_zh || "").toLowerCase().includes(kw) ||
          (x.sector || "").toLowerCase().includes(kw)
      );
    }

    listEl.innerHTML =
      items.slice(0, 40).map((it) => renderStockCard(it)).join("") ||
      `<div class="lg-surface text-muted" style="text-align:center;">未找到匹配的标的</div>`;
  }

  /* ------------------------------------------------------------------------
     3. 自选股中心
     ------------------------------------------------------------------------ */
  async function loadAndRenderWatchlist() {
    const el = document.getElementById("watchlistCards");
    if (!el) return;
    try {
      const data = await apiFetch("/api/v6/watchlist");
      const items = data.items || [];
      el.innerHTML =
        items
          .map((it) =>
            renderStockCard(
              it,
              `<button class="lg-btn lg-btn-sm" data-wl-remove="${it.symbol}">移出</button>`
            )
          )
          .join("") || `<div class="lg-surface text-muted" style="text-align:center;">暂无自选股，在上方输入代码即可添加</div>`;
    } catch (err) {
      el.innerHTML = `<div class="lg-surface text-bear">${err.message}</div>`;
    }
  }

  /* ------------------------------------------------------------------------
     4. 轮动 · 回测 · 黑天鹅 · 错题复盘
     ------------------------------------------------------------------------ */
  function renderAnalyticsTab() {
    const d = state.dashboard;
    if (!d) return;

    document.querySelectorAll(".ana-panel").forEach((p) => {
      p.style.display = p.id === `ana-${state.anaSub}` ? "block" : "none";
    });

    if (state.anaSub === "rrg") {
      const rrg = d.sector_rotation?.sectors || [];
      const canvas = document.getElementById("rrgChartCanvas");
      if (canvas && rrg.length && window.AetherCharts?.renderRRGChart) {
        window.AetherCharts.renderRRGChart(canvas, document.getElementById("rrgTooltip"), rrg);
      }
      const cards = document.getElementById("rrgSectorCards");
      if (cards) {
        cards.innerHTML = rrg
          .map((s) => {
            const qMap = { Leading: ["领涨强势", "pill-mint"], Improving: ["改善反转", "pill-indigo"], Weakening: ["转弱警戒", "pill-amber"], Lagging: ["滞后回避", "pill-bear"] };
            const [qZh, qCls] = qMap[s.quadrant] || [s.quadrant_zh || s.quadrant || "--", "pill-muted"];
            return `
              <div class="stock-card" data-sector-name="${s.sector}">
                <div class="stock-card-top">
                  <div>
                    <div class="stock-card-title">${s.name_zh || s.sector}</div>
                    <div class="stock-card-sym">${s.etf || ""} · RS比率 ${fmtNum(s.rs_ratio, 1)} · 近1月 ${fmtPct(s.ret_1m_pct, 1)}</div>
                  </div>
                  <span class="pill-badge ${qCls}">${qZh}</span>
                </div>
              </div>
            `;
          })
          .join("");
      }
    } else if (state.anaSub === "backtest") {
      const btRoot = d.backtest || {};
      let metrics = null;
      let curve = null;
      if (state.btMarket === "US") {
        metrics = btRoot.full_sample_metrics_2005_2026?.pure_quant_long_short || {};
        curve = btRoot.equity_curve_monthly || [];
      } else {
        const reg = btRoot.regional_backtests?.[state.btMarket] || {};
        metrics = reg.metrics?.strategy || reg.metrics || reg;
        curve = reg.equity_curve_monthly || btRoot.equity_curve_monthly || [];
      }
      const kpi = document.getElementById("btKpiGrid");
      if (kpi) {
        kpi.innerHTML = `
          <div class="quote-tile">
            <div class="quote-tile-name">累计净收益</div>
            <div class="quote-tile-price text-bull">${fmtPct(metrics.total_return_pct ?? metrics.cumulative_return_pct, 1)}</div>
            <div class="quote-tile-meta"><span class="text-muted">年化 ${fmtPct(metrics.cagr_pct, 1)}</span></div>
          </div>
          <div class="quote-tile">
            <div class="quote-tile-name">最大回撤 / 夏普</div>
            <div class="quote-tile-price">${fmtPct(metrics.max_drawdown_pct, 1, false)}</div>
            <div class="quote-tile-meta"><span class="text-mint">Sharpe ${fmtNum(metrics.sharpe_ratio ?? metrics.sharpe, 2)}</span></div>
          </div>
        `;
      }
      const canvas = document.getElementById("backtestChartCanvas");
      if (canvas && curve && curve.length && window.AetherCharts?.renderBacktestChart) {
        window.AetherCharts.renderBacktestChart(
          canvas,
          document.getElementById("backtestTooltip"),
          curve,
          { strat: "多空量化", lo: "纯多头", bench: "基准指数" },
          false
        );
      }
    } else if (state.anaSub === "swans") {
      const swans = d.black_swan_chronicles || [];
      const el = document.getElementById("blackSwanCards");
      if (el) {
        el.innerHTML = swans
          .map(
            (sw, i) => `
          <div class="stock-card" data-swan-idx="${i}">
            <div class="stock-card-top">
              <div style="min-width:0;">
                <div class="stock-card-title">${sw.title_zh || sw.event_id}</div>
                <div class="stock-card-sym">${sw.period || ""} · ${sw.index_drop_zh || ""}</div>
              </div>
              <span class="pill-badge pill-amber">看复盘 ›</span>
            </div>
            <p class="text-muted" style="font-size:12px; margin:8px 0 0; line-height:1.55;">${sw.cause_zh || ""}</p>
          </div>
        `
          )
          .join("");
      }
    } else if (state.anaSub === "reflection") {
      loadAndRenderReflection();
    }
  }

  async function loadAndRenderReflection() {
    const kpiEl = document.getElementById("reflectionKpiGrid");
    const listEl = document.getElementById("reflectionNotesList");
    try {
      const ref = await apiFetch("/api/error-reflection");
      const st = ref.overall_metrics || ref.overall_stats || {};
      if (kpiEl) {
        kpiEl.innerHTML = `
          <div class="quote-tile">
            <div class="quote-tile-name">累计核验样本</div>
            <div class="quote-tile-price">${st.next_day_directional_total || ref.total_evaluated_predictions || 0}</div>
            <div class="quote-tile-meta"><span class="text-mint">方向命中 ${fmtPct(st.next_day_accuracy_pct, 1, false)}</span></div>
          </div>
          <div class="quote-tile">
            <div class="quote-tile-name">显著偏差笔数</div>
            <div class="quote-tile-price text-warn">${st.significant_errors_logged || 0}</div>
            <div class="quote-tile-meta"><span class="text-muted">做空胜率 ${fmtPct(st.short_next_day_win_rate_pct, 1, false)}</span></div>
          </div>
        `;
      }
      const causes = ref.root_cause_breakdown || [];
      if (listEl) {
        listEl.innerHTML =
          causes
            .map(
              (c) => `
            <div class="lg-surface" style="padding:12px;">
              <div class="stock-card-top">
                <b style="font-size:13.5px;">${c.label_zh || c.cause_zh || c.error_code}</b>
                <span class="pill-badge pill-amber">${c.count} 笔 (${fmtNum(c.share_pct, 1)}%)</span>
              </div>
            </div>
          `
            )
            .join("") || `<div class="lg-surface text-muted">暂无历史错题记录</div>`;
      }
    } catch (err) {
      if (listEl) listEl.innerHTML = `<div class="lg-surface text-muted">${err.message}</div>`;
    }
  }

  /* ------------------------------------------------------------------------
     5. 模拟持仓 · 即时诊股 · 八大大师百科
     ------------------------------------------------------------------------ */
  async function loadAndRenderPortfolio() {
    try {
      const pf = await apiFetch("/api/v6/portfolio");
      const acc = pf.account || pf;
      const totalEq = acc.total_equity ?? 100000;
      const initCap = acc.initial_capital ?? 100000;
      const totalPnl = acc.unrealized_pnl ?? acc.total_pnl ?? 0;
      const totalPnlPct = acc.total_return_pct ?? acc.total_pnl_pct ?? 0;

      document.getElementById("pfTotalEquity").textContent = `$${fmtNum(totalEq, 2)}`;
      const pnlSub = document.getElementById("pfTotalPnlSub");
      pnlSub.innerHTML = `初始本金 $${fmtNum(initCap, 0)} · 浮盈 <b class="${pnlCls(totalPnl)}">${totalPnl >= 0 ? "+" : ""}$${fmtNum(totalPnl, 2)} (${fmtPct(totalPnlPct)})</b>`;

      const alerts = pf.triggered_alerts || [];
      document.getElementById("pfAlertsBox").innerHTML = alerts.length
        ? `<div class="stock-card-strip strip-rose">⚠ ${alerts[0]}</div>`
        : "";

      const bannerEl = document.getElementById("portfolioAlertBanner");
      if (bannerEl && alerts.length) {
        bannerEl.innerHTML = `<b class="text-bull">${alerts[0]}</b>`;
      }

      const listEl = document.getElementById("pfPositionsList");
      const positions = pf.positions || [];
      listEl.innerHTML =
        positions
          .map(
            (p) => `
          <div class="stock-card" data-symbol="${p.symbol}">
            <div class="stock-card-top">
              <div>
                <div class="stock-card-title">${p.name_zh || p.symbol}</div>
                <div class="stock-card-sym">${p.symbol} · ${p.direction === "SHORT" ? "做空" : "做多"} ${p.shares} 股</div>
              </div>
              <div class="stock-card-right">
                <div class="stock-card-price ${pnlCls(p.pnl_pct)}">${fmtPct(p.pnl_pct)}</div>
                <div class="${pnlCls(p.pnl_amount)}" style="font-size:11.5px; font-weight:700;">${p.pnl_amount >= 0 ? "+" : ""}${fmtNum(p.pnl_amount, 2)}</div>
              </div>
            </div>
            <div class="summary-box-2">
              <div><div class="sum-cell-label">开仓均价</div><div class="sum-cell-val">${fmtNum(p.entry_price, 2)}</div></div>
              <div><div class="sum-cell-label">最新价格</div><div class="sum-cell-val">${fmtNum(p.latest_price, 2)}</div></div>
            </div>
            <div class="stock-card-foot">
              <span>止盈 +${p.max_profit_pct}% / 止损 ${p.max_loss_pct}%</span>
              <button class="lg-btn lg-btn-sm" data-pf-close="${p.id}">平仓</button>
            </div>
          </div>
        `
          )
          .join("") || `<div class="lg-surface text-muted" style="text-align:center;">暂无模拟持仓，可在上方快捷记账</div>`;
    } catch (_) {}

    // 八大大师快捷卡片
    const masters = [
      { id: "buffett_munger", name: "巴菲特 & 芒格", tag: "护城河与现金流" },
      { id: "druckenmiller", name: "德鲁肯米勒", tag: "宏观流动性狙击" },
      { id: "howard_marks", name: "霍华德·马克斯", tag: "周期逆向与安全边际" },
      { id: "jim_chanos", name: "吉姆·查诺斯", tag: "基本面财务排雷做空" },
      { id: "mark_minervini", name: "马克·米勒维尼", tag: "SEPA + VCP 收缩突破" },
      { id: "paul_tudor_jones", name: "保罗·都铎·琼斯", tag: "200日线与5:1盈亏比" },
      { id: "livermore_oneil", name: "利弗莫尔 & 欧奈尔", tag: "枢轴点与袋口放量" },
      { id: "larry_connors", name: "拉里·康纳斯", tag: "RSI(2) 短线极值择时" },
    ];
    const mGrid = document.getElementById("mastersQuickGrid");
    if (mGrid) {
      mGrid.innerHTML = masters
        .map(
          (m) => `
        <div class="quote-tile" data-master-id="${m.id}">
          <div class="quote-tile-name">${m.name}</div>
          <div class="quote-tile-meta"><span class="text-mint">${m.tag}</span></div>
        </div>
      `
        )
        .join("");
    }
  }

  /* ------------------------------------------------------------------------
     全屏诊股抽屉 + 多周期 K 线
     ------------------------------------------------------------------------ */
  async function openCompanyDrawer(symbol) {
    document.getElementById("drawerBackdrop").classList.add("open");
    document.getElementById("companyDrawer").classList.add("open");
    document.getElementById("drwTitle").textContent = `${symbol} 加载中...`;
    document.getElementById("drwSub").textContent = "正在拉取多周期行情与大师诊断";

    try {
      const detail = await apiFetch(`/api/company/${encodeURIComponent(symbol)}`);
      renderDrawerPayload(detail);
    } catch (err) {
      document.getElementById("drwTitle").textContent = symbol;
      document.getElementById("drwSub").textContent = err.message;
    }
  }

  function stopKlineLiveTimer() {
    if (state.klineLiveTimer) {
      clearInterval(state.klineLiveTimer);
      state.klineLiveTimer = null;
    }
  }

  function closeCompanyDrawer() {
    stopKlineLiveTimer();
    document.getElementById("drawerBackdrop").classList.remove("open");
    document.getElementById("companyDrawer").classList.remove("open");
  }

  function renderDrawerPayload(detail) {
    state.activeCompanyDetail = detail;
    const c = detail.company || {};
    const score = c.composite_score ?? c.scores?.composite_score ?? detail.scores?.composite_score;
    document.getElementById("drwTitle").textContent = `${c.name_zh || c.symbol} (${c.symbol || ""})`;
    document.getElementById("drwSub").textContent = `${c.sector_zh || c.sector || "全球资产"} · 综合分 ${fmtNum(score, 1)}`;

    const wlBtn = document.getElementById("drwWatchlistBtn");
    wlBtn.textContent = c.in_watchlist ? "★ 已自选" : "☆ 自选";

    const latest = c.latest_price ?? c.last_close ?? c.latest_close ?? c.price ?? detail.realtime?.latest_price;
    const fc = detail.next_day_forecast || c.next_day_forecast || {};
    const expMove = fc.expected_move_pct ?? fc.expected_return_pct;
    const predPrice =
      c.next_day_predicted_price ??
      fc.predicted_price ??
      fc.predicted_next_close ??
      (latest && expMove != null ? latest * (1 + expMove / 100) : null);
    const chgPct = c.day_change_pct ?? c.technicals?.ret_1d_pct ?? c.change_1d_pct ?? 0;

    document.getElementById("drwLatestPrice").textContent = fmtNum(latest, 2);
    document.getElementById("drwLatestPrice").className = `sum-cell-val ${pnlCls(chgPct)}`;
    document.getElementById("drwPredPrice").textContent = predPrice ? `${fmtNum(predPrice, 2)}` : "--";
    document.getElementById("drwPredPrice").className = `sum-cell-val ${pnlCls(expMove)}`;

    const action = c.action_code || c.action || "HOLD";
    const strip = document.getElementById("drwActionStrip");
    strip.innerHTML = `<span>${c.plain_verdict_zh || c.short_tag_zh || fc.short_term_edge_zh || fc.label_zh || "结合多周期均线与风控位执行"}</span>${actionPillHtml(action)}`;

    const tp = detail.trade_plan || c.trade_plan || {};
    document.getElementById("drwTradePlanBox").innerHTML = `
      <div><div class="sum-cell-label">参考止损位</div><div class="sum-cell-val text-bear">${fmtNum(tp.hard_stop_price ?? tp.stop_loss ?? tp.stop_loss_price, 2)}</div></div>
      <div><div class="sum-cell-label">参考目标位</div><div class="sum-cell-val text-bull">${fmtNum(tp.target_1_price ?? tp.take_profit ?? tp.take_profit_price ?? c.swing_target_price, 2)}</div></div>
    `;

    // 大师诊断
    const masters = detail.masters || c.master_consensus?.votes || [];
    const mSec = document.getElementById("drwMastersSection");
    if (masters.length) {
      mSec.style.display = "block";
      document.getElementById("drwMastersGrid").innerHTML = masters
        .map(
          (m) => `
        <div class="quote-tile">
          <div class="quote-tile-name">${m.name_zh || m.master_name_zh || m.master_id}</div>
          <div class="quote-tile-price" style="font-size:15px;">${fmtNum(m.score ?? m.fit_score, 0)} 分</div>
          <div class="quote-tile-meta"><span class="text-muted">${m.verdict_zh || m.stance || ""}</span></div>
        </div>
      `
        )
        .join("");
    } else {
      mSec.style.display = "none";
    }

    // 财务九宫格
    const f = detail.forensics || c.forensics;
    const fSec = document.getElementById("drwForensicSection");
    const fItems = f?.criteria || f?.piotroski_items || [];
    if (f && Array.isArray(fItems) && fItems.length) {
      fSec.style.display = "block";
      document.getElementById("drwHealthBadge").textContent = `${f.health_score ?? f.f_score ?? "--"} / ${f.max_score ?? 9}`;
      document.getElementById("drwForensicGrid9").innerHTML = fItems
        .map((it) => `<div class="forensic-cell ${it.passed ? "pass" : ""}"><b>${it.passed ? "✓" : "✕"}</b><br/>${it.label_zh || it.name_zh || it.key}</div>`)
        .join("");
      document.getElementById("drwZAndMBox").textContent = `Altman Z-Score: ${fmtNum(f.altman_z, 2)} · Beneish M-Score: ${fmtNum(f.beneish_m, 2)}`;
    } else {
      fSec.style.display = "none";
    }

    state.klineTf = "5m";
    document.querySelectorAll("#klineTfTabs .filter-chip").forEach((b) => b.classList.toggle("active", b.dataset.tf === "5m"));
    requestAnimationFrame(() => syncFilterGlider(document.getElementById("klineTfTabs"), false));
    loadAndDrawKline(c.symbol, "5m");
    setupKlineLivePolling(c.symbol);
  }

  function setupKlineLivePolling(symbol) {
    stopKlineLiveTimer();
    if (state.klineTf !== "5m" || state.isDemoMode) return;
    state.klineLiveTimer = setInterval(() => {
      if (
        document.getElementById("companyDrawer").classList.contains("open") &&
        state.klineTf === "5m" &&
        state.activeCompanyDetail?.company?.symbol === symbol
      ) {
        loadAndDrawKline(symbol, "5m", true);
      } else {
        stopKlineLiveTimer();
      }
    }, 8000);
  }

  async function loadAndDrawKline(symbol, tf, silent = false) {
    const seq = ++state.klineReqSeq;
    const canvas = document.getElementById("klineCanvas");
    const liveBar = document.getElementById("klineLiveBar");
    if (!canvas) return;
    if (!silent && liveBar) {
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      liveBar.innerHTML = tf === "5m"
        ? `<span><span class="pulse-dot"></span>正在加载开盘起动态分时...</span><span></span>`
        : `<span>加载 ${tf} K线中...</span><span></span>`;
    }
    try {
      const res = await apiFetch(`/api/v6/kline/${encodeURIComponent(symbol)}?tf=${tf}`);
      if (seq !== state.klineReqSeq) return;
      const candles = res.candles || res.bars || [];
      if (res.latest_price != null) {
        document.getElementById("drwLatestPrice").textContent = fmtNum(res.latest_price, 2);
      }
      if (liveBar) {
        if (tf === "5m" && res.is_intraday_from_open) {
          const openTxt = res.open_price != null ? `开盘 ${fmtNum(res.open_price, 2)}` : "";
          liveBar.innerHTML = `<span><span class="pulse-dot"></span>${res.session_date || "当日"}开盘起 · ${res.granularity_zh || "1分"}动态K线 ${openTxt}</span><span>${res.fetched_at_bj || ""} 更新</span>`;
        } else if (tf === "5m") {
          liveBar.innerHTML = `<span>${res.note_zh || "休市期间展示近期日K"}</span><span>${res.fetched_at_bj || ""}</span>`;
        } else {
          liveBar.innerHTML = `<span>共 ${candles.length} 根 ${tf} K线</span><span>双指/点击查看详情</span>`;
        }
      }
      if (candles.length && window.AetherCharts?.renderKlineChart) {
        window.AetherCharts.renderKlineChart(
          canvas,
          document.getElementById("klineTooltip"),
          candles,
          res.markers || [],
          state.activeCompanyDetail?.trade_plan || null,
          tf === "5m" ? candles.length : Math.min(candles.length, 160)
        );
      }
    } catch (_) {}
  }

  /* ------------------------------------------------------------------------
     页面切换与图表重绘
     ------------------------------------------------------------------------ */
  function switchTab(tabId) {
    state.activeTab = tabId;
    document.querySelectorAll("#mainDock .dock-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabId));
    syncDockGlider(true);

    document.querySelectorAll(".tab-view").forEach((sec) => sec.classList.toggle("active", sec.id === `tab-${tabId}`));
    window.scrollTo({ top: 0, behavior: "instant" });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;

    requestAnimationFrame(() => {
      syncAllGliders(false);
      if (tabId === "cockpit") renderCockpit();
      else if (tabId === "markets") loadAndRenderMarketBoard();
      else if (tabId === "watchlist") loadAndRenderWatchlist();
      else if (tabId === "analytics") renderAnalyticsTab();
      else if (tabId === "portfolio") loadAndRenderPortfolio();
    });
  }

  function redrawVisibleCharts() {
    if (state.activeTab === "cockpit") renderCockpit();
    else if (state.activeTab === "analytics") renderAnalyticsTab();
  }

  /* ------------------------------------------------------------------------
     初始化与事件绑定
     ------------------------------------------------------------------------ */
  async function initApp() {
    applyThemeAndColors();
    setInterval(updateClockStrip, 1000);

    if (IS_STATIC_HOST) {
      // Try connecting live to user's PC backend via Cloudflare HTTPS tunnel defined in live_api.json!
      try {
        const cfg = await loadJson(`./live_api.json?t=${Date.now()}`);
        const base = (cfg?.api_base || "").trim().replace(/\/+$/, "");
        if (base && !base.includes("api.trycloudflare.com")) {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 8000);
          const ping = await fetch(`${base}/api/auth/status`, { signal: ctrl.signal });
          clearTimeout(timer);
          if (ping.ok) {
            state.apiBase = base;
            state.isDemoMode = false;
            document.getElementById("dataModeText").textContent = "实时连线本机引擎";
          }
        }
      } catch (_) {}
      if (state.isDemoMode) {
        document.getElementById("dataModeText").textContent = "离线快照模式";
      }
    }

    try {
      const auth = await apiFetch("/api/auth/status");
      if (auth.auth_required && !auth.authenticated) {
        document.getElementById("authOverlay").classList.add("active");
      } else {
        const [dash] = await Promise.all([apiFetch("/api/dashboard"), loadAndRenderPortfolio()]);
        state.dashboard = dash;
        renderCockpit();
      }
    } catch (err) {
      // 如果本机接口不可达，自动降级到开源快照模式
      if (!state.isDemoMode) {
        state.isDemoMode = true;
        document.getElementById("dataModeText").textContent = "离线快照模式";
        try {
          state.dashboard = await apiFetch("/api/dashboard");
          renderCockpit();
        } catch (_) {}
      }
    }

    // 底部 5 栏 Dock 切换
    document.getElementById("mainDock").addEventListener("click", (e) => {
      const btn = e.target.closest(".dock-tab");
      if (btn && btn.dataset.tab) switchTab(btn.dataset.tab);
    });

    // 首页 4 列金刚区快捷跳转
    document.querySelectorAll("[data-jump-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.jumpTab));
    });

    // 顶部按钮：主题切换 / 红涨绿跌 / 即时诊股 / 桌面宽屏切换
    document.getElementById("themeToggleBtn").addEventListener("click", () => {
      state.theme = state.theme === "dark" ? "light" : "dark";
      localStorage.setItem("aether_m_theme", state.theme);
      applyThemeAndColors();
    });
    document.getElementById("colorModeBtn").addEventListener("click", () => {
      state.colorMode = state.colorMode === "cn" ? "intl" : "cn";
      localStorage.setItem("aether_color_mode", state.colorMode);
      applyThemeAndColors();
      if (state.activeTab === "markets") loadAndRenderMarketBoard();
    });
    document.getElementById("quickSearchBtn").addEventListener("click", () => {
      switchTab("portfolio");
      setTimeout(() => document.getElementById("customSymbolInput")?.focus(), 180);
    });
    document.getElementById("toggleWideBtn").addEventListener("click", () => {
      state.wideMode = !state.wideMode;
      localStorage.setItem("aether_m_wide", state.wideMode ? "1" : "0");
      applyThemeAndColors();
    });

    // 刷新大盘行情
    document.getElementById("refreshHomeQuotesBtn").addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = "刷新中...";
      try {
        const fresh = await apiFetch("/api/v6/indices-futures");
        if (state.dashboard) {
          state.dashboard.indices_and_futures = fresh;
          state.dashboard.cn_sessions = fresh.sessions;
        }
        renderCockpit();
      } finally {
        btn.disabled = false;
        btn.textContent = "⚡ 刷新";
      }
    });

    // 选股市场 & 方向筛选
    document.getElementById("boardMarketTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-chip");
      if (!btn) return;
      state.boardMarket = btn.dataset.boardMkt;
      document.querySelectorAll("#boardMarketTabs .filter-chip").forEach((b) => b.classList.toggle("active", b === btn));
      syncFilterGlider(document.getElementById("boardMarketTabs"), true);
      loadAndRenderMarketBoard();
    });
    document.getElementById("boardDirTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-chip");
      if (!btn) return;
      state.boardDir = btn.dataset.boardDir;
      document.querySelectorAll("#boardDirTabs .filter-chip").forEach((b) => b.classList.toggle("active", b === btn));
      syncFilterGlider(document.getElementById("boardDirTabs"), true);
      loadAndRenderMarketBoard();
    });
    document.getElementById("boardSearchInput").addEventListener("input", loadAndRenderMarketBoard);

    // 轮动回测子 Tab
    document.getElementById("analyticsSubTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-chip");
      if (!btn) return;
      state.anaSub = btn.dataset.ana;
      document.querySelectorAll("#analyticsSubTabs .filter-chip").forEach((b) => b.classList.toggle("active", b === btn));
      syncFilterGlider(document.getElementById("analyticsSubTabs"), true);
      renderAnalyticsTab();
    });
    document.getElementById("btMarketTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-chip");
      if (!btn) return;
      state.btMarket = btn.dataset.btMkt;
      document.querySelectorAll("#btMarketTabs .filter-chip").forEach((b) => b.classList.toggle("active", b === btn));
      syncFilterGlider(document.getElementById("btMarketTabs"), true);
      renderAnalyticsTab();
    });
    document.getElementById("refreshReflectionBtn").addEventListener("click", loadAndRenderReflection);

    // K 线周期切换
    document.getElementById("klineTfTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-chip");
      if (!btn) return;
      state.klineTf = btn.dataset.tf;
      document.querySelectorAll("#klineTfTabs .filter-chip").forEach((b) => b.classList.toggle("active", b === btn));
      syncFilterGlider(document.getElementById("klineTfTabs"), true);
      const sym = state.activeCompanyDetail?.company?.symbol;
      if (sym) {
        loadAndDrawKline(sym, state.klineTf);
        setupKlineLivePolling(sym);
      }
    });

    // 自选添加 / 抽屉切换自选
    document.getElementById("wlAddBtn").addEventListener("click", async () => {
      const inp = document.getElementById("wlAddInput");
      const sym = inp.value.trim();
      if (!sym) return;
      await apiFetch("/api/v6/watchlist", { method: "POST", body: JSON.stringify({ symbol: sym, action: "add" }) });
      inp.value = "";
      loadAndRenderWatchlist();
    });
    document.getElementById("drwWatchlistBtn").addEventListener("click", async () => {
      const c = state.activeCompanyDetail?.company;
      if (!c) return;
      const res = await apiFetch("/api/v6/watchlist", { method: "POST", body: JSON.stringify({ symbol: c.symbol, action: "toggle" }) });
      c.in_watchlist = (res.symbols || []).some((s) => s.toUpperCase() === c.symbol.toUpperCase());
      document.getElementById("drwWatchlistBtn").textContent = c.in_watchlist ? "★ 已自选" : "☆ 自选";
      if (state.activeTab === "watchlist") loadAndRenderWatchlist();
    });

    // 快捷模拟开仓 & 即时诊股
    document.getElementById("v6QuickBuyForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await apiFetch("/api/v6/portfolio/position", {
          method: "POST",
          body: JSON.stringify({
            symbol: document.getElementById("v6BuySymInput").value.trim(),
            direction: document.getElementById("v6BuyDirSelect").value,
            shares: Number(document.getElementById("v6BuySharesInput").value),
            max_profit_pct: Number(document.getElementById("v6BuyWinPctInput").value),
            max_loss_pct: -10,
          }),
        });
        document.getElementById("v6BuySymInput").value = "";
        loadAndRenderPortfolio();
      } catch (err) {
        alert(err.message);
      }
    });

    document.getElementById("customTickerForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const sym = document.getElementById("customSymbolInput").value.trim();
      const statusEl = document.getElementById("customAnalyzeStatus");
      if (!sym) return;
      statusEl.textContent = `正在实时拉取 ${sym.toUpperCase()} ...`;
      try {
        const detail = await apiFetch("/api/analyze-custom", { method: "POST", body: JSON.stringify({ symbol: sym }) });
        statusEl.textContent = `✓ ${sym.toUpperCase()} 诊断完成`;
        document.getElementById("drawerBackdrop").classList.add("open");
        document.getElementById("companyDrawer").classList.add("open");
        renderDrawerPayload(detail);
      } catch (err) {
        statusEl.textContent = `✕ ${err.message}`;
      }
    });

    // 全局点击代理（股票卡片 / 移出自选 / 平仓 / 黑天鹅 / 大师百科）
    document.addEventListener("click", async (e) => {
      const rmBtn = e.target.closest("[data-wl-remove]");
      if (rmBtn) {
        e.stopPropagation();
        await apiFetch("/api/v6/watchlist", { method: "POST", body: JSON.stringify({ symbol: rmBtn.dataset.wlRemove, action: "remove" }) });
        loadAndRenderWatchlist();
        return;
      }
      const closePf = e.target.closest("[data-pf-close]");
      if (closePf) {
        e.stopPropagation();
        await apiFetch(`/api/v6/portfolio/position/${closePf.dataset.pfClose}`, { method: "DELETE" });
        loadAndRenderPortfolio();
        return;
      }
      const swan = e.target.closest("[data-swan-idx]");
      if (swan) {
        const item = (state.dashboard?.black_swan_chronicles || [])[Number(swan.dataset.swanIdx)];
        if (item) {
          openModal(
            item.title_zh || "黑天鹅复盘",
            `<p><b>跌幅：</b>${item.index_drop_zh || ""}</p><p><b>导火索：</b>${item.cause_zh || ""}</p><p><b>跨资产冲击：</b>${item.cross_asset_zh || ""}</p><p><b>量化风控应对：</b>${item.quant_protection_zh || ""}</p><p><b>历史教训：</b>${item.lesson_zh || ""}</p>`
          );
        }
        return;
      }
      const master = e.target.closest("[data-master-id]");
      if (master) {
        openModal(master.querySelector(".quote-tile-name")?.textContent || "大师哲学", `<p>该大师策略已内置于八大华尔街大师动态加权引擎，系统根据百年宏观周期（CAPE / 利差 / VIX）自动调权。</p>`);
        return;
      }
      const symEl = e.target.closest("[data-symbol]");
      if (symEl && symEl.dataset.symbol) {
        openCompanyDrawer(symEl.dataset.symbol);
      }
    });

    // 关闭抽屉与弹窗
    document.getElementById("closeDrawerBtn").addEventListener("click", closeCompanyDrawer);
    document.getElementById("drawerBackdrop").addEventListener("click", closeCompanyDrawer);
    document.getElementById("closeInfoModalBtn").addEventListener("click", closeModal);
    document.getElementById("infoModalBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "infoModalBackdrop") closeModal();
    });

    // 登录表单
    document.getElementById("loginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await apiFetch("/api/auth/login", { method: "POST", body: JSON.stringify({ password: document.getElementById("loginPasswordInput").value }) });
        document.getElementById("authOverlay").classList.remove("active");
        state.dashboard = await apiFetch("/api/dashboard");
        renderCockpit();
        loadAndRenderPortfolio();
      } catch (err) {
        document.getElementById("loginErrorMsg").textContent = err.message;
      }
    });

    window.addEventListener("resize", () => {
      syncAllGliders(false);
      redrawVisibleCharts();
    });
  }

  document.addEventListener("DOMContentLoaded", initApp);
})();

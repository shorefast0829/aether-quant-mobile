/* ==========================================================================
   Aether Quant Mobile v7.2 — 纳斯达克100高密度量化终端
   - 1:1 复刻 ZA Bank 高密度单行列表（一屏 9~10 只 + SVG 迷你走势折线）
   - 独立 8 位华尔街大师策略专页（做多 / 持有 / 做空 + 详细理由）
   - 实时美股 & 个股财经快讯 + 4Tab 个股详情（基础 / 大师诊股 / 新闻 / 财务）
   - 三级数据源：本机实时引擎 -> 手机网络直连腾讯 JSONP 实时价 + 保留快照（电脑关机也能用！）
   ========================================================================== */

(() => {
  const IS_STATIC_HOST =
    window.location.hostname.endsWith("github.io") ||
    window.location.protocol === "file:";

  const AVATAR_PALETTE = [
    "#0f172a", "#00b578", "#2563eb", "#7c3aed", "#ea580c",
    "#0891b2", "#db2777", "#4f46e5", "#059669", "#d97706",
  ];

  const TAB_TITLES = {
    markets: "纳指 100 行情",
    watchlist: "自选",
    masters: "大师策略",
    news: "财经新闻",
    portfolio: "持仓与诊股",
  };

  const state = {
    apiBase: "",
    isDemoMode: IS_STATIC_HOST,
    phoneDirectLive: false,
    dashboard: null,
    boardUS: null,
    mastersHub: null,
    selectedMasterId: "buffett_munger",
    masterStance: "LONG",
    newsItems: [],
    demoDetails: null,
    demoKlines: null,
    liveQuoteMap: {}, // symbol -> { price, change_pct, open, prev_close, high, low }
    activeTab: "markets",
    boardDir: "ALL",
    activeCompanyDetail: null,
    drawerSubTab: "basic",
    klineTf: "5m",
    klineReqSeq: 0,
    klineLiveTimer: null,
    theme: localStorage.getItem("aether_m_theme") || "light",
    colorMode: localStorage.getItem("aether_color_mode") || "cn",
    wideMode: localStorage.getItem("aether_m_wide") === "1",
  };

  /* ------------------------------------------------------------------------
     物理像素级液态滑块引擎 (Dock + Filter Pills)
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

    document.getElementById("themeToggleBtn").textContent = isDark ? "☀️" : "🌙";
    document.getElementById("colorModeBtn").textContent = state.colorMode === "intl" ? "绿涨" : "红涨";

    document.getElementById("phoneStage")?.classList.toggle("wide-mode", state.wideMode);
    const wBtn = document.getElementById("toggleWideBtn");
    if (wBtn) wBtn.textContent = state.wideMode ? "📱 恢复真机视口" : "↔ 切换宽屏模式";

    requestAnimationFrame(() => {
      syncAllGliders(false);
      if (state.activeTab === "markets") renderMarketList();
      else if (state.activeTab === "watchlist") loadAndRenderWatchlist();
      else if (state.activeTab === "portfolio") renderMacroAndBacktest();
    });
  }

  /* ------------------------------------------------------------------------
     手机网络直连腾讯实时行情 JSONP（脱离电脑也能实时刷新股价！）
     ------------------------------------------------------------------------ */
  function toTencentCode(sym) {
    const s = String(sym || "").toUpperCase();
    if (s === "^NDX") return "usNDX";
    if (s === "^IXIC") return "usIXIC";
    if (s === "^GSPC") return "usINX";
    if (s === "^DJI") return "usDJI";
    if (s.startsWith("^") || s.includes("=")) return null;
    if (s.endsWith(".HK")) return `hk${s.replace(".HK", "").padStart(5, "0")}`;
    return `us${s}`;
  }

  function loadScriptJsonp(url) {
    return new Promise((resolve) => {
      const sc = document.createElement("script");
      sc.src = url;
      sc.charset = "gbk";
      sc.async = true;
      const cleanup = () => {
        sc.onload = sc.onerror = null;
        if (sc.parentNode) sc.parentNode.removeChild(sc);
      };
      sc.onload = () => { cleanup(); resolve(true); };
      sc.onerror = () => { cleanup(); resolve(false); };
      setTimeout(() => { cleanup(); resolve(false); }, 6000);
      document.head.appendChild(sc);
    });
  }

  async function fetchTencentLiveQuotes(symbols) {
    const pairs = [];
    const seen = new Set();
    for (const s of symbols) {
      const su = String(s || "").toUpperCase();
      if (seen.has(su)) continue;
      seen.add(su);
      const tc = toTencentCode(su);
      if (tc) pairs.push([su, tc]);
    }
    if (!pairs.length) return 0;

    let updated = 0;
    const chunkSize = 35;
    for (let i = 0; i < pairs.length; i += chunkSize) {
      const chunk = pairs.slice(i, i + chunkSize);
      const qStr = chunk.map((x) => x[1]).join(",");
      await loadScriptJsonp(`https://qt.gtimg.cn/q=${encodeURIComponent(qStr)}&_=${Date.now()}`);
      for (const [sym, tc] of chunk) {
        const raw = window[`v_${tc}`];
        if (typeof raw === "string" && raw.includes("~")) {
          const f = raw.split("~");
          const price = parseFloat(f[3]);
          const prevClose = parseFloat(f[4]);
          const openP = parseFloat(f[5]);
          const chgPct = parseFloat(f[32]);
          const highP = parseFloat(f[33]);
          const lowP = parseFloat(f[34]);
          if (Number.isFinite(price) && price > 0) {
            state.liveQuoteMap[sym] = {
              price,
              prev_close: Number.isFinite(prevClose) ? prevClose : price,
              open: Number.isFinite(openP) ? openP : price,
              high: Number.isFinite(highP) ? highP : price,
              low: Number.isFinite(lowP) ? lowP : price,
              change_pct: Number.isFinite(chgPct)
                ? chgPct
                : prevClose > 0
                ? ((price / prevClose - 1) * 100)
                : 0,
            };
            updated++;
          }
        }
      }
    }
    if (updated > 0 && state.isDemoMode) {
      state.phoneDirectLive = true;
      document.getElementById("dataModeText").textContent = "手机直连实时价";
    }
    return updated;
  }

  function mergeLive(sym, fallbackPrice, fallbackChg) {
    const live = state.liveQuoteMap[String(sym || "").toUpperCase()];
    if (live) return { price: live.price, chg: live.change_pct, live };
    return { price: fallbackPrice, chg: fallbackChg ?? 0, live: null };
  }

  /* ------------------------------------------------------------------------
     格式化 & 迷你 Sparkline SVG 生成器（1:1 复刻图 1）
     ------------------------------------------------------------------------ */
  const fmtNum = (v, d = 2) => (v == null || Number.isNaN(Number(v)) ? "--" : Number(v).toFixed(d));
  const fmtPct = (v, d = 2, plus = true) => {
    if (v == null || Number.isNaN(Number(v))) return "--";
    const n = Number(v);
    return `${plus && n > 0 ? "+" : ""}${n.toFixed(d)}%`;
  };
  const pnlCls = (v) => (v == null || Number(v) === 0 ? "" : Number(v) > 0 ? "text-bull" : "text-bear");

  function avatarColor(sym) {
    let h = 0;
    for (let i = 0; i < sym.length; i++) h = (h * 31 + sym.charCodeAt(i)) % AVATAR_PALETTE.length;
    return AVATAR_PALETTE[Math.abs(h)];
  }

  function buildSparklineSvg(points, isUp) {
    if (!Array.isArray(points) || points.length < 2) {
      return `<svg width="62" height="26" viewBox="0 0 62 26"><line x1="2" y1="13" x2="60" y2="13" stroke="var(--divider-color)" stroke-dasharray="2,2" stroke-width="1"/></svg>`;
    }
    const min = Math.min(...points);
    const max = Math.max(...points);
    const span = max - min || 1;
    const w = 62, h = 26, pad = 2;
    const coords = points.map((v, i) => {
      const x = pad + (i / (points.length - 1)) * (w - pad * 2);
      const y = pad + (1 - (v - min) / span) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    const stroke = isUp ? "var(--bull)" : "var(--bear)";
    const fill = isUp ? "var(--bull-bg)" : "var(--bear-bg)";
    const areaPts = `${pad},${h} ${coords.join(" ")} ${w - pad},${h}`;
    return `
      <svg width="62" height="26" viewBox="0 0 62 26" style="overflow:visible;">
        <polygon points="${areaPts}" fill="${fill}" opacity="0.75"></polygon>
        <polyline points="${coords.join(" ")}" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></polyline>
      </svg>
    `;
  }

  function renderCompactStockRow(item, rightExtra = "") {
    const sym = String(item.symbol || "").toUpperCase();
    const m = mergeLive(sym, item.latest_price ?? item.last_close ?? item.price, item.day_change_pct ?? item.change_pct ?? 0);
    const chg = m.chg ?? 0;
    const pillCls = chg > 0 ? "chg-pill-bull" : chg < 0 ? "chg-pill-bear" : "chg-pill-flat";
    const sparkPts = item.sparkline || [];
    const badgeText = sym.slice(0, 2);
    const scoreTxt = item.composite_score != null ? ` · ${Math.round(item.composite_score)}分` : "";

    return `
      <div class="stock-row" data-symbol="${sym}">
        <div class="row-left">
          <div class="ticker-avatar" style="background:${avatarColor(sym)};">${badgeText}</div>
          <div class="row-name-wrap">
            <div class="row-name">${item.name_zh || sym}</div>
            <div class="row-sym">${sym}${scoreTxt}</div>
          </div>
        </div>
        <div class="row-spark">${buildSparklineSvg(sparkPts, chg >= 0)}</div>
        <div class="row-right">
          <div class="chg-pill-solid ${pillCls}">${fmtPct(chg)}</div>
          <div class="row-sub-price">${fmtNum(m.price, 2)}${rightExtra}</div>
        </div>
      </div>
    `;
  }

  /* ------------------------------------------------------------------------
     API 请求层（本机实时引擎 / 离线快照 + 手机直连 JSONP）
     ------------------------------------------------------------------------ */
  async function loadJson(path) {
    const res = await fetch(path);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async function apiFetch(url, options = {}) {
    if (state.isDemoMode) return handleDemoApi(url, options);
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

  function getDemoWatchlist() {
    try {
      const saved = JSON.parse(localStorage.getItem("aether_demo_wl") || "null");
      if (Array.isArray(saved) && saved.length) return saved;
    } catch (_) {}
    return ["NVDA", "AAPL", "MSFT", "AMZN", "META", "TSLA", "PLTR", "AVGO"];
  }
  function saveDemoWatchlist(arr) {
    localStorage.setItem("aether_demo_wl", JSON.stringify(arr));
  }
  function getDemoPortfolio() {
    try {
      const saved = JSON.parse(localStorage.getItem("aether_demo_pf") || "null");
      if (saved && Array.isArray(saved.positions)) return saved;
    } catch (_) {}
    return { initial_capital: 100000, positions: [] };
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
      } else if (tf === "1M") key = t.slice(0, 7);
      else if (tf === "1Y") key = t.slice(0, 4);
      if (!buckets.has(key)) buckets.set(key, { ...b, time: key });
      else {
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

  async function handleDemoApi(url, options = {}) {
    if (url === "/api/auth/status") return { auth_required: false, authenticated: true };
    if (url === "/api/dashboard") return loadJson("./demo_data/dashboard.json");
    if (url.startsWith("/api/v6/market-board/")) return loadJson("./demo_data/board_US.json");
    if (url === "/api/v7/masters-strategies") return loadJson("./demo_data/masters_strategies.json");
    if (url.startsWith("/api/v7/news")) {
      const all = await loadJson("./demo_data/news.json").catch(() => ({ items: [] }));
      const q = new URLSearchParams(url.split("?")[1] || "");
      const sym = (q.get("symbol") || "").toUpperCase();
      if (!sym) return all;
      const filtered = (all.items || []).filter(
        (x) => (x.symbol || "").toUpperCase() === sym || (x.title || "").toUpperCase().includes(sym)
      );
      return { symbol: sym, items: filtered.length ? filtered : (all.items || []).slice(0, 8) };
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
      const board = state.boardUS || (await loadJson("./demo_data/board_US.json").catch(() => ({ post_market_stocks: [] })));
      const map = new Map();
      (board.post_market_stocks || []).forEach((it) => map.set(it.symbol.toUpperCase(), it));
      await fetchTencentLiveQuotes(syms);
      const items = syms.map((s) => {
        const hit = map.get(s.toUpperCase());
        if (hit) return hit;
        const lq = state.liveQuoteMap[s.toUpperCase()];
        return { symbol: s, name_zh: s, latest_price: lq?.price ?? null, day_change_pct: lq?.change_pct ?? 0, sparkline: [] };
      });
      return { symbols: syms, items };
    }
    if (url.startsWith("/api/v6/portfolio")) {
      const pf = getDemoPortfolio();
      if (options.method === "POST" && url === "/api/v6/portfolio/position") {
        const body = JSON.parse(options.body || "{}");
        const sym = (body.symbol || "").toUpperCase();
        const lq = state.liveQuoteMap[sym];
        const price = lq?.price || 100;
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
      return { account: { initial_capital: pf.initial_capital, total_equity: pf.initial_capital, unrealized_pnl: 0, total_return_pct: 0 }, positions: pf.positions, triggered_alerts: [] };
    }
    if (url.startsWith("/api/company/")) {
      const sym = decodeURIComponent(url.replace("/api/company/", "")).toUpperCase();
      if (!state.demoDetails) state.demoDetails = await loadJson("./demo_data/company_details.json").catch(() => ({}));
      await fetchTencentLiveQuotes([sym]);
      const base = state.demoDetails[sym] || { symbol: sym, name_zh: sym, sector: "美股实时标的", action_code: "NEUTRAL", scores: {} };
      const lq = state.liveQuoteMap[sym];
      return {
        company: {
          ...base,
          latest_price: lq?.price ?? base.last_close ?? null,
          day_change_pct: lq?.change_pct ?? 0,
          in_watchlist: getDemoWatchlist().includes(sym),
        },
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
        latest_price: state.liveQuoteMap[sym]?.price ?? null,
        note_zh: candles.length ? `手机直连模式：保留近期 ${tf} 走势（电脑开机即切换1分钟动态分时）` : "该标的暂无离线K线，电脑开机后可拉取完整历史",
      };
    }
    if (url === "/api/analyze-custom") {
      const body = JSON.parse(options.body || "{}");
      const sym = (body.symbol || "").trim().toUpperCase();
      await fetchTencentLiveQuotes([sym]);
      if (!state.liveQuoteMap[sym]) throw new Error(`未查询到代码 ${sym} 的实时报价，请确认美股代码是否正确`);
      return handleDemoApi(`/api/company/${encodeURIComponent(sym)}`);
    }
    return {};
  }

  /* ------------------------------------------------------------------------
     1. 行情页：顶部 4 列纳指指数条 + 高密度单行 98 只纳指 100 列表
     ------------------------------------------------------------------------ */
  function renderIndicesStrip() {
    const el = document.getElementById("majorIndicesStrip");
    if (!el || !state.dashboard) return;
    const usIdx = state.dashboard.indices_and_futures?.indices?.US || [];
    const sess = state.dashboard.cn_sessions?.markets?.US;
    const clk = document.getElementById("clockUS");
    if (clk && sess) clk.textContent = `· 美股${sess.status_zh || ""}`;

    el.innerHTML = usIdx
      .slice(0, 4)
      .map((it) => {
        const m = mergeLive(it.symbol, it.price, it.change_1d_pct);
        const shortName = it.symbol === "^VIX" ? "VIX恐慌" : (it.name_zh || it.symbol).replace("指数", "");
        return `
          <div class="index-mini-card" data-symbol="${it.symbol}">
            <div class="index-mini-name">${shortName}</div>
            <div class="index-mini-price ${pnlCls(m.chg)}">${fmtNum(m.price, 1)}</div>
            <div class="index-mini-chg ${pnlCls(m.chg)}">${fmtPct(m.chg)}</div>
          </div>
        `;
      })
      .join("");
  }

  async function loadAndRenderMarkets(forceRefresh = false) {
    const listEl = document.getElementById("marketBoardList");
    if (!listEl) return;
    if (!state.boardUS || forceRefresh) {
      if (!state.boardUS) listEl.innerHTML = `<div style="padding:18px; text-align:center;" class="text-muted">正在加载纳斯达克 100 行情...</div>`;
      state.boardUS = await apiFetch("/api/v6/market-board/US");
      const allSyms = (state.boardUS.post_market_stocks || []).map((x) => x.symbol);
      if (state.isDemoMode || forceRefresh) {
        await fetchTencentLiveQuotes(["^NDX", "^IXIC", "^GSPC", ...allSyms]);
        renderIndicesStrip();
      }
    }
    renderMarketList();
  }

  function renderMarketList() {
    const listEl = document.getElementById("marketBoardList");
    if (!listEl || !state.boardUS) return;
    const kw = (document.getElementById("boardSearchInput")?.value || "").trim().toLowerCase();
    let items = [...(state.boardUS.post_market_stocks || [])];

    if (state.boardDir === "LONG") items = items.filter((x) => (x.action_code || x.action) === "LONG");
    else if (state.boardDir === "SHORT") items = items.filter((x) => ["SHORT", "AVOID_SHORT_WARNING"].includes(x.action_code || x.action));
    else if (state.boardDir === "CHG") {
      items.sort((a, b) => mergeLive(b.symbol, b.latest_price, b.day_change_pct).chg - mergeLive(a.symbol, a.latest_price, a.day_change_pct).chg);
    }

    if (kw) {
      items = items.filter(
        (x) =>
          (x.symbol || "").toLowerCase().includes(kw) ||
          (x.name_zh || "").toLowerCase().includes(kw) ||
          (x.sector || "").toLowerCase().includes(kw)
      );
    }

    listEl.innerHTML =
      items.map((it) => renderCompactStockRow(it)).join("") ||
      `<div style="padding:20px; text-align:center;" class="text-muted">未找到匹配的纳斯达克 100 成分股</div>`;
  }

  /* ------------------------------------------------------------------------
     2. 自选页：同款高密度单行列表
     ------------------------------------------------------------------------ */
  async function loadAndRenderWatchlist() {
    const el = document.getElementById("watchlistRows");
    if (!el) return;
    try {
      const data = await apiFetch("/api/v6/watchlist");
      const items = data.items || [];
      if (state.isDemoMode) await fetchTencentLiveQuotes(items.map((x) => x.symbol));
      const sparkMap = new Map();
      (state.boardUS?.post_market_stocks || []).forEach((x) => sparkMap.set(x.symbol.toUpperCase(), x.sparkline || []));

      el.innerHTML =
        items
          .map((it) => {
            const enriched = { ...it, sparkline: it.sparkline || sparkMap.get(it.symbol.toUpperCase()) || [] };
            return renderCompactStockRow(enriched);
          })
          .join("") || `<div style="padding:20px; text-align:center;" class="text-muted">暂无自选股，在上方输入美股代码添加</div>`;
    } catch (err) {
      el.innerHTML = `<div style="padding:16px;" class="text-bear">${err.message}</div>`;
    }
  }

  /* ------------------------------------------------------------------------
     3. 独立「大师策略」专页（做多 / 持有 / 做空 + 详细理由）
     ------------------------------------------------------------------------ */
  async function loadAndRenderMasters() {
    const grid = document.getElementById("mastersCardGrid");
    if (!grid) return;
    if (!state.mastersHub) {
      grid.innerHTML = `<div class="lg-surface text-muted" style="grid-column:span 2; text-align:center;">正在加载八大华尔街大师策略...</div>`;
      state.mastersHub = await apiFetch("/api/v7/masters-strategies");
    }
    const masters = state.mastersHub?.masters || [];
    if (!masters.length) return;
    if (!masters.some((m) => m.master_id === state.selectedMasterId)) {
      state.selectedMasterId = masters[0].master_id;
    }

    grid.innerHTML = masters
      .map(
        (m) => `
        <div class="master-card ${m.master_id === state.selectedMasterId ? "active" : ""}" data-select-master="${m.master_id}">
          <div class="master-card-name">${m.name_zh}</div>
          <div class="master-card-style">${m.style_tag || m.horizon_label_zh || ""}</div>
          <div class="master-counts-row">
            <span class="pill-badge pill-bull">多 ${m.long_count}</span>
            <span class="pill-badge pill-muted">持 ${m.hold_count}</span>
            <span class="pill-badge pill-bear">空 ${m.short_count}</span>
          </div>
        </div>
      `
      )
      .join("");

    renderActiveMasterPicks();
  }

  function renderActiveMasterPicks() {
    const masters = state.mastersHub?.masters || [];
    const cur = masters.find((m) => m.master_id === state.selectedMasterId) || masters[0];
    if (!cur) return;

    document.getElementById("activeMasterName").textContent = cur.name_zh;
    document.getElementById("activeMasterStyle").textContent = `${cur.style_tag || ""} · ${cur.horizon_label_zh || ""}`;

    const tabs = document.getElementById("masterStanceTabs");
    tabs.querySelector('[data-stance="LONG"]').textContent = `▲ 做多推荐 (${cur.long_count})`;
    tabs.querySelector('[data-stance="HOLD"]').textContent = `● 持有观察 (${cur.hold_count})`;
    tabs.querySelector('[data-stance="SHORT"]').textContent = `▼ 做空警示 (${cur.short_count})`;
    requestAnimationFrame(() => syncFilterGlider(tabs, false));

    const picks =
      state.masterStance === "LONG"
        ? cur.long_picks
        : state.masterStance === "SHORT"
        ? cur.short_picks
        : cur.hold_picks;

    const listEl = document.getElementById("masterPicksList");
    listEl.innerHTML =
      (picks || [])
        .map((p) => {
          const m = mergeLive(p.symbol, p.price, p.change_pct);
          const stanceBadge =
            state.masterStance === "LONG"
              ? `<span class="pill-badge pill-bull">做多 · 信念 ${p.conviction}</span>`
              : state.masterStance === "SHORT"
              ? `<span class="pill-badge pill-bear">做空 · 信念 ${p.conviction}</span>`
              : `<span class="pill-badge pill-muted">持有 · 信念 ${p.conviction}</span>`;
          return `
            <div class="master-pick-item" data-symbol="${p.symbol}">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <div>
                  <b style="font-size:14px;">${p.name_zh}</b>
                  <span class="text-muted" style="font-size:11.5px; margin-left:4px;">${p.symbol}</span>
                </div>
                <div style="display:flex; align-items:center; gap:6px;">
                  <span class="${pnlCls(m.chg)}" style="font-size:12.5px; font-weight:700;">${fmtNum(m.price, 2)} (${fmtPct(m.chg)})</span>
                  ${stanceBadge}
                </div>
              </div>
              <div class="master-pick-reason"><b>为什么：</b>${p.rationale_zh || "符合该大师核心量化因子阈值"}</div>
            </div>
          `;
        })
        .join("") || `<div style="padding:18px; text-align:center;" class="text-muted">该大师当前在此方向暂无触发标的</div>`;
  }

  /* ------------------------------------------------------------------------
     4. 独立「新闻」专页
     ------------------------------------------------------------------------ */
  async function loadAndRenderNews(force = false) {
    const el = document.getElementById("newsFeedList");
    if (!el) return;
    if (!state.newsItems.length || force) {
      el.innerHTML = `<div style="padding:18px; text-align:center;" class="text-muted">正在拉取最新纳指 100 财经新闻...</div>`;
      const res = await apiFetch("/api/v7/news?limit=24");
      state.newsItems = res.items || [];
    }
    el.innerHTML =
      state.newsItems
        .map(
          (n) => `
        <a class="news-item" href="${n.link || "#"}" target="_blank" rel="noopener noreferrer">
          <div class="news-title">${n.title}</div>
          <div class="news-meta">
            <span class="pill-badge pill-mint">${n.symbol || "NDX"}</span>
            <span>${n.publisher || "财经快讯"}</span>
            <span>${n.published_bj || ""}</span>
          </div>
        </a>
      `
        )
        .join("") || `<div style="padding:18px; text-align:center;" class="text-muted">暂无最新新闻</div>`;
  }

  /* ------------------------------------------------------------------------
     5. 持仓 + 宏观与 22 年回测看板
     ------------------------------------------------------------------------ */
  async function loadAndRenderPortfolio() {
    try {
      const pf = await apiFetch("/api/v6/portfolio");
      const acc = pf.account || pf;
      document.getElementById("pfTotalEquity").textContent = `$${fmtNum(acc.total_equity ?? 100000, 2)}`;
      const pnl = acc.unrealized_pnl ?? 0;
      document.getElementById("pfTotalPnlSub").innerHTML = `初始本金 $${fmtNum(acc.initial_capital ?? 100000, 0)} · 浮盈 <b class="${pnlCls(pnl)}">${pnl >= 0 ? "+" : ""}$${fmtNum(pnl, 2)} (${fmtPct(acc.total_return_pct ?? 0)})</b>`;

      const listEl = document.getElementById("pfPositionsList");
      const pos = pf.positions || [];
      if (pos.length) {
        listEl.style.display = "block";
        listEl.innerHTML = pos
          .map(
            (p) => `
          <div class="stock-row" data-symbol="${p.symbol}">
            <div class="row-left">
              <div class="ticker-avatar" style="background:${avatarColor(p.symbol)};">${p.symbol.slice(0, 2)}</div>
              <div class="row-name-wrap">
                <div class="row-name">${p.name_zh || p.symbol}</div>
                <div class="row-sym">${p.direction === "SHORT" ? "做空" : "做多"} ${p.shares}股 · 成本 ${fmtNum(p.entry_price, 2)}</div>
              </div>
            </div>
            <div></div>
            <div class="row-right">
              <div class="chg-pill-solid ${(p.pnl_pct || 0) >= 0 ? "chg-pill-bull" : "chg-pill-bear"}">${fmtPct(p.pnl_pct || 0)}</div>
              <button class="lg-btn lg-btn-sm" style="padding:2px 8px; font-size:10.5px;" data-pf-close="${p.id}">平仓</button>
            </div>
          </div>
        `
          )
          .join("");
      } else {
        listEl.style.display = "none";
      }
    } catch (_) {}
    renderMacroAndBacktest();
  }

  function renderMacroAndBacktest() {
    const d = state.dashboard;
    if (!d) return;
    const macro = d.macro_cockpit || {};
    const bt = d.backtest?.full_sample_metrics_2005_2026?.pure_quant_long_short || {};
    const grid = document.getElementById("macroAndBtGrid");
    if (grid) {
      grid.innerHTML = `
        <div class="quote-tile">
          <div class="quote-tile-name">席勒 CAPE / VIX</div>
          <div class="quote-tile-price">${fmtNum(macro.cape_pe10, 1)}x</div>
          <div class="quote-tile-meta"><span class="text-mint">VIX ${fmtNum(macro.vix_close, 1)}</span></div>
        </div>
        <div class="quote-tile">
          <div class="quote-tile-name">22年量化净收益</div>
          <div class="quote-tile-price text-bull">${fmtPct(bt.total_return_pct, 1)}</div>
          <div class="quote-tile-meta"><span class="text-muted">回撤 ${fmtPct(bt.max_drawdown_pct, 1, false)}</span></div>
        </div>
      `;
    }
    const curve = d.backtest?.equity_curve_monthly || [];
    const canvas = document.getElementById("backtestChartCanvas");
    if (canvas && curve.length && window.AetherCharts?.renderBacktestChart) {
      window.AetherCharts.renderBacktestChart(canvas, document.getElementById("backtestTooltip"), curve, { strat: "多空量化", lo: "纯多头", bench: "基准" }, false);
    }
  }

  /* ------------------------------------------------------------------------
     个股详情全屏抽屉（1:1 复刻图 2–7：K线 + 基础/大师诊股/新闻/财务 4 Tab）
     ------------------------------------------------------------------------ */
  function stopKlineLiveTimer() {
    if (state.klineLiveTimer) {
      clearInterval(state.klineLiveTimer);
      state.klineLiveTimer = null;
    }
  }

  async function openCompanyDrawer(symbol) {
    document.getElementById("drawerBackdrop").classList.add("open");
    document.getElementById("companyDrawer").classList.add("open");
    document.getElementById("drwTitle").textContent = `${symbol} 加载中...`;
    document.getElementById("drwSub").textContent = "--";
    switchDrawerSubTab("basic");

    try {
      const detail = await apiFetch(`/api/company/${encodeURIComponent(symbol)}`);
      renderDrawerPayload(detail);
    } catch (err) {
      document.getElementById("drwTitle").textContent = symbol;
      document.getElementById("drwSub").textContent = err.message;
    }
  }

  function closeCompanyDrawer() {
    stopKlineLiveTimer();
    document.getElementById("drawerBackdrop").classList.remove("open");
    document.getElementById("companyDrawer").classList.remove("open");
  }

  function switchDrawerSubTab(tabName) {
    state.drawerSubTab = tabName;
    const tabs = document.getElementById("drawerSubTabs");
    tabs.querySelectorAll(".filter-chip").forEach((b) => b.classList.toggle("active", b.dataset.drwTab === tabName));
    requestAnimationFrame(() => syncFilterGlider(tabs, true));
    document.querySelectorAll(".drw-pane").forEach((p) => {
      p.style.display = p.id === `drw-pane-${tabName}` ? "block" : "none";
    });
    if (tabName === "news" && state.activeCompanyDetail?.company?.symbol) {
      loadDrawerNews(state.activeCompanyDetail.company.symbol);
    }
  }

  async function loadDrawerNews(symbol) {
    const el = document.getElementById("drwNewsList");
    el.innerHTML = `<div style="padding:14px; text-align:center;" class="text-muted">加载 ${symbol} 最新新闻中...</div>`;
    try {
      const res = await apiFetch(`/api/v7/news?symbol=${encodeURIComponent(symbol)}&limit=10`);
      el.innerHTML =
        (res.items || [])
          .map(
            (n) => `
          <a class="news-item" href="${n.link || "#"}" target="_blank" rel="noopener noreferrer" style="padding:10px 4px;">
            <div class="news-title" style="font-size:13.5px;">${n.title}</div>
            <div class="news-meta"><span>${n.publisher || "财经"}</span><span>${n.published_bj || ""}</span></div>
          </a>
        `
          )
          .join("") || `<div style="padding:14px; text-align:center;" class="text-muted">暂无相关新闻</div>`;
    } catch (_) {
      el.innerHTML = `<div style="padding:14px; text-align:center;" class="text-muted">暂无相关新闻</div>`;
    }
  }

  function renderDrawerPayload(detail) {
    state.activeCompanyDetail = detail;
    const c = detail.company || {};
    const sym = String(c.symbol || "").toUpperCase();
    const m = mergeLive(sym, c.latest_price ?? c.last_close ?? c.price, c.day_change_pct ?? c.technicals?.ret_1d_pct ?? 0);
    const score = c.composite_score ?? c.scores?.composite_score;
    const fc = detail.next_day_forecast || c.next_day_forecast || {};
    const expMove = fc.expected_move_pct ?? fc.expected_return_pct;
    const predPrice = c.next_day_predicted_price ?? fc.predicted_price ?? (m.price && expMove != null ? m.price * (1 + expMove / 100) : null);
    const tp = detail.trade_plan || c.trade_plan || {};
    const km = c.key_metrics || {};

    document.getElementById("drwTitle").textContent = `${sym} ${c.name_zh || ""}`;
    const subEl = document.getElementById("drwSub");
    subEl.textContent = `${fmtNum(m.price, 2)}  ${fmtPct(m.chg)}`;
    subEl.className = pnlCls(m.chg);

    document.getElementById("drwWatchlistBtn").textContent = c.in_watchlist ? "★ 已自选" : "☆ 自选";

    // Tab 1: 基础参数表（图 2 同款双列）
    const action = c.action_code || c.action || "NEUTRAL";
    const actionTxt = action === "LONG" ? "▲ 看涨做多" : action === "SHORT" ? "▼ 看跌做空" : "● 持有观望";
    document.getElementById("drwActionStrip").innerHTML = `<span>${c.plain_verdict_zh || c.short_tag_zh || fc.label_zh || "结合均线与风控位执行"}</span><span class="pill-badge ${action === "LONG" ? "pill-bull" : action === "SHORT" ? "pill-bear" : "pill-muted"}">${actionTxt}</span>`;

    const kvRows = [
      ["今开", fmtNum(m.live?.open ?? c.open, 2)],
      ["昨收", fmtNum(m.live?.prev_close ?? c.last_close, 2)],
      ["综合评分", score != null ? `${fmtNum(score, 1)} / 100` : "--"],
      ["AI次日预测", predPrice ? fmtNum(predPrice, 2) : "--"],
      ["参考止损位", fmtNum(tp.hard_stop_price ?? tp.stop_loss, 2)],
      ["参考目标位", fmtNum(tp.target_1_price ?? tp.take_profit, 2)],
      ["市盈率TTM", km.trailing_pe != null ? fmtNum(km.trailing_pe, 2) : "--"],
      ["市净率PB", km.price_to_book != null ? fmtNum(km.price_to_book, 2) : "--"],
      ["净资产ROE", km.roe_pct != null ? `${fmtNum(km.roe_pct, 1)}%` : "--"],
      ["所属行业", c.sector || "科技"],
    ];
    document.getElementById("drwBasicKvGrid").innerHTML = kvRows
      .map(([k, v]) => `<div class="kv-row"><span class="kv-k">${k}</span><span class="kv-v">${v}</span></div>`)
      .join("");

    // Tab 2: 八大大师诊股（真实信念分 + 白话理由）
    const votes = c.master_consensus?.votes || detail.masters || [];
    document.getElementById("drwMastersList").innerHTML =
      votes
        .map((v) => {
          const vc = String(v.vote || "").toUpperCase();
          const badge =
            vc === "LONG"
              ? `<span class="pill-badge pill-bull">做多 ${v.conviction}分</span>`
              : vc === "SHORT"
              ? `<span class="pill-badge pill-bear">做空 ${v.conviction}分</span>`
              : `<span class="pill-badge pill-muted">观望 ${v.conviction}分</span>`;
          return `
            <div class="master-pick-item" style="padding:9px 2px;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <b style="font-size:13px;">${v.name_zh || v.master_id}</b>
                ${badge}
              </div>
              <div class="master-pick-reason">${v.rationale_zh || ""}</div>
            </div>
          `;
        })
        .join("") || `<div class="text-muted" style="padding:14px; text-align:center;">该标的暂无八大大师历史回测评分</div>`;

    // Tab 4: 财务健康度九宫格
    const f = c.forensics || detail.forensics;
    const fItems = f?.criteria || [];
    if (f && fItems.length) {
      document.getElementById("drwHealthBadge").textContent = `${f.health_score ?? "--"} / ${f.max_score ?? 9}`;
      document.getElementById("drwForensicGrid9").innerHTML = fItems
        .map((it) => `<div class="forensic-cell ${it.passed ? "pass" : ""}"><b>${it.passed ? "✓" : "✕"}</b><br/>${it.label_zh || it.name_zh || it.key}</div>`)
        .join("");
      document.getElementById("drwZAndMBox").textContent = `Altman Z-Score: ${fmtNum(f.altman_z, 2)} · Beneish M-Score: ${fmtNum(f.beneish_m, 2)}`;
    } else {
      document.getElementById("drwHealthBadge").textContent = "-- / 9";
      document.getElementById("drwForensicGrid9").innerHTML = `<div class="text-muted" style="grid-column:span 3; text-align:center; padding:12px;">暂无财报九宫格数据</div>`;
      document.getElementById("drwZAndMBox").textContent = "";
    }

    state.klineTf = "5m";
    document.querySelectorAll("#klineTfTabs .filter-chip").forEach((b) => b.classList.toggle("active", b.dataset.tf === "5m"));
    requestAnimationFrame(() => syncFilterGlider(document.getElementById("klineTfTabs"), false));
    loadAndDrawKline(sym, "5m");
    setupKlineLivePolling(sym);
  }

  function setupKlineLivePolling(symbol) {
    stopKlineLiveTimer();
    if (state.klineTf !== "5m" || state.isDemoMode) return;
    state.klineLiveTimer = setInterval(() => {
      if (
        document.getElementById("companyDrawer").classList.contains("open") &&
        state.klineTf === "5m" &&
        state.activeCompanyDetail?.company?.symbol?.toUpperCase() === symbol.toUpperCase()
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
      liveBar.innerHTML = tf === "5m" ? `<span><span class="pulse-dot"></span>加载开盘起动态分时...</span><span></span>` : `<span>加载 ${tf} K线...</span><span></span>`;
    }
    try {
      const res = await apiFetch(`/api/v6/kline/${encodeURIComponent(symbol)}?tf=${tf}`);
      if (seq !== state.klineReqSeq) return;
      const candles = res.candles || [];
      if (res.latest_price != null) {
        const m = mergeLive(symbol, res.latest_price, res.change_pct ?? 0);
        const subEl = document.getElementById("drwSub");
        subEl.textContent = `${fmtNum(m.price, 2)}  ${fmtPct(m.chg)}`;
      }
      if (liveBar) {
        if (tf === "5m" && res.is_intraday_from_open) {
          liveBar.innerHTML = `<span><span class="pulse-dot"></span>${res.session_date || "当日"}开盘起 · ${res.granularity_zh || "1分"}动态K线</span><span>${res.fetched_at_bj || ""}</span>`;
        } else if (tf === "5m") {
          liveBar.innerHTML = `<span>${res.note_zh || "休市展示近期日K"}</span><span>${res.fetched_at_bj || ""}</span>`;
        } else {
          liveBar.innerHTML = `<span>共 ${candles.length} 根 ${tf} K线</span><span>长按/点击查看明细</span>`;
        }
      }
      if (candles.length && window.AetherCharts?.renderKlineChart) {
        window.AetherCharts.renderKlineChart(
          canvas,
          document.getElementById("klineTooltip"),
          candles,
          res.markers || [],
          state.activeCompanyDetail?.company?.trade_plan || null,
          tf === "5m" ? candles.length : Math.min(candles.length, 160)
        );
      }
    } catch (_) {}
  }

  /* ------------------------------------------------------------------------
     底部 5 栏 Tab 切换
     ------------------------------------------------------------------------ */
  function switchTab(tabId) {
    state.activeTab = tabId;
    document.getElementById("headerPageTitle").textContent = TAB_TITLES[tabId] || "纳指 100";
    document.querySelectorAll("#mainDock .dock-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabId));
    syncDockGlider(true);

    document.querySelectorAll(".tab-view").forEach((sec) => sec.classList.toggle("active", sec.id === `tab-${tabId}`));
    window.scrollTo({ top: 0, behavior: "instant" });
    document.documentElement.scrollTop = 0;

    requestAnimationFrame(() => {
      syncAllGliders(false);
      if (tabId === "markets") loadAndRenderMarkets();
      else if (tabId === "watchlist") loadAndRenderWatchlist();
      else if (tabId === "masters") loadAndRenderMasters();
      else if (tabId === "news") loadAndRenderNews();
      else if (tabId === "portfolio") loadAndRenderPortfolio();
    });
  }

  /* ------------------------------------------------------------------------
     启动与事件绑定
     ------------------------------------------------------------------------ */
  async function initApp() {
    applyThemeAndColors();

    if (IS_STATIC_HOST) {
      try {
        const cfg = await loadJson(`./live_api.json?t=${Date.now()}`);
        const base = (cfg?.api_base || "").trim().replace(/\/+$/, "");
        if (base && !base.includes("api.trycloudflare.com")) {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 5000);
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
        document.getElementById("dataModeText").textContent = "手机直连行情中...";
      }
    } else {
      document.getElementById("dataModeText").textContent = "本机实时引擎";
    }

    try {
      const auth = await apiFetch("/api/auth/status");
      if (auth.auth_required && !auth.authenticated) {
        document.getElementById("authOverlay").classList.add("active");
      } else {
        const [dash] = await Promise.all([apiFetch("/api/dashboard"), loadAndRenderMarkets()]);
        state.dashboard = dash;
        renderIndicesStrip();
      }
    } catch (_) {
      state.isDemoMode = true;
      state.dashboard = await handleDemoApi("/api/dashboard").catch(() => null);
      renderIndicesStrip();
      await loadAndRenderMarkets();
    }

    // 底部 Dock
    document.getElementById("mainDock").addEventListener("click", (e) => {
      const btn = e.target.closest(".dock-tab");
      if (btn && btn.dataset.tab) switchTab(btn.dataset.tab);
    });

    // 顶部按钮
    document.getElementById("themeToggleBtn").addEventListener("click", () => {
      state.theme = state.theme === "dark" ? "light" : "dark";
      localStorage.setItem("aether_m_theme", state.theme);
      applyThemeAndColors();
    });
    document.getElementById("colorModeBtn").addEventListener("click", () => {
      state.colorMode = state.colorMode === "cn" ? "intl" : "cn";
      localStorage.setItem("aether_color_mode", state.colorMode);
      applyThemeAndColors();
    });
    document.getElementById("quickSearchBtn").addEventListener("click", () => {
      switchTab("markets");
      setTimeout(() => document.getElementById("boardSearchInput")?.focus(), 160);
    });
    document.getElementById("toggleWideBtn").addEventListener("click", () => {
      state.wideMode = !state.wideMode;
      localStorage.setItem("aether_m_wide", state.wideMode ? "1" : "0");
      applyThemeAndColors();
    });

    // 行情页筛选 & 刷新
    document.getElementById("boardDirTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-chip");
      if (!btn) return;
      state.boardDir = btn.dataset.boardDir;
      document.querySelectorAll("#boardDirTabs .filter-chip").forEach((b) => b.classList.toggle("active", b === btn));
      syncFilterGlider(document.getElementById("boardDirTabs"), true);
      renderMarketList();
    });
    document.getElementById("boardSearchInput").addEventListener("input", renderMarketList);
    document.getElementById("refreshLiveQuotesBtn").addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = "刷新中";
      try {
        await loadAndRenderMarkets(true);
      } finally {
        btn.disabled = false;
        btn.textContent = "⚡ 刷新";
      }
    });

    // 自选添加
    document.getElementById("wlAddBtn").addEventListener("click", async () => {
      const inp = document.getElementById("wlAddInput");
      const sym = inp.value.trim().toUpperCase();
      if (!sym) return;
      await apiFetch("/api/v6/watchlist", { method: "POST", body: JSON.stringify({ symbol: sym, action: "add" }) });
      inp.value = "";
      loadAndRenderWatchlist();
    });

    // 大师策略页选择大师 & 方向切换
    document.getElementById("mastersCardGrid").addEventListener("click", (e) => {
      const card = e.target.closest("[data-select-master]");
      if (!card) return;
      state.selectedMasterId = card.dataset.selectMaster;
      document.querySelectorAll(".master-card").forEach((c) => c.classList.toggle("active", c === card));
      renderActiveMasterPicks();
      document.getElementById("masterDetailCard")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    document.getElementById("masterStanceTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-chip");
      if (!btn) return;
      state.masterStance = btn.dataset.stance;
      document.querySelectorAll("#masterStanceTabs .filter-chip").forEach((b) => b.classList.toggle("active", b === btn));
      syncFilterGlider(document.getElementById("masterStanceTabs"), true);
      renderActiveMasterPicks();
    });

    // 新闻刷新
    document.getElementById("refreshNewsBtn").addEventListener("click", () => loadAndRenderNews(true));

    // 抽屉 4 Tab 切换 & K 线周期切换
    document.getElementById("drawerSubTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-chip");
      if (btn && btn.dataset.drwTab) switchDrawerSubTab(btn.dataset.drwTab);
    });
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
    document.getElementById("drwWatchlistBtn").addEventListener("click", async () => {
      const c = state.activeCompanyDetail?.company;
      if (!c) return;
      const res = await apiFetch("/api/v6/watchlist", { method: "POST", body: JSON.stringify({ symbol: c.symbol, action: "toggle" }) });
      c.in_watchlist = (res.symbols || []).some((s) => s.toUpperCase() === c.symbol.toUpperCase());
      document.getElementById("drwWatchlistBtn").textContent = c.in_watchlist ? "★ 已自选" : "☆ 自选";
      if (state.activeTab === "watchlist") loadAndRenderWatchlist();
    });

    // 任意美股即时诊股 & 模拟开仓
    document.getElementById("customTickerForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const sym = document.getElementById("customSymbolInput").value.trim().toUpperCase();
      const statusEl = document.getElementById("customAnalyzeStatus");
      if (!sym) return;
      statusEl.textContent = `正在实时拉取 ${sym} ...`;
      try {
        const detail = await apiFetch("/api/analyze-custom", { method: "POST", body: JSON.stringify({ symbol: sym }) });
        statusEl.textContent = `✓ ${sym} 诊断完成`;
        document.getElementById("drawerBackdrop").classList.add("open");
        document.getElementById("companyDrawer").classList.add("open");
        switchDrawerSubTab("basic");
        renderDrawerPayload(detail);
      } catch (err) {
        statusEl.textContent = `✕ ${err.message}`;
      }
    });

    document.getElementById("v6QuickBuyForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await apiFetch("/api/v6/portfolio/position", {
          method: "POST",
          body: JSON.stringify({
            symbol: document.getElementById("v6BuySymInput").value.trim().toUpperCase(),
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

    // 全局点击代理（打开抽屉 / 平仓）
    document.addEventListener("click", async (e) => {
      const pfClose = e.target.closest("[data-pf-close]");
      if (pfClose) {
        e.stopPropagation();
        await apiFetch(`/api/v6/portfolio/position/${pfClose.dataset.pfClose}`, { method: "DELETE" });
        loadAndRenderPortfolio();
        return;
      }
      const symEl = e.target.closest("[data-symbol]");
      if (symEl && symEl.dataset.symbol) {
        openCompanyDrawer(symEl.dataset.symbol);
      }
    });

    document.getElementById("closeDrawerBtn").addEventListener("click", closeCompanyDrawer);
    document.getElementById("drawerBackdrop").addEventListener("click", closeCompanyDrawer);
    document.getElementById("closeInfoModalBtn").addEventListener("click", () => document.getElementById("infoModalBackdrop").classList.remove("open"));

    document.getElementById("loginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await apiFetch("/api/auth/login", { method: "POST", body: JSON.stringify({ password: document.getElementById("loginPasswordInput").value }) });
        document.getElementById("authOverlay").classList.remove("active");
        const [dash] = await Promise.all([apiFetch("/api/dashboard"), loadAndRenderMarkets()]);
        state.dashboard = dash;
        renderIndicesStrip();
      } catch (err) {
        document.getElementById("loginErrorMsg").textContent = err.message;
      }
    });

    window.addEventListener("resize", () => syncAllGliders(false));
  }

  document.addEventListener("DOMContentLoaded", initApp);
})();

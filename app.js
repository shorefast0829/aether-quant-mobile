/* ==========================================================================
   Aether Quant Mobile v7.3 — 纳斯达克100全量重构终端
   1) 官方企业 Logo（自动降级首字母）+ AI 预测目标价列 + 热度排行(成交量) + 100只满编
   2) 上一完整交易日全盘分时 + 触屏十字光标多周期 K 线
   3) 22 项基础指标（每项可点中文释义弹窗）+ 利润/资产负债/现金流三表 + 业务/地区营收拆解
   4) 全中文化实时新闻（7×24 快讯 + 自动翻译）
   5) 纯持仓视图（已移除宏观与回测）
   6) 「大师」Tab 下新增「历史金融危机相似度回测」叠加对比引擎
   ========================================================================== */

(() => {
  const IS_STATIC_HOST =
    window.location.hostname.endsWith("github.io") ||
    window.location.protocol === "file:";

  const AVATAR_PALETTE = [
    "#0f172a", "#00b578", "#2563eb", "#7c3aed", "#ea580c",
    "#0891b2", "#db2777", "#4f46e5", "#059669", "#d97706",
  ];
  const REV_COLORS = ["#00c47d", "#0ea5e9", "#6366f1", "#f59e0b", "#ec4899"];

  const TAB_TITLES = {
    markets: "纳指 100 行情",
    watchlist: "自选",
    masters: "大师与危机回测",
    news: "实时中文快讯",
    portfolio: "我的持仓",
  };

  /* 22 项基础指标中文释义与投资参考意义字典 */
  const METRIC_GLOSSARY = {
    open: ["今开（开盘价）", "当日集合竞价产生的第一笔成交价。跳空高开往往反映隔夜利好或买盘强劲，跳空低开需留意下方支撑。"],
    prev_close: ["昨收（前收盘价）", "上一个交易日的正式收盘价，是计算当日涨跌幅与判断缺口位置的核心基准线。"],
    high: ["最高价", "当日盘中触及的最高成交价。若收盘价远离最高价形成长上影线，说明上方抛压较重。"],
    low: ["最低价", "当日盘中下探的最低成交价。若探底回升形成长下影线，说明低位承接买盘活跃。"],
    high_52w: ["52周最高", "过去一年内的最高股价。股价突破 52 周新高常意味着趋势突破与机构主升浪启动（欧奈尔/米勒维尼核心指标）。"],
    low_52w: ["52周最低", "过去一年内的最低股价。可用于衡量当前价格距年内底部的涨幅空间及安全边际。"],
    amplitude_pct: ["振幅", "（当日最高价 - 最低价）÷ 昨收 × 100%。振幅越大说明当日多空分歧与日内波动越剧烈。"],
    turnover_pct: ["换手率", "当日成交量 ÷ 流通股本 × 100%。换手率温和放大代表资金关注度提升；高位天量换手需警惕主力派发。"],
    volume_ratio: ["量比", "当日成交量 ÷ 近5日平均成交量。量比 > 1.5 表示明显放量，配合突破均线更具可靠性。"],
    order_ratio_pct: ["委比", "（买盘挂单量 - 卖盘挂单量）÷（买盘 + 卖盘）× 100%。正值代表买盘挂单占优，负值代表卖盘挂单较重。"],
    volume: ["成交量", "当日累计成交的股票总股数。量价齐升是健康多头趋势的重要确认信号。"],
    amount: ["成交额", "当日股票成交的总金额（美元）。成交额越大代表机构流动性越充足，也是热度排行的核心参考。"],
    market_cap: ["总市值", "当前股价 × 总股本。反映公司在资本市场的整体体量，万亿级巨头抗风险能力强但弹性相对稳健。"],
    float_market_cap: ["流通市值", "当前股价 × 可公开交易的流通股本。直接决定大资金进出的容量上限。"],
    shares_outstanding: ["总股本", "公司已发行的全部普通股总数。持续回购注销会减少总股本，从而增厚每股收益（EPS）。"],
    float_shares: ["流通股", "市场上可自由买卖的股票数量（剔除高管与长期限售股）。"],
    pe_ttm: ["市盈率 (PE / TTM)", "当前股价 ÷ 过去12个月每股收益。衡量回本年限，成长科技股通常高于传统行业，需结合盈利增速与同业分位综合判断。"],
    pb: ["市净率 (PB)", "当前股价 ÷ 每股净资产。轻资产科技软件公司 PB 往往较高，重资产或半导体制造企业更具参考意义。"],
    ps_ttm: ["市销率 (PS)", "总市值 ÷ 过去12个月营业收入。适合评估高成长或暂未完全释放利润的科技与云计算公司。"],
    eps_ttm: ["每股收益 (EPS)", "过去12个月归属普通股股东的每股净利润。EPS 持续超预期增长是美股长牛的核心驱动力。"],
    dividend_rate: ["股息（每股年分红）", "公司预计未来一年向每股股东派发的现金红利金额（美元）。"],
    dividend_yield_pct: ["股息率", "每股年股息 ÷ 当前股价 × 100%。高股息率提供稳健现金流保护，成熟科技龙头常通过「回购+分红」双回报股东。"],
  };

  const state = {
    apiBase: "",
    isDemoMode: IS_STATIC_HOST,
    dashboard: null,
    boardUS: null,
    mastersHub: null,
    crisisData: null,
    selectedCrisisId: null,
    mastersMainSub: "strategies",
    selectedMasterId: "buffett_munger",
    masterStance: "LONG",
    newsItems: [],
    demoDetails: null,
    demoKlines: null,
    liveQuoteMap: {},
    activeTab: "markets",
    boardDir: "ALL",
    activeCompanyDetail: null,
    activeCompanyProfile: null,
    drawerSubTab: "basic",
    activeStmtTab: "income",
    klineTf: "5m",
    klineReqSeq: 0,
    klineLiveTimer: null,
    theme: localStorage.getItem("aether_m_theme") || "light",
    colorMode: localStorage.getItem("aether_color_mode") || "cn",
    wideMode: localStorage.getItem("aether_m_wide") === "1",
  };

  /* ------------------------------------------------------------------------
     物理像素级液态滑块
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
    if (!active) { ind.style.opacity = "0"; return; }
    driveGlider(ind, active, animate);
  }

  function syncAllGliders(animate = false) {
    syncDockGlider(animate);
    document.querySelectorAll(".filter-pills").forEach((el) => syncFilterGlider(el, animate));
  }

  function openModal(title, html) {
    document.getElementById("infoModalTitle").textContent = title;
    document.getElementById("infoModalBody").innerHTML = html;
    document.getElementById("infoModalBackdrop").classList.add("open");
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
      else if (state.activeTab === "masters" && state.mastersMainSub === "crisis") renderCrisisView();
    });
  }

  /* ------------------------------------------------------------------------
     手机网络直连腾讯实时行情 JSONP（电脑休眠时也能更新实时股价与成交量）
     ------------------------------------------------------------------------ */
  function toTencentCode(sym) {
    const s = String(sym || "").toUpperCase();
    if (s === "^NDX") return "usNDX";
    if (s === "^IXIC") return "usIXIC";
    if (s === "^GSPC") return "usINX";
    if (s === "^DJI") return "usDJI";
    if (s.startsWith("^") || s.includes("=")) return null;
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
    for (let i = 0; i < pairs.length; i += 35) {
      const chunk = pairs.slice(i, i + 35);
      const qStr = chunk.map((x) => x[1]).join(",");
      await loadScriptJsonp(`https://qt.gtimg.cn/q=${encodeURIComponent(qStr)}&_=${Date.now()}`);
      for (const [sym, tc] of chunk) {
        const raw = window[`v_${tc}`];
        if (typeof raw === "string" && raw.includes("~")) {
          const f = raw.split("~");
          const price = parseFloat(f[3]);
          const prevClose = parseFloat(f[4]);
          const openP = parseFloat(f[5]);
          const vol = parseFloat(f[6]);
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
              volume: Number.isFinite(vol) ? vol : 0,
              change_pct: Number.isFinite(chgPct) ? chgPct : prevClose > 0 ? ((price / prevClose - 1) * 100) : 0,
            };
            updated++;
          }
        }
      }
    }
    if (updated > 0 && state.isDemoMode) {
      document.getElementById("dataModeText").textContent = "手机直连实时价";
    }
    return updated;
  }

  function mergeLive(sym, fallbackPrice, fallbackChg, fallbackVol = 0) {
    const live = state.liveQuoteMap[String(sym || "").toUpperCase()];
    if (live) return { price: live.price, chg: live.change_pct, volume: live.volume || fallbackVol, live };
    return { price: fallbackPrice, chg: fallbackChg ?? 0, volume: fallbackVol || 0, live: null };
  }

  /* ------------------------------------------------------------------------
     格式化工具 & 官方企业 Logo + AI 预测目标价单行渲染
     ------------------------------------------------------------------------ */
  const fmtNum = (v, d = 2) => (v == null || Number.isNaN(Number(v)) ? "--" : Number(v).toFixed(d));
  const fmtPct = (v, d = 2, plus = true) => {
    if (v == null || Number.isNaN(Number(v))) return "--";
    const n = Number(v);
    return `${plus && n > 0 ? "+" : ""}${n.toFixed(d)}%`;
  };
  const fmtBigNum = (v, unit = "") => {
    if (v == null || !Number.isFinite(Number(v))) return "--";
    const n = Number(v);
    const sign = n < 0 ? "-" : "";
    const abs = Math.abs(n);
    if (abs >= 1e12) return `${sign}${(abs / 1e12).toFixed(2)}万亿${unit}`;
    if (abs >= 1e8) return `${sign}${(abs / 1e8).toFixed(2)}亿${unit}`;
    if (abs >= 1e4) return `${sign}${(abs / 1e4).toFixed(1)}万${unit}`;
    return `${sign}${abs.toFixed(0)}${unit}`;
  };
  const pnlCls = (v) => (v == null || Number(v) === 0 ? "" : Number(v) > 0 ? "text-bull" : "text-bear");

  function avatarColor(sym) {
    let h = 0;
    for (let i = 0; i < sym.length; i++) h = (h * 31 + sym.charCodeAt(i)) % AVATAR_PALETTE.length;
    return AVATAR_PALETTE[Math.abs(h)];
  }

  function renderTickerLogo(sym) {
    const clean = String(sym || "").toUpperCase().replace(/[^A-Z0-9.-]/g, "");
    const logoUrl = `https://assets.parqet.com/logos/symbol/${encodeURIComponent(clean)}?format=png`;
    return `
      <div class="ticker-logo-wrap" style="background:${avatarColor(clean)};">
        <span>${clean.slice(0, 2)}</span>
        <img class="ticker-logo-img" src="${logoUrl}" alt="${clean}" loading="lazy" onerror="this.style.display='none'" />
      </div>
    `;
  }

  function renderCompactStockRow(item) {
    const sym = String(item.symbol || "").toUpperCase();
    const m = mergeLive(sym, item.latest_price ?? item.last_close ?? item.price, item.day_change_pct ?? item.change_pct ?? 0, item.volume ?? 0);
    const chg = m.chg ?? 0;
    const pillCls = chg > 0 ? "chg-pill-bull" : chg < 0 ? "chg-pill-bear" : "chg-pill-flat";

    // 中间列：AI 预测目标价 + 预期涨跌幅空间
    const aiTarget = item.swing_target_price ?? item.next_day_predicted_price ?? item.trade_plan?.target_1_price;
    const aiUpside = aiTarget && m.price > 0 ? ((aiTarget - m.price) / m.price) * 100 : null;
    const volStr = m.volume > 0 ? ` · 量 ${fmtBigNum(m.volume)}` : "";

    return `
      <div class="stock-row" data-symbol="${sym}">
        <div class="row-left">
          ${renderTickerLogo(sym)}
          <div class="row-name-wrap">
            <div class="row-name">${item.name_zh || sym}</div>
            <div class="row-sym">${sym}${volStr}</div>
          </div>
        </div>
        <div class="row-ai-col">
          <div class="row-ai-price">${aiTarget ? `$${fmtNum(aiTarget, 2)}` : "--"}</div>
          <div class="row-ai-pct ${pnlCls(aiUpside)}">${aiUpside != null ? `目标 ${fmtPct(aiUpside, 1)}` : "AI评估"}</div>
        </div>
        <div class="row-right">
          <div class="chg-pill-solid ${pillCls}">${fmtPct(chg)}</div>
          <div class="row-sub-price">${fmtNum(m.price, 2)}</div>
        </div>
      </div>
    `;
  }

  /* ------------------------------------------------------------------------
     API 请求层（本机实时引擎 / 离线快照 + 手机直连）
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
    return ["NVDA", "AAPL", "MSFT", "AMZN", "META", "TSLA", "AMD", "PLTR"];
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
    if (url === "/api/v7/crisis-similarity") return loadJson("./demo_data/crisis_similarity.json");
    if (url.startsWith("/api/v7/news")) {
      const all = await loadJson("./demo_data/news.json").catch(() => ({ items: [] }));
      const q = new URLSearchParams(url.split("?")[1] || "");
      const sym = (q.get("symbol") || "").toUpperCase();
      if (!sym) return all;
      const filtered = (all.items || []).filter(
        (x) => (x.symbol || "").toUpperCase() === sym || (x.title || "").toUpperCase().includes(sym)
      );
      return { symbol: sym, fetched_at_bj: all.fetched_at_bj || "", items: filtered.length ? filtered : (all.items || []).slice(0, 8) };
    }
    if (url.startsWith("/api/v7/stock-profile/")) {
      const sym = decodeURIComponent(url.replace("/api/v7/stock-profile/", "")).toUpperCase();
      if (!state.demoDetails) state.demoDetails = await loadJson("./demo_data/company_details.json").catch(() => ({}));
      const base = state.demoDetails[sym] || {};
      const lq = state.liveQuoteMap[sym] || {};
      const km = base.key_metrics || {};
      return {
        symbol: sym,
        basic_metrics: {
          open: lq.open ?? base.last_close,
          prev_close: lq.prev_close ?? base.last_close,
          high: lq.high ?? base.last_close,
          low: lq.low ?? base.last_close,
          volume: lq.volume ?? null,
          pe_ttm: km.trailing_pe ?? null,
          pb: km.price_to_book ?? null,
          market_cap: base.market_cap_usd ?? null,
        },
        ai_valuation_thesis: (() => {
          const cur = Number(lq?.price ?? base.last_close ?? 0);
          const sc = base.scores || {};
          const comp = Number(sc.composite ?? 55);
          const target = Number(base.swing_target_price ?? base.trade_plan?.target_1_price ?? (cur > 0 ? cur * (1 + (comp - 50) * 0.004) : 0));
          const stop = Number(base.stop_loss_price ?? base.trade_plan?.stop_loss_price ?? (cur > 0 ? cur * 0.92 : 0));
          const nextP = Number(base.next_day_predicted_price ?? (cur > 0 ? cur * (1 + (comp - 50) * 0.0005) : 0));
          const upPct = cur > 0 ? ((target - cur) / cur) * 100 : 0;
          const dnPct = cur > 0 ? ((cur - stop) / cur) * 100 : 8;
          const upProb = Math.max(25, Math.min(82, Math.round(50 + (comp - 50) * 0.65)));
          return {
            current_price: cur,
            next_day_price: nextP,
            target_price: target,
            stop_loss_price: stop,
            upside_pct: upPct,
            downside_pct: dnPct,
            reward_risk_ratio: dnPct > 0 ? upPct / dnPct : 1.5,
            up_probability_pct: upProb,
            down_probability_pct: 100 - upProb,
            composite_score: comp,
            factor_breakdown: [
              { name: "趋势动量", score: Number(sc.momentum ?? comp), desc: "基于均线排列与区间动量测算" },
              { name: "均值回归", score: Number(sc.mean_reversion ?? 55), desc: "基于 RSI 与偏离度评估短线弹性" },
              { name: "风险收益比", score: Number(sc.risk_adjusted ?? 55), desc: "基于历史波动率与夏普效率评估" },
              { name: "基本面质量", score: Number(sc.fundamental ?? 55), desc: "基于营收增速、盈利能力与估值锚点" },
              { name: "资金与筹码", score: Number(sc.capital_flow ?? 55), desc: "基于成交活跃度与资金流入结构" },
            ],
            formula_steps: [
              `第 1 步（综合量化得分）：五因子加权得到综合分 ${comp.toFixed(1)}/100，映射多空胜率 ${upProb}% / ${100 - upProb}%。`,
              `第 2 步（波动率锚定目标价）：结合基准价 $${cur.toFixed(2)} 与历史波动区间，推演中期目标位 $${target.toFixed(2)}（空间 ${upPct >= 0 ? "+" : ""}${upPct.toFixed(1)}%）。`,
              `第 3 步（风控与盈亏比校验）：以结构支撑位设定参考止损 $${stop.toFixed(2)}（回撤风险 -${dnPct.toFixed(1)}%），盈亏比 ${(dnPct > 0 ? upPct / dnPct : 1.5).toFixed(2)}x。`,
            ],
            valuation_anchor_zh: `当前处于离线直连快照模式，估值锚点基于最新财报快照与纳指 100 行业中位数对比生成；电脑开机连线后可自动同步实时 PE/PB/PS 分位。`,
            technical_evidence_zh: `参考基准价 $${cur.toFixed(2)}，次日模型预期 $${nextP.toFixed(2)}；建议结合下方日K/周K 均线与支撑位观察量价配合。`,
            master_summary_zh: `可切换至「大师诊股」查看八大华尔街大师对该标的的独立多空评分与理由。`,
            invalidation_risk_zh: `若有效跌破参考止损位 $${stop.toFixed(2)}，或宏观利率与财报指引不及预期，当前估值推演逻辑即视为失效，需严格执行风控。`,
          };
        })(),
        statements: { income: [], balance: [], cashflow: [] },
        revenue_breakdown: {
          segments: [{ name: "核心主营业务", pct: 72 }, { name: "云与订阅服务", pct: 20 }, { name: "其他收入", pct: 8 }],
          regions: [{ name: "北美地区", pct: 55 }, { name: "欧洲地区", pct: 25 }, { name: "亚太及其他", pct: 20 }],
        },
      };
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
      const items = syms.map((s) => map.get(s.toUpperCase()) || { symbol: s, name_zh: s, latest_price: state.liveQuoteMap[s.toUpperCase()]?.price ?? null, day_change_pct: state.liveQuoteMap[s.toUpperCase()]?.change_pct ?? 0 });
      return { symbols: syms, items };
    }
    if (url.startsWith("/api/v6/portfolio")) {
      const pf = getDemoPortfolio();
      if (options.method === "POST" && url === "/api/v6/portfolio/position") {
        const body = JSON.parse(options.body || "{}");
        const sym = (body.symbol || "").toUpperCase();
        const price = state.liveQuoteMap[sym]?.price || 100;
        pf.positions.unshift({ id: `demo-${Date.now()}`, symbol: sym, name_zh: sym, direction: body.direction || "LONG", shares: Number(body.shares || 10), entry_price: price, latest_price: price, max_profit_pct: Number(body.max_profit_pct || 20), max_loss_pct: -10 });
        localStorage.setItem("aether_demo_pf", JSON.stringify(pf));
      } else if (options.method === "DELETE") {
        const pid = url.split("/").pop().split("?")[0];
        pf.positions = pf.positions.filter((p) => p.id !== pid);
        localStorage.setItem("aether_demo_pf", JSON.stringify(pf));
      }
      let cost = 0;
      const positions = pf.positions.map((p) => {
        const lq = state.liveQuoteMap[p.symbol]?.price || p.latest_price || p.entry_price;
        const mv = lq * p.shares;
        cost += mv;
        const sign = p.direction === "SHORT" ? -1 : 1;
        const pnl = (lq - p.entry_price) * p.shares * sign;
        const pct = p.entry_price > 0 ? ((lq - p.entry_price) / p.entry_price) * 100 * sign : 0;
        return { ...p, latest_price: lq, market_value: mv, pnl_amount: pnl, pnl_pct: pct };
      });
      const totalPnl = positions.reduce((a, b) => a + b.pnl_amount, 0);
      return { account: { initial_capital: pf.initial_capital, available_cash: Math.max(0, pf.initial_capital - cost), positions_cost: cost, total_equity: pf.initial_capital + totalPnl, unrealized_pnl: totalPnl, total_return_pct: (totalPnl / (pf.initial_capital || 1)) * 100 }, positions, triggered_alerts: [] };
    }
    if (url.startsWith("/api/company/")) {
      const sym = decodeURIComponent(url.replace("/api/company/", "")).toUpperCase();
      if (!state.demoDetails) state.demoDetails = await loadJson("./demo_data/company_details.json").catch(() => ({}));
      await fetchTencentLiveQuotes([sym]);
      const base = state.demoDetails[sym] || { symbol: sym, name_zh: sym, sector: "美股实时标的", action_code: "NEUTRAL", scores: {} };
      const lq = state.liveQuoteMap[sym];
      return { company: { ...base, latest_price: lq?.price ?? base.last_close ?? null, day_change_pct: lq?.change_pct ?? 0, in_watchlist: getDemoWatchlist().includes(sym) } };
    }
    if (url.startsWith("/api/v6/kline/")) {
      if (!state.demoKlines) state.demoKlines = await loadJson("./demo_data/kline_cache.json").catch(() => ({}));
      const [pathPart, qPart = ""] = url.split("?");
      const sym = decodeURIComponent(pathPart.replace("/api/v6/kline/", "")).toUpperCase();
      const tf = new URLSearchParams(qPart).get("tf") || "1d";
      const daily = state.demoKlines[sym] || [];
      return { symbol: sym, candles: resampleDemoCandles(daily, tf), markers: [], latest_price: state.liveQuoteMap[sym]?.price ?? null, note_zh: daily.length ? `手机直连模式：展示 ${tf} 走势` : "暂无离线K线，电脑开机后自动同步" };
    }
    if (url === "/api/analyze-custom") {
      const body = JSON.parse(options.body || "{}");
      const sym = (body.symbol || "").trim().toUpperCase();
      await fetchTencentLiveQuotes([sym]);
      if (!state.liveQuoteMap[sym]) throw new Error(`未查询到代码 ${sym} 的实时报价`);
      return handleDemoApi(`/api/company/${encodeURIComponent(sym)}`);
    }
    return {};
  }

  /* ------------------------------------------------------------------------
     1. 行情页：顶部 4 列纳指指数条 + 官方Logo + AI预测目标价 + 热度排行 (100只)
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
      if (!state.boardUS) listEl.innerHTML = `<div style="padding:18px; text-align:center;" class="text-muted">正在加载纳斯达克 100（100只）行情...</div>`;
      state.boardUS = await apiFetch("/api/v6/market-board/US");
      const allSyms = (state.boardUS.post_market_stocks || []).map((x) => x.symbol);
      const allBtn = document.querySelector('#boardDirTabs [data-board-dir="ALL"]');
      if (allBtn) allBtn.textContent = `全部(${allSyms.length})`;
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

    if (state.boardDir === "LONG") {
      items = items.filter((x) => (x.action_code || x.action) === "LONG");
    } else if (state.boardDir === "SHORT") {
      items = items.filter((x) => ["SHORT", "AVOID_SHORT_WARNING"].includes(x.action_code || x.action));
    } else if (state.boardDir === "CHG") {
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
     2. 自选页
     ------------------------------------------------------------------------ */
  async function loadAndRenderWatchlist() {
    const el = document.getElementById("watchlistRows");
    if (!el) return;
    try {
      const data = await apiFetch("/api/v6/watchlist");
      const items = data.items || [];
      if (state.isDemoMode) await fetchTencentLiveQuotes(items.map((x) => x.symbol));
      el.innerHTML =
        items.map((it) => renderCompactStockRow(it)).join("") ||
        `<div style="padding:20px; text-align:center;" class="text-muted">暂无自选股，在上方输入美股代码添加</div>`;
    } catch (err) {
      el.innerHTML = `<div style="padding:16px;" class="text-bear">${err.message}</div>`;
    }
  }

  /* ------------------------------------------------------------------------
     3. 大师与历史危机相似度回测专页
     ------------------------------------------------------------------------ */
  function switchMastersMainSub(sub) {
    state.mastersMainSub = sub;
    const tabs = document.getElementById("mastersMainSubTabs");
    tabs.querySelectorAll(".filter-chip").forEach((b) => b.classList.toggle("active", b.dataset.mSub === sub));
    requestAnimationFrame(() => syncFilterGlider(tabs, true));
    document.getElementById("m-pane-strategies").style.display = sub === "strategies" ? "block" : "none";
    document.getElementById("m-pane-crisis").style.display = sub === "crisis" ? "block" : "none";
    if (sub === "strategies") loadAndRenderMasters();
    else loadAndRenderCrisis();
  }

  async function loadAndRenderMasters() {
    const grid = document.getElementById("mastersCardGrid");
    if (!grid) return;
    if (!state.mastersHub) {
      grid.innerHTML = `<div class="lg-surface text-muted" style="grid-column:span 2; text-align:center;">正在加载八大华尔街大师策略...</div>`;
      state.mastersHub = await apiFetch("/api/v7/masters-strategies");
    }
    const masters = state.mastersHub?.masters || [];
    if (!masters.length) return;
    if (!masters.some((m) => m.master_id === state.selectedMasterId)) state.selectedMasterId = masters[0].master_id;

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

    const picks = state.masterStance === "LONG" ? cur.long_picks : state.masterStance === "SHORT" ? cur.short_picks : cur.hold_picks;
    document.getElementById("masterPicksList").innerHTML =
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
                <div><b style="font-size:14px;">${p.name_zh}</b> <span class="text-muted" style="font-size:11.5px;">${p.symbol}</span></div>
                <div style="display:flex; align-items:center; gap:6px;">
                  <span class="${pnlCls(m.chg)}" style="font-size:12.5px; font-weight:700;">${fmtNum(m.price, 2)} (${fmtPct(m.chg)})</span>
                  ${stanceBadge}
                </div>
              </div>
              <div class="master-pick-reason"><b>为什么：</b>${p.rationale_zh || ""}</div>
            </div>
          `;
        })
        .join("") || `<div style="padding:18px; text-align:center;" class="text-muted">该大师当前在此方向暂无触发标的</div>`;
  }

  async function loadAndRenderCrisis() {
    if (!state.crisisData) {
      state.crisisData = await apiFetch("/api/v7/crisis-similarity");
    }
    const crises = state.crisisData?.crises || [];
    if (!crises.length) return;
    if (!state.selectedCrisisId || !crises.some((c) => c.id === state.selectedCrisisId)) {
      state.selectedCrisisId = crises[0].id;
    }
    renderCrisisView();
  }

  function renderCrisisView() {
    const data = state.crisisData;
    if (!data || !data.crises?.length) return;
    const active = data.crises.find((c) => c.id === state.selectedCrisisId) || data.crises[0];

    document.getElementById("crisisRiskBadge").innerHTML = `风险评级：<b class="text-warn">${data.risk_level_zh}</b>（CAPE ${data.current_macro?.cape}x · VIX ${data.current_macro?.vix}）`;

    const canvas = document.getElementById("crisisOverlayCanvas");
    if (canvas && window.AetherCharts?.renderCrisisOverlayChart) {
      window.AetherCharts.renderCrisisOverlayChart(canvas, document.getElementById("crisisOverlayTooltip"), data.current_curve, active);
    }

    document.getElementById("crisisForwardMetrics").innerHTML = `
      <div class="crisis-m-box"><div class="k">后续1个月</div><div class="v ${pnlCls(active.forward_1m_pct)}">${fmtPct(active.forward_1m_pct, 1)}</div></div>
      <div class="crisis-m-box"><div class="k">后续3个月</div><div class="v ${pnlCls(active.forward_3m_pct)}">${fmtPct(active.forward_3m_pct, 1)}</div></div>
      <div class="crisis-m-box"><div class="k">后续6个月</div><div class="v ${pnlCls(active.forward_6m_pct)}">${fmtPct(active.forward_6m_pct, 1)}</div></div>
      <div class="crisis-m-box"><div class="k">最大回撤</div><div class="v text-bear">${fmtPct(active.forward_max_dd_pct, 1, false)}</div></div>
    `;
    document.getElementById("crisisDiffSummary").innerHTML = `<div><b>历史复盘：</b>${active.summary_zh}</div><div style="margin-top:4px;"><b>${active.diff_zh}</b></div>`;

    document.getElementById("crisisRankList").innerHTML = data.crises
      .map(
        (c, i) => `
        <div class="crisis-rank-item ${c.id === active.id ? "active" : ""}" data-select-crisis="${c.id}">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <b style="font-size:13.5px;">#${i + 1} ${c.name_zh}</b>
            <span class="pill-badge ${c.similarity_pct >= 65 ? "pill-amber" : "pill-mint"}">综合相似度 ${c.similarity_pct}%</span>
          </div>
          <div style="font-size:11px; color:var(--text-muted); margin-top:4px;">
            形态相关 ${c.dims?.shape_pct}% · 估值分位 ${c.dims?.cape_pct}% · VIX ${c.dims?.vix_pct}% · 利差 ${c.dims?.spread_pct}%
          </div>
        </div>
      `
      )
      .join("");
  }

  /* ------------------------------------------------------------------------
     4. 全中文化实时新闻页
     ------------------------------------------------------------------------ */
  async function loadAndRenderNews(force = false) {
    const el = document.getElementById("newsFeedList");
    if (!el) return;
    if (!state.newsItems.length || force) {
      el.innerHTML = `<div style="padding:18px; text-align:center;" class="text-muted">正在拉取最新中文美股快讯...</div>`;
      const res = await apiFetch(`/api/v7/news?limit=24${force ? "&force=1" : ""}`);
      state.newsItems = res.items || [];
      if (res.fetched_at_bj) {
        document.getElementById("newsUpdateMeta").textContent = `7×24 小时实时同步 · 最近更新 ${res.fetched_at_bj}`;
      }
    }
    el.innerHTML =
      state.newsItems
        .map(
          (n) => `
        <a class="news-item" href="${n.link || "#"}" target="_blank" rel="noopener noreferrer">
          <div class="news-title">${n.title}</div>
          <div class="news-meta">
            <span class="pill-badge pill-mint">${n.symbol || "美股快讯"}</span>
            <span>${n.publisher || "财经快讯"}</span>
            <span>${n.published_bj || ""}</span>
          </div>
        </a>
      `
        )
        .join("") || `<div style="padding:18px; text-align:center;" class="text-muted">暂无最新快讯</div>`;
  }

  /* ------------------------------------------------------------------------
     5. 纯持仓视图（已删除宏观周期与策略回测，仅聚焦真实持仓、盈亏与仓位占比）
     ------------------------------------------------------------------------ */
  async function loadAndRenderPortfolio() {
    try {
      const pf = await apiFetch("/api/v6/portfolio");
      const acc = pf.account || pf;
      const totalEq = acc.total_equity ?? 100000;
      const initCap = acc.initial_capital ?? 100000;
      const posCost = acc.positions_cost ?? 0;
      const availCash = acc.available_cash ?? Math.max(0, totalEq - posCost);
      const pnl = acc.unrealized_pnl ?? 0;
      const posRatio = totalEq > 0 ? Math.min(100, (posCost / totalEq) * 100) : 0;

      document.getElementById("pfTotalEquity").textContent = `$${fmtNum(totalEq, 2)}`;
      document.getElementById("pfTotalPnlSub").innerHTML = `初始本金 $${fmtNum(initCap, 0)} · 浮盈 <b class="${pnlCls(pnl)}">${pnl >= 0 ? "+" : ""}$${fmtNum(pnl, 2)} (${fmtPct(acc.total_return_pct ?? 0)})</b>`;

      document.getElementById("pfSummaryMetrics").innerHTML = `
        <div><div class="sum-cell-label">持仓总市值 / 仓位占比</div><div class="sum-cell-val">$${fmtNum(posCost, 0)} (${fmtNum(posRatio, 1)}%)</div></div>
        <div><div class="sum-cell-label">可用现金余额</div><div class="sum-cell-val">$${fmtNum(availCash, 0)}</div></div>
      `;

      const listEl = document.getElementById("pfPositionsList");
      const pos = pf.positions || [];
      listEl.innerHTML =
        pos
          .map((p) => {
            const mv = (p.latest_price || p.entry_price || 0) * (p.shares || 0);
            const wt = totalEq > 0 ? Math.min(100, (mv / totalEq) * 100) : 0;
            return `
              <div class="stock-row" data-symbol="${p.symbol}" style="grid-template-columns: minmax(0, 1fr) 84px 82px;">
                <div class="row-left">
                  ${renderTickerLogo(p.symbol)}
                  <div class="row-name-wrap">
                    <div class="row-name">${p.name_zh || p.symbol} <span class="text-muted" style="font-size:11px;">${p.direction === "SHORT" ? "空" : "多"}${p.shares}股</span></div>
                    <div class="row-sym">仓位 ${fmtNum(wt, 1)}% · 成本 ${fmtNum(p.entry_price, 2)}</div>
                    <div class="pos-bar-track"><div class="pos-bar-fill" style="width:${wt}%;"></div></div>
                  </div>
                </div>
                <div class="row-ai-col">
                  <div class="row-ai-price">$${fmtNum(mv, 0)}</div>
                  <div class="row-ai-pct ${pnlCls(p.pnl_amount)}">${(p.pnl_amount || 0) >= 0 ? "+" : ""}${fmtNum(p.pnl_amount || 0, 1)}</div>
                </div>
                <div class="row-right">
                  <div class="chg-pill-solid ${(p.pnl_pct || 0) >= 0 ? "chg-pill-bull" : "chg-pill-bear"}">${fmtPct(p.pnl_pct || 0)}</div>
                  <button class="lg-btn lg-btn-sm" style="padding:2px 8px; font-size:10.5px;" data-pf-close="${p.id}">平仓</button>
                </div>
              </div>
            `;
          })
          .join("") || `<div style="padding:22px; text-align:center;" class="text-muted">当前空仓，可在下方快捷记入模拟持仓</div>`;
    } catch (_) {}
  }

  /* ------------------------------------------------------------------------
     个股详情全屏抽屉（完整全盘分时 + 22项可点释义基础表 + 三表财务+营收拆解）
     ------------------------------------------------------------------------ */
  function stopKlineLiveTimer() {
    if (state.klineLiveTimer) { clearInterval(state.klineLiveTimer); state.klineLiveTimer = null; }
  }

  async function openCompanyDrawer(symbol) {
    document.getElementById("drawerBackdrop").classList.add("open");
    document.getElementById("companyDrawer").classList.add("open");
    document.getElementById("drwTitle").textContent = `${symbol} 加载中...`;
    document.getElementById("drwSub").textContent = "--";
    state.activeCompanyProfile = null;
    switchDrawerSubTab("basic");

    try {
      const [detail, profile] = await Promise.all([
        apiFetch(`/api/company/${encodeURIComponent(symbol)}`),
        apiFetch(`/api/v7/stock-profile/${encodeURIComponent(symbol)}`).catch(() => null),
      ]);
      state.activeCompanyProfile = profile;
      renderDrawerPayload(detail, profile);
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
    document.querySelectorAll(".drw-pane").forEach((p) => { p.style.display = p.id === `drw-pane-${tabName}` ? "block" : "none"; });
    if (tabName === "news" && state.activeCompanyDetail?.company?.symbol) {
      loadDrawerNews(state.activeCompanyDetail.company.symbol, state.activeCompanyDetail.company.name_zh);
    } else if (tabName === "valuation") {
      renderValuationThesisTab();
    } else if (tabName === "finance") {
      requestAnimationFrame(() => syncFilterGlider(document.getElementById("finStmtTabs"), false));
      renderFinancialTab();
    }
  }

  async function loadDrawerNews(symbol, nameZh = "") {
    const el = document.getElementById("drwNewsList");
    el.innerHTML = `<div style="padding:14px; text-align:center;" class="text-muted">正在拉取 ${symbol} 最新中文新闻...</div>`;
    try {
      const q = `symbol=${encodeURIComponent(symbol)}&name_zh=${encodeURIComponent(nameZh || "")}&limit=10`;
      const res = await apiFetch(`/api/v7/news?${q}`);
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

  function renderDrawerPayload(detail, profile) {
    state.activeCompanyDetail = detail;
    const c = detail.company || {};
    const sym = String(c.symbol || "").toUpperCase();
    const m = mergeLive(sym, c.latest_price ?? c.last_close ?? c.price, c.day_change_pct ?? c.technicals?.ret_1d_pct ?? 0);
    const bm = profile?.basic_metrics || {};
    const km = c.key_metrics || {};

    document.getElementById("drwTitle").textContent = `${sym} ${c.name_zh || ""}`;
    const subEl = document.getElementById("drwSub");
    subEl.textContent = `${fmtNum(m.price, 2)}  ${fmtPct(m.chg)}`;
    subEl.className = pnlCls(m.chg);
    document.getElementById("drwWatchlistBtn").textContent = c.in_watchlist ? "★ 已自选" : "☆ 自选";

    const action = c.action_code || c.action || "NEUTRAL";
    const actionTxt = action === "LONG" ? "▲ 看涨做多" : action === "SHORT" ? "▼ 看跌做空" : "● 持有观望";
    document.getElementById("drwActionStrip").innerHTML = `<span style="flex:1; padding-right:8px;">${c.plain_verdict_zh || c.short_tag_zh || "结合均线与风控位执行"} <span style="font-size:11px; opacity:0.85; text-decoration:underline;">查看 AI 估值拆解 ›</span></span><span class="pill-badge ${action === "LONG" ? "pill-bull" : action === "SHORT" ? "pill-bear" : "pill-muted"}">${actionTxt}</span>`;

    // 22 项完整基础指标（分组 + 点击 ? 弹出释义）
    const groups = [
      {
        title: "价格与盘口",
        rows: [
          ["open", "今开", fmtNum(m.live?.open ?? bm.open, 2)],
          ["prev_close", "昨收", fmtNum(m.live?.prev_close ?? bm.prev_close, 2)],
          ["high", "最高", fmtNum(m.live?.high ?? bm.high, 2)],
          ["low", "最低", fmtNum(m.live?.low ?? bm.low, 2)],
          ["high_52w", "52周最高", fmtNum(bm.high_52w, 2)],
          ["low_52w", "52周最低", fmtNum(bm.low_52w, 2)],
          ["amplitude_pct", "振幅", bm.amplitude_pct != null ? `${fmtNum(bm.amplitude_pct, 2)}%` : "--"],
          ["turnover_pct", "换手率", bm.turnover_pct != null ? `${fmtNum(bm.turnover_pct, 2)}%` : "--"],
          ["volume_ratio", "量比", fmtNum(bm.volume_ratio, 2)],
          ["order_ratio_pct", "委比", bm.order_ratio_pct != null ? `${fmtNum(bm.order_ratio_pct, 1)}%` : "--"],
        ],
      },
      {
        title: "规模与成交",
        rows: [
          ["volume", "成交量", fmtBigNum(bm.volume ?? m.volume, "股")],
          ["amount", "成交额", fmtBigNum(bm.amount, "")],
          ["market_cap", "总市值", fmtBigNum(bm.market_cap ?? c.market_cap_usd, "")],
          ["float_market_cap", "流通市值", fmtBigNum(bm.float_market_cap, "")],
          ["shares_outstanding", "总股本", fmtBigNum(bm.shares_outstanding, "股")],
          ["float_shares", "流通股", fmtBigNum(bm.float_shares, "股")],
        ],
      },
      {
        title: "估值与分红",
        rows: [
          ["pe_ttm", "市盈率TTM", fmtNum(bm.pe_ttm ?? km.trailing_pe, 2)],
          ["pb", "市净率PB", fmtNum(bm.pb ?? km.price_to_book, 2)],
          ["ps_ttm", "市销率PS", fmtNum(bm.ps_ttm, 2)],
          ["eps_ttm", "每股收益EPS", fmtNum(bm.eps_ttm, 2)],
          ["dividend_rate", "股息", bm.dividend_rate != null ? `$${fmtNum(bm.dividend_rate, 2)}` : "0.00"],
          ["dividend_yield_pct", "股息率", bm.dividend_yield_pct != null ? `${fmtNum(bm.dividend_yield_pct, 2)}%` : "0.00%"],
        ],
      },
    ];

    document.getElementById("drwBasicKvContainer").innerHTML = groups
      .map(
        (g) => `
        <div class="kv-group-title">${g.title}</div>
        <div class="kv-grid-2">
          ${g.rows
            .map(
              ([key, label, val]) => `
            <div class="kv-row kv-row-clickable" data-metric-help="${key}">
              <span class="kv-k">${label}<span class="kv-q-icon">?</span></span>
              <span class="kv-v">${val}</span>
            </div>
          `
            )
            .join("")}
        </div>
      `
      )
      .join("");

    // Tab 2: 八大大师诊股
    const votes = c.master_consensus?.votes || detail.masters || [];
    document.getElementById("drwMastersList").innerHTML =
      votes
        .map((v) => {
          const vc = String(v.vote || "").toUpperCase();
          const badge = vc === "LONG" ? `<span class="pill-badge pill-bull">做多 ${v.conviction}分</span>` : vc === "SHORT" ? `<span class="pill-badge pill-bear">做空 ${v.conviction}分</span>` : `<span class="pill-badge pill-muted">观望 ${v.conviction}分</span>`;
          return `
            <div class="master-pick-item" style="padding:9px 2px;">
              <div style="display:flex; justify-content:space-between; align-items:center;"><b style="font-size:13px;">${v.name_zh || v.master_id}</b>${badge}</div>
              <div class="master-pick-reason">${v.rationale_zh || ""}</div>
            </div>
          `;
        })
        .join("") || `<div class="text-muted" style="padding:14px; text-align:center;">暂无八大大师评分</div>`;

    renderValuationThesisTab();
    renderFinancialTab();

    // 默认打开上一交易日完整全盘分时
    state.klineTf = "5m";
    document.querySelectorAll("#klineTfTabs .filter-chip").forEach((b) => b.classList.toggle("active", b.dataset.tf === "5m"));
    requestAnimationFrame(() => syncFilterGlider(document.getElementById("klineTfTabs"), false));
    loadAndDrawKline(sym, "5m");
    setupKlineLivePolling(sym);
  }

  function renderValuationThesisTab() {
    const box = document.getElementById("drwValuationThesisContainer");
    if (!box) return;
    const th = state.activeCompanyProfile?.ai_valuation_thesis;
    if (!th) {
      box.innerHTML = `<div class="text-muted" style="padding:18px; text-align:center;">正在生成 5 维 AI 估值与目标价深度拆解...</div>`;
      return;
    }

    const upProb = Math.max(5, Math.min(95, Number(th.up_probability_pct ?? 50)));
    const dnProb = 100 - upProb;
    const factors = th.factor_breakdown || [];
    const steps = th.formula_steps || [];

    box.innerHTML = `
      <div class="thesis-price-3">
        <div class="thesis-p-card">
          <div class="thesis-p-label">次日预测价</div>
          <div class="thesis-p-val">${th.next_day_price ? `$${fmtNum(th.next_day_price, 2)}` : "--"}</div>
          <div class="thesis-p-sub">现价 $${fmtNum(th.current_price, 2)}</div>
        </div>
        <div class="thesis-p-card">
          <div class="thesis-p-label">AI 目标价</div>
          <div class="thesis-p-val ${pnlCls(th.upside_pct)}">${th.target_price ? `$${fmtNum(th.target_price, 2)}` : "--"}</div>
          <div class="thesis-p-sub ${pnlCls(th.upside_pct)}">空间 ${fmtPct(th.upside_pct, 1)}</div>
        </div>
        <div class="thesis-p-card">
          <div class="thesis-p-label">止损 / 盈亏比</div>
          <div class="thesis-p-val">${th.stop_loss_price ? `$${fmtNum(th.stop_loss_price, 2)}` : "--"}</div>
          <div class="thesis-p-sub">盈亏比 ${fmtNum(th.reward_risk_ratio, 2)}x</div>
        </div>
      </div>

      <div class="thesis-block">
        <div class="thesis-block-title">
          <span>① 量化多空概率分布（综合分 ${fmtNum(th.composite_score, 1)}）</span>
          <span>看涨 ${upProb}% / 看跌 ${dnProb}%</span>
        </div>
        <div class="prob-bar-track">
          <div class="prob-bar-up" style="width:${upProb}%;"></div>
          <div class="prob-bar-down" style="width:${dnProb}%;"></div>
        </div>
      </div>

      <div class="thesis-block">
        <div class="thesis-block-title"><span>② AI 目标价透明推演公式</span></div>
        ${steps.map((s) => `<div style="margin-bottom:5px;">• ${s}</div>`).join("")}
      </div>

      <div class="thesis-block">
        <div class="thesis-block-title"><span>③ 五大核心因子得分拆解</span></div>
        ${factors
          .map(
            (f) => `
          <div class="hbar-row" style="margin-bottom:8px;">
            <div class="hbar-top">
              <span><b>${f.name}</b> <span class="text-muted" style="font-weight:400; font-size:11px;">${f.desc || ""}</span></span>
              <b>${fmtNum(f.score, 0)}分</b>
            </div>
            <div class="hbar-track"><div class="hbar-fill" style="width:${Math.min(100, Math.max(4, Number(f.score || 50)))}%;"></div></div>
          </div>
        `
          )
          .join("")}
      </div>

      <div class="thesis-block">
        <div class="thesis-block-title"><span>④ 估值锚点 vs 纳指 100 中位数</span></div>
        <div>${th.valuation_anchor_zh || "暂无估值对比数据"}</div>
      </div>

      <div class="thesis-block">
        <div class="thesis-block-title"><span>⑤ 技术面量价证据 & 八大大师共识</span></div>
        <div style="margin-bottom:6px;">${th.technical_evidence_zh || ""}</div>
        <div>${th.master_summary_zh || ""}</div>
      </div>

      <div class="thesis-risk-box">
        <b>⚠ 逻辑失效条件与风控提示：</b>${th.invalidation_risk_zh || "若有效跌破参考止损位，则当前多空假设失效。"}
      </div>
    `;
  }

  function renderFinancialTab() {
    const prof = state.activeCompanyProfile;
    const stmtBox = document.getElementById("drwStmtContainer");
    const segBox = document.getElementById("drwRevSegments");
    const regBox = document.getElementById("drwRevRegions");
    if (!prof) {
      stmtBox.innerHTML = `<div class="text-muted" style="padding:12px; text-align:center;">正在加载三大财务报表...</div>`;
      return;
    }

    const stmts = prof.statements || {};
    const rows = stmts[state.activeStmtTab] || [];
    if (!rows.length) {
      stmtBox.innerHTML = `<div class="text-muted" style="padding:12px; text-align:center;">暂无该报表多期明细（本机实时连线可自动拉取）</div>`;
    } else if (state.activeStmtTab === "income") {
      stmtBox.innerHTML = `
        <table class="stmt-table">
          <thead><tr><th>报告期</th><th>营业收入</th><th>毛利润</th><th>净利润</th></tr></thead>
          <tbody>${rows.map((r) => `<tr><td>${r.period.slice(0, 7)}</td><td>${fmtBigNum(r.revenue)}</td><td>${fmtBigNum(r.gross_profit)}</td><td>${fmtBigNum(r.net_income)}</td></tr>`).join("")}</tbody>
        </table>
      `;
    } else if (state.activeStmtTab === "balance") {
      stmtBox.innerHTML = `
        <table class="stmt-table">
          <thead><tr><th>报告期</th><th>总资产</th><th>总负债</th><th>资产负债率</th></tr></thead>
          <tbody>${rows.map((r) => `<tr><td>${r.period.slice(0, 7)}</td><td>${fmtBigNum(r.total_assets)}</td><td>${fmtBigNum(r.total_liabilities)}</td><td>${r.debt_ratio_pct != null ? `${r.debt_ratio_pct}%` : "--"}</td></tr>`).join("")}</tbody>
        </table>
      `;
    } else {
      stmtBox.innerHTML = `
        <table class="stmt-table">
          <thead><tr><th>报告期</th><th>经营现金流</th><th>资本开支</th><th>自由现金流</th></tr></thead>
          <tbody>${rows.map((r) => `<tr><td>${r.period.slice(0, 7)}</td><td>${fmtBigNum(r.operating_cf)}</td><td>${fmtBigNum(r.capex)}</td><td>${fmtBigNum(r.free_cf)}</td></tr>`).join("")}</tbody>
        </table>
      `;
    }

    const renderBars = (list) =>
      (list || [])
        .map(
          (it, idx) => `
        <div>
          <div class="rev-bar-head"><span>${it.name}</span><b>${fmtNum(it.pct, 1)}%</b></div>
          <div class="rev-bar-track"><div class="rev-bar-fill" style="width:${Math.min(100, it.pct)}%; background:${REV_COLORS[idx % REV_COLORS.length]};"></div></div>
        </div>
      `
        )
        .join("");

    segBox.innerHTML = renderBars(prof.revenue_breakdown?.segments);
    regBox.innerHTML = renderBars(prof.revenue_breakdown?.regions);
  }

  function setupKlineLivePolling(symbol) {
    stopKlineLiveTimer();
    if (state.klineTf !== "5m" || state.isDemoMode) return;
    state.klineLiveTimer = setInterval(() => {
      if (document.getElementById("companyDrawer").classList.contains("open") && state.klineTf === "5m") {
        loadAndDrawKline(symbol, "5m", true);
      } else stopKlineLiveTimer();
    }, 10000);
  }

  async function loadAndDrawKline(symbol, tf, silent = false) {
    const seq = ++state.klineReqSeq;
    const canvas = document.getElementById("klineCanvas");
    const liveBar = document.getElementById("klineLiveBar");
    if (!canvas) return;
    if (!silent && liveBar) {
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      liveBar.innerHTML = tf === "5m" ? `<span><span class="pulse-dot"></span>加载上一完整交易日全盘分时...</span><span></span>` : `<span>加载 ${tf} K线...</span><span></span>`;
    }
    try {
      const res = await apiFetch(`/api/v6/kline/${encodeURIComponent(symbol)}?tf=${tf}`);
      if (seq !== state.klineReqSeq) return;
      const candles = res.candles || [];
      if (liveBar) {
        if (tf === "5m" && res.is_intraday_from_open) {
          liveBar.innerHTML = `<span><span class="pulse-dot"></span>${res.session_date || "上交易日"}全盘分时（点击/拖动查明细）</span><span>${res.fetched_at_bj || ""}</span>`;
        } else if (tf === "5m") {
          liveBar.innerHTML = `<span>${res.note_zh || "展示近期完整走势"}</span><span></span>`;
        } else {
          liveBar.innerHTML = `<span>共 ${candles.length} 根 ${tf} K线 · 点击/拖动十字光标查明细</span><span></span>`;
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
     底部 5 栏切换与事件初始化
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
      else if (tabId === "masters") {
        if (state.mastersMainSub === "crisis") loadAndRenderCrisis();
        else loadAndRenderMasters();
      } else if (tabId === "news") loadAndRenderNews();
      else if (tabId === "portfolio") loadAndRenderPortfolio();
    });
  }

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
      if (state.isDemoMode) document.getElementById("dataModeText").textContent = "手机直连行情中...";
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

    document.getElementById("mainDock").addEventListener("click", (e) => {
      const btn = e.target.closest(".dock-tab");
      if (btn && btn.dataset.tab) switchTab(btn.dataset.tab);
    });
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
      try { await loadAndRenderMarkets(true); } finally { btn.disabled = false; btn.textContent = "⚡ 刷新"; }
    });

    document.getElementById("wlAddBtn").addEventListener("click", async () => {
      const inp = document.getElementById("wlAddInput");
      const sym = inp.value.trim().toUpperCase();
      if (!sym) return;
      await apiFetch("/api/v6/watchlist", { method: "POST", body: JSON.stringify({ symbol: sym, action: "add" }) });
      inp.value = "";
      loadAndRenderWatchlist();
    });

    document.getElementById("mastersMainSubTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-chip");
      if (btn && btn.dataset.mSub) switchMastersMainSub(btn.dataset.mSub);
    });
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
    document.getElementById("crisisRankList").addEventListener("click", (e) => {
      const item = e.target.closest("[data-select-crisis]");
      if (!item) return;
      state.selectedCrisisId = item.dataset.selectCrisis;
      renderCrisisView();
    });

    document.getElementById("refreshNewsBtn").addEventListener("click", () => loadAndRenderNews(true));

    document.getElementById("drawerSubTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-chip");
      if (btn && btn.dataset.drwTab) switchDrawerSubTab(btn.dataset.drwTab);
    });
    document.getElementById("finStmtTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-chip");
      if (!btn) return;
      state.activeStmtTab = btn.dataset.stmt;
      document.querySelectorAll("#finStmtTabs .filter-chip").forEach((b) => b.classList.toggle("active", b === btn));
      syncFilterGlider(document.getElementById("finStmtTabs"), true);
      renderFinancialTab();
    });
    document.getElementById("klineTfTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-chip");
      if (!btn) return;
      state.klineTf = btn.dataset.tf;
      document.querySelectorAll("#klineTfTabs .filter-chip").forEach((b) => b.classList.toggle("active", b === btn));
      syncFilterGlider(document.getElementById("klineTfTabs"), true);
      const sym = state.activeCompanyDetail?.company?.symbol;
      if (sym) { loadAndDrawKline(sym, state.klineTf); setupKlineLivePolling(sym); }
    });
    document.getElementById("drwWatchlistBtn").addEventListener("click", async () => {
      const c = state.activeCompanyDetail?.company;
      if (!c) return;
      const res = await apiFetch("/api/v6/watchlist", { method: "POST", body: JSON.stringify({ symbol: c.symbol, action: "toggle" }) });
      c.in_watchlist = (res.symbols || []).some((s) => s.toUpperCase() === c.symbol.toUpperCase());
      document.getElementById("drwWatchlistBtn").textContent = c.in_watchlist ? "★ 已自选" : "☆ 自选";
      if (state.activeTab === "watchlist") loadAndRenderWatchlist();
    });

    document.getElementById("customTickerForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const sym = document.getElementById("customSymbolInput").value.trim().toUpperCase();
      const statusEl = document.getElementById("customAnalyzeStatus");
      if (!sym) return;
      statusEl.textContent = `正在实时拉取 ${sym} ...`;
      try {
        const [detail, profile] = await Promise.all([
          apiFetch("/api/analyze-custom", { method: "POST", body: JSON.stringify({ symbol: sym }) }),
          apiFetch(`/api/v7/stock-profile/${encodeURIComponent(sym)}`).catch(() => null),
        ]);
        statusEl.textContent = `✓ ${sym} 诊断完成`;
        state.activeCompanyProfile = profile;
        document.getElementById("drawerBackdrop").classList.add("open");
        document.getElementById("companyDrawer").classList.add("open");
        switchDrawerSubTab("basic");
        renderDrawerPayload(detail, profile);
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
      } catch (err) { alert(err.message); }
    });

    // 全局点击代理：跳转AI估值依据 / 指标释义弹窗 / 平仓 / 打开股票抽屉
    document.addEventListener("click", async (e) => {
      if (e.target.closest("[data-jump-drw-val]")) {
        e.stopPropagation();
        switchDrawerSubTab("valuation");
        return;
      }
      const helpEl = e.target.closest("[data-metric-help]");
      if (helpEl) {
        e.stopPropagation();
        const k = helpEl.dataset.metricHelp;
        const entry = METRIC_GLOSSARY[k];
        if (entry) openModal(entry[0], `<p style="margin:0;">${entry[1]}</p>`);
        return;
      }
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
    document.getElementById("infoModalBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "infoModalBackdrop") document.getElementById("infoModalBackdrop").classList.remove("open");
    });

    document.getElementById("loginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await apiFetch("/api/auth/login", { method: "POST", body: JSON.stringify({ password: document.getElementById("loginPasswordInput").value }) });
        document.getElementById("authOverlay").classList.remove("active");
        const [dash] = await Promise.all([apiFetch("/api/dashboard"), loadAndRenderMarkets()]);
        state.dashboard = dash;
        renderIndicesStrip();
      } catch (err) { document.getElementById("loginErrorMsg").textContent = err.message; }
    });

    window.addEventListener("resize", () => syncAllGliders(false));
  }

  document.addEventListener("DOMContentLoaded", initApp);
})();

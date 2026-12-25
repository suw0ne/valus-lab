/**
 * VALUS LAB: 내 관심 단지·종목·거시 10초 데일리 브리핑 & 목표가 알림 센터 (.vwb-*)
 *
 * - 토스증권 모닝 브리핑 × 호갱노노 관심단지 실거래 알림 벤치마킹 (재방문·체류시간 극대화)
 * - 공용 localStorage 완벽 연동:
 *   - valus_saved_complexes_v1 (관심 아파트 단지)
 *   - valus_saved_stocks_v1 (관심 종목)
 *   - valus_vwb_alerts_v1 (사용자 지정 거시/단지 목표가 알림 기준)
 * - 0원 · 100% 브라우저 로컬 연산 (개인정보 서버 전송 0바이트) · CSP 'self' · XSS 이스케이프 100%
 */
(function (global) {
  "use strict";

  var COMPLEX_KEY = "valus_saved_complexes_v1";
  var STOCK_KEY = "valus_saved_stocks_v1";
  var COIN_KEY = "valus_saved_coins_v1";
  var ALERTS_KEY = "valus_vwb_alerts_v1";

  var DEFAULT_MACRO_ALERTS = {
    fxBelow: 1330,
    us10yAbove: 4.8,
    fngBelow: 20,
    kospiMovePct: 3.0,
    aptTargets: {}
  };

  var DEFAULT_STOCK_KEYS = ["idx_kospi", "idx_kosdaq", "kr_005930", "kr_000660", "kr_379800", "us_voo", "us_qqq", "us_schd"];

  var QUOTE_LABELS = {
    idx_kospi: "코스피",
    idx_kosdaq: "코스닥",
    idx_sp500: "S&P500",
    idx_nasdaq: "나스닥100",
    kr_005930: "삼성전자",
    kr_000660: "SK하이닉스",
    kr_035420: "NAVER",
    kr_035720: "카카오",
    kr_105560: "KB금융",
    kr_005380: "현대차",
    kr_069500: "KODEX 200",
    kr_379800: "KODEX 미국S&P500",
    kr_133690: "TIGER 미국나스닥100",
    us_nvda: "엔비디아",
    us_aapl: "애플",
    us_msft: "마이크로소프트",
    us_tsla: "테슬라",
    us_voo: "VOO (S&P500)",
    us_qqq: "QQQ (나스닥)",
    us_schd: "SCHD (배당)",
    us_jepi: "JEPI (월배당)",
    bd_us10y: "미 국채 10년",
    bd_sgov: "SGOV (단기채)",
    bd_tlt: "TLT (장기채)",
    bd_kr_cd: "CD금리 파킹",
    bd_kr_10y: "국고채 10년"
  };

  function resolveQuoteName(key, q) {
    return (q && q.name) || QUOTE_LABELS[key] || (q && q.symbol) || key;
  }

  function normalizeSearchItem(it) {
    if (Array.isArray(it)) {
      return {
        apt: String(it[0] || ""),
        dong: String(it[1] || ""),
        lawd_cd: String(it[2] || ""),
        sigungu_name: String(it[3] || ""),
        last_price_man: Math.round(Number(it[4] || 0)),
        ptype: String(it[5] || "apt")
      };
    }
    return it || {};
  }

  function escHtml(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatMan(man) {
    var n = Math.round(Number(man) || 0);
    if (n === 0) return "0원";
    var sign = n < 0 ? "-" : "";
    var abs = Math.abs(n);
    var uk = Math.floor(abs / 10000);
    var rem = abs % 10000;
    if (uk > 0 && rem > 0) return sign + uk.toLocaleString("ko-KR") + "억 " + rem.toLocaleString("ko-KR") + "만";
    if (uk > 0) return sign + uk.toLocaleString("ko-KR") + "억";
    return sign + rem.toLocaleString("ko-KR") + "만";
  }

  function readJsonLS(key, fallback) {
    try {
      var raw = global.localStorage.getItem(key);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      return parsed == null ? fallback : parsed;
    } catch (e) {
      return fallback;
    }
  }

  function writeJsonLS(key, val) {
    try {
      global.localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {
      /* ignore quota */
    }
  }

  function complexUid(item) {
    return (item.lawd_cd || "") + "::" + (item.apt || "") + "::" + (item.dong || "");
  }

  function evaluateMacroAlerts(macro, quotes, cfg) {
    var snap = (macro && macro.snapshots) || {};
    var kospi = quotes && quotes.indices && quotes.indices.idx_kospi;
    var usdKrw = Number(snap.usd_krw || 0);
    var us10y = Number(snap.us_10y || 0);
    var fng = Number(snap.btc_fng || 0);
    var kospiChg = kospi ? Number(kospi.chg_pct || 0) : 0;

    return [
      {
        id: "fxBelow",
        title: "원/달러 환율",
        valueText: usdKrw ? usdKrw.toLocaleString("ko-KR", { maximumFractionDigits: 1 }) + "원" : "-",
        ruleLabel: "이하 알림",
        threshold: Number(cfg.fxBelow),
        triggered: usdKrw > 0 && usdKrw <= Number(cfg.fxBelow),
        tone: "hit",
        statusText: usdKrw > 0 && usdKrw <= Number(cfg.fxBelow) ? "목표 하단 도달" : "관찰 구간"
      },
      {
        id: "us10yAbove",
        title: "미 국채 10년물",
        valueText: us10y ? us10y.toFixed(2) + "%" : "-",
        ruleLabel: "% 이상 경고",
        threshold: Number(cfg.us10yAbove),
        triggered: us10y >= Number(cfg.us10yAbove),
        tone: "warn",
        statusText: us10y >= Number(cfg.us10yAbove) ? "고금리 경보" : "안정 구간"
      },
      {
        id: "fngBelow",
        title: "크립토 공포지수",
        valueText: fng ? fng + "점" : "-",
        ruleLabel: "점 이하 알림",
        threshold: Number(cfg.fngBelow),
        triggered: fng > 0 && fng <= Number(cfg.fngBelow),
        tone: "hit",
        statusText: fng > 0 && fng <= Number(cfg.fngBelow) ? "극단 공포 포착" : "중립 구간"
      },
      {
        id: "kospiMovePct",
        title: "코스피 일일 변동",
        valueText: kospi ? (kospiChg >= 0 ? "+" : "") + kospiChg.toFixed(2) + "%" : "-",
        ruleLabel: "% 급변 경보",
        threshold: Number(cfg.kospiMovePct),
        triggered: Math.abs(kospiChg) >= Number(cfg.kospiMovePct),
        tone: "warn",
        statusText: Math.abs(kospiChg) >= Number(cfg.kospiMovePct) ? "변동성 확대" : "정상 등락"
      }
    ];
  }

  function calc52wPos(price, low52, high52) {
    var p = Number(price || 0);
    var lo = Number(low52 || 0);
    var hi = Number(high52 || 0);
    if (!p || !lo || !hi || hi <= lo) return null;
    return Math.max(0, Math.min(100, Math.round(((p - lo) / (hi - lo)) * 100)));
  }

  function buildCopySummaryText(updatedAt, macroAlerts, complexRows, stockRows) {
    var lines = ["[VALUS LAB 10초 데일리 브리핑 · " + (updatedAt || "최신") + "]"];
    var hitMacros = macroAlerts.filter(function (a) { return a.triggered; });
    lines.push("• 거시 알림 도달: " + (hitMacros.length ? hitMacros.map(function (h) { return h.title + " " + h.valueText + "(" + h.statusText + ")"; }).join(" / ") : "특이 알림 없음"));
    if (complexRows.length) {
      lines.push("• 관심 아파트 (" + complexRows.length + "곳): " + complexRows.slice(0, 4).map(function (c) {
        return c.apt + " " + formatMan(c.livePrice);
      }).join(", "));
    }
    if (stockRows.length) {
      lines.push("• 관심 시장/종목: " + stockRows.slice(0, 4).map(function (s) {
        return s.name + " " + (s.chgPct >= 0 ? "+" : "") + s.chgPct.toFixed(2) + "%";
      }).join(", "));
    }
    return lines.join("\n");
  }

  async function mount(containerEl) {
    var root = typeof containerEl === "string" ? document.querySelector(containerEl) : containerEl;
    if (!root) return;

    root.innerHTML = '<div class="vwb-root"><div class="vwb-card">관심 단지·종목·거시 실시간 브리핑 데이터를 불러오는 중입니다...</div></div>';

    var macro = null;
    var quotes = null;
    var searchItems = [];
    var rankings = null;
    var coinsMaster = null;

    await Promise.all([
      fetch("./macro_pulse.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { macro = d; }).catch(function () {}),
      fetch("./market_quotes.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { quotes = d; }).catch(function () {}),
      fetch("./real_trades_kr/search_index.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { searchItems = (d && Array.isArray(d.items)) ? d.items.map(normalizeSearchItem) : []; }).catch(function () {}),
      fetch("./real_trades_kr/nationwide_rankings.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { rankings = d; }).catch(function () {}),
      fetch("./coins_all/coins_master.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { coinsMaster = d; }).catch(function () {})
    ]);

    var searchLookup = {};
    searchItems.forEach(function (it) {
      searchLookup[complexUid(it)] = it;
    });

    var alertCfg = Object.assign({}, DEFAULT_MACRO_ALERTS, readJsonLS(ALERTS_KEY, {}));
    if (!alertCfg.aptTargets || typeof alertCfg.aptTargets !== "object") alertCfg.aptTargets = {};

    var savedComplexes = readJsonLS(COMPLEX_KEY, []);
    if (!Array.isArray(savedComplexes)) savedComplexes = [];

    // 시장 종목 풀 통합 (indices + assets)
    var quoteCatalog = {};
    if (quotes && quotes.indices) {
      Object.keys(quotes.indices).forEach(function (k) { quoteCatalog[k] = quotes.indices[k]; });
    }
    if (quotes && quotes.assets) {
      Object.keys(quotes.assets).forEach(function (k) { quoteCatalog[k] = quotes.assets[k]; });
    }

    var savedStocks = readJsonLS(STOCK_KEY, null);
    if (Array.isArray(savedStocks) && savedStocks.length) {
      savedStocks = savedStocks.map(function (k) {
        if (quoteCatalog[k]) return k;
        var low = String(k || "").toLowerCase();
        if (quoteCatalog["kr_" + low]) return "kr_" + low;
        if (quoteCatalog["us_" + low]) return "us_" + low;
        return k;
      }).filter(function (k, i, arr) { return !!quoteCatalog[k] && arr.indexOf(k) === i; });
    }
    if (!Array.isArray(savedStocks) || !savedStocks.length) {
      savedStocks = DEFAULT_STOCK_KEYS.slice();
    }

    var toast = "";

    function persistAll() {
      writeJsonLS(ALERTS_KEY, alertCfg);
      writeJsonLS(COMPLEX_KEY, savedComplexes);
      writeJsonLS(STOCK_KEY, savedStocks);
    }

    function addComplex(item) {
      var uid = complexUid(item);
      if (savedComplexes.some(function (c) { return complexUid(c) === uid; })) {
        toast = "이미 관심 단지에 등록된 아파트입니다.";
        render();
        return;
      }
      var liveP = Math.round(Number(item.last_price_man || item.latest_price_man || item.price_man || 0));
      savedComplexes.unshift({
        lawd_cd: item.lawd_cd || "",
        apt: item.apt || "",
        dong: item.dong || "",
        sigungu_name: item.sigungu_name || "",
        price_man: liveP,
        saved_at: new Date().toISOString().slice(0, 10)
      });
      if (savedComplexes.length > 30) savedComplexes = savedComplexes.slice(0, 30);
      persistAll();
      toast = item.apt + "을(를) 관심 단지에 추가했습니다.";
      render();
    }

    function render() {
      var macroAlerts = evaluateMacroAlerts(macro, quotes, alertCfg);
      var updatedAt = (macro && macro.updated_at) || (quotes && quotes.updated_at) || "최신";
      var regime = (macro && macro.money_flow && macro.money_flow.regime_label) || "거시 흐름 점검 중";
      var regimeSub = (macro && macro.money_flow && macro.money_flow.regime_summary) || "실시간 거시 지표와 관심 단지·종목 변동을 한눈에 점검합니다.";

      var complexRows = savedComplexes.map(function (c) {
        var uid = complexUid(c);
        var live = searchLookup[uid];
        var savedPrice = Math.round(Number(c.price_man || 0));
        var livePrice = live ? Math.round(Number(live.last_price_man || live.price_man || savedPrice)) : savedPrice;
        var diff = livePrice - savedPrice;
        var target = Number(alertCfg.aptTargets[uid] || 0);
        var targetHit = target > 0 && livePrice > 0 && livePrice <= target;
        return {
          uid: uid,
          lawd_cd: c.lawd_cd || "",
          apt: c.apt || "",
          dong: c.dong || "",
          sigungu_name: c.sigungu_name || "",
          savedPrice: savedPrice,
          livePrice: livePrice,
          diff: diff,
          savedAt: c.saved_at || "",
          target: target,
          targetHit: targetHit
        };
      });

      var stockRows = savedStocks
        .map(function (k) {
          var q = quoteCatalog[k];
          if (!q) return null;
          return {
            key: k,
            name: resolveQuoteName(k, q),
            symbol: q.symbol || "",
            price: Number(q.price || 0),
            chgPct: Number(q.chg_pct || 0),
            pos52: calc52wPos(q.price, q.low52, q.high52),
            low52: Number(q.low52 || 0),
            high52: Number(q.high52 || 0)
          };
        })
        .filter(Boolean);

      var totalAlertsHit =
        macroAlerts.filter(function (a) { return a.triggered; }).length +
        complexRows.filter(function (c) { return c.targetHit; }).length;

      var rObj = (rankings && rankings.rankings) || rankings || {};
      var topDrops = (Array.isArray(rObj.drop) ? rObj.drop : (Array.isArray(rObj.top_drops) ? rObj.top_drops : [])).slice(0, 3);
      var topHighs = (Array.isArray(rObj.newhigh) ? rObj.newhigh : (Array.isArray(rObj.top_highs) ? rObj.top_highs : [])).slice(0, 3);
      var highlights = topDrops.concat(topHighs);

      root.innerHTML =
        '<div class="vwb-root">' +
          '<section class="vwb-hero">' +
            '<div class="vwb-hero-top">' +
              '<div>' +
                '<span class="vwb-kicker">10초 데일리 브리핑 · 기준 ' + escHtml(updatedAt) + ' · 알림 도달 ' + totalAlertsHit + '건</span>' +
                '<h1>' + escHtml(regime) + '</h1>' +
                '<p class="vwb-hero-sub">' + escHtml(regimeSub) + '</p>' +
              '</div>' +
              '<div class="vwb-hero-actions">' +
                '<button type="button" class="vwb-btn-ghost" id="vwbCopyBriefBtn">10초 브리핑 텍스트 복사</button>' +
              '</div>' +
            '</div>' +
            (toast ? '<div style="font-size:0.79rem;color:#86efac;font-weight:700;">' + escHtml(toast) + '</div>' : "") +
          '</section>' +

          '<section class="vwb-alerts-strip" aria-label="실시간 4대 거시 알림 트리거">' +
            macroAlerts.map(function (a) {
              var cardCls = a.triggered ? (a.tone === "warn" ? "is-warn" : "is-hit") : "";
              var bCls = a.triggered ? (a.tone === "warn" ? "vwb-badge-red" : "vwb-badge-green") : "vwb-badge-gray";
              return (
                '<div class="vwb-alert-card ' + cardCls + '">' +
                  '<div class="vwb-alert-head"><span>' + escHtml(a.title) + '</span><span class="vwb-badge ' + bCls + '">' + escHtml(a.statusText) + '</span></div>' +
                  '<div class="vwb-alert-val">' + escHtml(a.valueText) + '</div>' +
                  '<div class="vwb-alert-ctrl">' +
                    '<input type="number" step="any" class="vwb-mini-input" data-macro-alert="' + escHtml(a.id) + '" value="' + a.threshold + '" aria-label="' + escHtml(a.title) + ' 알림 기준" />' +
                    '<span>' + escHtml(a.ruleLabel) + '</span>' +
                  '</div>' +
                '</div>'
              );
            }).join("") +
          '</section>' +

          '<div class="vwb-main-grid">' +
            '<section class="vwb-card">' +
              '<h2 class="vwb-card-title"><span>내 관심 아파트 실거래 &amp; 목표가 알림</span><span class="vwb-badge vwb-badge-blue">' + complexRows.length + '곳 추적 중</span></h2>' +
              '<div class="vwb-search-wrap">' +
                '<input id="vwbAptSearch" class="vwb-input" type="text" placeholder="전국 43,973개 아파트 검색 후 바로 관심 단지 추가 (예: 래미안, 잠실, 광교)" autocomplete="off" />' +
                '<div id="vwbAptSuggest" class="vwb-suggest"></div>' +
              '</div>' +
              (complexRows.length
                ? '<div class="vwb-list">' +
                    complexRows.map(function (c) {
                      var diffText = c.diff === 0 ? "저장가 유지" : (c.diff > 0 ? "+" + formatMan(c.diff) : formatMan(c.diff));
                      var diffCls = c.diff > 0 ? "vwb-chg-up" : (c.diff < 0 ? "vwb-chg-dn" : "vwb-chg-flat");
                      var targetBadge = c.target > 0
                        ? (c.targetHit
                          ? '<span class="vwb-badge vwb-badge-green">목표가 이하 도달!</span>'
                          : '<span class="vwb-badge vwb-badge-gray">목표가까지 ' + escHtml(formatMan(c.livePrice - c.target)) + ' 남음</span>')
                        : "";
                      return (
                        '<div class="vwb-item ' + (c.targetHit ? "is-target-hit" : "") + '">' +
                          '<div class="vwb-item-top">' +
                            '<div>' +
                              '<div class="vwb-item-name">' + escHtml(c.apt) + ' ' + targetBadge + '</div>' +
                              '<div class="vwb-item-sub">' + escHtml((c.sigungu_name || "") + " " + (c.dong || "")) + (c.savedAt ? " · 찜 " + escHtml(c.savedAt) : "") + '</div>' +
                            '</div>' +
                            '<div class="vwb-item-price">' +
                              '<div class="vwb-price-main">' + escHtml(formatMan(c.livePrice)) + '</div>' +
                              '<div class="' + diffCls + '">' + escHtml(diffText) + '</div>' +
                            '</div>' +
                          '</div>' +
                          '<div class="vwb-item-foot">' +
                            '<div style="display:flex;align-items:center;gap:6px;">' +
                              '<span style="color:#6b7684;">목표가(만):</span>' +
                              '<input type="number" step="500" class="vwb-mini-input" data-apt-target="' + escHtml(c.uid) + '" value="' + (c.target || "") + '" placeholder="예: 85000" />' +
                            '</div>' +
                            '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' +
                              (c.lawd_cd ? '<a class="vwb-link-sm" href="./index.html?mapLawd=' + encodeURIComponent(c.lawd_cd) + '&mapApt=' + encodeURIComponent(c.apt) + '&mapDong=' + encodeURIComponent(c.dong || "") + '">🗺️ 지도 →</a>' : "") +
                              '<a class="vwb-link-sm" href="./compare-rankings.html' + (c.lawd_cd ? ('?lawdA=' + encodeURIComponent(c.lawd_cd) + '&aptA=' + encodeURIComponent(c.apt) + '&dongA=' + encodeURIComponent(c.dong || "")) : '') + '">1:1 비교 →</a>' +
                              '<button type="button" class="vwb-btn-del" data-del-apt="' + escHtml(c.uid) + '">삭제</button>' +
                            '</div>' +
                          '</div>' +
                        '</div>'
                      );
                    }).join("") +
                  '</div>'
                : '<div style="padding:18px;text-align:center;background:#f9fafb;border-radius:14px;border:1px dashed #d1d6db;font-size:0.84rem;color:#6b7684;">아직 찜한 아파트가 없습니다.<br/>위 검색창에서 단지를 추가하거나, 아래 오늘의 전국 급락·신고가 단지에서 1클릭으로 담아보세요!</div>') +
            '</section>' +

            '<section class="vwb-card">' +
              '<h2 class="vwb-card-title"><span>관심 지수·종목 52주 위치 브리핑</span><span class="vwb-badge vwb-badge-gray">' + stockRows.length + '종</span></h2>' +
              '<div class="vwb-chip-row">' +
                Object.keys(quoteCatalog).slice(0, 14).map(function (k) {
                  var active = savedStocks.indexOf(k) >= 0 ? " is-active" : "";
                  return '<button type="button" class="vwb-chip' + active + '" data-toggle-stock="' + escHtml(k) + '">' + escHtml(resolveQuoteName(k, quoteCatalog[k])) + '</button>';
                }).join("") +
              '</div>' +
              '<div class="vwb-list">' +
                stockRows.map(function (s) {
                  var chgCls = s.chgPct > 0 ? "vwb-chg-up" : (s.chgPct < 0 ? "vwb-chg-dn" : "vwb-chg-flat");
                  var pText = s.price >= 1000 ? Math.round(s.price).toLocaleString("ko-KR") : s.price.toFixed(2);
                  return (
                    '<div class="vwb-item">' +
                      '<div class="vwb-item-top">' +
                        '<div><div class="vwb-item-name">' + escHtml(s.name) + '</div><div class="vwb-item-sub">' + escHtml(s.symbol) + (s.pos52 != null ? " · 52주 구간 " + s.pos52 + "%" : "") + '</div></div>' +
                        '<div class="vwb-item-price"><div class="vwb-price-main">' + escHtml(pText) + '</div><div class="' + chgCls + '">' + (s.chgPct >= 0 ? "+" : "") + s.chgPct.toFixed(2) + '%</div></div>' +
                      '</div>' +
                      (s.pos52 != null
                        ? '<div><div class="vwb-bar-52w"><div class="vwb-bar-52w-dot" style="left:' + s.pos52 + '%;"></div></div><div style="display:flex;justify-content:space-between;font-size:0.71rem;color:#8b95a1;"><span>52주 저점</span><span>52주 고점</span></div></div>'
                        : "") +
                    '</div>'
                  );
                }).join("") +
              '</div>' +
            '</section>' +
          '</div>' +

          (function () {
            var allCoins = (coinsMaster && Array.isArray(coinsMaster.items)) ? coinsMaster.items : [];
            if (!allCoins.length) return "";
            var savedSyms = readJsonLS(COIN_KEY, []);
            if (!Array.isArray(savedSyms) || !savedSyms.length) savedSyms = ["BTC", "ETH", "SOL", "XRP"];
            var coinMap = Object.create(null);
            allCoins.forEach(function (ci) { if (ci && ci.s) coinMap[String(ci.s).toUpperCase()] = ci; });
            var cRows = savedSyms.slice(0, 8).map(function (sym) { return coinMap[String(sym).toUpperCase()]; }).filter(Boolean);
            if (!cRows.length) return "";
            var isCustom = Array.isArray(readJsonLS(COIN_KEY, [])) && readJsonLS(COIN_KEY, []).length > 0;
            return '<section class="vwb-card">' +
              '<h2 class="vwb-card-title"><span>🪙 ' + (isCustom ? '내 관심 코인' : '주요 코인') + ' 실시간 브리핑 · 김치프리미엄</span><a class="vwb-link-sm" href="./all-coins.html">코인 ' + allCoins.length + '전종목 →</a></h2>' +
              '<div class="vwb-highlights">' +
                cRows.map(function (ci) {
                  var pKrw = Number(ci.pk || 0);
                  var pTxt = pKrw >= 1000 ? (Math.round(pKrw).toLocaleString("ko-KR") + "원") : (pKrw > 0 ? (pKrw.toFixed(1) + "원") : ("$" + Number(ci.pu || 0).toFixed(3)));
                  var ch = Number(ci.ch || 0);
                  var kp = ci.kp != null && isFinite(Number(ci.kp)) ? Number(ci.kp) : null;
                  return (
                    '<div class="vwb-item">' +
                      '<div class="vwb-item-top">' +
                        '<div>' +
                          '<div class="vwb-item-name">' + escHtml(ci.n || ci.s) + ' <span class="vwb-badge vwb-badge-gray">' + escHtml(ci.s) + '</span></div>' +
                          '<div class="vwb-item-sub">' + (kp != null ? ('김프 ' + (kp >= 0 ? '+' : '') + kp.toFixed(2) + '%') : '글로벌 USDT 시세') + '</div>' +
                        '</div>' +
                        '<div class="vwb-item-price">' +
                          '<div class="vwb-price-main">' + escHtml(pTxt) + '</div>' +
                          '<div class="' + (ch >= 0 ? 'vwb-chg-up' : 'vwb-chg-dn') + '">' + (ch >= 0 ? '+' : '') + ch.toFixed(2) + '%</div>' +
                        '</div>' +
                      '</div>' +
                      '<div class="vwb-item-foot">' +
                        '<span style="color:#6b7684;font-size:0.74rem;">24h 시세 · 90일 차트 연동</span>' +
                        '<a class="vwb-link-sm" href="./all-coins.html?coin=' + encodeURIComponent(ci.s) + '">상세·김프 보기 →</a>' +
                      '</div>' +
                    '</div>'
                  );
                }).join("") +
              '</div>' +
            '</section>';
          })() +

          (highlights.length
            ? '<section class="vwb-card">' +
                '<h2 class="vwb-card-title"><span>오늘 전국 실거래 급락·신고가 하이라이트 (1클릭 관심 담기)</span><a class="vwb-link-sm" href="./compare-rankings.html">전체 TOP 80 보기 →</a></h2>' +
                '<div class="vwb-highlights">' +
                  highlights.map(function (h, i) {
                    var isDrop = i < topDrops.length;
                    var p = Math.round(Number(h.latest_price_man || h.last_price_man || h.price_man || 0));
                    var pct = Number(h.drawdown_pct != null ? h.drawdown_pct : (h.drop_pct || h.chg_pct || 0));
                    return (
                      '<div class="vwb-item">' +
                        '<div class="vwb-item-top">' +
                          '<div>' +
                            '<span class="vwb-badge ' + (isDrop ? "vwb-badge-blue" : "vwb-badge-red") + '" style="margin-bottom:4px;">' + (isDrop ? "급락 포착" : "신고가 갱신") + '</span>' +
                            '<div class="vwb-item-name">' + escHtml(h.apt) + '</div>' +
                            '<div class="vwb-item-sub">' + escHtml((h.sigungu_name || "") + " " + (h.dong || "")) + '</div>' +
                          '</div>' +
                          '<div class="vwb-item-price">' +
                            '<div class="vwb-price-main">' + escHtml(formatMan(p)) + '</div>' +
                            (pct ? '<div class="' + (pct < 0 ? "vwb-chg-dn" : "vwb-chg-up") + '">' + (pct > 0 ? "+" : "") + pct.toFixed(1) + '%</div>' : "") +
                          '</div>' +
                        '</div>' +
                        '<div class="vwb-item-foot">' +
                          '<button type="button" class="vwb-chip" data-add-hi="' + i + '">+ 관심 단지 담기</button>' +
                          '<span style="display:inline-flex;gap:10px;align-items:center;">' +
                            (h.lawd_cd ? '<a class="vwb-link-sm" href="./index.html?mapLawd=' + encodeURIComponent(h.lawd_cd) + '&mapApt=' + encodeURIComponent(h.apt) + '&mapDong=' + encodeURIComponent(h.dong || "") + '">🗺️ 지도 →</a>' : '') +
                            '<a class="vwb-link-sm" href="./nationwide-trades.html' + (h.lawd_cd ? ('?lawd=' + encodeURIComponent(h.lawd_cd) + '&apt=' + encodeURIComponent(h.apt) + '&dong=' + encodeURIComponent(h.dong || "")) : '') + '">실거래 →</a>' +
                          '</span>' +
                        '</div>' +
                      '</div>'
                    );
                  }).join("") +
                '</div>' +
              '</section>'
            : "") +

          '<div class="vwb-disclaimer">' +
            '※ 모든 관심 단지·목표가 알림 설정은 사용자 브라우저(localStorage)에만 안전하게 보관되며 외부 서버로 전송되지 않습니다. 공개 실거래·지수·거시 데이터 기반 객관적 변동 브리핑이며 특정 매물·종목의 매수·매도 권유가 아닙니다.' +
          '</div>' +
        '</div>';

      bindEvents(macroAlerts, complexRows, stockRows, highlights);
    }

    function bindEvents(macroAlerts, complexRows, stockRows, highlights) {
      var copyBtn = root.querySelector("#vwbCopyBriefBtn");
      if (copyBtn) {
        copyBtn.addEventListener("click", function () {
          var txt = buildCopySummaryText((macro && macro.updated_at) || "", macroAlerts, complexRows, stockRows);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(function () {
              toast = "10초 데일리 브리핑 텍스트를 클립보드에 복사했습니다.";
              render();
            }).catch(function () {
              toast = "클립보드 권한이 제한되어 복사에 실패했습니다.";
              render();
            });
          } else {
            toast = "이 브라우저에서는 자동 복사를 지원하지 않습니다.";
            render();
          }
        });
      }

      Array.prototype.forEach.call(root.querySelectorAll("[data-macro-alert]"), function (inp) {
        inp.addEventListener("change", function () {
          var key = inp.getAttribute("data-macro-alert");
          var v = Number(inp.value);
          if (!isNaN(v)) {
            alertCfg[key] = v;
            persistAll();
            toast = "거시 알림 기준을 저장했습니다.";
            render();
          }
        });
      });

      Array.prototype.forEach.call(root.querySelectorAll("[data-apt-target]"), function (inp) {
        inp.addEventListener("change", function () {
          var uid = inp.getAttribute("data-apt-target");
          var v = Number(inp.value);
          if (!isNaN(v) && v > 0) alertCfg.aptTargets[uid] = v;
          else delete alertCfg.aptTargets[uid];
          persistAll();
          toast = "관심 단지 목표가를 업데이트했습니다.";
          render();
        });
      });

      Array.prototype.forEach.call(root.querySelectorAll("[data-del-apt]"), function (btn) {
        btn.addEventListener("click", function () {
          var uid = btn.getAttribute("data-del-apt");
          savedComplexes = savedComplexes.filter(function (c) { return complexUid(c) !== uid; });
          delete alertCfg.aptTargets[uid];
          persistAll();
          toast = "관심 단지에서 삭제했습니다.";
          render();
        });
      });

      Array.prototype.forEach.call(root.querySelectorAll("[data-toggle-stock]"), function (chip) {
        chip.addEventListener("click", function () {
          var k = chip.getAttribute("data-toggle-stock");
          var idx = savedStocks.indexOf(k);
          if (idx >= 0) savedStocks.splice(idx, 1);
          else savedStocks.unshift(k);
          persistAll();
          render();
        });
      });

      Array.prototype.forEach.call(root.querySelectorAll("[data-add-hi]"), function (btn) {
        btn.addEventListener("click", function () {
          var hi = highlights[Number(btn.getAttribute("data-add-hi"))];
          if (hi) addComplex(hi);
        });
      });

      var searchEl = root.querySelector("#vwbAptSearch");
      var suggestEl = root.querySelector("#vwbAptSuggest");
      if (searchEl && suggestEl) {
        var timer = null;
        searchEl.addEventListener("input", function () {
          var q = searchEl.value.trim().toLowerCase();
          clearTimeout(timer);
          if (q.length < 2) {
            suggestEl.classList.remove("is-open");
            return;
          }
          timer = setTimeout(function () {
            var qComp = q.replace(/\s+/g, "");
            var scored = [];
            for (var i = 0; i < searchItems.length; i++) {
              var it = searchItems[i];
              var nLow = String(it.apt || "").toLowerCase();
              var nComp = nLow.replace(/\s+/g, "");
              var hay = nLow + " " + nComp + " " + String(it.dong || "").toLowerCase() + " " + String(it.sigungu_name || "").toLowerCase();
              if (hay.indexOf(q) >= 0 || (qComp.length >= 2 && nComp.indexOf(qComp) >= 0)) {
                var sc = 200;
                if (nComp === qComp) sc = 10000;
                else if (nComp.indexOf(qComp) === 0) sc = 3000;
                else if (nComp.indexOf(qComp) !== -1) sc = 1000;
                scored.push({ it: it, sc: sc, price: Number(it.last_price_man || it.price_man || 0) });
              }
            }
            scored.sort(function (a, b) { return (b.sc - a.sc) || (b.price - a.price); });
            var hits = scored.slice(0, 12).map(function (x) { return x.it; });
            if (!hits.length) {
              suggestEl.innerHTML = '<div class="vwb-suggest-item"><span>일치하는 단지가 없습니다.</span></div>';
            } else {
              suggestEl.innerHTML = hits.map(function (h, idx) {
                var p = Math.round(Number(h.last_price_man || h.price_man || 0));
                return '<button type="button" class="vwb-suggest-item" data-pick="' + idx + '"><span><strong>' + escHtml(h.apt) + '</strong> <span style="color:#6b7684;font-size:0.74rem;">' + escHtml((h.sigungu_name || "") + " " + (h.dong || "")) + '</span></span><strong style="color:#1b64da;">' + escHtml(formatMan(p)) + '</strong></button>';
              }).join("");
              Array.prototype.forEach.call(suggestEl.querySelectorAll("[data-pick]"), function (btn) {
                btn.addEventListener("click", function () {
                  var picked = hits[Number(btn.getAttribute("data-pick"))];
                  suggestEl.classList.remove("is-open");
                  if (picked) addComplex(picked);
                });
              });
            }
            suggestEl.classList.add("is-open");
          }, 120);
        });
        document.addEventListener("click", function (ev) {
          if (!suggestEl.contains(ev.target) && ev.target !== searchEl) {
            suggestEl.classList.remove("is-open");
          }
        });
      }
    }

    render();
  }

  global.ValusWatchlistBriefing = {
    mount: mount,
    evaluateMacroAlerts: evaluateMacroAlerts,
    calc52wPos: calc52wPos,
    buildCopySummaryText: buildCopySummaryText
  };

  document.addEventListener("DOMContentLoaded", function () {
    var el = document.getElementById("valusWatchlistBriefingApp");
    if (el) mount(el);
  });
})(window);

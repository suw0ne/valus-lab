/**
 * VALUS LAB 시그니처 의사결정 엔진:
 * 1) 지금 매수 vs 전세 vs 월세 5년(3·5·10년) 순자산 승부판정기 + 3라인 SVG 추이 + 손익분기 집값 상승률
 * 2) 1주택 상급지 갈아타기 실전 자금·DSR·세후 숨통 판정기 + 일시적 2주택 1·2·3 비과세 타임라인
 *
 * - 0원 · 100% 브라우저 로컬 연산 (개인정보 서버 전송 0바이트)
 * - 전국 43,973개 아파트 실거래 DB(./real_trades_kr/) + 내 순자산 포트폴리오(valus_networth_portfolio_v1) 1클릭 연동
 * - CSP 'self' 100% 준수 (인라인 이벤트 핸들러 0건 · XSS 이스케이프 100%)
 */
(function (global) {
  "use strict";

  var PORTFOLIO_KEY = "valus_networth_portfolio_v1";
  var searchItemsCache = null;
  var shardCache = {};

  var BUY_RENT_PRESETS = [
    { label: "서울 국평 9억", buy: 90000, jeonse: 52000, wolseDep: 5000, wolseMon: 180, cash: 30000, rate: 4.2 },
    { label: "경기 신축 6.5억", buy: 65000, jeonse: 38000, wolseDep: 3000, wolseMon: 130, cash: 20000, rate: 4.1 },
    { label: "핵심지 15억", buy: 150000, jeonse: 80000, wolseDep: 10000, wolseMon: 290, cash: 55000, rate: 4.3 },
    { label: "소형 4억", buy: 40000, jeonse: 26000, wolseDep: 2000, wolseMon: 90, cash: 12000, rate: 4.2 }
  ];

  var GROWTH_SCENARIOS = [
    { label: "하락 -1%", val: -1.0 },
    { label: "보합 0%", val: 0.0 },
    { label: "물가 +2.5%", val: 2.5 },
    { label: "상승 +4.5%", val: 4.5 },
    { label: "강세 +6.5%", val: 6.5 }
  ];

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

  function formatSignedMan(man) {
    var n = Math.round(Number(man) || 0);
    if (n > 0) return "+" + formatMan(n);
    return formatMan(n);
  }

  function calcBrokerFeeMan(priceMan) {
    var p = Math.max(0, Number(priceMan) || 0);
    var uk = p / 10000;
    var rate = 0.0044;
    if (uk >= 15) rate = 0.0077;
    else if (uk >= 12) rate = 0.0066;
    else if (uk >= 9) rate = 0.0055;
    return Math.round(p * rate);
  }

  function calcClosingCostMan(priceMan) {
    var p = Math.max(0, Number(priceMan) || 0);
    var uk = p / 10000;
    var acqRate = 0.011;
    if (uk > 9) acqRate = 0.033;
    else if (uk > 6) acqRate = (((uk * 2) / 3 - 3) / 100) * 1.1;
    var acqTax = Math.round(p * acqRate);
    var broker = calcBrokerFeeMan(p);
    var misc = 350;
    return { acqTax: acqTax, broker: broker, misc: misc, total: acqTax + broker + misc };
  }

  function calcMonthlyPmt(loanMan, annualRatePct, years) {
    var p = Math.max(0, Number(loanMan) || 0);
    if (p <= 0) return 0;
    var r = (Number(annualRatePct) / 100) / 12;
    var n = (Number(years) || 30) * 12;
    if (r <= 0) return p / n;
    var f = Math.pow(1 + r, n);
    return (p * r * f) / (f - 1);
  }

  function maxLoanFromMonthly(monthlyCapMan, annualRatePct, years) {
    var cap = Math.max(0, Number(monthlyCapMan) || 0);
    if (cap <= 0) return 0;
    var r = (Number(annualRatePct) / 100) / 12;
    var n = (Number(years) || 30) * 12;
    if (r <= 0) return cap * n;
    var f = Math.pow(1 + r, n);
    return (cap * (f - 1)) / (r * f);
  }

  function estMonthlyNetMan(annualGrossMan) {
    var g = Math.max(0, Number(annualGrossMan) || 0);
    var eff = g <= 5000 ? 0.87 : (g <= 9000 ? 0.83 : (g <= 14000 ? 0.79 : 0.75));
    return Math.round((g * eff) / 12);
  }

  /* 1세대 1주택(비과세 충족 가정) 12억 초과분 양도세 안분 추산 (만원) */
  function calcOneHomeCapGainTaxMan(sellPriceMan, buyPriceMan, holdYears, liveYears) {
    var sell = Math.max(0, Number(sellPriceMan) || 0);
    var buy = Math.max(0, Number(buyPriceMan) || 0);
    var gain = Math.max(0, sell - buy - calcBrokerFeeMan(sell) - calcBrokerFeeMan(buy));
    if (sell <= 120000 || gain <= 0) {
      return { taxableGain: 0, lthdPct: 0, taxMan: 0, exempt: true };
    }
    var overRatio = (sell - 120000) / sell;
    var taxableRaw = gain * overRatio;
    var hY = Math.max(0, Math.min(10, Math.floor(Number(holdYears) || 0)));
    var lY = Math.max(0, Math.min(10, Math.floor(Number(liveYears) || 0)));
    // 1세대 1주택 장특공제: 보유 3년 이상 연 4%(최대 40%) + 거주 2년 이상 연 4%(최대 40%)
    var holdDed = hY >= 3 ? hY * 4 : 0;
    var liveDed = lY >= 2 ? lY * 4 : 0;
    var lthdPct = Math.min(80, holdDed + liveDed);
    var taxBase = Math.max(0, taxableRaw * (1 - lthdPct / 100) - 250);
    // 2026 종합소득/양도세 기본 누진세율표 (만원)
    var national = 0;
    if (taxBase <= 1400) national = taxBase * 0.06;
    else if (taxBase <= 5000) national = taxBase * 0.15 - 126;
    else if (taxBase <= 8800) national = taxBase * 0.24 - 576;
    else if (taxBase <= 15000) national = taxBase * 0.35 - 1544;
    else if (taxBase <= 30000) national = taxBase * 0.38 - 1994;
    else if (taxBase <= 50000) national = taxBase * 0.40 - 2594;
    else if (taxBase <= 100000) national = taxBase * 0.42 - 3594;
    else national = taxBase * 0.45 - 6594;
    var totalTax = Math.max(0, Math.round(national * 1.1)); // 지방소득세 10% 포함
    return {
      taxableGain: Math.round(taxableRaw),
      lthdPct: lthdPct,
      taxMan: totalTax,
      exempt: false
    };
  }

  /* 3대 경로(매수 vs 전세 vs 월세) 동일 월예산 기회비용 시뮬레이터 */
  function simulateBuyVsRent(cfg) {
    var years = Math.max(1, Math.min(15, Math.round(Number(cfg.years) || 5)));
    var months = years * 12;
    var buyPrice = Math.max(5000, Number(cfg.buyPrice) || 90000);
    var jeonseDeposit = Math.max(1000, Number(cfg.jeonseDeposit) || 52000);
    var wolseDep = Math.max(0, Number(cfg.wolseDep) || 5000);
    var wolseMon = Math.max(10, Number(cfg.wolseMon) || 180);
    var cash = Math.max(1000, Number(cfg.cash) || 30000);
    var mortRate = Math.max(0, Number(cfg.mortRate) || 4.2);
    var jeonseRate = Math.max(0, Number(cfg.jeonseRate) || 3.9);
    var invRate = Math.max(0, Number(cfg.invRate) || 5.0);
    var houseGrowth = Number(cfg.houseGrowth);
    if (isNaN(houseGrowth)) houseGrowth = 2.5;

    var closing = calcClosingCostMan(buyPrice);
    var buyLoan = Math.max(0, buyPrice + closing.total - cash);
    var buySideCash = Math.max(0, cash - (buyPrice + closing.total));
    var buyMonthlyPmt = calcMonthlyPmt(buyLoan, mortRate, 30);

    var jeonseLoan = Math.max(0, jeonseDeposit - cash);
    var jeonseSideCash = Math.max(0, cash - jeonseDeposit);
    var jeonseMonthlyInt = jeonseLoan * ((jeonseRate + 0.12) / 100) / 12;

    var wolseSideCash = Math.max(0, cash - wolseDep);
    var wolseExtraLoan = Math.max(0, wolseDep - cash);
    var wolseBaseOut = wolseMon + wolseExtraLoan * (jeonseRate / 100) / 12;

    var rMort = (mortRate / 100) / 12;
    var rInv = (invRate / 100) / 12;
    var rHouse = Math.pow(1 + houseGrowth / 100, 1 / 12) - 1;

    var remLoan = buyLoan;
    var houseVal = buyPrice;
    var buyInv = buySideCash;
    var jeonseInv = jeonseSideCash;
    var wolseInv = wolseSideCash;

    var buyIntSum = 0;
    var buyTaxSum = 0;
    var jeonseCostSum = 0;
    var wolseCostSum = 0;

    var series = [{ year: 0, buy: cash - closing.total, jeonse: cash, wolse: cash }];

    for (var m = 1; m <= months; m++) {
      houseVal = houseVal * (1 + rHouse);
      var mInterest = remLoan * rMort;
      var mPrincipal = Math.min(remLoan, Math.max(0, buyMonthlyPmt - mInterest));
      remLoan = Math.max(0, remLoan - mPrincipal);
      var mPropTax = (houseVal * 0.0018) / 12;
      buyIntSum += mInterest;
      buyTaxSum += mPropTax;

      var buyOut = (mPrincipal + mInterest) + mPropTax;
      // 2년마다 전세/월세 갱신 소폭 반영 (연 1.5% 가정)
      var rentStep = Math.pow(1.03, Math.floor((m - 1) / 24));
      var jeonseOut = jeonseMonthlyInt * rentStep;
      var wolseOut = wolseBaseOut * rentStep;

      jeonseCostSum += jeonseOut;
      wolseCostSum += wolseOut;

      // 동일 월주거예산 기준(3경로 중 최대 월지출 기준)으로 남는 월현금은 복리 투자
      var maxOut = Math.max(buyOut, jeonseOut, wolseOut);
      buyInv = buyInv * (1 + rInv) + Math.max(0, maxOut - buyOut);
      jeonseInv = jeonseInv * (1 + rInv) + Math.max(0, maxOut - jeonseOut);
      wolseInv = wolseInv * (1 + rInv) + Math.max(0, maxOut - wolseOut);

      if (m % 12 === 0) {
        var yr = m / 12;
        var sellFee = calcBrokerFeeMan(houseVal);
        var buyNW = houseVal - remLoan + buyInv - sellFee;
        var jeonseNW = jeonseDeposit - jeonseLoan + jeonseInv;
        var wolseNW = wolseDep - wolseExtraLoan + wolseInv;
        series.push({
          year: yr,
          buy: Math.round(buyNW),
          jeonse: Math.round(jeonseNW),
          wolse: Math.round(wolseNW)
        });
      }
    }

    var last = series[series.length - 1];
    var ranked = [
      { key: "buy", label: "지금 매수", nw: last.buy, monthlyOut: Math.round(buyMonthlyPmt + (buyPrice * 0.0018) / 12) },
      { key: "jeonse", label: "전세 + 차액 투자", nw: last.jeonse, monthlyOut: Math.round(jeonseMonthlyInt) },
      { key: "wolse", label: "월세 + 보증금 투자", nw: last.wolse, monthlyOut: Math.round(wolseBaseOut) }
    ].sort(function (a, b) { return b.nw - a.nw; });

    return {
      years: years,
      closing: closing,
      buyLoan: Math.round(buyLoan),
      buyLtvPct: Math.round((buyLoan / buyPrice) * 1000) / 10,
      jeonseLoan: Math.round(jeonseLoan),
      finalHouseVal: Math.round(houseVal),
      remLoan: Math.round(remLoan),
      buyIntSum: Math.round(buyIntSum),
      buyTaxSum: Math.round(buyTaxSum),
      jeonseCostSum: Math.round(jeonseCostSum),
      wolseCostSum: Math.round(wolseCostSum),
      buyMonthlyOut: Math.round(buyMonthlyPmt + (buyPrice * 0.0018) / 12),
      jeonseMonthlyOut: Math.round(jeonseMonthlyInt),
      wolseMonthlyOut: Math.round(wolseBaseOut),
      series: series,
      last: last,
      winner: ranked[0],
      runnerUp: ranked[1],
      gapMan: ranked[0].nw - ranked[1].nw
    };
  }

  /* 매수가 전세를 이기는 최소 연 집값 상승률(손익분기점 %) 이진 탐색 */
  function calcBreakevenGrowthPct(cfg) {
    var lo = -6.0;
    var hi = 14.0;
    for (var i = 0; i < 20; i++) {
      var mid = (lo + hi) / 2;
      var sim = simulateBuyVsRent(Object.assign({}, cfg, { houseGrowth: mid }));
      if (sim.last.buy >= sim.last.jeonse) hi = mid;
      else lo = mid;
    }
    return Math.round(((lo + hi) / 2) * 10) / 10;
  }

  /* 3라인 SVG 누적 순자산 추이 그래프 */
  function buildSvgChart(series) {
    var W = 680;
    var H = 230;
    var padL = 62;
    var padR = 24;
    var padT = 18;
    var padB = 30;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;

    var vals = [];
    series.forEach(function (d) { vals.push(d.buy, d.jeonse, d.wolse); });
    var minV = Math.min.apply(null, vals);
    var maxV = Math.max.apply(null, vals);
    if (maxV - minV < 2000) {
      minV -= 1000;
      maxV += 1000;
    } else {
      var pad = (maxV - minV) * 0.1;
      minV -= pad;
      maxV += pad;
    }

    var n = Math.max(1, series.length - 1);
    function xOf(i) { return padL + (plotW * i) / n; }
    function yOf(v) { return padT + plotH * (1 - (v - minV) / (maxV - minV)); }

    function pathFor(key) {
      return series.map(function (d, i) {
        return (i === 0 ? "M" : "L") + xOf(i).toFixed(1) + "," + yOf(d[key]).toFixed(1);
      }).join(" ");
    }

    var gridLines = "";
    for (var g = 0; g <= 3; g++) {
      var gv = minV + ((maxV - minV) * g) / 3;
      var gy = yOf(gv);
      gridLines += '<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="#eef1f5" stroke-width="1" />';
      gridLines += '<text x="' + (padL - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" fill="#6b7684" font-size="11">' + escHtml(formatMan(gv)) + "</text>";
    }

    var xLabels = series.map(function (d, i) {
      if (series.length > 7 && i % 2 === 1 && i !== series.length - 1) return "";
      return '<text x="' + xOf(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="#6b7684" font-size="11">' + (d.year === 0 ? "현재" : d.year + "년") + "</text>";
    }).join("");

    var last = series[series.length - 1];
    var lx = xOf(series.length - 1).toFixed(1);

    return (
      '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" style="display:block;max-height:240px;" role="img" aria-label="매수 전세 월세 누적 순자산 추이 그래프">' +
        gridLines +
        xLabels +
        '<path d="' + pathFor("wolse") + '" fill="none" stroke="#f97316" stroke-width="2.6" stroke-dasharray="5 3" />' +
        '<path d="' + pathFor("jeonse") + '" fill="none" stroke="#059669" stroke-width="2.8" />' +
        '<path d="' + pathFor("buy") + '" fill="none" stroke="#3182f6" stroke-width="3.2" />' +
        '<circle cx="' + lx + '" cy="' + yOf(last.buy).toFixed(1) + '" r="4.8" fill="#3182f6" />' +
        '<circle cx="' + lx + '" cy="' + yOf(last.jeonse).toFixed(1) + '" r="4.5" fill="#059669" />' +
        '<circle cx="' + lx + '" cy="' + yOf(last.wolse).toFixed(1) + '" r="4.2" fill="#f97316" />' +
      "</svg>"
    );
  }

  /* 날짜 유틸 (일시적 2주택 1·2·3 법정 타임라인) */
  function addYearsIso(isoDate, years) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
    var parts = isoDate.split("-").map(Number);
    var d = new Date(parts[0] + years, parts[1] - 1, parts[2]);
    if (isNaN(d.getTime())) return null;
    var mm = String(d.getMonth() + 1).padStart(2, "0");
    var dd = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + mm + "-" + dd;
  }

  function diffDaysIso(fromIso, toIso) {
    if (!fromIso || !toIso) return null;
    var a = new Date(fromIso + "T00:00:00");
    var b = new Date(toIso + "T00:00:00");
    if (isNaN(a.getTime()) || isNaN(b.getTime())) return null;
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }

  async function ensureSearchIndex() {
    if (searchItemsCache) return searchItemsCache;
    try {
      var resp = await fetch("./real_trades_kr/search_index.json");
      if (!resp.ok) return [];
      var data = await resp.json();
      var raw = Array.isArray(data.items) ? data.items : [];
      searchItemsCache = raw.map(function (row) {
        if (Array.isArray(row)) {
          return {
            apt: row[0] || "",
            dong: row[1] || "",
            lawd_cd: row[2] || "",
            sigungu_name: row[3] || "",
            last_price_man: Number(row[4] || 0),
            type: row[5] || "apt"
          };
        }
        return row;
      });
      return searchItemsCache;
    } catch (e) {
      return [];
    }
  }

  /* 선택한 아파트의 시군구 샤드에서 최근 전세 실거래가 조회 (없으면 null) */
  async function fetchRealJeonseMan(lawdCd, aptName) {
    if (!lawdCd || !aptName) return null;
    try {
      var shard = shardCache[lawdCd];
      if (!shard) {
        var resp = await fetch("./real_trades_kr/sigungu/" + encodeURIComponent(lawdCd) + ".json");
        if (!resp.ok) return null;
        shard = await resp.json();
        shardCache[lawdCd] = shard;
      }
      var list = Array.isArray(shard.complexes) ? shard.complexes : [];
      var hit = list.find(function (c) { return c.apt === aptName; });
      if (!hit) return null;
      if (hit.last_jeonse_man && Number(hit.last_jeonse_man) > 0) return Math.round(Number(hit.last_jeonse_man));
      if (Array.isArray(hit.rents) && hit.rents.length) {
        var jOnly = hit.rents.filter(function (r) { return Number(r.monthly_man || r.m || 0) === 0 && Number(r.deposit_man || r.d || 0) > 0; });
        if (jOnly.length) return Math.round(Number(jOnly[0].deposit_man || jOnly[0].d));
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  function readPortfolioSnapshot() {
    try {
      var raw = global.localStorage.getItem(PORTFOLIO_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr) || !arr.length) return null;
      var cash = 0;
      var liquid = 0;
      var debt = 0;
      var reItems = [];
      arr.forEach(function (it) {
        var val = Number(it.value_man || it.amount_man || 0);
        if (it.cat === "cash") { cash += val; liquid += val; }
        else if (it.cat === "stock" || it.cat === "crypto") { liquid += val; }
        else if (it.cat === "debt") { debt += Math.abs(val); }
        else if (it.cat === "re") { reItems.push(it); }
      });
      var mainRe = reItems.sort(function (a, b) {
        return Number(b.value_man || b.amount_man || 0) - Number(a.value_man || a.amount_man || 0);
      })[0] || null;
      return {
        cashMan: Math.round(cash),
        liquidMan: Math.round(liquid),
        debtMan: Math.round(debt),
        mainRe: mainRe
      };
    } catch (e) {
      return null;
    }
  }

  function mount(containerEl) {
    var root = typeof containerEl === "string" ? document.querySelector(containerEl) : containerEl;
    if (!root) return;

    var params = new URLSearchParams(global.location.search || "");
    var initialMode = params.get("mode") === "tradeup" ? "tradeup" : "buyrent";
    var initPrice = Number(params.get("price")) || 90000;
    var initApt = params.get("apt") || "";

    var state = {
      mode: initialMode,
      // Mode 1: 매수 vs 전세 vs 월세
      aptLabel: initApt,
      aptSourceNote: initApt ? "전달된 단지 기준" : "프리셋 또는 전국 43,973개 아파트 검색",
      buyPrice: initPrice,
      jeonseDeposit: Math.round(initPrice * 0.58),
      wolseDep: 5000,
      wolseMon: 180,
      cash: 30000,
      years: 5,
      houseGrowth: 2.5,
      invRate: 5.0,
      mortRate: 4.2,
      jeonseRate: 3.9,
      // Mode 2: 1주택 갈아타기
      oldAptLabel: "",
      oldSellPrice: 75000,
      oldBuyPrice: 55000,
      oldLoan: 25000,
      oldHoldYears: 4,
      oldLiveYears: 3,
      oldAcqDate: "2022-08-15",
      newAptLabel: initApt,
      newBuyPrice: Math.max(110000, initPrice),
      newCloseDate: "2027-03-15",
      extraCash: 10000,
      incomeAnnual: 12000,
      tradeupRate: 4.2,
      toastMsg: ""
    };

    function bindAutocomplete(inputEl, listEl, onPick) {
      var timer = null;
      inputEl.addEventListener("input", function () {
        var q = inputEl.value.trim();
        clearTimeout(timer);
        if (q.length < 2) {
          listEl.classList.remove("is-open");
          listEl.innerHTML = "";
          return;
        }
        timer = setTimeout(async function () {
          var items = await ensureSearchIndex();
          var qLow = q.toLowerCase();
          var hits = [];
          for (var i = 0; i < items.length && hits.length < 12; i++) {
            var it = items[i];
            var hay = ((it.apt || "") + " " + (it.dong || "") + " " + (it.sigungu_name || "")).toLowerCase();
            if (hay.indexOf(qLow) >= 0) hits.push(it);
          }
          if (!hits.length) {
            listEl.innerHTML = '<div class="vtr-suggest-item"><span>일치하는 단지가 없습니다.</span></div>';
            listEl.classList.add("is-open");
            return;
          }
          listEl.innerHTML = hits.map(function (h, idx) {
            var p = Number(h.last_price_man || h.price_man || 0);
            return (
              '<button type="button" class="vtr-suggest-item" data-idx="' + idx + '">' +
                '<span><strong>' + escHtml(h.apt) + '</strong><span class="vtr-suggest-meta">' + escHtml((h.sigungu_name || "") + " " + (h.dong || "")) + "</span></span>" +
                '<span class="vtr-suggest-price">' + escHtml(formatMan(p)) + "</span>" +
              "</button>"
            );
          }).join("");
          listEl.classList.add("is-open");
          Array.prototype.forEach.call(listEl.querySelectorAll(".vtr-suggest-item[data-idx]"), function (btn) {
            btn.addEventListener("click", function () {
              var picked = hits[Number(btn.getAttribute("data-idx"))];
              listEl.classList.remove("is-open");
              if (picked) onPick(picked);
            });
          });
        }, 120);
      });
      document.addEventListener("click", function (ev) {
        if (!listEl.contains(ev.target) && ev.target !== inputEl) {
          listEl.classList.remove("is-open");
        }
      });
    }

    function render() {
      var html =
        '<div class="vtr-root">' +
          '<section class="vtr-hero">' +
            '<div class="vtr-hero-top">' +
              '<div>' +
                '<span class="vtr-kicker">VALUS 고유 의사결정 엔진 · 전국 43,973 실거래 연동 · 0원 로컬 연산</span>' +
                '<h1>지금 살까, 전세 살까? · 내 집 갈아타도 될까?</h1>' +
                '<p class="vtr-hero-sub">같은 월 예산으로 5년 뒤 내 통장에 남는 순자산을 비교하고, 1주택 갈아타기 자금과 일시적 2주택 1·2·3 비과세 날짜까지 1초 만에 판정합니다.</p>' +
              '</div>' +
              '<div class="vtr-hero-actions">' +
                '<button type="button" class="vtr-btn vtr-btn-ghost" id="vtrLoadPortfolioBtn">내 순자산 포트폴리오 불러오기</button>' +
              '</div>' +
            '</div>' +
            '<div class="vtr-mode-tabs" role="tablist">' +
              '<button type="button" role="tab" aria-selected="' + (state.mode === "buyrent") + '" class="vtr-mode-tab ' + (state.mode === "buyrent" ? "is-active" : "") + '" data-mode="buyrent">매수 vs 전세 vs 월세 5년 승부</button>' +
              '<button type="button" role="tab" aria-selected="' + (state.mode === "tradeup") + '" class="vtr-mode-tab ' + (state.mode === "tradeup" ? "is-active" : "") + '" data-mode="tradeup">1주택 갈아타기 &amp; 1·2·3 비과세</button>' +
            '</div>' +
            (state.toastMsg ? '<div class="vtr-toast" style="color:#86efac;">' + escHtml(state.toastMsg) + "</div>" : "") +
          "</section>";

      if (state.mode === "buyrent") {
        html += renderBuyRentSection();
      } else {
        html += renderTradeupSection();
      }

      html +=
        '<div class="vtr-disclaimer">' +
          '※ 본 판정기는 국토부 실거래 DB와 입력하신 가정(집값 상승률·투자수익률·금리·2026 지방세법/소득세법 일반 요건)을 브라우저 안에서만 계산하는 참고용 시뮬레이션입니다(서버 전송 0바이트 · 특정 매물/종목 매수 권유 아님). 실제 계약·세무 신고 전 관할 지자체·세무사 확인을 권장합니다.' +
        "</div>" +
        "</div>";

      root.innerHTML = html;
      bindEvents();
    }

    function renderBuyRentSection() {
      var sim = simulateBuyVsRent(state);
      var breakeven = calcBreakevenGrowthPct(state);
      var winnerTone = sim.winner.key === "buy" ? "" : "is-good";
      var ltvWarn = sim.buyLtvPct > 70 ? " (주의: LTV " + sim.buyLtvPct + "%로 70% 초과 — 현금 보강 필요)" : " (LTV " + sim.buyLtvPct + "%)";

      return (
        '<div class="vtr-layout">' +
          '<aside class="vtr-card">' +
            '<h2 class="vtr-card-title"><span>1. 단지·자금 조건 설정</span><span class="vtr-badge vtr-badge-blue">' + state.years + '년 기준</span></h2>' +
            '<div class="vtr-presets">' +
              BUY_RENT_PRESETS.map(function (p, i) {
                return '<button type="button" class="vtr-chip" data-preset="' + i + '">' + escHtml(p.label) + "</button>";
              }).join("") +
            "</div>" +
            '<div class="vtr-search-wrap">' +
              '<label class="vtr-label" for="vtrAptSearch"><span>전국 43,973개 아파트 자동 불러오기</span><span class="vtr-label-val">' + escHtml(state.aptLabel || "직접 입력") + "</span></label>" +
              '<input id="vtrAptSearch" class="vtr-input" type="text" placeholder="단지명 또는 동 검색 (예: 래미안, 마포, 광교)" value="' + escHtml(state.aptLabel) + '" autocomplete="off" />' +
              '<div id="vtrAptSuggest" class="vtr-suggest"></div>' +
              '<div style="font-size:0.74rem;color:#6b7684;margin-top:4px;">' + escHtml(state.aptSourceNote) + "</div>" +
            "</div>" +
            '<div class="vtr-grid-2">' +
              '<div><label class="vtr-label" for="vtrBuyPrice"><span>매매가(만원)</span><span class="vtr-label-val">' + escHtml(formatMan(state.buyPrice)) + '</span></label><input id="vtrBuyPrice" class="vtr-input" type="number" step="500" value="' + state.buyPrice + '" /></div>' +
              '<div><label class="vtr-label" for="vtrJeonse"><span>전세가(만원)</span><span class="vtr-label-val">' + escHtml(formatMan(state.jeonseDeposit)) + '</span></label><input id="vtrJeonse" class="vtr-input" type="number" step="500" value="' + state.jeonseDeposit + '" /></div>' +
            "</div>" +
            '<div class="vtr-grid-2">' +
              '<div><label class="vtr-label" for="vtrWolseDep"><span>월세 보증금(만)</span><span class="vtr-label-val">' + escHtml(formatMan(state.wolseDep)) + '</span></label><input id="vtrWolseDep" class="vtr-input" type="number" step="500" value="' + state.wolseDep + '" /></div>' +
              '<div><label class="vtr-label" for="vtrWolseMon"><span>월세(만원/월)</span><span class="vtr-label-val">' + state.wolseMon + '만</span></label><input id="vtrWolseMon" class="vtr-input" type="number" step="5" value="' + state.wolseMon + '" /></div>' +
            "</div>" +
            '<div class="vtr-grid-2">' +
              '<div><label class="vtr-label" for="vtrCash"><span>보유 순현금(만원)</span><span class="vtr-label-val">' + escHtml(formatMan(state.cash)) + '</span></label><input id="vtrCash" class="vtr-input" type="number" step="500" value="' + state.cash + '" /></div>' +
              '<div><label class="vtr-label" for="vtrYears"><span>비교 기간</span><span class="vtr-label-val">' + state.years + '년</span></label>' +
                '<select id="vtrYears" class="vtr-select">' +
                  '<option value="3"' + (state.years === 3 ? " selected" : "") + '>3년 (단기)</option>' +
                  '<option value="5"' + (state.years === 5 ? " selected" : "") + '>5년 (표준)</option>' +
                  '<option value="10"' + (state.years === 10 ? " selected" : "") + '>10년 (장기)</option>' +
                "</select></div>" +
            "</div>" +
            '<div class="vtr-field">' +
              '<label class="vtr-label" for="vtrHouseGrowth"><span>연 집값 상승률 시나리오</span><span class="vtr-label-val">' + (state.houseGrowth >= 0 ? "+" : "") + state.houseGrowth.toFixed(1) + "%/년</span></label>" +
              '<div class="vtr-presets" style="margin-bottom:6px;">' +
                GROWTH_SCENARIOS.map(function (g) {
                  var act = Math.abs(state.houseGrowth - g.val) < 0.05 ? " is-active" : "";
                  return '<button type="button" class="vtr-chip' + act + '" data-growth="' + g.val + '">' + escHtml(g.label) + "</button>";
                }).join("") +
              "</div>" +
              '<input id="vtrHouseGrowth" class="vtr-range" type="range" min="-3" max="8" step="0.5" value="' + state.houseGrowth + '" />' +
            "</div>" +
            '<div class="vtr-grid-2">' +
              '<div><label class="vtr-label" for="vtrInvRate"><span>차액 투자수익률(%)</span><span class="vtr-label-val">' + state.invRate.toFixed(1) + '%</span></label><input id="vtrInvRate" class="vtr-input" type="number" step="0.5" min="0" max="15" value="' + state.invRate + '" /></div>' +
              '<div><label class="vtr-label" for="vtrMortRate"><span>주담대 금리(%)</span><span class="vtr-label-val">' + state.mortRate.toFixed(1) + '%</span></label><input id="vtrMortRate" class="vtr-input" type="number" step="0.1" min="1" max="10" value="' + state.mortRate + '" /></div>' +
            "</div>" +
            '<div class="vtr-field">' +
              '<label class="vtr-label" for="vtrJeonseRate"><span>전세대출 금리(%)</span><span class="vtr-label-val">' + state.jeonseRate.toFixed(1) + '%</span></label>' +
              '<input id="vtrJeonseRate" class="vtr-input" type="number" step="0.1" min="1" max="10" value="' + state.jeonseRate + '" />' +
            "</div>" +
          "</aside>" +
          '<section>' +
            '<div class="vtr-verdict ' + winnerTone + '">' +
              '<span class="vtr-badge ' + (sim.winner.key === "buy" ? "vtr-badge-blue" : "vtr-badge-green") + '">' + state.years + '년 뒤 1초 승부 판정</span>' +
              '<div class="vtr-verdict-main">「' + escHtml(sim.winner.label) + '」이 2위보다 ' + escHtml(formatMan(sim.gapMan)) + " 더 유리해요</div>" +
              '<p class="vtr-verdict-sub">현재 조건(연 집값 ' + (state.houseGrowth >= 0 ? "+" : "") + state.houseGrowth.toFixed(1) + '% · 여유자금 투자 연 ' + state.invRate.toFixed(1) + '%)에서 <strong>집값이 연 ' + (breakeven >= 0 ? "+" : "") + breakeven.toFixed(1) + '% 이상</strong> 오르면 매수가 전세를 추월합니다. 매수 시 필요 주담대는 <strong>' + escHtml(formatMan(sim.buyLoan)) + "</strong>" + escHtml(ltvWarn) + "입니다.</p>" +
            "</div>" +
            '<div class="vtr-kpi-grid">' +
              '<div class="vtr-kpi ' + (sim.winner.key === "buy" ? "is-winner" : "") + '">' +
                '<div class="vtr-kpi-label"><span>지금 매수</span>' + (sim.winner.key === "buy" ? '<span class="vtr-badge vtr-badge-blue">1위</span>' : "") + "</div>" +
                '<div class="vtr-kpi-num">' + escHtml(formatMan(sim.last.buy)) + "</div>" +
                '<div class="vtr-kpi-note">월 지출 ' + escHtml(formatMan(sim.buyMonthlyOut)) + ' · 초기매몰 ' + escHtml(formatMan(sim.closing.total)) + "</div>" +
              "</div>" +
              '<div class="vtr-kpi ' + (sim.winner.key === "jeonse" ? "is-winner" : "") + '">' +
                '<div class="vtr-kpi-label"><span>전세 + 투자</span>' + (sim.winner.key === "jeonse" ? '<span class="vtr-badge vtr-badge-green">1위</span>' : "") + "</div>" +
                '<div class="vtr-kpi-num">' + escHtml(formatMan(sim.last.jeonse)) + "</div>" +
                '<div class="vtr-kpi-note">월 이자 ' + escHtml(formatMan(sim.jeonseMonthlyOut)) + ' · 전세대출 ' + escHtml(formatMan(sim.jeonseLoan)) + "</div>" +
              "</div>" +
              '<div class="vtr-kpi ' + (sim.winner.key === "wolse" ? "is-winner" : "") + '">' +
                '<div class="vtr-kpi-label"><span>월세 + 투자</span>' + (sim.winner.key === "wolse" ? '<span class="vtr-badge vtr-badge-amber">1위</span>' : "") + "</div>" +
                '<div class="vtr-kpi-num">' + escHtml(formatMan(sim.last.wolse)) + "</div>" +
                '<div class="vtr-kpi-note">월 지출 ' + escHtml(formatMan(sim.wolseMonthlyOut)) + ' · 누적 월세 ' + escHtml(formatMan(sim.wolseCostSum)) + "</div>" +
              "</div>" +
            "</div>" +
            '<div class="vtr-chart-box">' +
              '<div class="vtr-chart-head">' +
                '<strong style="font-size:0.94rem;">' + state.years + '년 누적 순자산 추이 (동일 월예산 기회비용 반영)</strong>' +
                '<div class="vtr-legend">' +
                  '<span><i class="vtr-dot" style="background:#3182f6;"></i>매수</span>' +
                  '<span><i class="vtr-dot" style="background:#059669;"></i>전세</span>' +
                  '<span><i class="vtr-dot" style="background:#f97316;"></i>월세</span>' +
                "</div>" +
              "</div>" +
              buildSvgChart(sim.series) +
            "</div>" +
            '<div class="vtr-card">' +
              '<h3 class="vtr-card-title"><span>투명 항목별 비용·자산 분해표</span><span style="font-size:0.76rem;color:#6b7684;">단위: 만원/억</span></h3>' +
              '<div class="vtr-table-wrap">' +
                '<table class="vtr-table">' +
                  '<thead><tr><th>비교 항목</th><th class="num">지금 매수</th><th class="num">전세 + 투자</th><th class="num">월세 + 투자</th></tr></thead>' +
                  '<tbody>' +
                    '<tr><td>필요 대출 원금</td><td class="num">' + escHtml(formatMan(sim.buyLoan)) + '</td><td class="num">' + escHtml(formatMan(sim.jeonseLoan)) + '</td><td class="num">0원</td></tr>' +
                    '<tr><td>초기 매몰비용 (취득세·복비·이사)</td><td class="num">' + escHtml(formatMan(sim.closing.total)) + '</td><td class="num">0원</td><td class="num">0원</td></tr>' +
                    '<tr><td>월 주거 지출 (원리금·이자·월세)</td><td class="num">' + escHtml(formatMan(sim.buyMonthlyOut)) + '/월</td><td class="num">' + escHtml(formatMan(sim.jeonseMonthlyOut)) + '/월</td><td class="num">' + escHtml(formatMan(sim.wolseMonthlyOut)) + '/월</td></tr>' +
                    '<tr><td>' + state.years + '년 누적 소멸비용 (이자·세금·월세)</td><td class="num">' + escHtml(formatMan(sim.buyIntSum + sim.buyTaxSum + sim.closing.total)) + '</td><td class="num">' + escHtml(formatMan(sim.jeonseCostSum)) + '</td><td class="num">' + escHtml(formatMan(sim.wolseCostSum)) + '</td></tr>' +
                    '<tr><td>' + state.years + '년 뒤 예상 주택가치</td><td class="num">' + escHtml(formatMan(sim.finalHouseVal)) + '</td><td class="num">-</td><td class="num">-</td></tr>' +
                    '<tr class="is-total"><td>' + state.years + '년 뒤 최종 순자산</td><td class="num" style="color:#1b64da;">' + escHtml(formatMan(sim.last.buy)) + '</td><td class="num" style="color:#059669;">' + escHtml(formatMan(sim.last.jeonse)) + '</td><td class="num" style="color:#ea580c;">' + escHtml(formatMan(sim.last.wolse)) + "</td></tr>" +
                  "</tbody>" +
                "</table>" +
              "</div>" +
              '<div class="vtr-footer-links">' +
                '<a class="vtr-link-pill" href="./budget-finder.html">내 예산으로 전국 집 역탐색 →</a>' +
                '<a class="vtr-link-pill" href="./compare-rankings.html">후보 단지 1:1 겹쳐보기 →</a>' +
                '<a class="vtr-link-pill" href="./nationwide-trades.html">전국 43,973 실거래 조회 →</a>' +
              "</div>" +
            "</div>" +
          "</section>" +
        "</div>"
      );
    }

    function renderTradeupSection() {
      var sellBroker = calcBrokerFeeMan(state.oldSellPrice);
      var capTax = calcOneHomeCapGainTaxMan(state.oldSellPrice, state.oldBuyPrice, state.oldHoldYears, state.oldLiveYears);
      var netProceeds = Math.max(0, state.oldSellPrice - state.oldLoan - sellBroker - capTax.taxMan);

      var newClosing = calcClosingCostMan(state.newBuyPrice);
      var totalNewNeed = state.newBuyPrice + newClosing.total;
      var totalEquity = netProceeds + state.extraCash;
      var neededNewLoan = Math.max(0, totalNewNeed - totalEquity);
      var surplusCash = Math.max(0, totalEquity - totalNewNeed);

      // 2026 스트레스 DSR 3단계 (+1.5%p) & 세후 월급 숨통 판정
      var stressRate = state.tradeupRate + 1.5;
      var maxLoanDsr = Math.floor(maxLoanFromMonthly((state.incomeAnnual * 0.40) / 12, stressRate, 30));
      var maxLoanLtv = Math.floor(state.newBuyPrice * 0.70);
      var maxAllowedLoan = Math.min(maxLoanDsr, maxLoanLtv);
      var monthlyNet = estMonthlyNetMan(state.incomeAnnual);
      var newMonthlyPmt = Math.round(calcMonthlyPmt(neededNewLoan, state.tradeupRate, 30));
      var pmtRatio = monthlyNet > 0 ? Math.round((newMonthlyPmt / monthlyNet) * 1000) / 10 : 0;
      var leftoverMonthly = monthlyNet - newMonthlyPmt;

      var dsrPass = neededNewLoan <= maxAllowedLoan;
      var statusCls = (!dsrPass || pmtRatio > 38) ? "is-warn" : (pmtRatio <= 28 ? "is-good" : "");
      var statusBadge = !dsrPass
        ? '<span class="vtr-badge vtr-badge-red">DSR·LTV 한도 초과 (' + escHtml(formatMan(neededNewLoan - maxAllowedLoan)) + ' 부족)</span>'
        : (pmtRatio <= 28
          ? '<span class="vtr-badge vtr-badge-green">여유 안전 갈아타기 (월급의 ' + pmtRatio + '%)</span>'
          : (pmtRatio <= 36
            ? '<span class="vtr-badge vtr-badge-blue">현실 적정 갈아타기 (월급의 ' + pmtRatio + '%)</span>'
            : '<span class="vtr-badge vtr-badge-amber">현금흐름 압박 구간 (월급의 ' + pmtRatio + '%)</span>'));

      // 일시적 2주택 1·2·3 법정 타임라인 계산
      var oneYearGate = addYearsIso(state.oldAcqDate, 1);
      var rule1Days = diffDaysIso(oneYearGate, state.newCloseDate);
      var rule1Pass = rule1Days != null && rule1Days >= 0;

      var rule2Pass = state.oldHoldYears >= 2;
      var sellDeadline = addYearsIso(state.newCloseDate, 3);
      var todayIso = new Date().toISOString().slice(0, 10);
      var daysToDeadline = diffDaysIso(todayIso, sellDeadline);

      return (
        '<div class="vtr-layout">' +
          '<aside class="vtr-card">' +
            '<h2 class="vtr-card-title"><span>1. 종전집 → 상급지 조건</span><span class="vtr-badge vtr-badge-blue">1·2·3 자동검증</span></h2>' +
            '<div class="vtr-search-wrap">' +
              '<label class="vtr-label" for="vtrOldSearch"><span>현재 보유 집 검색 (43,973단지)</span><span class="vtr-label-val">' + escHtml(state.oldAptLabel || "직접 입력") + "</span></label>" +
              '<input id="vtrOldSearch" class="vtr-input" type="text" placeholder="현재 보유 아파트 검색" value="' + escHtml(state.oldAptLabel) + '" autocomplete="off" />' +
              '<div id="vtrOldSuggest" class="vtr-suggest"></div>' +
            "</div>" +
            '<div class="vtr-grid-2">' +
              '<div><label class="vtr-label" for="vtrOldSell"><span>종전 매도가(만원)</span><span class="vtr-label-val">' + escHtml(formatMan(state.oldSellPrice)) + '</span></label><input id="vtrOldSell" class="vtr-input" type="number" step="500" value="' + state.oldSellPrice + '" /></div>' +
              '<div><label class="vtr-label" for="vtrOldBuy"><span>당시 취득가(만원)</span><span class="vtr-label-val">' + escHtml(formatMan(state.oldBuyPrice)) + '</span></label><input id="vtrOldBuy" class="vtr-input" type="number" step="500" value="' + state.oldBuyPrice + '" /></div>' +
            "</div>" +
            '<div class="vtr-grid-2">' +
              '<div><label class="vtr-label" for="vtrOldLoan"><span>기존 대출 잔액(만)</span><span class="vtr-label-val">' + escHtml(formatMan(state.oldLoan)) + '</span></label><input id="vtrOldLoan" class="vtr-input" type="number" step="500" value="' + state.oldLoan + '" /></div>' +
              '<div><label class="vtr-label" for="vtrOldAcqDate"><span>종전 취득일</span></label><input id="vtrOldAcqDate" class="vtr-input" type="date" value="' + escHtml(state.oldAcqDate) + '" /></div>' +
            "</div>" +
            '<div class="vtr-grid-2">' +
              '<div><label class="vtr-label" for="vtrOldHold"><span>보유 기간(년)</span><span class="vtr-label-val">' + state.oldHoldYears + '년</span></label><input id="vtrOldHold" class="vtr-input" type="number" min="0" max="30" value="' + state.oldHoldYears + '" /></div>' +
              '<div><label class="vtr-label" for="vtrOldLive"><span>실거주 기간(년)</span><span class="vtr-label-val">' + state.oldLiveYears + '년</span></label><input id="vtrOldLive" class="vtr-input" type="number" min="0" max="30" value="' + state.oldLiveYears + '" /></div>' +
            "</div>" +
            '<hr style="border:0;border-top:1px solid #eef1f5;margin:12px 0;" />' +
            '<div class="vtr-search-wrap">' +
              '<label class="vtr-label" for="vtrNewSearch"><span>목표 상급지 검색 (43,973단지)</span><span class="vtr-label-val">' + escHtml(state.newAptLabel || "직접 입력") + "</span></label>" +
              '<input id="vtrNewSearch" class="vtr-input" type="text" placeholder="갈아탈 목표 아파트 검색" value="' + escHtml(state.newAptLabel) + '" autocomplete="off" />' +
              '<div id="vtrNewSuggest" class="vtr-suggest"></div>' +
            "</div>" +
            '<div class="vtr-grid-2">' +
              '<div><label class="vtr-label" for="vtrNewBuy"><span>신규 매수가(만원)</span><span class="vtr-label-val">' + escHtml(formatMan(state.newBuyPrice)) + '</span></label><input id="vtrNewBuy" class="vtr-input" type="number" step="500" value="' + state.newBuyPrice + '" /></div>' +
              '<div><label class="vtr-label" for="vtrNewCloseDate"><span>신규 잔금 예정일</span></label><input id="vtrNewCloseDate" class="vtr-input" type="date" value="' + escHtml(state.newCloseDate) + '" /></div>' +
            "</div>" +
            '<div class="vtr-grid-2">' +
              '<div><label class="vtr-label" for="vtrExtraCash"><span>추가 투입 현금(만)</span><span class="vtr-label-val">' + escHtml(formatMan(state.extraCash)) + '</span></label><input id="vtrExtraCash" class="vtr-input" type="number" step="500" value="' + state.extraCash + '" /></div>' +
              '<div><label class="vtr-label" for="vtrIncome"><span>부부 합산 연봉(만)</span><span class="vtr-label-val">' + escHtml(formatMan(state.incomeAnnual)) + '</span></label><input id="vtrIncome" class="vtr-input" type="number" step="500" value="' + state.incomeAnnual + '" /></div>' +
            "</div>" +
            '<div class="vtr-field">' +
              '<label class="vtr-label" for="vtrTradeupRate"><span>신규 주담대 예상 금리(%)</span><span class="vtr-label-val">' + state.tradeupRate.toFixed(1) + '%</span></label>' +
              '<input id="vtrTradeupRate" class="vtr-input" type="number" step="0.1" min="1" max="10" value="' + state.tradeupRate + '" />' +
            "</div>" +
          "</aside>" +
          '<section>' +
            '<div class="vtr-verdict ' + statusCls + '">' +
              statusBadge +
              '<div class="vtr-verdict-main">' +
                (neededNewLoan > 0
                  ? '갈아타기 시 신규 대출 ' + escHtml(formatMan(neededNewLoan)) + ' · 월 원리금 ' + escHtml(formatMan(newMonthlyPmt))
                  : '추가 대출 없이 현금 ' + escHtml(formatMan(surplusCash)) + ' 남기고 갈아타기 가능해요') +
              "</div>" +
              '<p class="vtr-verdict-sub">추정 세후 월급 약 <strong>' + escHtml(formatMan(monthlyNet)) + '</strong>에서 원리금을 내고 매달 <strong>' + escHtml(formatSignedMan(leftoverMonthly)) + '</strong> 생활비가 남습니다. 2026 스트레스 DSR 3단계(+1.5%p) + LTV 70% 기준 최대 가능 대출은 <strong>' + escHtml(formatMan(maxAllowedLoan)) + "</strong>입니다.</p>" +
            "</div>" +
            '<div class="vtr-kpi-grid">' +
              '<div class="vtr-kpi">' +
                '<div class="vtr-kpi-label"><span>매도 실수령액</span></div>' +
                '<div class="vtr-kpi-num">' + escHtml(formatMan(netProceeds)) + "</div>" +
                '<div class="vtr-kpi-note">복비 ' + escHtml(formatMan(sellBroker)) + ' · 양도세 ' + escHtml(formatMan(capTax.taxMan)) + "</div>" +
              "</div>" +
              '<div class="vtr-kpi">' +
                '<div class="vtr-kpi-label"><span>신규 매몰비용</span></div>' +
                '<div class="vtr-kpi-num" style="color:#dc2626;">' + escHtml(formatMan(newClosing.total)) + "</div>" +
                '<div class="vtr-kpi-note">취득세 ' + escHtml(formatMan(newClosing.acqTax)) + ' · 복비 ' + escHtml(formatMan(newClosing.broker)) + "</div>" +
              "</div>" +
              '<div class="vtr-kpi">' +
                '<div class="vtr-kpi-label"><span>갈아타기 총 매몰</span></div>' +
                '<div class="vtr-kpi-num">' + escHtml(formatMan(sellBroker + capTax.taxMan + newClosing.total)) + "</div>" +
                '<div class="vtr-kpi-note">세금·복비·등기·이사 합계</div>' +
              "</div>" +
            "</div>" +
            '<div class="vtr-card" style="margin-bottom:16px;">' +
              '<h3 class="vtr-card-title"><span>일시적 2주택 양도세 비과세 1·2·3 타임라인</span><span class="vtr-badge ' + (rule1Pass && rule2Pass ? "vtr-badge-green" : "vtr-badge-red") + '">' + (rule1Pass && rule2Pass ? "1·2 요건 충족" : "날짜 주의") + "</span></h3>" +
              '<div class="vtr-timeline">' +
                '<div class="vtr-step ' + (rule1Pass ? "is-pass" : "is-fail") + '">' +
                  '<div class="vtr-step-num">숫자 1 · 신규 취득 시점</div>' +
                  '<div class="vtr-step-title">' + (rule1Pass ? "통과 (1년 경과)" : "위험 (1년 미달!)") + "</div>" +
                  '<div class="vtr-step-desc">종전 취득 1년 뒤인 <strong>' + escHtml(oneYearGate || "-") + "</strong> 이후 신규 잔금을 치러야 비과세가 인정됩니다.</div>" +
                "</div>" +
                '<div class="vtr-step ' + (rule2Pass ? "is-pass" : "is-fail") + '">' +
                  '<div class="vtr-step-num">숫자 2 · 종전 보유·거주</div>' +
                  '<div class="vtr-step-title">' + (rule2Pass ? "보유 " + state.oldHoldYears + "년 충족" : "2년 보유 미달") + "</div>" +
                  '<div class="vtr-step-desc">종전집 2년 보유(취득 당시 조정대상지역이면 2년 거주) 필수. 12억 초과분 장특공제 <strong>' + capTax.lthdPct + "%</strong> 적용 추산.</div>" +
                "</div>" +
                '<div class="vtr-step is-pass">' +
                  '<div class="vtr-step-num">숫자 3 · 종전 처분 기한</div>' +
                  '<div class="vtr-step-title">' + escHtml(sellDeadline || "-") + " 까지</div>" +
                  '<div class="vtr-step-desc">신규 취득일로부터 3년 내 종전 매도 완료 필수' + (daysToDeadline != null ? " (오늘 기준 <strong>D-" + daysToDeadline + "일</strong>)" : "") + ". 하루 초과 시 비과세 배제.</div>" +
                "</div>" +
              "</div>" +
            "</div>" +
            '<div class="vtr-card">' +
              '<h3 class="vtr-card-title"><span>갈아타기 자금 흐름 명세표</span></h3>' +
              '<div class="vtr-table-wrap">' +
                '<table class="vtr-table">' +
                  '<tbody>' +
                    '<tr><td>종전 집 매도가</td><td class="num">' + escHtml(formatMan(state.oldSellPrice)) + "</td></tr>" +
                    '<tr><td>(-) 기존 대출 상환 · 매도 복비</td><td class="num">-' + escHtml(formatMan(state.oldLoan + sellBroker)) + "</td></tr>" +
                    '<tr><td>(-) 12억 초과분 양도세 추산 (' + (capTax.exempt ? "12억 이하 비과세" : "장특공제 " + capTax.lthdPct + "% 반영") + ')</td><td class="num">-' + escHtml(formatMan(capTax.taxMan)) + "</td></tr>" +
                    '<tr><td>(+) 추가 투입 현금</td><td class="num">+' + escHtml(formatMan(state.extraCash)) + "</td></tr>" +
                    '<tr class="is-total"><td>갈아타기 가용 자기자본 합계</td><td class="num" style="color:#059669;">' + escHtml(formatMan(totalEquity)) + "</td></tr>" +
                    '<tr><td>신규 매수가 + 취득세(' + escHtml(formatMan(newClosing.acqTax)) + ') + 복비·등기</td><td class="num">' + escHtml(formatMan(totalNewNeed)) + "</td></tr>" +
                    '<tr class="is-total"><td>최종 필요 신규 주담대 (최대 가능 ' + escHtml(formatMan(maxAllowedLoan)) + ')</td><td class="num" style="color:' + (dsrPass ? "#1b64da" : "#dc2626") + ';">' + escHtml(formatMan(neededNewLoan)) + "</td></tr>" +
                  "</tbody>" +
                "</table>" +
              "</div>" +
              '<div class="vtr-footer-links">' +
                '<a class="vtr-link-pill" href="./portfolio.html">내 순자산 포트폴리오 관리 →</a>' +
                '<a class="vtr-link-pill" href="./budget-finder.html">가용 자금으로 전국 집 역탐색 →</a>' +
                '<a class="vtr-link-pill" href="./cheongyak-radar.html">청약·입주물량 캘린더 보기 →</a>' +
              "</div>" +
            "</div>" +
          "</section>" +
        "</div>"
      );
    }

    function bindEvents() {
      Array.prototype.forEach.call(root.querySelectorAll(".vtr-mode-tab"), function (btn) {
        btn.addEventListener("click", function () {
          state.mode = btn.getAttribute("data-mode");
          state.toastMsg = "";
          render();
        });
      });

      var pfBtn = root.querySelector("#vtrLoadPortfolioBtn");
      if (pfBtn) {
        pfBtn.addEventListener("click", function () {
          var snap = readPortfolioSnapshot();
          if (!snap) {
            state.toastMsg = "저장된 내 순자산 데이터가 없습니다. 먼저 [내 순자산] 탭에서 자산을 등록해 보세요.";
            render();
            return;
          }
          if (state.mode === "buyrent") {
            if (snap.liquidMan > 0) state.cash = snap.liquidMan;
            state.toastMsg = "내 순자산 포트폴리오에서 가용 현금·금융자산 " + formatMan(state.cash) + "을 불러왔습니다.";
          } else {
            if (snap.mainRe) {
              state.oldAptLabel = snap.mainRe.name || "";
              state.oldSellPrice = Math.round(Number(snap.mainRe.value_man || snap.mainRe.amount_man || state.oldSellPrice));
            }
            if (snap.debtMan > 0) state.oldLoan = snap.debtMan;
            if (snap.liquidMan > 0) state.extraCash = snap.liquidMan;
            state.toastMsg = "내 순자산 포트폴리오에서 보유 집(" + formatMan(state.oldSellPrice) + ")·대출(" + formatMan(state.oldLoan) + ")·현금(" + formatMan(state.extraCash) + ")을 불러왔습니다.";
          }
          render();
        });
      }

      if (state.mode === "buyrent") {
        Array.prototype.forEach.call(root.querySelectorAll("[data-preset]"), function (chip) {
          chip.addEventListener("click", function () {
            var p = BUY_RENT_PRESETS[Number(chip.getAttribute("data-preset"))];
            if (!p) return;
            state.aptLabel = p.label;
            state.aptSourceNote = "대표 프리셋 적용";
            state.buyPrice = p.buy;
            state.jeonseDeposit = p.jeonse;
            state.wolseDep = p.wolseDep;
            state.wolseMon = p.wolseMon;
            state.cash = p.cash;
            state.mortRate = p.rate;
            render();
          });
        });

        Array.prototype.forEach.call(root.querySelectorAll("[data-growth]"), function (chip) {
          chip.addEventListener("click", function () {
            state.houseGrowth = Number(chip.getAttribute("data-growth"));
            render();
          });
        });

        var aptInput = root.querySelector("#vtrAptSearch");
        var aptSuggest = root.querySelector("#vtrAptSuggest");
        if (aptInput && aptSuggest) {
          bindAutocomplete(aptInput, aptSuggest, async function (picked) {
            var p = Math.round(Number(picked.last_price_man || picked.price_man || 0));
            state.aptLabel = picked.apt + " (" + (picked.dong || picked.sigungu_name || "") + ")";
            if (p > 0) state.buyPrice = p;
            var realJ = await fetchRealJeonseMan(picked.lawd_cd, picked.apt);
            if (realJ && realJ > 0) {
              state.jeonseDeposit = realJ;
              state.aptSourceNote = "국토부 최근 매매·전세 실거래 자동 연동 완료";
            } else if (p > 0) {
              state.jeonseDeposit = Math.round(p * 0.56);
              state.aptSourceNote = "매매 실거래 연동 · 전세가 56% 기준 자동 추정";
            }
            render();
          });
        }

        var mapNum = [
          ["#vtrBuyPrice", "buyPrice"],
          ["#vtrJeonse", "jeonseDeposit"],
          ["#vtrWolseDep", "wolseDep"],
          ["#vtrWolseMon", "wolseMon"],
          ["#vtrCash", "cash"],
          ["#vtrYears", "years"],
          ["#vtrHouseGrowth", "houseGrowth"],
          ["#vtrInvRate", "invRate"],
          ["#vtrMortRate", "mortRate"],
          ["#vtrJeonseRate", "jeonseRate"]
        ];
        mapNum.forEach(function (pair) {
          var el = root.querySelector(pair[0]);
          if (!el) return;
          el.addEventListener("change", function () {
            var v = Number(el.value);
            if (!isNaN(v)) {
              state[pair[1]] = v;
              render();
            }
          });
        });
      } else {
        var oldInput = root.querySelector("#vtrOldSearch");
        var oldSuggest = root.querySelector("#vtrOldSuggest");
        if (oldInput && oldSuggest) {
          bindAutocomplete(oldInput, oldSuggest, function (picked) {
            var p = Math.round(Number(picked.last_price_man || picked.price_man || 0));
            state.oldAptLabel = picked.apt + " (" + (picked.dong || "") + ")";
            if (p > 0) state.oldSellPrice = p;
            render();
          });
        }

        var newInput = root.querySelector("#vtrNewSearch");
        var newSuggest = root.querySelector("#vtrNewSuggest");
        if (newInput && newSuggest) {
          bindAutocomplete(newInput, newSuggest, function (picked) {
            var p = Math.round(Number(picked.last_price_man || picked.price_man || 0));
            state.newAptLabel = picked.apt + " (" + (picked.dong || "") + ")";
            if (p > 0) state.newBuyPrice = p;
            render();
          });
        }

        var mapTrade = [
          ["#vtrOldSell", "oldSellPrice", true],
          ["#vtrOldBuy", "oldBuyPrice", true],
          ["#vtrOldLoan", "oldLoan", true],
          ["#vtrOldHold", "oldHoldYears", true],
          ["#vtrOldLive", "oldLiveYears", true],
          ["#vtrOldAcqDate", "oldAcqDate", false],
          ["#vtrNewBuy", "newBuyPrice", true],
          ["#vtrNewCloseDate", "newCloseDate", false],
          ["#vtrExtraCash", "extraCash", true],
          ["#vtrIncome", "incomeAnnual", true],
          ["#vtrTradeupRate", "tradeupRate", true]
        ];
        mapTrade.forEach(function (t) {
          var el = root.querySelector(t[0]);
          if (!el) return;
          el.addEventListener("change", function () {
            if (t[2]) {
              var v = Number(el.value);
              if (!isNaN(v)) state[t[1]] = v;
            } else {
              state[t[1]] = el.value;
            }
            render();
          });
        });
      }
    }

    render();
  }

  global.ValusTradeupRent = {
    mount: mount,
    simulateBuyVsRent: simulateBuyVsRent,
    calcOneHomeCapGainTaxMan: calcOneHomeCapGainTaxMan,
    calcBreakevenGrowthPct: calcBreakevenGrowthPct
  };

  document.addEventListener("DOMContentLoaded", function () {
    var el = document.getElementById("valusTradeupRentApp");
    if (el) mount(el);
  });
})(window);

/**
 * VALUS LAB: 내 월급·자산 30초 종합 건강검진 & 연령대별 또래 순자산 백분위 진단기 (.vmc-*)
 *
 * - 토스·뱅크샐러드 페이스메이커 UX 벤치마킹 + VALUS 고유 10대 의사결정 화면 원클릭 처방 연결
 * - 0원 · 100% 브라우저 로컬 연산 (개인정보 서버 전송 0바이트) · CSP 'self' · XSS 이스케이프 100%
 */
(function (global) {
  "use strict";

  var PORTFOLIO_KEY = "valus_networth_portfolio_v1";

  /* 통계청 가계금융복지조사 연령대별 가구 순자산 분포 참고 벤치마크(만원: p25/중위/p75/상위10%) */
  var PEER_BENCHMARKS = {
    "20s": { label: "20대 (29세 이하)", p25: 1800, median: 5800, p75: 13500, p90: 25000 },
    "30e": { label: "30대 초반", p25: 5500, median: 15500, p75: 32000, p90: 56000 },
    "30l": { label: "30대 후반", p25: 11000, median: 26500, p75: 49000, p90: 85000 },
    "40s": { label: "40대", p25: 16000, median: 38000, p75: 72000, p90: 128000 },
    "50s": { label: "50대 이상", p25: 19000, median: 44000, p75: 84000, p90: 155000 }
  };

  var PRESETS = [
    { label: "사회초년 · 월 300만 / 순자산 4천", age: "20s", income: 300, housing: 65, living: 115, emergency: 1000, totalAsset: 4500, debt: 500, rate: 5.5 },
    { label: "30대 맞벌이 · 월 680만 / 순자산 2.8억", age: "30e", income: 680, housing: 185, living: 215, emergency: 2500, totalAsset: 53000, debt: 25000, rate: 6.0 },
    { label: "30대 후반 1주택 · 월 820만 / 순자산 5.2억", age: "30l", income: 820, housing: 230, living: 260, emergency: 3500, totalAsset: 92000, debt: 40000, rate: 5.5 },
    { label: "40대 가족 · 월 950만 / 순자산 7.5억", age: "40s", income: 950, housing: 240, living: 340, emergency: 5000, totalAsset: 115000, debt: 40000, rate: 5.5 }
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

  /* 구간 보간 기반 연령대별 순자산 백분위 추정 (상위 몇 % 인지 계산, 1~99) */
  function estimateTopPercent(ageKey, netWorthMan) {
    var b = PEER_BENCHMARKS[ageKey] || PEER_BENCHMARKS["30e"];
    var nw = Number(netWorthMan) || 0;
    var pctFromBottom = 50;
    if (nw <= 0) {
      pctFromBottom = 5;
    } else if (nw < b.p25) {
      pctFromBottom = 5 + (nw / Math.max(1, b.p25)) * 20;
    } else if (nw < b.median) {
      pctFromBottom = 25 + ((nw - b.p25) / Math.max(1, b.median - b.p25)) * 25;
    } else if (nw < b.p75) {
      pctFromBottom = 50 + ((nw - b.median) / Math.max(1, b.p75 - b.median)) * 25;
    } else if (nw < b.p90) {
      pctFromBottom = 75 + ((nw - b.p75) / Math.max(1, b.p90 - b.p75)) * 15;
    } else {
      pctFromBottom = Math.min(99, 90 + ((nw - b.p90) / Math.max(1, b.p90)) * 8);
    }
    var topPct = Math.max(1, Math.min(99, Math.round(100 - pctFromBottom)));
    return {
      topPct: topPct,
      barPosPct: Math.max(2, Math.min(98, Math.round(pctFromBottom))),
      bench: b
    };
  }

  /* 목표 순자산(1억·3억·5억·10억) 도달까지 걸리는 예상 연수 계산 */
  function yearsToTarget(startNetWorthMan, monthlySaveMan, annualRatePct, targetMan) {
    if (startNetWorthMan >= targetMan) return 0;
    if (monthlySaveMan <= 0 && (startNetWorthMan <= 0 || annualRatePct <= 0)) return null;
    var r = Math.max(0, Number(annualRatePct) || 0) / 100 / 12;
    var cur = startNetWorthMan;
    for (var m = 1; m <= 480; m++) {
      cur = cur * (1 + r) + Math.max(0, monthlySaveMan);
      if (cur >= targetMan) return Math.round((m / 12) * 10) / 10;
    }
    return null;
  }

  /* 핵심 100점 재무 건강검진 엔진 */
  function evaluateHealth(st) {
    var income = Math.max(1, Number(st.income) || 1);
    var housing = Math.max(0, Number(st.housing) || 0);
    var living = Math.max(0, Number(st.living) || 0);
    var totalOut = housing + living;
    var monthlySave = income - totalOut;
    var saveRatePct = Math.round((monthlySave / income) * 1000) / 10;
    var housingRatioPct = Math.round((housing / income) * 1000) / 10;
    var emergency = Math.max(0, Number(st.emergency) || 0);
    var emergencyMonths = totalOut > 0 ? Math.round((emergency / totalOut) * 10) / 10 : 12;

    var totalAsset = Math.max(0, Number(st.totalAsset) || 0);
    var debt = Math.max(0, Number(st.debt) || 0);
    var netWorth = totalAsset - debt;
    var debtRatioPct = totalAsset > 0 ? Math.round((debt / totalAsset) * 1000) / 10 : (debt > 0 ? 100 : 0);

    // 4대 항목 각 25점 (총 100점)
    var sSave = saveRatePct >= 40 ? 25 : (saveRatePct >= 30 ? 22 : (saveRatePct >= 20 ? 17 : (saveRatePct >= 10 ? 11 : Math.max(2, Math.round(saveRatePct)))));
    var sEmerg = emergencyMonths >= 6 ? 25 : (emergencyMonths >= 3 ? 20 : (emergencyMonths >= 1.5 ? 13 : 6));
    var sHouse = housingRatioPct <= 22 ? 25 : (housingRatioPct <= 28 ? 22 : (housingRatioPct <= 36 ? 16 : (housingRatioPct <= 45 ? 10 : 4)));
    var sDebt = debtRatioPct <= 25 ? 25 : (debtRatioPct <= 40 ? 21 : (debtRatioPct <= 55 ? 15 : (debtRatioPct <= 70 ? 9 : 4)));

    var score = Math.max(0, Math.min(100, sSave + sEmerg + sHouse + sDebt));
    var grade = score >= 85 ? "최상위 탄탄형 (A+)" : (score >= 72 ? "균형 성장형 (A)" : (score >= 56 ? "구조 조정 권장형 (B)" : "현금흐름 방어 긴급 (C)"));
    var peer = estimateTopPercent(st.age, netWorth);

    // 10년 복리 순자산 추이 (현재 저축 유지 vs 월 +30만 원 절약·투자 보강)
    var rate = Math.max(0, Number(st.rate) || 5.5);
    var rM = (rate / 100) / 12;
    var baseSeries = [{ year: 0, base: Math.round(netWorth), boost: Math.round(netWorth) }];
    var curBase = netWorth;
    var curBoost = netWorth;
    for (var m = 1; m <= 120; m++) {
      curBase = curBase * (1 + rM) + Math.max(0, monthlySave);
      curBoost = curBoost * (1 + rM) + Math.max(0, monthlySave + 30);
      if (m % 12 === 0) {
        baseSeries.push({ year: m / 12, base: Math.round(curBase), boost: Math.round(curBoost) });
      }
    }

    // 맞춤 행동 처방 TOP 3 생성
    var actions = [];
    if (emergencyMonths < 3) {
      var needEmerg = Math.max(0, Math.round(totalOut * 3 - emergency));
      actions.push({
        badge: "비상금 방어",
        tone: "red",
        title: "비상금을 최소 3개월치(" + formatMan(totalOut * 3) + ")까지 먼저 채우세요",
        desc: "현재 비상금은 " + emergencyMonths + "개월치입니다. " + formatMan(needEmerg) + "만 파킹통장·CMA에 확보해도 급전 대출 리스크가 사라집니다.",
        ctaText: "내 순자산에 비상금 정리 →",
        href: "./portfolio.html"
      });
    }
    if (housingRatioPct > 30) {
      actions.push({
        badge: "주거비 다이어트",
        tone: "amber",
        title: "주거비가 세후 월급의 " + housingRatioPct + "%로 안전선(28%)을 넘었어요",
        desc: "월세·전세·매수 중 5년 뒤 내 통장에 가장 돈이 많이 남는 주거 형태와 대환·갈아타기 여력을 비교해 보세요.",
        ctaText: "매수 vs 전월세 5년 승부 →",
        href: "./tradeup-vs-rent.html"
      });
    }
    if (saveRatePct < 25) {
      actions.push({
        badge: "현금흐름 보강",
        tone: "amber",
        title: "월 저축률 " + saveRatePct + "% → 월 30만 원만 아껴도 10년 뒤 +" + formatMan(baseSeries[10].boost - baseSeries[10].base) + " 차이",
        desc: "고정비(통신·구독·보험·이자) 10%만 줄여 자동이체로 돌리면 복리 속도가 눈에 띄게 빨라집니다.",
        ctaText: "3초 거시 신호등 점검 →",
        href: "./decision-board.html"
      });
    }
    actions.push({
      badge: "내 예산 집찾기",
      tone: "blue",
      title: "지금 내 순자산(" + formatMan(netWorth) + ")과 월급으로 살 수 있는 전국 아파트는?",
      desc: "2026 스트레스 DSR 3단계와 취득세까지 역산해 전국 43,973개 실제 거래 단지 중 여유 안전권 매물을 1초 만에 찾아줍니다.",
      ctaText: "전국 4.4만 아파트 역탐색 →",
      href: "./budget-finder.html"
    });
    if (actions.length < 3) {
      actions.push({
        badge: "청약·입주 기회",
        tone: "green",
        title: "탄탄한 현금흐름을 살려 2026 분양가 안전마진·청약 가점 확인하기",
        desc: "내 청약 가점(84점 만점)과 현재 현금으로 노릴 수 있는 2026~2027 분양·입주 물량을 한눈에 점검해 보세요.",
        ctaText: "청약·입주 달력 보기 →",
        href: "./cheongyak-radar.html"
      });
    }
    if (actions.length < 3) {
      actions.push({
        badge: "후보 단지 비교",
        tone: "blue",
        title: "전국 급락·신고가 TOP 80과 관심 단지 1:1 가격 겹쳐보기",
        desc: "내 자산이 탄탄할수록 타이밍이 핵심입니다. 전국 43,973개 아파트 중 저평가·신고가 흐름을 한눈에 비교해 보세요.",
        ctaText: "1:1 비교·랭킹 보기 →",
        href: "./compare-rankings.html"
      });
    }

    return {
      score: score,
      grade: grade,
      totalOut: totalOut,
      monthlySave: monthlySave,
      saveRatePct: saveRatePct,
      housingRatioPct: housingRatioPct,
      emergencyMonths: emergencyMonths,
      netWorth: netWorth,
      debtRatioPct: debtRatioPct,
      subScores: { save: sSave, emerg: sEmerg, house: sHouse, debt: sDebt },
      peer: peer,
      series: baseSeries,
      milestones: [10000, 30000, 50000, 100000].map(function (t) {
        return { target: t, years: yearsToTarget(netWorth, monthlySave, rate, t) };
      }),
      actions: actions.slice(0, 3)
    };
  }

  function buildGrowthSvg(series) {
    var W = 640;
    var H = 200;
    var padL = 62;
    var padR = 20;
    var padT = 16;
    var padB = 28;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;
    var vals = [];
    series.forEach(function (d) { vals.push(d.base, d.boost); });
    var minV = Math.min.apply(null, vals);
    var maxV = Math.max.apply(null, vals);
    if (maxV - minV < 2000) { minV -= 1000; maxV += 1000; }
    else { var p = (maxV - minV) * 0.1; minV -= p; maxV += p; }

    var n = Math.max(1, series.length - 1);
    function xOf(i) { return padL + (plotW * i) / n; }
    function yOf(v) { return padT + plotH * (1 - (v - minV) / (maxV - minV)); }
    function pathFor(key) {
      return series.map(function (d, i) {
        return (i === 0 ? "M" : "L") + xOf(i).toFixed(1) + "," + yOf(d[key]).toFixed(1);
      }).join(" ");
    }

    var grid = "";
    for (var g = 0; g <= 3; g++) {
      var gv = minV + ((maxV - minV) * g) / 3;
      var gy = yOf(gv);
      grid += '<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="#eef1f5" stroke-width="1" />';
      grid += '<text x="' + (padL - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" fill="#6b7684" font-size="11">' + escHtml(formatMan(gv)) + "</text>";
    }
    var xLab = series.map(function (d, i) {
      if (i % 2 === 1 && i !== series.length - 1) return "";
      return '<text x="' + xOf(i).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" fill="#6b7684" font-size="11">' + (d.year === 0 ? "현재" : d.year + "년") + "</text>";
    }).join("");

    var last = series[series.length - 1];
    var lx = xOf(series.length - 1).toFixed(1);
    return (
      '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" style="display:block;max-height:210px;" role="img" aria-label="10년 순자산 복리 성장 시뮬레이션">' +
        grid + xLab +
        '<path d="' + pathFor("base") + '" fill="none" stroke="#3182f6" stroke-width="3" />' +
        '<path d="' + pathFor("boost") + '" fill="none" stroke="#10b981" stroke-width="2.8" stroke-dasharray="6 3" />' +
        '<circle cx="' + lx + '" cy="' + yOf(last.base).toFixed(1) + '" r="4.5" fill="#3182f6" />' +
        '<circle cx="' + lx + '" cy="' + yOf(last.boost).toFixed(1) + '" r="4.5" fill="#10b981" />' +
      "</svg>"
    );
  }

  function readPortfolioTotals() {
    try {
      var raw = global.localStorage.getItem(PORTFOLIO_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr) || !arr.length) return null;
      var totalAsset = 0;
      var cash = 0;
      var debt = 0;
      arr.forEach(function (it) {
        var v = Number(it.value_man || it.amount_man || 0);
        if (it.cat === "debt") debt += Math.abs(v);
        else {
          totalAsset += Math.max(0, v);
          if (it.cat === "cash") cash += Math.max(0, v);
        }
      });
      return { totalAsset: Math.round(totalAsset), emergency: Math.round(cash), debt: Math.round(debt) };
    } catch (e) {
      return null;
    }
  }

  function mount(containerEl) {
    var root = typeof containerEl === "string" ? document.querySelector(containerEl) : containerEl;
    if (!root) return;

    var state = {
      age: "30e",
      income: 680,
      housing: 185,
      living: 215,
      emergency: 2500,
      totalAsset: 53000,
      debt: 25000,
      rate: 6.0,
      toast: ""
    };

    function render() {
      var res = evaluateHealth(state);
      var bannerCls = res.score >= 78 ? "is-good" : (res.score < 56 ? "is-warn" : "");
      var ringCls = res.score >= 78 ? "is-good" : (res.score >= 56 ? "is-blue" : "is-warn");
      var badgeCls = res.score >= 78 ? "vmc-badge-green" : (res.score >= 56 ? "vmc-badge-blue" : "vmc-badge-red");
      var boostGap10 = res.series[10].boost - res.series[10].base;

      root.innerHTML =
        '<div class="vmc-root">' +
          '<section class="vmc-hero">' +
            '<div class="vmc-hero-row">' +
              '<div>' +
                '<span class="vmc-kicker">토스·뱅크샐러드 페이스메이커 × VALUS 10대 의사결정 허브 · 0원 로컬 연산</span>' +
                '<h1>내 월급·자산 30초 종합 건강검진</h1>' +
                '<p class="vmc-hero-sub">월급·주거비·비상금·순자산만 넣으면 100점 재무 점수와 또래 순자산 상위 %, 1억~10억 도달 연도, 오늘 바로 돈 아끼는 처방까지 1초 만에 정리해 드립니다.</p>' +
              '</div>' +
              '<button type="button" class="vmc-btn-ghost" id="vmcSyncPortfolioBtn">내 순자산 포트폴리오 불러오기</button>' +
            '</div>' +
            (state.toast ? '<div style="font-size:0.79rem;color:#86efac;font-weight:700;">' + escHtml(state.toast) + "</div>" : "") +
          '</section>' +
          '<div class="vmc-layout">' +
            '<aside class="vmc-card">' +
              '<h2 class="vmc-card-title"><span>1. 내 현금흐름·자산 입력</span><span class="vmc-badge vmc-badge-blue">서버 전송 0</span></h2>' +
              '<div class="vmc-presets">' +
                PRESETS.map(function (p, i) {
                  return '<button type="button" class="vmc-chip" data-preset="' + i + '">' + escHtml(p.label) + "</button>";
                }).join("") +
              '</div>' +
              '<div class="vmc-field">' +
                '<label class="vmc-label" for="vmcAge"><span>연령대 (또래 비교 기준)</span></label>' +
                '<select id="vmcAge" class="vmc-select">' +
                  Object.keys(PEER_BENCHMARKS).map(function (k) {
                    return '<option value="' + k + '"' + (state.age === k ? " selected" : "") + ">" + escHtml(PEER_BENCHMARKS[k].label) + "</option>";
                  }).join("") +
                '</select>' +
              '</div>' +
              '<div class="vmc-grid-2">' +
                '<div><label class="vmc-label" for="vmcIncome"><span>세후 월급(만원)</span><span class="vmc-val">' + state.income + '만</span></label><input id="vmcIncome" class="vmc-input" type="number" step="10" value="' + state.income + '" /></div>' +
                '<div><label class="vmc-label" for="vmcHousing"><span>월 주거·원리금(만)</span><span class="vmc-val">' + state.housing + '만</span></label><input id="vmcHousing" class="vmc-input" type="number" step="5" value="' + state.housing + '" /></div>' +
              '</div>' +
              '<div class="vmc-grid-2">' +
                '<div><label class="vmc-label" for="vmcLiving"><span>월 생활·고정비(만)</span><span class="vmc-val">' + state.living + '만</span></label><input id="vmcLiving" class="vmc-input" type="number" step="5" value="' + state.living + '" /></div>' +
                '<div><label class="vmc-label" for="vmcEmergency"><span>즉시 비상금(만원)</span><span class="vmc-val">' + escHtml(formatMan(state.emergency)) + '</span></label><input id="vmcEmergency" class="vmc-input" type="number" step="100" value="' + state.emergency + '" /></div>' +
              '</div>' +
              '<div class="vmc-grid-2">' +
                '<div><label class="vmc-label" for="vmcTotalAsset"><span>총자산(집+금융, 만)</span><span class="vmc-val">' + escHtml(formatMan(state.totalAsset)) + '</span></label><input id="vmcTotalAsset" class="vmc-input" type="number" step="500" value="' + state.totalAsset + '" /></div>' +
                '<div><label class="vmc-label" for="vmcDebt"><span>총대출·부채(만원)</span><span class="vmc-val">' + escHtml(formatMan(state.debt)) + '</span></label><input id="vmcDebt" class="vmc-input" type="number" step="500" value="' + state.debt + '" /></div>' +
              '</div>' +
              '<div class="vmc-field">' +
                '<label class="vmc-label" for="vmcRate"><span>예상 연 투자수익률(%)</span><span class="vmc-val">연 ' + state.rate.toFixed(1) + '%</span></label>' +
                '<input id="vmcRate" class="vmc-input" type="number" step="0.5" min="0" max="15" value="' + state.rate + '" />' +
              '</div>' +
            '</aside>' +
            '<section>' +
              '<div class="vmc-score-banner ' + bannerCls + '">' +
                '<div class="vmc-ring ' + ringCls + '">' +
                  '<div class="vmc-ring-num">' + res.score + '</div>' +
                  '<div class="vmc-ring-sub">/ 100점</div>' +
                '</div>' +
                '<div>' +
                  '<span class="vmc-badge ' + badgeCls + '">' + escHtml(res.grade) + '</span>' +
                  '<div class="vmc-headline">순자산 ' + escHtml(formatMan(res.netWorth)) + ' · ' + escHtml(res.peer.bench.label) + ' 추정 상위 ' + res.peer.topPct + '%</div>' +
                  '<p class="vmc-summary">매달 <strong>' + escHtml(formatMan(res.monthlySave)) + '</strong>(저축률 ' + res.saveRatePct + '%)이 쌓이고 있어요. 현재 페이스 유지 시 5년 뒤 예상 순자산은 <strong>' + escHtml(formatMan(res.series[5].base)) + '</strong>, 10년 뒤는 <strong>' + escHtml(formatMan(res.series[10].base)) + '</strong>입니다.</p>' +
                '</div>' +
              '</div>' +
              '<div class="vmc-metrics-grid">' +
                renderMetricCard("월 저축률 (목표 30%+)", res.saveRatePct + "%", Math.min(100, Math.max(0, res.saveRatePct * 2)), res.saveRatePct >= 30 ? "#10b981" : (res.saveRatePct >= 18 ? "#3182f6" : "#ef4444"), "월 잉여 현금 " + formatMan(res.monthlySave) + " (" + res.subScores.save + "/25점)") +
                renderMetricCard("비상금 방어력 (목표 3~6개월)", res.emergencyMonths + "개월치", Math.min(100, (res.emergencyMonths / 6) * 100), res.emergencyMonths >= 3 ? "#10b981" : "#ef4444", "월 지출 " + formatMan(res.totalOut) + " 기준 (" + res.subScores.emerg + "/25점)") +
                renderMetricCard("주거·원리금 부담 (안전 ≤28%)", res.housingRatioPct + "%", Math.min(100, res.housingRatioPct * 2), res.housingRatioPct <= 28 ? "#10b981" : (res.housingRatioPct <= 36 ? "#f59e0b" : "#ef4444"), "세후 월급 대비 주거비 (" + res.subScores.house + "/25점)") +
                renderMetricCard("부채 레버리지 (안전 ≤40%)", res.debtRatioPct + "%", Math.min(100, res.debtRatioPct), res.debtRatioPct <= 40 ? "#10b981" : (res.debtRatioPct <= 60 ? "#f59e0b" : "#ef4444"), "총자산 대비 대출 비중 (" + res.subScores.debt + "/25점)") +
              '</div>' +
              '<div class="vmc-peer-box">' +
                '<div class="vmc-card-title" style="margin-bottom:4px;"><span>' + escHtml(res.peer.bench.label) + ' 순자산 위치 지도</span><span class="vmc-badge vmc-badge-blue">추정 상위 ' + res.peer.topPct + '%</span></div>' +
                '<div class="vmc-peer-track"><div class="vmc-peer-pin" style="left:' + res.peer.barPosPct + '%;" title="내 위치"></div></div>' +
                '<div class="vmc-peer-labels">' +
                  '<span>하위 25% (' + escHtml(formatMan(res.peer.bench.p25)) + ')</span>' +
                  '<span>중위 50% (' + escHtml(formatMan(res.peer.bench.median)) + ')</span>' +
                  '<span>상위 25% (' + escHtml(formatMan(res.peer.bench.p75)) + ')</span>' +
                  '<span>상위 10% (' + escHtml(formatMan(res.peer.bench.p90)) + ')</span>' +
                '</div>' +
              '</div>' +
              '<div class="vmc-card" style="margin-bottom:16px;">' +
                '<div class="vmc-card-title"><span>10년 순자산 성장 곡선 (월 +30만 원 추가 투자 시 +' + escHtml(formatMan(boostGap10)) + ')</span></div>' +
                buildGrowthSvg(res.series) +
                '<div class="vmc-milestones">' +
                  res.milestones.map(function (m) {
                    var reached = m.years === 0;
                    return (
                      '<div class="vmc-mile ' + (reached ? "is-reached" : "") + '">' +
                        '<div class="vmc-mile-target">순자산 ' + escHtml(formatMan(m.target)) + '</div>' +
                        '<div class="vmc-mile-yr">' + (reached ? "이미 달성!" : (m.years != null ? "약 " + m.years + "년 후" : "페이스 조정 필요")) + "</div>" +
                      "</div>"
                    );
                  }).join("") +
                '</div>' +
              '</div>' +
              '<div class="vmc-card">' +
                '<h3 class="vmc-card-title"><span>오늘 바로 실행할 맞춤 처방 TOP 3</span></h3>' +
                '<div class="vmc-actions-list">' +
                  res.actions.map(function (a) {
                    return (
                      '<div class="vmc-action-item">' +
                        '<div style="flex:1;min-width:220px;">' +
                          '<span class="vmc-badge vmc-badge-' + escHtml(a.tone) + '" style="margin-bottom:5px;">' + escHtml(a.badge) + '</span>' +
                          '<div style="font-size:0.92rem;font-weight:800;margin-bottom:3px;">' + escHtml(a.title) + '</div>' +
                          '<div style="font-size:0.8rem;color:#4e5968;line-height:1.45;">' + escHtml(a.desc) + '</div>' +
                        '</div>' +
                        '<a class="vmc-action-cta" href="' + escHtml(a.href) + '">' + escHtml(a.ctaText) + '</a>' +
                      '</div>'
                    );
                  }).join("") +
                '</div>' +
              '</div>' +
            '</section>' +
          '</div>' +
          '<div class="vmc-disclaimer">' +
            '※ 본 건강검진 점수와 연령대별 또래 위치는 통계청 가계금융복지조사 연령대별 가구 순자산 분포를 참고한 단순 추정치이며, 모든 계산은 사용자 브라우저 안에서만 실행됩니다(서버 저장·전송 0바이트 · 특정 금융상품/매물 추천 아님).' +
          '</div>' +
        '</div>';

      bindEvents();
    }

    function renderMetricCard(title, valStr, barPct, color, desc) {
      return (
        '<div class="vmc-metric">' +
          '<div class="vmc-metric-top"><span>' + escHtml(title) + '</span></div>' +
          '<div class="vmc-metric-val" style="color:' + escHtml(color) + ';">' + escHtml(valStr) + '</div>' +
          '<div class="vmc-bar-track"><div class="vmc-bar-fill" style="width:' + Math.round(barPct) + '%;background:' + escHtml(color) + ';"></div></div>' +
          '<div class="vmc-metric-desc">' + escHtml(desc) + '</div>' +
        '</div>'
      );
    }

    function bindEvents() {
      var syncBtn = root.querySelector("#vmcSyncPortfolioBtn");
      if (syncBtn) {
        syncBtn.addEventListener("click", function () {
          var p = readPortfolioTotals();
          if (!p) {
            state.toast = "저장된 내 순자산 데이터가 없습니다. 먼저 [내 순자산] 탭에서 자산을 등록해 보세요.";
          } else {
            state.totalAsset = p.totalAsset;
            state.debt = p.debt;
            if (p.emergency > 0) state.emergency = p.emergency;
            state.toast = "내 순자산 포트폴리오에서 총자산 " + formatMan(p.totalAsset) + " · 부채 " + formatMan(p.debt) + "을 연동했습니다.";
          }
          render();
        });
      }

      Array.prototype.forEach.call(root.querySelectorAll("[data-preset]"), function (chip) {
        chip.addEventListener("click", function () {
          var p = PRESETS[Number(chip.getAttribute("data-preset"))];
          if (!p) return;
          state.age = p.age;
          state.income = p.income;
          state.housing = p.housing;
          state.living = p.living;
          state.emergency = p.emergency;
          state.totalAsset = p.totalAsset;
          state.debt = p.debt;
          state.rate = p.rate;
          state.toast = "대표 프리셋을 적용했습니다.";
          render();
        });
      });

      var ageSel = root.querySelector("#vmcAge");
      if (ageSel) {
        ageSel.addEventListener("change", function () {
          state.age = ageSel.value;
          render();
        });
      }

      var numFields = [
        ["#vmcIncome", "income"],
        ["#vmcHousing", "housing"],
        ["#vmcLiving", "living"],
        ["#vmcEmergency", "emergency"],
        ["#vmcTotalAsset", "totalAsset"],
        ["#vmcDebt", "debt"],
        ["#vmcRate", "rate"]
      ];
      numFields.forEach(function (pair) {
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
    }

    render();
  }

  global.ValusMoneyCheckup = {
    mount: mount,
    evaluateHealth: evaluateHealth,
    estimateTopPercent: estimateTopPercent
  };

  document.addEventListener("DOMContentLoaded", function () {
    var el = document.getElementById("valusMoneyCheckupApp");
    if (el) mount(el);
  });
})(window);

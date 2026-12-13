/**
 * VALUS LAB: 은퇴·파이어(FIRE)·국민연금·배당·주택연금 100세 월 현금흐름 시뮬레이터 (.vrc-*)
 *
 * - 현재가치(실질수익률 = 명목수익률 - 물가상승률 2.2%) 기준 투명 계산으로 인플레이션 착시 제거
 * - 내 순자산 포트폴리오(valus_networth_portfolio_v1) 금융자산·자가 시세 1클릭 연동
 * - 0원 · 100% 브라우저 로컬 연산 (개인정보 서버 전송 0바이트) · CSP 'self' · XSS 이스케이프 100%
 */
(function (global) {
  "use strict";

  var PORTFOLIO_KEY = "valus_networth_portfolio_v1";

  var PRESETS = [
    { label: "30대 파이어 목표 (52세 은퇴)", curAge: 34, retireAge: 52, finAsset: 18000, monthlySave: 220, preRet: 7.0, postRet: 4.8, targetSpend: 350, npsMonthly: 130, useHomePension: false, homePrice: 70000 },
    { label: "40대 맞벌이 안정 은퇴 (60세)", curAge: 42, retireAge: 60, finAsset: 30000, monthlySave: 250, preRet: 6.5, postRet: 4.5, targetSpend: 420, npsMonthly: 220, useHomePension: true, homePrice: 90000 },
    { label: "50대 은퇴 10년 전 점검 (62세)", curAge: 52, retireAge: 62, finAsset: 45000, monthlySave: 200, preRet: 5.5, postRet: 4.2, targetSpend: 380, npsMonthly: 180, useHomePension: true, homePrice: 80000 },
    { label: "1인 직장인 여유 은퇴 (58세)", curAge: 36, retireAge: 58, finAsset: 12000, monthlySave: 160, preRet: 6.8, postRet: 4.5, targetSpend: 260, npsMonthly: 125, useHomePension: false, homePrice: 50000 }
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

  /* 65세 가입 주택연금 월 수령 추정액(만원) — 주금공 일반형 65세 약 1억당 월 24.5만 원(시세 상한 12억) 단순 참고 추산 */
  function estHomePensionMan(homePriceMan) {
    var capped = Math.min(120000, Math.max(0, Number(homePriceMan) || 0));
    return Math.round((capped / 10000) * 24.5);
  }

  /* 100세 생애 자산 시뮬레이션 (물가 2.2% 차감한 실질 현재가치 기준) */
  function simulateRetirement(cfg) {
    var curAge = Math.max(20, Math.min(75, Math.round(Number(cfg.curAge) || 36)));
    var retireAge = Math.max(curAge + 1, Math.min(80, Math.round(Number(cfg.retireAge) || 60)));
    var finAsset = Math.max(0, Number(cfg.finAsset) || 0);
    var monthlySave = Math.max(0, Number(cfg.monthlySave) || 0);
    var inflation = 2.2;
    var rPre = (Math.max(-2, (Number(cfg.preRet) || 6.5) - inflation)) / 100;
    var rPost = (Math.max(-2, (Number(cfg.postRet) || 4.5) - inflation)) / 100;
    var targetSpend = Math.max(50, Number(cfg.targetSpend) || 350);
    var npsMonthly = Math.max(0, Number(cfg.npsMonthly) || 120);
    var homePensionMonthly = cfg.useHomePension ? estHomePensionMan(cfg.homePrice) : 0;

    var cur = finAsset;
    var assetAtRetire = finAsset;
    var depletedAge = null;
    var series = [{ age: curAge, asset: Math.round(cur) }];

    for (var age = curAge + 1; age <= 100; age++) {
      if (age <= retireAge) {
        cur = cur * (1 + rPre) + monthlySave * 12 * (1 + rPre * 0.5);
        if (age === retireAge) assetAtRetire = Math.round(cur);
      } else {
        var pensionIn = (age >= 65 ? npsMonthly : 0) + (age >= 65 ? homePensionMonthly : 0);
        var annualGap = (targetSpend - pensionIn) * 12;
        if (cur > 0) {
          cur = cur * (1 + rPost) - annualGap;
        } else {
          cur = cur - Math.max(0, annualGap);
        }
        if (cur <= 0 && depletedAge === null) {
          depletedAge = age;
        }
      }
      series.push({ age: age, asset: Math.round(Math.max(0, cur)) });
    }

    var assetAt100 = series[series.length - 1].asset;
    var monthlyDividendAt65 = Math.round((Math.max(0, (series.find(function (s) { return s.age === 65; }) || { asset: assetAtRetire }).asset) * Math.max(0.03, rPost + 0.015)) / 12);
    var crevasseYears = Math.max(0, 65 - retireAge);
    var crevasseNeed = crevasseYears * targetSpend * 12;

    return {
      curAge: curAge,
      retireAge: retireAge,
      assetAtRetire: Math.round(assetAtRetire),
      assetAt100: assetAt100,
      depletedAge: depletedAge,
      survives100: depletedAge === null,
      npsMonthly: npsMonthly,
      homePensionMonthly: homePensionMonthly,
      monthlyDividendAt65: monthlyDividendAt65,
      targetSpend: targetSpend,
      crevasseYears: crevasseYears,
      crevasseNeed: Math.round(crevasseNeed),
      series: series
    };
  }

  /* 100세 완주를 위해 필요한 추가 월 저축액(만원) 이진 탐색 */
  function calcExtraMonthlySaveFor100(cfg) {
    if (simulateRetirement(cfg).survives100) return 0;
    var lo = 0;
    var hi = 800;
    for (var i = 0; i < 16; i++) {
      var mid = (lo + hi) / 2;
      var test = simulateRetirement(Object.assign({}, cfg, { monthlySave: Number(cfg.monthlySave) + mid }));
      if (test.survives100) hi = mid;
      else lo = mid;
    }
    return Math.ceil(hi / 5) * 5;
  }

  function buildLifecycleSvg(series, retireAge) {
    var W = 660;
    var H = 215;
    var padL = 62;
    var padR = 20;
    var padT = 18;
    var padB = 28;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;

    var minAge = series[0].age;
    var maxAge = series[series.length - 1].age;
    var maxV = Math.max.apply(null, series.map(function (s) { return s.asset; }).concat([5000])) * 1.1;

    function xOf(age) { return padL + (plotW * (age - minAge)) / Math.max(1, maxAge - minAge); }
    function yOf(v) { return padT + plotH * (1 - v / maxV); }

    var pathD = series.map(function (s, i) {
      return (i === 0 ? "M" : "L") + xOf(s.age).toFixed(1) + "," + yOf(s.asset).toFixed(1);
    }).join(" ");
    var areaD = pathD + " L" + xOf(maxAge).toFixed(1) + "," + yOf(0).toFixed(1) + " L" + xOf(minAge).toFixed(1) + "," + yOf(0).toFixed(1) + " Z";

    var grid = "";
    for (var g = 0; g <= 3; g++) {
      var gv = (maxV * g) / 3;
      var gy = yOf(gv);
      grid += '<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="#eef1f5" stroke-width="1" />';
      grid += '<text x="' + (padL - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" fill="#6b7684" font-size="11">' + escHtml(formatMan(gv)) + "</text>";
    }

    var rx = xOf(retireAge).toFixed(1);
    var p65x = 65 >= minAge && 65 <= maxAge ? xOf(65).toFixed(1) : null;
    var ageTicks = [minAge, retireAge, 65, 80, 100].filter(function (a, i, arr) {
      return a >= minAge && a <= maxAge && arr.indexOf(a) === i;
    });

    return (
      '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" style="display:block;max-height:225px;" role="img" aria-label="100세 은퇴 자산 생애 곡선">' +
        grid +
        '<path d="' + areaD + '" fill="rgba(15, 118, 110, 0.12)" />' +
        '<line x1="' + rx + '" y1="' + padT + '" x2="' + rx + '" y2="' + (H - padB) + '" stroke="#3182f6" stroke-width="1.4" stroke-dasharray="4 3" />' +
        '<text x="' + rx + '" y="' + (padT + 11) + '" text-anchor="middle" fill="#1b64da" font-size="10.5" font-weight="700">은퇴 ' + retireAge + '세</text>' +
        (p65x ? '<line x1="' + p65x + '" y1="' + padT + '" x2="' + p65x + '" y2="' + (H - padB) + '" stroke="#0f766e" stroke-width="1.2" stroke-dasharray="3 3" />' : "") +
        '<path d="' + pathD + '" fill="none" stroke="#0f766e" stroke-width="3.2" />' +
        ageTicks.map(function (a) {
          return '<text x="' + xOf(a).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" fill="#6b7684" font-size="11">' + a + "세</text>";
        }).join("") +
      "</svg>"
    );
  }

  function readPortfolioForRetire() {
    try {
      var raw = global.localStorage.getItem(PORTFOLIO_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr) || !arr.length) return null;
      var fin = 0;
      var home = 0;
      arr.forEach(function (it) {
        var v = Math.max(0, Number(it.value_man || it.amount_man || 0));
        if (it.cat === "cash" || it.cat === "stock" || it.cat === "crypto") fin += v;
        else if (it.cat === "re") home = Math.max(home, v);
      });
      return { finAsset: Math.round(fin), homePrice: Math.round(home) };
    } catch (e) {
      return null;
    }
  }

  function mount(containerEl) {
    var root = typeof containerEl === "string" ? document.querySelector(containerEl) : containerEl;
    if (!root) return;

    var state = {
      curAge: 36,
      retireAge: 58,
      finAsset: 18000,
      monthlySave: 200,
      preRet: 6.8,
      postRet: 4.5,
      targetSpend: 350,
      npsMonthly: 140,
      useHomePension: false,
      homePrice: 70000,
      toast: ""
    };

    function render() {
      var sim = simulateRetirement(state);
      var extraSave = calcExtraMonthlySaveFor100(state);
      var total65In = sim.npsMonthly + sim.homePensionMonthly + sim.monthlyDividendAt65;
      var coverPct = Math.min(150, Math.round((total65In / Math.max(1, sim.targetSpend)) * 100));

      var pNps = Math.round((sim.npsMonthly / Math.max(1, total65In)) * 100);
      var pHome = Math.round((sim.homePensionMonthly / Math.max(1, total65In)) * 100);
      var pDiv = Math.max(0, 100 - pNps - pHome);

      var milestones = [sim.retireAge, 65, 75, 85, 95, 100].filter(function (a, i, arr) {
        return a >= sim.curAge && a <= 100 && arr.indexOf(a) === i;
      }).map(function (a) {
        var hit = sim.series.find(function (s) { return s.age === a; });
        return { age: a, asset: hit ? hit.asset : 0 };
      });

      root.innerHTML =
        '<div class="vrc-root">' +
          '<section class="vrc-hero">' +
            '<div class="vrc-hero-top">' +
              '<div style="flex:1 1 320px;min-width:0;">' +
                '<span class="vrc-kicker">실질 현재가치(물가 2.2% 반영) × 3층 연금·배당 · 0원 로컬 연산</span>' +
                '<h1>몇 살에 은퇴해도 100세까지 돈이 마르지 않을까?</h1>' +
                '<p class="vrc-hero-sub">금융자산·월 저축·국민연금·배당·주택연금을 합쳐 은퇴 크레바스(은퇴~65세)와 100세 잔여 자산을 인플레이션 착시 없이 1초 만에 판정합니다.</p>' +
              '</div>' +
              '<button type="button" class="vrc-btn-ghost" id="vrcLoadPortfolioBtn">내 순자산 포트폴리오 불러오기</button>' +
            '</div>' +
            (state.toast ? '<div style="font-size:0.79rem;color:#a7f3d0;font-weight:700;">' + escHtml(state.toast) + '</div>' : "") +
          '</section>' +

          '<div class="vrc-layout">' +
            '<aside class="vrc-card">' +
              '<h2 class="vrc-card-title"><span>1. 내 은퇴·연금 설계</span><span class="vrc-badge vrc-badge-blue">물가 2.2% 차감</span></h2>' +
              '<div class="vrc-presets">' +
                PRESETS.map(function (p, i) {
                  return '<button type="button" class="vrc-chip" data-preset="' + i + '">' + escHtml(p.label) + '</button>';
                }).join("") +
              '</div>' +
              '<div class="vrc-grid-2">' +
                '<div><label class="vrc-label" for="vrcCurAge"><span>현재 나이</span><span class="vrc-val">' + state.curAge + '세</span></label><input id="vrcCurAge" class="vrc-input" type="number" min="20" max="75" value="' + state.curAge + '" /></div>' +
                '<div><label class="vrc-label" for="vrcRetireAge"><span>목표 은퇴 나이</span><span class="vrc-val">' + state.retireAge + '세</span></label><input id="vrcRetireAge" class="vrc-input" type="number" min="30" max="80" value="' + state.retireAge + '" /></div>' +
              '</div>' +
              '<div class="vrc-grid-2">' +
                '<div><label class="vrc-label" for="vrcFinAsset"><span>현재 금융자산(만)</span><span class="vrc-val">' + escHtml(formatMan(state.finAsset)) + '</span></label><input id="vrcFinAsset" class="vrc-input" type="number" step="500" value="' + state.finAsset + '" /></div>' +
                '<div><label class="vrc-label" for="vrcMonthlySave"><span>월 저축·투자(만)</span><span class="vrc-val">' + state.monthlySave + '만/월</span></label><input id="vrcMonthlySave" class="vrc-input" type="number" step="10" value="' + state.monthlySave + '" /></div>' +
              '</div>' +
              '<div class="vrc-grid-2">' +
                '<div><label class="vrc-label" for="vrcPreRet"><span>은퇴 전 수익률(%)</span><span class="vrc-val">연 ' + state.preRet.toFixed(1) + '%</span></label><input id="vrcPreRet" class="vrc-input" type="number" step="0.2" value="' + state.preRet + '" /></div>' +
                '<div><label class="vrc-label" for="vrcPostRet"><span>은퇴 후 수익률(%)</span><span class="vrc-val">연 ' + state.postRet.toFixed(1) + '%</span></label><input id="vrcPostRet" class="vrc-input" type="number" step="0.2" value="' + state.postRet + '" /></div>' +
              '</div>' +
              '<div class="vrc-grid-2">' +
                '<div><label class="vrc-label" for="vrcSpend"><span>희망 월 생활비(만)</span><span class="vrc-val">' + state.targetSpend + '만/월</span></label><input id="vrcSpend" class="vrc-input" type="number" step="10" value="' + state.targetSpend + '" /></div>' +
                '<div><label class="vrc-label" for="vrcNps"><span>국민연금(65세, 만)</span><span class="vrc-val">' + state.npsMonthly + '만/월</span></label><input id="vrcNps" class="vrc-input" type="number" step="10" value="' + state.npsMonthly + '" /></div>' +
              '</div>' +
              '<label class="vrc-toggle-row">' +
                '<span>65세부터 보유 자가 주택연금 합류</span>' +
                '<input id="vrcUseHome" type="checkbox"' + (state.useHomePension ? " checked" : "") + ' />' +
              '</label>' +
              (state.useHomePension
                ? '<div class="vrc-field"><label class="vrc-label" for="vrcHomePrice"><span>보유 주택 시세(만, 상한 12억)</span><span class="vrc-val">월 약 ' + sim.homePensionMonthly + '만</span></label><input id="vrcHomePrice" class="vrc-input" type="number" step="1000" value="' + state.homePrice + '" /></div>'
                : "") +
            '</aside>' +

            '<section style="min-width:0;">' +
              '<div class="vrc-verdict ' + (sim.survives100 ? "" : "is-warn") + '">' +
                '<span class="vrc-badge ' + (sim.survives100 ? "vrc-badge-green" : "vrc-badge-red") + '">' + (sim.survives100 ? "100세 완주 통과!" : sim.depletedAge + "세 자산 소진 경고") + '</span>' +
                '<div class="vrc-verdict-main">' +
                  (sim.survives100
                    ? state.retireAge + "세 은퇴해도 100세에 " + formatMan(sim.assetAt100) + " 남아요"
                    : "현재 페이스면 " + sim.depletedAge + "세에 소진 — 월 +" + extraSave + "만 원 보강 시 100세 완주") +
                '</div>' +
                '<p class="vrc-verdict-sub">은퇴 시점(' + state.retireAge + '세) 예상 실질 금융자산은 <strong>' + escHtml(formatMan(sim.assetAtRetire)) + '</strong>입니다. ' +
                  (sim.crevasseYears > 0 ? '국민연금 전 <strong>' + sim.crevasseYears + '년 소득 크레바스</strong>에 총 ' + escHtml(formatMan(sim.crevasseNeed)) + '이 필요하며, ' : "") +
                  '65세 이후 3층 연금·배당 합산 월 현금흐름은 희망 생활비의 <strong>' + coverPct + '%</strong>입니다.</p>' +
              '</div>' +

              '<div class="vrc-kpi-grid">' +
                '<div class="vrc-kpi is-best">' +
                  '<div class="vrc-kpi-label">은퇴 시점 실질 금융자산</div>' +
                  '<div class="vrc-kpi-num" style="color:#0f766e;">' + escHtml(formatMan(sim.assetAtRetire)) + '</div>' +
                  '<div class="vrc-kpi-note">' + (state.retireAge - state.curAge) + '년 뒤 (' + state.retireAge + '세)</div>' +
                '</div>' +
                '<div class="vrc-kpi">' +
                  '<div class="vrc-kpi-label">65세 예상 월 현금흐름</div>' +
                  '<div class="vrc-kpi-num" style="color:#1b64da;">월 ' + total65In.toLocaleString("ko-KR") + '만</div>' +
                  '<div class="vrc-kpi-note">목표 ' + state.targetSpend + '만 대비 ' + coverPct + '%</div>' +
                '</div>' +
                '<div class="vrc-kpi">' +
                  '<div class="vrc-kpi-label">100세 잔여 실질 자산</div>' +
                  '<div class="vrc-kpi-num" style="color:' + (sim.survives100 ? "#15803d" : "#dc2626") + ';">' + (sim.survives100 ? escHtml(formatMan(sim.assetAt100)) : "0원 (" + sim.depletedAge + "세)") + '</div>' +
                  '<div class="vrc-kpi-note">' + (sim.survives100 ? "인플레이션 반영 현재가치" : "월 +" + extraSave + "만 보강 권장") + '</div>' +
                '</div>' +
              '</div>' +

              '<div class="vrc-card" style="margin-bottom:16px;">' +
                '<h3 class="vrc-card-title"><span>65세 이후 3층 월 현금흐름 파이프라인 (총 월 ' + total65In + '만 원)</span></h3>' +
                '<div class="vrc-stack-bar">' +
                  '<div style="width:' + pNps + '%;background:#3182f6;"></div>' +
                  '<div style="width:' + pHome + '%;background:#f59e0b;"></div>' +
                  '<div style="width:' + pDiv + '%;background:#10b981;"></div>' +
                '</div>' +
                '<div class="vrc-stack-legend">' +
                  '<span><i class="vrc-dot" style="background:#3182f6;"></i>국민연금 월 ' + sim.npsMonthly + '만</span>' +
                  '<span><i class="vrc-dot" style="background:#f59e0b;"></i>주택연금 월 ' + sim.homePensionMonthly + '만</span>' +
                  '<span><i class="vrc-dot" style="background:#10b981;"></i>금융·배당·연금저축 월 ' + sim.monthlyDividendAt65 + '만</span>' +
                '</div>' +
              '</div>' +

              '<div class="vrc-chart-box">' +
                '<h3 class="vrc-card-title"><span>' + state.curAge + '세 → 100세 실질 금융자산 생애 곡선</span></h3>' +
                buildLifecycleSvg(sim.series, state.retireAge) +
              '</div>' +

              '<div class="vrc-card">' +
                '<h3 class="vrc-card-title"><span>연령대별 예상 실질 금융자산 체크포인트</span></h3>' +
                '<div class="vrc-table-wrap">' +
                  '<table class="vrc-table">' +
                    '<thead><tr><th>체크 연령</th><th>구간 설명</th><th class="num">예상 실질 금융자산</th></tr></thead>' +
                    '<tbody>' +
                      milestones.map(function (m) {
                        var desc = m.age === sim.retireAge ? "목표 은퇴 시점 (자산 정점)" : (m.age === 65 ? "국민연금·주택연금 개시" : (m.age === 100 ? "100세 최종 잔액" : "은퇴 생활 유지 구간"));
                        return '<tr><td><strong>' + m.age + '세</strong></td><td>' + escHtml(desc) + '</td><td class="num" style="color:' + (m.asset > 0 ? "#0f766e" : "#dc2626") + ';">' + escHtml(formatMan(m.asset)) + '</td></tr>';
                      }).join("") +
                    '</tbody>' +
                  '</table>' +
                '</div>' +
                '<div class="vrc-footer-links">' +
                  '<a class="vrc-link-pill" href="./tax-shield-sim.html">연금저축·IRP·ISA 절세 복리 →</a>' +
                  '<a class="vrc-link-pill" href="./money-checkup.html">내 월급 30초 종합 건강검진 →</a>' +
                  '<a class="vrc-link-pill" href="./loan-refinance.html">은퇴 전 대출 이자 줄이기 →</a>' +
                '</div>' +
              '</div>' +
            '</section>' +
          '</div>' +

          '<div class="vrc-disclaimer">' +
            '※ 본 시뮬레이션은 연 물가상승률 2.2%를 차감한 실질 현재가치 기준 단순 추정이며(서버 전송 0바이트 · 특정 연금/금융상품 권유 아님), 실제 국민연금·주택연금 수령액과 세금·건강보험료는 가입 이력 및 법령 개정에 따라 달라집니다.' +
          '</div>' +
        '</div>';

      bindEvents();
    }

    function bindEvents() {
      var pfBtn = root.querySelector("#vrcLoadPortfolioBtn");
      if (pfBtn) {
        pfBtn.addEventListener("click", function () {
          var p = readPortfolioForRetire();
          if (!p) {
            state.toast = "저장된 내 순자산 데이터가 없습니다. [내 순자산] 탭에서 자산을 먼저 등록해 보세요.";
          } else {
            if (p.finAsset > 0) state.finAsset = p.finAsset;
            if (p.homePrice > 0) {
              state.homePrice = p.homePrice;
              state.useHomePension = true;
            }
            state.toast = "포트폴리오에서 금융자산 " + formatMan(state.finAsset) + (p.homePrice > 0 ? " · 보유 주택 " + formatMan(p.homePrice) : "") + "을 불러왔습니다.";
          }
          render();
        });
      }

      Array.prototype.forEach.call(root.querySelectorAll("[data-preset]"), function (chip) {
        chip.addEventListener("click", function () {
          var p = PRESETS[Number(chip.getAttribute("data-preset"))];
          if (!p) return;
          state.curAge = p.curAge;
          state.retireAge = p.retireAge;
          state.finAsset = p.finAsset;
          state.monthlySave = p.monthlySave;
          state.preRet = p.preRet;
          state.postRet = p.postRet;
          state.targetSpend = p.targetSpend;
          state.npsMonthly = p.npsMonthly;
          state.useHomePension = p.useHomePension;
          state.homePrice = p.homePrice;
          state.toast = "대표 은퇴 프리셋을 적용했습니다.";
          render();
        });
      });

      var numMap = [
        ["#vrcCurAge", "curAge"],
        ["#vrcRetireAge", "retireAge"],
        ["#vrcFinAsset", "finAsset"],
        ["#vrcMonthlySave", "monthlySave"],
        ["#vrcPreRet", "preRet"],
        ["#vrcPostRet", "postRet"],
        ["#vrcSpend", "targetSpend"],
        ["#vrcNps", "npsMonthly"],
        ["#vrcHomePrice", "homePrice"]
      ];
      numMap.forEach(function (pair) {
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

      var chkHome = root.querySelector("#vrcUseHome");
      if (chkHome) {
        chkHome.addEventListener("change", function () {
          state.useHomePension = chkHome.checked;
          render();
        });
      }
    }

    render();
  }

  global.ValusRetireCashflow = {
    mount: mount,
    simulateRetirement: simulateRetirement,
    calcExtraMonthlySaveFor100: calcExtraMonthlySaveFor100,
    estHomePensionMan: estHomePensionMan
  };

  document.addEventListener("DOMContentLoaded", function () {
    var el = document.getElementById("valusRetireCashflowApp");
    if (el) mount(el);
  });
})(window);

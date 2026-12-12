/**
 * Valus Lab — 월배당·복리 은퇴(FIRE) & 첫 1억 달성 10초 시뮬레이터
 *
 * - 완전 격리 전역 API: window.ValusFirePlanner.mount(containerEl, options)
 * - 서버 호출·외부 라이브러리 0개 (100% 브라우저 로컬 계산 및 localStorage 저장)
 * - 법무 안전: 복리·배당 일반 산식 참고용 시뮬레이터이며 특정 상품 권유나 수익 확정을 제공하지 않음
 */
(function (global) {
  "use strict";

  var STORAGE_KEY = "valus_vfp_state_v1";

  var PRESETS = [
    {
      id: "first_1eok",
      label: "첫 1억 도전 (월 180만)",
      activeTab: "fire",
      currentAsset: 1500,
      monthlySave: 180,
      annualReturn: 6.0,
      targetAsset: 10000,
      targetMonthlyDiv: 100,
      divYield: 4.2,
      taxAdvantaged: false
    },
    {
      id: "fire_15eok",
      label: "15억 FIRE 은퇴 (월 350만)",
      activeTab: "fire",
      currentAsset: 15000,
      monthlySave: 350,
      annualReturn: 7.0,
      targetAsset: 150000,
      targetMonthlyDiv: 300,
      divYield: 4.2,
      taxAdvantaged: true
    },
    {
      id: "div_200",
      label: "월배당 200만 현금흐름",
      activeTab: "div",
      currentAsset: 12000,
      monthlySave: 250,
      annualReturn: 6.5,
      targetAsset: 100000,
      targetMonthlyDiv: 200,
      divYield: 4.2,
      taxAdvantaged: true
    }
  ];

  function formatManwon(val) {
    var n = Math.round(Number(val) || 0);
    if (n === 0) return "0원";
    var sign = n < 0 ? "-" : "";
    var abs = Math.abs(n);
    var eok = Math.floor(abs / 10000);
    var rem = abs % 10000;
    if (eok > 0 && rem > 0) return sign + eok + "억 " + rem.toLocaleString("ko-KR") + "만 원";
    if (eok > 0) return sign + eok + "억 원";
    return sign + rem.toLocaleString("ko-KR") + "만 원";
  }

  function formatMonths(totalMonths) {
    if (totalMonths <= 0) return "이미 달성";
    if (totalMonths > 480) return "40년 이상";
    var y = Math.floor(totalMonths / 12);
    var m = totalMonths % 12;
    if (y > 0 && m > 0) return y + "년 " + m + "개월";
    if (y > 0) return y + "년";
    return m + "개월";
  }

  function loadState() {
    var d = PRESETS[1];
    var defaults = Object.assign({}, d);
    try {
      var raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      var p = JSON.parse(raw);
      if (!p || typeof p !== "object") return defaults;
      return {
        activeTab: p.activeTab === "div" ? "div" : "fire",
        currentAsset: Number(p.currentAsset) >= 0 ? Number(p.currentAsset) : defaults.currentAsset,
        monthlySave: Number(p.monthlySave) >= 0 ? Number(p.monthlySave) : defaults.monthlySave,
        annualReturn: Number(p.annualReturn) >= 0 ? Math.min(25, Number(p.annualReturn)) : defaults.annualReturn,
        targetAsset: Number(p.targetAsset) >= 0 ? Number(p.targetAsset) : defaults.targetAsset,
        targetMonthlyDiv: Number(p.targetMonthlyDiv) >= 0 ? Number(p.targetMonthlyDiv) : defaults.targetMonthlyDiv,
        divYield: Number(p.divYield) >= 0.1 ? Math.min(15, Number(p.divYield)) : defaults.divYield,
        taxAdvantaged: Boolean(p.taxAdvantaged)
      };
    } catch (e) {
      return defaults;
    }
  }

  function saveState(state) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch (e) {}
  }

  /** 탭 1: 복리 FIRE & 다음 1억 달성 시뮬레이션 (만원 단위) */
  function evaluateFire(state) {
    var cur = Math.max(0, state.currentAsset);
    var mSave = Math.max(0, state.monthlySave);
    var rMonthly = (Math.max(0, state.annualReturn) / 100) / 12;
    var target = Math.max(100, state.targetAsset);

    // 다음 1억 단위 마일스톤
    var next1eokTarget = (Math.floor(cur / 10000) + 1) * 10000;
    var monthsToTarget = cur >= target ? 0 : 481;
    var monthsToNext1eok = 481;

    var bal = cur;
    var principal = cur;
    var points = [{ year: 0, total: bal, principal: principal }];
    var reachedPrincipal = principal;
    var reachedTotal = bal;

    for (var m = 1; m <= 480; m++) {
      bal = bal * (1 + rMonthly) + mSave;
      principal += mSave;
      if (monthsToNext1eok === 481 && bal >= next1eokTarget) {
        monthsToNext1eok = m;
      }
      if (monthsToTarget === 481 && bal >= target) {
        monthsToTarget = m;
        reachedPrincipal = principal;
        reachedTotal = bal;
      }
      if (m % 12 === 0) {
        points.push({ year: m / 12, total: bal, principal: principal });
      }
    }

    if (monthsToTarget === 0) {
      reachedPrincipal = cur;
      reachedTotal = cur;
    } else if (monthsToTarget > 480) {
      reachedPrincipal = principal;
      reachedTotal = bal;
    }

    // 차트 표시 연수 (목표 도달 + 2년, 최소 5년 · 최대 25년)
    var chartYears = monthsToTarget > 0 && monthsToTarget <= 480
      ? Math.max(5, Math.min(25, Math.ceil(monthsToTarget / 12) + 2))
      : 15;
    var chartPoints = points.slice(0, chartYears + 1);

    var compoundGain = Math.max(0, Math.round(reachedTotal - reachedPrincipal));
    var rule4Monthly = Math.round((target * 0.04) / 12);

    return {
      monthsToTarget: monthsToTarget,
      monthsToNext1eok: monthsToNext1eok,
      next1eokTarget: next1eokTarget,
      reachedPrincipal: Math.round(reachedPrincipal),
      compoundGain: compoundGain,
      rule4Monthly: rule4Monthly,
      chartPoints: chartPoints,
      chartYears: chartYears
    };
  }

  /** 탭 2: 월배당·이자 현금흐름 역산 (만원 단위) */
  function evaluateDiv(state) {
    var targetMonthly = Math.max(0, state.targetMonthlyDiv);
    var annualNet = targetMonthly * 12;
    var y = Math.max(0.1, state.divYield) / 100;
    // 일반계좌 배당소득세 15.4% vs ISA·연금저축 저율(약 5.5% 가정)
    var taxRateGeneral = 0.154;
    var taxRateAdv = 0.055;
    var activeTax = state.taxAdvantaged ? taxRateAdv : taxRateGeneral;

    var requiredActive = Math.round(annualNet / (y * (1 - activeTax)));
    var requiredGeneral = Math.round(annualNet / (y * (1 - taxRateGeneral)));
    var requiredAdv = Math.round(annualNet / (y * (1 - taxRateAdv)));

    // 일반계좌 대비 연간 세금 절감액(목표 원금 기준)
    var annualTaxSave = Math.round((requiredActive * y) * (taxRateGeneral - taxRateAdv));
    var currentMonthlyDiv = Math.round((Math.max(0, state.currentAsset) * y * (1 - activeTax)) / 12);
    var progressPct = requiredActive > 0 ? Math.min(100, Math.round((Math.max(0, state.currentAsset) / requiredActive) * 100)) : 0;

    return {
      requiredActive: requiredActive,
      requiredGeneral: requiredGeneral,
      requiredAdv: requiredAdv,
      annualTaxSave: annualTaxSave,
      currentMonthlyDiv: currentMonthlyDiv,
      progressPct: progressPct
    };
  }

  /** 순수 SVG 복리 성장 곡선 렌더링 */
  function buildSvgChart(points, target) {
    if (!points || points.length < 2) return "";
    var W = 360;
    var H = 136;
    var padL = 8;
    var padR = 8;
    var padT = 12;
    var padB = 22;
    var innerW = W - padL - padR;
    var innerH = H - padT - padB;

    var maxVal = Math.max(target, points[points.length - 1].total, 1000);
    var maxYear = points[points.length - 1].year || 1;

    function sx(yr) { return padL + (yr / maxYear) * innerW; }
    function sy(v) { return padT + innerH - (Math.min(maxVal, Math.max(0, v)) / maxVal) * innerH; }

    var lineTot = points.map(function (pt, idx) {
      return (idx === 0 ? "M" : "L") + sx(pt.year).toFixed(1) + " " + sy(pt.total).toFixed(1);
    }).join(" ");

    var areaTot = lineTot + " L" + sx(maxYear).toFixed(1) + " " + (padT + innerH) + " L" + sx(0).toFixed(1) + " " + (padT + innerH) + " Z";

    var linePri = points.map(function (pt, idx) {
      return (idx === 0 ? "M" : "L") + sx(pt.year).toFixed(1) + " " + sy(pt.principal).toFixed(1);
    }).join(" ");

    var targetY = sy(target).toFixed(1);
    var midYr = Math.round(maxYear / 2);

    return (
      '<svg class="vfp-chart-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="연도별 원금 누적 대 복리 총자산 곡선">' +
        '<defs><linearGradient id="vfpGrad" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#3182f6" stop-opacity="0.22" />' +
          '<stop offset="100%" stop-color="#3182f6" stop-opacity="0.02" />' +
        "</linearGradient></defs>" +
        '<line x1="' + padL + '" y1="' + targetY + '" x2="' + (W - padR) + '" y2="' + targetY + '" stroke="#12b76a" stroke-width="1" stroke-dasharray="4 3" />' +
        '<path d="' + areaTot + '" fill="url(#vfpGrad)" />' +
        '<path d="' + linePri + '" fill="none" stroke="#94a3b8" stroke-width="2" stroke-dasharray="3 3" />' +
        '<path d="' + lineTot + '" fill="none" stroke="#3182f6" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />' +
        '<text x="' + padL + '" y="' + (H - 5) + '" font-size="10" fill="#6b7684">현재</text>' +
        '<text x="' + sx(midYr).toFixed(1) + '" y="' + (H - 5) + '" text-anchor="middle" font-size="10" fill="#6b7684">' + midYr + "년 후</text>" +
        '<text x="' + (W - padR) + '" y="' + (H - 5) + '" text-anchor="end" font-size="10" fill="#6b7684">' + maxYear + "년 후</text>" +
      "</svg>"
    );
  }

  function buildCopyText(state, fire, div) {
    if (state.activeTab === "fire") {
      return [
        "[Valus Lab 복리 은퇴(FIRE) & 1억 시뮬레이션]",
        "- 조건: 현재 " + formatManwon(state.currentAsset) + " · 월 " + formatManwon(state.monthlySave) + " · 연 " + state.annualReturn + "% · 목표 " + formatManwon(state.targetAsset),
        "- 목표 달성 예상 기간: " + formatMonths(fire.monthsToTarget) + " (4% 룰 월 현금흐름 약 " + formatManwon(fire.rule4Monthly) + ")",
        "- 다음 1억(" + formatManwon(fire.next1eokTarget) + ") 도달: " + formatMonths(fire.monthsToNext1eok),
        "- 누적 원금 " + formatManwon(fire.reachedPrincipal) + " + 복리 수익 " + formatManwon(fire.compoundGain),
        "※ 일반 복리 산식 기반 참고용 추정치입니다."
      ].join("\n");
    }
    return [
      "[Valus Lab 월배당·이자 현금흐름 역산 결과]",
      "- 목표: 세후 월 " + formatManwon(state.targetMonthlyDiv) + " · 연 배당/이자율 " + state.divYield + "% (" + (state.taxAdvantaged ? "ISA·연금 절세" : "일반계좌 15.4%") + ")",
      "- 필요 투자 원금: " + formatManwon(div.requiredActive) + " (현재 달성률 " + div.progressPct + "%)",
      "- 현재 자산 기준 월 예상 배당/이자: 약 " + formatManwon(div.currentMonthlyDiv),
      "※ 일반 세율 기준 참고용 추정치입니다."
    ].join("\n");
  }

  function copyText(text, onDone) {
    if (global.navigator && global.navigator.clipboard && global.navigator.clipboard.writeText) {
      global.navigator.clipboard.writeText(text).then(
        function () { onDone(true); },
        function () { fallbackCopy(text, onDone); }
      );
    } else {
      fallbackCopy(text, onDone);
    }
  }

  function fallbackCopy(text, onDone) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      onDone(Boolean(ok));
    } catch (e) {
      onDone(false);
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function mount(containerEl, options) {
    if (!containerEl) return null;
    var opts = options || {};
    var state = loadState();

    containerEl.innerHTML = "";
    var root = document.createElement("section");
    root.className = "vfp-root";
    root.setAttribute("aria-label", "월배당 복리 은퇴 FIRE 및 첫 1억 시뮬레이터");
    containerEl.appendChild(root);

    function renderSkeleton() {
      var presetsHtml = PRESETS.map(function (p) {
        return '<button type="button" class="vfp-preset-btn" data-vfp-preset="' + p.id + '" aria-pressed="false">' + escapeHtml(p.label) + "</button>";
      }).join("");

      root.innerHTML =
        '<header class="vfp-header">' +
          "<div>" +
            '<span class="vfp-kicker">복리 자산 성장 · 월배당 현금흐름 역산</span>' +
            '<h2 class="vfp-title">첫 1억 · 은퇴(FIRE) &amp; 월배당 10초 시뮬레이터</h2>' +
            '<p class="vfp-subtitle">매월 저축·투자 시 목표 자산 도달 기간과 원하는 월배당을 받기 위한 필요 원금을 한 번에 계산하세요.</p>' +
          "</div>" +
          '<button type="button" class="vfp-copy-btn" data-vfp-copy>결과 요약 복사</button>' +
        "</header>" +

        '<div class="vfp-tabs" role="tablist" aria-label="시뮬레이터 모드">' +
          '<button type="button" class="vfp-tab" role="tab" data-vfp-tab="fire" aria-selected="true">첫 1억 · FIRE 복리</button>' +
          '<button type="button" class="vfp-tab" role="tab" data-vfp-tab="div" aria-selected="false">월배당 필요 원금 역산</button>' +
        "</div>" +

        '<div class="vfp-presets" aria-label="빠른 시나리오">' + presetsHtml + "</div>" +

        /* 패널 1: 복리 FIRE */
        '<div class="vfp-panel" data-vfp-panel="fire">' +
          '<div class="vfp-grid">' +
            '<div class="vfp-form">' +
              '<div class="vfp-field">' +
                '<div class="vfp-field-top"><label class="vfp-label" for="vfp-cur">현재 순자산</label><span class="vfp-readout vfp-num" data-vfp-ro="currentAsset"></span></div>' +
                '<div class="vfp-input-wrap"><input id="vfp-cur" type="number" min="0" step="500" class="vfp-input vfp-num" data-vfp-num="currentAsset" /><span class="vfp-unit">만 원</span></div>' +
              "</div>" +
              '<div class="vfp-field-row">' +
                '<div class="vfp-field">' +
                  '<div class="vfp-field-top"><label class="vfp-label" for="vfp-ms">월 적립액</label><span class="vfp-readout vfp-num" data-vfp-ro="monthlySave"></span></div>' +
                  '<div class="vfp-input-wrap"><input id="vfp-ms" type="number" min="0" step="10" class="vfp-input vfp-num" data-vfp-num="monthlySave" /><span class="vfp-unit">만 원</span></div>' +
                "</div>" +
                '<div class="vfp-field">' +
                  '<label class="vfp-label" for="vfp-ret">예상 연 수익률</label>' +
                  '<div class="vfp-input-wrap"><input id="vfp-ret" type="number" min="0" max="25" step="0.5" class="vfp-input vfp-num" data-vfp-num="annualReturn" /><span class="vfp-unit">%</span></div>' +
                "</div>" +
              "</div>" +
              '<div class="vfp-field">' +
                '<div class="vfp-field-top"><label class="vfp-label" for="vfp-tgt">목표 자산 (은퇴·FIRE)</label><span class="vfp-readout vfp-num" data-vfp-ro="targetAsset"></span></div>' +
                '<div class="vfp-input-wrap"><input id="vfp-tgt" type="number" min="100" step="1000" class="vfp-input vfp-num" data-vfp-num="targetAsset" /><span class="vfp-unit">만 원</span></div>' +
              "</div>" +
              '<div class="vfp-hint">매월 말 동일 금액을 적립하고 월 복리로 재투자하는 일반 가정으로 계산합니다.</div>' +
            "</div>" +

            '<div class="vfp-result" aria-live="polite">' +
              '<div class="vfp-hero">' +
                '<div class="vfp-hero-top"><span class="vfp-hero-kicker">목표 자산 도달 예상 소요 기간</span><span class="vfp-badge is-safe" data-vfp-fire-badge></span></div>' +
                '<div class="vfp-hero-main vfp-num" data-vfp-fire-time>0년</div>' +
                '<div class="vfp-hero-sub" data-vfp-fire-sub></div>' +
              "</div>" +

              '<div class="vfp-chart-box">' +
                '<div class="vfp-chart-legend">' +
                  '<span class="vfp-legend-pair">' +
                    '<span><i class="vfp-dot" style="background:#3182f6"></i>복리 총자산</span>' +
                    '<span><i class="vfp-dot" style="background:#94a3b8"></i>원금 누적</span>' +
                  "</span>" +
                  '<span class="vfp-num" style="color:#12b76a;font-weight:700;" data-vfp-chart-cap></span>' +
                "</div>" +
                '<div data-vfp-chart-host></div>' +
              "</div>" +

              '<div class="vfp-rows">' +
                '<div class="vfp-row"><span class="vfp-row-k" data-vfp-next-lbl>다음 1억 돌파까지</span><span class="vfp-row-v is-primary vfp-num" data-vfp-next-time>0년</span></div>' +
                '<div class="vfp-row"><span class="vfp-row-k">도달 시 누적 납입 원금</span><span class="vfp-row-v vfp-num" data-vfp-pri>0원</span></div>' +
                '<div class="vfp-row"><span class="vfp-row-k">도달 시 복리 수익 효과</span><span class="vfp-row-v is-safe vfp-num" data-vfp-gain>0원</span></div>' +
                '<div class="vfp-row"><span class="vfp-row-k">달성 후 연 4% 룰 월 현금흐름</span><span class="vfp-row-v vfp-num" data-vfp-r4>0원</span></div>' +
              "</div>" +
            "</div>" +
          "</div>" +
        "</div>" +

        /* 패널 2: 월배당 역산 */
        '<div class="vfp-panel" data-vfp-panel="div" hidden>' +
          '<div class="vfp-grid">' +
            '<div class="vfp-form">' +
              '<div class="vfp-field">' +
                '<div class="vfp-field-top"><label class="vfp-label" for="vfp-mdiv">희망 세후 월 배당·이자</label><span class="vfp-readout vfp-num" data-vfp-ro="targetMonthlyDiv"></span></div>' +
                '<div class="vfp-input-wrap"><input id="vfp-mdiv" type="number" min="10" step="10" class="vfp-input vfp-num" data-vfp-num="targetMonthlyDiv" /><span class="vfp-unit">만 원</span></div>' +
              "</div>" +
              '<div class="vfp-field">' +
                '<span class="vfp-label">예상 연 배당·이자율 빠른 선택</span>' +
                '<div class="vfp-yield-row">' +
                  '<button type="button" class="vfp-seg-btn" data-vfp-y="3.2" aria-pressed="false">예금·채권 3.2%</button>' +
                  '<button type="button" class="vfp-seg-btn" data-vfp-y="4.2" aria-pressed="true">배당성장 4.2%</button>' +
                  '<button type="button" class="vfp-seg-btn" data-vfp-y="6.0" aria-pressed="false">고배당 6.0%</button>' +
                "</div>" +
              "</div>" +
              '<div class="vfp-field">' +
                '<label class="vfp-label" for="vfp-dy">직접 수익률 입력 (세전 연 %)</label>' +
                '<div class="vfp-input-wrap"><input id="vfp-dy" type="number" min="0.5" max="15" step="0.1" class="vfp-input vfp-num" data-vfp-num="divYield" /><span class="vfp-unit">%</span></div>' +
              "</div>" +
              '<div class="vfp-field">' +
                '<span class="vfp-label">계좌 과세 유형</span>' +
                '<div class="vfp-seg-2">' +
                  '<button type="button" class="vfp-seg-btn" data-vfp-tax="0" aria-pressed="true">일반계좌 (15.4%)</button>' +
                  '<button type="button" class="vfp-seg-btn" data-vfp-tax="1" aria-pressed="false">ISA·연금 절세</button>' +
                "</div>" +
              "</div>" +
            "</div>" +

            '<div class="vfp-result" aria-live="polite">' +
              '<div class="vfp-hero">' +
                '<div class="vfp-hero-top"><span class="vfp-hero-kicker">목표 월 현금흐름 필요 투자 원금</span><span class="vfp-badge is-safe" data-vfp-div-badge></span></div>' +
                '<div class="vfp-hero-main vfp-num" data-vfp-div-req>0원</div>' +
                '<div class="vfp-hero-sub" data-vfp-div-sub></div>' +
              "</div>" +

              '<div class="vfp-prog-wrap">' +
                '<div class="vfp-prog-head"><span>현재 순자산 기준 달성률</span><span class="vfp-num" data-vfp-div-pct>0%</span></div>' +
                '<div class="vfp-prog-track"><div class="vfp-prog-fill" data-vfp-div-bar style="width:0%"></div></div>' +
              "</div>" +

              '<div class="vfp-rows">' +
                '<div class="vfp-row"><span class="vfp-row-k">현재 자산 기준 예상 월 배당</span><span class="vfp-row-v is-primary vfp-num" data-vfp-cur-div>0원</span></div>' +
                '<div class="vfp-row"><span class="vfp-row-k">일반계좌(15.4%) 필요 원금</span><span class="vfp-row-v vfp-num" data-vfp-req-gen>0원</span></div>' +
                '<div class="vfp-row"><span class="vfp-row-k">ISA·연금 절세 시 필요 원금</span><span class="vfp-row-v is-safe vfp-num" data-vfp-req-adv>0원</span></div>' +
                '<div class="vfp-row"><span class="vfp-row-k">절세 계좌 활용 시 연 세금 절감</span><span class="vfp-row-v is-safe vfp-num" data-vfp-tax-save>0원</span></div>' +
              "</div>" +
            "</div>" +
          "</div>" +
        "</div>" +

        '<footer class="vfp-disclaimer">' +
          "※ 본 시뮬레이터는 복리·배당 일반 산식과 기본 세율을 적용한 <strong>참고용 추정 도구</strong>이며, 특정 금융상품에 대한 투자 권유나 미래 수익 확정을 제공하지 않습니다. 물가 상승률·세법 개정·시장 변동성에 따라 실제 결과는 달라질 수 있습니다." +
        "</footer>";
    }

    function setTab(tabId) {
      state.activeTab = tabId === "div" ? "div" : "fire";
      saveState(state);
      root.querySelectorAll("[data-vfp-tab]").forEach(function (b) {
        b.setAttribute("aria-selected", String(b.getAttribute("data-vfp-tab") === state.activeTab));
      });
      root.querySelectorAll("[data-vfp-panel]").forEach(function (p) {
        p.hidden = p.getAttribute("data-vfp-panel") !== state.activeTab;
      });
    }

    function renderValues() {
      var fire = evaluateFire(state);
      var div = evaluateDiv(state);

      ["currentAsset", "monthlySave", "annualReturn", "targetAsset", "targetMonthlyDiv", "divYield"].forEach(function (k) {
        var inp = root.querySelector('[data-vfp-num="' + k + '"]');
        if (inp && document.activeElement !== inp) inp.value = String(state[k]);
      });

      ["currentAsset", "monthlySave", "targetAsset", "targetMonthlyDiv"].forEach(function (k) {
        var ro = root.querySelector('[data-vfp-ro="' + k + '"]');
        if (ro) ro.textContent = formatManwon(state[k]);
      });

      root.querySelectorAll("[data-vfp-y]").forEach(function (b) {
        var v = Number(b.getAttribute("data-vfp-y"));
        b.setAttribute("aria-pressed", String(Math.abs(v - state.divYield) < 0.05));
      });
      root.querySelectorAll("[data-vfp-tax]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(Boolean(Number(b.getAttribute("data-vfp-tax"))) === state.taxAdvantaged));
      });

      // 탭 1 렌더
      root.querySelector("[data-vfp-fire-badge]").textContent = "연 " + state.annualReturn + "% 복리";
      root.querySelector("[data-vfp-fire-time]").textContent = formatMonths(fire.monthsToTarget);
      root.querySelector("[data-vfp-fire-sub]").textContent = fire.monthsToTarget === 0
        ? "이미 목표 자산(" + formatManwon(state.targetAsset) + ")에 도달했습니다."
        : "매월 " + formatManwon(state.monthlySave) + " 적립 시 " + formatManwon(state.targetAsset) + " 목표까지 약 " + formatMonths(fire.monthsToTarget) + " 소요 예상입니다.";
      root.querySelector("[data-vfp-chart-cap]").textContent = "목표 " + formatManwon(state.targetAsset);
      root.querySelector("[data-vfp-chart-host]").innerHTML = buildSvgChart(fire.chartPoints, state.targetAsset);
      root.querySelector("[data-vfp-next-lbl]").textContent = "다음 " + formatManwon(fire.next1eokTarget) + " 돌파까지";
      root.querySelector("[data-vfp-next-time]").textContent = formatMonths(fire.monthsToNext1eok);
      root.querySelector("[data-vfp-pri]").textContent = formatManwon(fire.reachedPrincipal);
      root.querySelector("[data-vfp-gain]").textContent = "+" + formatManwon(fire.compoundGain);
      root.querySelector("[data-vfp-r4]").textContent = "월 약 " + formatManwon(fire.rule4Monthly);

      // 탭 2 렌더
      root.querySelector("[data-vfp-div-badge]").textContent = state.taxAdvantaged ? "ISA·연금 절세" : "일반 15.4% 과세";
      root.querySelector("[data-vfp-div-req]").textContent = formatManwon(div.requiredActive);
      root.querySelector("[data-vfp-div-sub]").textContent = "세후 월 " + formatManwon(state.targetMonthlyDiv) + " (연 " + formatManwon(state.targetMonthlyDiv * 12) + ") 수령을 위해 연 " + state.divYield + "% 기준 필요한 원금입니다.";
      root.querySelector("[data-vfp-div-pct]").textContent = div.progressPct + "%";
      root.querySelector("[data-vfp-div-bar]").style.width = div.progressPct + "%";
      root.querySelector("[data-vfp-cur-div]").textContent = "월 약 " + formatManwon(div.currentMonthlyDiv);
      root.querySelector("[data-vfp-req-gen]").textContent = formatManwon(div.requiredGeneral);
      root.querySelector("[data-vfp-req-adv]").textContent = formatManwon(div.requiredAdv);
      root.querySelector("[data-vfp-tax-save]").textContent = "연 약 " + formatManwon(div.annualTaxSave);

      if (typeof opts.onChange === "function") {
        try { opts.onChange({ fire: fire, div: div }); } catch (e) {}
      }
    }

    function bindEvents() {
      root.addEventListener("click", function (ev) {
        var btn = ev.target.closest("button");
        if (!btn || !root.contains(btn)) return;

        var tab = btn.getAttribute("data-vfp-tab");
        if (tab) {
          setTab(tab);
          return;
        }

        var pid = btn.getAttribute("data-vfp-preset");
        if (pid) {
          for (var i = 0; i < PRESETS.length; i++) {
            if (PRESETS[i].id === pid) {
              Object.assign(state, PRESETS[i]);
              saveState(state);
              root.querySelectorAll("[data-vfp-preset]").forEach(function (b) {
                b.setAttribute("aria-pressed", String(b.getAttribute("data-vfp-preset") === pid));
              });
              setTab(state.activeTab);
              renderValues();
              break;
            }
          }
          return;
        }

        if (btn.hasAttribute("data-vfp-y")) {
          state.divYield = Number(btn.getAttribute("data-vfp-y")) || 4.2;
          saveState(state);
          renderValues();
          return;
        }

        if (btn.hasAttribute("data-vfp-tax")) {
          state.taxAdvantaged = Boolean(Number(btn.getAttribute("data-vfp-tax")));
          saveState(state);
          renderValues();
          return;
        }

        if (btn.hasAttribute("data-vfp-copy")) {
          var txt = buildCopyText(state, evaluateFire(state), evaluateDiv(state));
          copyText(txt, function () {
            var prev = btn.textContent;
            btn.textContent = "결과 요약 복사 완료";
            btn.classList.add("is-copied");
            setTimeout(function () {
              btn.textContent = prev;
              btn.classList.remove("is-copied");
            }, 1500);
          });
        }
      });

      root.addEventListener("input", function (ev) {
        var el = ev.target;
        var key = el.getAttribute("data-vfp-num");
        if (!key) return;
        state[key] = Math.max(0, Number(el.value) || 0);
        saveState(state);
        renderValues();
      });
    }

    renderSkeleton();
    bindEvents();
    setTab(state.activeTab);
    renderValues();

    return {
      getState: function () { return Object.assign({}, state); },
      evaluate: function () { return { fire: evaluateFire(state), div: evaluateDiv(state) }; },
      destroy: function () { containerEl.innerHTML = ""; }
    };
  }

  global.ValusFirePlanner = {
    version: "48.0.0",
    mount: mount,
    evaluateFire: evaluateFire,
    evaluateDiv: evaluateDiv
  };
})(typeof window !== "undefined" ? window : globalThis);

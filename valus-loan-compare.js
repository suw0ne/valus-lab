/**
 * Valus Lab — 주담대 대환(갈아타기) 절약 & 스트레스 DSR 3단계 한도 비교기
 *
 * - 완전 격리 전역 API: window.ValusLoanCompare.mount(containerEl, options)
 * - 서버 호출·외부 라이브러리 0개 (100% 브라우저 로컬 계산 및 localStorage 저장)
 * - 법무 안전: 금융위원회 스트레스 DSR 일반 산식 기반 참고용 시뮬레이터이며 실제 은행 심사 결과를 대체하지 않음
 */
(function (global) {
  "use strict";

  var STORAGE_KEY = "valus_vlc_state_v1";

  var PRESETS = [
    {
      id: "refi_3eok",
      label: "4.8%→3.8% 3억 대환",
      activeTab: "refi",
      principal: 30000,
      oldRate: 4.8,
      newRate: 3.8,
      years: 25,
      feePct: 0.6,
      income: 9000,
      creditLimit: 3000,
      carMonthly: 0,
      dsrRate: 4.2,
      dsrYears: 30,
      isMetro: true
    },
    {
      id: "dsr_matong",
      label: "연봉 1억 + 마통 5천 함정",
      activeTab: "dsr",
      principal: 40000,
      oldRate: 4.6,
      newRate: 3.9,
      years: 30,
      feePct: 0.7,
      income: 10000,
      creditLimit: 5000,
      carMonthly: 0,
      dsrRate: 4.2,
      dsrYears: 30,
      isMetro: true
    },
    {
      id: "dsr_car",
      label: "연봉 8천 + 차할부 월 60만",
      activeTab: "dsr",
      principal: 35000,
      oldRate: 4.5,
      newRate: 3.7,
      years: 30,
      feePct: 0.5,
      income: 8000,
      creditLimit: 2000,
      carMonthly: 60,
      dsrRate: 4.3,
      dsrYears: 30,
      isMetro: true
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

  function formatWon(won) {
    var n = Math.round(Number(won) || 0);
    if (n === 0) return "0원";
    var sign = n < 0 ? "-" : "";
    var abs = Math.abs(n);
    if (abs >= 100000) {
      return sign + formatManwon(Math.round(abs / 10000));
    }
    return sign + abs.toLocaleString("ko-KR") + "원";
  }

  /** 원리금균등 월 납입액 계산 (원) */
  function calcMonthlyPMT(principalWon, annualRatePct, months) {
    if (principalWon <= 0 || months <= 0) return 0;
    var r = (annualRatePct / 100) / 12;
    if (r <= 0) return principalWon / months;
    var pow = Math.pow(1 + r, months);
    return (principalWon * r * pow) / (pow - 1);
  }

  /** 월 납입 가능액으로 최대 대출 원금 역산 (원) */
  function invertPMTToPrincipal(monthlyCapWon, annualRatePct, months) {
    if (monthlyCapWon <= 0 || months <= 0) return 0;
    var r = (annualRatePct / 100) / 12;
    if (r <= 0) return monthlyCapWon * months;
    var pow = Math.pow(1 + r, months);
    return (monthlyCapWon * (pow - 1)) / (r * pow);
  }

  function loadState() {
    var d = PRESETS[0];
    var defaults = Object.assign({}, d);
    try {
      var raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      var p = JSON.parse(raw);
      if (!p || typeof p !== "object") return defaults;
      return {
        activeTab: p.activeTab === "dsr" ? "dsr" : "refi",
        principal: Number(p.principal) >= 0 ? Number(p.principal) : defaults.principal,
        oldRate: Number(p.oldRate) >= 0 ? Number(p.oldRate) : defaults.oldRate,
        newRate: Number(p.newRate) >= 0 ? Number(p.newRate) : defaults.newRate,
        years: Math.max(1, Math.min(40, Number(p.years) || defaults.years)),
        feePct: Number(p.feePct) >= 0 ? Number(p.feePct) : defaults.feePct,
        income: Number(p.income) >= 0 ? Number(p.income) : defaults.income,
        creditLimit: Number(p.creditLimit) >= 0 ? Number(p.creditLimit) : defaults.creditLimit,
        carMonthly: Number(p.carMonthly) >= 0 ? Number(p.carMonthly) : defaults.carMonthly,
        dsrRate: Number(p.dsrRate) >= 0 ? Number(p.dsrRate) : defaults.dsrRate,
        dsrYears: Math.max(5, Math.min(40, Number(p.dsrYears) || defaults.dsrYears)),
        isMetro: p.isMetro !== undefined ? Boolean(p.isMetro) : defaults.isMetro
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

  /** 탭 1: 대환대출 절약 계산 */
  function evaluateRefi(state) {
    var pWon = Math.max(0, state.principal) * 10000;
    var months = Math.max(1, Math.round(state.years)) * 12;
    var oldM = calcMonthlyPMT(pWon, state.oldRate, months);
    var newM = calcMonthlyPMT(pWon, state.newRate, months);
    var monthlySave = Math.round(oldM - newM);
    var totalInterestSave = Math.round((oldM - newM) * months);
    var feeWon = Math.round(pWon * (Math.max(0, state.feePct) / 100));
    var netSave = totalInterestSave - feeWon;
    var breakEvenMonths = monthlySave > 0 ? Math.ceil(feeWon / monthlySave) : 999;

    // 대환 기준 원금균등 첫 달 납입액 비교 참고
    var newPrincipalFirst = pWon > 0 ? Math.round((pWon / months) + (pWon * (state.newRate / 100) / 12)) : 0;

    var status = "warn";
    var badge = "조건 재확인";
    if (monthlySave <= 0) {
      status = "danger";
      badge = "갈아타기 불리";
    } else if (netSave > 0 && breakEvenMonths <= 24) {
      status = "safe";
      badge = "갈아타기 유리";
    } else if (netSave > 0) {
      status = "warn";
      badge = "장기 유지 시 유리";
    } else {
      status = "danger";
      badge = "수수료 부담 큼";
    }

    return {
      oldM: Math.round(oldM),
      newM: Math.round(newM),
      monthlySave: monthlySave,
      totalInterestSave: totalInterestSave,
      feeWon: feeWon,
      netSave: netSave,
      breakEvenMonths: breakEvenMonths,
      newPrincipalFirst: newPrincipalFirst,
      status: status,
      badge: badge
    };
  }

  /** 탭 2: 스트레스 DSR 3단계 + 마통·차할부 한도 삭감 진단 */
  function evaluateDSR(state) {
    var annualIncomeWon = Math.max(0, state.income) * 10000;
    var annualDsrCap = annualIncomeWon * 0.40; // 은행권 DSR 40%
    var stressAdd = state.isMetro ? 1.5 : 0.75; // 수도권 1.5%p / 비수도권 0.75%p (3단계 일반 기준)
    var appliedRate = Math.max(0.5, state.dsrRate) + stressAdd;
    var months = Math.max(5, Math.round(state.dsrYears)) * 12;

    // 마이너스통장/신용대출 한도 전액 5년(60개월) 금리 5.5% 원리금 환산
    var creditAnnualWon = calcMonthlyPMT(Math.max(0, state.creditLimit) * 10000, 5.5, 60) * 12;
    var carAnnualWon = Math.max(0, state.carMonthly) * 10000 * 12;
    var existingAnnualDebt = creditAnnualWon + carAnnualWon;

    var cleanMonthlyCap = annualDsrCap / 12;
    var currentMonthlyCap = Math.max(0, (annualDsrCap - existingAnnualDebt) / 12);

    var cleanMaxWon = Math.round(invertPMTToPrincipal(cleanMonthlyCap, appliedRate, months));
    var currentMaxWon = Math.round(invertPMTToPrincipal(currentMonthlyCap, appliedRate, months));
    var lostLimitWon = Math.max(0, cleanMaxWon - currentMaxWon);

    // 실제 금리(스트레스 가산 제외) 기준 최대 한도 대출 시 월 원리금
    var actualMonthlyWon = Math.round(calcMonthlyPMT(currentMaxWon, state.dsrRate, months));

    var status = "safe";
    var badge = "기존 부채 영향 낮음";
    if (lostLimitWon >= 100000000) {
      status = "danger";
      badge = "한도 1억+ 삭감 주의";
    } else if (lostLimitWon >= 30000000) {
      status = "warn";
      badge = "정리 시 한도 확대";
    }

    return {
      stressAdd: stressAdd,
      appliedRate: appliedRate,
      existingAnnualDebt: Math.round(existingAnnualDebt),
      cleanMaxWon: cleanMaxWon,
      currentMaxWon: currentMaxWon,
      lostLimitWon: lostLimitWon,
      actualMonthlyWon: actualMonthlyWon,
      status: status,
      badge: badge
    };
  }

  function buildCopyText(state, refi, dsr) {
    if (state.activeTab === "refi") {
      return [
        "[Valus Lab 주담대 대환(갈아타기) 절약 진단]",
        "- 조건: 잔여 " + formatManwon(state.principal) + " / " + state.oldRate + "% → " + state.newRate + "% / " + state.years + "년 / 중도수수료 " + state.feePct + "%",
        "- 월 납입금: " + formatWon(refi.oldM) + " → " + formatWon(refi.newM) + " (월 " + formatWon(refi.monthlySave) + " 절감)",
        "- 중도수수료 제외 순절감 이익: " + formatWon(refi.netSave) + " (손익분기 " + (refi.breakEvenMonths >= 999 ? "불가" : refi.breakEvenMonths + "개월") + ")",
        "※ 일반 산식 기준 참고용 추정치이며 실제 금융기관 심사 결과와 다를 수 있습니다."
      ].join("\n");
    }
    return [
      "[Valus Lab 스트레스 DSR 3단계 한도 진단]",
      "- 조건: 연소득 " + formatManwon(state.income) + " / " + (state.isMetro ? "수도권(+1.5%p)" : "비수도권(+0.75%p)") + " / 적용금리 " + dsr.appliedRate.toFixed(2) + "%",
      "- 기존 부채: 마통·신용 한도 " + formatManwon(state.creditLimit) + " + 차할부 월 " + formatManwon(state.carMonthly),
      "- 현재 최대 주담대 한도: " + formatWon(dsr.currentMaxWon) + " (부채 정리 시 " + formatWon(dsr.cleanMaxWon) + ")",
      "- 기존 부채로 삭감된 주담대 한도: -" + formatWon(dsr.lostLimitWon),
      "※ DSR 40% 일반 산식 기반 참고용 추정치이며 실제 은행 심사 결과와 다를 수 있습니다."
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
    root.className = "vlc-root";
    root.setAttribute("aria-label", "주담대 대환 절약 및 스트레스 DSR 3단계 한도 비교기");
    containerEl.appendChild(root);

    function renderSkeleton() {
      var presetsHtml = PRESETS.map(function (p) {
        return '<button type="button" class="vlc-preset-btn" data-vlc-preset="' + p.id + '" aria-pressed="false">' + escapeHtml(p.label) + "</button>";
      }).join("");

      root.innerHTML =
        '<header class="vlc-header">' +
          "<div>" +
            '<span class="vlc-kicker">대출 갈아타기 · 스트레스 DSR 3단계</span>' +
            '<h2 class="vlc-title">주담대 대환 절약 &amp; 마통·차할부 DSR 한도 비교기</h2>' +
            '<p class="vlc-subtitle">갈아타기 순이익·손익분기 개월 수와 안 쓰는 마통·차할부로 깎이는 주담대 한도를 10초 만에 확인하세요.</p>' +
          "</div>" +
          '<button type="button" class="vlc-copy-btn" data-vlc-copy>진단 결과 복사</button>' +
        "</header>" +

        '<div class="vlc-tabs" role="tablist" aria-label="대출 비교 기능 선택">' +
          '<button type="button" class="vlc-tab" role="tab" data-vlc-tab="refi" aria-selected="true">대환(갈아타기) 절약</button>' +
          '<button type="button" class="vlc-tab" role="tab" data-vlc-tab="dsr" aria-selected="false">스트레스 DSR 3단계 한도</button>' +
        "</div>" +

        '<div class="vlc-presets" aria-label="빠른 시나리오">' + presetsHtml + "</div>" +

        /* 패널 1: 대환 절약 */
        '<div class="vlc-panel" data-vlc-panel="refi">' +
          '<div class="vlc-grid">' +
            '<div class="vlc-form">' +
              '<div class="vlc-field">' +
                '<div class="vlc-field-top"><label class="vlc-label" for="vlc-princ">잔여 대출 원금</label><span class="vlc-readout vlc-num" data-vlc-ro="principal"></span></div>' +
                '<div class="vlc-input-wrap"><input id="vlc-princ" type="number" min="0" step="1000" class="vlc-input vlc-num" data-vlc-num="principal" /><span class="vlc-unit">만 원</span></div>' +
              "</div>" +
              '<div class="vlc-field-row">' +
                '<div class="vlc-field">' +
                  '<label class="vlc-label" for="vlc-oldr">현재 금리</label>' +
                  '<div class="vlc-input-wrap"><input id="vlc-oldr" type="number" min="0.5" max="15" step="0.1" class="vlc-input vlc-num" data-vlc-num="oldRate" /><span class="vlc-unit">%</span></div>' +
                "</div>" +
                '<div class="vlc-field">' +
                  '<label class="vlc-label" for="vlc-newr">갈아탈 금리</label>' +
                  '<div class="vlc-input-wrap"><input id="vlc-newr" type="number" min="0.5" max="15" step="0.1" class="vlc-input vlc-num" data-vlc-num="newRate" /><span class="vlc-unit">%</span></div>' +
                "</div>" +
              "</div>" +
              '<div class="vlc-field-row">' +
                '<div class="vlc-field">' +
                  '<label class="vlc-label" for="vlc-yrs">잔여 만기</label>' +
                  '<div class="vlc-input-wrap"><input id="vlc-yrs" type="number" min="1" max="40" step="1" class="vlc-input vlc-num" data-vlc-num="years" /><span class="vlc-unit">년</span></div>' +
                "</div>" +
                '<div class="vlc-field">' +
                  '<label class="vlc-label" for="vlc-fee">중도상환수수료</label>' +
                  '<div class="vlc-input-wrap"><input id="vlc-fee" type="number" min="0" max="3" step="0.1" class="vlc-input vlc-num" data-vlc-num="feePct" /><span class="vlc-unit">%</span></div>' +
                "</div>" +
              "</div>" +
              '<div class="vlc-hint">대출 실행 3년 경과 시 대부분 중도상환수수료가 면제(0%)되므로 실제 약정서를 확인해 입력하세요.</div>' +
            "</div>" +

            '<div class="vlc-result" aria-live="polite">' +
              '<div class="vlc-hero">' +
                '<div class="vlc-hero-top"><span class="vlc-hero-kicker">수수료 제외 총 순절감 이익</span><span class="vlc-badge is-safe" data-vlc-refi-badge></span></div>' +
                '<div class="vlc-hero-main is-gain vlc-num" data-vlc-refi-net>0원</div>' +
                '<div class="vlc-hero-sub" data-vlc-refi-sub></div>' +
              "</div>" +

              '<div class="vlc-bars">' +
                '<div class="vlc-bar-item">' +
                  '<div class="vlc-bar-head"><span>현재 월 원리금</span><span class="vlc-num" data-vlc-oldm>0원</span></div>' +
                  '<div class="vlc-bar-track"><div class="vlc-bar-fill is-old" data-vlc-bar-old style="width:100%"></div></div>' +
                "</div>" +
                '<div class="vlc-bar-item">' +
                  '<div class="vlc-bar-head"><span>대환 후 월 원리금</span><span class="vlc-num" data-vlc-newm>0원</span></div>' +
                  '<div class="vlc-bar-track"><div class="vlc-bar-fill is-new" data-vlc-bar-new style="width:80%"></div></div>' +
                "</div>" +
              "</div>" +

              '<div class="vlc-rows">' +
                '<div class="vlc-row"><span class="vlc-row-k">월 납입금 절감액</span><span class="vlc-row-v is-safe vlc-num" data-vlc-msave>0원</span></div>' +
                '<div class="vlc-row"><span class="vlc-row-k">중도상환수수료 부담</span><span class="vlc-row-v vlc-num" data-vlc-fee-amt>0원</span></div>' +
                '<div class="vlc-row"><span class="vlc-row-k">수수료 회수 기간 (손익분기)</span><span class="vlc-row-v vlc-num" data-vlc-be>0개월</span></div>' +
                '<div class="vlc-row"><span class="vlc-row-k">참고: 원금균등 대환 시 첫 달</span><span class="vlc-row-v vlc-num" data-vlc-pfirst>0원</span></div>' +
              "</div>" +
            "</div>" +
          "</div>" +
        "</div>" +

        /* 패널 2: 스트레스 DSR 3단계 */
        '<div class="vlc-panel" data-vlc-panel="dsr" hidden>' +
          '<div class="vlc-grid">' +
            '<div class="vlc-form">' +
              '<div class="vlc-field">' +
                '<span class="vlc-label">주택 소재지 (스트레스 DSR 3단계 가산금리)</span>' +
                '<div class="vlc-seg">' +
                  '<button type="button" class="vlc-seg-btn" data-vlc-metro="1" aria-pressed="true">수도권 (+1.50%p)</button>' +
                  '<button type="button" class="vlc-seg-btn" data-vlc-metro="0" aria-pressed="false">비수도권 (+0.75%p)</button>' +
                "</div>" +
              "</div>" +
              '<div class="vlc-field">' +
                '<div class="vlc-field-top"><label class="vlc-label" for="vlc-inc">연소득 (부부합산 세전)</label><span class="vlc-readout vlc-num" data-vlc-ro="income"></span></div>' +
                '<div class="vlc-input-wrap"><input id="vlc-inc" type="number" min="0" step="500" class="vlc-input vlc-num" data-vlc-num="income" /><span class="vlc-unit">만 원</span></div>' +
              "</div>" +
              '<div class="vlc-field-row">' +
                '<div class="vlc-field">' +
                  '<div class="vlc-field-top"><label class="vlc-label" for="vlc-cl">마통·신용</label><span class="vlc-readout vlc-num" data-vlc-ro="creditLimit"></span></div>' +
                  '<div class="vlc-input-wrap"><input id="vlc-cl" type="number" min="0" step="500" class="vlc-input vlc-num" data-vlc-num="creditLimit" /><span class="vlc-unit">만 원</span></div>' +
                "</div>" +
                '<div class="vlc-field">' +
                  '<div class="vlc-field-top"><label class="vlc-label" for="vlc-car">차할부 월납</label><span class="vlc-readout vlc-num" data-vlc-ro="carMonthly"></span></div>' +
                  '<div class="vlc-input-wrap"><input id="vlc-car" type="number" min="0" step="10" class="vlc-input vlc-num" data-vlc-num="carMonthly" /><span class="vlc-unit">만 원</span></div>' +
                "</div>" +
              "</div>" +
              '<div class="vlc-field-row">' +
                '<div class="vlc-field">' +
                  '<label class="vlc-label" for="vlc-dr">주담대 금리</label>' +
                  '<div class="vlc-input-wrap"><input id="vlc-dr" type="number" min="1" max="12" step="0.1" class="vlc-input vlc-num" data-vlc-num="dsrRate" /><span class="vlc-unit">%</span></div>' +
                "</div>" +
                '<div class="vlc-field">' +
                  '<label class="vlc-label" for="vlc-dy">대출 만기</label>' +
                  '<div class="vlc-input-wrap"><input id="vlc-dy" type="number" min="5" max="40" step="5" class="vlc-input vlc-num" data-vlc-num="dsrYears" /><span class="vlc-unit">년</span></div>' +
                "</div>" +
              "</div>" +
              '<div class="vlc-hint">마이너스통장은 실제 사용액이 0원이어도 약정 한도 전액이 5년 분할 상환 부채로 DSR에 반영됩니다.</div>' +
            "</div>" +

            '<div class="vlc-result" aria-live="polite">' +
              '<div class="vlc-hero">' +
                '<div class="vlc-hero-top"><span class="vlc-hero-kicker">DSR 40% 기준 현재 최대 주담대 한도</span><span class="vlc-badge is-warn" data-vlc-dsr-badge></span></div>' +
                '<div class="vlc-hero-main vlc-num" data-vlc-dsr-cur>0원</div>' +
                '<div class="vlc-hero-sub" data-vlc-dsr-sub></div>' +
              "</div>" +

              '<div class="vlc-bars">' +
                '<div class="vlc-bar-item">' +
                  '<div class="vlc-bar-head"><span>마통·차할부 없을 때 최대 한도</span><span class="vlc-num" data-vlc-dsr-clean>0원</span></div>' +
                  '<div class="vlc-bar-track"><div class="vlc-bar-fill is-clean" style="width:100%"></div></div>' +
                "</div>" +
                '<div class="vlc-bar-item">' +
                  '<div class="vlc-bar-head"><span>현재 기존 부채 반영 한도</span><span class="vlc-num" data-vlc-dsr-cur2>0원</span></div>' +
                  '<div class="vlc-bar-track"><div class="vlc-bar-fill is-cut" data-vlc-bar-dsr style="width:70%"></div></div>' +
                "</div>" +
              "</div>" +

              '<div class="vlc-rows">' +
                '<div class="vlc-row"><span class="vlc-row-k">마통·차할부로 삭감된 한도</span><span class="vlc-row-v is-danger vlc-num" data-vlc-dsr-lost>0원</span></div>' +
                '<div class="vlc-row"><span class="vlc-row-k">스트레스 DSR 적용 심사금리</span><span class="vlc-row-v vlc-num" data-vlc-dsr-app>0%</span></div>' +
                '<div class="vlc-row"><span class="vlc-row-k">기존 부채 연 환산 상환액</span><span class="vlc-row-v vlc-num" data-vlc-dsr-ex>0원</span></div>' +
                '<div class="vlc-row"><span class="vlc-row-k">최대 한도 실행 시 예상 월 원리금</span><span class="vlc-row-v vlc-num" data-vlc-dsr-pmt>0원</span></div>' +
              "</div>" +
            "</div>" +
          "</div>" +
        "</div>" +

        '<footer class="vlc-disclaimer">' +
          "※ 본 비교기는 금융위원회 스트레스 DSR 일반 산식과 원리금균등 상환식을 기반으로 한 <strong>참고용 시뮬레이터</strong>이며, 개별 은행의 내부 신용평가·주기형/혼합형 가산 비율·LTV 규제에 따라 실제 대출 한도와 금리는 달라질 수 있습니다." +
        "</footer>";
    }

    function setTab(tabId) {
      state.activeTab = tabId === "dsr" ? "dsr" : "refi";
      saveState(state);
      root.querySelectorAll("[data-vlc-tab]").forEach(function (b) {
        b.setAttribute("aria-selected", String(b.getAttribute("data-vlc-tab") === state.activeTab));
      });
      root.querySelectorAll("[data-vlc-panel]").forEach(function (p) {
        p.hidden = p.getAttribute("data-vlc-panel") !== state.activeTab;
      });
    }

    function renderValues() {
      var refi = evaluateRefi(state);
      var dsr = evaluateDSR(state);

      ["principal", "oldRate", "newRate", "years", "feePct", "income", "creditLimit", "carMonthly", "dsrRate", "dsrYears"].forEach(function (k) {
        var inp = root.querySelector('[data-vlc-num="' + k + '"]');
        if (inp && document.activeElement !== inp) inp.value = String(state[k]);
      });

      ["principal", "income", "creditLimit", "carMonthly"].forEach(function (k) {
        var ro = root.querySelector('[data-vlc-ro="' + k + '"]');
        if (ro) ro.textContent = formatManwon(state[k]);
      });

      root.querySelectorAll("[data-vlc-metro]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(Boolean(Number(b.getAttribute("data-vlc-metro"))) === state.isMetro));
      });

      // 탭 1 렌더
      var refiBadge = root.querySelector("[data-vlc-refi-badge]");
      refiBadge.className = "vlc-badge is-" + refi.status;
      refiBadge.textContent = refi.badge;
      var netEl = root.querySelector("[data-vlc-refi-net]");
      netEl.className = "vlc-hero-main vlc-num " + (refi.netSave >= 0 ? "is-gain" : "is-loss");
      netEl.textContent = (refi.netSave >= 0 ? "+" : "") + formatWon(refi.netSave);
      root.querySelector("[data-vlc-refi-sub]").textContent = refi.monthlySave > 0
        ? "매달 " + formatWon(refi.monthlySave) + "씩 줄어들며, " + refi.breakEvenMonths + "개월 유지하면 중도상환수수료를 회수합니다."
        : "갈아탈 금리가 현재 금리보다 높거나 같아 대환 실익이 없습니다.";

      var maxM = Math.max(1, refi.oldM, refi.newM);
      root.querySelector("[data-vlc-oldm]").textContent = formatWon(refi.oldM);
      root.querySelector("[data-vlc-newm]").textContent = formatWon(refi.newM);
      root.querySelector("[data-vlc-bar-old]").style.width = Math.round((refi.oldM / maxM) * 100) + "%";
      root.querySelector("[data-vlc-bar-new]").style.width = Math.round((refi.newM / maxM) * 100) + "%";
      root.querySelector("[data-vlc-msave]").textContent = (refi.monthlySave >= 0 ? "+" : "") + formatWon(refi.monthlySave);
      root.querySelector("[data-vlc-fee-amt]").textContent = formatWon(refi.feeWon);
      root.querySelector("[data-vlc-be]").textContent = refi.breakEvenMonths >= 999 ? "회수 불가" : refi.breakEvenMonths + "개월";
      root.querySelector("[data-vlc-pfirst]").textContent = formatWon(refi.newPrincipalFirst);

      // 탭 2 렌더
      var dsrBadge = root.querySelector("[data-vlc-dsr-badge]");
      dsrBadge.className = "vlc-badge is-" + dsr.status;
      dsrBadge.textContent = dsr.badge;
      root.querySelector("[data-vlc-dsr-cur]").textContent = formatWon(dsr.currentMaxWon);
      root.querySelector("[data-vlc-dsr-sub]").textContent = dsr.lostLimitWon > 0
        ? "기존 마통·차할부를 먼저 정리하면 주담대 한도가 약 " + formatWon(dsr.lostLimitWon) + " 늘어납니다."
        : "기존 신용·할부 부채가 없어 DSR 40% 최대 한도를 그대로 활용할 수 있습니다.";

      root.querySelector("[data-vlc-dsr-clean]").textContent = formatWon(dsr.cleanMaxWon);
      root.querySelector("[data-vlc-dsr-cur2]").textContent = formatWon(dsr.currentMaxWon);
      var pct = dsr.cleanMaxWon > 0 ? Math.max(4, Math.round((dsr.currentMaxWon / dsr.cleanMaxWon) * 100)) : 0;
      root.querySelector("[data-vlc-bar-dsr]").style.width = pct + "%";
      root.querySelector("[data-vlc-dsr-lost]").textContent = dsr.lostLimitWon > 0 ? "-" + formatWon(dsr.lostLimitWon) : "0원";
      root.querySelector("[data-vlc-dsr-app]").textContent = dsr.appliedRate.toFixed(2) + "% (가산 +" + dsr.stressAdd.toFixed(2) + "%p)";
      root.querySelector("[data-vlc-dsr-ex]").textContent = "연 " + formatWon(dsr.existingAnnualDebt);
      root.querySelector("[data-vlc-dsr-pmt]").textContent = "월 " + formatWon(dsr.actualMonthlyWon);

      if (typeof opts.onChange === "function") {
        try { opts.onChange({ refi: refi, dsr: dsr }); } catch (e) {}
      }
    }

    function bindEvents() {
      root.addEventListener("click", function (ev) {
        var btn = ev.target.closest("button");
        if (!btn || !root.contains(btn)) return;

        var tab = btn.getAttribute("data-vlc-tab");
        if (tab) {
          setTab(tab);
          return;
        }

        var pid = btn.getAttribute("data-vlc-preset");
        if (pid) {
          for (var i = 0; i < PRESETS.length; i++) {
            if (PRESETS[i].id === pid) {
              Object.assign(state, PRESETS[i]);
              saveState(state);
              root.querySelectorAll("[data-vlc-preset]").forEach(function (b) {
                b.setAttribute("aria-pressed", String(b.getAttribute("data-vlc-preset") === pid));
              });
              setTab(state.activeTab);
              renderValues();
              break;
            }
          }
          return;
        }

        if (btn.hasAttribute("data-vlc-metro")) {
          state.isMetro = Boolean(Number(btn.getAttribute("data-vlc-metro")));
          saveState(state);
          renderValues();
          return;
        }

        if (btn.hasAttribute("data-vlc-copy")) {
          var txt = buildCopyText(state, evaluateRefi(state), evaluateDSR(state));
          copyText(txt, function () {
            var prev = btn.textContent;
            btn.textContent = "진단 결과 복사 완료";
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
        var key = el.getAttribute("data-vlc-num");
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
      evaluate: function () { return { refi: evaluateRefi(state), dsr: evaluateDSR(state) }; },
      destroy: function () { containerEl.innerHTML = ""; }
    };
  }

  global.ValusLoanCompare = {
    version: "47.0.0",
    mount: mount,
    evaluateRefi: evaluateRefi,
    evaluateDSR: evaluateDSR
  };
})(typeof window !== "undefined" ? window : globalThis);

/**
 * Valus Lab v45.0 — 부동산 3대 세금(취득세·보유세·양도세) 통합 리포트 & A4 PDF 생성 모듈
 *
 * - 완전 격리 전역 API: window.ValusTaxReport.mount(containerEl, options)
 * - 서버 비용 0원 · 외부 라이브러리 0개 (100% 브라우저 로컬 계산 + 네이티브 A4 PDF 인쇄)
 * - 법무 안전: 현행 일반 세율 기반 참고용 시뮬레이터이며 개별 세무 자문을 대체하지 않음
 */
(function (global) {
  "use strict";

  var STORAGE_KEY = "valus_vtr_state_v1";

  /** 빠른 시나리오 프리셋 3종 (금액 단위: 만원) */
  var PRESETS = [
    {
      id: "upgrade_1house",
      label: "1주택 갈아타기 (9억→13억)",
      houseCount: 1,
      regulated: false,
      over85: false,
      firstTime: false,
      buyPrice: 90000,
      officialPrice: 63000,
      sellPrice: 130000,
      expenses: 1500,
      holdYears: 5,
      liveYears: 5
    },
    {
      id: "first_home",
      label: "생애최초 내집마련 (7억)",
      houseCount: 1,
      regulated: false,
      over85: false,
      firstTime: true,
      buyPrice: 70000,
      officialPrice: 49000,
      sellPrice: 95000,
      expenses: 1000,
      holdYears: 3,
      liveYears: 3
    },
    {
      id: "multi_2house",
      label: "조정지역 2주택 (10억→12억)",
      houseCount: 2,
      regulated: true,
      over85: true,
      firstTime: false,
      buyPrice: 100000,
      officialPrice: 70000,
      sellPrice: 120000,
      expenses: 1800,
      holdYears: 4,
      liveYears: 0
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
    if (n <= 0) return "0원";
    if (n >= 10000) {
      return formatManwon(Math.round(n / 10000));
    }
    return n.toLocaleString("ko-KR") + "원";
  }

  function loadState() {
    var d = PRESETS[0];
    var defaults = {
      houseCount: d.houseCount,
      regulated: d.regulated,
      over85: d.over85,
      firstTime: d.firstTime,
      buyPrice: d.buyPrice,
      officialPrice: d.officialPrice,
      sellPrice: d.sellPrice,
      expenses: d.expenses,
      holdYears: d.holdYears,
      liveYears: d.liveYears
    };
    try {
      var raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      var p = JSON.parse(raw);
      if (!p || typeof p !== "object") return defaults;
      return {
        houseCount: [1, 2, 3].indexOf(Number(p.houseCount)) >= 0 ? Number(p.houseCount) : defaults.houseCount,
        regulated: Boolean(p.regulated),
        over85: Boolean(p.over85),
        firstTime: Boolean(p.firstTime),
        buyPrice: Number(p.buyPrice) >= 0 ? Number(p.buyPrice) : defaults.buyPrice,
        officialPrice: Number(p.officialPrice) >= 0 ? Number(p.officialPrice) : defaults.officialPrice,
        sellPrice: Number(p.sellPrice) >= 0 ? Number(p.sellPrice) : defaults.sellPrice,
        expenses: Number(p.expenses) >= 0 ? Number(p.expenses) : defaults.expenses,
        holdYears: Math.max(0, Math.min(30, Number(p.holdYears) || 0)),
        liveYears: Math.max(0, Math.min(30, Number(p.liveYears) || 0))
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

  /** ① 취득세 계산 (단위: 원) */
  function calcAcquisitionTax(state) {
    var priceWon = Math.max(0, state.buyPrice) * 10000;
    if (priceWon <= 0) {
      return { total: 0, baseTax: 0, eduTax: 0, ruralTax: 0, discount: 0, ratePct: 0, note: "매수가액 입력 필요" };
    }

    var ratePct = 1.0;
    var eduPct = 0.1;
    var ruralPct = state.over85 ? 0.2 : 0.0;
    var isHeavy = false;

    if (state.houseCount === 1 || (state.houseCount === 2 && !state.regulated)) {
      if (priceWon <= 600000000) {
        ratePct = 1.0;
      } else if (priceWon <= 900000000) {
        ratePct = Math.round((((priceWon / 100000000) * (2 / 3) - 3)) * 100) / 100;
      } else {
        ratePct = 3.0;
      }
      eduPct = ratePct * 0.1;
    } else if ((state.houseCount === 2 && state.regulated) || (state.houseCount >= 3 && !state.regulated)) {
      ratePct = 8.0;
      eduPct = 0.4;
      ruralPct = state.over85 ? 0.6 : 0.0;
      isHeavy = true;
    } else {
      ratePct = 12.0;
      eduPct = 0.4;
      ruralPct = state.over85 ? 1.0 : 0.0;
      isHeavy = true;
    }

    var baseTax = Math.round(priceWon * (ratePct / 100));
    var eduTax = Math.round(priceWon * (eduPct / 100));
    var ruralTax = Math.round(priceWon * (ruralPct / 100));
    var discount = 0;

    if (state.firstTime && state.houseCount === 1 && !isHeavy && priceWon <= 1200000000) {
      discount = Math.min(baseTax, 2000000);
      baseTax -= discount;
    }

    var total = baseTax + eduTax + ruralTax;
    var note = "세율 " + ratePct.toFixed(2) + "% + 지방교육세 " + eduPct.toFixed(2) + "%" +
      (ruralPct > 0 ? " + 농특세 " + ruralPct.toFixed(1) + "%" : "") +
      (discount > 0 ? " (생애최초 " + formatWon(discount) + " 감면)" : "");

    return {
      total: total,
      baseTax: baseTax,
      eduTax: eduTax,
      ruralTax: ruralTax,
      discount: discount,
      ratePct: ratePct,
      note: note
    };
  }

  /** ② 연간 보유세(재산세 + 종합부동산세) 계산 (단위: 원) */
  function calcHoldingTax(state) {
    var pubWon = Math.max(0, state.officialPrice) * 10000;
    if (pubWon <= 0) {
      return { annualTotal: 0, periodTotal: 0, propTax: 0, jongbuTax: 0, note: "공시가격 입력 필요" };
    }

    // 재산세 과세표준 (1주택 공정시장가액비율 45%, 다주택 60%)
    var isSingle = state.houseCount === 1;
    var fairPropRatio = isSingle ? 0.45 : 0.60;
    var propBase = Math.round(pubWon * fairPropRatio);
    var specialRate = isSingle && pubWon <= 900000000;
    var propCore = 0;

    if (specialRate) {
      // 1주택 공시가 9억 이하 특례세율 (각 구간 0.05%p 인하)
      if (propBase <= 60000000) {
        propCore = propBase * 0.0005;
      } else if (propBase <= 150000000) {
        propCore = 30000 + (propBase - 60000000) * 0.001;
      } else if (propBase <= 300000000) {
        propCore = 120000 + (propBase - 150000000) * 0.002;
      } else {
        propCore = 420000 + (propBase - 300000000) * 0.0035;
      }
    } else {
      if (propBase <= 60000000) {
        propCore = propBase * 0.001;
      } else if (propBase <= 150000000) {
        propCore = 60000 + (propBase - 60000000) * 0.0015;
      } else if (propBase <= 300000000) {
        propCore = 195000 + (propBase - 150000000) * 0.0025;
      } else {
        propCore = 570000 + (propBase - 300000000) * 0.004;
      }
    }

    var propCity = propBase * 0.0014;
    var propEdu = propCore * 0.2;
    var propTax = Math.round(propCore + propCity + propEdu);

    // 종합부동산세 (1주택 12억 공제 / 다주택 9억 공제, 공정시장가액비율 60%)
    var jbDeduct = isSingle ? 1200000000 : 900000000;
    var jbBase = Math.max(0, Math.round((pubWon - jbDeduct) * 0.60));
    var jbCore = 0;
    if (jbBase > 0) {
      if (jbBase <= 300000000) jbCore = jbBase * 0.005;
      else if (jbBase <= 600000000) jbCore = jbBase * 0.007 - 600000;
      else if (jbBase <= 1200000000) jbCore = jbBase * 0.010 - 2400000;
      else if (jbBase <= 2500000000) jbCore = jbBase * 0.013 - 6000000;
      else jbCore = jbBase * 0.015 - 11000000;
    }
    var jongbuTax = Math.round(jbCore * 1.2); // 농어촌특별세 20% 포함
    var annualTotal = propTax + jongbuTax;
    var years = Math.max(1, state.holdYears || 1);
    var periodTotal = annualTotal * years;

    var note = "연 재산세 약 " + formatWon(propTax) + " + 종부세 " + (jongbuTax > 0 ? "약 " + formatWon(jongbuTax) : "0원 (공제 이내)") +
      " · " + years + "년 누적 기준";

    return {
      annualTotal: annualTotal,
      periodTotal: periodTotal,
      propTax: propTax,
      jongbuTax: jongbuTax,
      years: years,
      note: note
    };
  }

  /** 현행 종합·양도소득세 8단계 기본세율 (단위: 원) */
  function calcProgressiveIncomeTax(taxBaseWon) {
    if (taxBaseWon <= 0) return 0;
    if (taxBaseWon <= 14000000) return taxBaseWon * 0.06;
    if (taxBaseWon <= 50000000) return taxBaseWon * 0.15 - 1260000;
    if (taxBaseWon <= 88000000) return taxBaseWon * 0.24 - 5760000;
    if (taxBaseWon <= 150000000) return taxBaseWon * 0.35 - 15440000;
    if (taxBaseWon <= 300000000) return taxBaseWon * 0.38 - 19940000;
    if (taxBaseWon <= 500000000) return taxBaseWon * 0.40 - 25940000;
    if (taxBaseWon <= 1000000000) return taxBaseWon * 0.42 - 35940000;
    return taxBaseWon * 0.45 - 65940000;
  }

  /** ③ 양도소득세 계산 (단위: 원) */
  function calcCapitalGainsTax(state) {
    var buyWon = Math.max(0, state.buyPrice) * 10000;
    var sellWon = Math.max(0, state.sellPrice) * 10000;
    var expWon = Math.max(0, state.expenses) * 10000;
    var gain = sellWon - buyWon - expWon;

    if (gain <= 0) {
      return { total: 0, gain: gain, ltRatePct: 0, isTaxFree: true, badge: "양도차익 없음", note: "양도차익이 없어 과세 대상이 아닙니다." };
    }

    var isSingleExemptEligible = state.houseCount === 1 &&
      state.holdYears >= 2 &&
      (!state.regulated || state.liveYears >= 2);

    // 1세대 1주택 12억 이하 비과세
    if (isSingleExemptEligible && sellWon <= 1200000000) {
      return {
        total: 0,
        gain: gain,
        ltRatePct: 0,
        isTaxFree: true,
        badge: "12억 이하 비과세",
        note: "1세대 1주택 보유(·거주) 요건 충족 및 양도가액 12억 원 이하 비과세 적용"
      };
    }

    // 과세 대상 양도차익 (1주택 12억 초과분 안분)
    var taxableGain = gain;
    if (isSingleExemptEligible && sellWon > 1200000000) {
      taxableGain = Math.round(gain * ((sellWon - 1200000000) / sellWon));
    }

    // 장기보유특별공제율 산정
    var ltRatePct = 0;
    if (state.holdYears >= 3) {
      if (isSingleExemptEligible) {
        var holdDed = Math.min(40, state.holdYears * 4);
        var liveDed = state.liveYears >= 2 ? Math.min(40, state.liveYears * 4) : 0;
        ltRatePct = Math.min(80, holdDed + liveDed);
      } else {
        ltRatePct = Math.min(30, state.holdYears * 2);
      }
    }

    var afterLt = Math.round(taxableGain * (1 - ltRatePct / 100));
    var taxBase = Math.max(0, afterLt - 2500000); // 기본공제 연 250만 원
    var nationalTax = Math.round(calcProgressiveIncomeTax(taxBase));
    var localTax = Math.round(nationalTax * 0.1);
    var total = nationalTax + localTax;

    var badge = isSingleExemptEligible ? "12억 초과분 과세" : "일반 누진세율";
    var note = "양도차익 " + formatWon(gain) +
      (isSingleExemptEligible ? " 중 12억 초과분 과세" : "") +
      " · 장특공제 " + ltRatePct + "% · 지방소득세 10% 포함";

    return {
      total: total,
      gain: gain,
      taxableGain: taxableGain,
      ltRatePct: ltRatePct,
      isTaxFree: false,
      badge: badge,
      note: note
    };
  }

  function evaluateAll(state) {
    var acq = calcAcquisitionTax(state);
    var hold = calcHoldingTax(state);
    var cap = calcCapitalGainsTax(state);
    var lifetimeTotal = acq.total + hold.periodTotal + cap.total;
    var netProfit = (state.sellPrice - state.buyPrice - state.expenses) * 10000 - lifetimeTotal;

    var denom = lifetimeTotal > 0 ? lifetimeTotal : 1;
    return {
      acq: acq,
      hold: hold,
      cap: cap,
      lifetimeTotal: lifetimeTotal,
      netProfit: netProfit,
      pctAcq: Math.round((acq.total / denom) * 100),
      pctHold: Math.round((hold.periodTotal / denom) * 100),
      pctCap: Math.max(0, 100 - Math.round((acq.total / denom) * 100) - Math.round((hold.periodTotal / denom) * 100))
    };
  }

  function buildSummaryText(state, res) {
    return [
      "[Valus Lab 부동산 3대 세금 통합 시뮬레이션 요약]",
      "- 조건: " + state.houseCount + "주택 / " + (state.regulated ? "조정지역" : "비조정지역") +
        " / 전용 " + (state.over85 ? "85㎡ 초과" : "85㎡ 이하") +
        (state.firstTime ? " / 생애최초" : ""),
      "- 매수 " + formatManwon(state.buyPrice) + " · 공시가 " + formatManwon(state.officialPrice) +
        " · 매도 " + formatManwon(state.sellPrice) + " (보유 " + state.holdYears + "년 / 거주 " + state.liveYears + "년)",
      "1) 취득세 합계: " + formatWon(res.acq.total) + " (" + res.acq.note + ")",
      "2) 보유세 (" + res.hold.years + "년 누적): " + formatWon(res.hold.periodTotal) + " (연 " + formatWon(res.hold.annualTotal) + ")",
      "3) 양도소득세 합계: " + formatWon(res.cap.total) + " (" + res.cap.badge + ")",
      "=> 3대 세금 생애 총합: " + formatWon(res.lifetimeTotal) + " / 세후 추정 순차익: " + formatWon(res.netProfit),
      "※ 일반 세율 기준 참고용 추정치이며 실제 신고 전 세무사 확인이 필요합니다."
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

  /** A4 PDF 인쇄 전용 시트 생성 및 브라우저 인쇄 호출 */
  function triggerPdfPrint(state, res) {
    var existing = document.querySelector(".vtr-print-sheet-portal");
    if (existing) existing.remove();

    var nowStr = new Date().toLocaleDateString("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit" });
    var portal = document.createElement("div");
    portal.className = "vtr-print-sheet vtr-print-sheet-portal";
    portal.innerHTML =
      '<div class="vtr-ps-header">' +
        '<div><div class="vtr-ps-brand">Valus Lab · 부동산 3대 세금 통합 리포트</div>' +
        '<div class="vtr-ps-meta">취득세 · 보유세(재산세+종부세) · 양도소득세 생애 세금 시뮬레이션</div></div>' +
        '<div class="vtr-ps-meta">생성일: ' + escapeHtml(nowStr) + "</div>" +
      "</div>" +
      '<table class="vtr-ps-table">' +
        "<tr><th>주택 수 / 지역</th><td>" + state.houseCount + "주택 · " + (state.regulated ? "조정대상지역" : "비조정지역") +
          " · 전용 " + (state.over85 ? "85㎡ 초과" : "85㎡ 이하") + (state.firstTime ? " · 생애최초" : "") + "</td></tr>" +
        "<tr><th>가격 조건</th><td>매수 " + formatManwon(state.buyPrice) + " / 공시가격 " + formatManwon(state.officialPrice) +
          " / 예상 매도 " + formatManwon(state.sellPrice) + " / 필요경비 " + formatManwon(state.expenses) + "</td></tr>" +
        "<tr><th>보유 · 거주 기간</th><td>보유 " + state.holdYears + "년 · 실거주 " + state.liveYears + "년</td></tr>" +
      "</table>" +
      '<table class="vtr-ps-table">' +
        "<thead><tr><th>세목</th><th>산출 근거 요약</th><th class=\"vtr-ps-num\">추정 세액</th></tr></thead>" +
        "<tbody>" +
          "<tr><td><strong>1. 취득세</strong></td><td>" + escapeHtml(res.acq.note) + '</td><td class="vtr-ps-num">' + formatWon(res.acq.total) + "</td></tr>" +
          "<tr><td><strong>2. 보유세 (" + res.hold.years + "년 누적)</strong></td><td>" + escapeHtml(res.hold.note) + '</td><td class="vtr-ps-num">' + formatWon(res.hold.periodTotal) + "</td></tr>" +
          "<tr><td><strong>3. 양도소득세</strong></td><td>" + escapeHtml(res.cap.note) + '</td><td class="vtr-ps-num">' + formatWon(res.cap.total) + "</td></tr>" +
          '<tr class="vtr-ps-total-row"><td colspan="2">3대 세금 생애 합계 (세후 추정 순차익: ' + formatWon(res.netProfit) + ')</td><td class="vtr-ps-num">' + formatWon(res.lifetimeTotal) + "</td></tr>" +
        "</tbody>" +
      "</table>" +
      '<div class="vtr-ps-note">' +
        "※ 본 리포트는 현행 지방세법·종합부동산세법·소득세법 일반 기준에 따른 참고용 추정치입니다. 일시적 2주택 비과세 특례, 공동명의 분산 효과, 고령자·장기보유 세액공제, 취득 시기별 중과 유예 여부에 따라 실제 납부 세액은 달라질 수 있으므로 계약·신고 전 세무 전문가의 확인을 권장합니다." +
      "</div>";

    document.body.appendChild(portal);
    document.body.classList.add("vtr-printing-active");

    var cleanup = function () {
      document.body.classList.remove("vtr-printing-active");
      if (portal && portal.parentNode) portal.parentNode.removeChild(portal);
      global.removeEventListener("afterprint", cleanup);
    };
    global.addEventListener("afterprint", cleanup);

    if (typeof global.print === "function") {
      global.print();
    }
    setTimeout(cleanup, 1500);
  }

  /** 메인 마운트 함수 */
  function mount(containerEl, options) {
    if (!containerEl) return null;
    var opts = options || {};
    var state = loadState();

    containerEl.innerHTML = "";
    var root = document.createElement("section");
    root.className = "vtr-root";
    root.setAttribute("aria-label", "부동산 3대 세금 통합 시뮬레이터 및 PDF 리포트");
    containerEl.appendChild(root);

    function renderSkeleton() {
      var presetsHtml = PRESETS.map(function (p) {
        return '<button type="button" class="vtr-preset-btn" data-vtr-preset="' + p.id + '" aria-pressed="false">' + escapeHtml(p.label) + "</button>";
      }).join("");

      root.innerHTML =
        '<header class="vtr-header">' +
          "<div>" +
            '<span class="vtr-kicker">3대 세금 원스톱 · A4 PDF 무료 저장</span>' +
            '<h2 class="vtr-title">부동산 취득세 · 보유세 · 양도세 통합 리포트</h2>' +
            '<p class="vtr-subtitle">매수부터 보유·매도까지 생애 총 세금과 세후 순차익을 10초 만에 계산하고 A4 PDF로 저장하세요.</p>' +
          "</div>" +
          '<div class="vtr-actions">' +
            '<button type="button" class="vtr-btn-secondary" data-vtr-copy>요약 복사</button>' +
            '<button type="button" class="vtr-btn-primary" data-vtr-pdf>A4 PDF 리포트 저장</button>' +
          "</div>" +
        "</header>" +

        '<div class="vtr-presets" aria-label="빠른 세금 시나리오">' + presetsHtml + "</div>" +

        '<div class="vtr-grid">' +
          '<div class="vtr-form">' +
            '<div class="vtr-field">' +
              '<span class="vtr-label">취득 후 주택 수</span>' +
              '<div class="vtr-seg-3">' +
                '<button type="button" class="vtr-seg-btn" data-vtr-house="1" aria-pressed="true">1주택</button>' +
                '<button type="button" class="vtr-seg-btn" data-vtr-house="2" aria-pressed="false">2주택</button>' +
                '<button type="button" class="vtr-seg-btn" data-vtr-house="3" aria-pressed="false">3주택+</button>' +
              "</div>" +
            "</div>" +

            '<div class="vtr-field-row">' +
              '<div class="vtr-field">' +
                '<span class="vtr-label">규제 지역</span>' +
                '<div class="vtr-seg-2">' +
                  '<button type="button" class="vtr-seg-btn" data-vtr-reg="0" aria-pressed="true">비조정</button>' +
                  '<button type="button" class="vtr-seg-btn" data-vtr-reg="1" aria-pressed="false">조정</button>' +
                "</div>" +
              "</div>" +
              '<div class="vtr-field">' +
                '<span class="vtr-label">전용면적</span>' +
                '<div class="vtr-seg-2">' +
                  '<button type="button" class="vtr-seg-btn" data-vtr-area="0" aria-pressed="true">85㎡이하</button>' +
                  '<button type="button" class="vtr-seg-btn" data-vtr-area="1" aria-pressed="false">85㎡초과</button>' +
                "</div>" +
              "</div>" +
            "</div>" +

            '<label class="vtr-check-line">' +
              '<input type="checkbox" data-vtr-first />' +
              "<span>생애최초 주택 구입 감면 적용 (1주택 · 12억 이하 최대 200만 원)</span>" +
            "</label>" +

            '<div class="vtr-field-row">' +
              '<div class="vtr-field">' +
                '<div class="vtr-field-top"><label class="vtr-label" for="vtr-buy">매수가액</label><span class="vtr-readout vtr-num" data-vtr-ro="buyPrice"></span></div>' +
                '<div class="vtr-input-wrap"><input id="vtr-buy" type="number" min="0" step="1000" class="vtr-input vtr-num" data-vtr-num="buyPrice" /><span class="vtr-unit">만 원</span></div>' +
              "</div>" +
              '<div class="vtr-field">' +
                '<div class="vtr-field-top"><label class="vtr-label" for="vtr-pub">공시가격</label><span class="vtr-readout vtr-num" data-vtr-ro="officialPrice"></span></div>' +
                '<div class="vtr-input-wrap"><input id="vtr-pub" type="number" min="0" step="1000" class="vtr-input vtr-num" data-vtr-num="officialPrice" /><span class="vtr-unit">만 원</span></div>' +
              "</div>" +
            "</div>" +

            '<div class="vtr-field-row">' +
              '<div class="vtr-field">' +
                '<div class="vtr-field-top"><label class="vtr-label" for="vtr-sell">예상 매도가</label><span class="vtr-readout vtr-num" data-vtr-ro="sellPrice"></span></div>' +
                '<div class="vtr-input-wrap"><input id="vtr-sell" type="number" min="0" step="1000" class="vtr-input vtr-num" data-vtr-num="sellPrice" /><span class="vtr-unit">만 원</span></div>' +
              "</div>" +
              '<div class="vtr-field">' +
                '<div class="vtr-field-top"><label class="vtr-label" for="vtr-exp">필요경비</label><span class="vtr-readout vtr-num" data-vtr-ro="expenses"></span></div>' +
                '<div class="vtr-input-wrap"><input id="vtr-exp" type="number" min="0" step="100" class="vtr-input vtr-num" data-vtr-num="expenses" /><span class="vtr-unit">만 원</span></div>' +
              "</div>" +
            "</div>" +

            '<div class="vtr-field-row">' +
              '<div class="vtr-field">' +
                '<label class="vtr-label" for="vtr-hold">보유 기간 (년)</label>' +
                '<div class="vtr-input-wrap"><input id="vtr-hold" type="number" min="0" max="30" step="1" class="vtr-input vtr-num" data-vtr-num="holdYears" /><span class="vtr-unit">년</span></div>' +
              "</div>" +
              '<div class="vtr-field">' +
                '<label class="vtr-label" for="vtr-live">실거주 기간 (년)</label>' +
                '<div class="vtr-input-wrap"><input id="vtr-live" type="number" min="0" max="30" step="1" class="vtr-input vtr-num" data-vtr-num="liveYears" /><span class="vtr-unit">년</span></div>' +
              "</div>" +
            "</div>" +
          "</div>" +

          '<div class="vtr-report" aria-live="polite">' +
            '<div class="vtr-hero">' +
              '<div class="vtr-hero-kicker">매수 → 보유 → 매도 생애 3대 세금 총합</div>' +
              '<div class="vtr-hero-total vtr-num" data-vtr-total>0원</div>' +
              '<div class="vtr-hero-sub">' +
                '<span>세전 차익 <strong class="vtr-num" data-vtr-gross>0원</strong></span>' +
                '<span>세후 추정 순차익 <strong class="vtr-num" data-vtr-net>0원</strong></span>' +
              "</div>" +
            "</div>" +

            '<div class="vtr-bar-wrap">' +
              '<div class="vtr-stack-bar" role="img" aria-label="취득세 보유세 양도세 비중 막대">' +
                '<div class="vtr-bar-seg vtr-bar-acq" data-vtr-bar="acq" style="width:33%"></div>' +
                '<div class="vtr-bar-seg vtr-bar-hold" data-vtr-bar="hold" style="width:33%"></div>' +
                '<div class="vtr-bar-seg vtr-bar-cap" data-vtr-bar="cap" style="width:34%"></div>' +
              "</div>" +
              '<div class="vtr-legend vtr-num">' +
                '<span class="vtr-legend-item"><i class="vtr-dot vtr-bar-acq"></i>취득세 <b data-vtr-pct="acq">0%</b></span>' +
                '<span class="vtr-legend-item"><i class="vtr-dot vtr-bar-hold"></i>보유세 <b data-vtr-pct="hold">0%</b></span>' +
                '<span class="vtr-legend-item"><i class="vtr-dot vtr-bar-cap"></i>양도세 <b data-vtr-pct="cap">0%</b></span>' +
              "</div>" +
            "</div>" +

            '<div class="vtr-tax-list">' +
              '<div class="vtr-tax-row">' +
                '<div class="vtr-tax-left">' +
                  '<div class="vtr-tax-name">1. 취득세 <span class="vtr-tax-badge vtr-num" data-vtr-acq-badge></span></div>' +
                  '<div class="vtr-tax-detail" data-vtr-acq-note></div>' +
                "</div>" +
                '<div class="vtr-tax-right">' +
                  '<div class="vtr-tax-amount vtr-num" data-vtr-acq-amt>0원</div>' +
                  '<div class="vtr-tax-sub">매수 시 1회</div>' +
                "</div>" +
              "</div>" +

              '<div class="vtr-tax-row">' +
                '<div class="vtr-tax-left">' +
                  '<div class="vtr-tax-name">2. 보유세 (재산세+종부세) <span class="vtr-tax-badge vtr-num" data-vtr-hold-badge></span></div>' +
                  '<div class="vtr-tax-detail" data-vtr-hold-note></div>' +
                "</div>" +
                '<div class="vtr-tax-right">' +
                  '<div class="vtr-tax-amount vtr-num" data-vtr-hold-amt>0원</div>' +
                  '<div class="vtr-tax-sub vtr-num" data-vtr-hold-ann></div>' +
                "</div>" +
              "</div>" +

              '<div class="vtr-tax-row">' +
                '<div class="vtr-tax-left">' +
                  '<div class="vtr-tax-name">3. 양도소득세 <span class="vtr-tax-badge" data-vtr-cap-badge></span></div>' +
                  '<div class="vtr-tax-detail" data-vtr-cap-note></div>' +
                "</div>" +
                '<div class="vtr-tax-right">' +
                  '<div class="vtr-tax-amount vtr-num" data-vtr-cap-amt>0원</div>' +
                  '<div class="vtr-tax-sub">지방소득세 포함</div>' +
                "</div>" +
              "</div>" +
            "</div>" +
          "</div>" +
        "</div>" +

        '<footer class="vtr-disclaimer">' +
          "※ 본 계산기와 A4 PDF 리포트는 현행 지방세법·종합부동산세법·소득세법 일반 세율 기준에 따른 <strong>참고용 추정치</strong>이며, 개별 세무 신고나 절세 자문을 대체하지 않습니다. 일시적 2주택 특례·공동명의 분산·고령자 공제 등 세부 요건은 세무 전문가 확인을 권장합니다." +
        "</footer>";
    }

    function renderValues() {
      var res = evaluateAll(state);

      root.querySelectorAll("[data-vtr-house]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(Number(b.getAttribute("data-vtr-house")) === state.houseCount));
      });
      root.querySelectorAll("[data-vtr-reg]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(Boolean(Number(b.getAttribute("data-vtr-reg"))) === state.regulated));
      });
      root.querySelectorAll("[data-vtr-area]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(Boolean(Number(b.getAttribute("data-vtr-area"))) === state.over85));
      });

      var firstChk = root.querySelector("[data-vtr-first]");
      if (firstChk) firstChk.checked = state.firstTime;

      ["buyPrice", "officialPrice", "sellPrice", "expenses", "holdYears", "liveYears"].forEach(function (k) {
        var inp = root.querySelector('[data-vtr-num="' + k + '"]');
        if (inp && document.activeElement !== inp) inp.value = String(state[k]);
      });

      ["buyPrice", "officialPrice", "sellPrice", "expenses"].forEach(function (k) {
        var ro = root.querySelector('[data-vtr-ro="' + k + '"]');
        if (ro) ro.textContent = formatManwon(state[k]);
      });

      var gross = (state.sellPrice - state.buyPrice - state.expenses) * 10000;
      root.querySelector("[data-vtr-total]").textContent = formatWon(res.lifetimeTotal);
      root.querySelector("[data-vtr-gross]").textContent = gross < 0 ? "-" + formatWon(Math.abs(gross)) : formatWon(gross);
      root.querySelector("[data-vtr-net]").textContent = res.netProfit < 0 ? "-" + formatWon(Math.abs(res.netProfit)) : formatWon(res.netProfit);

      root.querySelector('[data-vtr-bar="acq"]').style.width = res.pctAcq + "%";
      root.querySelector('[data-vtr-bar="hold"]').style.width = res.pctHold + "%";
      root.querySelector('[data-vtr-bar="cap"]').style.width = res.pctCap + "%";
      root.querySelector('[data-vtr-pct="acq"]').textContent = res.pctAcq + "%";
      root.querySelector('[data-vtr-pct="hold"]').textContent = res.pctHold + "%";
      root.querySelector('[data-vtr-pct="cap"]').textContent = res.pctCap + "%";

      root.querySelector("[data-vtr-acq-badge]").textContent = res.acq.ratePct.toFixed(1) + "%";
      root.querySelector("[data-vtr-acq-note]").textContent = res.acq.note;
      root.querySelector("[data-vtr-acq-amt]").textContent = formatWon(res.acq.total);

      root.querySelector("[data-vtr-hold-badge]").textContent = res.hold.years + "년 누적";
      root.querySelector("[data-vtr-hold-note]").textContent = res.hold.note;
      root.querySelector("[data-vtr-hold-amt]").textContent = formatWon(res.hold.periodTotal);
      root.querySelector("[data-vtr-hold-ann]").textContent = "연 약 " + formatWon(res.hold.annualTotal);

      var capBadge = root.querySelector("[data-vtr-cap-badge]");
      capBadge.textContent = res.cap.badge;
      capBadge.className = "vtr-tax-badge" + (res.cap.isTaxFree ? " is-free" : "");
      root.querySelector("[data-vtr-cap-note]").textContent = res.cap.note;
      root.querySelector("[data-vtr-cap-amt]").textContent = formatWon(res.cap.total);

      if (typeof opts.onChange === "function") {
        try { opts.onChange(res); } catch (e) {}
      }
    }

    function bindEvents() {
      root.addEventListener("click", function (ev) {
        var btn = ev.target.closest("button");
        if (!btn || !root.contains(btn)) return;

        var pid = btn.getAttribute("data-vtr-preset");
        if (pid) {
          for (var i = 0; i < PRESETS.length; i++) {
            if (PRESETS[i].id === pid) {
              var p = PRESETS[i];
              state.houseCount = p.houseCount;
              state.regulated = p.regulated;
              state.over85 = p.over85;
              state.firstTime = p.firstTime;
              state.buyPrice = p.buyPrice;
              state.officialPrice = p.officialPrice;
              state.sellPrice = p.sellPrice;
              state.expenses = p.expenses;
              state.holdYears = p.holdYears;
              state.liveYears = p.liveYears;
              saveState(state);
              root.querySelectorAll("[data-vtr-preset]").forEach(function (b) {
                b.setAttribute("aria-pressed", String(b.getAttribute("data-vtr-preset") === pid));
              });
              renderValues();
              break;
            }
          }
          return;
        }

        if (btn.hasAttribute("data-vtr-house")) {
          state.houseCount = Number(btn.getAttribute("data-vtr-house"));
          if (state.houseCount > 1) state.firstTime = false;
          saveState(state);
          renderValues();
          return;
        }
        if (btn.hasAttribute("data-vtr-reg")) {
          state.regulated = Boolean(Number(btn.getAttribute("data-vtr-reg")));
          saveState(state);
          renderValues();
          return;
        }
        if (btn.hasAttribute("data-vtr-area")) {
          state.over85 = Boolean(Number(btn.getAttribute("data-vtr-area")));
          saveState(state);
          renderValues();
          return;
        }
        if (btn.hasAttribute("data-vtr-copy")) {
          var res = evaluateAll(state);
          copyText(buildSummaryText(state, res), function () {
            var prev = btn.textContent;
            btn.textContent = "요약 복사 완료";
            btn.classList.add("is-copied");
            setTimeout(function () {
              btn.textContent = prev;
              btn.classList.remove("is-copied");
            }, 1500);
          });
          return;
        }
        if (btn.hasAttribute("data-vtr-pdf")) {
          triggerPdfPrint(state, evaluateAll(state));
        }
      });

      root.addEventListener("input", function (ev) {
        var el = ev.target;
        var key = el.getAttribute("data-vtr-num");
        if (!key) return;
        var val = Math.max(0, Number(el.value) || 0);
        if (key === "holdYears" || key === "liveYears") val = Math.min(30, val);
        state[key] = val;
        if (key === "buyPrice" && state.officialPrice === 0) {
          state.officialPrice = Math.round(val * 0.7);
        }
        saveState(state);
        renderValues();
      });

      root.addEventListener("change", function (ev) {
        if (ev.target.hasAttribute("data-vtr-first")) {
          state.firstTime = Boolean(ev.target.checked);
          saveState(state);
          renderValues();
        }
      });
    }

    renderSkeleton();
    bindEvents();
    renderValues();

    return {
      getState: function () { return Object.assign({}, state); },
      evaluate: function () { return evaluateAll(state); },
      destroy: function () { containerEl.innerHTML = ""; }
    };
  }

  global.ValusTaxReport = {
    version: "45.0.0",
    mount: mount,
    evaluateAll: evaluateAll
  };
})(typeof window !== "undefined" ? window : globalThis);

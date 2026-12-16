/**
 * VALUS LAB — 2026 전세대출 3대 보증기관(HUG·HF·SGI) 한도·금리·보증료·연장 조건 1초 비교기
 * 100% 브라우저 로컬 연산 (외부 API 0원 · 개인정보 서버 미전송)
 */
(function (root) {
  "use strict";

  var PRESETS = [
    {
      id: "seoul_apt_450",
      label: "서울 아파트 4.5억 표준",
      sub: "연소득 8,500만 · 무주택",
      region: "metro",
      houseType: "apt",
      depositMan: 45000,
      refValueMan: 65000,
      priorDebtMan: 0,
      incomeMan: 8500,
      existingLoanMan: 2000,
      houseCount: 0,
      landlordCoop: true,
      profile: "general"
    },
    {
      id: "high_jeonse_800",
      label: "수도권 고가 전세 8억",
      sub: "7억 초과 · SGI 전용 돌파",
      region: "metro",
      houseType: "apt",
      depositMan: 80000,
      refValueMan: 120000,
      priorDebtMan: 0,
      incomeMan: 14000,
      existingLoanMan: 3000,
      houseCount: 0,
      landlordCoop: true,
      profile: "general"
    },
    {
      id: "no_coop_hf",
      label: "임대인 비협조 3.5억",
      sub: "질권 불가 · HF 단독 해법",
      region: "metro",
      houseType: "apt",
      depositMan: 35000,
      refValueMan: 52000,
      priorDebtMan: 0,
      incomeMan: 9000,
      existingLoanMan: 1000,
      houseCount: 0,
      landlordCoop: false,
      profile: "newlywed"
    },
    {
      id: "low_income_hug",
      label: "소득 적은 프리랜서·초년생",
      sub: "연소득 2,800만 · HUG 승부",
      region: "metro",
      houseType: "villa",
      depositMan: 25000,
      refValueMan: 30000,
      priorDebtMan: 0,
      incomeMan: 2800,
      existingLoanMan: 0,
      houseCount: 0,
      landlordCoop: true,
      profile: "youth"
    }
  ];

  function clamp(v, min, max) {
    var n = Number(v);
    if (!isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  /**
   * 2026 정책 버팀목(신생아·신혼·청년·일반) 자격 스캐너
   */
  function evaluatePolicyFit(cfg) {
    var deposit = cfg.depositMan;
    var income = cfg.incomeMan;
    var isMetro = cfg.region === "metro";

    if (cfg.houseCount > 0) {
      return {
        eligible: false,
        name: "정책 버팀목 해당 없음",
        maxLoanMan: 0,
        rateLabel: "-",
        reason: "무주택 세대주 요건 미충족 (유주택자는 시중은행 3대 보증 이용)"
      };
    }

    if (cfg.profile === "newborn") {
      var capNb = isMetro ? 50000 : 40000;
      if (income <= 13000 && deposit <= capNb) {
        return {
          eligible: true,
          name: "신생아 특례 버팀목",
          maxLoanMan: Math.min(30000, Math.round(deposit * 0.8)),
          rateLabel: "연 1.1% ~ 3.0%",
          reason: "출산 2년 내 · 연소득 1.3억(맞벌이 2억) 이하 · 최우선 저금리!"
        };
      }
      return {
        eligible: false,
        name: "신생아 특례 보증금·소득 초과",
        maxLoanMan: 0,
        rateLabel: "-",
        reason: "보증금 상한(" + (isMetro ? "5억" : "4억") + ") 또는 연소득 1.3억 초과"
      };
    }

    if (cfg.profile === "newlywed") {
      var capNw = isMetro ? 40000 : 30000;
      if (income <= 7500 && deposit <= capNw) {
        return {
          eligible: true,
          name: "신혼부부 전용 버팀목",
          maxLoanMan: Math.min(isMetro ? 30000 : 20000, Math.round(deposit * 0.8)),
          rateLabel: "연 1.5% ~ 2.7%",
          reason: "혼인 7년 내 · 연소득 7,500만 이하 · 시중은행 대비 연 1.5%p+ 절감"
        };
      }
    }

    if (cfg.profile === "youth") {
      if (income <= 5000 && deposit <= 30000) {
        return {
          eligible: true,
          name: "청년 전용 버팀목",
          maxLoanMan: Math.min(20000, Math.round(deposit * 0.8)),
          rateLabel: "연 1.8% ~ 2.7%",
          reason: "만 19~34세 · 연소득 5,000만 이하 · 보증금 3억 이하 우대"
        };
      }
    }

    var capGen = isMetro ? 30000 : 20000;
    if (income <= 5000 && deposit <= capGen) {
      return {
        eligible: true,
        name: "일반 버팀목 전세대출",
        maxLoanMan: Math.min(isMetro ? 12000 : 8000, Math.round(deposit * 0.7)),
        rateLabel: "연 2.1% ~ 2.9%",
        reason: "무주택 · 연소득 5,000만 이하 · 시중대출 대비 저금리 가능"
      };
    }

    return {
      eligible: false,
      name: "시중은행 3대 보증(HUG·HF·SGI) 대상",
      maxLoanMan: 0,
      rateLabel: "연 3.8% ~ 4.2%",
      reason: "소득·보증금이 정책 버팀목 상한 초과 → 아래 3대 보증기관 최적 비교!"
    };
  }

  /**
   * HUG · HF · SGI 3대 보증기관 정밀 비교 엔진
   */
  function calculateJeonseAgencies(input) {
    var cfg = {
      region: input.region === "nonmetro" ? "nonmetro" : "metro",
      houseType: input.houseType === "villa" ? "villa" : "apt",
      depositMan: clamp(input.depositMan, 3000, 150000),
      refValueMan: clamp(input.refValueMan, 5000, 250000),
      priorDebtMan: clamp(input.priorDebtMan, 0, 100000),
      incomeMan: clamp(input.incomeMan, 0, 40000),
      existingLoanMan: clamp(input.existingLoanMan, 0, 100000),
      houseCount: clamp(input.houseCount, 0, 2),
      landlordCoop: Boolean(input.landlordCoop),
      profile: input.profile || "general"
    };

    var isMetro = cfg.region === "metro";
    var depositCapHUGHF = isMetro ? 70000 : 50000;
    var debtRatioPct =
      cfg.refValueMan > 0
        ? Math.round(((cfg.priorDebtMan + cfg.depositMan) / cfg.refValueMan) * 1000) / 10
        : 999;

    // 1주택자 규제: 부부합산 연소득 1억 초과 시 HUG·HF 불가 (SGI는 최대 3억 한도·9억 이하 주택)
    var oneHouseIncomeBlocked = cfg.houseCount === 1 && cfg.incomeMan > 10000;
    var multiHouseBlocked = cfg.houseCount >= 2;

    // === 1. HUG 안심전세대출 ===
    var hugEligible = true;
    var hugReasons = [];
    if (multiHouseBlocked) {
      hugEligible = false;
      hugReasons.push("2주택 이상 보유자는 전세대출 원칙 불가");
    } else if (oneHouseIncomeBlocked) {
      hugEligible = false;
      hugReasons.push("1주택자 부부합산 소득 1억 원 초과 제한");
    }
    if (cfg.depositMan > depositCapHUGHF) {
      hugEligible = false;
      hugReasons.push("보증금 상한 초과 (" + (isMetro ? "수도권 7억" : "지방 5억") + " 이하만 가능)");
    }
    if (debtRatioPct > 90) {
      hugEligible = false;
      hugReasons.push("전세가율+근저당 " + debtRatioPct + "% > HUG 90% 컷 초과 (126% 룰 미달)");
    }
    if (!cfg.landlordCoop) {
      hugEligible = false;
      hugReasons.push("임대인 채권양도 통지·반환보증 협조 필요");
    }

    var hugRawCap = Math.min(40000, Math.round(cfg.depositMan * 0.8));
    var hugLimitMan = hugEligible ? hugRawCap : 0;
    var hugRatePct = cfg.profile === "youth" || cfg.profile === "newlywed" ? 3.85 : 3.95;
    var hugFeePct = 0.148; // 반환보증 포함 연 0.148% 근사
    var hugMonthlyIntMan = Math.round(((hugLimitMan * (hugRatePct / 100)) / 12) * 10) / 10;
    var hugTwoYrFeeMan = Math.round(hugLimitMan * (hugFeePct / 100) * 2);
    var hugCashNeedMan = Math.max(0, cfg.depositMan - hugLimitMan);

    // === 2. HF 한국주택금융공사 ===
    var hfEligible = true;
    var hfReasons = [];
    if (multiHouseBlocked) {
      hfEligible = false;
      hfReasons.push("2주택 이상 보유자는 전세대출 원칙 불가");
    } else if (oneHouseIncomeBlocked) {
      hfEligible = false;
      hfReasons.push("1주택자 부부합산 소득 1억 원 초과 제한");
    }
    if (cfg.depositMan > depositCapHUGHF) {
      hfEligible = false;
      hfReasons.push("보증금 상한 초과 (" + (isMetro ? "수도권 7억" : "지방 5억") + " 이하만 가능)");
    }
    if (debtRatioPct > 100) {
      hfEligible = false;
      hfReasons.push("선순위+보증금이 시세 100% 초과 (담보 안정성 미달)");
    }
    var hfMaxCeiling =
      cfg.profile === "newlywed" || cfg.profile === "newborn" ? 40000 : 22200;
    var hfIncomeBasedMan = Math.max(
      0,
      Math.round(cfg.incomeMan * 3.8 - cfg.existingLoanMan * 0.25)
    );
    var hfRawCap = Math.min(
      hfMaxCeiling,
      Math.round(cfg.depositMan * 0.8),
      hfIncomeBasedMan
    );
    if (hfEligible && hfRawCap <= 0) {
      hfEligible = false;
      hfReasons.push("소득 대비 기존 대출 과다로 HF 산출 한도 0원");
    }
    var hfLimitMan = hfEligible ? hfRawCap : 0;
    var hfRatePct = 3.8;
    var hfFeePct = 0.06; // 최저 보증료 연 0.06% 근사
    var hfMonthlyIntMan = Math.round(((hfLimitMan * (hfRatePct / 100)) / 12) * 10) / 10;
    var hfTwoYrFeeMan = Math.round(hfLimitMan * (hfFeePct / 100) * 2);
    var hfCashNeedMan = Math.max(0, cfg.depositMan - hfLimitMan);

    // === 3. SGI 서울보증보험 ===
    var sgiEligible = true;
    var sgiReasons = [];
    if (multiHouseBlocked) {
      sgiEligible = false;
      sgiReasons.push("2주택 이상 보유자는 전세대출 원칙 불가");
    }
    if (debtRatioPct > 100) {
      sgiEligible = false;
      sgiReasons.push("선순위+보증금이 주택 시세 100% 초과");
    }
    if (!cfg.landlordCoop) {
      sgiEligible = false;
      sgiReasons.push("임대인 질권설정 통지·협조 필요");
    }
    var sgiCeiling = cfg.houseCount === 1 ? 30000 : 50000;
    var sgiRawCap = Math.min(sgiCeiling, Math.round(cfg.depositMan * 0.8));
    var sgiLimitMan = sgiEligible ? sgiRawCap : 0;
    var sgiRatePct = 4.15;
    var sgiFeePct = 0.18; // 은행 부담/금리 가산 반영 환산
    var sgiMonthlyIntMan = Math.round(((sgiLimitMan * (sgiRatePct / 100)) / 12) * 10) / 10;
    var sgiTwoYrFeeMan = Math.round(sgiLimitMan * (sgiFeePct / 100) * 2);
    var sgiCashNeedMan = Math.max(0, cfg.depositMan - sgiLimitMan);

    var agencies = [
      {
        code: "HUG",
        name: "HUG 주택도시보증공사",
        tagline: "소득 무관 80% + 반환보증 동시 안전막",
        eligible: hugEligible,
        reasons: hugReasons,
        limitMan: hugLimitMan,
        cashNeedMan: hugCashNeedMan,
        ratePct: hugRatePct,
        feePct: hugFeePct,
        monthlyIntMan: hugMonthlyIntMan,
        twoYrFeeMan: hugTwoYrFeeMan,
        twoYrTotalCostMan: Math.round(hugMonthlyIntMan * 24 + hugTwoYrFeeMan),
        landlordNeed: "채권양도 통지 필요",
        returnGuarantee: "100% 필수 결합 (가장 안전)",
        bestFor: "프리랜서·저소득·깡통전세 방어 최우선"
      },
      {
        code: "HF",
        name: "HF 한국주택금융공사",
        tagline: "임대인 비협조 OK · 최저 보증료 · 간편 연장",
        eligible: hfEligible,
        reasons: hfReasons,
        limitMan: hfLimitMan,
        cashNeedMan: hfCashNeedMan,
        ratePct: hfRatePct,
        feePct: hfFeePct,
        monthlyIntMan: hfMonthlyIntMan,
        twoYrFeeMan: hfTwoYrFeeMan,
        twoYrTotalCostMan: Math.round(hfMonthlyIntMan * 24 + hfTwoYrFeeMan),
        landlordNeed: "임대인 동의 불필요!",
        returnGuarantee: "별도 가입 필요",
        bestFor: "연소득 충분한 직장인 · 집주인 비협조"
      },
      {
        code: "SGI",
        name: "SGI 서울보증보험",
        tagline: "보증금 상한 없음 · 최대 5억 대형 한도",
        eligible: sgiEligible,
        reasons: sgiReasons,
        limitMan: sgiLimitMan,
        cashNeedMan: sgiCashNeedMan,
        ratePct: sgiRatePct,
        feePct: sgiFeePct,
        monthlyIntMan: sgiMonthlyIntMan,
        twoYrFeeMan: sgiTwoYrFeeMan,
        twoYrTotalCostMan: Math.round(sgiMonthlyIntMan * 24 + sgiTwoYrFeeMan),
        landlordNeed: "질권설정 통지 필요",
        returnGuarantee: "별도 가입 필요",
        bestFor: "수도권 7억 초과 고가 전세 · 4억+ 대형 한도"
      }
    ];

    // 최적 1순위 선정: 가능 기관 중 (1) 한도 가장 높은 곳, 동률이면 (2) 2년 총비용 최저
    var eligibleList = agencies.filter(function (a) { return a.eligible; });
    var winner = null;
    if (eligibleList.length > 0) {
      eligibleList.sort(function (a, b) {
        if (b.limitMan !== a.limitMan) return b.limitMan - a.limitMan;
        return a.twoYrTotalCostMan - b.twoYrTotalCostMan;
      });
      winner = eligibleList[0];
    }

    // 한도 차이 & 연장 리스크 경보
    var extensionAlerts = [];
    if (debtRatioPct > 80) {
      extensionAlerts.push(
        "현재 전세가율+근저당(" + debtRatioPct + "%)이 80%를 넘어 2년 뒤 집값 10% 하락 시 HUG 연장·반환보증 거절 위험이 있습니다."
      );
    }
    if (cfg.houseCount === 0) {
      extensionAlerts.push(
        "전세대출 기간 중 시가 3억 초과 아파트를 취득하면 연장 제한 대상이 될 수 있으니 갈아타기 일정을 맞추세요."
      );
    }
    if (!cfg.landlordCoop) {
      extensionAlerts.push(
        "임대인이 질권설정·채권양도에 비협조적이므로 HF 단독 신청 + 별도 반환보증 가입 가능 여부를 계약 전 특약에 넣으세요."
      );
    }
    if (cfg.houseType === "villa") {
      extensionAlerts.push(
        "빌라·오피스텔은 HUG 126% 룰(공시가격 × 1.26) 초과 시 대출·반환보증이 동시 거절되므로 등기 전 공시가 확인이 필수입니다."
      );
    }

    var policyFit = evaluatePolicyFit(cfg);

    return {
      cfg: cfg,
      debtRatioPct: debtRatioPct,
      agencies: agencies,
      winner: winner,
      policyFit: policyFit,
      extensionAlerts: extensionAlerts
    };
  }

  function formatMan(man) {
    var n = Math.round(Number(man) || 0);
    var sign = n < 0 ? "-" : "";
    var abs = Math.abs(n);
    var eok = Math.floor(abs / 10000);
    var rem = abs % 10000;
    if (eok > 0 && rem > 0) {
      return sign + eok + "억 " + rem.toLocaleString("ko-KR") + "만 원";
    }
    if (eok > 0) {
      return sign + eok + "억 원";
    }
    return sign + rem.toLocaleString("ko-KR") + "만 원";
  }

  var api = {
    PRESETS: PRESETS,
    evaluatePolicyFit: evaluatePolicyFit,
    calculateJeonseAgencies: calculateJeonseAgencies,
    formatMan: formatMan
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ValusJeonseLoanLimitEngine = api;
  }

  if (typeof document === "undefined") return;

  function mount() {
    var container = document.getElementById("valusJeonseLoanRoot");
    if (!container) return;

    var state = Object.assign({}, PRESETS[0]);
    var activePresetId = PRESETS[0].id;

    function buildShareText(res) {
      var w = res.winner;
      var lines = [
        "[2026 전세대출 HUG·HF·SGI 1초 비교]",
        "조건: 보증금 " + formatMan(res.cfg.depositMan) + " · 연소득 " + formatMan(res.cfg.incomeMan) + " · 전세가율 " + res.debtRatioPct + "%",
        w
          ? "1순위 추천: " + w.code + " 최대 " + formatMan(w.limitMan) + " (월 이자 약 " + w.monthlyIntMan + "만 · 필요현금 " + formatMan(w.cashNeedMan) + ")"
          : "주의: 3대 보증 모두 한도 제한 — 보증금·근저당 조건 재점검 필요"
      ];
      res.agencies.forEach(function (a) {
        lines.push(
          "- " + a.code + ": " + (a.eligible ? formatMan(a.limitMan) + " (연 " + a.ratePct + "%)" : "불가 (" + a.reasons[0] + ")")
        );
      });
      return lines.join("\n");
    }

    function render() {
      var res = calculateJeonseAgencies(state);
      var w = res.winner;

      var presetHtml = PRESETS.map(function (p) {
        var active = p.id === activePresetId ? " is-active" : "";
        return (
          '<button type="button" class="vjll-preset-btn' + active + '" data-preset="' + p.id + '">' +
            '<span class="vjll-preset-title">' + p.label + "</span>" +
            '<span class="vjll-preset-sub">' + p.sub + "</span>" +
          "</button>"
        );
      }).join("");

      var cardsHtml = res.agencies
        .map(function (a) {
          var isWin = w && w.code === a.code;
          var cls = "vjll-agency-card" + (isWin ? " is-winner" : "") + (!a.eligible ? " is-disabled" : "");
          var badge = isWin
            ? '<span class="vjll-tag is-win">1순위 추천</span>'
            : a.eligible
              ? '<span class="vjll-tag is-ok">신청 가능</span>'
              : '<span class="vjll-tag is-no">요건 미달</span>';

          var bodyHtml = a.eligible
            ? '<div class="vjll-limit-val vjll-val-strong">' + formatMan(a.limitMan) + "</div>" +
              '<div class="vjll-limit-sub">필요 자기자금 ' + formatMan(a.cashNeedMan) + "</div>" +
              '<div class="vjll-spec-list">' +
                '<div class="vjll-spec-row"><span>예상 금리 · 월 이자</span><strong class="vjll-val-strong">' + a.ratePct.toFixed(2) + "% · " + a.monthlyIntMan + "만/월</strong></div>" +
                '<div class="vjll-spec-row"><span>2년 보증료 (연 ' + a.feePct + '%)</span><strong class="vjll-val-strong">약 ' + formatMan(a.twoYrFeeMan) + "</strong></div>" +
                '<div class="vjll-spec-row"><span>임대인 협조</span><strong>' + a.landlordNeed + "</strong></div>" +
                '<div class="vjll-spec-row"><span>반환보증</span><strong>' + a.returnGuarantee + "</strong></div>" +
              "</div>"
            : '<div class="vjll-block-box">' +
                "<strong>거절·제한 사유</strong>" +
                "<ul>" + a.reasons.map(function (r) { return "<li>" + r + "</li>"; }).join("") + "</ul>" +
              "</div>";

          return (
            '<article class="' + cls + '">' +
              '<div class="vjll-agency-head">' +
                '<div><div class="vjll-agency-code">' + a.code + '</div><div class="vjll-agency-name">' + a.name + "</div></div>" +
                badge +
              "</div>" +
              '<p class="vjll-agency-tag">' + a.tagline + "</p>" +
              bodyHtml +
              '<div class="vjll-best-for">적합 대상: ' + a.bestFor + "</div>" +
            "</article>"
          );
        })
        .join("");

      var alertsHtml = res.extensionAlerts
        .map(function (msg) { return "<li>" + msg + "</li>"; })
        .join("");

      container.innerHTML =
        '<section class="vjll-hero">' +
          '<div class="vjll-hero-top">' +
            '<span class="vjll-badge">2026 전세대출 3대 보증 비교</span>' +
            '<span class="vjll-pill ' + (w ? "is-good" : "is-danger") + '">' +
              (w ? "최적 " + w.code + " · 최대 " + formatMan(w.limitMan) : "보증 요건 초과 · 조건 조정 필요") +
            "</span>" +
          "</div>" +
          '<h1 class="vjll-title">HUG · HF · SGI 전세대출,<br />내 조건으로 어디가 가장 많이 나올까?</h1>' +
          '<p class="vjll-subtitle">보증금·연소득·임대인 협조 여부만 고르면 3대 보증기관별 대출 한도, 월 이자, 2년 보증료와 정책 버팀목 자격까지 1초 만에 비교합니다.</p>' +
          '<div class="vjll-presets">' + presetHtml + "</div>" +
        "</section>" +

        '<section class="vjll-policy-banner ' + (res.policyFit.eligible ? "is-eligible" : "") + '">' +
          '<div class="vjll-policy-left">' +
            '<span class="vjll-policy-label">정책 저금리 스캐너</span>' +
            "<strong>" + res.policyFit.name + "</strong>" +
            "<span>" + res.policyFit.reason + "</span>" +
          "</div>" +
          (res.policyFit.eligible
            ? '<div class="vjll-policy-right vjll-val-strong">최대 ' + formatMan(res.policyFit.maxLoanMan) + " (" + res.policyFit.rateLabel + ")</div>"
            : '<div class="vjll-policy-right vjll-val-strong">' + res.policyFit.rateLabel + "</div>") +
        "</section>" +

        '<section class="vjll-cards-grid" aria-label="3대 보증기관 비교 카드">' + cardsHtml + "</section>" +

        '<div class="vjll-main-grid">' +
          '<section class="vjll-panel" aria-label="조건 입력">' +
            '<h2 class="vjll-panel-title">1. 내 전세·소득 조건 입력</h2>' +
            '<div class="vjll-seg-grid">' +
              renderSeg("region", "지역", state.region, [["metro", "수도권 (7억 컷)"], ["nonmetro", "비수도권 (5억 컷)"]]) +
              renderSeg("houseType", "주택 유형", state.houseType, [["apt", "아파트"], ["villa", "빌라·오피스텔"]]) +
              renderSeg("houseCount", "보유 주택 수", String(state.houseCount), [["0", "무주택"], ["1", "1주택"], ["2", "2주택+"]]) +
              renderSeg("profile", "우대 유형", state.profile, [["general", "일반"], ["youth", "청년"], ["newlywed", "신혼"], ["newborn", "신생아"]]) +
            "</div>" +

            '<div class="vjll-slider-list">' +
              renderSlider("depositMan", "전세 보증금", state.depositMan, 5000, 120000, 1000, formatMan(state.depositMan)) +
              renderSlider("refValueMan", state.houseType === "villa" ? "공시가격 × 126% 기준가" : "주택 KB시세", state.refValueMan, 8000, 180000, 1000, formatMan(state.refValueMan)) +
              renderSlider("priorDebtMan", "집주인 선순위 근저당 (채권최고액)", state.priorDebtMan, 0, 50000, 1000, formatMan(state.priorDebtMan)) +
              renderSlider("incomeMan", "부부합산 연소득 (HF 한도 핵심)", state.incomeMan, 0, 25000, 200, formatMan(state.incomeMan)) +
              renderSlider("existingLoanMan", "기존 대출 원금 (신용·마통 등)", state.existingLoanMan, 0, 30000, 500, formatMan(state.existingLoanMan)) +
            "</div>" +

            '<label class="vjll-coop-toggle">' +
              '<input type="checkbox" id="vjllCoopCheck"' + (state.landlordCoop ? " checked" : "") + " />" +
              "<span>임대인이 채권양도·질권설정 통지에 협조함 (비협조 시 HF만 가능)</span>" +
            "</label>" +
          "</section>" +

          '<section class="vjll-panel" aria-label="전세가율 및 연장 리스크 점검">' +
            '<h2 class="vjll-panel-title">2. 안전선(전세가율) &amp; 2년 연장 체크</h2>' +
            '<div class="vjll-ratio-box">' +
              '<div class="vjll-ratio-head">' +
                "<span>선순위 근저당 + 보증금 비율</span>" +
                '<strong class="vjll-val-strong ' + (res.debtRatioPct <= 80 ? "is-safe" : res.debtRatioPct <= 90 ? "is-warn" : "is-bad") + '">' + res.debtRatioPct + "%</strong>" +
              "</div>" +
              '<div class="vjll-ratio-track"><div class="vjll-ratio-fill" style="width:' + Math.min(100, res.debtRatioPct) + '%"></div></div>' +
              '<div class="vjll-ratio-legend"><span>0%</span><span>80% 안전선</span><span>90% HUG 컷</span><span>100%</span></div>' +
            "</div>" +

            '<div class="vjll-table-wrap">' +
              '<table class="vjll-mini-table">' +
                "<thead><tr><th>비교 항목</th><th>HUG</th><th>HF</th><th>SGI</th></tr></thead>" +
                "<tbody>" +
                  "<tr><td>보증금 상한</td><td>수도권 7억</td><td>수도권 7억</td><td>제한 없음</td></tr>" +
                  "<tr><td>최대 한도</td><td>4억 (80%)</td><td>2.22~4억</td><td>5억 (1주택 3억)</td></tr>" +
                  "<tr><td>심사 기준</td><td>집(목적물)</td><td>소득·신용</td><td>집+신용</td></tr>" +
                  "<tr><td>임대인 동의</td><td>통지 필요</td><td>불필요</td><td>질권 필요</td></tr>" +
                "</tbody>" +
              "</table>" +
            "</div>" +

            '<div class="vjll-alert-box">' +
              "<strong>계약·2년 연장 필수 방어선</strong>" +
              "<ul>" + (alertsHtml || "<li>현재 전세가율과 조건이 안정 구간입니다. 계약 전 등기부등본과 특약을 최종 확인하세요.</li>") + "</ul>" +
            "</div>" +

            '<div class="vjll-actions">' +
              '<button type="button" class="vjll-btn-primary" id="vjllCopyBtn">스레드·카톡 공유용 요약 복사</button>' +
              '<a class="vjll-btn-ghost" href="./jeonse-safety.html">전세사기 안전진단 →</a>' +
            "</div>" +
            '<div class="vjll-toast" id="vjllToast" aria-live="polite"></div>' +
          "</section>" +
        "</div>";

      bindEvents(res);
    }

    function renderSeg(field, label, current, options) {
      var btns = options
        .map(function (opt) {
          var act = String(current) === String(opt[0]) ? " is-active" : "";
          return '<button type="button" class="vjll-seg-btn' + act + '" data-seg="' + field + '" data-val="' + opt[0] + '">' + opt[1] + "</button>";
        })
        .join("");
      return '<div class="vjll-seg-item"><span class="vjll-field-label">' + label + '</span><div class="vjll-seg">' + btns + "</div></div>";
    }

    function renderSlider(field, label, val, min, max, step, displayVal) {
      return (
        '<div class="vjll-slider-item">' +
          '<div class="vjll-slider-head"><label for="vjll_' + field + '">' + label + '</label><span class="vjll-val-strong">' + displayVal + "</span></div>" +
          '<input id="vjll_' + field + '" type="range" class="vjll-range" data-range="' + field + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" />' +
        "</div>"
      );
    }

    function bindEvents(res) {
      container.querySelectorAll("[data-preset]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.getAttribute("data-preset");
          var found = PRESETS.find(function (x) { return x.id === id; });
          if (found) {
            activePresetId = found.id;
            state = Object.assign({}, found);
            render();
          }
        });
      });

      container.querySelectorAll("[data-seg]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var f = btn.getAttribute("data-seg");
          var v = btn.getAttribute("data-val");
          activePresetId = "";
          state[f] = f === "houseCount" ? Number(v) : v;
          render();
        });
      });

      container.querySelectorAll("[data-range]").forEach(function (inp) {
        inp.addEventListener("input", function () {
          var f = inp.getAttribute("data-range");
          activePresetId = "";
          state[f] = Number(inp.value);
          render();
        });
      });

      var coop = document.getElementById("vjllCoopCheck");
      if (coop) {
        coop.addEventListener("change", function () {
          activePresetId = "";
          state.landlordCoop = coop.checked;
          render();
        });
      }

      var copyBtn = document.getElementById("vjllCopyBtn");
      var toast = document.getElementById("vjllToast");
      if (copyBtn) {
        copyBtn.addEventListener("click", function () {
          var txt = buildShareText(res);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(function () {
              if (toast) toast.textContent = "비교 결과를 클립보드에 복사했습니다.";
            }).catch(function () {
              if (toast) toast.textContent = "복사 권한이 없어 직접 복사해 주세요.";
            });
          } else if (toast) {
            toast.textContent = "이 브라우저에서는 수동 복사를 지원합니다.";
          }
        });
      }
    }

    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
})(typeof window !== "undefined" ? window : globalThis);

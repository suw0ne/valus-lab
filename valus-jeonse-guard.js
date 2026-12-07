/**
 * Valus Lab v44.0 — 전세사기 예방 10초 안전 진단기 & 등기부 체크리스트
 *
 * - 완전 격리 전역 API: window.ValusJeonseGuard.mount(containerEl, options)
 * - 서버 호출·외부 라이브러리 0개 (100% 브라우저 로컬 계산 및 localStorage 저장)
 * - 법무 안전: 공공 기준 기반 참고 진단 도구이며 개별 법률·중개 자문을 대체하지 않음
 */
(function (global) {
  "use strict";

  var STORAGE_KEY = "valus_vjg_state_v1";

  /** 권역별 최우선변제금 기준 (주택임대차보호법 시행령 현행 기준, 단위: 만원) */
  var REGION_TIERS = [
    {
      id: "seoul",
      label: "서울특별시",
      threshold: 16500,
      maxPriority: 5500,
      hugDepositCap: 70000,
      note: "보증금 1억 6,500만 원 이하 시 최대 5,500만 원"
    },
    {
      id: "metro_overcrowded",
      label: "수도권 과밀억제·세종·용인·화성·김포",
      threshold: 14500,
      maxPriority: 4800,
      hugDepositCap: 70000,
      note: "보증금 1억 4,500만 원 이하 시 최대 4,800만 원"
    },
    {
      id: "metro_city",
      label: "광역시·안산·광주·파주·이천·평택",
      threshold: 8500,
      maxPriority: 2800,
      hugDepositCap: 50000,
      note: "보증금 8,500만 원 이하 시 최대 2,800만 원"
    },
    {
      id: "other",
      label: "그 밖의 지역 (지방 시·군)",
      threshold: 7500,
      maxPriority: 2500,
      hugDepositCap: 50000,
      note: "보증금 7,500만 원 이하 시 최대 2,500만 원"
    }
  ];

  /** 빠른 테스트 시나리오 프리셋 3종 (단위: 만원) */
  var PRESETS = [
    {
      id: "apt_safe",
      label: "서울 아파트 안전형",
      regionId: "seoul",
      housingType: "apt",
      basePrice: 80000,
      seniorDebt: 0,
      deposit: 48000
    },
    {
      id: "villa_edge",
      label: "수도권 빌라 126% 주의형",
      regionId: "metro_overcrowded",
      housingType: "villa",
      basePrice: 21000,
      seniorDebt: 3000,
      deposit: 22000
    },
    {
      id: "high_risk",
      label: "선순위 과다 고위험",
      regionId: "seoul",
      housingType: "apt",
      basePrice: 32000,
      seniorDebt: 15000,
      deposit: 16000
    }
  ];

  /** 계약 전·잔금일·전입일 3단계 등기부등본 필수 체크리스트 9항목 */
  var CHECKLIST_ITEMS = [
    {
      id: "pre_1",
      stage: "pre",
      stageLabel: "1단계 · 계약 전",
      title: "갑구 소유자·신분증·계약 명의자 일치 확인",
      tip: "등기부등본 갑구의 현재 소유자와 신분증·계약서 임대인이 일치하는지 확인하고, 대리인 계약 시 인감증명서·위임장·소유자 직접 통화를 거칩니다."
    },
    {
      id: "pre_2",
      stage: "pre",
      stageLabel: "1단계 · 계약 전",
      title: "갑구 신탁·압류·가압류·가처분·경매 등기 유무 확인",
      tip: "신탁등기가 있으면 신탁원부를 반드시 발급받아 수탁사(신탁회사)의 임대 동의서 없이는 계약금을 입금하지 않습니다."
    },
    {
      id: "pre_3",
      stage: "pre",
      stageLabel: "1단계 · 계약 전",
      title: "을구 선순위 근저당·임차권등기 이력 & 위반건축물 확인",
      tip: "선순위 채권최고액 합계와 건축물대장상 위반건축물 표기 여부를 함께 점검합니다(위반건축물은 전세대출·보증보험 가입이 제한될 수 있음)."
    },
    {
      id: "bal_1",
      stage: "balance",
      stageLabel: "2단계 · 잔금일",
      title: "잔금 송금 직전 등기부등본 실시간 재열람",
      tip: "계약일부터 잔금일 사이에 새로 접수된 근저당·압류·소유권 이전 신청 사건이 없는지 인터넷등기소에서 당일 다시 확인합니다."
    },
    {
      id: "bal_2",
      stage: "balance",
      stageLabel: "2단계 · 잔금일",
      title: "임대인 본인 계좌 송금 및 근저당 말소 영수증 동시 수령",
      tip: "선순위 근저당 말소 조건 계약이라면 잔금과 동시에 채무 상환 영수증 및 근저당 말소등기 접수증을 현장에서 확인합니다."
    },
    {
      id: "bal_3",
      stage: "balance",
      stageLabel: "2단계 · 잔금일",
      title: "국세·지방세 완납증명서(미납세금) 및 관리비 정산 확인",
      tip: "임대인의 미납 국세·지방세 열람 및 공과금·장기수선충당금 정산 내역을 확인해 선순위 조세 채권 리스크를 줄입니다."
    },
    {
      id: "mov_1",
      stage: "movein",
      stageLabel: "3단계 · 전입일",
      title: "입주 당일 전입신고 + 확정일자 즉시 완료",
      tip: "주택임대차 대항력은 전입신고와 실제 점유 다음 날 0시부터 효력이 발생하므로 당일 신고하고 익일 등기부 변동도 확인합니다."
    },
    {
      id: "mov_2",
      stage: "movein",
      stageLabel: "3단계 · 전입일",
      title: "전월세 신고(30일 이내) 및 보증보험(HUG·HF·SGI) 신청",
      tip: "임대차계약 신고로 확정일자를 자동 부여받고, 전세기간 절반 경과 전 가능한 빠르게 보증보험 가입 심사를 접수합니다."
    },
    {
      id: "mov_3",
      stage: "movein",
      stageLabel: "3단계 · 전입일",
      title: "만기 미반환 시 짐·주소 옮기기 전 임차권등기명령 완료",
      tip: "보증금을 돌려받지 못한 상태에서 먼저 전출하면 대항력과 우선변제권이 상실되므로 반드시 등기부에 임차권등기 완료 후 이동합니다."
    }
  ];

  /** 공인중개사·임차인 실전 특약 문구 5종 */
  var CLAUSES = [
    {
      id: "c1",
      title: "① 잔금 익일까지 신규 근저당·권리변동 금지 특약",
      text: "임대인은 임차인의 전입신고 및 확정일자 효력이 발생하는 잔금 지급일 익일까지 본 목적물에 근저당권, 가압류, 전세권 등 일체의 제한물권을 추가 설정하지 않으며, 이를 위반할 경우 임차인은 본 계약을 즉시 해제하고 임대인은 수령한 금원 전액 및 위약금을 즉시 반환한다."
    },
    {
      id: "c2",
      title: "② 선순위 근저당 잔금 동시 말소 조건 특약",
      text: "본 계약은 현 등기부등본 을구에 설정된 선순위 근저당권(채권최고액 금 ○○원)을 잔금 지급과 동시에 전액 상환·말소하는 조건으로 체결하며, 임대인은 잔금 당일 금융기관 상환 영수증 및 말소등기 접수증을 임차인에게 교부한다."
    },
    {
      id: "c3",
      title: "③ 전세보증보험 가입 불가 시 계약 무효·반환 특약",
      text: "임대인은 임차인의 전세보증금반환보증(HUG·HF·SGI) 가입에 적극 협조하며, 임차인의 귀책사유가 아닌 목적물 하자·권리관계·임대인 사유로 보증 가입이 거절될 경우 본 계약은 무효로 하고 임대인은 계약금 등 지급받은 금액 전액을 즉시 반환한다."
    },
    {
      id: "c4",
      title: "④ 임대인 국세·지방세 체납 확인 시 계약 해제 특약",
      text: "임대인은 잔금 지급 전까지 국세 및 지방세 완납증명서를 임차인에게 제시하며, 미납 세금 또는 압류 위험이 확인되어 보증금 회수에 지장이 우려되는 경우 임차인은 계약을 해제할 수 있고 임대인은 수령한 계약금 전액을 즉시 반환한다."
    },
    {
      id: "c5",
      title: "⑤ 위반건축물 고지 및 중대 하자 수선 책임 특약",
      text: "임대인은 계약 시점 기준 건축물대장상 위반사항이 없음을 확인하며, 입주 후 확인되는 누수·보일러 고장·배관 결함 등 임차인의 과실이 없는 주요 설비의 중대 하자에 대하여 임대인이 수선 의무를 부담한다."
    }
  ];

  /** 금액(만원)을 한국 부동산 표기("4억 8,000만 원")로 포맷 */
  function formatKRW(manwon) {
    var val = Math.round(Number(manwon) || 0);
    if (val <= 0) return "0원";
    var eok = Math.floor(val / 10000);
    var rem = val % 10000;
    if (eok > 0 && rem > 0) {
      return eok + "억 " + rem.toLocaleString("ko-KR") + "만 원";
    }
    if (eok > 0) {
      return eok + "억 원";
    }
    return rem.toLocaleString("ko-KR") + "만 원";
  }

  /** 상태 안전 로드 */
  function loadState() {
    var defaults = {
      regionId: "seoul",
      housingType: "apt",
      basePrice: 80000,
      seniorDebt: 0,
      deposit: 48000,
      activeTab: "diag",
      stageFilter: "all",
      checked: {}
    };
    try {
      var raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return defaults;
      return {
        regionId: parsed.regionId || defaults.regionId,
        housingType: parsed.housingType === "villa" ? "villa" : "apt",
        basePrice: Number(parsed.basePrice) >= 0 ? Number(parsed.basePrice) : defaults.basePrice,
        seniorDebt: Number(parsed.seniorDebt) >= 0 ? Number(parsed.seniorDebt) : defaults.seniorDebt,
        deposit: Number(parsed.deposit) >= 0 ? Number(parsed.deposit) : defaults.deposit,
        activeTab: parsed.activeTab || defaults.activeTab,
        stageFilter: parsed.stageFilter || defaults.stageFilter,
        checked: parsed.checked && typeof parsed.checked === "object" ? parsed.checked : {}
      };
    } catch (e) {
      return defaults;
    }
  }

  /** 상태 안전 저장 */
  function saveState(state) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch (e) {
      /* 프라이빗 브라우징 등 저장 불가 환경 무시 */
    }
  }

  /** 핵심 전세 안전도 계산 엔진 */
  function evaluateJeonse(state) {
    var region = REGION_TIERS[0];
    for (var i = 0; i < REGION_TIERS.length; i++) {
      if (REGION_TIERS[i].id === state.regionId) {
        region = REGION_TIERS[i];
        break;
      }
    }

    var isVilla = state.housingType === "villa";
    // 빌라·다세대는 공시가격 × 126%를 HUG 기준가액으로 환산, 아파트는 매매시세 기준
    var effectiveValue = isVilla ? Math.round(state.basePrice * 1.26) : Math.round(state.basePrice);
    var totalDebt = Math.max(0, Math.round(state.seniorDebt)) + Math.max(0, Math.round(state.deposit));
    var ratio = effectiveValue > 0 ? (totalDebt / effectiveValue) * 100 : (totalDebt > 0 ? 999 : 0);

    // 1. 깡통전세 위험 등급 판정
    var level = "safe";
    var levelLabel = "안전 구간";
    var summary = "선순위 채권과 보증금 합계가 기준가액의 70% 이하로 비교적 안정적인 범위입니다.";
    if (effectiveValue <= 0 || state.deposit <= 0) {
      level = "warn";
      levelLabel = "금액 입력 필요";
      summary = "매매시세(또는 공시가격)와 전세보증금을 입력하면 즉시 안전도를 계산합니다.";
    } else if (ratio > 80) {
      level = "danger";
      levelLabel = "고위험 구간";
      summary = "선순위+보증금이 기준가액의 80%를 초과합니다. 경매 진행 시 보증금 미회수 가능성이 높아 각별한 주의가 필요합니다.";
    } else if (ratio > 70) {
      level = "warn";
      levelLabel = "주의 구간";
      summary = "기준가액 대비 70%를 초과합니다. 선순위 말소 특약과 보증보험 가입 가능 여부를 계약 전 반드시 확인하세요.";
    }

    // 2. HUG 보증보험 126% 룰 (및 담보인정비율 90% / 선순위 60% / 보증금 한도) 간이 판정
    var hugLimit = isVilla ? effectiveValue : Math.round(effectiveValue * 0.9);
    var seniorRatio = effectiveValue > 0 ? (state.seniorDebt / effectiveValue) * 100 : 0;
    var hugStatus = "safe";
    var hugLabel = "가입 가능권";
    var hugDetail = isVilla
      ? "공시가격×126% 한도(" + formatKRW(hugLimit) + ") 이내"
      : "시세 90% 한도(" + formatKRW(hugLimit) + ") · 선순위 60% 이내";

    if (effectiveValue <= 0 || state.deposit <= 0) {
      hugStatus = "warn";
      hugLabel = "입력 대기";
      hugDetail = "기준가액과 보증금을 입력해 주세요.";
    } else if (state.deposit > region.hugDepositCap) {
      hugStatus = "danger";
      hugLabel = "보증금 한도 초과";
      hugDetail = region.label + " HUG 기준 상한(" + formatKRW(region.hugDepositCap) + ") 초과";
    } else if (seniorRatio > 60) {
      hugStatus = "danger";
      hugLabel = "선순위 60% 초과";
      hugDetail = "선순위 채권비율 " + seniorRatio.toFixed(1) + "% (60% 초과 시 거절 위험)";
    } else if (totalDebt > hugLimit) {
      hugStatus = "danger";
      hugLabel = isVilla ? "126% 한도 초과" : "90% 한도 초과";
      hugDetail = "한도(" + formatKRW(hugLimit) + ") 대비 " + formatKRW(totalDebt - hugLimit) + " 초과";
    } else if (totalDebt > hugLimit * 0.92) {
      hugStatus = "warn";
      hugLabel = "한도 근접 (재확인)";
      hugDetail = "여유분 " + formatKRW(hugLimit - totalDebt) + " — 실제 공시가격·시세 재검증 필요";
    }

    // 3. 최우선변제금 자동 판정
    var priorityEligible = state.deposit > 0 && state.deposit <= region.threshold;
    var priorityAmount = priorityEligible ? Math.min(state.deposit, region.maxPriority) : 0;
    var priorityStatus = priorityEligible ? "safe" : "warn";
    var priorityLabel = priorityEligible ? "적용 대상" : "소액 기준 초과";
    var priorityDetail = priorityEligible
      ? region.note + " (근저당 설정일 기준 구법 여부 확인 필요)"
      : region.label + " 기준(" + formatKRW(region.threshold) + ") 초과 — 확정일자 우선변제 순위 중요";

    // 경매 낙찰가율 75% 가정 시 미회수 추정 위험액
    var conservativeAuction = Math.round(effectiveValue * 0.75);
    var leftAfterSenior = Math.max(0, conservativeAuction - state.seniorDebt);
    var protectedEstimate = Math.max(leftAfterSenior, priorityAmount);
    var riskGap = Math.max(0, state.deposit - protectedEstimate);

    return {
      region: region,
      isVilla: isVilla,
      effectiveValue: effectiveValue,
      totalDebt: totalDebt,
      ratio: ratio,
      level: level,
      levelLabel: levelLabel,
      summary: summary,
      hugLimit: hugLimit,
      hugStatus: hugStatus,
      hugLabel: hugLabel,
      hugDetail: hugDetail,
      priorityEligible: priorityEligible,
      priorityAmount: priorityAmount,
      priorityStatus: priorityStatus,
      priorityLabel: priorityLabel,
      priorityDetail: priorityDetail,
      riskGap: riskGap
    };
  }

  /** 클립보드 복사 (HTTPS navigator.clipboard + 구형 브라우저 폴백) */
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

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /** 메인 마운트 함수 */
  function mount(containerEl, options) {
    if (!containerEl) return null;
    var opts = options || {};
    var state = loadState();

    containerEl.innerHTML = "";
    var root = document.createElement("section");
    root.className = "vjg-root";
    root.setAttribute("aria-label", "전세사기 예방 10초 안전 진단기 및 등기부 체크리스트");
    containerEl.appendChild(root);

    function countChecked() {
      var n = 0;
      for (var i = 0; i < CHECKLIST_ITEMS.length; i++) {
        if (state.checked[CHECKLIST_ITEMS[i].id]) n++;
      }
      return n;
    }

    function renderSkeleton() {
      var regionOpts = REGION_TIERS.map(function (r) {
        return '<option value="' + r.id + '"' + (r.id === state.regionId ? " selected" : "") + ">" + escapeHtml(r.label) + "</option>";
      }).join("");

      var presetBtns = PRESETS.map(function (p) {
        return '<button type="button" class="vjg-preset-btn" data-vjg-preset="' + p.id + '" aria-pressed="false">' + escapeHtml(p.label) + "</button>";
      }).join("");

      var clausesHtml = CLAUSES.map(function (c) {
        return (
          '<article class="vjg-clause-card">' +
            '<div class="vjg-clause-top">' +
              '<div class="vjg-clause-title">' + escapeHtml(c.title) + "</div>" +
              '<button type="button" class="vjg-copy-btn" data-vjg-copy="' + c.id + '">문구 복사</button>' +
            "</div>" +
            '<p class="vjg-clause-text">' + escapeHtml(c.text) + "</p>" +
          "</article>"
        );
      }).join("");

      root.innerHTML =
        '<header class="vjg-header">' +
          "<div>" +
            '<span class="vjg-kicker">전세 안전 진단 · 100% 브라우저 로컬</span>' +
            '<h2 class="vjg-title">전세사기 예방 10초 안전 진단기 &amp; 등기부 체크리스트</h2>' +
            '<p class="vjg-subtitle">깡통전세 부채비율 · HUG 126% 룰 · 권역별 최우선변제금과 계약 3단계 필수 점검을 한 번에 확인하세요.</p>' +
          "</div>" +
        "</header>" +

        '<div class="vjg-nav-tabs" role="tablist" aria-label="전세 안전 진단 메뉴">' +
          '<button type="button" class="vjg-nav-tab" role="tab" data-vjg-tab="diag" aria-selected="true">10초 안전 진단</button>' +
          '<button type="button" class="vjg-nav-tab" role="tab" data-vjg-tab="check" aria-selected="false">등기부 체크 <span class="vjg-tab-badge vjg-num" data-vjg-check-badge>0/9</span></button>' +
          '<button type="button" class="vjg-nav-tab" role="tab" data-vjg-tab="clauses" aria-selected="false">실전 특약 5종</button>' +
        "</div>" +

        /* 패널 1: 10초 안전 진단기 */
        '<div class="vjg-panel" data-vjg-panel="diag">' +
          '<div class="vjg-presets" aria-label="빠른 예시 시나리오">' + presetBtns + "</div>" +
          '<div class="vjg-diag-grid">' +
            '<div class="vjg-form-box">' +
              '<div class="vjg-field">' +
                '<label class="vjg-label" for="vjg-region-select">권역 선택 (최우선변제금 · 보증금 한도)</label>' +
                '<select id="vjg-region-select" class="vjg-select" data-vjg-region>' + regionOpts + "</select>" +
              "</div>" +

              '<div class="vjg-field">' +
                '<span class="vjg-label">주택 유형 (기준가액 산정 방식)</span>' +
                '<div class="vjg-seg">' +
                  '<button type="button" class="vjg-seg-btn" data-vjg-type="apt" aria-pressed="true">아파트<br><span style="font-weight:500;font-size:11px;">매매시세 기준</span></button>' +
                  '<button type="button" class="vjg-seg-btn" data-vjg-type="villa" aria-pressed="false">빌라·오피스텔<br><span style="font-weight:500;font-size:11px;">공시가격 × 126%</span></button>' +
                "</div>" +
              "</div>" +

              '<div class="vjg-field">' +
                '<div class="vjg-field-top">' +
                  '<label class="vjg-label" for="vjg-base-input" data-vjg-base-label>매매시세</label>' +
                  '<span class="vjg-value-readout vjg-num" data-vjg-base-readout>8억 원</span>' +
                "</div>" +
                '<div class="vjg-input-row">' +
                  '<input id="vjg-base-input" type="number" min="0" max="500000" step="500" class="vjg-input vjg-num" data-vjg-input="basePrice" />' +
                  '<span class="vjg-unit">만 원</span>' +
                "</div>" +
                '<input type="range" min="5000" max="200000" step="500" class="vjg-range" data-vjg-range="basePrice" aria-label="매매시세 또는 공시가격 조절" />' +
                '<div class="vjg-hint" data-vjg-base-hint>실거래가·KB시세 하한가 기준으로 엄격하게 입력하는 것을 권장합니다.</div>' +
              "</div>" +

              '<div class="vjg-field">' +
                '<div class="vjg-field-top">' +
                  '<label class="vjg-label" for="vjg-senior-input">선순위 근저당 (채권최고액)</label>' +
                  '<span class="vjg-value-readout vjg-num" data-vjg-senior-readout>0원</span>' +
                "</div>" +
                '<div class="vjg-input-row">' +
                  '<input id="vjg-senior-input" type="number" min="0" max="300000" step="500" class="vjg-input vjg-num" data-vjg-input="seniorDebt" />' +
                  '<span class="vjg-unit">만 원</span>' +
                "</div>" +
                '<input type="range" min="0" max="100000" step="500" class="vjg-range" data-vjg-range="seniorDebt" aria-label="선순위 근저당 채권최고액 조절" />' +
                '<div class="vjg-hint">등기부등본 을구의 채권최고액 합계(다가구는 선순위 임차보증금 합산)를 입력하세요.</div>' +
              "</div>" +

              '<div class="vjg-field">' +
                '<div class="vjg-field-top">' +
                  '<label class="vjg-label" for="vjg-deposit-input">전세보증금</label>' +
                  '<span class="vjg-value-readout vjg-num" data-vjg-deposit-readout>4억 8,000만 원</span>' +
                "</div>" +
                '<div class="vjg-input-row">' +
                  '<input id="vjg-deposit-input" type="number" min="0" max="300000" step="500" class="vjg-input vjg-num" data-vjg-input="deposit" />' +
                  '<span class="vjg-unit">만 원</span>' +
                "</div>" +
                '<input type="range" min="3000" max="150000" step="500" class="vjg-range" data-vjg-range="deposit" aria-label="전세보증금 조절" />' +
              "</div>" +
            "</div>" +

            '<div class="vjg-result-box" aria-live="polite">' +
              '<div class="vjg-gauge-wrap">' +
                '<svg class="vjg-gauge-svg" viewBox="0 0 220 128" role="img" aria-label="깡통전세 위험도 게이지">' +
                  '<path d="M 22 110 A 88 88 0 0 1 198 110" fill="none" stroke="#e5e8eb" stroke-width="16" stroke-linecap="round" />' +
                  '<path class="vjg-gauge-arc" data-vjg-arc d="M 22 110 A 88 88 0 0 1 198 110" fill="none" stroke="#12b76a" stroke-width="16" stroke-linecap="round" stroke-dasharray="276.46" stroke-dashoffset="110" />' +
                  '<text x="110" y="76" text-anchor="middle" font-size="11.5" font-weight="700" fill="#6b7684">총 부채비율 (선순위+전세)</text>' +
                  '<text x="110" y="106" text-anchor="middle" font-size="28" font-weight="800" fill="#191f28" class="vjg-num" data-vjg-ratio-text>60.0%</text>' +
                "</svg>" +
                '<span class="vjg-status-pill is-safe" data-vjg-status-pill>안전 구간</span>' +
                '<p class="vjg-verdict-summary" data-vjg-summary></p>' +
              "</div>" +

              '<div class="vjg-kpi-list">' +
                '<div class="vjg-kpi-row">' +
                  '<div class="vjg-kpi-meta">' +
                    '<div class="vjg-kpi-name">HUG 전세보증보험 (126% 룰)</div>' +
                    '<div class="vjg-kpi-desc" data-vjg-hug-desc></div>' +
                  "</div>" +
                  '<div class="vjg-kpi-val">' +
                    '<span class="vjg-kpi-badge is-safe" data-vjg-hug-badge>가입 가능권</span>' +
                    '<span class="vjg-kpi-subnum vjg-num" data-vjg-hug-limit></span>' +
                  "</div>" +
                "</div>" +

                '<div class="vjg-kpi-row">' +
                  '<div class="vjg-kpi-meta">' +
                    '<div class="vjg-kpi-name">최우선변제금 자동 판정</div>' +
                    '<div class="vjg-kpi-desc" data-vjg-prio-desc></div>' +
                  "</div>" +
                  '<div class="vjg-kpi-val">' +
                    '<span class="vjg-kpi-badge is-warn" data-vjg-prio-badge></span>' +
                    '<span class="vjg-kpi-subnum vjg-num" data-vjg-prio-amt></span>' +
                  "</div>" +
                "</div>" +

                '<div class="vjg-kpi-row">' +
                  '<div class="vjg-kpi-meta">' +
                    '<div class="vjg-kpi-name">경매 75% 낙찰 시 추정 리스크</div>' +
                    '<div class="vjg-kpi-desc">낙찰가율 75% 가정 · 선순위 공제 후 추정 미회수액</div>' +
                  "</div>" +
                  '<div class="vjg-kpi-val">' +
                    '<span class="vjg-kpi-badge is-safe" data-vjg-gap-badge>0원</span>' +
                    '<span class="vjg-kpi-subnum vjg-num" data-vjg-effective-val></span>' +
                  "</div>" +
                "</div>" +
              "</div>" +
            "</div>" +
          "</div>" +
        "</div>" +

        /* 패널 2: 3단계 등기부등본 체크리스트 9항목 */
        '<div class="vjg-panel" data-vjg-panel="check" hidden>' +
          '<div class="vjg-check-header">' +
            '<div class="vjg-progress-info vjg-num" data-vjg-progress-text>필수 점검 완료 0 / 9 (0%)</div>' +
            '<button type="button" class="vjg-reset-btn" data-vjg-reset-check>체크 초기화</button>' +
          "</div>" +
          '<div class="vjg-progress-track"><div class="vjg-progress-fill" data-vjg-progress-bar style="width:0%"></div></div>' +
          '<div class="vjg-stage-filters" role="group" aria-label="계약 단계별 필터">' +
            '<button type="button" class="vjg-stage-btn" data-vjg-stage="all" aria-pressed="true">전체 9항목</button>' +
            '<button type="button" class="vjg-stage-btn" data-vjg-stage="pre" aria-pressed="false">1. 계약 전 (3)</button>' +
            '<button type="button" class="vjg-stage-btn" data-vjg-stage="balance" aria-pressed="false">2. 잔금일 (3)</button>' +
            '<button type="button" class="vjg-stage-btn" data-vjg-stage="movein" aria-pressed="false">3. 전입일 (3)</button>' +
          "</div>" +
          '<ul class="vjg-check-list" data-vjg-check-list></ul>' +
        "</div>" +

        /* 패널 3: 실전 특약 문구 5종 1클릭 복사 */
        '<div class="vjg-panel" data-vjg-panel="clauses" hidden>' +
          '<div class="vjg-clause-toolbar">' +
            '<div class="vjg-progress-info">임대차 계약서 특약 문구 5종 (임차인·공인중개사 참고용)</div>' +
            '<button type="button" class="vjg-copy-all-btn" data-vjg-copy-all>5종 전체 한 번에 복사</button>' +
          "</div>" +
          '<div class="vjg-clause-list">' + clausesHtml + "</div>" +
        "</div>" +

        '<footer class="vjg-disclaimer">' +
          "※ 본 진단 결과·체크리스트·특약 예시는 현행 주택임대차보호법 시행령 및 공공 보증 기준을 바탕으로 한 <strong>참고용 정보</strong>이며, 개별 계약에 대한 법률·중개 자문이나 보증보험 가입 승인을 확정하지 않습니다. 최우선변제금은 선순위 담보물권 설정일 기준이 적용될 수 있으므로, 실제 계약 전 대법원 인터넷등기소 열람 및 공인중개사·법률 전문가 확인을 권장합니다." +
        "</footer>";
    }

    function renderChecklist() {
      var ul = root.querySelector("[data-vjg-check-list]");
      if (!ul) return;
      var html = CHECKLIST_ITEMS.filter(function (item) {
        return state.stageFilter === "all" || item.stage === state.stageFilter;
      }).map(function (item) {
        var done = Boolean(state.checked[item.id]);
        return (
          '<li>' +
            '<label class="vjg-check-item' + (done ? " is-done" : "") + '">' +
              '<input type="checkbox" class="vjg-checkbox" data-vjg-check-id="' + item.id + '"' + (done ? " checked" : "") + " />" +
              '<span class="vjg-check-body">' +
                '<span class="vjg-check-top">' +
                  '<span class="vjg-stage-tag">' + escapeHtml(item.stageLabel) + "</span>" +
                  '<span class="vjg-check-title">' + escapeHtml(item.title) + "</span>" +
                "</span>" +
                '<span class="vjg-check-tip">' + escapeHtml(item.tip) + "</span>" +
              "</span>" +
            "</label>" +
          "</li>"
        );
      }).join("");
      ul.innerHTML = html;

      var doneCount = countChecked();
      var pct = Math.round((doneCount / CHECKLIST_ITEMS.length) * 100);
      var badge = root.querySelector("[data-vjg-check-badge]");
      var progText = root.querySelector("[data-vjg-progress-text]");
      var progBar = root.querySelector("[data-vjg-progress-bar]");
      if (badge) badge.textContent = doneCount + "/" + CHECKLIST_ITEMS.length;
      if (progText) progText.textContent = "필수 점검 완료 " + doneCount + " / " + CHECKLIST_ITEMS.length + " (" + pct + "%)";
      if (progBar) {
        progBar.style.width = pct + "%";
        progBar.className = "vjg-progress-fill" + (doneCount === CHECKLIST_ITEMS.length ? " is-complete" : "");
      }
    }

    function renderDiagnostics() {
      var res = evaluateJeonse(state);
      var isVilla = state.housingType === "villa";

      // 유형 버튼 & 라벨 동기화
      root.querySelectorAll("[data-vjg-type]").forEach(function (btn) {
        btn.setAttribute("aria-pressed", String(btn.getAttribute("data-vjg-type") === state.housingType));
      });
      var baseLabel = root.querySelector("[data-vjg-base-label]");
      var baseHint = root.querySelector("[data-vjg-base-hint]");
      if (baseLabel) baseLabel.textContent = isVilla ? "공동주택 공시가격" : "매매시세 (실거래·KB)";
      if (baseHint) {
        baseHint.textContent = isVilla
          ? "HUG 126% 룰 적용 기준가액: " + formatKRW(res.effectiveValue) + " (공시가격 × 1.26)"
          : "실거래가·KB시세 하한가 기준으로 엄격하게 입력하는 것을 권장합니다.";
      }

      // 숫자 입력 & 슬라이더 값 동기화
      var fields = ["basePrice", "seniorDebt", "deposit"];
      fields.forEach(function (key) {
        var inp = root.querySelector('[data-vjg-input="' + key + '"]');
        var rng = root.querySelector('[data-vjg-range="' + key + '"]');
        if (inp && document.activeElement !== inp) inp.value = String(state[key]);
        if (rng) rng.value = String(Math.min(Number(rng.max), Math.max(Number(rng.min), state[key])));
      });

      var sel = root.querySelector("[data-vjg-region]");
      if (sel && sel.value !== state.regionId) sel.value = state.regionId;

      var baseReadout = root.querySelector("[data-vjg-base-readout]");
      var seniorReadout = root.querySelector("[data-vjg-senior-readout]");
      var depositReadout = root.querySelector("[data-vjg-deposit-readout]");
      if (baseReadout) baseReadout.textContent = formatKRW(state.basePrice);
      if (seniorReadout) seniorReadout.textContent = formatKRW(state.seniorDebt);
      if (depositReadout) depositReadout.textContent = formatKRW(state.deposit);

      // SVG 반원 게이지 업데이트 (원호 길이 276.46, 0~100% 매핑)
      var arc = root.querySelector("[data-vjg-arc]");
      var ratioText = root.querySelector("[data-vjg-ratio-text]");
      var pill = root.querySelector("[data-vjg-status-pill]");
      var summary = root.querySelector("[data-vjg-summary]");

      var clampedRatio = Math.max(0, Math.min(100, res.ratio));
      var arcLen = 276.46;
      var offset = arcLen * (1 - clampedRatio / 100);
      var strokeColor = res.level === "safe" ? "#12b76a" : (res.level === "warn" ? "#d97706" : "#f04452");
      if (arc) {
        arc.setAttribute("stroke-dashoffset", offset.toFixed(2));
        arc.setAttribute("stroke", strokeColor);
      }
      if (ratioText) {
        ratioText.textContent = res.ratio >= 999 ? "계산 불가" : res.ratio.toFixed(1) + "%";
      }
      if (pill) {
        pill.className = "vjg-status-pill is-" + res.level;
        pill.textContent = res.levelLabel;
      }
      if (summary) summary.textContent = res.summary;

      // KPI 3종
      var hugBadge = root.querySelector("[data-vjg-hug-badge]");
      var hugDesc = root.querySelector("[data-vjg-hug-desc]");
      var hugLimit = root.querySelector("[data-vjg-hug-limit]");
      if (hugBadge) {
        hugBadge.className = "vjg-kpi-badge is-" + res.hugStatus;
        hugBadge.textContent = res.hugLabel;
      }
      if (hugDesc) hugDesc.textContent = res.hugDetail;
      if (hugLimit) hugLimit.textContent = "한도 " + formatKRW(res.hugLimit);

      var prioBadge = root.querySelector("[data-vjg-prio-badge]");
      var prioDesc = root.querySelector("[data-vjg-prio-desc]");
      var prioAmt = root.querySelector("[data-vjg-prio-amt]");
      if (prioBadge) {
        prioBadge.className = "vjg-kpi-badge is-" + res.priorityStatus;
        prioBadge.textContent = res.priorityLabel;
      }
      if (prioDesc) prioDesc.textContent = res.priorityDetail;
      if (prioAmt) prioAmt.textContent = res.priorityEligible ? "최대 " + formatKRW(res.priorityAmount) : "기준 " + formatKRW(res.region.threshold);

      var gapBadge = root.querySelector("[data-vjg-gap-badge]");
      var effVal = root.querySelector("[data-vjg-effective-val]");
      if (gapBadge) {
        var gapLevel = res.riskGap === 0 ? "safe" : (res.riskGap <= 3000 ? "warn" : "danger");
        gapBadge.className = "vjg-kpi-badge is-" + gapLevel;
        gapBadge.textContent = res.riskGap === 0 ? "추정 0원" : "위험 " + formatKRW(res.riskGap);
      }
      if (effVal) effVal.textContent = "기준가액 " + formatKRW(res.effectiveValue);

      if (typeof opts.onChange === "function") {
        try { opts.onChange(res); } catch (e) {}
      }
    }

    function setActiveTab(tabId) {
      state.activeTab = tabId;
      saveState(state);
      root.querySelectorAll("[data-vjg-tab]").forEach(function (btn) {
        btn.setAttribute("aria-selected", String(btn.getAttribute("data-vjg-tab") === tabId));
      });
      root.querySelectorAll("[data-vjg-panel]").forEach(function (panel) {
        panel.hidden = panel.getAttribute("data-vjg-panel") !== tabId;
      });
    }

    function bindEvents() {
      root.addEventListener("click", function (ev) {
        var target = ev.target.closest("button");
        if (!target || !root.contains(target)) return;

        // 메인 탭 전환
        var tabId = target.getAttribute("data-vjg-tab");
        if (tabId) {
          setActiveTab(tabId);
          return;
        }

        // 프리셋 적용
        var presetId = target.getAttribute("data-vjg-preset");
        if (presetId) {
          for (var i = 0; i < PRESETS.length; i++) {
            if (PRESETS[i].id === presetId) {
              state.regionId = PRESETS[i].regionId;
              state.housingType = PRESETS[i].housingType;
              state.basePrice = PRESETS[i].basePrice;
              state.seniorDebt = PRESETS[i].seniorDebt;
              state.deposit = PRESETS[i].deposit;
              saveState(state);
              root.querySelectorAll("[data-vjg-preset]").forEach(function (b) {
                b.setAttribute("aria-pressed", String(b.getAttribute("data-vjg-preset") === presetId));
              });
              renderDiagnostics();
              break;
            }
          }
          return;
        }

        // 주택 유형 전환
        var hType = target.getAttribute("data-vjg-type");
        if (hType) {
          state.housingType = hType === "villa" ? "villa" : "apt";
          saveState(state);
          renderDiagnostics();
          return;
        }

        // 체크리스트 단계 필터
        var stage = target.getAttribute("data-vjg-stage");
        if (stage) {
          state.stageFilter = stage;
          saveState(state);
          root.querySelectorAll("[data-vjg-stage]").forEach(function (b) {
            b.setAttribute("aria-pressed", String(b.getAttribute("data-vjg-stage") === stage));
          });
          renderChecklist();
          return;
        }

        // 체크 초기화
        if (target.hasAttribute("data-vjg-reset-check")) {
          state.checked = {};
          saveState(state);
          renderChecklist();
          return;
        }

        // 개별 특약 복사
        var copyId = target.getAttribute("data-vjg-copy");
        if (copyId) {
          for (var c = 0; c < CLAUSES.length; c++) {
            if (CLAUSES[c].id === copyId) {
              copyText(CLAUSES[c].text, function () {
                var prev = target.textContent;
                target.textContent = "복사 완료";
                target.classList.add("is-copied");
                setTimeout(function () {
                  target.textContent = prev;
                  target.classList.remove("is-copied");
                }, 1500);
              });
              break;
            }
          }
          return;
        }

        // 5종 일괄 복사
        if (target.hasAttribute("data-vjg-copy-all")) {
          var combined = CLAUSES.map(function (item) {
            return "[" + item.title + "]\n" + item.text;
          }).join("\n\n");
          copyText(combined, function () {
            var prev = target.textContent;
            target.textContent = "5종 전체 복사 완료";
            setTimeout(function () { target.textContent = prev; }, 1600);
          });
        }
      });

      root.addEventListener("input", function (ev) {
        var el = ev.target;
        var inpKey = el.getAttribute("data-vjg-input");
        var rngKey = el.getAttribute("data-vjg-range");
        var key = inpKey || rngKey;
        if (!key) return;
        var num = Math.max(0, Number(el.value) || 0);
        state[key] = num;
        saveState(state);
        renderDiagnostics();
      });

      root.addEventListener("change", function (ev) {
        var el = ev.target;
        if (el.hasAttribute("data-vjg-region")) {
          state.regionId = el.value;
          saveState(state);
          renderDiagnostics();
          return;
        }
        var chkId = el.getAttribute("data-vjg-check-id");
        if (chkId) {
          state.checked[chkId] = Boolean(el.checked);
          saveState(state);
          renderChecklist();
        }
      });
    }

    renderSkeleton();
    bindEvents();
    renderDiagnostics();
    renderChecklist();
    setActiveTab(state.activeTab || "diag");

    return {
      getState: function () { return Object.assign({}, state); },
      evaluate: function () { return evaluateJeonse(state); },
      destroy: function () { containerEl.innerHTML = ""; }
    };
  }

  global.ValusJeonseGuard = {
    version: "44.0.0",
    mount: mount,
    evaluateJeonse: evaluateJeonse
  };
})(typeof window !== "undefined" ? window : globalThis);

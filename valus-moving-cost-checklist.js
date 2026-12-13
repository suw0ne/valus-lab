/* VALUS LAB 집 살 때·이사 숨은 부대비용 1초 총계산기 & D-60 체크리스트 (0원 로컬 연산) */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'valus_moving_cost_checklist_v1';

  // 평당 인테리어 4단계 단가 (만 원 / 공급 평당)
  var INTERIOR_TIERS = [
    { id: 'none', label: '수리 없음 (청소만)', perPyeongMan: 0, extraPct: 0, desc: '신축·준신축 그대로 입주' },
    { id: 'light', label: '도배·장판·필름 (평당 45만)', perPyeongMan: 45, extraPct: 5, desc: '기본 마감 교체' },
    { id: 'half', label: '실속 반수리 (평당 110만)', perPyeongMan: 110, extraPct: 8, desc: '도배·바닥·욕실1·주방' },
    { id: 'full', label: '구축 올수리·샷시 (평당 210만)', perPyeongMan: 210, extraPct: 10, desc: '샷시·배관·확장 풀시공 + 예비비 10%' }
  ];

  // D-60 ~ 입주 후 16단계 실전 체크리스트
  var CHECKLIST_ITEMS = [
    { id: 'c1', stage: '1단계 · 계약 직후 (D-60 ~ D-30)', title: '등기부등본 갑구·을구 & 건축물대장 재확인', tip: '계약일 기준 선순위 근저당·압류·위반건축물 0건 확인' },
    { id: 'c2', stage: '1단계 · 계약 직후 (D-60 ~ D-30)', title: '중개수수료(복비) 요율·부가세(10%) 사전 협의', tip: '법정 상한요율 이내에서 협의 금액과 현금영수증 발행 확정' },
    { id: 'c3', stage: '1단계 · 계약 직후 (D-60 ~ D-30)', title: '주담대·전세대출 은행 금리 3곳 비교 및 사전심사', tip: '마이너스통장 미사용 한도 축소로 DSR 한도 미리 확보' },
    { id: 'c4', stage: '1단계 · 계약 직후 (D-60 ~ D-30)', title: '인테리어 업체 3곳 실측 견적 & 추가공사 특약 명시', tip: '철거·폐기물·샷시 사양·공사 지체 보상금 서면 기재' },
    { id: 'c5', stage: '2단계 · 이사 준비 (D-30 ~ D-7)', title: '포장이사 업체 2~3곳 방문 견적 & 사다리차 예약', tip: '주말·손없는 날은 20~30% 비싸므로 평일·관리실 엘리베이터 확인' },
    { id: 'c6', stage: '2단계 · 이사 준비 (D-30 ~ D-7)', title: '등기 법무사 견적 비교 (또는 셀프등기 서류 준비)', tip: '국민주택채권 할인율과 법무사 수수료 항목별 분리 견적 요청' },
    { id: 'c7', stage: '2단계 · 이사 준비 (D-30 ~ D-7)', title: '입주청소·줄눈·탄성코트 일정 확정 (인테리어 종료 직후)', tip: '잔금 전 매도인 협조로 열쇠 수령 가능일 미리 조율' },
    { id: 'c8', stage: '2단계 · 이사 준비 (D-30 ~ D-7)', title: '은행 이체한도 상향 & OTP·공동인증서 유효기간 점검', tip: '잔금일 1일·1회 이체한도 부족으로 송금 지연되는 사고 방지' },
    { id: 'c9', stage: '3단계 · 잔금 당일 (D-Day)', title: '잔금 송금 직전 등기부등본 당일 아침 최종 열람', tip: '계약 이후 추가 가압류·근저당 설정 여부 마지막 확인' },
    { id: 'c10', stage: '3단계 · 잔금 당일 (D-Day)', title: '관리비·장기수선충당금·공과금 정산 영수증 수령', tip: '전세 임차인은 퇴거 시 집주인에게 장기수선충당금 반드시 환급 청구' },
    { id: 'c11', stage: '3단계 · 잔금 당일 (D-Day)', title: '소유권 이전 등기 접수 또는 전입신고 + 확정일자 즉시 완료', tip: '정부24 온라인 또는 주민센터 당일 처리 (다음 날 0시 대항력)' },
    { id: 'c12', stage: '3단계 · 잔금 당일 (D-Day)', title: '취득세 신고·납부 & 현금영수증·중개 영수증 보관', tip: '양도세 필요경비 인정 서류(취득세·복비·샷시 영수증) PDF 백업' },
    { id: 'c13', stage: '4단계 · 입주 직후 (D+1 ~ D+7)', title: '보일러·누수·배수·결로 1주일 집중 하자 점검', tip: '매매 중대하자 담보책임(6개월) 대비 이상 발견 즉시 사진·문자 통지' },
    { id: 'c14', stage: '4단계 · 입주 직후 (D+1 ~ D+7)', title: '전세보증금반환보증(HUG·HF·SGI) 가입 신청 (전세 시)', tip: '전입신고·확정일자 완료 후 보증기관별 가입 기한 내 접수' },
    { id: 'c15', stage: '4단계 · 입주 직후 (D+1 ~ D+7)', title: '우편물 주거이전 서비스 & 카드·은행·보험 주소 일괄 변경', tip: '우체국 3개월 무료 전송 + 금융결제원 주소일괄변경 활용' },
    { id: 'c16', stage: '4단계 · 입주 직후 (D+1 ~ D+7)', title: '매도인·인테리어 세금계산서 & 취득 부대비용 폴더 정리', tip: '향후 매도 시 양도차익에서 취득세·복비·자본적 지출 공제 가능' }
  ];

  function fmtMan(man) {
    var v = Math.round(Number(man) || 0);
    var sign = v < 0 ? '-' : '';
    var abs = Math.abs(v);
    if (abs >= 10000) {
      var eok = Math.floor(abs / 10000);
      var rem = abs % 10000;
      if (rem === 0) return sign + eok.toLocaleString('ko-KR') + '억 원';
      return sign + eok.toLocaleString('ko-KR') + '억 ' + rem.toLocaleString('ko-KR') + '만 원';
    }
    return sign + abs.toLocaleString('ko-KR') + '만 원';
  }

  /**
   * 2026 1주택 매매 취득세 정밀 계산 (만 원)
   * - 6억 이하: 1% + 지방교육세 0.1%
   * - 6억 초과 ~ 9억 이하: (가격(억)*2/3 - 3)% + 교육세(취득세의 10%)
   * - 9억 초과: 3% + 지방교육세 0.3%
   * - 85㎡ 초과 시 농어촌특별세 0.2% 추가
   * - 생애최초 (12억 이하): 취득세 최대 200만 원 감면
   */
  function calcAcquisitionTax(priceMan, isOver85, isFirstHome) {
    var p = Math.max(0, Number(priceMan) || 0);
    var eok = p / 10000;
    var baseRatePct = 1.0;
    if (eok <= 6) {
      baseRatePct = 1.0;
    } else if (eok <= 9) {
      baseRatePct = (eok * 2) / 3 - 3;
    } else {
      baseRatePct = 3.0;
    }
    var baseTax = p * (baseRatePct / 100);
    var eduTax = baseTax * 0.1;
    var ruralTax = isOver85 ? p * 0.002 : 0;

    var relief = 0;
    if (isFirstHome && eok <= 12) {
      relief = Math.min(200, baseTax);
    }
    var total = Math.max(0, baseTax - relief + eduTax + ruralTax);
    var totalRatePct = p > 0 ? (total / p) * 100 : 0;

    // 6억/9억 취득세 절벽 근접 팁
    var cliffTip = null;
    if (eok > 6 && eok <= 6.4) {
      var at600 = 60000 * 0.011 + (isOver85 ? 60000 * 0.002 : 0);
      cliffTip = '6억 원 초과 구간 진입: 6억 이하로 협의 시 취득세가 약 ' + fmtMan(Math.max(0, total - at600)) + ' 줄어듭니다.';
    } else if (eok > 9 && eok <= 9.5) {
      var at900 = 90000 * 0.033 + (isOver85 ? 90000 * 0.002 : 0);
      cliffTip = '9억 초과(3.3%) 최고 구간입니다. 매매가 8.9억 이하 협의 시 세율이 2.9%대까지 낮아집니다.';
    }

    return {
      baseRatePct: Number(baseRatePct.toFixed(2)),
      totalRatePct: Number(totalRatePct.toFixed(2)),
      baseTaxMan: Math.round(baseTax),
      eduTaxMan: Math.round(eduTax),
      ruralTaxMan: Math.round(ruralTax),
      reliefMan: Math.round(relief),
      totalTaxMan: Math.round(total),
      cliffTip: cliffTip
    };
  }

  /**
   * 2026 주택 중개수수료(복비) 법정 상한 계산 (만 원)
   */
  function calcBrokerageFee(priceMan, dealType, includeVat, discountPct) {
    var p = Math.max(0, Number(priceMan) || 0);
    var ratePct = 0.4;
    var capMan = Infinity;

    if (dealType === 'jeonse') {
      if (p < 5000) { ratePct = 0.5; capMan = 20; }
      else if (p < 10000) { ratePct = 0.4; capMan = 30; }
      else if (p < 60000) { ratePct = 0.3; }
      else if (p < 120000) { ratePct = 0.4; }
      else if (p < 150000) { ratePct = 0.5; }
      else { ratePct = 0.6; }
    } else {
      if (p < 5000) { ratePct = 0.6; capMan = 25; }
      else if (p < 20000) { ratePct = 0.5; capMan = 80; }
      else if (p < 90000) { ratePct = 0.4; }
      else if (p < 120000) { ratePct = 0.5; }
      else if (p < 150000) { ratePct = 0.6; }
      else { ratePct = 0.7; }
    }

    var maxBase = Math.min(capMan, p * (ratePct / 100));
    var disc = Math.max(0, Math.min(40, Number(discountPct) || 0));
    var agreedBase = maxBase * (1 - disc / 100);
    var vat = includeVat ? agreedBase * 0.1 : 0;

    return {
      maxRatePct: ratePct,
      maxBaseMan: Math.round(maxBase),
      agreedBaseMan: Math.round(agreedBase),
      vatMan: Math.round(vat),
      totalFeeMan: Math.round(agreedBase + vat)
    };
  }

  /**
   * 소유권 이전 등기 부대비용 추정 (인지세 + 국민주택채권 즉시매도 할인비용 + 법무사 수수료)
   */
  function calcRegistrationCost(priceMan, isSelfReg) {
    var p = Math.max(0, Number(priceMan) || 0);
    var stampMan = p > 100000 ? 35 : (p > 10000 ? 15 : 0); // 인지세
    var certMan = 2; // 증지대·제증명

    // 국민주택채권 매입액(시가표준액 약 70% 기준) x 즉시매도 할인율(약 8.5% 가정)
    var stdVal = p * 0.7;
    var bondRate = stdVal >= 60000 ? 0.031 : (stdVal >= 26000 ? 0.026 : (stdVal >= 16000 ? 0.021 : 0.016));
    var bondDiscountMan = stdVal * bondRate * 0.085;

    // 법무사 수수료 (셀프등기 시 0원)
    var lawyerFeeMan = isSelfReg ? 0 : Math.round(45 + Math.min(60, (p / 10000) * 3.5));

    return {
      stampMan: stampMan,
      bondDiscountMan: Math.round(bondDiscountMan),
      lawyerFeeMan: lawyerFeeMan,
      savedSelfMan: isSelfReg ? Math.round(45 + Math.min(60, (p / 10000) * 3.5)) : 0,
      totalRegMan: Math.round(stampMan + certMan + bondDiscountMan + lawyerFeeMan)
    };
  }

  /**
   * 전체 숨은 부대비용 합산 엔진
   */
  function calcTotalMovingCosts(opts) {
    var dealType = opts.dealType || 'buy'; // 'buy' | 'buy_first' | 'jeonse'
    var priceMan = Math.max(5000, Number(opts.priceMan) || 90000);
    var pyeong = Math.max(10, Math.min(65, Number(opts.pyeong) || 33));
    var isOver85 = Boolean(opts.isOver85);
    var includeVat = opts.includeVat !== false;
    var brokerDiscountPct = Math.max(0, Math.min(40, Number(opts.brokerDiscountPct) || 0));
    var isSelfReg = Boolean(opts.isSelfReg);
    var interiorId = opts.interiorId || 'light';
    var isPeakMoveDay = Boolean(opts.isPeakMoveDay);
    var includeCleaning = opts.includeCleaning !== false;
    var applianceMan = Math.max(0, Number(opts.applianceMan) || 0);

    var isBuy = dealType !== 'jeonse';
    var acq = isBuy
      ? calcAcquisitionTax(priceMan, isOver85, dealType === 'buy_first')
      : { baseRatePct: 0, totalRatePct: 0, baseTaxMan: 0, eduTaxMan: 0, ruralTaxMan: 0, reliefMan: 0, totalTaxMan: 0, cliffTip: null };

    var broker = calcBrokerageFee(priceMan, isBuy ? 'buy' : 'jeonse', includeVat, brokerDiscountPct);
    var reg = isBuy
      ? calcRegistrationCost(priceMan, isSelfReg)
      : { stampMan: 0, bondDiscountMan: 0, lawyerFeeMan: 0, savedSelfMan: 0, totalRegMan: 0 };

    // 인테리어 비용
    var tier = INTERIOR_TIERS[0];
    for (var i = 0; i < INTERIOR_TIERS.length; i++) {
      if (INTERIOR_TIERS[i].id === interiorId) {
        tier = INTERIOR_TIERS[i];
        break;
      }
    }
    var interiorBaseMan = Math.round(pyeong * tier.perPyeongMan);
    var interiorBufferMan = Math.round(interiorBaseMan * (tier.extraPct / 100));
    var interiorTotalMan = interiorBaseMan + interiorBufferMan;

    // 포장이사 + 사다리차 (평수 비례 + 손없는날/주말 25% 할증)
    var moveBase = Math.round(70 + pyeong * 3.5);
    var moveTotalMan = Math.round(moveBase * (isPeakMoveDay ? 1.25 : 1.0));

    // 입주청소 (평당 1.5만 + 줄눈/기본관리)
    var cleanMan = includeCleaning ? Math.round(pyeong * 1.5) : 0;

    var taxAndRegMan = acq.totalTaxMan + reg.totalRegMan;
    var moveAndLivingMan = moveTotalMan + cleanMan + applianceMan;
    var grandTotalMan = taxAndRegMan + broker.totalFeeMan + interiorTotalMan + moveAndLivingMan;
    var pctOfPrice = priceMan > 0 ? Number(((grandTotalMan / priceMan) * 100).toFixed(1)) : 0;

    return {
      dealType: dealType,
      priceMan: priceMan,
      pyeong: pyeong,
      acq: acq,
      broker: broker,
      reg: reg,
      interiorTier: tier,
      interiorBaseMan: interiorBaseMan,
      interiorBufferMan: interiorBufferMan,
      interiorTotalMan: interiorTotalMan,
      moveTotalMan: moveTotalMan,
      cleanMan: cleanMan,
      applianceMan: applianceMan,
      taxAndRegMan: taxAndRegMan,
      moveAndLivingMan: moveAndLivingMan,
      grandTotalMan: grandTotalMan,
      totalCashWithPriceMan: priceMan + grandTotalMan,
      pctOfPrice: pctOfPrice
    };
  }

  /**
   * 2) 구축 올수리 vs 신축(준신축) 실질 총비용 비교
   */
  function calcOldVsNewCompare(opts) {
    var oldPriceMan = Math.max(10000, Number(opts.oldPriceMan) || 85000);
    var newPriceMan = Math.max(10000, Number(opts.newPriceMan) || 98000);
    var pyeong = Math.max(15, Math.min(60, Number(opts.pyeong) || 33));
    var isOver85 = Boolean(opts.isOver85);
    var tempStayMan = Math.max(0, Number(opts.tempStayMan) || 250); // 공사 4~6주 임시거주+보관이사

    var oldRes = calcTotalMovingCosts({
      dealType: 'buy',
      priceMan: oldPriceMan,
      pyeong: pyeong,
      isOver85: isOver85,
      interiorId: 'full',
      includeVat: true,
      includeCleaning: true,
      applianceMan: 0
    });
    var oldEffectiveTotal = oldPriceMan + oldRes.grandTotalMan + tempStayMan;

    var newRes = calcTotalMovingCosts({
      dealType: 'buy',
      priceMan: newPriceMan,
      pyeong: pyeong,
      isOver85: isOver85,
      interiorId: 'none',
      includeVat: true,
      includeCleaning: true,
      applianceMan: 0
    });
    var newEffectiveTotal = newPriceMan + newRes.grandTotalMan;

    var diffMan = newEffectiveTotal - oldEffectiveTotal; // 양수면 구축이 실질적으로 저렴, 음수면 신축이 실질적으로 저렴
    var priceGapMan = newPriceMan - oldPriceMan;
    var oldExtraCostMan = oldRes.grandTotalMan + tempStayMan;

    return {
      oldPriceMan: oldPriceMan,
      newPriceMan: newPriceMan,
      priceGapMan: priceGapMan,
      oldExtraCostMan: oldExtraCostMan,
      oldInteriorMan: oldRes.interiorTotalMan,
      oldTaxBrokerMan: oldRes.taxAndRegMan + oldRes.broker.totalFeeMan,
      tempStayMan: tempStayMan,
      newExtraCostMan: newRes.grandTotalMan,
      oldEffectiveTotal: oldEffectiveTotal,
      newEffectiveTotal: newEffectiveTotal,
      diffMan: diffMan,
      verdict: diffMan <= 0
        ? '신축(준신축) 직행 유리'
        : (diffMan <= 3000 ? '실질 격차 3천만 이내 · 신축 검토 유리' : '구축 올수리 가성비 우위')
    };
  }

  /** search_index.json 6-튜플 정규화 ([apt, dong, lawd_cd, sigungu_name, last_price_man, type]) */
  function normalizeSearchItems(raw) {
    var list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.items) ? raw.items : []);
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (Array.isArray(it) && it.length >= 5) {
        out.push({
          apt: String(it[0] || ''),
          dong: String(it[1] || ''),
          sigungu: String(it[3] || ''),
          priceMan: Number(it[4]) || 0
        });
      } else if (it && typeof it === 'object' && it.apt) {
        out.push({
          apt: String(it.apt),
          dong: String(it.dong || ''),
          sigungu: String(it.sigungu || it.sigungu_name || ''),
          priceMan: Number(it.priceMan || it.last_price_man) || 0
        });
      }
    }
    return out;
  }

  var engine = {
    INTERIOR_TIERS: INTERIOR_TIERS,
    CHECKLIST_ITEMS: CHECKLIST_ITEMS,
    fmtMan: fmtMan,
    calcAcquisitionTax: calcAcquisitionTax,
    calcBrokerageFee: calcBrokerageFee,
    calcRegistrationCost: calcRegistrationCost,
    calcTotalMovingCosts: calcTotalMovingCosts,
    calcOldVsNewCompare: calcOldVsNewCompare,
    normalizeSearchItems: normalizeSearchItems
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engine;
  }
  if (root) {
    root.ValusMovingCostEngine = engine;
  }

  if (typeof document === 'undefined') return;

  function loadState() {
    var defaults = {
      activeTab: 'calc',
      selectedAptLabel: '',
      dealType: 'buy',
      priceMan: 90000,
      pyeong: 33,
      isOver85: false,
      includeVat: true,
      brokerDiscountPct: 0,
      isSelfReg: false,
      interiorId: 'half',
      isPeakMoveDay: false,
      includeCleaning: true,
      applianceMan: 800,
      oldPriceMan: 85000,
      newPriceMan: 98000,
      tempStayMan: 250,
      checkedIds: {}
    };
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        for (var k in parsed) {
          if (Object.prototype.hasOwnProperty.call(defaults, k)) {
            defaults[k] = parsed[k];
          }
        }
      }
    } catch (e) { /* ignore */ }
    return defaults;
  }

  function saveState(st) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
    } catch (e) { /* ignore */ }
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function mountApp() {
    var container = document.getElementById('valusMovingCostApp');
    if (!container) return;

    var state = loadState();
    var searchIndex = null;
    var searchLoading = false;
    var searchQuery = '';
    var toastMsg = '';

    function setToast(msg) {
      toastMsg = msg;
      render();
      window.setTimeout(function () {
        if (toastMsg === msg) {
          toastMsg = '';
          render();
        }
      }, 2600);
    }

    function ensureSearchIndex() {
      if (searchIndex !== null || searchLoading) return;
      searchLoading = true;
      if (typeof window.fetch !== 'function') return;
      window.fetch('./real_trades_kr/search_index.json')
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (json) {
          searchIndex = normalizeSearchItems(json);
          searchLoading = false;
          if (searchQuery.trim().length >= 2) render();
        })
        .catch(function () {
          searchIndex = [];
          searchLoading = false;
        });
    }

    function createRangeField(label, valueText, min, max, step, val, minHint, maxHint, onChange) {
      var wrap = el('div', 'vmcc-field');
      var row = el('div', 'vmcc-label-row');
      row.appendChild(el('label', 'vmcc-label', label));
      row.appendChild(el('span', 'vmcc-val-strong', valueText));
      wrap.appendChild(row);

      var input = document.createElement('input');
      input.type = 'range';
      input.className = 'vmcc-range';
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.value = String(val);
      input.addEventListener('input', function (e) {
        onChange(Number(e.target.value));
      });
      wrap.appendChild(input);

      var hints = el('div', 'vmcc-range-hints');
      hints.appendChild(el('span', '', minHint));
      hints.appendChild(el('span', '', maxHint));
      wrap.appendChild(hints);
      return wrap;
    }

    function render() {
      saveState(state);
      container.textContent = '';

      var shell = el('div', 'vmcc-shell');

      // 히어로
      var hero = el('section', 'vmcc-hero');
      hero.appendChild(el('span', 'vmcc-badge', '2026 매매·전세 숨은 부대비용 총정리 · 43,973개 단지 연동'));
      hero.appendChild(el('h1', 'vmcc-hero-title', '집 살 때·이사할 때 숨은 부대비용 1초 총계산기'));
      hero.appendChild(el('p', 'vmcc-hero-desc', '집값만 보고 계약했다가 잔금일에 당황하지 않도록 취득세·중개복비·등기비용·구축 올수리·포장이사·입주청소까지 집값 외 진짜 필요한 현금을 한 번에 합산합니다.'));
      shell.appendChild(hero);

      // 탭 바
      var tabs = el('div', 'vmcc-tabs');
      tabs.setAttribute('role', 'tablist');
      [
        { id: 'calc', label: '1. 숨은 부대비용 계산' },
        { id: 'compare', label: '2. 구축 올수리 vs 신축' },
        { id: 'checklist', label: '3. D-60~잔금 체크표' }
      ].forEach(function (t) {
        var btn = el('button', 'vmcc-tab-btn' + (state.activeTab === t.id ? ' is-active' : ''), t.label);
        btn.type = 'button';
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', state.activeTab === t.id ? 'true' : 'false');
        btn.addEventListener('click', function () {
          state.activeTab = t.id;
          render();
        });
        tabs.appendChild(btn);
      });
      shell.appendChild(tabs);

      if (state.activeTab === 'calc') {
        shell.appendChild(renderCalcTab());
      } else if (state.activeTab === 'compare') {
        shell.appendChild(renderCompareTab());
      } else {
        shell.appendChild(renderChecklistTab());
      }

      shell.appendChild(el('footer', 'vmcc-disclaimer',
        '안내: 본 계산기는 2026년 지방세법 취득세(1주택·생애최초), 공인중개사법 상한요율, 일반 인테리어·이사 평균 단가 기준의 참고용 시뮬레이터입니다. 모든 입력과 체크리스트는 브라우저 내부에만 저장되며 서버로 전송되지 않습니다. 실제 등기·세액은 지자체·채권 할인율·계약 조건에 따라 달라질 수 있습니다.'));

      container.appendChild(shell);
    }

    function renderCalcTab() {
      var res = calcTotalMovingCosts(state);
      var grid = el('div', 'vmcc-grid');

      // 좌측 입력 카드
      var left = el('section', 'vmcc-card');
      left.appendChild(el('h2', 'vmcc-card-title', '계약 금액 · 수리 · 이사 조건'));

      // 전국 아파트 실거래 자동완성 검색
      var sWrap = el('div', 'vmcc-search-wrap');
      sWrap.style.marginTop = '10px';
      var sInput = document.createElement('input');
      sInput.type = 'search';
      sInput.className = 'vmcc-search-input';
      sInput.placeholder = '전국 아파트명 검색 (예: 래미안, 헬리오, 마포, 잠실) → 실거래가 자동 반영';
      sInput.value = searchQuery;
      sInput.addEventListener('focus', ensureSearchIndex);
      sInput.addEventListener('input', function (e) {
        searchQuery = e.target.value;
        ensureSearchIndex();
        render();
        var refocused = container.querySelector('.vmcc-search-input');
        if (refocused) {
          refocused.focus();
          refocused.setSelectionRange(searchQuery.length, searchQuery.length);
        }
      });
      sWrap.appendChild(sInput);

      if (searchQuery.trim().length >= 2 && Array.isArray(searchIndex)) {
        var q = searchQuery.trim().toLowerCase();
        var matches = [];
        for (var i = 0; i < searchIndex.length && matches.length < 7; i++) {
          var item = searchIndex[i];
          if (item.apt.toLowerCase().indexOf(q) !== -1 || item.dong.toLowerCase().indexOf(q) !== -1) {
            matches.push(item);
          }
        }
        if (matches.length > 0) {
          var listEl = el('div', 'vmcc-search-list');
          matches.forEach(function (m) {
            var rowBtn = el('button', 'vmcc-search-item');
            rowBtn.type = 'button';
            var lDiv = el('div', '');
            lDiv.appendChild(el('div', 'vmcc-search-apt', m.apt));
            lDiv.appendChild(el('div', 'vmcc-search-sub', m.sigungu + ' ' + m.dong));
            rowBtn.appendChild(lDiv);
            rowBtn.appendChild(el('span', 'vmcc-search-price', fmtMan(m.priceMan)));
            rowBtn.addEventListener('click', function () {
              if (m.priceMan > 0) state.priceMan = m.priceMan;
              state.selectedAptLabel = m.apt + ' (' + m.dong + ')';
              searchQuery = '';
              render();
            });
            listEl.appendChild(rowBtn);
          });
          sWrap.appendChild(listEl);
        }
      }
      left.appendChild(sWrap);

      // 거래 유형 칩
      var dealChips = el('div', 'vmcc-chip-row');
      [
        { id: 'buy', label: '매매 (일반 1주택)' },
        { id: 'buy_first', label: '매매 (생애최초 -200만)' },
        { id: 'jeonse', label: '전세 이사 (취득세 0)' }
      ].forEach(function (d) {
        var b = el('button', 'vmcc-chip' + (state.dealType === d.id ? ' is-active' : ''), d.label);
        b.type = 'button';
        b.addEventListener('click', function () {
          state.dealType = d.id;
          render();
        });
        dealChips.appendChild(b);
      });
      left.appendChild(dealChips);

      // 가격 퀵 칩
      var pChips = el('div', 'vmcc-chip-row');
      [50000, 60000, 90000, 120000, 150000].forEach(function (pm) {
        var b = el('button', 'vmcc-chip' + (state.priceMan === pm ? ' is-active' : ''), (pm / 10000) + '억');
        b.type = 'button';
        b.addEventListener('click', function () {
          state.priceMan = pm;
          state.selectedAptLabel = '';
          render();
        });
        pChips.appendChild(b);
      });
      left.appendChild(pChips);

      left.appendChild(createRangeField(
        (state.dealType === 'jeonse' ? '전세 보증금' : '주택 매매가') + (state.selectedAptLabel ? ' · ' + state.selectedAptLabel : ''),
        fmtMan(state.priceMan),
        10000, 250000, 1000, state.priceMan, '1억 원', '25억 원',
        function (v) { state.priceMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '공급 평수 (인테리어·이사·청소 연동)',
        state.pyeong + '평형',
        14, 55, 1, state.pyeong, '14평', '55평',
        function (v) { state.pyeong = v; render(); }
      ));

      // 인테리어 단계 선택
      var intLbl = el('div', 'vmcc-label', '인테리어 · 수리 범위');
      intLbl.style.marginBottom = '6px';
      left.appendChild(intLbl);
      var intChips = el('div', 'vmcc-chip-row');
      INTERIOR_TIERS.forEach(function (t) {
        var b = el('button', 'vmcc-chip' + (state.interiorId === t.id ? ' is-active' : ''), t.label);
        b.type = 'button';
        b.addEventListener('click', function () {
          state.interiorId = t.id;
          render();
        });
        intChips.appendChild(b);
      });
      left.appendChild(intChips);

      left.appendChild(createRangeField(
        '가전 · 가구 신규 구매 예산',
        fmtMan(state.applianceMan),
        0, 3000, 100, state.applianceMan, '0원', '3,000만 원',
        function (v) { state.applianceMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '중개복비 협의 할인율 (법정 상한 대비)',
        state.brokerDiscountPct === 0 ? '법정 상한 100%' : (state.brokerDiscountPct + '% 할인 협의'),
        0, 30, 5, state.brokerDiscountPct, '상한 100%', '30% 할인',
        function (v) { state.brokerDiscountPct = v; render(); }
      ));

      // 체크 옵션 4종
      var toggles = el('div', 'vmcc-toggle-grid');
      [
        { key: 'isOver85', label: '전용 85㎡ 초과 (+농특세 0.2%)' },
        { key: 'includeVat', label: '중개복비 부가세 10% 포함' },
        { key: 'isSelfReg', label: '셀프등기 (법무사 수수료 절약)' },
        { key: 'isPeakMoveDay', label: '주말·손없는 날 이사 (+25%)' }
      ].forEach(function (tg) {
        var lbl = el('label', 'vmcc-toggle-box');
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = Boolean(state[tg.key]);
        cb.addEventListener('change', function (e) {
          state[tg.key] = e.target.checked;
          render();
        });
        lbl.appendChild(cb);
        lbl.appendChild(el('span', '', tg.label));
        toggles.appendChild(lbl);
      });
      left.appendChild(toggles);

      grid.appendChild(left);

      // 우측 결과 카드
      var right = el('section', 'vmcc-card');

      var conc = el('div', 'vmcc-conclusion');
      conc.appendChild(el('div', 'vmcc-conclusion-eyebrow', '잔금일 펑크 방지 1초 결론'));
      var cp = el('p', 'vmcc-conclusion-text');
      cp.appendChild(document.createTextNode(fmtMan(res.priceMan) + ' (' + res.pyeong + '평) 거래 시 집값 외 숨은 부대비용은 총 '));
      cp.appendChild(el('strong', '', fmtMan(res.grandTotalMan) + ' (거래가의 ' + res.pctOfPrice + '%)'));
      cp.appendChild(document.createTextNode('입니다. 대출과 별개로 이 현금을 미리 확보해야 잔금일에 막히지 않습니다.'));
      conc.appendChild(cp);
      right.appendChild(conc);

      var kpis = el('div', 'vmcc-kpi-grid');
      var k1 = el('div', 'vmcc-kpi is-accent');
      k1.appendChild(el('div', 'vmcc-kpi-label', '집값 외 숨은 부대비용 총액'));
      k1.appendChild(el('div', 'vmcc-kpi-num', fmtMan(res.grandTotalMan)));
      k1.appendChild(el('div', 'vmcc-kpi-sub', '거래가 대비 ' + res.pctOfPrice + '% 추가'));
      kpis.appendChild(k1);

      var k2 = el('div', 'vmcc-kpi');
      k2.appendChild(el('div', 'vmcc-kpi-label', '세금·등기·복비 (매몰비용)'));
      k2.appendChild(el('div', 'vmcc-kpi-num', fmtMan(res.taxAndRegMan + res.broker.totalFeeMan)));
      k2.appendChild(el('div', 'vmcc-kpi-sub', '취득세 ' + fmtMan(res.acq.totalTaxMan) + ' · 복비 ' + fmtMan(res.broker.totalFeeMan)));
      kpis.appendChild(k2);

      var k3 = el('div', 'vmcc-kpi is-warn');
      k3.appendChild(el('div', 'vmcc-kpi-label', '수리·이사·청소·가전'));
      k3.appendChild(el('div', 'vmcc-kpi-num', fmtMan(res.interiorTotalMan + res.moveAndLivingMan)));
      k3.appendChild(el('div', 'vmcc-kpi-sub', '수리 ' + fmtMan(res.interiorTotalMan) + ' · 이사 ' + fmtMan(res.moveTotalMan)));
      kpis.appendChild(k3);
      right.appendChild(kpis);

      if (res.acq.cliffTip) {
        var cliff = el('div', 'vmcc-alert is-warn');
        cliff.appendChild(el('div', 'vmcc-alert-title', '취득세 절벽 구간 감지'));
        cliff.appendChild(el('div', '', res.acq.cliffTip));
        right.appendChild(cliff);
      }

      if (res.reg.savedSelfMan > 0) {
        var selfTip = el('div', 'vmcc-alert is-safe');
        selfTip.textContent = '셀프등기 선택으로 법무사 수수료 약 ' + fmtMan(res.reg.savedSelfMan) + '을 절감했습니다. (단, 주담대 실행 시 은행 지정 법무사 의무 여부를 미리 확인하세요)';
        right.appendChild(selfTip);
      }

      // 구성비 스택 바
      var barBox = el('div', 'vmcc-bar-box');
      barBox.appendChild(el('div', 'vmcc-bar-title', '부대비용 항목별 비중'));
      var track = el('div', 'vmcc-stack-track');
      var parts = [
        { label: '취득세·등기', val: res.taxAndRegMan, color: '#1b64da' },
        { label: '중개복비', val: res.broker.totalFeeMan, color: '#f59e0b' },
        { label: '인테리어(예비비포함)', val: res.interiorTotalMan, color: '#ef4444' },
        { label: '이사·청소·가전', val: res.moveAndLivingMan, color: '#10b981' }
      ];
      var denom = Math.max(1, res.grandTotalMan);
      parts.forEach(function (pt) {
        if (pt.val <= 0) return;
        var seg = el('div', 'vmcc-stack-seg');
        seg.style.width = ((pt.val / denom) * 100).toFixed(1) + '%';
        seg.style.background = pt.color;
        track.appendChild(seg);
      });
      barBox.appendChild(track);

      var leg = el('div', 'vmcc-legend');
      parts.forEach(function (pt) {
        var item = el('span', '');
        var dot = el('span', 'vmcc-dot');
        dot.style.background = pt.color;
        item.appendChild(dot);
        item.appendChild(document.createTextNode(pt.label + ' ' + Math.round((pt.val / denom) * 100) + '%'));
        leg.appendChild(item);
      });
      barBox.appendChild(leg);
      right.appendChild(barBox);

      // 7대 상세 내역표
      var tWrap = el('div', 'vmcc-table-wrap');
      var tbl = el('table', 'vmcc-table');
      var thead = el('thead');
      var hr = el('tr');
      ['부대비용 항목', '산출 기준', '예상 금액'].forEach(function (h) { hr.appendChild(el('th', '', h)); });
      thead.appendChild(hr);
      tbl.appendChild(thead);

      var tbody = el('tbody');
      var rows = [
        ['1. 취득세 (교육·농특세)', res.dealType === 'jeonse' ? '전세 비과세' : ('실효 ' + res.acq.totalRatePct + '%' + (res.acq.reliefMan > 0 ? ' (감면 -' + res.acq.reliefMan + '만)' : '')), fmtMan(res.acq.totalTaxMan)],
        ['2. 중개수수료 (복비)', '상한 ' + res.broker.maxRatePct + '%' + (state.includeVat ? ' + VAT 10%' : ''), fmtMan(res.broker.totalFeeMan)],
        ['3. 등기·채권·법무사', res.dealType === 'jeonse' ? '전세 해당 없음' : ('인지 ' + res.reg.stampMan + '만 + 채권할인 ' + res.reg.bondDiscountMan + '만 + 수수료 ' + res.reg.lawyerFeeMan + '만'), fmtMan(res.reg.totalRegMan)],
        ['4. 인테리어 (예비비 포함)', res.interiorTier.label + (res.interiorBufferMan > 0 ? (' + 예비 ' + res.interiorBufferMan + '만') : ''), fmtMan(res.interiorTotalMan)],
        ['5. 포장이사 · 사다리차', state.pyeong + '평 기준' + (state.isPeakMoveDay ? ' (주말/성수기 +25%)' : ' (평일)'), fmtMan(res.moveTotalMan)],
        ['6. 입주청소 · 기본관리', state.includeCleaning ? (state.pyeong + '평 × 1.5만 원') : '직접 청소', fmtMan(res.cleanMan)],
        ['7. 가전 · 가구 예산', '사용자 설정 예산', fmtMan(res.applianceMan)],
        ['숨은 부대비용 총합계', '거래가 대비 ' + res.pctOfPrice + '%', fmtMan(res.grandTotalMan), true]
      ];
      rows.forEach(function (r) {
        var tr = el('tr', r[3] ? 'is-total' : '');
        tr.appendChild(el('td', '', r[0]));
        tr.appendChild(el('td', '', r[1]));
        tr.appendChild(el('td', '', r[2]));
        tbody.appendChild(tr);
      });
      tbl.appendChild(tbody);
      tWrap.appendChild(tbl);
      right.appendChild(tWrap);

      // 액션
      var acts = el('div', 'vmcc-actions');
      var copyBtn = el('button', 'vmcc-btn-primary', '부대비용 요약 복사');
      copyBtn.type = 'button';
      copyBtn.addEventListener('click', function () {
        var txt = '[VALUS LAB 집 살 때·이사 숨은 부대비용 계산]\n'
          + '- 거래가: ' + fmtMan(res.priceMan) + ' (' + res.pyeong + '평)\n'
          + '- 취득세: ' + fmtMan(res.acq.totalTaxMan) + ' / 중개복비: ' + fmtMan(res.broker.totalFeeMan) + ' / 등기: ' + fmtMan(res.reg.totalRegMan) + '\n'
          + '- 인테리어: ' + fmtMan(res.interiorTotalMan) + ' / 이사·청소·가전: ' + fmtMan(res.moveAndLivingMan) + '\n'
          + '- 총 숨은 부대비용: ' + fmtMan(res.grandTotalMan) + ' (거래가의 ' + res.pctOfPrice + '%)';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            setToast('부대비용 요약이 복사되었습니다.');
          }).catch(function () {
            setToast('복사 권한이 없어 수동 복사가 필요합니다.');
          });
        } else {
          setToast('이 브라우저는 자동 복사를 지원하지 않습니다.');
        }
      });
      acts.appendChild(copyBtn);

      var linkTrade = el('a', 'vmcc-btn-ghost', '매수 vs 전세 5년 승부 →');
      linkTrade.href = './tradeup-vs-rent.html';
      acts.appendChild(linkTrade);

      var linkTax = el('a', 'vmcc-btn-ghost', '보유세·증여세 계산 →');
      linkTax.href = './property-gift-tax.html';
      acts.appendChild(linkTax);

      if (toastMsg) acts.appendChild(el('span', 'vmcc-toast', toastMsg));
      right.appendChild(acts);

      grid.appendChild(right);
      return grid;
    }

    function renderCompareTab() {
      var cmp = calcOldVsNewCompare(state);
      var grid = el('div', 'vmcc-grid');

      var left = el('section', 'vmcc-card');
      left.appendChild(el('h2', 'vmcc-card-title', '구축 올수리 vs 신축(준신축) 조건'));

      left.appendChild(createRangeField(
        '구축 아파트 매매가',
        fmtMan(state.oldPriceMan),
        30000, 200000, 1000, state.oldPriceMan, '3억 원', '20억 원',
        function (v) { state.oldPriceMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '비교 신축·준신축 매매가',
        fmtMan(state.newPriceMan),
        30000, 220000, 1000, state.newPriceMan, '3억 원', '22억 원',
        function (v) { state.newPriceMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '비교 평형 (구축 올수리 평당 210만 + 예비 10%)',
        state.pyeong + '평형',
        18, 50, 1, state.pyeong, '18평', '50평',
        function (v) { state.pyeong = v; render(); }
      ));

      left.appendChild(createRangeField(
        '공사기간(4~6주) 임시거주·보관이사비',
        fmtMan(state.tempStayMan),
        0, 800, 50, state.tempStayMan, '0원', '800만 원',
        function (v) { state.tempStayMan = v; render(); }
      ));

      grid.appendChild(left);

      var right = el('section', 'vmcc-card');

      var conc = el('div', 'vmcc-conclusion');
      conc.appendChild(el('div', 'vmcc-conclusion-eyebrow', '실질 투입 현금 판정: ' + cmp.verdict));
      var cp = el('p', 'vmcc-conclusion-text');
      cp.appendChild(document.createTextNode('매매가 표기 차이는 ' + fmtMan(cmp.priceGapMan) + '이지만, 구축 올수리(' + fmtMan(cmp.oldInteriorMan) + ')와 임시거주비를 합치면 실질 총비용 차이는 '));
      cp.appendChild(el('strong', '', cmp.diffMan <= 0 ? ('오히려 신축이 ' + fmtMan(Math.abs(cmp.diffMan)) + ' 더 저렴') : (fmtMan(cmp.diffMan) + '까지 좁혀집니다')));
      cp.appendChild(document.createTextNode('.'));
      conc.appendChild(cp);
      right.appendChild(conc);

      var kpis = el('div', 'vmcc-kpi-grid');
      var k1 = el('div', 'vmcc-kpi is-warn');
      k1.appendChild(el('div', 'vmcc-kpi-label', '구축 올수리 실질 총비용'));
      k1.appendChild(el('div', 'vmcc-kpi-num', fmtMan(cmp.oldEffectiveTotal)));
      k1.appendChild(el('div', 'vmcc-kpi-sub', '부대+올수리 ' + fmtMan(cmp.oldExtraCostMan)));
      kpis.appendChild(k1);

      var k2 = el('div', 'vmcc-kpi is-accent');
      k2.appendChild(el('div', 'vmcc-kpi-label', '신축·준신축 실질 총비용'));
      k2.appendChild(el('div', 'vmcc-kpi-num', fmtMan(cmp.newEffectiveTotal)));
      k2.appendChild(el('div', 'vmcc-kpi-sub', '부대비용 ' + fmtMan(cmp.newExtraCostMan)));
      kpis.appendChild(k2);

      var k3 = el('div', 'vmcc-kpi is-safe');
      k3.appendChild(el('div', 'vmcc-kpi-label', '실질 총투입 격차'));
      k3.appendChild(el('div', 'vmcc-kpi-num', (cmp.diffMan >= 0 ? '+' : '-') + fmtMan(Math.abs(cmp.diffMan))));
      k3.appendChild(el('div', 'vmcc-kpi-sub', cmp.verdict));
      kpis.appendChild(k3);
      right.appendChild(kpis);

      var tWrap = el('div', 'vmcc-table-wrap');
      var tbl = el('table', 'vmcc-table');
      var thead = el('thead');
      var hr = el('tr');
      ['비용 구분', '구축 올수리', '신축·준신축'].forEach(function (h) { hr.appendChild(el('th', '', h)); });
      thead.appendChild(hr);
      tbl.appendChild(thead);

      var tbody = el('tbody');
      [
        ['아파트 매매가', fmtMan(cmp.oldPriceMan), fmtMan(cmp.newPriceMan)],
        ['취득세·등기·중개복비', fmtMan(cmp.oldTaxBrokerMan), fmtMan(cmp.newExtraCostMan - Math.round(state.pyeong * 1.5) - Math.round(70 + state.pyeong * 3.5))],
        ['올수리 인테리어(+10% 예비)', fmtMan(cmp.oldInteriorMan), '0원'],
        ['임시거주·보관이사 (4~6주)', fmtMan(cmp.tempStayMan), '0원'],
        ['실질 총투입 비용', fmtMan(cmp.oldEffectiveTotal), fmtMan(cmp.newEffectiveTotal), true]
      ].forEach(function (r) {
        var tr = el('tr', r[3] ? 'is-total' : '');
        tr.appendChild(el('td', '', r[0]));
        tr.appendChild(el('td', '', r[1]));
        tr.appendChild(el('td', '', r[2]));
        tbody.appendChild(tr);
      });
      tbl.appendChild(tbody);
      tWrap.appendChild(tbl);
      right.appendChild(tWrap);

      var tip = el('div', 'vmcc-alert is-warn');
      tip.textContent = '실전 포인트: 구축 올수리 비용(6,000만~8,000만 원)은 주담대 대출이 안 나와 100% 현금으로 치러야 합니다. 반면 매매가 차이는 대출(LTV) 활용이 가능하므로 내 가용 현금 여력까지 함께 비교하세요.';
      right.appendChild(tip);

      grid.appendChild(right);
      return grid;
    }

    function renderChecklistTab() {
      var card = el('section', 'vmcc-card');
      var total = CHECKLIST_ITEMS.length;
      var doneCount = 0;
      CHECKLIST_ITEMS.forEach(function (it) {
        if (state.checkedIds[it.id]) doneCount += 1;
      });
      var pct = Math.round((doneCount / total) * 100);

      var head = el('div', 'vmcc-card-head');
      head.appendChild(el('h2', 'vmcc-card-title', 'D-60 ~ 잔금·전입신고 16단계 체크리스트 (' + doneCount + '/' + total + ' · ' + pct + '%)'));
      var resetBtn = el('button', 'vmcc-btn-ghost', '체크 초기화');
      resetBtn.type = 'button';
      resetBtn.addEventListener('click', function () {
        state.checkedIds = {};
        setToast('체크리스트를 초기화했습니다.');
      });
      head.appendChild(resetBtn);
      card.appendChild(head);

      var pBar = el('div', 'vmcc-progress-bar');
      var pFill = el('div', 'vmcc-progress-fill');
      pFill.style.width = pct + '%';
      pBar.appendChild(pFill);
      card.appendChild(pBar);

      var stages = [];
      CHECKLIST_ITEMS.forEach(function (it) {
        if (stages.indexOf(it.stage) === -1) stages.push(it.stage);
      });

      stages.forEach(function (stName) {
        var grp = el('div', 'vmcc-check-group');
        grp.appendChild(el('h3', 'vmcc-check-stage', stName));
        CHECKLIST_ITEMS.forEach(function (it) {
          if (it.stage !== stName) return;
          var isDone = Boolean(state.checkedIds[it.id]);
          var row = el('label', 'vmcc-check-item' + (isDone ? ' is-done' : ''));
          var cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.checked = isDone;
          cb.addEventListener('change', function (e) {
            state.checkedIds[it.id] = e.target.checked;
            render();
          });
          row.appendChild(cb);
          var txt = el('div', '');
          txt.appendChild(el('div', 'vmcc-check-title', it.title));
          txt.appendChild(el('div', 'vmcc-check-tip', it.tip));
          row.appendChild(txt);
          grp.appendChild(row);
        });
        card.appendChild(grp);
      });

      if (toastMsg) card.appendChild(el('div', 'vmcc-toast', toastMsg));
      return card;
    }

    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountApp);
  } else {
    mountApp();
  }
})(typeof window !== 'undefined' ? window : globalThis);

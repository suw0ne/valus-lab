/**
 * VALUS LAB v38.0 — 차세대 3자 부동산 플랫폼 허브 (매수자 · 매도자 · 공인중개사)
 * - 100% 브라우저 로컬 저장(localStorage) · 추가 비용 0원 · 서버 PII 전송 0%
 * - 매수자: 허위매물 0% DSR 검증 실매물 보드 + 역제안 매수 의뢰서
 * - 매도자: 30초 실수령 현금(양도세·법정 중개비·대출 상환 차감) 계산 + 표준 공동 의뢰서 발행
 * - 공인중개사: 광고비 0원 검증 매물 카드 + 고객용 A4 1장 브리핑 시트(인쇄/PDF · 카톡 복사)
 * - 법무 가드레일: 소프트웨어 도구 명시 · 중개행위 미수행 · 표시광고법 기재 안내
 */
(function () {
  'use strict';

  if (window.ValusPlatformHub) return;

  var LISTINGS_KEY = 'valus_platform_listings_v1';
  var REQUESTS_KEY = 'valus_platform_requests_v1';

  var DEMO_LISTINGS = [
    {
      id: 'demo_agent_1',
      isDemo: true,
      role: 'agent',
      dealType: '매매',
      complex: '마포래미안푸르지오 3단지',
      region: '서울 마포구 아현동',
      areaSqm: 84,
      floor: '17층 / 남동향',
      priceUk: 20.2,
      jeonseUk: 10.8,
      officeName: '[플랫폼 데모 예시] 아현역밸루스공인중개사',
      regNo: '11440-2026-00000 (예시)',
      note: '5호선 애오개역·2호선 아현역 더블역세권, 올수리 확장형, 입주 협의 가능',
      createdAt: '2026-12-07'
    },
    {
      id: 'demo_seller_1',
      isDemo: true,
      role: 'seller',
      dealType: '매매',
      complex: '잠실 엘스 120동대',
      region: '서울 송파구 잠실동',
      areaSqm: 84,
      floor: '중층 / 남향',
      priceUk: 26.8,
      jeonseUk: 13.5,
      officeName: '[플랫폼 데모 예시] 매도자 공동 의뢰',
      regNo: '집주인 직접 조건 정리',
      note: '1세대 1주택 갈아타기 목적 · 잔금 3개월 협의 · 단지 내 초품아 동',
      createdAt: '2026-12-07'
    },
    {
      id: 'demo_agent_2',
      isDemo: true,
      role: 'agent',
      dealType: '전세',
      complex: '분당 시범우성',
      region: '경기 성남시 분당구 서현동',
      areaSqm: 84,
      floor: '11층 / 남향',
      priceUk: 8.6,
      jeonseUk: 8.6,
      officeName: '[플랫폼 데모 예시] 서현중앙공인중개사',
      regNo: '41135-2026-00000 (예시)',
      note: '수인분당선 서현역 도보권 · 전세자금대출 가능 · 융자 없음 확인',
      createdAt: '2026-12-07'
    }
  ];

  var DEMO_REQUESTS = [
    {
      id: 'demo_req_1',
      isDemo: true,
      region: '서울 마포·성동 또는 분당',
      dealType: '매매',
      maxBudgetUk: 18.5,
      cashUk: 6.0,
      incomeUk: 1.4,
      tags: '84㎡ · 역세권 도보 10분 · 1,000세대+ 대단지',
      note: 'DSR 3단계 기준 자금 확인 완료 · 2027년 상반기 입주 희망',
      createdAt: '2026-12-07'
    }
  ];

  var state = {
    role: 'buyer', // 'buyer' | 'seller' | 'agent'
    filter: 'all', // 'all' | '매매' | '전세' | 'agent' | 'seller' | 'budget'
    listings: [],
    requests: [],
    sheetItem: null,
    sellerDraft: {
      complex: '잠실 엘스',
      region: '서울 송파구',
      areaSqm: 84,
      askUk: 26.5,
      buyUk: 16.0,
      holdYears: 6,
      oneHome: '1',
      loanUk: 5.0,
      floor: '중층 · 남향',
      note: '잔금 일정 3개월 협의 가능, 복수 개업공인중개사 공동 의뢰 희망'
    },
    agentDraft: {
      officeName: '',
      regNo: '',
      dealType: '매매',
      complex: '래미안 원베일리',
      region: '서울 서초구 반포동',
      areaSqm: 84,
      floor: '15층 / 한강조망',
      priceUk: 58.0,
      jeonseUk: 25.5,
      note: '9호선 신반포역 초역세권 · 커뮤니티 최상 · 실거주/전세안고 모두 협의'
    },
    buyerDraft: {
      region: '서울 성동구 · 마포구',
      dealType: '매매',
      maxBudgetUk: 19.0,
      cashUk: 6.5,
      incomeUk: 1.4,
      tags: '전용 84㎡ · 역세권 · 초품아',
      note: '허위매물 없이 실거래 근거 있는 매물만 제안 희망'
    }
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function loadStored(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) return fallback.slice();
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length ? parsed : fallback.slice();
    } catch (e) {
      return fallback.slice();
    }
  }

  function saveStored(key, arr) {
    try {
      window.localStorage.setItem(key, JSON.stringify(arr));
    } catch (e) {}
  }

  function loadUserBudgetProfile() {
    try {
      var raw = window.localStorage.getItem('valus_user_finance_profile_v1');
      if (!raw) return null;
      var p = JSON.parse(raw);
      return (p && p.configured) ? p : null;
    } catch (e) {
      return null;
    }
  }

  /**
   * 국토교통부 주택 매매/임대차 법정 중개비 상한 요율 근사 계산 (만 원)
   */
  function calcBrokerageFeeMan(priceUk, dealType) {
    var man = Math.max(0, Number(priceUk || 0) * 10000);
    var rate = 0.004;
    if (dealType === '전세') {
      if (man < 5000) rate = 0.005;
      else if (man < 10000) rate = 0.004;
      else if (man < 60000) rate = 0.003;
      else if (man < 120000) rate = 0.004;
      else if (man < 150000) rate = 0.005;
      else rate = 0.006;
    } else {
      if (man < 5000) rate = 0.006;
      else if (man < 20000) rate = 0.005;
      else if (man < 90000) rate = 0.004;
      else if (man < 120000) rate = 0.005;
      else if (man < 150000) rate = 0.006;
      else rate = 0.007;
    }
    return {
      ratePct: (rate * 100).toFixed(1),
      feeMan: Math.round(man * rate)
    };
  }

  /**
   * 1주택자 취득세 + 지방교육세 근사 계산 (만 원)
   */
  function calcAcqTaxMan(priceUk) {
    var man = Math.max(0, Number(priceUk || 0) * 10000);
    var rate = 0.011;
    if (man <= 60000) rate = 0.011;
    else if (man <= 90000) rate = ((man / 10000) * (2 / 3) - 3) / 100 * 1.1;
    else rate = 0.033;
    return Math.round(man * Math.max(0.011, rate));
  }

  /**
   * 매도자 양도소득세 근사 산출 (1세대 1주택 12억 비과세 + 장기보유특별공제 간이 반영, 참고용)
   */
  function calcSellerCapitalGainsMan(askUk, buyUk, holdYears, isOneHome) {
    var askMan = Math.max(0, Number(askUk || 0) * 10000);
    var buyMan = Math.max(0, Number(buyUk || 0) * 10000);
    var gainMan = Math.max(0, askMan - buyMan);
    if (gainMan <= 0) return 0;

    var taxableGain = gainMan;
    if (isOneHome && holdYears >= 2) {
      if (askMan <= 120000) return 0; // 12억 이하 1세대 1주택 비과세
      taxableGain = gainMan * ((askMan - 120000) / askMan);
      var ltcRate = Math.min(0.80, Math.max(0, (holdYears - 2) * 0.08));
      taxableGain = taxableGain * (1 - ltcRate);
    } else {
      var genLtc = holdYears >= 3 ? Math.min(0.30, holdYears * 0.02) : 0;
      taxableGain = taxableGain * (1 - genLtc);
    }

    var base = Math.max(0, taxableGain - 250);
    // 간이 누진세율 구간(지방소득세 10% 포함)
    var tax = 0;
    if (base <= 1400) tax = base * 0.06;
    else if (base <= 5000) tax = base * 0.15 - 126;
    else if (base <= 8800) tax = base * 0.24 - 576;
    else if (base <= 15000) tax = base * 0.35 - 1544;
    else if (base <= 30000) tax = base * 0.38 - 1994;
    else if (base <= 50000) tax = base * 0.40 - 2594;
    else if (base <= 100000) tax = base * 0.42 - 3594;
    else tax = base * 0.45 - 6594;

    return Math.max(0, Math.round(tax * 1.1));
  }

  function calcMonthlyLoanMan(loanMan, ratePct) {
    if (loanMan <= 0) return 0;
    var r = (ratePct / 100) / 12;
    var n = 360;
    var p = Math.pow(1 + r, n);
    return Math.round(loanMan * (r * p) / (p - 1));
  }

  function calcRequiredIncomeForLoanMan(loanMan, baseRatePct) {
    // 스트레스 DSR 3단계(+1.5%p, 30년, DSR 40%) 역산 필요 연봉(만 원)
    if (loanMan <= 0) return 0;
    var stressMonthly = calcMonthlyLoanMan(loanMan, (baseRatePct || 4.2) + 1.5);
    return Math.round((stressMonthly * 12) / 0.40);
  }

  function fmtUk(man) {
    var sign = man < 0 ? '-' : '';
    var abs = Math.abs(Math.round(man));
    if (abs >= 10000) return sign + (abs / 10000).toFixed(2).replace(/\.00$/, '') + '억';
    return sign + abs.toLocaleString('ko-KR') + '만';
  }

  function copyText(text, toastMsg) {
    var done = function () {
      if (typeof window.showValusToast === 'function') {
        window.showValusToast(toastMsg || '클립보드에 복사되었습니다.');
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { window.prompt('내용을 복사해 주세요:', text); });
    } else {
      window.prompt('내용을 복사해 주세요:', text);
    }
  }

  function buildBriefingText(it) {
    var py = Math.max(10, Math.round(Number(it.areaSqm || 84) / 3.3058 * 1.32));
    var pyMan = Math.round((Number(it.priceUk || 0) * 10000) / py);
    var fee = calcBrokerageFeeMan(it.priceUk, it.dealType);
    var taxMan = it.dealType === '전세' ? 0 : calcAcqTaxMan(it.priceUk);
    var ltvLoanMan = it.dealType === '전세' ? Math.round(Number(it.priceUk) * 10000 * 0.70) : Math.round(Number(it.priceUk) * 10000 * 0.60);
    var mPmt = calcMonthlyLoanMan(ltvLoanMan, 4.2);
    var reqInc = calcRequiredIncomeForLoanMan(ltvLoanMan, 4.2);
    var needCash = Math.round(Number(it.priceUk) * 10000 - ltvLoanMan + taxMan + fee.feeMan);

    return [
      '========================================',
      '[VALUS LAB 1장 고객 브리핑 시트]',
      '========================================',
      '■ 단지명: ' + it.complex + ' (' + it.region + ')',
      '■ 거래유형 / 금액: ' + it.dealType + ' ' + Number(it.priceUk).toFixed(2) + '억 원 (약 ' + pyMan.toLocaleString('ko-KR') + '만/평)',
      '■ 전용면적 / 층·향: 전용 ' + it.areaSqm + '㎡ (약 ' + py + '평형) · ' + (it.floor || '협의'),
      '■ 중개사무소 / 등록자: ' + (it.officeName || '등록자 미기재') + ' (' + (it.regNo || '확인 필요') + ')',
      '----------------------------------------',
      '[자금 조달 · 세금 · 대출 시뮬레이션 (참고)]',
      '• 예상 대출(' + (it.dealType === '전세' ? '전세대출 70%' : 'LTV 60%') + '): 약 ' + fmtUk(ltvLoanMan),
      '• 예상 월 상환액(연 4.2%, 30년): 약 ' + mPmt.toLocaleString('ko-KR') + '만 원/월',
      '• 스트레스 DSR 3단계 필요 연봉(추정): 약 ' + fmtUk(reqInc),
      '• 예상 취득세(1주택 기준): ' + (taxMan ? fmtUk(taxMan) : '해당 없음(전세)'),
      '• 법정 중개비 상한(' + fee.ratePct + '%): 최대 ' + fmtUk(fee.feeMan) + ' (부가세 별도, 협의 가능)',
      '• 총 필요 자기자금(세금·중개비 포함 추정): 약 ' + fmtUk(needCash),
      '----------------------------------------',
      '■ 핵심 포인트: ' + (it.note || '-'),
      '※ 본 자료는 Valus Lab 소프트웨어로 산출된 참고용 브리핑이며, 최종 등기부등본·건축물대장·세법·금융기관 심사를 반드시 확인하시기 바랍니다.'
    ].join('\n');
  }

  function openBriefingSheet(item) {
    state.sheetItem = item;
    var modal = document.getElementById('vph-sheet-backdrop');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'vph-sheet-backdrop';
      modal.className = 'vph-sheet-backdrop';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-label', '고객 1장 브리핑 시트');
      modal.addEventListener('click', function (ev) {
        if (ev.target === modal) modal.hidden = true;
      });
      document.body.appendChild(modal);
    }
    var txt = buildBriefingText(item);
    modal.hidden = false;
    modal.innerHTML =
      '<div class="vph-sheet-box">' +
        '<div class="vph-sheet-head">' +
          '<div>' +
            '<span class="vph-badge is-dark">VALUS 고객 브리핑 시트</span>' +
            '<h3 style="margin:6px 0 0;font-size:1.08rem;font-weight:900;">' + esc(item.complex) + ' (' + esc(item.dealType) + ' ' + Number(item.priceUk).toFixed(2) + '억)</h3>' +
          '</div>' +
          '<button type="button" class="vph-mini-btn" id="vph-sheet-close">닫기 ✕</button>' +
        '</div>' +
        '<div class="vph-sheet-pre" id="vph-sheet-pre">' + esc(txt) + '</div>' +
        '<div class="vph-actions">' +
          '<button type="button" class="vph-btn-primary" id="vph-sheet-copy">📋 카톡·문자 전송용 복사</button>' +
          '<button type="button" class="vph-btn-ghost" id="vph-sheet-print">🖨️ A4 인쇄 / PDF 저장</button>' +
        '</div>' +
      '</div>';

    document.getElementById('vph-sheet-close').onclick = function () { modal.hidden = true; };
    document.getElementById('vph-sheet-copy').onclick = function () { copyText(txt, '고객 1장 브리핑 시트를 복사했습니다.'); };
    document.getElementById('vph-sheet-print').onclick = function () {
      var w = window.open('', '_blank', 'width=760,height=900');
      if (!w) { window.print(); return; }
      w.document.write('<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>' + esc(item.complex) + ' 브리핑 시트</title><style>body{font-family:"Pretendard","Malgun Gothic",sans-serif;padding:32px;line-height:1.7;color:#111;}pre{white-space:pre-wrap;font-family:inherit;font-size:14px;background:#f8fafc;padding:20px;border:1px solid #cbd5e1;border-radius:12px;}</style></head><body><pre>' + esc(txt) + '</pre></body></html>');
      w.document.close();
      w.focus();
      setTimeout(function () { w.print(); }, 250);
    };
  }

  function renderSellerPane() {
    var d = state.sellerDraft;
    var taxMan = calcSellerCapitalGainsMan(d.askUk, d.buyUk, d.holdYears, d.oneHome === '1');
    var fee = calcBrokerageFeeMan(d.askUk, '매매');
    var askMan = Math.round(Number(d.askUk || 0) * 10000);
    var loanMan = Math.round(Number(d.loanUk || 0) * 10000);
    var netCashMan = Math.max(0, askMan - loanMan - taxMan - fee.feeMan);
    var tradeupMaxMan = netCashMan + 60000; // 추가 대출 6억 가정 참고치

    return (
      '<div class="vph-grid">' +
        '<section class="vph-card">' +
          '<div class="vph-card-head">' +
            '<h3 class="vph-card-title">🏠 매도자 30초 실수령액 & 공동 의뢰서</h3>' +
            '<span class="vph-badge is-green">중개사 반복 설명 0회</span>' +
          '</div>' +
          '<div class="vph-form-grid">' +
            '<div class="vph-field"><label>아파트/단지명</label><input id="vs-complex" value="' + esc(d.complex) + '" /></div>' +
            '<div class="vph-field"><label>소재지(시·구·동)</label><input id="vs-region" value="' + esc(d.region) + '" /></div>' +
            '<div class="vph-field"><label>희망 매도가 (억 원)</label><input id="vs-ask" type="number" step="0.1" value="' + esc(d.askUk) + '" /></div>' +
            '<div class="vph-field"><label>당초 취득가 (억 원)</label><input id="vs-buy" type="number" step="0.1" value="' + esc(d.buyUk) + '" /></div>' +
            '<div class="vph-field"><label>전용면적 (㎡)</label><input id="vs-area" type="number" value="' + esc(d.areaSqm) + '" /></div>' +
            '<div class="vph-field"><label>기존 주담대 잔액 (억 원)</label><input id="vs-loan" type="number" step="0.1" value="' + esc(d.loanUk) + '" /></div>' +
            '<div class="vph-field"><label>보유 기간 (년)</label><input id="vs-years" type="number" min="0" max="40" value="' + esc(d.holdYears) + '" /></div>' +
            '<div class="vph-field"><label>1세대 1주택 여부</label><select id="vs-onehome"><option value="1"' + (d.oneHome === '1' ? ' selected' : '') + '>1세대 1주택 (12억 비과세 반영)</option><option value="0"' + (d.oneHome === '0' ? ' selected' : '') + '>다주택 / 일반과세</option></select></div>' +
            '<div class="vph-field full"><label>층·향 및 매도 특이사항 (입주일·수리 여부)</label><textarea id="vs-note">' + esc(d.note) + '</textarea></div>' +
          '</div>' +
          '<div class="vph-kpi-grid">' +
            '<div class="vph-kpi is-accent"><span class="vph-kpi-k">예상 실수령 현금 (Net Cash)</span><span class="vph-kpi-v">' + esc(fmtUk(netCashMan)) + '</span><span class="vph-kpi-sub">대출·양도세·중개비 차감 후</span></div>' +
            '<div class="vph-kpi"><span class="vph-kpi-k">예상 양도소득세 (간이)</span><span class="vph-kpi-v">' + esc(fmtUk(taxMan)) + '</span><span class="vph-kpi-sub">지방소득세 포함 참고치</span></div>' +
            '<div class="vph-kpi"><span class="vph-kpi-k">법정 중개비 상한 (' + fee.ratePct + '%)</span><span class="vph-kpi-v">' + esc(fmtUk(fee.feeMan)) + '</span><span class="vph-kpi-sub">부가세 별도 · 협의 가능</span></div>' +
            '<div class="vph-kpi"><span class="vph-kpi-k">갈아타기 참고 예산</span><span class="vph-kpi-v">' + esc(fmtUk(tradeupMaxMan)) + '</span><span class="vph-kpi-sub">실수령 + 주담대 6억 가정</span></div>' +
          '</div>' +
          '<div class="vph-actions">' +
            '<button type="button" class="vph-btn-primary" id="vs-publish-btn">📋 플랫폼 매물 보드에 의뢰서 등록</button>' +
            '<button type="button" class="vph-btn-ghost" id="vs-copy-btn">💬 중개사 전달용 카톡 복사</button>' +
          '</div>' +
        '</section>' +
        '<section class="vph-card">' +
          '<div class="vph-card-head">' +
            '<h3 class="vph-card-title">📌 왜 매도자가 Valus 플랫폼을 쓰나요?</h3>' +
            '<span class="vph-badge">네이버·호갱노노 한계 돌파</span>' +
          '</div>' +
          '<div class="vph-list">' +
            '<div class="vph-item"><div class="vph-item-name">1. 팔면 내 손에 얼마 남는지 30초 자동 정산</div><div class="vph-item-meta">1세대 1주택 12억 비과세 구간·장기보유공제·법정 중개비·기존 대출 상환까지 한 번에 빼고 실제 갈아타기 가용 현금을 계산합니다.</div></div>' +
            '<div class="vph-item"><div class="vph-item-name">2. 표준 매도 의뢰서 1장으로 복수 중개사 동시 의뢰</div><div class="vph-item-meta">부동산 5곳에 전화해 같은 조건을 반복 설명할 필요 없이, 표준 정리본을 1초 복사해 투명하게 공동 중개를 의뢰합니다.</div></div>' +
            '<div class="vph-item"><div class="vph-item-name">3. 허위 호가 대신 실거래·DSR 근거 기반 빠른 매칭</div><div class="vph-item-meta">매수자가 실제 DSR로 매수 가능한지 즉시 판정되므로 실계약 가능성이 높은 진성 매수자와 빠르게 연결됩니다.</div></div>' +
          '</div>' +
        '</section>' +
      '</div>'
    );
  }

  function renderAgentPane() {
    var d = state.agentDraft;
    var fee = calcBrokerageFeeMan(d.priceUk, d.dealType);
    var taxMan = d.dealType === '전세' ? 0 : calcAcqTaxMan(d.priceUk);
    var ltvLoanMan = d.dealType === '전세' ? Math.round(Number(d.priceUk || 0) * 10000 * 0.70) : Math.round(Number(d.priceUk || 0) * 10000 * 0.60);
    var mPmt = calcMonthlyLoanMan(ltvLoanMan, 4.2);
    var reqInc = calcRequiredIncomeForLoanMan(ltvLoanMan, 4.2);

    return (
      '<div class="vph-grid">' +
        '<section class="vph-card">' +
          '<div class="vph-card-head">' +
            '<h3 class="vph-card-title">🤝 공인중개사 0원 매물 등록 & 고객 브리핑 스튜디오</h3>' +
            '<span class="vph-badge is-dark">광고비 0원 · 1장 PDF</span>' +
          '</div>' +
          '<div class="vph-form-grid">' +
            '<div class="vph-field"><label>중개사무소명 (표시광고법 필수)</label><input id="va-office" placeholder="예: 반포중앙공인중개사사무소" value="' + esc(d.officeName) + '" /></div>' +
            '<div class="vph-field"><label>개설등록번호 (표시광고법 필수)</label><input id="va-regno" placeholder="예: 11650-2026-00000" value="' + esc(d.regNo) + '" /></div>' +
            '<div class="vph-field"><label>거래 유형</label><select id="va-type"><option value="매매"' + (d.dealType === '매매' ? ' selected' : '') + '>매매</option><option value="전세"' + (d.dealType === '전세' ? ' selected' : '') + '>전세</option></select></div>' +
            '<div class="vph-field"><label>매물 금액 (억 원)</label><input id="va-price" type="number" step="0.1" value="' + esc(d.priceUk) + '" /></div>' +
            '<div class="vph-field"><label>단지명</label><input id="va-complex" value="' + esc(d.complex) + '" /></div>' +
            '<div class="vph-field"><label>소재지</label><input id="va-region" value="' + esc(d.region) + '" /></div>' +
            '<div class="vph-field"><label>전용면적 (㎡)</label><input id="va-area" type="number" value="' + esc(d.areaSqm) + '" /></div>' +
            '<div class="vph-field"><label>층 / 향</label><input id="va-floor" value="' + esc(d.floor) + '" /></div>' +
            '<div class="vph-field full"><label>매물 핵심 장점 & 협의 사항</label><textarea id="va-note">' + esc(d.note) + '</textarea></div>' +
          '</div>' +
          '<div class="vph-kpi-grid">' +
            '<div class="vph-kpi is-accent"><span class="vph-kpi-k">손님 필요 연봉 (DSR 3단계 추정)</span><span class="vph-kpi-v">' + esc(fmtUk(reqInc)) + '</span><span class="vph-kpi-sub">LTV ' + (d.dealType === '전세' ? '70%' : '60%') + ' 대출 ' + esc(fmtUk(ltvLoanMan)) + ' 기준</span></div>' +
            '<div class="vph-kpi"><span class="vph-kpi-k">예상 월 상환액 (4.2%·30년)</span><span class="vph-kpi-v">' + mPmt.toLocaleString('ko-KR') + '만 원</span><span class="vph-kpi-sub">상담 시 즉시 안내 가능</span></div>' +
            '<div class="vph-kpi"><span class="vph-kpi-k">예상 취득세 (1주택)</span><span class="vph-kpi-v">' + (taxMan ? esc(fmtUk(taxMan)) : '없음(전세)') + '</span><span class="vph-kpi-sub">지방교육세 포함 근사</span></div>' +
            '<div class="vph-kpi"><span class="vph-kpi-k">법정 중개비 상한 (' + fee.ratePct + '%)</span><span class="vph-kpi-v">' + esc(fmtUk(fee.feeMan)) + '</span><span class="vph-kpi-sub">국토부 법정 요율 기준</span></div>' +
          '</div>' +
          '<div class="vph-actions">' +
            '<button type="button" class="vph-btn-primary" id="va-publish-btn">✅ 검증 매물 보드에 무료 등록</button>' +
            '<button type="button" class="vph-btn-ghost" id="va-sheet-btn">📄 고객 1장 브리핑 시트 생성</button>' +
          '</div>' +
        '</section>' +
        '<section class="vph-card">' +
          '<div class="vph-card-head">' +
            '<h3 class="vph-card-title">🔥 등록된 매수자 역제안 의뢰 (' + state.requests.length + '건)</h3>' +
            '<span class="vph-badge is-amber">DSR 자금 검증 완료</span>' +
          '</div>' +
          '<div class="vph-list">' +
            state.requests.map(function (rq) {
              return '<div class="vph-item">' +
                '<div class="vph-item-top">' +
                  '<div class="vph-item-tags"><span class="vph-badge is-green">매수 희망 · ' + esc(rq.dealType) + '</span>' + (rq.isDemo ? '<span class="vph-badge">데모 예시</span>' : '') + '</div>' +
                  '<span class="vph-item-price">예산 ~' + Number(rq.maxBudgetUk).toFixed(1) + '억</span>' +
                '</div>' +
                '<div class="vph-item-name">' + esc(rq.region) + '</div>' +
                '<div class="vph-item-meta">보유 현금 ' + Number(rq.cashUk).toFixed(1) + '억 · 부부합산 연봉 ' + Number(rq.incomeUk).toFixed(1) + '억 · ' + esc(rq.tags) + '<br/>' + esc(rq.note) + '</div>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</section>' +
      '</div>'
    );
  }

  function renderBuyerPane() {
    var prof = loadUserBudgetProfile();
    var items = state.listings.filter(function (it) {
      if (state.filter === '매매' || state.filter === '전세') return it.dealType === state.filter;
      if (state.filter === 'agent' || state.filter === 'seller') return it.role === state.filter;
      if (state.filter === 'budget' && prof && window.ValusCompanion) {
        var ev = window.ValusCompanion.evaluateAffordability(Math.round(Number(it.priceUk || 0) * 10000), prof);
        return !!(ev && ev.gapMan >= 0);
      }
      return true;
    });

    var filterDefs = [
      { id: 'all', label: '전체 (' + state.listings.length + ')' },
      { id: '매매', label: '매매' },
      { id: '전세', label: '전세' },
      { id: 'agent', label: '🤝 중개사 검증' },
      { id: 'seller', label: '🏠 집주인 공동의뢰' },
      { id: 'budget', label: '✓ 내 예산 가능' }
    ];

    var listHtml = items.length ? items.map(function (it) {
      var py = Math.max(10, Math.round(Number(it.areaSqm || 84) / 3.3058 * 1.32));
      var pyMan = Math.round((Number(it.priceUk || 0) * 10000) / py);
      var ltvMan = Math.round(Number(it.priceUk || 0) * 10000 * (it.dealType === '전세' ? 0.70 : 0.60));
      var mPmt = calcMonthlyLoanMan(ltvMan, 4.2);
      var dsrBadge = '';
      if (prof && window.ValusCompanion && it.dealType === '매매') {
        var ev = window.ValusCompanion.evaluateAffordability(Math.round(Number(it.priceUk || 0) * 10000), prof);
        dsrBadge = (ev && ev.gapMan >= 0)
          ? '<span class="vph-badge is-green">✓ 내 예산 가능</span>'
          : '<span class="vph-badge is-amber">자금 보강 필요</span>';
      }
      return '<article class="vph-item">' +
        '<div class="vph-item-top">' +
          '<div class="vph-item-tags">' +
            '<span class="vph-badge ' + (it.role === 'agent' ? 'is-dark' : 'is-green') + '">' + (it.role === 'agent' ? '🤝 공인중개사' : '🏠 매도자 의뢰') + '</span>' +
            '<span class="vph-badge">' + esc(it.dealType) + '</span>' +
            dsrBadge +
          '</div>' +
          '<span class="vph-item-price">' + Number(it.priceUk).toFixed(2).replace(/\.00$/, '') + '억</span>' +
        '</div>' +
        '<h4 class="vph-item-name">' + esc(it.complex) + '</h4>' +
        '<div class="vph-item-meta">' + esc(it.region) + ' · 전용 ' + esc(it.areaSqm) + '㎡(' + py + '평형) · ' + esc(it.floor || '층 협의') + '<br/>' + esc(it.officeName) + ' · ' + esc(it.note) + '</div>' +
        '<div class="vph-item-metrics">' +
          '<div class="vph-im-cell"><span>평당가</span><strong>' + pyMan.toLocaleString('ko-KR') + '만/평</strong></div>' +
          '<div class="vph-im-cell"><span>LTV ' + (it.dealType === '전세' ? '70%' : '60%') + ' 월상환</span><strong>' + mPmt.toLocaleString('ko-KR') + '만/월</strong></div>' +
          '<div class="vph-im-cell"><span>등록일</span><strong>' + esc(it.createdAt || '오늘') + '</strong></div>' +
        '</div>' +
        '<div class="vph-item-acts">' +
          '<button type="button" class="vph-mini-btn primary" data-vph-sheet="' + esc(it.id) + '">📄 1장 브리핑 시트</button>' +
          '<button type="button" class="vph-mini-btn" data-vph-dsr="' + esc(it.id) + '">🧮 DSR 정밀계산</button>' +
          (!it.isDemo ? '<button type="button" class="vph-mini-btn danger" data-vph-del="' + esc(it.id) + '">삭제</button>' : '') +
        '</div>' +
      '</article>';
    }).join('') : '<div class="vph-item" style="text-align:center;color:#6b7684;">선택한 조건에 해당하는 등록 매물이 없습니다.</div>';

    var b = state.buyerDraft;
    return (
      '<div class="vph-grid">' +
        '<section class="vph-card">' +
          '<div class="vph-card-head">' +
            '<h3 class="vph-card-title">🏢 참여자 등록 검증 매물 보드</h3>' +
            '<span class="vph-badge">DSR · 세금 · 중개비 자동 검증</span>' +
          '</div>' +
          '<div class="vph-filter-row">' +
            filterDefs.map(function (f) {
              return '<button type="button" class="vph-filter-chip' + (state.filter === f.id ? ' active' : '') + '" data-vph-flt="' + f.id + '">' + esc(f.label) + '</button>';
            }).join('') +
          '</div>' +
          '<div class="vph-list">' + listHtml + '</div>' +
        '</section>' +

        '<section class="vph-card">' +
          '<div class="vph-card-head">' +
            '<h3 class="vph-card-title">🎯 역제안 매수 의뢰서 10초 등록</h3>' +
            '<span class="vph-badge is-green">허위매물 0% 맞춤 제안</span>' +
          '</div>' +
          '<div class="vph-form-grid">' +
            '<div class="vph-field full"><label>희망 지역 / 생활권</label><input id="vb-region" value="' + esc(b.region) + '" /></div>' +
            '<div class="vph-field"><label>거래 유형</label><select id="vb-type"><option value="매매"' + (b.dealType === '매매' ? ' selected' : '') + '>매매</option><option value="전세"' + (b.dealType === '전세' ? ' selected' : '') + '>전세</option></select></div>' +
            '<div class="vph-field"><label>예산 상한 (억 원)</label><input id="vb-budget" type="number" step="0.5" value="' + esc(b.maxBudgetUk) + '" /></div>' +
            '<div class="vph-field"><label>보유 현금 (억 원)</label><input id="vb-cash" type="number" step="0.5" value="' + esc(b.cashUk) + '" /></div>' +
            '<div class="vph-field"><label>부부합산 연봉 (억 원)</label><input id="vb-inc" type="number" step="0.1" value="' + esc(b.incomeUk) + '" /></div>' +
            '<div class="vph-field full"><label>선호 조건 (면적·역세권·학군·세대수)</label><input id="vb-tags" value="' + esc(b.tags) + '" /></div>' +
            '<div class="vph-field full"><label>추가 요청사항</label><textarea id="vb-note">' + esc(b.note) + '</textarea></div>' +
          '</div>' +
          '<div class="vph-actions">' +
            '<button type="button" class="vph-btn-primary" id="vb-publish-btn">🎯 중개사 보드에 매수 의뢰 등록</button>' +
            '<button type="button" class="vph-btn-ghost" id="vb-copy-btn">💬 내 조건 카톡 복사</button>' +
          '</div>' +
        '</section>' +
      '</div>'
    );
  }

  function render() {
    var root = document.getElementById('valus-platform-mount');
    if (!root) return;

    var agentCnt = state.listings.filter(function (x) { return x.role === 'agent'; }).length;
    var sellerCnt = state.listings.filter(function (x) { return x.role === 'seller'; }).length;

    var paneHtml = state.role === 'seller'
      ? renderSellerPane()
      : (state.role === 'agent' ? renderAgentPane() : renderBuyerPane());

    root.innerHTML =
      '<div class="vph-shell">' +
        '<div class="vph-hero">' +
          '<div class="vph-hero-top">' +
            '<div>' +
              '<span class="vph-kicker">VALUS CONNECT · 차세대 3자 부동산 플랫폼</span>' +
              '<h2>매수자 · 매도자 · 공인중개사가 한 곳에서 쓰는 실전 플랫폼</h2>' +
              '<p class="vph-hero-sub">중개사는 광고비 0원으로 DSR·세금이 자동 계산된 고객 1장 브리핑 시트를 만들고, 매도자는 실수령 현금을 30초 만에 정산해 공동 의뢰하며, 매수자는 내 예산으로 검증된 매물만 골라봅니다.</p>' +
            '</div>' +
            '<div class="vph-stat-strip">' +
              '<div class="vph-stat-pill"><span class="vph-stat-k">등록 매물·의뢰</span><span class="vph-stat-v">' + state.listings.length + '건</span></div>' +
              '<div class="vph-stat-pill"><span class="vph-stat-k">중개사 / 집주인</span><span class="vph-stat-v">' + agentCnt + ' · ' + sellerCnt + '</span></div>' +
              '<div class="vph-stat-pill"><span class="vph-stat-k">매수 역제안</span><span class="vph-stat-v">' + state.requests.length + '건</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="vph-role-bar" role="tablist" aria-label="플랫폼 참여자 역할 전환">' +
            '<button type="button" class="vph-role-btn' + (state.role === 'buyer' ? ' active' : '') + '" data-vph-role="buyer"><span>🔍 매수자 · 실매물 보드</span><small>DSR 검증 매물 & 역제안 의뢰</small></button>' +
            '<button type="button" class="vph-role-btn' + (state.role === 'seller' ? ' active' : '') + '" data-vph-role="seller"><span>🏠 매도자 (집주인)</span><small>실수령 현금 정산 & 공동 의뢰서</small></button>' +
            '<button type="button" class="vph-role-btn' + (state.role === 'agent' ? ' active' : '') + '" data-vph-role="agent"><span>🤝 공인중개사 프로</span><small>0원 매물 등록 & 고객 1장 PDF</small></button>' +
          '</div>' +
        '</div>' +
        paneHtml +
        '<div class="vph-legal">' +
          '※ <strong>법무·안전 고지:</strong> Valus Lab 플랫폼 허브는 매수자·매도자·개업공인중개사의 조건 정리, 자금 계산 및 브리핑 시트 작성을 돕는 100% 무료 소프트웨어 도구이며, 직접 중개 행위나 중개비를 수취하지 않습니다. 모든 입력 정보는 현재 브라우저 로컬(localStorage)에만 저장되어 서버로 개인정보를 전송하지 않으며, 실제 중개대상물 표시·광고 및 거래 계약 책임은 공인중개사법상 등록 개업공인중개사 및 거래 당사자에게 있습니다.' +
        '</div>' +
      '</div>';

    bindEvents(root);
  }

  function bindEvents(root) {
    root.querySelectorAll('[data-vph-role]').forEach(function (btn) {
      btn.onclick = function () {
        state.role = btn.getAttribute('data-vph-role');
        render();
      };
    });

    root.querySelectorAll('[data-vph-flt]').forEach(function (btn) {
      btn.onclick = function () {
        state.filter = btn.getAttribute('data-vph-flt');
        render();
      };
    });

    root.querySelectorAll('[data-vph-sheet]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-vph-sheet');
        var item = state.listings.find(function (x) { return x.id === id; });
        if (item) openBriefingSheet(item);
      };
    });

    root.querySelectorAll('[data-vph-dsr]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-vph-dsr');
        var item = state.listings.find(function (x) { return x.id === id; });
        if (item && typeof window.pipeApartmentToCalc === 'function') {
          window.pipeApartmentToCalc('dsr', {
            name: item.complex,
            priceMan: Math.round(Number(item.priceUk || 0) * 10000)
          }, loadUserBudgetProfile() || {});
        } else if (typeof window.jumpToCategory === 'function') {
          window.jumpToCategory('calc');
        }
      };
    });

    root.querySelectorAll('[data-vph-del]').forEach(function (btn) {
      btn.onclick = function () {
        var id = btn.getAttribute('data-vph-del');
        state.listings = state.listings.filter(function (x) { return x.id !== id; });
        saveStored(LISTINGS_KEY, state.listings);
        render();
      };
    });

    // 매도자 실시간 연동 & 등록
    if (state.role === 'seller') {
      var syncSeller = function () {
        state.sellerDraft = {
          complex: (document.getElementById('vs-complex') || {}).value || '',
          region: (document.getElementById('vs-region') || {}).value || '',
          askUk: Number((document.getElementById('vs-ask') || {}).value) || 0,
          buyUk: Number((document.getElementById('vs-buy') || {}).value) || 0,
          areaSqm: Number((document.getElementById('vs-area') || {}).value) || 84,
          loanUk: Number((document.getElementById('vs-loan') || {}).value) || 0,
          holdYears: Number((document.getElementById('vs-years') || {}).value) || 0,
          oneHome: (document.getElementById('vs-onehome') || {}).value || '1',
          floor: '중층 · 협의',
          note: (document.getElementById('vs-note') || {}).value || ''
        };
      };
      ['vs-ask', 'vs-buy', 'vs-loan', 'vs-years', 'vs-onehome'].forEach(function (fid) {
        var el = document.getElementById(fid);
        if (el) el.onchange = function () { syncSeller(); render(); };
      });
      var pubS = document.getElementById('vs-publish-btn');
      if (pubS) {
        pubS.onclick = function () {
          syncSeller();
          var d = state.sellerDraft;
          if (!d.complex || d.askUk <= 0) {
            if (typeof window.showValusToast === 'function') window.showValusToast('단지명과 희망 매도가를 입력해 주세요.');
            return;
          }
          var entry = {
            id: 'seller_' + Date.now(),
            isDemo: false,
            role: 'seller',
            dealType: '매매',
            complex: d.complex,
            region: d.region || '수도권',
            areaSqm: d.areaSqm,
            floor: d.floor,
            priceUk: d.askUk,
            jeonseUk: Number((d.askUk * 0.52).toFixed(1)),
            officeName: '집주인 공동 매도 의뢰',
            regNo: '직접 조건 정리',
            note: d.note,
            createdAt: new Date().toISOString().slice(0, 10)
          };
          state.listings.unshift(entry);
          saveStored(LISTINGS_KEY, state.listings);
          state.role = 'buyer';
          state.filter = 'seller';
          render();
          if (typeof window.showValusToast === 'function') window.showValusToast('🏠 표준 매도 의뢰서가 플랫폼 보드에 등록되었습니다!');
        };
      }
      var copyS = document.getElementById('vs-copy-btn');
      if (copyS) {
        copyS.onclick = function () {
          syncSeller();
          var d = state.sellerDraft;
          var taxMan = calcSellerCapitalGainsMan(d.askUk, d.buyUk, d.holdYears, d.oneHome === '1');
          var fee = calcBrokerageFeeMan(d.askUk, '매매');
          var netMan = Math.max(0, Math.round(d.askUk * 10000 - d.loanUk * 10000 - taxMan - fee.feeMan));
          var txt = '[VALUS 매도 공동 의뢰서]\n• 단지명: ' + d.complex + ' (' + d.region + ')\n• 전용면적: ' + d.areaSqm + '㎡\n• 희망 매도가: ' + d.askUk + '억 원\n• 예상 실수령 현금(세금·중개비·대출 차감 참고): ' + fmtUk(netMan) + '\n• 조건/특이사항: ' + d.note;
          copyText(txt, '중개사 전달용 표준 매도 의뢰서를 복사했습니다.');
        };
      }
    }

    // 공인중개사 실시간 연동 & 등록
    if (state.role === 'agent') {
      var syncAgent = function () {
        state.agentDraft = {
          officeName: (document.getElementById('va-office') || {}).value || '',
          regNo: (document.getElementById('va-regno') || {}).value || '',
          dealType: (document.getElementById('va-type') || {}).value || '매매',
          priceUk: Number((document.getElementById('va-price') || {}).value) || 0,
          complex: (document.getElementById('va-complex') || {}).value || '',
          region: (document.getElementById('va-region') || {}).value || '',
          areaSqm: Number((document.getElementById('va-area') || {}).value) || 84,
          floor: (document.getElementById('va-floor') || {}).value || '',
          note: (document.getElementById('va-note') || {}).value || ''
        };
      };
      ['va-type', 'va-price'].forEach(function (fid) {
        var el = document.getElementById(fid);
        if (el) el.onchange = function () { syncAgent(); render(); };
      });
      var pubA = document.getElementById('va-publish-btn');
      if (pubA) {
        pubA.onclick = function () {
          syncAgent();
          var d = state.agentDraft;
          if (!d.complex || d.priceUk <= 0) {
            if (typeof window.showValusToast === 'function') window.showValusToast('단지명과 매물 금액을 입력해 주세요.');
            return;
          }
          var entry = {
            id: 'agent_' + Date.now(),
            isDemo: false,
            role: 'agent',
            dealType: d.dealType,
            complex: d.complex,
            region: d.region || '수도권',
            areaSqm: d.areaSqm,
            floor: d.floor || '층 협의',
            priceUk: d.priceUk,
            jeonseUk: Number((d.priceUk * 0.52).toFixed(1)),
            officeName: d.officeName || '등록 개업공인중개사사무소',
            regNo: d.regNo || '개설등록번호 확인',
            note: d.note,
            createdAt: new Date().toISOString().slice(0, 10)
          };
          state.listings.unshift(entry);
          saveStored(LISTINGS_KEY, state.listings);
          state.role = 'buyer';
          state.filter = 'agent';
          render();
          if (typeof window.showValusToast === 'function') window.showValusToast('🤝 공인중개사 검증 매물이 무료로 등록되었습니다!');
        };
      }
      var sheetA = document.getElementById('va-sheet-btn');
      if (sheetA) {
        sheetA.onclick = function () {
          syncAgent();
          var d = state.agentDraft;
          openBriefingSheet({
            complex: d.complex || '상담 매물',
            region: d.region || '수도권',
            dealType: d.dealType,
            priceUk: d.priceUk,
            areaSqm: d.areaSqm,
            floor: d.floor,
            officeName: d.officeName || '개업공인중개사사무소',
            regNo: d.regNo || '등록번호 기재란',
            note: d.note
          });
        };
      }
    }

    // 매수자 역제안 의뢰 등록
    if (state.role === 'buyer') {
      var syncBuyer = function () {
        state.buyerDraft = {
          region: (document.getElementById('vb-region') || {}).value || '',
          dealType: (document.getElementById('vb-type') || {}).value || '매매',
          maxBudgetUk: Number((document.getElementById('vb-budget') || {}).value) || 0,
          cashUk: Number((document.getElementById('vb-cash') || {}).value) || 0,
          incomeUk: Number((document.getElementById('vb-inc') || {}).value) || 0,
          tags: (document.getElementById('vb-tags') || {}).value || '',
          note: (document.getElementById('vb-note') || {}).value || ''
        };
      };
      var pubB = document.getElementById('vb-publish-btn');
      if (pubB) {
        pubB.onclick = function () {
          syncBuyer();
          var b = state.buyerDraft;
          if (!b.region || b.maxBudgetUk <= 0) {
            if (typeof window.showValusToast === 'function') window.showValusToast('희망 지역과 예산 상한을 입력해 주세요.');
            return;
          }
          state.requests.unshift({
            id: 'req_' + Date.now(),
            isDemo: false,
            region: b.region,
            dealType: b.dealType,
            maxBudgetUk: b.maxBudgetUk,
            cashUk: b.cashUk,
            incomeUk: b.incomeUk,
            tags: b.tags,
            note: b.note,
            createdAt: new Date().toISOString().slice(0, 10)
          });
          saveStored(REQUESTS_KEY, state.requests);
          state.role = 'agent';
          render();
          if (typeof window.showValusToast === 'function') window.showValusToast('🎯 매수 역제안 의뢰서가 중개사 보드에 등록되었습니다!');
        };
      }
      var copyB = document.getElementById('vb-copy-btn');
      if (copyB) {
        copyB.onclick = function () {
          syncBuyer();
          var b = state.buyerDraft;
          var txt = '[VALUS 매수 희망 역제안 카드]\n• 희망 지역: ' + b.region + '\n• 거래 유형 / 예산: ' + b.dealType + ' 최대 ' + b.maxBudgetUk + '억 원\n• 자금 조건: 보유 현금 ' + b.cashUk + '억 · 부부 연봉 ' + b.incomeUk + '억\n• 선호 조건: ' + b.tags + '\n• 요청사항: ' + b.note;
          copyText(txt, '중개사 전달용 매수 희망 조건을 복사했습니다.');
        };
      }
    }
  }

  function mount(initialRole) {
    state.listings = loadStored(LISTINGS_KEY, DEMO_LISTINGS);
    state.requests = loadStored(REQUESTS_KEY, DEMO_REQUESTS);
    if (initialRole) state.role = initialRole;
    render();
  }

  window.ValusPlatformHub = {
    mount: mount,
    setRole: function (r) { state.role = r; render(); },
    openBriefingSheet: openBriefingSheet
  };
})();

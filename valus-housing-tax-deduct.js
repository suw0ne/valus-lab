/* VALUS LAB 2026 연말정산 4대 주거공제(월세·전세대출·주담대 이자·청약통장) 통합 환급 계산기 (0원 로컬 연산) */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'valus_housing_tax_deduct_v1';

  var HOUSING_CHECKLIST = [
    { id: 'h1', title: '월세 세액공제는 집주인 동의 불필요! (주민등록등본 전입신고 + 계약서 + 이체확인증 3종)', tip: '총급여 8,000만 이하 무주택자는 연 1,000만 한도로 15~17%(지방세 포함 최대 187만) 직접 세액공제 받습니다.' },
    { id: 'h2', title: '청약통장 소득공제(연 300만 한도)는 12월 31일 전 은행에 "무주택확인서" 제출 필수', tip: '납입만 해두고 은행 앱·창구에서 무주택확인서 등록을 누락하면 홈택스 간소화에 0원으로 뜹니다.' },
    { id: 'h3', title: '전세대출 원리금 공제(40%, 연 400만)는 대출금이 임대인 계좌로 직접 송금된 계약만 인정', tip: '전세대출 공제와 청약저축 공제는 합산 400만 원 한도를 공유합니다(월세 세액공제와는 별도 적용 가능).' },
    { id: 'h4', title: '주담대 이자 공제(최대 2,000만): 취득 당시 기준시가 6억 이하 주택이면 실거래 8~9억대도 통과!', tip: '2024년 상향으로 기준시가 6억 이하까지 확대되었으며, 15년 이상 고정+비거치 분할상환 시 최대 2,000만 공제됩니다.' },
    { id: 'h5', title: '주담대 갈아타기(대환대출)를 해도 기존 장기주택저당차입금 이자 공제 승계 가능', tip: '대출 금융기관 간 직접 상환(대환) 및 상환기간 요건 충족 시 갈아탄 이후 이자도 계속 소득공제 받습니다.' },
    { id: 'h6', title: '부부 공동명의 주담대는 채무자 본인 명의 계좌에서 상환한 이자 비율 기준으로 공제', tip: '주택 소유자와 대출 채무자가 동일인이어야 공제되니 부부 중 누가 채무자인지 등기부·대출약정서를 확인하세요.' },
    { id: 'h7', title: '월세 세액공제 vs 월세 현금영수증은 중복 불가 (8,000만↓는 세액공제, 초과는 현금영수증)', tip: '총급여 8,000만 초과자는 월세 세액공제가 안 되므로 홈택스 주택임차료 현금영수증(30% 카드공제)으로 챙기세요.' },
    { id: 'h8', title: '과거 5년간 집주인 눈치로 놓친 월세 세액공제도 퇴거 후 홈택스 경정청구로 전액 환급 가능', tip: '이사 나온 뒤에도 최근 5년 치 임대차계약서와 계좌이체 내역만 있으면 홈택스에서 수수료 0원으로 돌려받습니다.' }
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

  function estimateMarginalTaxRatePct(salaryMan) {
    var s = Math.max(0, Number(salaryMan) || 0);
    var earnedDed = s <= 500 ? s * 0.7
      : (s <= 1500 ? 350 + (s - 500) * 0.4
        : (s <= 4500 ? 750 + (s - 1500) * 0.15
          : (s <= 10000 ? 1200 + (s - 4500) * 0.05 : Math.min(2000, 1475 + (s - 10000) * 0.02))));
    var estBase = Math.max(0, s - earnedDed - (850 + Math.min(850, s * 0.08)));
    if (estBase <= 1400) return 6.6;
    if (estBase <= 5000) return 16.5;
    if (estBase <= 8800) return 26.4;
    if (estBase <= 15000) return 38.5;
    if (estBase <= 30000) return 41.8;
    return 44.0;
  }

  /**
   * 1) 2026 무주택 세입자 3대 주거공제 (월세 세액공제 + 전세대출 원리금 + 청약통장) 통합 계산
   */
  function calcTenantHousingTax(opts) {
    var salaryMan = Math.max(2000, Number(opts.salaryMan) || 5500);
    var monthlyRentMan = Math.max(0, Number(opts.monthlyRentMan) || 0);
    var jeonseRepayAnnualMan = Math.max(0, Number(opts.jeonseRepayAnnualMan) || 0); // 연간 전세대출 원리금 상환액
    var cheongyakAnnualMan = Math.max(0, Number(opts.cheongyakAnnualMan) || 0); // 연간 청약통장 납입액

    var marginalRatePct = estimateMarginalTaxRatePct(salaryMan);

    // ① 월세 세액공제 (총급여 8,000만 이하, 연 1,000만 한도, 5,500만↓ 17% / 초과 15% + 지방세 10% 연동)
    var rentEligible = salaryMan <= 8000;
    var annualRentMan = monthlyRentMan * 12;
    var rentCappedMan = rentEligible ? Math.min(1000, annualRentMan) : 0;
    var rentRatePct = !rentEligible ? 0 : (salaryMan <= 5500 ? 17 : 15);
    var rentRefundMan = rentCappedMan * (rentRatePct / 100) * 1.10; // 지방소득세 10% 포함 실효 환급액

    // ② 전세대출 원리금(40%) + ③ 청약통장(7,000만↓, 300만 한도 40% = 최대 120만) -> 합산 400만 소득공제 한도
    var cheongyakEligible = salaryMan <= 7000;
    var rawCheongyakDed = cheongyakEligible ? Math.min(300, cheongyakAnnualMan) * 0.40 : 0;
    var rawJeonseDed = jeonseRepayAnnualMan * 0.40;
    var combinedLoanCheongyakDed = Math.min(400, rawJeonseDed + rawCheongyakDed);
    var jeonseAppliedDed = Math.min(400, rawJeonseDed);
    var cheongyakAppliedDed = Math.max(0, combinedLoanCheongyakDed - jeonseAppliedDed);

    var jeonseRefundMan = jeonseAppliedDed * (marginalRatePct / 100);
    var cheongyakRefundMan = cheongyakAppliedDed * (marginalRatePct / 100);
    var totalRefundMan = rentRefundMan + jeonseRefundMan + cheongyakRefundMan;

    return {
      salaryMan: Math.round(salaryMan),
      marginalRatePct: marginalRatePct,
      rentEligible: rentEligible,
      annualRentMan: Math.round(annualRentMan),
      rentRatePct: rentRatePct,
      rentRefundMan: Number(rentRefundMan.toFixed(1)),
      cheongyakEligible: cheongyakEligible,
      jeonseAppliedDedMan: Math.round(jeonseAppliedDed),
      cheongyakAppliedDedMan: Math.round(cheongyakAppliedDed),
      combinedDedMan: Math.round(combinedLoanCheongyakDed),
      jeonseRefundMan: Number(jeonseRefundMan.toFixed(1)),
      cheongyakRefundMan: Number(cheongyakRefundMan.toFixed(1)),
      totalRefundMan: Number(totalRefundMan.toFixed(1))
    };
  }

  /**
   * 2) 2026 1주택자 주담대 이자(장기주택저당차입금) 최대 2,000만 소득공제 계산
   */
  function calcMortgageInterestTax(opts) {
    var salaryMan = Math.max(2500, Number(opts.salaryMan) || 8000);
    var annualInterestMan = Math.max(0, Number(opts.annualInterestMan) || 1200);
    var loanType = opts.loanType || '15_both'; // '15_both'(2000) | '15_one'(1800) | '15_other'(800) | '10_one'(600)
    var under6EokStd = opts.under6EokStd !== false; // 취득 당시 기준시가 6억 이하 여부

    var caps = {
      '15_both': { label: '15년+ 고정금리 & 비거치 분할', capMan: 2000 },
      '15_one': { label: '15년+ 고정금리 OR 비거치 분할', capMan: 1800 },
      '15_other': { label: '15년+ 변동금리 & 거치식', capMan: 800 },
      '10_one': { label: '10~15년 고정 OR 비거치 분할', capMan: 600 }
    };
    var info = caps[loanType] || caps['15_both'];
    var marginalRatePct = estimateMarginalTaxRatePct(salaryMan);

    var appliedDedMan = under6EokStd ? Math.min(info.capMan, annualInterestMan) : 0;
    var refundMan = appliedDedMan * (marginalRatePct / 100);

    var compareRows = Object.keys(caps).map(function (k) {
      var c = caps[k];
      var ded = under6EokStd ? Math.min(c.capMan, annualInterestMan) : 0;
      return {
        key: k,
        label: c.label,
        capMan: c.capMan,
        appliedDedMan: Math.round(ded),
        refundMan: Number((ded * (marginalRatePct / 100)).toFixed(1))
      };
    });

    return {
      salaryMan: Math.round(salaryMan),
      marginalRatePct: marginalRatePct,
      under6EokStd: under6EokStd,
      loanType: loanType,
      capMan: info.capMan,
      appliedDedMan: Math.round(appliedDedMan),
      refundMan: Number(refundMan.toFixed(1)),
      compareRows: compareRows
    };
  }

  var engine = {
    HOUSING_CHECKLIST: HOUSING_CHECKLIST,
    fmtMan: fmtMan,
    estimateMarginalTaxRatePct: estimateMarginalTaxRatePct,
    calcTenantHousingTax: calcTenantHousingTax,
    calcMortgageInterestTax: calcMortgageInterestTax
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engine;
  }
  if (root) {
    root.ValusHousingDeductEngine = engine;
  }

  if (typeof document === 'undefined') return;

  function loadState() {
    var defaults = {
      activeTab: 'tenant',
      salaryMan: 5400,
      monthlyRentMan: 80,
      jeonseRepayAnnualMan: 400,
      cheongyakAnnualMan: 300,
      mSalaryMan: 8500,
      annualInterestMan: 1400,
      loanType: '15_both',
      under6EokStd: true,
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

  function buildTenantSvg(res) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 580 185');
    svg.setAttribute('class', 'vhtd-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '월세 세액공제·전세대출·청약통장 항목별 예상 환급액 비교 그래프');

    var maxV = Math.max(res.totalRefundMan, 30) * 1.28;
    var rows = [
      { label: '월세 세액공제 환급액 (' + res.rentRatePct + '% + 지방세)', val: res.rentRefundMan, color: '#10b981' },
      { label: '전세대출 원리금 공제 환급액 (40%)', val: res.jeonseRefundMan, color: '#1b64da' },
      { label: '청약통장 납입 공제 환급액 (연 300만 한도)', val: res.cheongyakRefundMan, color: '#6366f1' }
    ];

    rows.forEach(function (r, idx) {
      var y = 22 + idx * 56;
      var lbl = document.createElementNS(ns, 'text');
      lbl.setAttribute('x', '6');
      lbl.setAttribute('y', String(y));
      lbl.setAttribute('font-size', '11.5');
      lbl.setAttribute('font-weight', '700');
      lbl.setAttribute('fill', '#333d4b');
      lbl.textContent = r.label;
      svg.appendChild(lbl);

      var barW = Math.max(6, (r.val / maxV) * 390);
      var rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('x', '6');
      rect.setAttribute('y', String(y + 7));
      rect.setAttribute('width', String(barW.toFixed(1)));
      rect.setAttribute('height', '22');
      rect.setAttribute('rx', '6');
      rect.setAttribute('fill', r.color);
      svg.appendChild(rect);

      var valTxt = document.createElementNS(ns, 'text');
      valTxt.setAttribute('x', String((barW + 14).toFixed(1)));
      valTxt.setAttribute('y', String(y + 22));
      valTxt.setAttribute('font-size', '12');
      valTxt.setAttribute('font-weight', '800');
      valTxt.setAttribute('fill', '#191f28');
      valTxt.textContent = r.val.toFixed(1) + '만 원';
      svg.appendChild(valTxt);
    });

    return svg;
  }

  function makeSliderField(label, valText, min, max, step, val, hint, onInput) {
    var wrap = el('div', 'vhtd-field');
    var head = el('div', 'vhtd-field-head');
    head.appendChild(el('span', 'vhtd-label', label));
    head.appendChild(el('span', 'vhtd-val-strong', valText));
    wrap.appendChild(head);

    var inp = document.createElement('input');
    inp.type = 'range';
    inp.className = 'vhtd-range';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(val);
    inp.setAttribute('aria-label', label);
    inp.addEventListener('input', function () {
      onInput(Number(inp.value));
    });
    wrap.appendChild(inp);

    if (hint) wrap.appendChild(el('div', 'vhtd-hint', hint));
    return wrap;
  }

  function renderApp() {
    var rootEl = document.getElementById('valusHousingDeductRoot');
    if (!rootEl) return;
    var st = loadState();

    function redraw() {
      saveState(st);
      rootEl.textContent = '';

      var hero = el('section', 'vhtd-hero');
      hero.appendChild(el('div', 'vhtd-hero-badge', '2026 연말정산 4대 주거공제'));
      hero.appendChild(el('h1', 'vhtd-hero-title', '월세·전세대출·주담대 이자·청약 4대 주거공제 계산기'));
      hero.appendChild(el('p', 'vhtd-hero-sub', '2024~2026 상향된 월세 세액공제(연 1,000만·최대 187만), 전세대출·청약 소득공제(400만), 1주택 주담대 이자 공제(기준시가 6억·최대 2,000만) 환급액을 1초 만에 계산합니다.'));
      rootEl.appendChild(hero);

      var tabs = el('div', 'vhtd-tabs');
      [
        { key: 'tenant', label: '1. 무주택 (월세·전세·청약)' },
        { key: 'owner', label: '2. 1주택 주담대 이자 (2,000만)' },
        { key: 'check', label: '3. 서류·함정 8대 체크표' }
      ].forEach(function (td) {
        var b = el('button', 'vhtd-tab' + (st.activeTab === td.key ? ' is-active' : ''), td.label);
        b.type = 'button';
        b.addEventListener('click', function () { st.activeTab = td.key; redraw(); });
        tabs.appendChild(b);
      });
      rootEl.appendChild(tabs);

      if (st.activeTab === 'tenant') renderTenantTab(rootEl, st, redraw);
      else if (st.activeTab === 'owner') renderOwnerTab(rootEl, st, redraw);
      else renderCheckTab(rootEl, st, redraw);
    }

    redraw();
  }

  function renderTenantTab(rootEl, st, redraw) {
    var res = calcTenantHousingTax(st);
    var grid = el('div', 'vhtd-grid');

    var left = el('section', 'vhtd-card');
    left.appendChild(el('h2', 'vhtd-card-title', '무주택 세입자 주거비 입력'));

    var presets = [
      { label: '월세 85만 + 청약 300 (5,400만)', s: 5400, r: 85, j: 0, c: 300 },
      { label: '반전세 60만 + 전세대출 (6,500만)', s: 6500, r: 60, j: 700, c: 300 },
      { label: '전세대출 1,000만 상환 (7,500만)', s: 7500, r: 0, j: 1000, c: 0 }
    ];
    var pRow = el('div', 'vhtd-preset-row');
    presets.forEach(function (pr) {
      var btn = el('button', 'vhtd-preset-btn', pr.label);
      btn.type = 'button';
      btn.addEventListener('click', function () {
        st.salaryMan = pr.s;
        st.monthlyRentMan = pr.r;
        st.jeonseRepayAnnualMan = pr.j;
        st.cheongyakAnnualMan = pr.c;
        redraw();
      });
      pRow.appendChild(btn);
    });
    left.appendChild(pRow);

    left.appendChild(makeSliderField('연간 총급여 (세전 연봉)', fmtMan(st.salaryMan), 2500, 12000, 100, st.salaryMan, '월세 세액공제 8,000만↓ (5,500만↓ 17%) · 청약공제 7,000만↓', function (v) { st.salaryMan = v; redraw(); }));
    left.appendChild(makeSliderField('월세 지출액 (관리비 제외)', fmtMan(st.monthlyRentMan) + '/월', 0, 150, 5, st.monthlyRentMan, '연간 ' + fmtMan(st.monthlyRentMan * 12) + ' (세액공제 한도 연 1,000만)', function (v) { st.monthlyRentMan = v; redraw(); }));
    left.appendChild(makeSliderField('전세대출 연간 원리금 상환액', fmtMan(st.jeonseRepayAnnualMan), 0, 1500, 50, st.jeonseRepayAnnualMan, '원금 + 이자 상환액의 40% 소득공제 (청약과 합산 연 400만 한도)', function (v) { st.jeonseRepayAnnualMan = v; redraw(); }));
    left.appendChild(makeSliderField('청약통장 연간 납입액', fmtMan(st.cheongyakAnnualMan), 0, 300, 10, st.cheongyakAnnualMan, '2024~2026 연 300만 한도 40%(최대 120만 공제) · 무주택확인서 필수', function (v) { st.cheongyakAnnualMan = v; redraw(); }));

    var right = el('section', 'vhtd-card');
    right.appendChild(el('h2', 'vhtd-card-title', '무주택 3대 주거공제 예상 환급액'));

    var banner = el('div', 'vhtd-kpi-banner');
    banner.appendChild(el('div', 'vhtd-kpi-label', '월세 · 전세대출 · 청약통장 통합 예상 환급액 (지방세 포함)'));
    banner.appendChild(el('div', 'vhtd-kpi-main', res.totalRefundMan.toFixed(1) + '만 원 환급'));
    banner.appendChild(el('div', 'vhtd-kpi-sub', '월세 ' + res.rentRefundMan.toFixed(1) + '만 + 전세대출 ' + res.jeonseRefundMan.toFixed(1) + '만 + 청약 ' + res.cheongyakRefundMan.toFixed(1) + '만 (한계세율 ' + res.marginalRatePct + '%)'));
    right.appendChild(banner);

    var kGrid = el('div', 'vhtd-kpi-grid');
    [
      { k: '월세 세액공제 (' + res.rentRatePct + '%)', v: res.rentEligible ? res.rentRefundMan.toFixed(1) + '만 원' : '8천 초과 미대상', cls: 'is-green' },
      { k: '전세+청약 소득공제', v: fmtMan(res.combinedDedMan) + ' / 400만', cls: 'is-blue' },
      { k: '전세대출 환급액', v: res.jeonseRefundMan.toFixed(1) + '만 원', cls: '' },
      { k: '청약통장 환급액', v: res.cheongyakEligible ? res.cheongyakRefundMan.toFixed(1) + '만 원' : '7천 초과 미대상', cls: '' }
    ].forEach(function (s) {
      var box = el('div', 'vhtd-stat-box');
      box.appendChild(el('div', 'vhtd-stat-k', s.k));
      box.appendChild(el('div', 'vhtd-stat-v ' + s.cls, s.v));
      kGrid.appendChild(box);
    });
    right.appendChild(kGrid);

    var svgBox = el('div', 'vhtd-svg-box');
    svgBox.appendChild(buildTenantSvg(res));
    right.appendChild(svgBox);

    var call = el('div', 'vhtd-callout');
    var stg = document.createElement('strong');
    stg.textContent = '12월 필수 챙김: ';
    call.appendChild(stg);
    call.appendChild(document.createTextNode('월세 세액공제는 집주인 동의 없이 전입신고·임대차계약서·이체증만으로 연 최대 187만 원(지방세 포함)을 돌려받습니다. 청약저축 공제는 12월 31일 전 은행 앱에서 무주택확인서를 꼭 등록하세요.'));
    right.appendChild(call);

    var copyBtn = el('button', 'vhtd-copy-btn', '내 주거공제 환급액 3줄 복사');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', function () {
      var txt = '[2026 연말정산 무주택 주거공제] 연봉 ' + fmtMan(st.salaryMan) + '\n'
        + '월세 ' + res.rentRefundMan.toFixed(1) + '만 + 전세대출 ' + res.jeonseRefundMan.toFixed(1) + '만 + 청약 ' + res.cheongyakRefundMan.toFixed(1) + '만 = 총 ' + res.totalRefundMan.toFixed(1) + '만 원 환급 예상';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () {
          copyBtn.textContent = '복사 완료!';
          setTimeout(function () { copyBtn.textContent = '내 주거공제 환급액 3줄 복사'; }, 1800);
        });
      }
    });
    right.appendChild(copyBtn);

    grid.appendChild(left);
    grid.appendChild(right);
    rootEl.appendChild(grid);
  }

  function renderOwnerTab(rootEl, st, redraw) {
    var ow = calcMortgageInterestTax({
      salaryMan: st.mSalaryMan,
      annualInterestMan: st.annualInterestMan,
      loanType: st.loanType,
      under6EokStd: st.under6EokStd
    });

    var grid = el('div', 'vhtd-grid');
    var left = el('section', 'vhtd-card');
    left.appendChild(el('h2', 'vhtd-card-title', '1주택 주담대 이자 조건 입력'));

    left.appendChild(makeSliderField('연간 총급여 (세전 연봉)', fmtMan(st.mSalaryMan), 3000, 18000, 200, st.mSalaryMan, '예상 한계세율 ' + ow.marginalRatePct + '% (소득 제한 없음)', function (v) { st.mSalaryMan = v; redraw(); }));
    left.appendChild(makeSliderField('연간 주담대 이자 납입액', fmtMan(st.annualInterestMan), 100, 2500, 50, st.annualInterestMan, '원금 제외 순수 이자 납입 합계 (예: 3.5억 × 4% = 연 1,400만)', function (v) { st.annualInterestMan = v; redraw(); }));

    var fStd = el('div', 'vhtd-field');
    fStd.appendChild(el('span', 'vhtd-label', '취득 당시 주택 기준시가 (공시가격)'));
    var tStd = el('div', 'vhtd-toggle-row');
    var bY = el('button', 'vhtd-toggle-btn' + (st.under6EokStd ? ' is-on' : ''), '기준시가 6억 이하 (통과)');
    var bN = el('button', 'vhtd-toggle-btn' + (!st.under6EokStd ? ' is-on' : ''), '기준시가 6억 초과 (제외)');
    bY.type = 'button'; bN.type = 'button';
    bY.addEventListener('click', function () { st.under6EokStd = true; redraw(); });
    bN.addEventListener('click', function () { st.under6EokStd = false; redraw(); });
    tStd.appendChild(bY); tStd.appendChild(bN);
    fStd.appendChild(tStd);
    left.appendChild(fStd);

    var fType = el('div', 'vhtd-field');
    fType.appendChild(el('span', 'vhtd-label', '주담대 상환기간 · 금리 방식'));
    var tType = el('div', 'vhtd-toggle-row');
    [
      { k: '15_both', l: '15년+ 고정&비거치 (2,000만)' },
      { k: '15_one', l: '15년+ 고정OR비거치 (1,800만)' },
      { k: '15_other', l: '15년+ 변동&거치 (800만)' },
      { k: '10_one', l: '10~15년 고정OR비거치 (600만)' }
    ].forEach(function (it) {
      var b = el('button', 'vhtd-toggle-btn' + (st.loanType === it.k ? ' is-on' : ''), it.l);
      b.type = 'button';
      b.addEventListener('click', function () { st.loanType = it.k; redraw(); });
      tType.appendChild(b);
    });
    fType.appendChild(tType);
    left.appendChild(fType);

    var right = el('section', 'vhtd-card');
    right.appendChild(el('h2', 'vhtd-card-title', '주담대 이자 소득공제 예상 환급액'));

    var banner = el('div', 'vhtd-kpi-banner is-blue');
    banner.appendChild(el('div', 'vhtd-kpi-label', ow.under6EokStd ? '주담대 이자 공제 예상 환급액 (최대 한도 ' + fmtMan(ow.capMan) + ')' : '취득 당시 기준시가 6억 초과로 공제 대상 제외'));
    banner.appendChild(el('div', 'vhtd-kpi-main is-blue', ow.refundMan.toFixed(1) + '만 원 환급'));
    banner.appendChild(el('div', 'vhtd-kpi-sub', '인정 소득공제 ' + fmtMan(ow.appliedDedMan) + ' × 한계세율 ' + ow.marginalRatePct + '% (소득 상한 없이 1주택 세대주 적용)'));
    right.appendChild(banner);

    var tWrap = el('div', 'vhtd-table-wrap');
    var tbl = el('table', 'vhtd-table');
    var thead = document.createElement('thead');
    var trH = document.createElement('tr');
    ['상환 조건 (2026 상향)', '최대 한도', '예상 환급액'].forEach(function (h) { trH.appendChild(el('th', '', h)); });
    thead.appendChild(trH);
    tbl.appendChild(thead);

    var tbody = document.createElement('tbody');
    ow.compareRows.forEach(function (row) {
      var tr = document.createElement('tr');
      if (row.key === st.loanType) tr.className = 'is-active';
      tr.appendChild(el('td', '', row.label));
      tr.appendChild(el('td', '', fmtMan(row.capMan)));
      var tdR = el('td', '', row.refundMan.toFixed(1) + '만 원');
      tdR.style.fontWeight = '800';
      tr.appendChild(tdR);
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);
    tWrap.appendChild(tbl);
    right.appendChild(tWrap);

    var call = el('div', 'vhtd-callout');
    call.style.marginTop = '12px';
    var stg = document.createElement('strong');
    stg.textContent = '주담대 이자 공제 핵심: ';
    call.appendChild(stg);
    call.appendChild(document.createTextNode('취득 당시 실거래가가 8~9억 원이어도 공시가격(기준시가)이 6억 원 이하였다면 15년 이상 고정+비거치 조건으로 연간 최대 2,000만 원 소득공제(한계 26.4% 시 528만 원 환급)를 받을 수 있습니다.'));
    right.appendChild(call);

    grid.appendChild(left);
    grid.appendChild(right);
    rootEl.appendChild(grid);
  }

  function renderCheckTab(rootEl, st, redraw) {
    var card = el('section', 'vhtd-card');
    var done = 0;
    HOUSING_CHECKLIST.forEach(function (it) { if (st.checkedIds[it.id]) done += 1; });
    card.appendChild(el('h2', 'vhtd-card-title', '4대 주거공제 서류·함정 8대 체크표 (' + done + '/' + HOUSING_CHECKLIST.length + ')'));

    var list = el('div', 'vhtd-check-list');
    HOUSING_CHECKLIST.forEach(function (it) {
      var checked = Boolean(st.checkedIds[it.id]);
      var row = el('label', 'vhtd-check-item' + (checked ? ' is-checked' : ''));
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'vhtd-check-box';
      cb.checked = checked;
      cb.addEventListener('change', function () {
        st.checkedIds[it.id] = cb.checked;
        redraw();
      });
      row.appendChild(cb);

      var body = el('div', 'vhtd-check-body');
      body.appendChild(el('div', 'vhtd-check-title', it.title));
      body.appendChild(el('div', 'vhtd-check-tip', it.tip));
      row.appendChild(body);
      list.appendChild(row);
    });
    card.appendChild(list);
    rootEl.appendChild(card);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderApp);
  } else {
    renderApp();
  }
})(typeof window !== 'undefined' ? window : globalThis);

/* VALUS LAB 2026 육아휴직급여(6+6 부모육아휴직) & 실업급여·조기재취업수당 1초 계산기 (0원 로컬 연산) */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'valus_parental_unemp_benefit_v1';

  var BENEFIT_CHECKLIST = [
    { id: 'b1', title: '육아휴직 급여 사후지급금(25%) 폐지 → 휴직 중 100% 전액 매달 수령', tip: '2025년 이후 육아휴직 기간은 복직 후 6개월을 기다리지 않고 매월 100% 전액 입금됩니다.' },
    { id: 'b2', title: '6+6 부모육아휴직제는 자녀 생후 18개월 이내 부모 모두 사용 시 적용', tip: '1개월 250만 → 6개월 450만까지 통상임금 100%를 지급하며, 순차 사용해도 두 번째 부모부터 소급 차액이 입금됩니다.' },
    { id: 'b3', title: '육아휴직 신청은 휴직 개시 예정일 30일 전 회사 제출 + 고용24 온라인 청구', tip: '육아휴직 시작 후 1개월 뒤부터 매달 신청할 수 있으며, 종료일로부터 12개월 이내에 반드시 신청해야 합니다.' },
    { id: 'b4', title: '육아휴직 기간 건강보험료 납부유예 → 복직 후 하한액 기준(60% 경감) 분할 납부', tip: '휴직 중에는 건보료가 유예되고 복직 시 직전 요율이 아닌 대폭 경감된 기준으로 정산됩니다.' },
    { id: 'b5', title: '실업급여 핵심 2조건: 퇴사 전 18개월 중 고용보험 피보험단위기간 180일 + 비자발적 퇴사', tip: '권고사직·계약만료·정년·임금체불 등이 해당하며, 자발적 퇴사라도 통근 왕복 3시간 이상 등 사유는 인정될 수 있습니다.' },
    { id: 'b6', title: '퇴사 직후 회사에 "이직확인서" 발급 요청 + 워크넷 구직등록 후 고용센터 방문', tip: '실업급여는 퇴사 다음 날로부터 12개월이 지나면 남은 일수가 있어도 소멸되니 지체 없이 신청하세요.' },
    { id: 'b7', title: '조기재취업수당: 소정급여일수 1/2 이상 남기고 재취업 + 12개월 계속 근속', tip: '남은 실업급여의 50%를 일시금 보너스로 돌려받습니다(단, 직전 사업주 재고용·2년 내 수급 이력 제외).' },
    { id: 'b8', title: '육아휴직급여·실업급여 모두 100% 비과세 (소득세 0원 · 연말정산/종소세 합산 제외)', tip: '세금을 단 1원도 떼지 않고 전액 입금되므로 실수령 체감 가치가 일반 월급보다 훨씬 높습니다.' }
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
   * 1) 2026 육아휴직급여 (일반 / 6+6 부모육아휴직 / 한부모) 월별·총액 정밀 계산
   */
  function calcParentalLeave(opts) {
    var wageMan = Math.max(100, Number(opts.wageMan) || 350); // 월 통상임금 (만 원)
    var spouseWageMan = Math.max(100, Number(opts.spouseWageMan) || 350);
    var months = Math.max(1, Math.min(18, Math.round(Number(opts.months) || 12)));
    var mode = opts.mode || 'general'; // 'general' | 'parent66' | 'single'
    var floorMan = 70;

    var caps66 = [250, 250, 300, 350, 400, 450];

    function calcOnePerson(wMan, mCount, mMode) {
      var schedule = [];
      var total = 0;
      for (var m = 1; m <= mCount; m++) {
        var pay = 0;
        if (mMode === 'parent66' && m <= 6) {
          pay = Math.min(caps66[m - 1], wMan);
        } else if (mMode === 'single') {
          if (m <= 3) pay = Math.min(300, wMan);
          else if (m <= 6) pay = Math.min(200, wMan);
          else pay = Math.min(160, wMan * 0.8);
        } else {
          if (m <= 3) pay = Math.min(250, wMan);
          else if (m <= 6) pay = Math.min(200, wMan);
          else pay = Math.min(160, wMan * 0.8);
        }
        pay = Math.max(floorMan, Math.round(pay));
        schedule.push({ month: m, payMan: pay });
        total += pay;
      }
      return {
        schedule: schedule,
        totalMan: Math.round(total),
        first6Man: schedule.slice(0, 6).reduce(function (acc, it) { return acc + it.payMan; }, 0),
        avgMonthlyMan: Math.round(total / mCount)
      };
    }

    var primary = calcOnePerson(wageMan, months, mode);
    var spouse = mode === 'parent66' ? calcOnePerson(spouseWageMan, months, 'parent66') : null;
    var generalRef = calcOnePerson(wageMan, months, 'general');

    var coupleTotalMan = spouse ? primary.totalMan + spouse.totalMan : primary.totalMan;
    var coupleFirst6Man = spouse ? primary.first6Man + spouse.first6Man : primary.first6Man;
    var extraVsGeneralOneMan = Math.max(0, primary.totalMan - generalRef.totalMan);

    return {
      mode: mode,
      months: months,
      wageMan: wageMan,
      primary: primary,
      spouse: spouse,
      coupleTotalMan: coupleTotalMan,
      coupleFirst6Man: coupleFirst6Man,
      extraVsGeneralOneMan: extraVsGeneralOneMan
    };
  }

  /**
   * 2) 2026 실업급여 (구직급여) & 조기재취업수당 정밀 계산
   */
  function calcUnemploymentBenefit(opts) {
    var avgMonthlyWageMan = Math.max(150, Number(opts.avgMonthlyWageMan) || 350); // 퇴사 직전 3개월 평균 세전월급
    var insuredYears = Math.max(0.5, Math.min(20, Number(opts.insuredYears) || 4));
    var age50Plus = Boolean(opts.age50Plus);
    var earlyReemployDay = Math.max(0, Number(opts.earlyReemployDay) || 60); // 수급 개시 후 재취업 시점(일)

    // 소정급여일수 산출
    var days = 120;
    if (insuredYears < 1) {
      days = 120;
    } else if (insuredYears < 3) {
      days = age50Plus ? 180 : 150;
    } else if (insuredYears < 5) {
      days = age50Plus ? 210 : 180;
    } else if (insuredYears < 10) {
      days = age50Plus ? 240 : 210;
    } else {
      days = age50Plus ? 270 : 240;
    }

    // 1일 구직급여액 = 평균임금(월급/30) × 60%, 상한 66,000원 / 하한 64,192원 (1일 8시간 기준)
    var dailyRawWon = (avgMonthlyWageMan * 10000 / 30) * 0.60;
    var dailyUpperWon = 66000;
    var dailyLowerWon = 64192;
    var dailyWon = Math.round(Math.min(dailyUpperWon, Math.max(dailyLowerWon, dailyRawWon)));

    var monthly30Man = Math.round((dailyWon * 30) / 10000);
    var totalBenefitMan = Math.round((dailyWon * days) / 10000);

    // 조기재취업수당: 소정급여일수 1/2 이상 남기고 재취업 시 잔여일수의 50% 일시금
    var remainDays = Math.max(0, days - earlyReemployDay);
    var earlyEligible = remainDays >= Math.ceil(days / 2);
    var earlyBonusMan = earlyEligible ? Math.round((dailyWon * remainDays * 0.5) / 10000) : 0;
    var receivedBeforeEarlyMan = Math.round((dailyWon * Math.min(days, earlyReemployDay)) / 10000);

    return {
      days: days,
      monthsApprox: Number((days / 30).toFixed(1)),
      dailyWon: dailyWon,
      isCapped: dailyRawWon >= dailyUpperWon,
      monthly30Man: monthly30Man,
      totalBenefitMan: totalBenefitMan,
      earlyReemployDay: earlyReemployDay,
      remainDays: remainDays,
      earlyEligible: earlyEligible,
      earlyBonusMan: earlyBonusMan,
      receivedBeforeEarlyMan: receivedBeforeEarlyMan,
      earlyTotalWithBonusMan: receivedBeforeEarlyMan + earlyBonusMan
    };
  }

  var engine = {
    BENEFIT_CHECKLIST: BENEFIT_CHECKLIST,
    fmtMan: fmtMan,
    calcParentalLeave: calcParentalLeave,
    calcUnemploymentBenefit: calcUnemploymentBenefit
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engine;
  }
  if (root) {
    root.ValusParentalUnempEngine = engine;
  }

  if (typeof document === 'undefined') return;

  function loadState() {
    var defaults = {
      activeTab: 'parental',
      wageMan: 400,
      spouseWageMan: 400,
      months: 12,
      mode: 'parent66',
      avgMonthlyWageMan: 380,
      insuredYears: 5,
      age50Plus: false,
      earlyReemployDay: 60,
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

  function buildMonthlySvg(schedule) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 580 190');
    svg.setAttribute('class', 'vpub-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '월별 육아휴직급여 수령액 추이 막대 그래프');

    var count = schedule.length;
    var maxPay = 460;
    var chartH = 125;
    var baseY = 152;
    var gap = 6;
    var usableW = 552;
    var barW = Math.max(16, (usableW - gap * (count - 1)) / count);

    schedule.forEach(function (it, idx) {
      var x = 14 + idx * (barW + gap);
      var h = Math.max(10, (it.payMan / maxPay) * chartH);
      var y = baseY - h;

      var rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('x', x.toFixed(1));
      rect.setAttribute('y', y.toFixed(1));
      rect.setAttribute('width', barW.toFixed(1));
      rect.setAttribute('height', h.toFixed(1));
      rect.setAttribute('rx', '5');
      rect.setAttribute('fill', it.month <= 6 ? '#1b64da' : '#10b981');
      svg.appendChild(rect);

      if (count <= 12 || idx % 2 === 0) {
        var topTxt = document.createElementNS(ns, 'text');
        topTxt.setAttribute('x', (x + barW / 2).toFixed(1));
        topTxt.setAttribute('y', (y - 6).toFixed(1));
        topTxt.setAttribute('text-anchor', 'middle');
        topTxt.setAttribute('font-size', count > 12 ? '9' : '10');
        topTxt.setAttribute('font-weight', '800');
        topTxt.setAttribute('fill', '#191f28');
        topTxt.textContent = String(it.payMan);
        svg.appendChild(topTxt);
      }

      var mTxt = document.createElementNS(ns, 'text');
      mTxt.setAttribute('x', (x + barW / 2).toFixed(1));
      mTxt.setAttribute('y', '172');
      mTxt.setAttribute('text-anchor', 'middle');
      mTxt.setAttribute('font-size', count > 12 ? '9' : '10.5');
      mTxt.setAttribute('font-weight', '700');
      mTxt.setAttribute('fill', '#64748b');
      mTxt.textContent = it.month + '월';
      svg.appendChild(mTxt);
    });

    return svg;
  }

  function makeSliderField(label, valText, min, max, step, val, hint, onInput) {
    var wrap = el('div', 'vpub-field');
    var head = el('div', 'vpub-field-head');
    head.appendChild(el('span', 'vpub-label', label));
    head.appendChild(el('span', 'vpub-val-strong', valText));
    wrap.appendChild(head);

    var inp = document.createElement('input');
    inp.type = 'range';
    inp.className = 'vpub-range';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(val);
    inp.setAttribute('aria-label', label);
    inp.addEventListener('input', function () {
      onInput(Number(inp.value));
    });
    wrap.appendChild(inp);

    if (hint) wrap.appendChild(el('div', 'vpub-hint', hint));
    return wrap;
  }

  function renderApp() {
    var rootEl = document.getElementById('valusParentalUnempRoot');
    if (!rootEl) return;
    var st = loadState();

    function redraw() {
      saveState(st);
      rootEl.textContent = '';

      var hero = el('section', 'vpub-hero');
      hero.appendChild(el('div', 'vpub-hero-badge', '2026 육아휴직 6+6·실업급여'));
      hero.appendChild(el('h1', 'vpub-hero-title', '육아휴직급여 6+6 · 실업급여 1초 수령액 계산기'));
      hero.appendChild(el('p', 'vpub-hero-sub', '사후지급금 폐지(100% 전액 수령) 육아휴직급여(일반 월 250만 · 6+6 부부 월 최대 450만)와 구직급여·조기재취업수당 일시금을 1초 만에 계산합니다.'));
      rootEl.appendChild(hero);

      var tabs = el('div', 'vpub-tabs');
      [
        { key: 'parental', label: '1. 육아휴직급여 (6+6·일반)' },
        { key: 'unemp', label: '2. 실업급여·조기재취업수당' },
        { key: 'check', label: '3. 필수 신청 8대 체크표' }
      ].forEach(function (td) {
        var b = el('button', 'vpub-tab' + (st.activeTab === td.key ? ' is-active' : ''), td.label);
        b.type = 'button';
        b.addEventListener('click', function () { st.activeTab = td.key; redraw(); });
        tabs.appendChild(b);
      });
      rootEl.appendChild(tabs);

      if (st.activeTab === 'parental') renderParentalTab(rootEl, st, redraw);
      else if (st.activeTab === 'unemp') renderUnempTab(rootEl, st, redraw);
      else renderCheckTab(rootEl, st, redraw);
    }

    redraw();
  }

  function renderParentalTab(rootEl, st, redraw) {
    var res = calcParentalLeave(st);
    var grid = el('div', 'vpub-grid');

    var left = el('section', 'vpub-card');
    left.appendChild(el('h2', 'vpub-card-title', '육아휴직 조건 입력'));

    var presets = [
      { label: '일반 12개월 (월 350만)', mode: 'general', wage: 350, sp: 350, m: 12 },
      { label: '6+6 부부 6개월 (각 450만)', mode: 'parent66', wage: 450, sp: 450, m: 6 },
      { label: '6+6 부부 12개월 (각 450만)', mode: 'parent66', wage: 450, sp: 450, m: 12 },
      { label: '한부모 12개월 (월 350만)', mode: 'single', wage: 350, sp: 350, m: 12 }
    ];
    var pRow = el('div', 'vpub-preset-row');
    presets.forEach(function (pr) {
      var btn = el('button', 'vpub-preset-btn', pr.label);
      btn.type = 'button';
      btn.addEventListener('click', function () {
        st.mode = pr.mode;
        st.wageMan = pr.wage;
        st.spouseWageMan = pr.sp;
        st.months = pr.m;
        redraw();
      });
      pRow.appendChild(btn);
    });
    left.appendChild(pRow);

    var fMode = el('div', 'vpub-field');
    fMode.appendChild(el('span', 'vpub-label', '적용 제도 유형'));
    var tMode = el('div', 'vpub-toggle-row');
    [
      { key: 'general', label: '일반 (월250만)' },
      { key: 'parent66', label: '6+6 부모제' },
      { key: 'single', label: '한부모 (월300만)' }
    ].forEach(function (m) {
      var b = el('button', 'vpub-toggle-btn' + (st.mode === m.key ? ' is-on' : ''), m.label);
      b.type = 'button';
      b.addEventListener('click', function () { st.mode = m.key; redraw(); });
      tMode.appendChild(b);
    });
    fMode.appendChild(tMode);
    left.appendChild(fMode);

    left.appendChild(makeSliderField('본인 월 통상임금 (세전)', fmtMan(st.wageMan), 150, 600, 10, st.wageMan, '기본급 + 고정 수당 기준 (비과세 전액 수령)', function (v) { st.wageMan = v; redraw(); }));
    if (st.mode === 'parent66') {
      left.appendChild(makeSliderField('배우자 월 통상임금 (세전)', fmtMan(st.spouseWageMan), 150, 600, 10, st.spouseWageMan, '자녀 생후 18개월 이내 부모 모두 육아휴직 사용 시 6+6 적용', function (v) { st.spouseWageMan = v; redraw(); }));
    }
    left.appendChild(makeSliderField('육아휴직 사용 기간', st.months + '개월', 1, 18, 1, st.months, '부모 각 3개월 이상 사용 시 1인 최대 18개월까지 연장 가능', function (v) { st.months = v; redraw(); }));

    var right = el('section', 'vpub-card');
    right.appendChild(el('h2', 'vpub-card-title', '2026 육아휴직급여 비과세 수령액'));

    var banner = el('div', 'vpub-kpi-banner');
    banner.appendChild(el('div', 'vpub-kpi-label', st.mode === 'parent66' ? '부부 합산 총 수령액 (' + st.months + '개월 · 전액 비과세)' : '본인 총 수령액 (' + st.months + '개월 · 사후지급 폐지 100%)'));
    banner.appendChild(el('div', 'vpub-kpi-main', fmtMan(st.mode === 'parent66' ? res.coupleTotalMan : res.primary.totalMan)));
    var sub = st.mode === 'parent66'
      ? '본인 ' + fmtMan(res.primary.totalMan) + ' + 배우자 ' + fmtMan(res.spouse.totalMan) + ' · 첫 6개월 부부 합산 ' + fmtMan(res.coupleFirst6Man) + ' (일반 대비 1인 +' + fmtMan(res.extraVsGeneralOneMan) + ')'
      : '월평균 ' + fmtMan(res.primary.avgMonthlyMan) + ' · 첫 6개월 합계 ' + fmtMan(res.primary.first6Man) + ' · 사후지급 공제 0원';
    banner.appendChild(el('div', 'vpub-kpi-sub', sub));
    right.appendChild(banner);

    var kGrid = el('div', 'vpub-kpi-grid');
    [
      { k: '본인 총 수령액', v: fmtMan(res.primary.totalMan), cls: 'is-green' },
      { k: '본인 월평균 수령액', v: fmtMan(res.primary.avgMonthlyMan), cls: 'is-blue' },
      { k: '첫 6개월 본인 수령액', v: fmtMan(res.primary.first6Man), cls: '' },
      { k: '일반 대비 1인 추가 혜택', v: res.extraVsGeneralOneMan > 0 ? '+' + fmtMan(res.extraVsGeneralOneMan) : '일반 기준 적용', cls: res.extraVsGeneralOneMan > 0 ? 'is-green' : '' }
    ].forEach(function (s) {
      var box = el('div', 'vpub-stat-box');
      box.appendChild(el('div', 'vpub-stat-k', s.k));
      box.appendChild(el('div', 'vpub-stat-v ' + s.cls, s.v));
      kGrid.appendChild(box);
    });
    right.appendChild(kGrid);

    var svgBox = el('div', 'vpub-svg-box');
    svgBox.appendChild(buildMonthlySvg(res.primary.schedule));
    right.appendChild(svgBox);

    var call = el('div', 'vpub-callout');
    var stg = document.createElement('strong');
    stg.textContent = '실전 핵심 팁: ';
    call.appendChild(stg);
    call.appendChild(document.createTextNode('2025~2026 개편으로 사후지급금 25%가 전면 폐지되어 매달 100% 비과세로 입금됩니다. 자녀 생후 18개월 내 부부가 6+6을 활용하면 첫 6개월만으로도 최대 4,000만 원(각 2,000만)을 받을 수 있습니다.'));
    right.appendChild(call);

    var copyBtn = el('button', 'vpub-copy-btn', '내 육아휴직 수령액 3줄 복사');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', function () {
      var txt = '[2026 육아휴직급여 진단] ' + (st.mode === 'parent66' ? '6+6 부모육아휴직' : (st.mode === 'single' ? '한부모 특례' : '일반 육아휴직'))
        + ' ' + st.months + '개월\n본인 총 ' + fmtMan(res.primary.totalMan)
        + (res.spouse ? ' + 배우자 ' + fmtMan(res.spouse.totalMan) + ' = 부부 합산 ' + fmtMan(res.coupleTotalMan) : ' (월평균 ' + fmtMan(res.primary.avgMonthlyMan) + ')')
        + ' · 전액 비과세';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () {
          copyBtn.textContent = '복사 완료!';
          setTimeout(function () { copyBtn.textContent = '내 육아휴직 수령액 3줄 복사'; }, 1800);
        });
      }
    });
    right.appendChild(copyBtn);

    grid.appendChild(left);
    grid.appendChild(right);
    rootEl.appendChild(grid);
  }

  function renderUnempTab(rootEl, st, redraw) {
    var u = calcUnemploymentBenefit(st);
    var grid = el('div', 'vpub-grid');

    var left = el('section', 'vpub-card');
    left.appendChild(el('h2', 'vpub-card-title', '실업급여 · 조기재취업 조건 입력'));

    left.appendChild(makeSliderField('퇴사 전 3개월 월평균 세전급여', fmtMan(st.avgMonthlyWageMan), 180, 700, 10, st.avgMonthlyWageMan, '월 330만 이상이면 1일 상한 66,000원(월 198만) 적용', function (v) { st.avgMonthlyWageMan = v; redraw(); }));
    left.appendChild(makeSliderField('고용보험 가입기간', st.insuredYears + '년', 0.5, 15, 0.5, st.insuredYears, '1년 미만 120일 ~ 10년 이상 최대 240일(50세+ 270일)', function (v) { st.insuredYears = v; redraw(); }));

    var fAge = el('div', 'vpub-field');
    fAge.appendChild(el('span', 'vpub-label', '퇴사일 기준 연령 구간'));
    var tAge = el('div', 'vpub-toggle-row is-two');
    var bU50 = el('button', 'vpub-toggle-btn' + (!st.age50Plus ? ' is-on' : ''), '만 50세 미만');
    var bO50 = el('button', 'vpub-toggle-btn' + (st.age50Plus ? ' is-on' : ''), '만 50세 이상 · 장애인');
    bU50.type = 'button'; bO50.type = 'button';
    bU50.addEventListener('click', function () { st.age50Plus = false; redraw(); });
    bO50.addEventListener('click', function () { st.age50Plus = true; redraw(); });
    tAge.appendChild(bU50); tAge.appendChild(bO50);
    fAge.appendChild(tAge);
    left.appendChild(fAge);

    left.appendChild(makeSliderField('조기재취업 시점 (수급 개시 후)', st.earlyReemployDay + '일 차 재취업', 15, Math.max(30, u.days - 10), 5, Math.min(st.earlyReemployDay, u.days - 10), '소정급여일수 1/2(' + Math.floor(u.days / 2) + '일) 이전 재취업 + 12개월 근속 시 잔여 50% 일시금', function (v) { st.earlyReemployDay = v; redraw(); }));

    var right = el('section', 'vpub-card');
    right.appendChild(el('h2', 'vpub-card-title', '2026 실업급여 · 조기재취업수당 진단'));

    var banner = el('div', 'vpub-kpi-banner is-blue');
    banner.appendChild(el('div', 'vpub-kpi-label', '총 구직급여 수령액 (' + u.days + '일 · 약 ' + u.monthsApprox + '개월 · 비과세)'));
    banner.appendChild(el('div', 'vpub-kpi-main is-blue', fmtMan(u.totalBenefitMan)));
    banner.appendChild(el('div', 'vpub-kpi-sub', '1일 지급액 ' + u.dailyWon.toLocaleString('ko-KR') + '원' + (u.isCapped ? ' (상한 적용)' : '') + ' · 30일 기준 약 ' + fmtMan(u.monthly30Man)));
    right.appendChild(banner);

    var tWrap = el('div', 'vpub-table-wrap');
    var tbl = el('table', 'vpub-table');
    var tbody = document.createElement('tbody');
    [
      ['소정급여일수 (수급기간)', u.days + '일 (약 ' + u.monthsApprox + '개월)'],
      ['1일 구직급여액 / 30일 환산', u.dailyWon.toLocaleString('ko-KR') + '원 / 월 약 ' + fmtMan(u.monthly30Man)],
      ['만기 수령 시 총액 (비과세)', fmtMan(u.totalBenefitMan)],
      [u.earlyReemployDay + '일 차 조기재취업 판정', u.earlyEligible ? '대상 통과 (잔여 ' + u.remainDays + '일 ≥ 절반)' : '미충족 (잔여 ' + u.remainDays + '일 < 절반)'],
      ['조기재취업수당 일시금 (12개월 근속 후)', u.earlyEligible ? '+' + fmtMan(u.earlyBonusMan) + ' 보너스' : '0원']
    ].forEach(function (pair) {
      var tr = document.createElement('tr');
      tr.appendChild(el('td', '', pair[0]));
      var tdV = el('td', '', pair[1]);
      tdV.style.fontWeight = '800';
      tdV.style.textAlign = 'right';
      tr.appendChild(tdV);
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);
    tWrap.appendChild(tbl);
    right.appendChild(tWrap);

    var call = el('div', 'vpub-callout');
    call.style.marginTop = '12px';
    var stg = document.createElement('strong');
    stg.textContent = '조기재취업수당 전략: ';
    call.appendChild(stg);
    call.appendChild(document.createTextNode('소정급여일수 ' + u.days + '일 중 절반(' + Math.floor(u.days / 2) + '일) 안에 재취업해 12개월 이상 근속하면, 새 월급을 받으면서도 남은 실업급여의 50%(' + fmtMan(u.earlyBonusMan) + ')를 비과세 일시금으로 추가 수령합니다.'));
    right.appendChild(call);

    grid.appendChild(left);
    grid.appendChild(right);
    rootEl.appendChild(grid);
  }

  function renderCheckTab(rootEl, st, redraw) {
    var card = el('section', 'vpub-card');
    var done = 0;
    BENEFIT_CHECKLIST.forEach(function (it) { if (st.checkedIds[it.id]) done += 1; });
    card.appendChild(el('h2', 'vpub-card-title', '육아휴직·실업급여 필수 신청 8대 체크표 (' + done + '/' + BENEFIT_CHECKLIST.length + ')'));

    var list = el('div', 'vpub-check-list');
    BENEFIT_CHECKLIST.forEach(function (it) {
      var checked = Boolean(st.checkedIds[it.id]);
      var row = el('label', 'vpub-check-item' + (checked ? ' is-checked' : ''));
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'vpub-check-box';
      cb.checked = checked;
      cb.addEventListener('change', function () {
        st.checkedIds[it.id] = cb.checked;
        redraw();
      });
      row.appendChild(cb);

      var body = el('div', 'vpub-check-body');
      body.appendChild(el('div', 'vpub-check-title', it.title));
      body.appendChild(el('div', 'vpub-check-tip', it.tip));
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

/* VALUS LAB 2026 연말정산 신용카드·체크카드 25% 황금비율 소득공제 & 맞벌이 몰아주기 계산기 (0원 로컬 연산) */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'valus_credit_card_tax_refund_v1';

  var CARD_CHECKLIST = [
    { id: 'c1', title: '연봉의 25%까지는 혜택 좋은 신용카드, 25% 초과분부터는 체크카드·현금영수증(30%)', tip: '25% 문턱은 공제율이 낮은 신용카드(15%)부터 먼저 소진되므로 25%까지 신용카드로 포인트를 챙기는 것이 정석입니다.' },
    { id: 'c2', title: '기본 한도(300만)를 다 채웠다면 전통시장·대중교통(40%)으로 추가 한도 300만 활용', tip: '총급여 7,000만 이하는 기본 300만 + 추가 300만(전통시장·대중교통·도서/공연/체육시설) = 최대 600만 소득공제가 열립니다.' },
    { id: 'c3', title: '의료비 · 미취학 아동 학원비 · 중고생 교복비는 "카드 소득공제 + 세액공제" 중복 가능!', tip: '의료비를 카드로 결제하면 카드 소득공제(15~30%)와 의료비 세액공제(15%)를 둘 다 받는 최고의 중복 혜택입니다.' },
    { id: 'c4', title: '중고차 구입비의 10%는 카드 소득공제 인정 (신차 구입·리스료는 제외)', tip: '중고차를 체크카드나 현금영수증으로 사면 구입액의 10%에 대해 30% 공제가 적용됩니다.' },
    { id: 'c5', title: '카드 공제 제외 항목 체크: 아파트 관리비·공과금·보험료·통신비·국세·해외결제', tip: '연간 카드 명세서 합계에서 관리비·보험료·해외직구 금액을 빼야 정확한 25% 문턱 도달 여부를 알 수 있습니다.' },
    { id: 'c6', title: '월세 세액공제(15~17%) 대상자는 월세 현금영수증 소득공제와 중복 불가', tip: '대부분의 무주택 직장인은 월세 현금영수증(30% 소득공제)보다 월세 세액공제(15~17% 직접 차감)가 훨씬 유리합니다.' },
    { id: 'c7', title: '맞벌이 부부는 25% 문턱이 낮은 배우자 vs 세율이 높은 배우자 몰아주기 필수 시뮬', tip: '부부 합산 지출이 각자 25%를 겨우 넘는 수준이면 한 사람에게 몰아줘야 문턱 손실 없이 수십만 원을 더 돌려받습니다.' },
    { id: 'c8', title: '12월 31일 23:59 결제 승인분까지 올해 귀속 (11월 홈택스 미리보기 점검 필수)', tip: '연말에 한도가 남았다면 12월 생필품·전통시장 장보기·체크카드 전환으로 마지막 환급액을 꽉 채우세요.' }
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

  /** 총급여(만 원) 기준 예상 한계세율(지방소득세 10% 포함, %) */
  function estimateMarginalTaxRatePct(salaryMan) {
    var s = Math.max(0, Number(salaryMan) || 0);
    // 근로소득공제 + 평균 인적·4대보험 공제 반영 근사 과세표준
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
   * 1) 2026 신용카드·체크카드·전통시장/대중교통 소득공제 & 실제 환급액 정밀 계산
   */
  function calcCardDeduction(opts) {
    var salaryMan = Math.max(2000, Number(opts.salaryMan) || 6000);
    var creditMan = Math.max(0, Number(opts.creditMan) || 0);
    var checkCashMan = Math.max(0, Number(opts.checkCashMan) || 0);
    var cultureGymMan = Math.max(0, Number(opts.cultureGymMan) || 0); // 도서·공연·헬스/수영장 (7천↓ 30%)
    var marketTransitMan = Math.max(0, Number(opts.marketTransitMan) || 0); // 전통시장·대중교통 (40%)

    var thresholdMan = salaryMan * 0.25;
    var under70M = salaryMan <= 7000;
    var baseCapMan = under70M ? 300 : 250;
    var extraCapMan = under70M ? 300 : 200;

    // 7,000만 초과자는 도서·공연·체육시설이 일반 카드 구간(체크/신용)으로 편입(여기서는 30% 추가공제 미적용 -> 일반 15% 처리)
    var effCredit = under70M ? creditMan : creditMan + cultureGymMan;
    var effCheck = checkCashMan;
    var effCulture = under70M ? cultureGymMan : 0;
    var effMarket = marketTransitMan;

    var totalSpendMan = creditMan + checkCashMan + cultureGymMan + marketTransitMan;

    // 25% 최저사용금액을 공제율 낮은 순서(신용15% -> 체크30% -> 도서/체육30% -> 전통/교통40%)로 순차 차감
    var remThresh = thresholdMan;
    function consumeThresh(amt) {
      var used = Math.min(amt, remThresh);
      remThresh -= used;
      return amt - used;
    }

    var netCredit = consumeThresh(effCredit);
    var netCheck = consumeThresh(effCheck);
    var netCulture = consumeThresh(effCulture);
    var netMarket = consumeThresh(effMarket);

    var dedCredit = netCredit * 0.15;
    var dedCheck = netCheck * 0.30;
    var dedCulture = netCulture * 0.30;
    var dedMarket = netMarket * 0.40;

    // 기본 공제 대상(신용 + 체크)은 기본 한도 적용, 초과분 중 추가공제 항목(전통·교통·문화체육)은 추가 한도 적용
    var rawAllDed = dedCredit + dedCheck + dedCulture + dedMarket;
    var baseAppliedMan = Math.min(baseCapMan, rawAllDed);
    var overflowAfterBase = Math.max(0, rawAllDed - baseCapMan);
    var extraPoolMan = dedCulture + dedMarket;
    var extraAppliedMan = Math.min(extraCapMan, Math.min(overflowAfterBase, extraPoolMan));
    var totalDeductionMan = baseAppliedMan + extraAppliedMan;

    var marginalRatePct = estimateMarginalTaxRatePct(salaryMan);
    var refundMan = totalDeductionMan * (marginalRatePct / 100);

    // 비교군 (A) 같은 총지출을 신용카드 100%로만 썼을 때
    var allCreditOver = Math.max(0, totalSpendMan - thresholdMan);
    var allCreditDed = Math.min(baseCapMan, allCreditOver * 0.15);
    var allCreditRefundMan = allCreditDed * (marginalRatePct / 100);

    // 비교군 (B) 같은 총지출을 25% 문턱까지 신용 + 초과분 전액 체크/현금(30%) + 기존 전통/교통 유지
    var optCredit = Math.min(totalSpendMan - marketTransitMan, thresholdMan);
    var optCheck = Math.max(0, totalSpendMan - marketTransitMan - optCredit);
    var optNetCheck = Math.max(0, optCheck - Math.max(0, thresholdMan - optCredit));
    var optNetMarket = Math.max(0, marketTransitMan - Math.max(0, thresholdMan - optCredit - optCheck));
    var optRaw = optNetCheck * 0.30 + optNetMarket * 0.40;
    var optBase = Math.min(baseCapMan, optRaw);
    var optExtra = Math.min(extraCapMan, Math.min(Math.max(0, optRaw - baseCapMan), optNetMarket * 0.40));
    var optTotalDed = optBase + optExtra;
    var optRefundMan = optTotalDed * (marginalRatePct / 100);

    var remainBaseCapMan = Math.max(0, baseCapMan - baseAppliedMan);
    var needCheckToFillBaseMan = Math.ceil(remainBaseCapMan / 0.30);

    return {
      salaryMan: Math.round(salaryMan),
      thresholdMan: Math.round(thresholdMan),
      totalSpendMan: Math.round(totalSpendMan),
      baseCapMan: baseCapMan,
      extraCapMan: extraCapMan,
      baseAppliedMan: Math.round(baseAppliedMan),
      extraAppliedMan: Math.round(extraAppliedMan),
      totalDeductionMan: Math.round(totalDeductionMan),
      marginalRatePct: marginalRatePct,
      refundMan: Number(refundMan.toFixed(1)),
      allCreditDedMan: Math.round(allCreditDed),
      allCreditRefundMan: Number(allCreditRefundMan.toFixed(1)),
      optDedMan: Math.round(optTotalDed),
      optRefundMan: Number(optRefundMan.toFixed(1)),
      gainVsAllCreditMan: Number(Math.max(0, optRefundMan - allCreditRefundMan).toFixed(1)),
      remainBaseCapMan: Math.round(remainBaseCapMan),
      needCheckToFillBaseMan: needCheckToFillBaseMan,
      passedThreshold: totalSpendMan > thresholdMan
    };
  }

  /**
   * 2) 맞벌이 부부 카드 몰아주기 (5:5 분산 vs A몰아주기 vs B몰아주기) 승자 판정
   */
  function calcCoupleCardStrategy(opts) {
    var salaryAMan = Math.max(2000, Number(opts.salaryAMan) || 8500);
    var salaryBMan = Math.max(2000, Number(opts.salaryBMan) || 4800);
    var totalSpendMan = Math.max(500, Number(opts.totalSpendMan) || 3200);
    var checkSharePct = Math.max(0, Math.min(100, Number(opts.checkSharePct) || 40));

    function evalSplit(spendA, spendB) {
      var aCheck = spendA * (checkSharePct / 100);
      var aCredit = spendA - aCheck;
      var bCheck = spendB * (checkSharePct / 100);
      var bCredit = spendB - bCheck;
      var rA = calcCardDeduction({ salaryMan: salaryAMan, creditMan: aCredit, checkCashMan: aCheck, cultureGymMan: 0, marketTransitMan: 0 });
      var rB = calcCardDeduction({ salaryMan: salaryBMan, creditMan: bCredit, checkCashMan: bCheck, cultureGymMan: 0, marketTransitMan: 0 });
      return {
        refundAMan: rA.refundMan,
        refundBMan: rB.refundMan,
        totalRefundMan: Number((rA.refundMan + rB.refundMan).toFixed(1)),
        totalDedMan: rA.totalDeductionMan + rB.totalDeductionMan
      };
    }

    var split50 = evalSplit(totalSpendMan * 0.5, totalSpendMan * 0.5);
    var allA = evalSplit(totalSpendMan, 0);
    var allB = evalSplit(0, totalSpendMan);

    var scenarios = [
      { key: 'split', label: '① 부부 반반 나눠 쓰기 (5:5)', res: split50 },
      { key: 'allA', label: '② 배우자 A(' + fmtMan(salaryAMan) + ')에게 몰아주기', res: allA },
      { key: 'allB', label: '③ 배우자 B(' + fmtMan(salaryBMan) + ')에게 몰아주기', res: allB }
    ];
    scenarios.sort(function (x, y) { return y.res.totalRefundMan - x.res.totalRefundMan; });
    var winner = scenarios[0];
    var gainVsSplit = Number(Math.max(0, winner.res.totalRefundMan - split50.totalRefundMan).toFixed(1));

    return {
      split50: split50,
      allA: allA,
      allB: allB,
      winnerKey: winner.key,
      winnerLabel: winner.label,
      winnerRefundMan: winner.res.totalRefundMan,
      gainVsSplitMan: gainVsSplit
    };
  }

  var engine = {
    CARD_CHECKLIST: CARD_CHECKLIST,
    fmtMan: fmtMan,
    estimateMarginalTaxRatePct: estimateMarginalTaxRatePct,
    calcCardDeduction: calcCardDeduction,
    calcCoupleCardStrategy: calcCoupleCardStrategy
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engine;
  }
  if (root) {
    root.ValusCardRefundEngine = engine;
  }

  if (typeof document === 'undefined') return;

  function loadState() {
    var defaults = {
      activeTab: 'single',
      salaryMan: 6000,
      creditMan: 1600,
      checkCashMan: 900,
      cultureGymMan: 100,
      marketTransitMan: 250,
      salaryAMan: 8500,
      salaryBMan: 4800,
      coupleSpendMan: 3200,
      coupleCheckPct: 45,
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

  function buildRefundCompareSvg(res) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 580 185');
    svg.setAttribute('class', 'vccr-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '신용카드 100% 대비 내 현재 조합과 25% 황금비율 예상 환급액 비교 그래프');

    var maxV = Math.max(res.optRefundMan, res.refundMan, res.allCreditRefundMan, 20) * 1.28;
    var rows = [
      { label: '같은 금액을 신용카드 100%로만 썼을 때', val: res.allCreditRefundMan, color: '#94a3b8' },
      { label: '내 현재 카드 조합 예상 환급액', val: res.refundMan, color: '#1b64da' },
      { label: '25% 문턱 황금비율 (신용25%+체크30%)', val: res.optRefundMan, color: '#10b981' }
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
    var wrap = el('div', 'vccr-field');
    var head = el('div', 'vccr-field-head');
    head.appendChild(el('span', 'vccr-label', label));
    head.appendChild(el('span', 'vccr-val-strong', valText));
    wrap.appendChild(head);

    var inp = document.createElement('input');
    inp.type = 'range';
    inp.className = 'vccr-range';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(val);
    inp.setAttribute('aria-label', label);
    inp.addEventListener('input', function () {
      onInput(Number(inp.value));
    });
    wrap.appendChild(inp);

    if (hint) wrap.appendChild(el('div', 'vccr-hint', hint));
    return wrap;
  }

  function renderApp() {
    var rootEl = document.getElementById('valusCardRefundRoot');
    if (!rootEl) return;
    var st = loadState();

    function redraw() {
      saveState(st);
      rootEl.textContent = '';

      var hero = el('section', 'vccr-hero');
      hero.appendChild(el('div', 'vccr-hero-badge', '2026 카드 소득공제 25% 황금비율'));
      hero.appendChild(el('h1', 'vccr-hero-title', '연말정산 카드 25% 황금비율 · 맞벌이 몰아주기 계산기'));
      hero.appendChild(el('p', 'vccr-hero-sub', '연봉의 25% 문턱까지는 신용카드, 초과분은 체크카드·현금영수증(30%)·전통시장/대중교통(40%)으로 썼을 때 늘어나는 실제 환급액과 맞벌이 몰아주기 승자를 1초 만에 계산합니다.'));
      rootEl.appendChild(hero);

      var tabs = el('div', 'vccr-tabs');
      [
        { key: 'single', label: '1. 25% 황금비율 환급 계산기' },
        { key: 'couple', label: '2. 맞벌이 부부 카드 몰아주기' },
        { key: 'check', label: '3. 12월 막차 · 제외항목 8대 체크' }
      ].forEach(function (td) {
        var b = el('button', 'vccr-tab' + (st.activeTab === td.key ? ' is-active' : ''), td.label);
        b.type = 'button';
        b.addEventListener('click', function () { st.activeTab = td.key; redraw(); });
        tabs.appendChild(b);
      });
      rootEl.appendChild(tabs);

      if (st.activeTab === 'single') renderSingleTab(rootEl, st, redraw);
      else if (st.activeTab === 'couple') renderCoupleTab(rootEl, st, redraw);
      else renderCheckTab(rootEl, st, redraw);
    }

    redraw();
  }

  function renderSingleTab(rootEl, st, redraw) {
    var res = calcCardDeduction(st);
    var grid = el('div', 'vccr-grid');

    var left = el('section', 'vccr-card');
    left.appendChild(el('h2', 'vccr-card-title', '연봉 및 연간 카드 지출액 입력'));

    var presets = [
      { label: '연봉 5,000만 (황금비율)', s: 5000, cr: 1250, ch: 1000, cu: 100, mk: 200 },
      { label: '연봉 6,000만 (신용 몰빵)', s: 6000, cr: 2500, ch: 0, cu: 0, mk: 0 },
      { label: '연봉 6,000만 (풀한도 600)', s: 6000, cr: 1500, ch: 1000, cu: 200, mk: 600 },
      { label: '연봉 9,000만 (고연봉)', s: 9000, cr: 2250, ch: 900, cu: 100, mk: 300 }
    ];
    var pRow = el('div', 'vccr-preset-row');
    presets.forEach(function (pr) {
      var btn = el('button', 'vccr-preset-btn', pr.label);
      btn.type = 'button';
      btn.addEventListener('click', function () {
        st.salaryMan = pr.s;
        st.creditMan = pr.cr;
        st.checkCashMan = pr.ch;
        st.cultureGymMan = pr.cu;
        st.marketTransitMan = pr.mk;
        redraw();
      });
      pRow.appendChild(btn);
    });
    left.appendChild(pRow);

    left.appendChild(makeSliderField('연간 총급여 (세전 연봉)', fmtMan(st.salaryMan), 2500, 15000, 100, st.salaryMan, '25% 최저사용 문턱: ' + fmtMan(res.thresholdMan) + ' · 예상 한계세율 ' + res.marginalRatePct + '%', function (v) { st.salaryMan = v; redraw(); }));
    left.appendChild(makeSliderField('신용카드 연간 사용액 (15%)', fmtMan(st.creditMan), 0, 5000, 50, st.creditMan, '연봉의 25%(' + fmtMan(res.thresholdMan) + ')까지 신용카드 우선 추천', function (v) { st.creditMan = v; redraw(); }));
    left.appendChild(makeSliderField('체크카드 · 현금영수증 (30%)', fmtMan(st.checkCashMan), 0, 3000, 50, st.checkCashMan, '25% 초과분부터 체크카드/현금영수증 사용 시 공제율 2배!', function (v) { st.checkCashMan = v; redraw(); }));
    left.appendChild(makeSliderField('도서·공연·헬스/수영장 (30%)', fmtMan(st.cultureGymMan), 0, 1000, 50, st.cultureGymMan, '총급여 7,000만 이하 추가 공제 대상 (초과 시 일반 합산)', function (v) { st.cultureGymMan = v; redraw(); }));
    left.appendChild(makeSliderField('전통시장 · 대중교통 (40%)', fmtMan(st.marketTransitMan), 0, 1200, 50, st.marketTransitMan, '기본 한도 초과 시에도 추가 한도(' + fmtMan(res.extraCapMan) + ')로 별도 공제', function (v) { st.marketTransitMan = v; redraw(); }));

    var right = el('section', 'vccr-card');
    right.appendChild(el('h2', 'vccr-card-title', '2026 카드 소득공제 예상 환급액'));

    var banner = el('div', 'vccr-kpi-banner' + (res.passedThreshold ? '' : ' is-warn'));
    banner.appendChild(el('div', 'vccr-kpi-label', res.passedThreshold ? '내 현재 카드 조합 예상 세금 환급액 (지방세 포함)' : '25% 최저사용 문턱 미도달 (현재 공제액 0원)'));
    banner.appendChild(el('div', 'vccr-kpi-main' + (res.passedThreshold ? '' : ' is-amber'), res.refundMan.toFixed(1) + '만 원 환급'));
    banner.appendChild(el('div', 'vccr-kpi-sub', '총 소득공제 ' + fmtMan(res.totalDeductionMan) + ' (기본 ' + fmtMan(res.baseAppliedMan) + ' + 추가 ' + fmtMan(res.extraAppliedMan) + ') × 한계세율 ' + res.marginalRatePct + '%'));
    right.appendChild(banner);

    var kGrid = el('div', 'vccr-kpi-grid');
    [
      { k: '25% 최저사용 문턱', v: fmtMan(res.thresholdMan), cls: '' },
      { k: '총 카드 지출액', v: fmtMan(res.totalSpendMan), cls: 'is-blue' },
      { k: '황금비율 시 최대 환급', v: res.optRefundMan.toFixed(1) + '만 원', cls: 'is-green' },
      { k: '신용 몰빵 대비 추가이득', v: '+' + res.gainVsAllCreditMan.toFixed(1) + '만 원', cls: 'is-green' }
    ].forEach(function (s) {
      var box = el('div', 'vccr-stat-box');
      box.appendChild(el('div', 'vccr-stat-k', s.k));
      box.appendChild(el('div', 'vccr-stat-v ' + s.cls, s.v));
      kGrid.appendChild(box);
    });
    right.appendChild(kGrid);

    var svgBox = el('div', 'vccr-svg-box');
    svgBox.appendChild(buildRefundCompareSvg(res));
    right.appendChild(svgBox);

    var call = el('div', 'vccr-callout');
    var stg = document.createElement('strong');
    stg.textContent = '12월 말까지 막차 처방전: ';
    call.appendChild(stg);
    var tip = res.remainBaseCapMan > 0
      ? '기본 한도(' + fmtMan(res.baseCapMan) + ')까지 ' + fmtMan(res.remainBaseCapMan) + '이 남아 있습니다. 남은 기간 체크카드·현금영수증으로 약 ' + fmtMan(res.needCheckToFillBaseMan) + '을 쓰면 기본 한도를 100% 채웁니다.'
      : '기본 한도(' + fmtMan(res.baseCapMan) + ')를 100% 꽉 채우셨습니다! 이제부터는 전통시장·대중교통(40%) 결제만 추가 한도(' + fmtMan(res.extraCapMan) + ')에 반영됩니다.';
    call.appendChild(document.createTextNode(tip));
    right.appendChild(call);

    var copyBtn = el('button', 'vccr-copy-btn', '내 카드 소득공제 결과 3줄 복사');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', function () {
      var txt = '[2026 연말정산 카드 소득공제] 연봉 ' + fmtMan(st.salaryMan) + ' (25% 문턱 ' + fmtMan(res.thresholdMan) + ')\n'
        + '총 소득공제 ' + fmtMan(res.totalDeductionMan) + ' → 예상 환급 ' + res.refundMan.toFixed(1) + '만 원 (황금비율 시 ' + res.optRefundMan.toFixed(1) + '만 원)';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () {
          copyBtn.textContent = '복사 완료!';
          setTimeout(function () { copyBtn.textContent = '내 카드 소득공제 결과 3줄 복사'; }, 1800);
        });
      }
    });
    right.appendChild(copyBtn);

    grid.appendChild(left);
    grid.appendChild(right);
    rootEl.appendChild(grid);
  }

  function renderCoupleTab(rootEl, st, redraw) {
    var cp = calcCoupleCardStrategy({
      salaryAMan: st.salaryAMan,
      salaryBMan: st.salaryBMan,
      totalSpendMan: st.coupleSpendMan,
      checkSharePct: st.coupleCheckPct
    });

    var grid = el('div', 'vccr-grid');
    var left = el('section', 'vccr-card');
    left.appendChild(el('h2', 'vccr-card-title', '맞벌이 부부 연봉 · 합산 지출 입력'));

    left.appendChild(makeSliderField('배우자 A 연봉 (고소득 쪽)', fmtMan(st.salaryAMan), 3000, 15000, 200, st.salaryAMan, '25% 문턱 ' + fmtMan(st.salaryAMan * 0.25) + ' · 한계세율 ' + estimateMarginalTaxRatePct(st.salaryAMan) + '%', function (v) { st.salaryAMan = v; redraw(); }));
    left.appendChild(makeSliderField('배우자 B 연봉 (저소득 쪽)', fmtMan(st.salaryBMan), 2500, 12000, 200, st.salaryBMan, '25% 문턱 ' + fmtMan(st.salaryBMan * 0.25) + ' · 한계세율 ' + estimateMarginalTaxRatePct(st.salaryBMan) + '%', function (v) { st.salaryBMan = v; redraw(); }));
    left.appendChild(makeSliderField('부부 연간 합산 카드 지출액', fmtMan(st.coupleSpendMan), 1000, 7000, 100, st.coupleSpendMan, '부부 합산 생활비 카드 결제 총액', function (v) { st.coupleSpendMan = v; redraw(); }));
    left.appendChild(makeSliderField('체크카드·현금영수증 비중', st.coupleCheckPct + '%', 0, 100, 5, st.coupleCheckPct, '전체 지출 중 30% 공제 수단 비율', function (v) { st.coupleCheckPct = v; redraw(); }));

    var right = el('section', 'vccr-card');
    right.appendChild(el('h2', 'vccr-card-title', '맞벌이 카드 몰아주기 승자 판정'));

    var banner = el('div', 'vccr-kpi-banner');
    banner.appendChild(el('div', 'vccr-kpi-label', '최적 전략: ' + cp.winnerLabel));
    banner.appendChild(el('div', 'vccr-kpi-main', '부부 합산 ' + cp.winnerRefundMan.toFixed(1) + '만 원 환급'));
    banner.appendChild(el('div', 'vccr-kpi-sub', '반반 나눠 쓰기(' + cp.split50.totalRefundMan.toFixed(1) + '만) 대비 지출 0원 늘리고 +' + cp.gainVsSplitMan.toFixed(1) + '만 원 더 돌려받습니다.'));
    right.appendChild(banner);

    var tWrap = el('div', 'vccr-table-wrap');
    var tbl = el('table', 'vccr-table');
    var thead = document.createElement('thead');
    var trH = document.createElement('tr');
    ['결제 배분 전략', '부부 소득공제 합계', '부부 합산 환급액'].forEach(function (h) { trH.appendChild(el('th', '', h)); });
    thead.appendChild(trH);
    tbl.appendChild(thead);

    var tbody = document.createElement('tbody');
    [
      { key: 'split', name: '① 반반 나눠 쓰기 (5:5)', r: cp.split50 },
      { key: 'allA', name: '② 배우자 A(' + fmtMan(st.salaryAMan) + ') 몰아주기', r: cp.allA },
      { key: 'allB', name: '③ 배우자 B(' + fmtMan(st.salaryBMan) + ') 몰아주기', r: cp.allB }
    ].forEach(function (item) {
      var tr = document.createElement('tr');
      if (item.key === cp.winnerKey) tr.className = 'is-win';
      tr.appendChild(el('td', '', item.name + (item.key === cp.winnerKey ? ' ★승' : '')));
      tr.appendChild(el('td', '', fmtMan(item.r.totalDedMan)));
      var tdR = el('td', '', item.r.totalRefundMan.toFixed(1) + '만 원');
      tdR.style.fontWeight = '800';
      tr.appendChild(tdR);
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);
    tWrap.appendChild(tbl);
    right.appendChild(tWrap);

    var call = el('div', 'vccr-callout');
    call.style.marginTop = '12px';
    var stg = document.createElement('strong');
    stg.textContent = '맞벌이 실전 공식: ';
    call.appendChild(stg);
    call.appendChild(document.createTextNode('지출액이 넉넉해 고소득자(A)의 25% 문턱을 크게 넘길 때는 한계세율이 높은 A 몰아주기가 유리하고, 지출이 적을 때는 문턱이 낮은 저소득자(B)에게 몰아줘 문턱 손실을 없애는 쪽이 압승합니다.'));
    right.appendChild(call);

    grid.appendChild(left);
    grid.appendChild(right);
    rootEl.appendChild(grid);
  }

  function renderCheckTab(rootEl, st, redraw) {
    var card = el('section', 'vccr-card');
    var done = 0;
    CARD_CHECKLIST.forEach(function (it) { if (st.checkedIds[it.id]) done += 1; });
    card.appendChild(el('h2', 'vccr-card-title', '12월 연말정산 카드 공제 8대 필수 체크표 (' + done + '/' + CARD_CHECKLIST.length + ')'));

    var list = el('div', 'vccr-check-list');
    CARD_CHECKLIST.forEach(function (it) {
      var checked = Boolean(st.checkedIds[it.id]);
      var row = el('label', 'vccr-check-item' + (checked ? ' is-checked' : ''));
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'vccr-check-box';
      cb.checked = checked;
      cb.addEventListener('change', function () {
        st.checkedIds[it.id] = cb.checked;
        redraw();
      });
      row.appendChild(cb);

      var body = el('div', 'vccr-check-body');
      body.appendChild(el('div', 'vccr-check-title', it.title));
      body.appendChild(el('div', 'vccr-check-tip', it.tip));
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

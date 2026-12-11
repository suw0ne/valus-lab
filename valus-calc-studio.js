/**
 * VALUS LAB v54.0 — 토스급 한도·세금·청약 통합 스튜디오 (valus-calc-studio.js)
 * - 구형 저퀄 6탭 폼을 완전히 대체하는 3탭 토스 TDS 재무 스튜디오:
 *   1) 📄 부동산 3대 세금 · A4 PDF (valus-tax-report 최상단 통합)
 *   2) ⚡ DSR 한도 · 청약 안전마진 (실시간 원터치 슬라이더 + 30초 마법사 연동)
 *   3) 🧾 연말정산 환급 · 청약가점 84점 (연금/IRP 환급 + 84점 가점 즉시 판정)
 */
(function () {
  'use strict';

  if (window.ValusCalcStudio) return;

  var state = {
    tab: 'tax3', // tax3 | dsr | bonus
    income: 10000,   // 연봉(만원)
    cash: 30000,     // 현금(만원)
    rate: 4.2,       // 금리(%)
    salePrice: 105000, // 분양가(만원)
    optPrice: 3500,    // 확장·옵션(만원)
    compPrice: 128000, // 인근 실거래가(만원)
    salary: 6500,      // 총급여(만원)
    pension: 600,      // 연금저축(만원)
    irp: 300,          // IRP(만원)
    noHomeYr: 10,      // 무주택 기간(년)
    deps: 2,           // 부양가족(명)
    acctYr: 10,        // 청약통장(년)
    jeonseDep: 50000,  // 전세 보증금(만원)
    jeonseLoan: 30000, // 전세대출(만원)
    jeonseRate: 3.8,   // 전세대출 금리(%)
    wolseDep: 5000,    // 월세 보증금(만원)
    wolsePay: 145,     // 월세(만원/월)
    oppRate: 3.5       // 자기자본 예·적금 세후 기회비용(%)
  };

  function fmtMan(v) {
    var n = Math.round(Number(v) || 0);
    var sign = n < 0 ? '-' : '';
    var a = Math.abs(n);
    if (a >= 10000) {
      var eok = Math.floor(a / 10000);
      var rem = a % 10000;
      return sign + eok.toLocaleString('ko-KR') + '억' + (rem > 0 ? ' ' + rem.toLocaleString('ko-KR') + '만' : '');
    }
    return sign + a.toLocaleString('ko-KR') + '만';
  }

  function calcDsrValues() {
    var stressR = (state.rate + 1.5) / 100 / 12;
    var realR = state.rate / 100 / 12;
    var n = 360;
    var maxMonthlyStress = (state.income * 0.40) / 12;
    var fStress = (stressR * Math.pow(1 + stressR, n)) / (Math.pow(1 + stressR, n) - 1);
    var maxLoan = Math.round(maxMonthlyStress / fStress);
    var fReal = (realR * Math.pow(1 + realR, n)) / (Math.pow(1 + realR, n) - 1);
    var monthlyPmt = Math.round(maxLoan * fReal);
    var safePrice = Math.round((state.cash + maxLoan) * 0.96);
    try {
      var uk = Math.max(2, Math.round((safePrice / 10000) * 10) / 10);
      localStorage.setItem('valus_my_budget_uk', String(uk));
      window.dispatchEvent(new CustomEvent('valus:budget-updated', { detail: { budgetUk: uk, enable: false } }));
    } catch (e) {}
    return { maxLoan: maxLoan, monthlyPmt: monthlyPmt, safePrice: safePrice };
  }

  function calcMarginValues() {
    var base = state.salePrice + state.optPrice;
    var taxRate = base <= 60000 ? 0.011 : (base > 90000 ? 0.033 : ((base / 10000 * 2 / 3 - 3) / 100) * 1.1);
    var acqTax = Math.round(base * taxRate);
    var totalCost = base + acqTax;
    var margin = state.compPrice - totalCost;
    var pct = totalCost > 0 ? Math.round((margin / totalCost) * 1000) / 10 : 0;
    return { acqTax: acqTax, totalCost: totalCost, margin: margin, pct: pct };
  }

  function calcYearEndValues() {
    var penCap = Math.min(600, state.pension);
    var totalCap = Math.min(900, penCap + state.irp);
    var rate = state.salary <= 5500 ? 0.165 : 0.132;
    var refund = Math.round(totalCap * rate * 10) / 10;
    return { totalCap: totalCap, ratePct: (rate * 100).toFixed(1), refund: refund };
  }

  function calcCheongyakScore() {
    var sHome = state.noHomeYr >= 15 ? 32 : Math.min(32, state.noHomeYr * 2 + 2);
    var sDep = Math.min(35, 5 + state.deps * 5);
    var sAcct = state.acctYr >= 15 ? 17 : Math.min(17, state.acctYr + 2);
    var total = sHome + sDep + sAcct;
    var tier = total >= 69 ? '서울 핵심 당첨 유력권' : (total >= 58 ? '수도권 인기 단지 가시권' : '추첨제(60%)·특공 병행 권장');
    return { sHome: sHome, sDep: sDep, sAcct: sAcct, total: total, tier: tier };
  }

  function renderDsrPane(el) {
    var d = calcDsrValues();
    var m = calcMarginValues();
    el.innerHTML =
      '<div class="vcs-grid">' +
        '<div class="vcs-card">' +
          '<div class="vcs-card-head"><h3 class="vcs-card-title">🏦 2026 스트레스 DSR 3단계 한도</h3><span style="font-size:0.74rem;font-weight:700;color:#3182f6;">가산 +1.50%p</span></div>' +
          '<div class="vcs-result-hero">' +
            '<div class="vcs-rh-lbl">안전 매수 상한가 (취득세·복비 예비 포함)</div>' +
            '<div class="vcs-rh-val">' + fmtMan(d.safePrice) + '원</div>' +
            '<div class="vcs-rh-sub">주담대 최대 ' + fmtMan(d.maxLoan) + '원 · 예상 월 원리금 약 ' + d.monthlyPmt.toLocaleString('ko-KR') + '만원</div>' +
          '</div>' +
          '<div class="vcs-field">' +
            '<div class="vcs-field-top"><span>부부 합산 세전 연봉</span><strong>' + fmtMan(state.income) + '원</strong></div>' +
            '<input type="range" class="vcs-range" id="vcs-inc" min="3000" max="25000" step="500" value="' + state.income + '" />' +
            '<div class="vcs-chips">' +
              [6000, 9000, 12000, 16000].map(function (v) { return '<button type="button" class="vcs-chip ' + (state.income === v ? 'active' : '') + '" data-set="income:' + v + '">' + fmtMan(v) + '</button>'; }).join('') +
            '</div>' +
          '</div>' +
          '<div class="vcs-field">' +
            '<div class="vcs-field-top"><span>보유 순현금</span><strong>' + fmtMan(state.cash) + '원</strong></div>' +
            '<input type="range" class="vcs-range" id="vcs-cash" min="5000" max="100000" step="1000" value="' + state.cash + '" />' +
            '<div class="vcs-chips">' +
              [10000, 20000, 30000, 50000].map(function (v) { return '<button type="button" class="vcs-chip ' + (state.cash === v ? 'active' : '') + '" data-set="cash:' + v + '">' + fmtMan(v) + '</button>'; }).join('') +
            '</div>' +
          '</div>' +
          '<div class="vcs-field">' +
            '<div class="vcs-field-top"><span>적용 대출 금리 (30년)</span><strong>' + state.rate.toFixed(1) + '%</strong></div>' +
            '<input type="range" class="vcs-range" id="vcs-rate" min="2.5" max="7.0" step="0.1" value="' + state.rate + '" />' +
          '</div>' +
          '<button type="button" class="vcs-btn-primary" id="vcs-open-wiz">⚡ 질문 3개 · 30초 마법사로 더 쉽게 계산 →</button>' +
        '</div>' +

        '<div class="vcs-card">' +
          '<div class="vcs-card-head"><h3 class="vcs-card-title">🏗️ 청약 안전마진 실질 원가 계산</h3><span style="font-size:0.74rem;font-weight:700;color:#047857;">취득세·옵션 합산</span></div>' +
          '<div class="vcs-result-hero green">' +
            '<div class="vcs-rh-lbl">인근 실거래 대비 추정 안전마진</div>' +
            '<div class="vcs-rh-val">' + (m.margin >= 0 ? '+' : '') + fmtMan(m.margin) + '원</div>' +
            '<div class="vcs-rh-sub">실질 총 취득원가 ' + fmtMan(m.totalCost) + '원 대비 ' + (m.pct >= 0 ? '+' : '') + m.pct + '% 괴리</div>' +
          '</div>' +
          '<div class="vcs-field">' +
            '<div class="vcs-field-top"><span>공고 분양가</span><strong>' + fmtMan(state.salePrice) + '원</strong></div>' +
            '<input type="range" class="vcs-range" id="vcs-sale" min="30000" max="250000" step="1000" value="' + state.salePrice + '" />' +
          '</div>' +
          '<div class="vcs-field">' +
            '<div class="vcs-field-top"><span>발코니 확장 · 필수 옵션</span><strong>' + fmtMan(state.optPrice) + '원</strong></div>' +
            '<input type="range" class="vcs-range" id="vcs-opt" min="0" max="10000" step="500" value="' + state.optPrice + '" />' +
          '</div>' +
          '<div class="vcs-field">' +
            '<div class="vcs-field-top"><span>인근 비교 실거래가</span><strong>' + fmtMan(state.compPrice) + '원</strong></div>' +
            '<input type="range" class="vcs-range" id="vcs-comp" min="30000" max="300000" step="1000" value="' + state.compPrice + '" />' +
          '</div>' +
          '<div class="vcs-kv-list">' +
            '<div class="vcs-kv"><span>추정 취득세 (지방교육세 포함)</span><strong>' + fmtMan(m.acqTax) + '원</strong></div>' +
            '<div class="vcs-kv"><span>실질 총 취득원가</span><strong>' + fmtMan(m.totalCost) + '원</strong></div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var bind = function (id, key, isFloat) {
      var node = el.querySelector('#' + id);
      if (node) node.oninput = function () { state[key] = isFloat ? parseFloat(node.value) : parseInt(node.value, 10); renderDsrPane(el); };
    };
    bind('vcs-inc', 'income');
    bind('vcs-cash', 'cash');
    bind('vcs-rate', 'rate', true);
    bind('vcs-sale', 'salePrice');
    bind('vcs-opt', 'optPrice');
    bind('vcs-comp', 'compPrice');
    el.querySelectorAll('[data-set]').forEach(function (b) {
      b.onclick = function () {
        var p = b.dataset.set.split(':');
        state[p[0]] = Number(p[1]);
        renderDsrPane(el);
      };
    });
    var wb = el.querySelector('#vcs-open-wiz');
    if (wb) wb.onclick = function () { if (window.ValusTossUX && window.ValusTossUX.openWizard) window.ValusTossUX.openWizard(); };
  }

  function renderBonusPane(el) {
    var y = calcYearEndValues();
    var c = calcCheongyakScore();
    el.innerHTML =
      '<div class="vcs-grid">' +
        '<div class="vcs-card">' +
          '<div class="vcs-card-head"><h3 class="vcs-card-title">🧾 2026 연말정산 연금·IRP 환급액</h3><span style="font-size:0.74rem;font-weight:700;color:#4b3be8;">공제율 ' + y.ratePct + '%</span></div>' +
          '<div class="vcs-result-hero purple">' +
            '<div class="vcs-rh-lbl">12월 31일 전 납입 시 예상 세액공제 환급</div>' +
            '<div class="vcs-rh-val">+' + y.refund.toLocaleString('ko-KR') + '만원</div>' +
            '<div class="vcs-rh-sub">세액공제 인정 납입액 ' + y.totalCap + '만원 / 최대 900만원 한도</div>' +
          '</div>' +
          '<div class="vcs-field">' +
            '<div class="vcs-field-top"><span>세전 총급여 (5,500만 이하 16.5%)</span><strong>' + fmtMan(state.salary) + '원</strong></div>' +
            '<input type="range" class="vcs-range" id="vcs-sal" min="2500" max="15000" step="500" value="' + state.salary + '" />' +
          '</div>' +
          '<div class="vcs-field">' +
            '<div class="vcs-field-top"><span>연금저축 연간 납입 (최대 600만)</span><strong>' + state.pension + '만원</strong></div>' +
            '<input type="range" class="vcs-range" id="vcs-pen" min="0" max="600" step="50" value="' + state.pension + '" />' +
          '</div>' +
          '<div class="vcs-field">' +
            '<div class="vcs-field-top"><span>IRP 추가 납입 (합산 900만 한도)</span><strong>' + state.irp + '만원</strong></div>' +
            '<input type="range" class="vcs-range" id="vcs-irp" min="0" max="900" step="50" value="' + state.irp + '" />' +
          '</div>' +
        '</div>' +

        '<div class="vcs-card">' +
          '<div class="vcs-card-head"><h3 class="vcs-card-title">🎯 청약 가점 84점 만점 진단</h3><span style="font-size:0.74rem;font-weight:700;color:#3182f6;">' + c.tier + '</span></div>' +
          '<div class="vcs-result-hero">' +
            '<div class="vcs-rh-lbl">내 현재 청약 가점 총점</div>' +
            '<div class="vcs-rh-val">' + c.total + '점 <span style="font-size:0.95rem;opacity:0.8;">/ 84점</span></div>' +
            '<div class="vcs-rh-sub">무주택 ' + c.sHome + '점 · 부양가족 ' + c.sDep + '점 · 통장 ' + c.sAcct + '점</div>' +
          '</div>' +
          '<div class="vcs-field">' +
            '<div class="vcs-field-top"><span>무주택 기간</span><strong>' + state.noHomeYr + '년 (' + c.sHome + '점)</strong></div>' +
            '<input type="range" class="vcs-range" id="vcs-nh" min="0" max="15" step="1" value="' + state.noHomeYr + '" />' +
          '</div>' +
          '<div class="vcs-field">' +
            '<div class="vcs-field-top"><span>부양가족 수 (본인 제외)</span><strong>' + state.deps + '명 (' + c.sDep + '점)</strong></div>' +
            '<input type="range" class="vcs-range" id="vcs-dp" min="0" max="6" step="1" value="' + state.deps + '" />' +
          '</div>' +
          '<div class="vcs-field">' +
            '<div class="vcs-field-top"><span>청약통장 가입 기간</span><strong>' + state.acctYr + '년 (' + c.sAcct + '점)</strong></div>' +
            '<input type="range" class="vcs-range" id="vcs-ac" min="0" max="15" step="1" value="' + state.acctYr + '" />' +
          '</div>' +
        '</div>' +
      '</div>';

    var bind = function (id, key) {
      var node = el.querySelector('#' + id);
      if (node) node.oninput = function () { state[key] = parseInt(node.value, 10); renderBonusPane(el); };
    };
    bind('vcs-sal', 'salary');
    bind('vcs-pen', 'pension');
    bind('vcs-irp', 'irp');
    bind('vcs-nh', 'noHomeYr');
    bind('vcs-dp', 'deps');
    bind('vcs-ac', 'acctYr');
  }

  function calcRentValues() {
    var jLoan = Math.min(state.jeonseLoan, state.jeonseDep);
    var jOwn = Math.max(0, state.jeonseDep - jLoan);
    var jMonthlyInt = (jLoan * (state.jeonseRate / 100)) / 12;
    var jMonthlyOpp = (jOwn * (state.oppRate / 100)) / 12;
    var jMonthlyTotal = jMonthlyInt + jMonthlyOpp;
    var j5y = Math.round(jMonthlyTotal * 60);

    var wMonthlyOpp = (state.wolseDep * (state.oppRate / 100)) / 12;
    var wMonthlyTotal = state.wolsePay + wMonthlyOpp;
    var w5y = Math.round(wMonthlyTotal * 60);

    var diff5y = w5y - j5y;
    var depDiff = Math.max(1, state.jeonseDep - state.wolseDep);
    var convRate = ((state.wolsePay * 12) / depDiff) * 100;
    return {
      jMonthlyTotal: Math.round(jMonthlyTotal),
      wMonthlyTotal: Math.round(wMonthlyTotal),
      j5y: j5y,
      w5y: w5y,
      diff5y: diff5y,
      convRate: convRate.toFixed(2),
      winner: diff5y >= 0 ? '전세' : '월세'
    };
  }

  function renderRentPane(el) {
    var r = calcRentValues();
    el.innerHTML =
      '<div class="vcs-grid">' +
        '<div class="vcs-card">' +
          '<div class="vcs-card-head"><h3 class="vcs-card-title">🏠 전세 vs 월세 5년 기회비용 비교</h3><span style="font-size:0.74rem;font-weight:700;color:#2563eb;">환산 전환율 ' + r.convRate + '%</span></div>' +
          '<div class="vcs-result-hero ' + (r.winner === '전세' ? 'green' : '') + '">' +
            '<div class="vcs-rh-lbl">5년 누적 실질 주거비 기준 유리한 선택</div>' +
            '<div class="vcs-rh-val">' + r.winner + '가 약 ' + fmtMan(Math.abs(r.diff5y)) + '원 절약</div>' +
            '<div class="vcs-rh-sub">전세 실질 월 ' + r.jMonthlyTotal.toLocaleString('ko-KR') + '만원 vs 월세 실질 월 ' + r.wMonthlyTotal.toLocaleString('ko-KR') + '만원</div>' +
          '</div>' +
          '<div class="vcs-field">' +
            '<div class="vcs-field-top"><span>전세 보증금</span><strong>' + fmtMan(state.jeonseDep) + '원</strong></div>' +
            '<input type="range" class="vcs-range" id="vcs-jdep" min="10000" max="150000" step="1000" value="' + state.jeonseDep + '" />' +
          '</div>' +
          '<div class="vcs-field">' +
            '<div class="vcs-field-top"><span>전세대출 금액</span><strong>' + fmtMan(state.jeonseLoan) + '원</strong></div>' +
            '<input type="range" class="vcs-range" id="vcs-jloan" min="0" max="100000" step="1000" value="' + state.jeonseLoan + '" />' +
          '</div>' +
          '<div class="vcs-field">' +
            '<div class="vcs-field-top"><span>전세대출 금리</span><strong>' + state.jeonseRate.toFixed(1) + '%</strong></div>' +
            '<input type="range" class="vcs-range" id="vcs-jrate" min="2.0" max="6.5" step="0.1" value="' + state.jeonseRate + '" />' +
          '</div>' +
        '</div>' +
        '<div class="vcs-card">' +
          '<div class="vcs-card-head"><h3 class="vcs-card-title">📊 월세 조건 · 기회비용 비교표</h3><span style="font-size:0.74rem;font-weight:700;color:#64748b;">5년(60개월) 합산</span></div>' +
          '<div class="vcs-field">' +
            '<div class="vcs-field-top"><span>월세 보증금</span><strong>' + fmtMan(state.wolseDep) + '원</strong></div>' +
            '<input type="range" class="vcs-range" id="vcs-wdep" min="500" max="50000" step="500" value="' + state.wolseDep + '" />' +
          '</div>' +
          '<div class="vcs-field">' +
            '<div class="vcs-field-top"><span>월세 금액 (관리비 제외)</span><strong>' + state.wolsePay.toLocaleString('ko-KR') + '만원/월</strong></div>' +
            '<input type="range" class="vcs-range" id="vcs-wpay" min="30" max="400" step="5" value="' + state.wolsePay + '" />' +
          '</div>' +
          '<div class="vcs-field">' +
            '<div class="vcs-field-top"><span>자기 보증금 연 기회비용(세후 수익률)</span><strong>' + state.oppRate.toFixed(1) + '%</strong></div>' +
            '<input type="range" class="vcs-range" id="vcs-oppr" min="1.5" max="7.0" step="0.1" value="' + state.oppRate + '" />' +
          '</div>' +
          '<div class="vcs-kv-list">' +
            '<div class="vcs-kv"><span>전세 5년 누적 실질 비용</span><strong>' + fmtMan(r.j5y) + '원</strong></div>' +
            '<div class="vcs-kv"><span>월세 5년 누적 실질 비용</span><strong>' + fmtMan(r.w5y) + '원</strong></div>' +
            '<div class="vcs-kv"><span>실질 전월세 전환율</span><strong>연 ' + r.convRate + '%</strong></div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var bind = function (id, key, isFloat) {
      var node = el.querySelector('#' + id);
      if (node) node.oninput = function () { state[key] = isFloat ? parseFloat(node.value) : parseInt(node.value, 10); renderRentPane(el); };
    };
    bind('vcs-jdep', 'jeonseDep');
    bind('vcs-jloan', 'jeonseLoan');
    bind('vcs-jrate', 'jeonseRate', true);
    bind('vcs-wdep', 'wolseDep');
    bind('vcs-wpay', 'wolsePay');
    bind('vcs-oppr', 'oppRate', true);
  }

  function init() {
    var simSlide = document.querySelector('#slide-simulator .slide-inner');
    var taxMount = document.getElementById('valus-tax-report-mount');
    if (!simSlide || document.getElementById('valus-calc-studio')) return;

    var wrap = document.createElement('div');
    wrap.id = 'valus-calc-studio';
    wrap.className = 'vcs-wrap';
    wrap.innerHTML =
      '<div class="vcs-header">' +
        '<div>' +
          '<span class="vcs-kicker">TOSS-GRADE STUDIO · 100% 브라우저 로컬 계산</span>' +
          '<h2 class="vcs-title">한도 · 세금 · 청약 통합 스튜디오</h2>' +
          '<p class="vcs-sub">복잡한 구형 입력폼 대신 부동산 3대 세금 A4 PDF · DSR 한도 · 청약 안전마진 · 연말정산을 깔끔하게 계산합니다.</p>' +
        '</div>' +
      '</div>' +
      '<div class="vcs-tabs" role="tablist">' +
        '<button type="button" class="vcs-tab active" data-vcs-tab="tax3">3대 세금 · A4 PDF</button>' +
        '<button type="button" class="vcs-tab" data-vcs-tab="dsr">DSR 한도 · 청약 마진</button>' +
        '<button type="button" class="vcs-tab" data-vcs-tab="rent">전세 vs 월세</button>' +
        '<button type="button" class="vcs-tab" data-vcs-tab="bonus">연말정산 · 청약 84점</button>' +
      '</div>' +
      '<div class="vcs-pane active" id="vcs-pane-tax3"></div>' +
      '<div class="vcs-pane" id="vcs-pane-dsr"></div>' +
      '<div class="vcs-pane" id="vcs-pane-rent"></div>' +
      '<div class="vcs-pane" id="vcs-pane-bonus"></div>';

    simSlide.insertBefore(wrap, simSlide.firstChild);

    // 기존 고품질 3대 세금 A4 PDF 마운트를 첫 번째 탭 내부로 깔끔히 이동
    var paneTax = wrap.querySelector('#vcs-pane-tax3');
    if (taxMount && paneTax) {
      paneTax.appendChild(taxMount);
    }

    var paneDsr = wrap.querySelector('#vcs-pane-dsr');
    var paneRent = wrap.querySelector('#vcs-pane-rent');
    var paneBonus = wrap.querySelector('#vcs-pane-bonus');
    renderDsrPane(paneDsr);
    renderRentPane(paneRent);
    renderBonusPane(paneBonus);

    function openTab(tabId) {
      state.tab = tabId;
      wrap.querySelectorAll('.vcs-tab').forEach(function (b) {
        b.classList.toggle('active', b.dataset.vcsTab === tabId);
      });
      wrap.querySelectorAll('.vcs-pane').forEach(function (p) {
        p.classList.toggle('active', p.id === 'vcs-pane-' + tabId);
      });
      if (typeof window.renderValusSubnav === 'function' && document.body && document.body.getAttribute('data-active-view') === 'calc') {
        window.renderValusSubnav('calc', tabId);
      }
    }

    wrap.querySelectorAll('.vcs-tab').forEach(function (b) {
      b.onclick = function () { openTab(b.dataset.vcsTab); };
    });

    // 레거시 jumpToSimulator('dsr'|'margin'|'rent'|'tax'|'cheongyak'|'tradeup') 호출 자동 연결
    var origJump = window.jumpToSimulator;
    window.jumpToSimulator = function (tool) {
      if (typeof window.jumpToCategory === 'function') window.jumpToCategory('calc');
      if (tool === 'dsr' || tool === 'margin') openTab('dsr');
      else if (tool === 'rent') openTab('rent');
      else if (tool === 'tax' || tool === 'cheongyak' || tool === 'bonus') openTab('bonus');
      else openTab('tax3');
      if (typeof origJump === 'function') {
        try { /* 상태만 동기화하고 레거시 스크롤 간섭 차단 */ } catch (e) {}
      }
    };

    window.ValusCalcStudio = { openTab: openTab };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

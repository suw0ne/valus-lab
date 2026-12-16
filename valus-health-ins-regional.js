/* VALUS LAB 2026 퇴사·은퇴 지역가입자 건보료 · 피부양자 탈락 & 임의계속가입 36개월 절감 판정기 (0원 로컬 연산) */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'valus_health_ins_regional_v1';

  var HEALTH_CHECKLIST = [
    { id: 'h1', title: '임의계속가입 신청 기한: 최초 지역건보료 고지서 납부기한 + 2개월 이내', tip: '기한을 하루라도 넘기면 신청 자체가 불가능하므로 퇴사 후 첫 지역고지서를 받자마자 비교·신청하세요.' },
    { id: 'h2', title: '임의계속가입 자격: 퇴직 전 18개월 동안 직장가입자 기간 통산 1년(365일) 이상', tip: '최대 36개월(3년) 동안 퇴직 직전 12개월 평균 직장 본인부담 건보료만 납부할 수 있습니다.' },
    { id: 'h3', title: '가족(배우자·자녀) 직장 피부양자 등재 가능 여부 먼저 확인', tip: '연소득 2,000만 이하 & 재산과표 5.4억 이하(또는 5.4~9억 & 소득 1,000만 이하)면 건보료 0원입니다.' },
    { id: 'h4', title: '주택 공시가 9억 초과 시 부부 5:5 공동명의로 인별 과표 5.4억 이하 분산', tip: '단독명의 공시 10억(과표 6억)은 소득 1,000만 초과 시 탈락하지만, 공동명의면 과표 3억으로 통과합니다.' },
    { id: 'h5', title: '배당·이자 자산은 ISA·연금저축·IRP에 담아 피부양자 2,000만 컷 방어', tip: '사적연금(연금저축·IRP) 수령액과 ISA 비과세·분리과세 수익은 건보료 소득 산정에서 제외됩니다.' },
    { id: 'h6', title: '사업자등록증 휴·폐업 점검 (사업소득 1원이라도 있으면 피부양자 즉시 탈락)', tip: '소득이 거의 없는 개인사업자나 스마트스토어가 열려 있으면 피부양자에서 탈락하니 폐업 여부를 확인하세요.' },
    { id: 'h7', title: '실거주 1주택 주담대(구입자금대출)가 있으면 주택금융부채 공제 신청', tip: '공시가 5억 이하(과표 3억 이하) 실거주 1주택 대출은 최대 5,000만 원까지 재산과표에서 추가 공제됩니다.' },
    { id: 'h8', title: '2024~2026 개편 반영: 자동차 건보료 전면 폐지 & 재산 기본공제 1억 원 확대', tip: '이제 차량 가액은 지역건보료에 0원 반영되며, 재산과표에서도 기본 1억 원이 일괄 공제됩니다.' }
  ];

  function fmtWon(won) {
    var v = Math.round(Number(won) || 0);
    return v.toLocaleString('ko-KR') + '원';
  }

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

  /** 재산세 과세표준(기본공제 1억 차감 후, 만 원) -> 지역건보 재산점수 근사 (현행 60등급표 비선형 구간 근사) */
  function calcPropertyPoints(taxablePropMan) {
    var p = Math.max(0, Number(taxablePropMan) || 0);
    if (p <= 0) return 0;
    if (p <= 5000) return Math.round(p * 0.088);
    if (p <= 15000) return Math.round(440 + (p - 5000) * 0.056);
    if (p <= 35000) return Math.round(1000 + (p - 15000) * 0.036);
    if (p <= 65000) return Math.round(1720 + (p - 35000) * 0.022);
    return Math.round(2380 + (p - 65000) * 0.013);
  }

  /**
   * 1) 2026 지역가입자 월 건보료(장기요양 포함) & 임의계속가입 36개월 절감 비교
   */
  function calcRegionalHealthIns(opts) {
    var publicPensionAnnualMan = Math.max(0, Number(opts.publicPensionAnnualMan) || 0); // 국민·공무원연금 (50% 반영)
    var financialAndEtcAnnualMan = Math.max(0, Number(opts.financialAndEtcAnnualMan) || 0); // 과세 이자·배당(1천 초과 시 전액)·사업 등
    var houseOfficialMan = Math.max(0, Number(opts.houseOfficialMan) || 0); // 주택 공시가격 (과표 = 공시가 x 0.6 x 지분)
    var isJointOwnership = Boolean(opts.isJointOwnership); // 부부 5:5 공동명의 토글
    var jeonseDepositMan = Math.max(0, Number(opts.jeonseDepositMan) || 0); // 전세 세입자 보증금 (평가액 30% 반영)
    var prevMonthlySalaryMan = Math.max(200, Number(opts.prevMonthlySalaryMan) || 550); // 퇴직 직전 월급(임의계속 기준)

    // 소득 반영액: 공적연금 50% + 기타과세소득(이자·배당 1,000만 초과 시 전액 반영)
    var effectiveFinIncome = financialAndEtcAnnualMan > 1000 ? financialAndEtcAnnualMan : 0;
    var assessedAnnualIncomeMan = publicPensionAnnualMan * 0.5 + effectiveFinIncome;

    // 2026 건보료율 7.09%, 장기요양보험료율 = 건보료의 12.95%
    var healthRate = 0.0709;
    var careRatio = 0.1295;
    var monthlyIncomeHealthWon = (assessedAnnualIncomeMan * 10000 / 12) * healthRate;

    // 재산 과세표준: 주택 공시가 x 60%(공정시장가액비율) x (공동명의 0.5 or 단독 1.0) + 전세보증금 x 30%
    var propTaxBaseMan = houseOfficialMan * 0.6 * (isJointOwnership ? 0.5 : 1.0) + jeonseDepositMan * 0.3;
    // 2024~2026 재산 기본공제 1억 원 적용
    var propAfterDedMan = Math.max(0, propTaxBaseMan - 10000);
    var propPoints = calcPropertyPoints(propAfterDedMan);
    var monthlyPropHealthWon = propPoints * 208.4;

    var regionalHealthWon = Math.max(19780, Math.round(monthlyIncomeHealthWon + monthlyPropHealthWon));
    var regionalCareWon = Math.round(regionalHealthWon * careRatio);
    var regionalTotalWon = regionalHealthWon + regionalCareWon;

    // 임의계속가입: 퇴직 전 직장 본인부담분(월급 x 3.545% + 장기요양 12.95%)
    var voluntaryHealthWon = Math.round(prevMonthlySalaryMan * 10000 * (healthRate / 2));
    var voluntaryCareWon = Math.round(voluntaryHealthWon * careRatio);
    var voluntaryTotalWon = voluntaryHealthWon + voluntaryCareWon;

    var monthlyDiffWon = regionalTotalWon - voluntaryTotalWon; // 양수면 임의계속가입 유리
    var save36MonthsMan = monthlyDiffWon > 0 ? Math.round((monthlyDiffWon * 36) / 10000) : 0;

    return {
      propTaxBaseMan: Math.round(propTaxBaseMan),
      propAfterDedMan: Math.round(propAfterDedMan),
      assessedAnnualIncomeMan: Math.round(assessedAnnualIncomeMan),
      monthlyIncomeHealthWon: Math.round(monthlyIncomeHealthWon),
      monthlyPropHealthWon: Math.round(monthlyPropHealthWon),
      regionalHealthWon: regionalHealthWon,
      regionalCareWon: regionalCareWon,
      regionalTotalWon: regionalTotalWon,
      voluntaryTotalWon: voluntaryTotalWon,
      monthlyDiffWon: monthlyDiffWon,
      save36MonthsMan: save36MonthsMan,
      recommendVoluntary: monthlyDiffWon > 0
    };
  }

  /**
   * 2) 2026 직장가입자 가족 피부양자 통과·탈락 1초 판정기
   */
  function checkDependentEligibility(opts) {
    var annualIncomeMan = Math.max(0, Number(opts.annualIncomeMan) || 0); // 이자·배당·공적연금 등 연간 합산소득
    var hasBizReg = Boolean(opts.hasBizReg);
    var bizIncomeMan = Math.max(0, Number(opts.bizIncomeMan) || 0);
    var propTaxBaseMan = Math.max(0, Number(opts.propTaxBaseMan) || 0); // 재산세 과세표준(공시가 x 60%)

    // 관문 1: 소득 2,000만 이하
    var gate1Pass = annualIncomeMan <= 2000;
    // 관문 2: 사업소득 (사업자등록 있으면 0원, 미등록이면 500만 이하)
    var gate2Pass = hasBizReg ? (bizIncomeMan === 0) : (bizIncomeMan <= 500);
    // 관문 3: 재산과표 (5.4억 이하 통과 / 5.4억 초과~9억 이하는 연소득 1,000만 이하일 때만 통과 / 9억 초과 탈락)
    var gate3Pass = false;
    var gate3Msg = '';
    if (propTaxBaseMan <= 54000) {
      gate3Pass = true;
      gate3Msg = '과표 ' + fmtMan(propTaxBaseMan) + ' ≤ 5억 4,000만 원 (안전 통과)';
    } else if (propTaxBaseMan <= 90000) {
      gate3Pass = annualIncomeMan <= 1000;
      gate3Msg = gate3Pass
        ? '과표 5.4~9억 구간이지만 연소득 1,000만 이하로 통과'
        : '과표 5.4~9억 구간은 연소득 1,000만 이하 필수 (현재 ' + fmtMan(annualIncomeMan) + ' 초과 탈락)';
    } else {
      gate3Pass = false;
      gate3Msg = '과표 ' + fmtMan(propTaxBaseMan) + ' > 9억 원 초과 (소득 무관 즉시 탈락)';
    }

    var allPass = gate1Pass && gate2Pass && gate3Pass;

    // 처방 문구
    var advice = '';
    if (allPass) {
      advice = '축하합니다! 3대 피부양자 관문을 모두 통과해 지역건보료 0원으로 가족 직장가입자에 등재할 수 있습니다.';
    } else if (!gate3Pass && propTaxBaseMan <= 108000 && annualIncomeMan <= 2000) {
      advice = '재산과표 5.4억 초과가 원인입니다. 부부 5:5 공동명의로 분산하면 인별 과표가 절반(' + fmtMan(propTaxBaseMan / 2) + ')으로 줄어 피부양자 자격을 지킬 수 있습니다.';
    } else if (!gate1Pass) {
      advice = '연소득 2,000만 원 초과가 원인입니다. 과세 배당·이자 자산을 ISA·연금저축·IRP로 옮겨 합산소득을 2,000만 원 아래로 낮추세요.';
    } else {
      advice = '미등록 프리랜서 소득(500만 이하) 유지 또는 미운영 사업자 폐업 신고 후 건강보험공단에 피부양자 재등재를 신청하세요.';
    }

    return {
      eligible: allPass,
      gates: [
        {
          title: '1관문 · 연간 합산소득 (2,000만 이하)',
          pass: gate1Pass,
          detail: gate1Pass ? ('연 ' + fmtMan(annualIncomeMan) + ' (한도 내 통과)') : ('연 ' + fmtMan(annualIncomeMan) + ' (+' + fmtMan(annualIncomeMan - 2000) + ' 초과 탈락)')
        },
        {
          title: '2관문 · 사업자등록 & 사업소득 기준',
          pass: gate2Pass,
          detail: hasBizReg
            ? (gate2Pass ? '사업자등록 보유 · 사업소득 0원 (통과)' : '사업자등록 보유 + 사업소득 ' + fmtMan(bizIncomeMan) + ' (1원 이상 탈락)')
            : (gate2Pass ? '미등록 사업소득 ' + fmtMan(bizIncomeMan) + ' ≤ 500만 (통과)' : '미등록 사업소득 500만 초과 탈락')
        },
        {
          title: '3관문 · 재산세 과세표준 (5.4억 / 9억)',
          pass: gate3Pass,
          detail: gate3Msg
        }
      ],
      advice: advice
    };
  }

  var engine = {
    HEALTH_CHECKLIST: HEALTH_CHECKLIST,
    fmtWon: fmtWon,
    fmtMan: fmtMan,
    calcRegionalHealthIns: calcRegionalHealthIns,
    checkDependentEligibility: checkDependentEligibility
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engine;
  }
  if (root) {
    root.ValusHealthInsEngine = engine;
  }

  if (typeof document === 'undefined') return;

  function loadState() {
    var defaults = {
      activeTab: 'regional',
      publicPensionAnnualMan: 1800,
      financialAndEtcAnnualMan: 1500,
      houseOfficialMan: 90000,
      isJointOwnership: false,
      jeonseDepositMan: 0,
      prevMonthlySalaryMan: 550,
      depIncomeMan: 1600,
      depHasBizReg: false,
      depBizIncomeMan: 0,
      depPropTaxBaseMan: 60000,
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

  function buildInsSvg(res) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 560 155');
    svg.setAttribute('class', 'vhir-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '지역가입자 월 건보료 vs 임의계속가입 월 건보료 비교');

    var maxV = Math.max(res.regionalTotalWon, res.voluntaryTotalWon, 100000) * 1.25;
    var rows = [
      { label: '퇴사 후 지역가입자 (장기요양 포함)', val: res.regionalTotalWon, color: res.recommendVoluntary ? '#ef4444' : '#1b64da' },
      { label: '임의계속가입 (36개월 · 직전 직장 기준)', val: res.voluntaryTotalWon, color: res.recommendVoluntary ? '#1b64da' : '#94a3b8' }
    ];

    rows.forEach(function (r, i) {
      var y = 24 + i * 64;
      var lbl = document.createElementNS(ns, 'text');
      lbl.setAttribute('x', '8');
      lbl.setAttribute('y', String(y));
      lbl.setAttribute('font-size', '12');
      lbl.setAttribute('font-weight', '700');
      lbl.setAttribute('fill', '#333d4b');
      lbl.textContent = r.label;
      svg.appendChild(lbl);

      var barW = Math.max(12, (r.val / maxV) * 380);
      var rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('x', '8');
      rect.setAttribute('y', String(y + 10));
      rect.setAttribute('width', barW.toFixed(1));
      rect.setAttribute('height', '26');
      rect.setAttribute('rx', '7');
      rect.setAttribute('fill', r.color);
      svg.appendChild(rect);

      var vTxt = document.createElementNS(ns, 'text');
      vTxt.setAttribute('x', (16 + barW).toFixed(1));
      vTxt.setAttribute('y', String(y + 28));
      vTxt.setAttribute('font-size', '12.5');
      vTxt.setAttribute('font-weight', '800');
      vTxt.setAttribute('fill', r.color);
      vTxt.textContent = '월 ' + fmtWon(r.val);
      svg.appendChild(vTxt);
    });

    return svg;
  }

  function mountApp() {
    var container = document.getElementById('valusHealthInsApp');
    if (!container) return;

    var state = loadState();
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

    function createRangeField(label, valueText, min, max, step, val, minHint, maxHint, onChange) {
      var wrap = el('div', 'vhir-field');
      var row = el('div', 'vhir-label-row');
      row.appendChild(el('label', 'vhir-label', label));
      row.appendChild(el('span', 'vhir-val-strong', valueText));
      wrap.appendChild(row);

      var input = document.createElement('input');
      input.type = 'range';
      input.className = 'vhir-range';
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.value = String(val);
      input.addEventListener('input', function (e) {
        onChange(Number(e.target.value));
      });
      wrap.appendChild(input);

      var hints = el('div', 'vhir-range-hints');
      hints.appendChild(el('span', '', minHint));
      hints.appendChild(el('span', '', maxHint));
      wrap.appendChild(hints);
      return wrap;
    }

    function render() {
      saveState(state);
      container.textContent = '';

      var shell = el('div', 'vhir-shell');

      var hero = el('section', 'vhir-hero');
      hero.appendChild(el('span', 'vhir-badge', '2026 지역건보료·피부양자·임의계속'));
      hero.appendChild(el('h1', 'vhir-hero-title', '퇴사·은퇴 지역건보료 폭탄 · 피부양자 탈락 & 임의계속 36개월 판정기'));
      hero.appendChild(el('p', 'vhir-hero-desc', '재산 1억 기본공제·자동차 건보료 폐지 기준 지역가입자 월 건보료와 임의계속가입 36개월 절감액, 가족 피부양자 통과·탈락(소득 2,000만·과표 5.4억)을 1초 만에 판정합니다.'));
      shell.appendChild(hero);

      var tabs = el('div', 'vhir-tabs');
      tabs.setAttribute('role', 'tablist');
      [
        { id: 'regional', label: '1. 지역건보 vs 임의계속' },
        { id: 'dependent', label: '2. 피부양자 3관문 판정' },
        { id: 'check', label: '3. 건보료 방어 8대 수칙' }
      ].forEach(function (t) {
        var btn = el('button', 'vhir-tab-btn' + (state.activeTab === t.id ? ' is-active' : ''), t.label);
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

      if (state.activeTab === 'regional') {
        shell.appendChild(renderRegionalTab());
      } else if (state.activeTab === 'dependent') {
        shell.appendChild(renderDependentTab());
      } else {
        shell.appendChild(renderCheckTab());
      }

      shell.appendChild(el('footer', 'vhir-disclaimer',
        '안내: 본 판정기는 2026년 국민건강보험법 지역가입자 부과체계(건보료율 7.09% · 장기요양 12.95% · 재산 기본공제 1억 · 자동차 폐지) 및 피부양자 인정기준(소득 2,000만 · 과표 5.4억/9억) 일반 기준의 참고용 시뮬레이터입니다. 실제 고지액은 국민건강보험공단 확정 산정 기준에 따릅니다.'));

      container.appendChild(shell);
    }

    function renderRegionalTab() {
      var res = calcRegionalHealthIns(state);
      var grid = el('div', 'vhir-grid');

      var left = el('section', 'vhir-card');
      left.appendChild(el('h2', 'vhir-card-title', '은퇴·퇴사 후 보유 재산 · 소득 · 직전 월급'));

      var ownRow = el('div', 'vhir-chip-row');
      ownRow.style.marginTop = '10px';
      [
        { v: false, l: '주택 단독명의 (과표 100%)' },
        { v: true, l: '부부 5:5 공동명의 (과표 50%)' }
      ].forEach(function (o) {
        var b = el('button', 'vhir-chip' + (state.isJointOwnership === o.v ? ' is-active' : ''), o.l);
        b.type = 'button';
        b.addEventListener('click', function () { state.isJointOwnership = o.v; render(); });
        ownRow.appendChild(b);
      });
      left.appendChild(ownRow);

      left.appendChild(createRangeField(
        '보유 주택 공시가격 합계 (실거래의 약 65~70%)',
        fmtMan(state.houseOfficialMan),
        0, 200000, 5000, state.houseOfficialMan, '무주택(0원)', '공시 20억',
        function (v) { state.houseOfficialMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '전세 세입자 보증금 (무주택 전세 시 · 30% 반영)',
        fmtMan(state.jeonseDepositMan),
        0, 100000, 5000, state.jeonseDepositMan, '0원', '10억',
        function (v) { state.jeonseDepositMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '공적연금 수령액 (국민·공무원연금 연 합계 · 50% 반영)',
        '연 ' + fmtMan(state.publicPensionAnnualMan),
        0, 6000, 100, state.publicPensionAnnualMan, '0원', '연 6,000만',
        function (v) { state.publicPensionAnnualMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '과세 이자·배당·사업소득 (이자·배당 1,000만 초과 시 전액)',
        '연 ' + fmtMan(state.financialAndEtcAnnualMan),
        0, 6000, 100, state.financialAndEtcAnnualMan, '0원', '연 6,000만',
        function (v) { state.financialAndEtcAnnualMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '퇴직 직전 직장 월급 (임의계속가입 기준)',
        '월 ' + state.prevMonthlySalaryMan.toLocaleString('ko-KR') + '만 원',
        250, 1500, 50, state.prevMonthlySalaryMan, '월 250만', '월 1,500만',
        function (v) { state.prevMonthlySalaryMan = v; render(); }
      ));

      grid.appendChild(left);

      // 우측 결과
      var right = el('section', 'vhir-card');

      var conc = el('div', 'vhir-conclusion');
      conc.appendChild(el('div', 'vhir-conclusion-eyebrow', '퇴사 후 건보료 1초 선택 결론'));
      var cp = el('p', 'vhir-conclusion-text');
      if (res.recommendVoluntary) {
        cp.appendChild(document.createTextNode('퇴사 후 지역건보료는 월 ' + fmtWon(res.regionalTotalWon) + '이지만, '));
        cp.appendChild(el('strong', '', '임의계속가입 신청 시 월 ' + fmtWon(res.voluntaryTotalWon)));
        cp.appendChild(document.createTextNode('으로 줄어 36개월(3년)간 총 '));
        cp.appendChild(el('strong', '', fmtMan(res.save36MonthsMan)));
        cp.appendChild(document.createTextNode('을 아낍니다!'));
      } else {
        cp.appendChild(document.createTextNode('지역건보료('));
        cp.appendChild(el('strong', '', '월 ' + fmtWon(res.regionalTotalWon)));
        cp.appendChild(document.createTextNode(')가 직전 직장 임의계속가입(' + fmtWon(res.voluntaryTotalWon) + ')보다 저렴합니다. 임의계속을 신청하지 말고 지역가입자로 전환하세요.'));
      }
      conc.appendChild(cp);
      right.appendChild(conc);

      var kpis = el('div', 'vhir-kpi-grid');
      var k1 = el('div', 'vhir-kpi ' + (res.recommendVoluntary ? 'is-warn' : 'is-safe'));
      k1.appendChild(el('div', 'vhir-kpi-label', '예상 지역 월 건보료'));
      k1.appendChild(el('div', 'vhir-kpi-num', fmtWon(res.regionalTotalWon)));
      k1.appendChild(el('div', 'vhir-kpi-sub', '장기요양 ' + fmtWon(res.regionalCareWon) + ' 포함'));
      kpis.appendChild(k1);

      var k2 = el('div', 'vhir-kpi is-accent');
      k2.appendChild(el('div', 'vhir-kpi-label', '임의계속 월 건보료'));
      k2.appendChild(el('div', 'vhir-kpi-num', fmtWon(res.voluntaryTotalWon)));
      k2.appendChild(el('div', 'vhir-kpi-sub', '최대 36개월(3년) 유지'));
      kpis.appendChild(k2);

      var k3 = el('div', 'vhir-kpi is-safe');
      k3.appendChild(el('div', 'vhir-kpi-label', '임의계속 3년 총 절감'));
      k3.appendChild(el('div', 'vhir-kpi-num', res.save36MonthsMan > 0 ? fmtMan(res.save36MonthsMan) : '지역가입 유리'));
      k3.appendChild(el('div', 'vhir-kpi-sub', res.save36MonthsMan > 0 ? ('월 ' + fmtWon(res.monthlyDiffWon) + ' 절감') : '임의계속 신청 불필요'));
      kpis.appendChild(k3);
      right.appendChild(kpis);

      var chartBox = el('div', 'vhir-chart-box');
      chartBox.appendChild(el('div', 'vhir-chart-title', '월 건보료(장기요양 포함) 1초 비교'));
      chartBox.appendChild(buildInsSvg(res));
      right.appendChild(chartBox);

      var tWrap = el('div', 'vhir-table-wrap');
      var tbl = el('table', 'vhir-table');
      var thead = el('thead');
      var hr = el('tr');
      ['산정 항목', '반영 기준', '월 보험료'].forEach(function (h) { hr.appendChild(el('th', '', h)); });
      thead.appendChild(hr);
      tbl.appendChild(thead);

      var tbody = el('tbody');
      [
        ['소득 건보료', '반영 연소득 ' + fmtMan(res.assessedAnnualIncomeMan) + ' × 7.09%', fmtWon(res.monthlyIncomeHealthWon), false],
        ['재산 건보료', '과표 ' + fmtMan(res.propTaxBaseMan) + ' − 공제 1억', fmtWon(res.monthlyPropHealthWon), false],
        ['장기요양보험료', '건보료의 12.95%', fmtWon(res.regionalCareWon), false],
        ['지역가입자 월 합계', '자동차 건보료 0원 (폐지)', fmtWon(res.regionalTotalWon), true]
      ].forEach(function (r) {
        var tr = el('tr', r[3] ? 'is-highlight' : '');
        tr.appendChild(el('td', '', r[0]));
        tr.appendChild(el('td', '', r[1]));
        tr.appendChild(el('td', '', r[2]));
        tbody.appendChild(tr);
      });
      tbl.appendChild(tbody);
      tWrap.appendChild(tbl);
      right.appendChild(tWrap);

      var acts = el('div', 'vhir-actions');
      var copyBtn = el('button', 'vhir-btn-primary', '건보료 비교 복사');
      copyBtn.type = 'button';
      copyBtn.addEventListener('click', function () {
        var txt = '[VALUS LAB 2026 지역건보료·임의계속 비교]\n'
          + '- 공시가 ' + fmtMan(state.houseOfficialMan) + (state.isJointOwnership ? '(공동명의)' : '(단독명의)') + ' / 반영소득 ' + fmtMan(res.assessedAnnualIncomeMan) + '\n'
          + '- 지역 월 건보료: ' + fmtWon(res.regionalTotalWon) + ' vs 임의계속: ' + fmtWon(res.voluntaryTotalWon) + '\n'
          + '- 결론: ' + (res.recommendVoluntary ? ('임의계속가입 36개월 총 ' + fmtMan(res.save36MonthsMan) + ' 절감') : '지역가입 전환이 유리');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            setToast('건보료 비교 요약이 복사되었습니다.');
          }).catch(function () {
            setToast('복사 권한이 없어 수동 복사가 필요합니다.');
          });
        } else {
          setToast('이 브라우저는 자동 복사를 지원하지 않습니다.');
        }
      });
      acts.appendChild(copyBtn);

      var lSev = el('a', 'vhir-btn-ghost', '퇴직금·IRP 절세 계산 →');
      lSev.href = './severance-irp-tax.html';
      acts.appendChild(lSev);

      if (toastMsg) acts.appendChild(el('span', 'vhir-toast', toastMsg));
      right.appendChild(acts);

      grid.appendChild(right);
      return grid;
    }

    function renderDependentTab() {
      var dep = checkDependentEligibility({
        annualIncomeMan: state.depIncomeMan,
        hasBizReg: state.depHasBizReg,
        bizIncomeMan: state.depBizIncomeMan,
        propTaxBaseMan: state.depPropTaxBaseMan
      });

      var grid = el('div', 'vhir-grid');

      var left = el('section', 'vhir-card');
      left.appendChild(el('h2', 'vhir-card-title', '가족 직장 피부양자 자격 조건 입력'));

      left.appendChild(createRangeField(
        '연간 합산소득 (공적연금·과세이자·배당 · 2,000만 컷)',
        '연 ' + fmtMan(state.depIncomeMan),
        0, 4000, 100, state.depIncomeMan, '0원', '4,000만 원',
        function (v) { state.depIncomeMan = v; render(); }
      ));

      left.appendChild(createRangeField(
        '개인 재산세 과세표준 합계 (공시가의 약 60% · 5.4억 컷)',
        fmtMan(state.depPropTaxBaseMan) + ' (공시 약 ' + fmtMan(state.depPropTaxBaseMan / 0.6) + ')',
        0, 120000, 2000, state.depPropTaxBaseMan, '0원', '과표 12억',
        function (v) { state.depPropTaxBaseMan = v; render(); }
      ));

      var bizRow = el('div', 'vhir-chip-row');
      [
        { v: false, l: '사업자등록 없음 (미등록 500만 컷)' },
        { v: true, l: '사업자등록 보유 (소득 1원 이상 탈락)' }
      ].forEach(function (o) {
        var b = el('button', 'vhir-chip' + (state.depHasBizReg === o.v ? ' is-active' : ''), o.l);
        b.type = 'button';
        b.addEventListener('click', function () { state.depHasBizReg = o.v; render(); });
        bizRow.appendChild(b);
      });
      left.appendChild(bizRow);

      left.appendChild(createRangeField(
        '연간 사업소득 (임대·프리랜서 포함)',
        '연 ' + fmtMan(state.depBizIncomeMan),
        0, 1500, 50, state.depBizIncomeMan, '0원', '1,500만 원',
        function (v) { state.depBizIncomeMan = v; render(); }
      ));

      grid.appendChild(left);

      var right = el('section', 'vhir-card');

      var conc = el('div', 'vhir-conclusion');
      conc.appendChild(el('div', 'vhir-conclusion-eyebrow', '2026 피부양자 3대 관문 최종 판정'));
      var cp = el('p', 'vhir-conclusion-text');
      cp.appendChild(el('strong', '', dep.eligible ? '피부양자 자격 통과 (건보료 0원!)' : '피부양자 탈락 위험 (지역가입 전환 대상)'));
      cp.appendChild(document.createTextNode(' — ' + dep.advice));
      conc.appendChild(cp);
      right.appendChild(conc);

      var gList = el('div', 'vhir-gate-list');
      dep.gates.forEach(function (g) {
        var box = el('div', 'vhir-gate ' + (g.pass ? 'is-pass' : 'is-fail'));
        var leftT = el('div', '');
        leftT.appendChild(el('div', 'vhir-gate-title', g.title));
        leftT.appendChild(el('div', 'vhir-gate-sub', g.detail));
        box.appendChild(leftT);
        box.appendChild(el('span', 'vhir-pill ' + (g.pass ? 'is-pass' : 'is-fail'), g.pass ? '통과' : '탈락'));
        gList.appendChild(box);
      });
      right.appendChild(gList);

      var tip = el('div', 'vhir-alert ' + (dep.eligible ? 'is-safe' : 'is-warn'));
      tip.textContent = '핵심 방어 팁: 사적연금(연금저축·IRP) 수령액과 ISA 비과세·분리과세 배당은 피부양자 2,000만 원 소득 합산에서 제외됩니다. 은퇴 전 자산을 절세 계좌로 분산해 두는 것이 가장 강력한 건보료 방패입니다.';
      right.appendChild(tip);

      grid.appendChild(right);
      return grid;
    }

    function renderCheckTab() {
      var card = el('section', 'vhir-card');
      var done = 0;
      HEALTH_CHECKLIST.forEach(function (c) { if (state.checkedIds[c.id]) done += 1; });

      var head = el('div', 'vhir-card-head');
      head.appendChild(el('h2', 'vhir-card-title', '퇴사·은퇴 건보료 폭탄 방어 8대 체크리스트 (' + done + '/' + HEALTH_CHECKLIST.length + ')'));
      var rst = el('button', 'vhir-btn-ghost', '초기화');
      rst.type = 'button';
      rst.style.padding = '5px 10px';
      rst.style.fontSize = '0.76rem';
      rst.addEventListener('click', function () {
        state.checkedIds = {};
        setToast('체크리스트를 초기화했습니다.');
      });
      head.appendChild(rst);
      card.appendChild(head);

      HEALTH_CHECKLIST.forEach(function (c) {
        var isDone = Boolean(state.checkedIds[c.id]);
        var row = el('label', 'vhir-check-item' + (isDone ? ' is-done' : ''));
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = isDone;
        cb.addEventListener('change', function (e) {
          state.checkedIds[c.id] = e.target.checked;
          render();
        });
        row.appendChild(cb);
        var box = el('div', '');
        box.appendChild(el('div', 'vhir-check-title', c.title));
        box.appendChild(el('div', 'vhir-check-tip', c.tip));
        row.appendChild(box);
        card.appendChild(row);
      });

      if (toastMsg) card.appendChild(el('div', 'vhir-toast', toastMsg));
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

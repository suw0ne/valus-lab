/**
 * VALUS LAB v45.0 — 분야별 점유율 1위 앱 핵심 기능 올인원 모방 허브
 * 1. 토스·뱅크샐러드 모방: 내 순자산 · 부채비율 · 10년 자산 성장 (100% 브라우저 로컬 저장)
 * 2. 더리치 모방: 1~12월 배당·채권이자·월세 현금흐름 캘린더 & 목표 월현금 달성률
 * 3. 핀다·카카오페이 모방: 주담대·전세대출 갈아타기 금리 비교 & 중도상환수수료 손익분기점
 * 4. 인베스팅닷컴 모방: 글로벌·국내 핵심 경제 이벤트 D-Day 캘린더 & 자산 영향 해석
 * 5. 아실·직방/다방 모방: 수도권 2026~2028 입주물량 공급 레이더 & 관리비 포함 월 실질 주거비 비교
 */
(function () {
  'use strict';

  if (window.ValusSuperappLeaders) return;

  var STORAGE_NW = 'valus_vsl_networth_v1';
  var STORAGE_DIV = 'valus_vsl_dividend_v1';

  var NW_PRESETS = {
    couple30: {
      label: '30대 맞벌이 내집마련',
      monthlyIncome: 820,
      monthlySpend: 460,
      items: [
        { id: 'a1', cat: 'estate', name: '수도권 아파트(시세)', amt: 95000 },
        { id: 'a2', cat: 'stock', name: '국내·미국 ETF', amt: 8500 },
        { id: 'a3', cat: 'cash', name: '파킹통장·단기채', amt: 5500 },
        { id: 'a4', cat: 'crypto', name: '비트코인·디지털자산', amt: 1500 },
        { id: 'd1', cat: 'debt', name: '주택담보대출', amt: 42000 },
        { id: 'd2', cat: 'debt', name: '신용·마이너스통장', amt: 2500 }
      ]
    },
    upgrade40: {
      label: '40대 상급지 갈아타기',
      monthlyIncome: 1250,
      monthlySpend: 680,
      items: [
        { id: 'a1', cat: 'estate', name: '거주 아파트(시세)', amt: 158000 },
        { id: 'a2', cat: 'stock', name: '미국 배당·지수 ETF', amt: 24000 },
        { id: 'a3', cat: 'cash', name: 'CMA·예금·국채', amt: 12000 },
        { id: 'a4', cat: 'crypto', name: '가상자산 분산', amt: 3000 },
        { id: 'd1', cat: 'debt', name: '주택담보대출', amt: 52000 }
      ]
    },
    starter20: {
      label: '사회초년생 첫 1억',
      monthlyIncome: 380,
      monthlySpend: 185,
      items: [
        { id: 'a1', cat: 'estate', name: '전세 보증금(자기자본)', amt: 6000 },
        { id: 'a2', cat: 'stock', name: 'ISA·S&P500 적립', amt: 3400 },
        { id: 'a3', cat: 'cash', name: '청약저축·파킹통장', amt: 2200 },
        { id: 'd1', cat: 'debt', name: '버팀목 전세대출', amt: 9000 }
      ]
    }
  };

  var DIV_DEFAULTS = [
    { id: 'schd', name: 'SCHD (미국배당)', yieldPct: 3.5, months: [3, 6, 9, 12], amt: 4000 },
    { id: 'jepi', name: 'JEPI (월배당 커버드콜)', yieldPct: 7.2, months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], amt: 2500 },
    { id: 'o', name: '리얼티인컴 O (월배당 리츠)', yieldPct: 5.5, months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], amt: 2000 },
    { id: 'sgov', name: 'SGOV (미국 초단기국채)', yieldPct: 4.3, months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], amt: 3000 },
    { id: 'kodex', name: '국내 월배당 ETF', yieldPct: 4.0, months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], amt: 2000 },
    { id: 'rent', name: '월세 순현금흐름(추정)', yieldPct: 4.8, months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], amt: 5000 }
  ];

  var MACRO_EVENTS = [
    { date: '2026-12-10', region: 'US', stars: 3, title: '미국 CPI 소비자물가지수 발표', prev: '2.6%', est: '2.5%', impact: '예상 하회 시 미 국채금리 하락 → 성장주·수도권 주담대 금리 완화 우호적' },
    { date: '2026-12-16', region: 'US', stars: 3, title: '미국 FOMC 기준금리 결정 · 점도표', prev: '3.75%', est: '3.50%', impact: '점도표 내년 인하 횟수 변화가 원/달러 환율과 국내 금통위 방향을 직접 좌우' },
    { date: '2026-12-18', region: 'KR', stars: 2, title: '한국은행 금융안정보고서 · 가계부채 점검', prev: 'DSR 3단계', est: '유지 점검', impact: '수도권 주담대 한도와 은행권 가산금리 조정 여부를 확인하는 핵심 체크포인트' },
    { date: '2026-12-23', region: 'US', stars: 3, title: '미국 근원 PCE 물가지수 (연준 선호)', prev: '2.7%', est: '2.6%', impact: '연준이 최우선으로 보는 물가 지표로 채권·금·비트코인 변동성 확대 구간' },
    { date: '2026-12-31', region: 'KR', stars: 3, title: '2026 연말정산 연금저축·IRP 납입 마감', prev: '900만 한도', est: '최대 148.5만 환급', impact: '당일 영업시간 마감 전 납입분까지 2026년 귀속 세액공제 확정 반영' },
    { date: '2027-01-08', region: 'US', stars: 3, title: '미국 비농업 고용보고서 · 실업률', prev: '4.1%', est: '4.2%', impact: '고용 냉각 여부에 따라 달러 인덱스·미국 10년물 국채금리 방향성 결정' },
    { date: '2027-01-15', region: 'KR', stars: 3, title: '한국은행 금융통화위원회 기준금리 결정', prev: '2.50%', est: '동결/인하 주목', impact: '전세대출·주담대 변동금리 및 코픽스(COFIX) 산출 흐름에 직결' },
    { date: '2027-01-28', region: 'US', stars: 2, title: '미국 빅테크 4분기 실적 시즌 개막', prev: 'AI 설비투자↑', est: '가이던스 주목', impact: '나스닥·코스피 반도체 수급과 서학개미 포트폴리오 변동성 핵심 분기점' }
  ];

  var SUPPLY_REGIONS = [
    { name: '서울 전체', annualSupply: 24800, properDemand: 46500, note: '2026~2028 적정수요 대비 약 53% 수준 · 신축 희소성 지속' },
    { name: '강남3구 · 용산', annualSupply: 6800, properDemand: 10200, note: '재건축 이주 수요 대비 신축 공급 부족 · 전세가 하방 경직' },
    { name: '마포 · 성동 · 광진', annualSupply: 3100, properDemand: 5900, note: '신축 입주 공백기 · 역세권 실거주 전월세 전환 활발' },
    { name: '분당 · 판교 · 수지', annualSupply: 4200, properDemand: 8100, note: '노후계획도시 정비 기대감과 함께 단기 입주물량 희소' },
    { name: '과천 · 안양 · 광명', annualSupply: 7600, properDemand: 6800, note: '광명·안양 정비사업 입주 집중 구간 · 일시적 전세 매물 여유' },
    { name: '강동 · 하남', annualSupply: 6900, properDemand: 5800, note: '대단지 입주 소화 후 안정화 전환 구간 · 전세가율 점검 필요' },
    { name: '인천 · 송도 · 청라', annualSupply: 19400, properDemand: 15200, note: '신도시 공급 물량 소화 진행 중 · 입주장 급매·전세 조건 유리' },
    { name: '경기 남부 · 수원 · 용인', annualSupply: 18500, properDemand: 17900, note: '적정수요 근접 균형 · GTX·반도체 직주근접 단지별 차별화' }
  ];

  var LOAN_PRODUCTS = [
    { name: '인터넷은행 비대면 주담대', type: '혼합 5년', spread: -0.65, tag: '최저 금리대' },
    { name: '시중은행 주기형 고정금리', type: '고정 5년', spread: -0.45, tag: 'DSR 한도 유리' },
    { name: '은행권 변동금리(신잔액 코픽스)', type: '변동 6개월', spread: -0.25, tag: '금리 인하기 유리' },
    { name: '정책 특례·보금자리 기준대', type: '장기 고정', spread: -0.55, tag: '중도수수료 면제형' },
    { name: '비대면 전세대출 갈아타기', type: '전세 2년', spread: -0.50, tag: '모바일 당일 비교' }
  ];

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

  function pmtMan(principalMan, annualRatePct, years) {
    var p = Math.max(0, Number(principalMan) || 0);
    var r = (Number(annualRatePct) || 0) / 100 / 12;
    var n = Math.max(1, Math.round((Number(years) || 30) * 12));
    if (r === 0) return p / n;
    return (p * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  }

  function escHtml(v) {
    if (window.ValusSecurity && typeof window.ValusSecurity.escHtml === 'function') {
      return window.ValusSecurity.escHtml(v);
    }
    return String(v == null ? '' : v).replace(/[&<>"'`]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c];
    });
  }

  function loadJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw) {
        if (window.ValusSecurity && typeof window.ValusSecurity.safeJsonParse === 'function') {
          var clean = window.ValusSecurity.safeJsonParse(raw, null);
          if (clean) return clean;
        } else {
          return JSON.parse(raw);
        }
      }
    } catch (e) {}
    return JSON.parse(JSON.stringify(fallback));
  }

  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
    if (window.ValusTossUX && typeof window.ValusTossUX.refresh === 'function') {
      window.ValusTossUX.refresh();
    }
  }

  function calcDDay(dateStr) {
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var parts = dateStr.split('-');
    var target = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    var diff = Math.round((target - today) / 86400000);
    if (diff === 0) return { text: 'D-DAY', soon: true };
    if (diff > 0) return { text: 'D-' + diff, soon: diff <= 14 };
    return { text: '종료', soon: false };
  }

  function catMeta(cat) {
    if (cat === 'estate') return { label: '부동산', icon: '🏠', color: '#3182f6' };
    if (cat === 'stock') return { label: '주식·ETF', icon: '📈', color: '#10b981' };
    if (cat === 'cash') return { label: '현금·채권', icon: '💵', color: '#f59e0b' };
    if (cat === 'crypto') return { label: '크립토', icon: '₿', color: '#8b5cf6' };
    return { label: '부채·대출', icon: '🏦', color: '#f04452' };
  }

  function mount(containerEl, opts) {
    if (!containerEl) return;
    if (containerEl.dataset.vslMounted === '1') return;
    containerEl.dataset.vslMounted = '1';

    var state = {
      tab: (opts && opts.initialTab) || 'networth',
      nw: loadJSON(STORAGE_NW, NW_PRESETS.couple30),
      div: loadJSON(STORAGE_DIV, { goalMonthly: 100, items: DIV_DEFAULTS }),
      loan: { balance: 35000, curRate: 4.45, years: 28, penaltyPct: 0.7 },
      calFilter: 'all',
      rent: { jeonse: 50000, jeonseLoan: 30000, loanRate: 3.9, semiDep: 15000, semiRent: 135, monthlyDep: 3000, monthlyRent: 185, maint: 22 }
    };

    var root = document.createElement('section');
    root.className = 'vsl-wrap';
    root.id = 'valus-superapp-leaders';
    root.setAttribute('aria-label', '분야별 1위 앱 핵심 기능 올인원 허브');

    root.innerHTML =
      '<div class="vsl-head">' +
        '<div>' +
          '<span class="vsl-kicker">ALL-IN-ONE SUPERAPP · 5대 분야 1위 UX 통합</span>' +
          '<h2 class="vsl-title">앱 5개 왔다 갔다 없이, 내 자산·배당·대출·경제·입주물량을 한 화면에서</h2>' +
          '<p class="vsl-sub">토스·뱅크샐러드 · 더리치 · 핀다/카카오페이 · 인베스팅닷컴 · 아실/직방의 매일 쓰는 핵심 기능을 100% 브라우저 로컬(서버 전송 0%)로 통합했습니다.</p>' +
        '</div>' +
      '</div>' +
      '<div class="vsl-tabs" role="tablist" aria-label="1위 앱 모방 기능 선택">' +
        '<button type="button" class="vsl-tab active" role="tab" data-vsl-tab="networth">💎 내 순자산 <span class="vsl-tab-tag">토스·뱅샐</span></button>' +
        '<button type="button" class="vsl-tab" role="tab" data-vsl-tab="dividend">📅 배당 캘린더 <span class="vsl-tab-tag">더리치</span></button>' +
        '<button type="button" class="vsl-tab" role="tab" data-vsl-tab="loan">🏦 대출 갈아타기 <span class="vsl-tab-tag">핀다·카페이</span></button>' +
        '<button type="button" class="vsl-tab" role="tab" data-vsl-tab="calendar">🌐 경제 캘린더 <span class="vsl-tab-tag">인베스팅</span></button>' +
        '<button type="button" class="vsl-tab" role="tab" data-vsl-tab="supply">🏗️ 입주물량·주거비 <span class="vsl-tab-tag">아실·직방</span></button>' +
      '</div>' +
      '<div class="vsl-panel active" data-vsl-panel="networth"></div>' +
      '<div class="vsl-panel" data-vsl-panel="dividend"></div>' +
      '<div class="vsl-panel" data-vsl-panel="loan"></div>' +
      '<div class="vsl-panel" data-vsl-panel="calendar"></div>' +
      '<div class="vsl-panel" data-vsl-panel="supply"></div>' +
      '<p class="vsl-disclaimer">※ 본 모듈은 사용자 입력값과 공개 참고 기준을 브라우저 내부에서만 계산하는 무료 자산관리 소프트웨어 도구입니다(서버 전송 0% · 특정 상품·매물 권유 및 미래 성과 확정 아님).</p>';

    containerEl.appendChild(root);

    function switchTab(tabId) {
      state.tab = tabId;
      root.querySelectorAll('.vsl-tab').forEach(function (btn) {
        var on = btn.dataset.vslTab === tabId;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      root.querySelectorAll('.vsl-panel').forEach(function (p) {
        p.classList.toggle('active', p.dataset.vslPanel === tabId);
      });
      renderActive();
    }

    root.querySelectorAll('.vsl-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchTab(btn.dataset.vslTab);
      });
    });

    function renderNetworth() {
      var panel = root.querySelector('[data-vsl-panel="networth"]');
      var items = state.nw.items || [];
      var totals = { estate: 0, stock: 0, cash: 0, crypto: 0, debt: 0 };
      items.forEach(function (it) {
        var a = Math.max(0, Number(it.amt) || 0);
        if (totals[it.cat] !== undefined) totals[it.cat] += a;
      });
      var gross = totals.estate + totals.stock + totals.cash + totals.crypto;
      var net = gross - totals.debt;
      var debtRatio = gross > 0 ? Math.round((totals.debt / gross) * 1000) / 10 : 0;
      var monthlySave = (Number(state.nw.monthlyIncome) || 0) - (Number(state.nw.monthlySpend) || 0);

      // 10년 순자산 시뮬 (연 6% 복리 + 월 저축)
      var yrs = [0, 3, 5, 7, 10];
      var proj = yrs.map(function (y) {
        var r = 0.06;
        var fvBase = net * Math.pow(1 + r, y);
        var fvSave = y === 0 ? 0 : monthlySave * 12 * ((Math.pow(1 + r, y) - 1) / r);
        return Math.round(fvBase + fvSave);
      });
      var maxProj = Math.max.apply(null, proj.concat([1]));

      var segs = ['estate', 'stock', 'cash', 'crypto'].map(function (k) {
        var pct = gross > 0 ? (totals[k] / gross) * 100 : 0;
        var m = catMeta(k);
        return { key: k, pct: pct, label: m.label, color: m.color, amt: totals[k] };
      });

      var rowsHtml = items.map(function (it, idx) {
        var m = catMeta(it.cat);
        var safeName = escHtml(it.name);
        return (
          '<div class="vsl-item-row">' +
            '<div class="vsl-item-left">' +
              '<span class="vsl-item-badge" aria-hidden="true">' + m.icon + '</span>' +
              '<div>' +
                '<div class="vsl-item-name">' + safeName + '</div>' +
                '<div class="vsl-item-meta">' + m.label + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="vsl-item-right">' +
              '<input type="number" class="vsl-num-input" data-nw-idx="' + idx + '" value="' + (Number(it.amt) || 0) + '" step="100" min="0" aria-label="' + safeName + ' 금액(만원)" />' +
              '<span class="vsl-unit">만원</span>' +
              '<button type="button" class="vsl-del-btn" data-nw-del="' + idx + '" aria-label="항목 삭제">×</button>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      panel.innerHTML =
        '<div class="vsl-kpi-grid">' +
          '<div class="vsl-kpi primary">' +
            '<div class="vsl-kpi-lbl">내 총 순자산 (자산 - 부채)</div>' +
            '<div class="vsl-kpi-val">' + fmtMan(net) + '원</div>' +
            '<div class="vsl-kpi-sub">총자산 ' + fmtMan(gross) + '원 · 자동 로컬저장</div>' +
          '</div>' +
          '<div class="vsl-kpi">' +
            '<div class="vsl-kpi-lbl">총 부채 · 부채비율</div>' +
            '<div class="vsl-kpi-val ' + (debtRatio > 50 ? 'up' : '') + '">' + fmtMan(totals.debt) + '원</div>' +
            '<div class="vsl-kpi-sub">자산 대비 부채 ' + debtRatio + '%</div>' +
          '</div>' +
          '<div class="vsl-kpi">' +
            '<div class="vsl-kpi-lbl">월 잉여 현금흐름</div>' +
            '<div class="vsl-kpi-val ' + (monthlySave >= 0 ? 'good' : 'up') + '">' + (monthlySave >= 0 ? '+' : '') + monthlySave.toLocaleString('ko-KR') + '만</div>' +
            '<div class="vsl-kpi-sub">월수입 ' + state.nw.monthlyIncome + '만 - 지출 ' + state.nw.monthlySpend + '만</div>' +
          '</div>' +
          '<div class="vsl-kpi">' +
            '<div class="vsl-kpi-lbl">10년 뒤 예상 순자산 (연 6%)</div>' +
            '<div class="vsl-kpi-val">' + fmtMan(proj[4]) + '원</div>' +
            '<div class="vsl-kpi-sub">현재 대비 +' + fmtMan(proj[4] - net) + '원</div>' +
          '</div>' +
        '</div>' +
        '<div class="vsl-bar-track">' +
          segs.map(function (s) {
            return '<div class="vsl-bar-seg" style="width:' + s.pct.toFixed(1) + '%;background:' + s.color + '" title="' + s.label + ' ' + s.pct.toFixed(1) + '%"></div>';
          }).join('') +
        '</div>' +
        '<div class="vsl-legend">' +
          segs.map(function (s) {
            return '<span><i class="vsl-legend-dot" style="background:' + s.color + '"></i>' + s.label + ' ' + s.pct.toFixed(1) + '% (' + fmtMan(s.amt) + ')</span>';
          }).join('') +
        '</div>' +
        '<div class="vsl-split">' +
          '<div class="vsl-box">' +
            '<div class="vsl-box-head"><h3 class="vsl-box-title">내 자산 · 부채 목록 (금액 클릭 즉시 수정)</h3></div>' +
            '<div class="vsl-preset-row">' +
              Object.keys(NW_PRESETS).map(function (k) {
                return '<button type="button" class="vsl-chip" data-nw-preset="' + k + '">' + NW_PRESETS[k].label + '</button>';
              }).join('') +
            '</div>' +
            '<div class="vsl-row-list">' + rowsHtml + '</div>' +
            '<div class="vsl-add-form">' +
              '<select id="vsl-nw-cat" class="vsl-select" aria-label="자산 분류">' +
                '<option value="estate">🏠 부동산</option>' +
                '<option value="stock">📈 주식·ETF</option>' +
                '<option value="cash">💵 현금·채권</option>' +
                '<option value="crypto">₿ 크립토</option>' +
                '<option value="debt">🏦 부채</option>' +
              '</select>' +
              '<input type="text" id="vsl-nw-name" class="vsl-text-input" placeholder="항목명 (예: ISA 계좌)" />' +
              '<input type="number" id="vsl-nw-amt" class="vsl-text-input" placeholder="만원" min="0" step="100" />' +
              '<button type="button" class="vsl-btn" id="vsl-nw-add">+ 추가</button>' +
            '</div>' +
          '</div>' +
          '<div class="vsl-box">' +
            '<div class="vsl-box-head"><h3 class="vsl-box-title">월 현금흐름 · 10년 복리 로드맵</h3></div>' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">' +
              '<div class="vsl-field"><label>세후 월수입 (만원)</label><input type="number" id="vsl-nw-inc" value="' + state.nw.monthlyIncome + '" step="10" min="0" /></div>' +
              '<div class="vsl-field"><label>월 고정·생활지출 (만원)</label><input type="number" id="vsl-nw-exp" value="' + state.nw.monthlySpend + '" step="10" min="0" /></div>' +
            '</div>' +
            '<div class="vsl-month-chart" style="grid-template-columns:repeat(5,1fr);height:142px;">' +
              yrs.map(function (y, idx) {
                var h = Math.max(12, Math.round((Math.max(0, proj[idx]) / maxProj) * 96));
                return (
                  '<div class="vsl-mcol">' +
                    '<span class="vsl-mval">' + fmtMan(proj[idx]) + '</span>' +
                    '<div class="vsl-mbar ' + (idx === 4 ? 'peak' : '') + '" style="height:' + h + 'px;max-width:38px;"></div>' +
                    '<span class="vsl-mlbl">' + (y === 0 ? '현재' : y + '년 뒤') + '</span>' +
                  '</div>'
                );
              }).join('') +
            '</div>' +
            '<div style="font-size:0.75rem;color:#4e5968;line-height:1.5;">' +
              '저축률 <strong>' + (state.nw.monthlyIncome > 0 ? Math.round((monthlySave / state.nw.monthlyIncome) * 100) : 0) + '%</strong> 기준, 연간 <strong>' + fmtMan(monthlySave * 12) + '원</strong>이 순자산으로 적립됩니다.' +
            '</div>' +
          '</div>' +
        '</div>';

      panel.querySelectorAll('[data-nw-preset]').forEach(function (b) {
        b.addEventListener('click', function () {
          state.nw = JSON.parse(JSON.stringify(NW_PRESETS[b.dataset.nwPreset]));
          saveJSON(STORAGE_NW, state.nw);
          renderNetworth();
        });
      });
      panel.querySelectorAll('[data-nw-idx]').forEach(function (inp) {
        inp.addEventListener('change', function () {
          var i = Number(inp.dataset.nwIdx);
          state.nw.items[i].amt = Math.max(0, Number(inp.value) || 0);
          saveJSON(STORAGE_NW, state.nw);
          renderNetworth();
        });
      });
      panel.querySelectorAll('[data-nw-del]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var i = Number(btn.dataset.nwDel);
          state.nw.items.splice(i, 1);
          saveJSON(STORAGE_NW, state.nw);
          renderNetworth();
        });
      });
      var addBtn = panel.querySelector('#vsl-nw-add');
      if (addBtn) {
        addBtn.addEventListener('click', function () {
          var cat = panel.querySelector('#vsl-nw-cat').value;
          var rawName = (panel.querySelector('#vsl-nw-name').value || '').trim().slice(0, 48);
          if (window.ValusSecurity && typeof window.ValusSecurity.stripPII === 'function') {
            rawName = window.ValusSecurity.stripPII(rawName);
          }
          var name = rawName || catMeta(cat).label;
          var amt = Math.max(0, Number(panel.querySelector('#vsl-nw-amt').value) || 0);
          if (amt <= 0) return;
          state.nw.items.push({ id: 'u_' + Date.now(), cat: cat, name: name, amt: amt });
          saveJSON(STORAGE_NW, state.nw);
          renderNetworth();
        });
      }
      var incInp = panel.querySelector('#vsl-nw-inc');
      var expInp = panel.querySelector('#vsl-nw-exp');
      if (incInp) incInp.addEventListener('change', function () { state.nw.monthlyIncome = Math.max(0, Number(incInp.value) || 0); saveJSON(STORAGE_NW, state.nw); renderNetworth(); });
      if (expInp) expInp.addEventListener('change', function () { state.nw.monthlySpend = Math.max(0, Number(expInp.value) || 0); saveJSON(STORAGE_NW, state.nw); renderNetworth(); });
    }

    function renderDividend() {
      var panel = root.querySelector('[data-vsl-panel="dividend"]');
      var items = state.div.items || [];
      var monthly = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      var totalInvest = 0;
      var totalAnnual = 0;

      items.forEach(function (it) {
        var amt = Math.max(0, Number(it.amt) || 0);
        var y = Math.max(0, Number(it.yieldPct) || 0);
        var annualAfterTax = amt * (y / 100) * 0.846; // 세후(15.4% 반영 기준 추정)
        totalInvest += amt;
        totalAnnual += annualAfterTax;
        var payCount = it.months.length || 12;
        it.months.forEach(function (m) {
          monthly[m - 1] += annualAfterTax / payCount;
        });
      });

      var avgMonthly = totalAnnual / 12;
      var maxMonth = Math.max.apply(null, monthly.concat([1]));
      var effYield = totalInvest > 0 ? (totalAnnual / totalInvest) * 100 : 0;
      var goal = Math.max(10, Number(state.div.goalMonthly) || 100);
      var goalPct = Math.min(100, Math.round((avgMonthly / goal) * 1000) / 10);

      panel.innerHTML =
        '<div class="vsl-kpi-grid">' +
          '<div class="vsl-kpi primary">' +
            '<div class="vsl-kpi-lbl">세후 월평균 배당·현금흐름</div>' +
            '<div class="vsl-kpi-val">' + avgMonthly.toFixed(1) + '만 원</div>' +
            '<div class="vsl-kpi-sub">연간 세후 ' + Math.round(totalAnnual).toLocaleString('ko-KR') + '만 원</div>' +
          '</div>' +
          '<div class="vsl-kpi">' +
            '<div class="vsl-kpi-lbl">총 투자 원금</div>' +
            '<div class="vsl-kpi-val">' + fmtMan(totalInvest) + '원</div>' +
            '<div class="vsl-kpi-sub">세후 실효 수익률 연 ' + effYield.toFixed(2) + '%</div>' +
          '</div>' +
          '<div class="vsl-kpi">' +
            '<div class="vsl-kpi-lbl">최대 수령월 (3·6·9·12)</div>' +
            '<div class="vsl-kpi-val good">' + maxMonth.toFixed(1) + '만 원</div>' +
            '<div class="vsl-kpi-sub">분기 배당 합산 피크월</div>' +
          '</div>' +
          '<div class="vsl-kpi">' +
            '<div class="vsl-kpi-lbl">목표 월 ' + goal + '만 달성률</div>' +
            '<div class="vsl-kpi-val">' + goalPct + '%</div>' +
            '<div class="vsl-kpi-sub">부족분 월 ' + Math.max(0, goal - avgMonthly).toFixed(1) + '만 원</div>' +
          '</div>' +
        '</div>' +
        '<div class="vsl-goal-card">' +
          '<div class="vsl-goal-top">' +
            '<span>🎯 경제적 자유 목표 (세후 월 현금흐름 ' + goal + '만 원)</span>' +
            '<div style="display:flex;gap:5px;">' +
              [50, 100, 200, 300].map(function (g) {
                return '<button type="button" class="vsl-chip ' + (goal === g ? 'active' : '') + '" data-div-goal="' + g + '">월 ' + g + '만</button>';
              }).join('') +
            '</div>' +
          '</div>' +
          '<div class="vsl-goal-track"><div class="vsl-goal-fill" style="width:' + goalPct + '%"></div></div>' +
        '</div>' +
        '<div class="vsl-month-chart" aria-label="1월부터 12월까지 월별 예상 배당금">' +
          monthly.map(function (val, idx) {
            var h = Math.max(8, Math.round((val / maxMonth) * 102));
            var isPeak = val >= maxMonth * 0.96 && val > 0;
            return (
              '<div class="vsl-mcol">' +
                '<span class="vsl-mval">' + val.toFixed(0) + '만</span>' +
                '<div class="vsl-mbar ' + (isPeak ? 'peak' : '') + '" style="height:' + h + 'px"></div>' +
                '<span class="vsl-mlbl">' + (idx + 1) + '월</span>' +
              '</div>'
            );
          }).join('') +
        '</div>' +
        '<div class="vsl-row-list">' +
          items.map(function (it, idx) {
            var yrCash = (it.amt * (it.yieldPct / 100) * 0.846).toFixed(0);
            return (
              '<div class="vsl-item-row">' +
                '<div class="vsl-item-left">' +
                  '<span class="vsl-item-badge" aria-hidden="true">💰</span>' +
                  '<div>' +
                    '<div class="vsl-item-name">' + it.name + '</div>' +
                    '<div class="vsl-item-meta">세전 연 ' + it.yieldPct + '% · ' + (it.months.length === 12 ? '매월 지급' : '분기(3·6·9·12월)') + ' · 세후 연 ' + yrCash + '만</div>' +
                  '</div>' +
                '</div>' +
                '<div class="vsl-item-right">' +
                  '<input type="number" class="vsl-num-input" data-div-idx="' + idx + '" value="' + it.amt + '" step="500" min="0" aria-label="' + it.name + ' 투자금(만원)" />' +
                  '<span class="vsl-unit">만원</span>' +
                '</div>' +
              '</div>'
            );
          }).join('') +
        '</div>';

      panel.querySelectorAll('[data-div-goal]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.div.goalMonthly = Number(btn.dataset.divGoal);
          saveJSON(STORAGE_DIV, state.div);
          renderDividend();
        });
      });
      panel.querySelectorAll('[data-div-idx]').forEach(function (inp) {
        inp.addEventListener('change', function () {
          var i = Number(inp.dataset.divIdx);
          state.div.items[i].amt = Math.max(0, Number(inp.value) || 0);
          saveJSON(STORAGE_DIV, state.div);
          renderDividend();
        });
      });
    }

    function renderLoan() {
      var panel = root.querySelector('[data-vsl-panel="loan"]');
      var L = state.loan;
      var curPmt = pmtMan(L.balance, L.curRate, L.years);
      var penaltyAmt = L.balance * (L.penaltyPct / 100);

      var rows = LOAN_PRODUCTS.map(function (prod) {
        var newRate = Math.max(2.6, Math.round((L.curRate + prod.spread) * 100) / 100);
        var newPmt = pmtMan(L.balance, newRate, L.years);
        var monthlySave = curPmt - newPmt;
        var breakEvenMo = monthlySave > 0 ? Math.ceil(penaltyAmt / monthlySave) : 999;
        var save3Yr = Math.round(monthlySave * 36 - penaltyAmt);
        return { prod: prod, newRate: newRate, newPmt: newPmt, monthlySave: monthlySave, breakEvenMo: breakEvenMo, save3Yr: save3Yr };
      });
      var best = rows[0];

      panel.innerHTML =
        '<div class="vsl-input-grid">' +
          '<div class="vsl-field"><label>현재 대출 잔액 (만원)</label><input type="number" id="vsl-ln-bal" value="' + L.balance + '" step="1000" min="1000" /></div>' +
          '<div class="vsl-field"><label>현재 적용 금리 (%)</label><input type="number" id="vsl-ln-rate" value="' + L.curRate + '" step="0.05" min="1" max="15" /></div>' +
          '<div class="vsl-field"><label>남은 만기 (년)</label><input type="number" id="vsl-ln-yr" value="' + L.years + '" step="1" min="1" max="40" /></div>' +
          '<div class="vsl-field"><label>중도상환수수료 (%)</label><input type="number" id="vsl-ln-pen" value="' + L.penaltyPct + '" step="0.1" min="0" max="3" /></div>' +
        '</div>' +
        '<div class="vsl-kpi-grid">' +
          '<div class="vsl-kpi primary">' +
            '<div class="vsl-kpi-lbl">최저 조건 갈아타기 시 3년 순절감</div>' +
            '<div class="vsl-kpi-val">+' + fmtMan(Math.max(0, best.save3Yr)) + '원</div>' +
            '<div class="vsl-kpi-sub">중도수수료 ' + Math.round(penaltyAmt).toLocaleString('ko-KR') + '만 원 차감 후 순이익</div>' +
          '</div>' +
          '<div class="vsl-kpi">' +
            '<div class="vsl-kpi-lbl">현재 월 원리금</div>' +
            '<div class="vsl-kpi-val">' + Math.round(curPmt).toLocaleString('ko-KR') + '만 원</div>' +
            '<div class="vsl-kpi-sub">연 ' + L.curRate.toFixed(2) + '% · ' + L.years + '년 상환</div>' +
          '</div>' +
          '<div class="vsl-kpi">' +
            '<div class="vsl-kpi-lbl">최저 월 원리금 절감</div>' +
            '<div class="vsl-kpi-val good">-' + best.monthlySave.toFixed(1) + '만/월</div>' +
            '<div class="vsl-kpi-sub">연간 ' + Math.round(best.monthlySave * 12).toLocaleString('ko-KR') + '만 원 감소</div>' +
          '</div>' +
          '<div class="vsl-kpi">' +
            '<div class="vsl-kpi-lbl">수수료 회수 손익분기점</div>' +
            '<div class="vsl-kpi-val">' + (best.breakEvenMo < 99 ? best.breakEvenMo + '개월' : '유지 유리') + '</div>' +
            '<div class="vsl-kpi-sub">' + (best.breakEvenMo <= 18 ? '갈아타기 강력 유리 구간' : '잔여 만기 확인 권장') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="vsl-table-wrap">' +
          '<table class="vsl-table">' +
            '<thead><tr><th>비교 유형 (참고 시뮬레이션)</th><th>금리 유형</th><th>예상 금리</th><th>예상 월 원리금</th><th>월 절감</th><th>손익분기점</th><th>3년 순절감</th></tr></thead>' +
            '<tbody>' +
              rows.map(function (r) {
                var pillCls = r.save3Yr > 100 ? 'good' : (r.save3Yr > 0 ? 'warn' : 'hot');
                return (
                  '<tr>' +
                    '<td><strong>' + r.prod.name + '</strong> <span class="vsl-pill blue">' + r.prod.tag + '</span></td>' +
                    '<td>' + r.prod.type + '</td>' +
                    '<td><strong>' + r.newRate.toFixed(2) + '%</strong></td>' +
                    '<td>' + Math.round(r.newPmt).toLocaleString('ko-KR') + '만 원</td>' +
                    '<td style="color:#027a48;font-weight:800;">-' + r.monthlySave.toFixed(1) + '만</td>' +
                    '<td>' + (r.breakEvenMo === 0 ? '즉시 이득' : r.breakEvenMo + '개월') + '</td>' +
                    '<td><span class="vsl-pill ' + pillCls + '">' + (r.save3Yr >= 0 ? '+' : '') + r.save3Yr.toLocaleString('ko-KR') + '만</span></td>' +
                  '</tr>'
                );
              }).join('') +
            '</tbody>' +
          '</table>' +
        '</div>';

      ['bal', 'rate', 'yr', 'pen'].forEach(function (k) {
        var el = panel.querySelector('#vsl-ln-' + k);
        if (!el) return;
        el.addEventListener('change', function () {
          state.loan.balance = Math.max(1000, Number(panel.querySelector('#vsl-ln-bal').value) || 35000);
          state.loan.curRate = Math.max(1, Number(panel.querySelector('#vsl-ln-rate').value) || 4.45);
          state.loan.years = Math.max(1, Number(panel.querySelector('#vsl-ln-yr').value) || 28);
          state.loan.penaltyPct = Math.max(0, Number(panel.querySelector('#vsl-ln-pen').value) || 0);
          renderLoan();
        });
      });
    }

    function renderCalendar() {
      var panel = root.querySelector('[data-vsl-panel="calendar"]');
      var f = state.calFilter;
      var list = MACRO_EVENTS.filter(function (ev) {
        if (f === 'high') return ev.stars === 3;
        if (f === 'US' || f === 'KR') return ev.region === f;
        return true;
      });

      panel.innerHTML =
        '<div class="vsl-preset-row">' +
          '<button type="button" class="vsl-chip ' + (f === 'all' ? 'active' : '') + '" data-cal-f="all">전체 일정 (' + MACRO_EVENTS.length + ')</button>' +
          '<button type="button" class="vsl-chip ' + (f === 'high' ? 'active' : '') + '" data-cal-f="high">★★★ 초중요 지표만</button>' +
          '<button type="button" class="vsl-chip ' + (f === 'US' ? 'active' : '') + '" data-cal-f="US">🇺🇸 미국 연준·물가</button>' +
          '<button type="button" class="vsl-chip ' + (f === 'KR' ? 'active' : '') + '" data-cal-f="KR">🇰🇷 한국 금통위·세제</button>' +
        '</div>' +
        '<div class="vsl-cal-list">' +
          list.map(function (ev) {
            var dd = calcDDay(ev.date);
            var flag = ev.region === 'US' ? '🇺🇸' : '🇰🇷';
            var stars = '★'.repeat(ev.stars);
            return (
              '<div class="vsl-cal-row">' +
                '<div class="vsl-dday ' + (dd.soon ? 'soon' : '') + '">' + dd.text + '<small>' + ev.date.slice(5) + '</small></div>' +
                '<div>' +
                  '<div class="vsl-cal-name">' + flag + ' ' + ev.title + ' <span class="vsl-stars" aria-label="중요도 ' + ev.stars + '점">' + stars + '</span></div>' +
                  '<div class="vsl-item-meta" style="margin-top:3px;">이전: ' + ev.prev + ' · 시장 주목: <strong>' + ev.est + '</strong></div>' +
                '</div>' +
                '<div class="vsl-cal-impact">' + ev.impact + '</div>' +
              '</div>'
            );
          }).join('') +
        '</div>';

      panel.querySelectorAll('[data-cal-f]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.calFilter = btn.dataset.calF;
          renderCalendar();
        });
      });
    }

    function renderSupply() {
      var panel = root.querySelector('[data-vsl-panel="supply"]');
      var R = state.rent;
      var oppRate = 0.032; // 자기자본 세후 예금 기회비용 연 3.2%
      var jeonseEquity = Math.max(0, R.jeonse - R.jeonseLoan);
      var jeonseMonthly = (R.jeonseLoan * (R.loanRate / 100) / 12) + (jeonseEquity * oppRate / 12) + R.maint;
      var semiMonthly = R.semiRent + (R.semiDep * oppRate / 12) + R.maint;
      var pureMonthly = R.monthlyRent + (R.monthlyDep * oppRate / 12) + R.maint;
      var convRate = R.jeonse > R.monthlyDep ? (((R.monthlyRent * 12) / (R.jeonse - R.monthlyDep)) * 100) : 0;

      var bestOpt = [
        { name: '전세', cost: jeonseMonthly },
        { name: '반전세', cost: semiMonthly },
        { name: '월세', cost: pureMonthly }
      ].sort(function (a, b) { return a.cost - b.cost; })[0];

      panel.innerHTML =
        '<div class="vsl-split">' +
          '<div class="vsl-box">' +
            '<div class="vsl-box-head">' +
              '<h3 class="vsl-box-title">🏗️ 아실식 2026~2028 연평균 입주물량 vs 적정수요</h3>' +
              '<span class="vsl-pill blue">검은 선 = 적정수요</span>' +
            '</div>' +
            SUPPLY_REGIONS.map(function (reg) {
              var ratio = Math.round((reg.annualSupply / reg.properDemand) * 100);
              var barW = Math.min(100, Math.round((reg.annualSupply / (reg.properDemand * 1.5)) * 100));
              var benchPos = Math.round((1 / 1.5) * 100);
              var color = ratio < 80 ? '#ef4444' : (ratio > 115 ? '#3182f6' : '#10b981');
              var badgeCls = ratio < 80 ? 'hot' : (ratio > 115 ? 'blue' : 'good');
              var badgeTxt = ratio < 80 ? '공급 부족 ' + ratio + '%' : (ratio > 115 ? '입주 집중 ' + ratio + '%' : '적정 균형 ' + ratio + '%');
              return (
                '<div class="vsl-supply-row">' +
                  '<div class="vsl-supply-top">' +
                    '<span>' + reg.name + ' <small style="color:#6b7684;font-weight:600;">(' + reg.annualSupply.toLocaleString('ko-KR') + '세대/년)</small></span>' +
                    '<span class="vsl-pill ' + badgeCls + '">' + badgeTxt + '</span>' +
                  '</div>' +
                  '<div class="vsl-supply-bar-bg">' +
                    '<div class="vsl-supply-bar-fill" style="width:' + barW + '%;background:' + color + '"></div>' +
                    '<div class="vsl-supply-bench" style="left:' + benchPos + '%" title="적정수요 기준선"></div>' +
                  '</div>' +
                  '<div class="vsl-item-meta" style="margin-top:5px;">' + reg.note + '</div>' +
                '</div>'
              );
            }).join('') +
          '</div>' +
          '<div class="vsl-box">' +
            '<div class="vsl-box-head">' +
              '<h3 class="vsl-box-title">🏠 직방·다방식 관리비 포함 월 실질 주거비 비교</h3>' +
              '<span class="vsl-pill good">' + bestOpt.name + ' 최저</span>' +
            '</div>' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">' +
              '<div class="vsl-field"><label>전세 보증금 (만원)</label><input type="number" id="vsl-rn-j" value="' + R.jeonse + '" step="1000" /></div>' +
              '<div class="vsl-field"><label>전세대출금 (만원)</label><input type="number" id="vsl-rn-jl" value="' + R.jeonseLoan + '" step="1000" /></div>' +
              '<div class="vsl-field"><label>전세대출 금리 (%)</label><input type="number" id="vsl-rn-jr" value="' + R.loanRate + '" step="0.1" /></div>' +
              '<div class="vsl-field"><label>월 관리비 (만원)</label><input type="number" id="vsl-rn-m" value="' + R.maint + '" step="1" /></div>' +
              '<div class="vsl-field"><label>반전세 보증금 (만원)</label><input type="number" id="vsl-rn-sd" value="' + R.semiDep + '" step="1000" /></div>' +
              '<div class="vsl-field"><label>반전세 월세 (만원)</label><input type="number" id="vsl-rn-sr" value="' + R.semiRent + '" step="5" /></div>' +
              '<div class="vsl-field"><label>월세 보증금 (만원)</label><input type="number" id="vsl-rn-md" value="' + R.monthlyDep + '" step="500" /></div>' +
              '<div class="vsl-field"><label>월세 금액 (만원)</label><input type="number" id="vsl-rn-mr" value="' + R.monthlyRent + '" step="5" /></div>' +
            '</div>' +
            '<div class="vsl-row-list">' +
              '<div class="vsl-item-row"><div class="vsl-item-left"><span class="vsl-item-badge">1</span><div><div class="vsl-item-name">전세 (이자+기회비용+관리비)</div><div class="vsl-item-meta">보증금 ' + fmtMan(R.jeonse) + ' · 대출 ' + fmtMan(R.jeonseLoan) + '</div></div></div><strong>' + Math.round(jeonseMonthly).toLocaleString('ko-KR') + '만/월</strong></div>' +
              '<div class="vsl-item-row"><div class="vsl-item-left"><span class="vsl-item-badge">2</span><div><div class="vsl-item-name">반전세 (월세+기회비용+관리비)</div><div class="vsl-item-meta">보증금 ' + fmtMan(R.semiDep) + ' · 월 ' + R.semiRent + '만</div></div></div><strong>' + Math.round(semiMonthly).toLocaleString('ko-KR') + '만/월</strong></div>' +
              '<div class="vsl-item-row"><div class="vsl-item-left"><span class="vsl-item-badge">3</span><div><div class="vsl-item-name">월세 (월세+기회비용+관리비)</div><div class="vsl-item-meta">보증금 ' + fmtMan(R.monthlyDep) + ' · 월 ' + R.monthlyRent + '만</div></div></div><strong>' + Math.round(pureMonthly).toLocaleString('ko-KR') + '만/월</strong></div>' +
            '</div>' +
            '<div style="margin-top:10px;padding:10px 12px;border-radius:12px;background:#eef4ff;font-size:0.78rem;color:#1e3a8a;font-weight:700;">' +
              '전월세 전환율 연 ' + convRate.toFixed(2) + '% · 현재 조건에서는 <strong>' + bestOpt.name + '</strong>가 월 ' + Math.round(bestOpt.cost) + '만 원으로 주거비 부담이 가장 낮습니다.' +
            '</div>' +
          '</div>' +
        '</div>';

      ['j', 'jl', 'jr', 'm', 'sd', 'sr', 'md', 'mr'].forEach(function (k) {
        var el = panel.querySelector('#vsl-rn-' + k);
        if (!el) return;
        el.addEventListener('change', function () {
          state.rent.jeonse = Math.max(0, Number(panel.querySelector('#vsl-rn-j').value) || 0);
          state.rent.jeonseLoan = Math.max(0, Number(panel.querySelector('#vsl-rn-jl').value) || 0);
          state.rent.loanRate = Math.max(0, Number(panel.querySelector('#vsl-rn-jr').value) || 0);
          state.rent.maint = Math.max(0, Number(panel.querySelector('#vsl-rn-m').value) || 0);
          state.rent.semiDep = Math.max(0, Number(panel.querySelector('#vsl-rn-sd').value) || 0);
          state.rent.semiRent = Math.max(0, Number(panel.querySelector('#vsl-rn-sr').value) || 0);
          state.rent.monthlyDep = Math.max(0, Number(panel.querySelector('#vsl-rn-md').value) || 0);
          state.rent.monthlyRent = Math.max(0, Number(panel.querySelector('#vsl-rn-mr').value) || 0);
          renderSupply();
        });
      });
    }

    function renderActive() {
      if (state.tab === 'networth') renderNetworth();
      else if (state.tab === 'dividend') renderDividend();
      else if (state.tab === 'loan') renderLoan();
      else if (state.tab === 'calendar') renderCalendar();
      else if (state.tab === 'supply') renderSupply();
    }

    renderActive();

    return {
      openTab: function (tabId) {
        switchTab(tabId);
        root.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };
  }

  var activeApi = null;

  window.ValusSuperappLeaders = {
    mount: function (el, opts) {
      activeApi = mount(el, opts);
      return activeApi;
    },
    openTab: function (tabId) {
      if (typeof window.jumpToCategory === 'function') {
        window.jumpToCategory('home');
      }
      setTimeout(function () {
        if (activeApi) activeApi.openTab(tabId);
      }, 60);
    }
  };
})();

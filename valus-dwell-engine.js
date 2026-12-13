/**
 * VALUS LAB v93.0 — 체류시간 극대화 엔진 (valus-dwell-engine.js)
 * - 10초 참여형 경제·부동산 밸런스 투표 5문항 슬라이드 + 실데이터 해설 + 계산기 1클릭 연결
 * - 자이가르닉(Zeigarnik) 5단계 내 자산 의사결정 여정 프로그레스 바 (100% 브라우저 로컬 자동 추적)
 * - 0원 · 개인정보 서버 전송 0바이트 · 특정 종목/매물 매수 권유 0%
 */
(function () {
  'use strict';

  if (window.ValusDwellEngine) return;

  var POLL_KEY = 'valus_vde_polls_v1';
  var JOURNEY_KEY = 'valus_journey_progress_v1';

  var POLLS = [
    {
      id: 'p1_buy_vs_rent',
      cat: '🏠 부동산 · 내 집 마련',
      q: '현금 3억 · 합산 연봉 1억이라면 지금 어떤 선택을 하실 건가요?',
      opts: [
        { k: 'a', label: '대출 받아 수도권 실거주 1채 먼저 매수', base: 54 },
        { k: 'b', label: '전세 살면서 남은 돈 미국 지수 ETF 적립', base: 46 }
      ],
      insight: '현재 서울 9억 매매 vs 전세 5.2억 조건에서는 집값이 연 +3.2% 이상 올라야 매수가 전세+투자(연 5%)를 추월해요. 내 조건으로 5년 뒤 통장 잔액을 직접 비교해 보세요.',
      ctaLabel: '내 조건으로 5년 승부 계산 →',
      ctaHref: './tradeup-vs-rent.html'
    },
    {
      id: 'p2_budget_limit',
      cat: '🧭 예산 · 대출 안전선',
      q: '집을 살 때 매달 나가는 대출 원리금, 월급의 몇 %까지 감당할 수 있나요?',
      opts: [
        { k: 'a', label: '월급의 30% 이내 (생활비 여유 우선)', base: 63 },
        { k: 'b', label: '월급의 40% 가까이 (입지·상급지 우선)', base: 37 }
      ],
      insight: '2026 스트레스 DSR 3단계(+1.5%p)와 6~9억 구간 취득세·복비(약 2~4천만 원)를 빼고 계산해야 실제 안전한 매수 상한가와 매달 남는 생활비가 정확히 나와요.',
      ctaLabel: '내 월급으로 살 수 있는 집 찾기 →',
      ctaHref: './budget-finder.html'
    },
    {
      id: 'p3_kr_vs_us',
      cat: '📈 주식 · ETF 자산배분',
      q: '여유자금 1,000만 원이 생겼을 때 지금 더 눈길이 가는 시장은?',
      opts: [
        { k: 'a', label: '52주 저점 근처로 많이 내려온 한국 증시·배당주', base: 34 },
        { k: 'b', label: '꾸준히 우상향하는 미국 S&P500·나스닥 ETF', base: 66 }
      ],
      insight: '현재 한국 증시 온도는 17°(많이 싸진 편), 미국 증시는 45°(보통)예요. 한쪽 몰빵보다 ISA 절세 계좌를 활용해 5년·10년 뒤 예상 수익을 미리 시뮬레이션해 보세요.',
      ctaLabel: '전종목 1.6만 · 예상수익 계산 →',
      ctaAct: 'kr'
    },
    {
      id: 'p4_btc_fear',
      cat: '₿ 비트코인 · 현금 비중',
      q: '비트코인 시장 심리가 극단 공포(7점)까지 식었을 때 내 선택은?',
      opts: [
        { k: 'a', label: '변동성이 무서워 현금·파킹통장으로 지킨다', base: 58 },
        { k: 'b', label: '여유돈 소액만 매달 나눠 적립식(DCA)으로 모은다', base: 42 }
      ],
      insight: '공포 구간에서는 한 번에 몰빵하기보다 국내·해외 가격 차이(김프)를 확인하고 감당 가능한 소액만 분할 시나리오로 점검하는 습관이 중요해요.',
      ctaLabel: '매달 코인 모으기 시뮬레이터 →',
      ctaAct: 'btc'
    },
    {
      id: 'p5_cheongyak_vs_existing',
      cat: '📅 청약 · 입주물량 전략',
      q: '2026~2027 내 집 마련 전략, 어느 쪽에 더 무게를 두고 있나요?',
      opts: [
        { k: 'a', label: '분양가 상한제·신축 청약 가점 노리기', base: 41 },
        { k: 'b', label: '전국 실거래 급매·입주장 전세/매매 직접 비교', base: 59 }
      ],
      insight: '청약은 내 가점(84점 만점)과 계약금·중도금 현금 스케줄, 그리고 입주 시점 주변 물량까지 함께 봐야 헛걸음을 줄일 수 있어요.',
      ctaLabel: '내 가점 청약 · 입주 달력 보기 →',
      ctaHref: './cheongyak-radar.html'
    }
  ];

  var JOURNEY_STEPS = [
    { id: 'signal', title: '1. 오늘 시장 쉬운 신호등 확인', sub: '지금 사도 될까? 3초 요약 (30초)', href: './decision-board.html', time: '30초' },
    { id: 'budget', title: '2. 내 돈으로 살 수 있는 집 역산', sub: 'DSR·취득세 빼고 남는 생활비 (1분)', href: './budget-finder.html', time: '1분' },
    { id: 'compare', title: '3. 관심 아파트 1:1 가격 겹쳐보기', sub: '전국 4.4만 단지·신고가 TOP 비교 (1분)', href: './compare-rankings.html', time: '1분' },
    { id: 'tradeup', title: '4. 매수 vs 전월세 5년 승부 판정', sub: '기회비용·갈아타기 1·2·3 검증 (1분)', href: './tradeup-vs-rent.html', time: '1분' },
    { id: 'portfolio', title: '5. 내 순자산 포트폴리오 점검', sub: '부동산·주식·코인 통합 LTV 확인 (1분)', href: './portfolio.html', time: '1분' }
  ];

  var state = {
    pollIdx: 0,
    votes: {},
    doneMap: {}
  };

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"'`]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c];
    });
  }

  function loadLocal() {
    try {
      var vRaw = localStorage.getItem(POLL_KEY);
      if (vRaw) state.votes = JSON.parse(vRaw) || {};
    } catch (e) {}
    try {
      var jRaw = localStorage.getItem(JOURNEY_KEY);
      if (jRaw) state.doneMap = JSON.parse(jRaw) || {};
    } catch (e) {}

    // 실제 포트폴리오·관심단지 저장 이력이 있으면 자동 완료 연동
    try {
      var pf = JSON.parse(localStorage.getItem('valus_networth_portfolio_v1') || '[]');
      if (Array.isArray(pf) && pf.length > 0) state.doneMap.portfolio = true;
      var wc = JSON.parse(localStorage.getItem('valus_saved_complexes_v1') || '[]');
      if (Array.isArray(wc) && wc.length > 0) state.doneMap.compare = true;
    } catch (e) {}
  }

  function saveVotes() {
    try { localStorage.setItem(POLL_KEY, JSON.stringify(state.votes)); } catch (e) {}
  }

  function markJourneyDone(stepId) {
    if (!stepId) return;
    state.doneMap[stepId] = true;
    try { localStorage.setItem(JOURNEY_KEY, JSON.stringify(state.doneMap)); } catch (e) {}
  }

  function renderInto(host) {
    if (!host) return;
    loadLocal();

    var p = POLLS[state.pollIdx] || POLLS[0];
    var picked = state.votes[p.id] || '';
    var doneCnt = JOURNEY_STEPS.filter(function (s) { return !!state.doneMap[s.id]; }).length;
    var pct = Math.round((doneCnt / JOURNEY_STEPS.length) * 100);
    var nextStep = JOURNEY_STEPS.find(function (s) { return !state.doneMap[s.id]; }) || JOURNEY_STEPS[0];

    var optsHtml = p.opts.map(function (o) {
      var isPick = picked === o.k;
      var displayPct = o.base;
      if (picked) {
        displayPct = isPick ? Math.min(92, o.base + 2) : Math.max(8, 100 - Math.min(92, (p.opts.find(function (x) { return x.k === picked; }).base + 2)));
      }
      return '<button type="button" class="vde-opt' + (isPick ? ' is-picked' : '') + '" data-vde-opt="' + o.k + '">' +
        '<span class="vde-opt-bar" style="width:' + (picked ? displayPct : 0) + '%;"></span>' +
        '<span class="vde-opt-row">' +
          '<span class="vde-opt-lbl">' + (isPick ? '✓ ' : '') + esc(o.label) + '</span>' +
          (picked ? ('<span class="vde-opt-pct">' + displayPct + '%</span>') : '<span class="vde-opt-pct" style="color:#8b95a1;font-weight:700;">선택</span>') +
        '</span>' +
      '</button>';
    }).join('');

    var insightHtml = picked
      ? ('<div class="vde-insight">' +
          '<div>💡 <strong>데이터 1줄 해설:</strong> ' + esc(p.insight) + '</div>' +
          '<div class="vde-insight-acts">' +
            (p.ctaHref
              ? ('<a class="vde-cta-link" href="' + p.ctaHref + '">' + esc(p.ctaLabel) + '</a>')
              : ('<button type="button" class="vde-cta-link" style="border:none;cursor:pointer;" data-vde-act="' + p.ctaAct + '">' + esc(p.ctaLabel) + '</button>')) +
            '<button type="button" class="vde-next-btn" id="vde-next-poll">다음 질문 (' + (((state.pollIdx + 1) % POLLS.length) + 1) + '/' + POLLS.length + ') →</button>' +
          '</div>' +
        '</div>')
      : '<div class="vde-foot-note">1번만 클릭하면 참고 분포와 실데이터 1줄 해설, 맞춤 계산기가 바로 열려요.</div>';

    var stepsHtml = JOURNEY_STEPS.map(function (s, idx) {
      var isDone = !!state.doneMap[s.id];
      return '<a class="vde-step' + (isDone ? ' is-done' : '') + '" href="' + s.href + '" data-vde-step="' + s.id + '">' +
        '<span class="vde-step-l">' +
          '<span class="vde-step-chk">' + (isDone ? '✓' : (idx + 1)) + '</span>' +
          '<span style="min-width:0;"><span class="vde-step-nm">' + esc(s.title) + '</span><span class="vde-step-sub">' + esc(s.sub) + '</span></span>' +
        '</span>' +
        '<span class="vde-step-badge">' + (isDone ? '완료' : (s.time + ' ›')) + '</span>' +
      '</a>';
    }).join('');

    host.innerHTML =
      '<div class="vde-grid" aria-label="10초 경제 밸런스 투표 및 5단계 내 자산 의사결정 여정">' +
        '<section class="vde-card">' +
          '<div class="vde-head">' +
            '<div class="vde-head-l">' +
              '<span class="vde-kicker">10초 참여</span>' +
              '<h3 class="vde-title">오늘의 경제·부동산 밸런스 투표</h3>' +
            '</div>' +
            '<div class="vde-pager">' +
              '<button type="button" class="vde-pg-btn" id="vde-prev-q" aria-label="이전 질문">‹</button>' +
              '<span class="vde-pg-cnt">' + (state.pollIdx + 1) + ' / ' + POLLS.length + '</span>' +
              '<button type="button" class="vde-pg-btn" id="vde-next-q" aria-label="다음 질문">›</button>' +
            '</div>' +
          '</div>' +
          '<div class="vde-q-box">' +
            '<div class="vde-q-cat">' + esc(p.cat) + '</div>' +
            '<p class="vde-q-text">' + esc(p.q) + '</p>' +
          '</div>' +
          '<div class="vde-opts">' + optsHtml + '</div>' +
          insightHtml +
        '</section>' +

        '<section class="vde-card">' +
          '<div class="vde-head">' +
            '<div class="vde-head-l">' +
              '<span class="vde-kicker" style="color:#047857;background:#ecfdf5;border-color:#a7f3d0;">5분 완성</span>' +
              '<h3 class="vde-title">내 자산 의사결정 5단계 코스</h3>' +
            '</div>' +
          '</div>' +
          '<div class="vde-prog-wrap">' +
            '<div class="vde-prog-top">' +
              '<span>' + (doneCnt >= JOURNEY_STEPS.length ? '🏆 5단계 모두 완료! 나만의 기준이 완성됐어요' : ('다음 추천: ' + nextStep.title.replace(/^\d+\.\s*/, ''))) + '</span>' +
              '<span class="vde-prog-pct">' + doneCnt + '/' + JOURNEY_STEPS.length + ' (' + pct + '%)</span>' +
            '</div>' +
            '<div class="vde-prog-track"><div class="vde-prog-fill" style="width:' + pct + '%;"></div></div>' +
          '</div>' +
          '<div class="vde-steps">' + stepsHtml + '</div>' +
          '<div class="vde-foot-note">※ 모든 선택·진행 기록은 내 기기(브라우저)에만 저장되며 외부 서버로 전송되지 않습니다.</div>' +
        '</section>' +
      '</div>';

    host.querySelectorAll('[data-vde-opt]').forEach(function (btn) {
      btn.onclick = function () {
        state.votes[p.id] = btn.dataset.vdeOpt;
        saveVotes();
        renderInto(host);
      };
    });
    var prevQ = host.querySelector('#vde-prev-q');
    if (prevQ) prevQ.onclick = function () { state.pollIdx = (state.pollIdx - 1 + POLLS.length) % POLLS.length; renderInto(host); };
    var nextQ = host.querySelector('#vde-next-q');
    if (nextQ) nextQ.onclick = function () { state.pollIdx = (state.pollIdx + 1) % POLLS.length; renderInto(host); };
    var nextPollBtn = host.querySelector('#vde-next-poll');
    if (nextPollBtn) nextPollBtn.onclick = function () { state.pollIdx = (state.pollIdx + 1) % POLLS.length; renderInto(host); };

    host.querySelectorAll('[data-vde-act]').forEach(function (btn) {
      btn.onclick = function () {
        if (typeof window.jumpToCategory === 'function') window.jumpToCategory(btn.dataset.vdeAct);
      };
    });
    host.querySelectorAll('[data-vde-step]').forEach(function (a) {
      a.addEventListener('click', function () {
        markJourneyDone(a.dataset.vdeStep);
      });
    });
  }

  function mount(target) {
    var el = typeof target === 'string' ? document.getElementById(target) : target;
    if (!el) return;
    renderInto(el);
  }

  window.ValusDwellEngine = {
    mount: mount,
    markDone: markJourneyDone
  };

  window.addEventListener('DOMContentLoaded', function () {
    var el = document.getElementById('valus-dwell-mount');
    if (el) mount(el);
    var feed = document.getElementById('vtoss-home-feed');
    if (feed && typeof MutationObserver !== 'undefined') {
      var mo = new MutationObserver(function () {
        var m = document.getElementById('valus-dwell-mount');
        if (m && !m.querySelector('.vde-grid')) renderInto(m);
      });
      mo.observe(feed, { childList: true });
    }
  });
})();

/**
 * VALUS LAB v94.0 — 전 서브페이지 심리스 '다음 이어보기' 여정 바 & 자동 진행률 트래커
 * - 방문한 핵심 도구 페이지를 localStorage["valus_journey_progress_v1"]에 자동 기록(홈 5단계 코스와 실시간 동기화)
 * - 현재 페이지 하단에 맥락별 추천 다음 도구 3종 카드를 자동 배치해 데드엔드(이탈) 0% 구현
 * - 0원 · 100% 브라우저 로컬 · CSP 'self' 준수
 */
(function () {
  'use strict';

  if (window.ValusNextJourney) return;

  var JOURNEY_KEY = 'valus_journey_progress_v1';
  var CORE_IDS = ['signal', 'budget', 'compare', 'tradeup', 'portfolio'];

  var PAGE_MAP = {
    'decision-board.html': {
      stepId: 'signal',
      next: [
        { stepId: 'budget', title: '🧭 내 돈으로 살 수 있는 집', sub: '지금 금리·DSR 기준으로 살 수 있는 전국 단지와 남는 생활비 판정', href: './budget-finder.html', cta: '1분 만에 찾기 →' },
        { stepId: 'tradeup', title: '🔄 매수 vs 전월세 5년 승부', sub: '같은 월예산으로 5년 뒤 통장에 남는 순자산 직접 비교', href: './tradeup-vs-rent.html', cta: '5년 승부 보기 →' },
        { stepId: 'portfolio', title: '💼 내 통합 순자산 점검', sub: '부동산·주식·코인·대출을 한 화면에 모아 LTV 확인', href: './portfolio.html', cta: '내 순자산 보기 →' }
      ]
    },
    'budget-finder.html': {
      stepId: 'budget',
      next: [
        { stepId: 'compare', title: '⚖️ 후보 단지 1:1 가격 겹쳐보기', sub: '고른 단지 2곳의 1년 실거래 추이·전세가율을 한눈에 비교', href: './compare-rankings.html', cta: '1:1 비교하기 →' },
        { stepId: 'tradeup', title: '🔄 매수 vs 전월세 5년 승부', sub: '지금 매수할지, 전세 살며 투자할지 손익분기 상승률 계산', href: './tradeup-vs-rent.html', cta: '승부 판정하기 →' },
        { stepId: 'cheongyak', title: '📅 2026 청약 · 입주 달력', sub: '내 청약 가점(84점)과 현금으로 노릴 단지·입주물량 확인', href: './cheongyak-radar.html', cta: '청약 달력 보기 →' }
      ]
    },
    'compare-rankings.html': {
      stepId: 'compare',
      next: [
        { stepId: 'tradeup', title: '🔄 매수 vs 전월세 · 갈아타기', sub: '비교한 단지로 갈아탈 때 양도세·취득세·1·2·3 비과세 판정', href: './tradeup-vs-rent.html', cta: '갈아타기 계산 →' },
        { stepId: 'budget', title: '🧭 내 예산 맞춤 단지 역탐색', sub: '내 현금·연봉에서 출발해 매달 남는 생활비까지 1초 판정', href: './budget-finder.html', cta: '내 예산 대입 →' },
        { stepId: 'portfolio', title: '💼 내 통합 순자산 포트폴리오', sub: '보유 아파트 실거래가와 주식·코인을 한 번에 합산 관리', href: './portfolio.html', cta: '포트폴리오 열기 →' }
      ]
    },
    'tradeup-vs-rent.html': {
      stepId: 'tradeup',
      next: [
        { stepId: 'portfolio', title: '💼 내 통합 순자산 포트폴리오', sub: '현재 총자산·대출·LTV와 월 현금흐름을 100% 로컬 점검', href: './portfolio.html', cta: '순자산 점검 →' },
        { stepId: 'budget', title: '🧭 내 돈으로 살 수 있는 집', sub: '전국 43,973개 실제 실거래 중 내 예산 안전권 단지 매칭', href: './budget-finder.html', cta: '안전권 단지 보기 →' },
        { stepId: 'signal', title: '🚦 오늘의 쉬운 지표 신호등', sub: '금리·환율·증시·부동산 체온을 3초 신호등으로 확인', href: './decision-board.html', cta: '신호등 보기 →' }
      ]
    },
    'portfolio.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'budget', title: '🧭 내 순자산으로 살 수 있는 집', sub: '방금 정리한 순자산·현금을 1클릭으로 불러와 매수력 역산', href: './budget-finder.html', cta: '1클릭 연동하기 →' },
        { stepId: 'tradeup', title: '🔄 1주택 갈아타기 · 1·2·3 비과세', sub: '내 보유 집에서 상급지로 옮길 때 세금과 숨통 자동 계산', href: './tradeup-vs-rent.html', cta: '갈아타기 판정 →' },
        { stepId: 'signal', title: '🚦 오늘의 쉬운 지표 신호등', sub: '내 자산 배분 비중을 점검할 오늘의 시장 국면 3초 요약', href: './decision-board.html', cta: '시장 국면 보기 →' }
      ]
    },
    'cheongyak-radar.html': {
      stepId: 'cheongyak',
      next: [
        { stepId: 'budget', title: '🧭 기존 아파트 vs 청약 예산 비교', sub: '같은 현금으로 바로 입주 가능한 전국 4.4만 기존 단지 역탐색', href: './budget-finder.html', cta: '기존 단지 비교 →' },
        { stepId: 'compare', title: '⚖️ 인근 대장 단지 1:1 비교', sub: '청약 단지 주변 아파트 실거래 추이와 신고가·급락 순위 확인', href: './compare-rankings.html', cta: '주변 시세 비교 →' },
        { stepId: 'tradeup', title: '🔄 매수 vs 전월세 5년 승부', sub: '청약 대기(전세) vs 즉시 매수 5년 뒤 순자산 차이 계산', href: './tradeup-vs-rent.html', cta: '5년 승부 계산 →' }
      ]
    },
    'nationwide-trades.html': {
      stepId: 'compare',
      next: [
        { stepId: 'compare', title: '⚖️ 아파트 1:1 겹쳐보기 · TOP 80', sub: '관심 단지 2곳 실거래 그래프 겹쳐보기 및 전국 신고가·급락 순위', href: './compare-rankings.html', cta: '1:1 비교하기 →' },
        { stepId: 'budget', title: '🧭 내 돈으로 살 수 있는 집', sub: '내 현금·연봉으로 살 수 있는 안전권 단지만 자동으로 추려보기', href: './budget-finder.html', cta: '내 예산 대입 →' },
        { stepId: 'tradeup', title: '🔄 매수 vs 전월세 5년 승부', sub: '조회한 단지 가격으로 매수·전세·월세 5년 순자산 비교', href: './tradeup-vs-rent.html', cta: '5년 승부 보기 →' }
      ]
    },
    'money-checkup.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'portfolio', title: '💼 내 통합 순자산 포트폴리오', sub: '방금 진단한 순자산을 부동산·주식·코인별로 자세히 등록 관리', href: './portfolio.html', cta: '순자산 등록하기 →' },
        { stepId: 'budget', title: '🧭 내 돈으로 살 수 있는 집', sub: '내 월급·현금으로 무리 없는 전국 아파트와 남는 생활비 판정', href: './budget-finder.html', cta: '살 수 있는 집 →' },
        { stepId: 'tradeup', title: '🔄 매수 vs 전월세 5년 승부', sub: '현재 저축 페이스로 매수·전세·월세 5년 뒤 순자산 격차 비교', href: './tradeup-vs-rent.html', cta: '5년 승부 보기 →' }
      ]
    },
    'watchlist-briefing.html': {
      stepId: 'signal',
      next: [
        { stepId: 'compare', title: '⚖️ 찜한 단지 1:1 겹쳐보기', sub: '브리핑에서 골라낸 아파트 2곳의 1년 실거래가 추이 비교', href: './compare-rankings.html', cta: '1:1 비교하기 →' },
        { stepId: 'portfolio', title: '💼 내 통합 순자산 포트폴리오', sub: '관심 단지·종목과 보유 자산을 한 화면에 모아 LTV 점검', href: './portfolio.html', cta: '순자산 열기 →' },
        { stepId: 'budget', title: '🧭 내 돈으로 살 수 있는 집', sub: '목표가에 가까워진 단지가 내 DSR·생활비 안전권인지 즉시 판정', href: './budget-finder.html', cta: '예산 확인하기 →' }
      ]
    },
    'tax-shield-sim.html': {
      stepId: 'portfolio',
      next: [
        { stepId: 'portfolio', title: '💼 내 통합 순자산 포트폴리오', sub: 'ISA·연금·IRP 잔고와 부동산·주식을 한 화면에 모아 자산 비중 점검', href: './portfolio.html', cta: '순자산 열기 →' },
        { stepId: 'budget', title: '🩺 내 월급·자산 30초 건강검진', sub: '절세 계좌에 넣을 여력과 또래 순자산 상위 %를 100점 점수로 진단', href: './money-checkup.html', cta: '30초 검진 →' },
        { stepId: 'tradeup', title: '🔄 매수 vs 전월세 5년 승부', sub: '절세 계좌 적립 투자(연 7%) vs 내 집 매수 5년 뒤 순자산 차이 계산', href: './tradeup-vs-rent.html', cta: '5년 승부 보기 →' }
      ]
    }
  };

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"'`]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c];
    });
  }

  function readDone() {
    try {
      var raw = localStorage.getItem(JOURNEY_KEY);
      return raw ? (JSON.parse(raw) || {}) : {};
    } catch (e) { return {}; }
  }

  function saveDone(map) {
    try { localStorage.setItem(JOURNEY_KEY, JSON.stringify(map)); } catch (e) {}
  }

  function detectPageKey() {
    var path = (window.location.pathname || '').toLowerCase();
    var keys = Object.keys(PAGE_MAP);
    for (var i = 0; i < keys.length; i++) {
      if (path.endsWith('/' + keys[i]) || path === keys[i]) return keys[i];
    }
    return '';
  }

  function mount() {
    var pageKey = detectPageKey();
    if (!pageKey) return;
    var cfg = PAGE_MAP[pageKey];
    var done = readDone();
    if (cfg.stepId && CORE_IDS.indexOf(cfg.stepId) !== -1) {
      done[cfg.stepId] = true;
      saveDone(done);
    }

    var host = document.querySelector('main') || document.body;
    if (!host || document.getElementById('valus-next-journey-bar')) return;

    var doneCnt = CORE_IDS.filter(function (id) { return !!done[id]; }).length;
    var pct = Math.round((doneCnt / CORE_IDS.length) * 100);

    var box = document.createElement('section');
    box.id = 'valus-next-journey-bar';
    box.className = 'vnj-wrap';
    box.setAttribute('aria-label', '다음으로 이어서 확인하는 VALUS 도구');
    box.innerHTML =
      '<div class="vnj-head">' +
        '<h3 class="vnj-title">👉 다음으로 많이 이어보는 VALUS 도구</h3>' +
        '<div class="vnj-prog">' +
          '<span>내 5단계 코스 ' + doneCnt + '/5 (' + pct + '%)</span>' +
          '<span class="vnj-bar" aria-hidden="true"><span class="vnj-bar-fill" style="width:' + pct + '%;"></span></span>' +
        '</div>' +
      '</div>' +
      '<div class="vnj-cards">' +
        cfg.next.map(function (n) {
          var isDone = !!done[n.stepId];
          return '<a class="vnj-card' + (isDone ? ' is-done' : '') + '" href="' + n.href + '">' +
            '<div>' +
              '<div class="vnj-card-top">' +
                '<span class="vnj-card-t">' + esc(n.title) + '</span>' +
                '<span class="vnj-card-tag">' + (isDone ? '✓ 완료' : '추천') + '</span>' +
              '</div>' +
              '<p class="vnj-card-sub">' + esc(n.sub) + '</p>' +
            '</div>' +
            '<span class="vnj-card-go">' + esc(n.cta) + '</span>' +
          '</a>';
        }).join('') +
      '</div>';

    host.appendChild(box);
  }

  window.ValusNextJourney = { mount: mount };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();

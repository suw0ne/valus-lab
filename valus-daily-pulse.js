/**
 * VALUS LAB v99.0 — 오늘 10초 3줄 쉬운 경제 번역 & 연속 출석 스탬프 (valus-daily-pulse.js)
 * - macro_pulse.json · market_quotes.json 실데이터를 초보자용 3줄 쉬운 우리말로 즉시 번역
 * - 7일 연속 출석 스탬프 + 5단계 코스 + 24용어 마스터 현황을 100% 브라우저 로컬 추적(서버 전송 0바이트)
 * - 1클릭 3줄 브리핑 복사 + 홈에서 바로 여는 `전체 13종 의사결정 허브` 연동
 */
(function () {
  'use strict';

  if (window.ValusDailyPulse) return;

  var STREAK_KEY = 'valus_daily_streak_v1';
  var DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"'`]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c];
    });
  }

  function dateKey(d) {
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function recordTodayVisit() {
    var now = new Date();
    var today = dateKey(now);
    var state = { days: [], streak: 1 };
    try {
      var raw = localStorage.getItem(STREAK_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.days)) state.days = parsed.days;
      }
    } catch (e) {}

    if (state.days.indexOf(today) === -1) {
      state.days.push(today);
    }
    state.days = state.days.slice(-30);

    // 연속 출석일 계산
    var streak = 0;
    for (var i = 0; i < 30; i++) {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      if (state.days.indexOf(dateKey(d)) !== -1) streak++;
      else break;
    }
    state.streak = Math.max(1, streak);
    try { localStorage.setItem(STREAK_KEY, JSON.stringify(state)); } catch (e) {}
    return state;
  }

  function buildPlainLines(macro, quotes) {
    var snap = (macro && macro.snapshots) || {};
    var idx = (quotes && quotes.indices) || {};
    var usd = Number(snap.usd_krw || 0);
    var us10 = Number(snap.us_10y || 0);
    var fng = Number(snap.btc_fng || 0);
    var kospi = idx.idx_kospi;
    var kChg = kospi ? Number(kospi.chg_pct || 0) : null;

    var line1 = usd > 0
      ? (usd < 1350
        ? ('달러가 ' + usd.toLocaleString('ko-KR', { maximumFractionDigits: 1 }) + '원으로 평소보다 싼 편이에요. 해외 ETF·환전 부담이 조금 덜해요.')
        : (usd > 1420
          ? ('달러가 ' + usd.toLocaleString('ko-KR', { maximumFractionDigits: 1 }) + '원으로 비싼 편이에요. 달러 환전은 나눠서 접근하는 게 안전해요.')
          : ('달러가 ' + usd.toLocaleString('ko-KR', { maximumFractionDigits: 1 }) + '원으로 보통 수준이에요.')))
      : '실시간 환율·증시 데이터를 불러오고 있어요.';

    var line2 = us10 > 0
      ? (us10 >= 4.5
        ? ('대출금리 기준(미 10년 국채)이 ' + us10.toFixed(2) + '%로 높은 편이라, 집 살 때 월 이자 상한선을 꼭 먼저 계산하세요.')
        : ('대출금리 기준(미 10년 국채)이 ' + us10.toFixed(2) + '%로 비교적 안정적이에요.'))
      : '대출금리 기준 흐름을 점검하고 있어요.';

    var line3 = '';
    if (kChg != null && Math.abs(kChg) >= 2.0) {
      line3 = kChg < 0
        ? ('오늘 한국 증시가 ' + kChg.toFixed(2) + '% 크게 내렸고, 코인 심리는 ' + (fng || 20) + '점(공포)이에요. 한 번에 몰빵보다 분할 시나리오가 유리해요.')
        : ('오늘 한국 증시가 +' + kChg.toFixed(2) + '% 강하게 올랐어요. 추격보다 내 목표 비중을 먼저 확인하세요.');
    } else if (fng > 0) {
      line3 = fng <= 25
        ? ('비트코인 시장 심리가 ' + fng + '점(극단 공포)까지 식어 있어요. 여유돈 소액 분할 외 무리한 진입은 주의하세요.')
        : (fng >= 75
          ? ('비트코인 시장 심리가 ' + fng + '점(과열)이에요. 변동성이 커질 수 있어 현금 비중을 챙기세요.')
          : ('비트코인 시장 심리는 ' + fng + '점(보통)으로 차분한 흐름이에요.'));
    } else {
      line3 = '오늘 부동산·주식·코인 온도계로 내 자산 비중을 3초 만에 점검해 보세요.';
    }

    return [
      { ico: '💵', text: line1 },
      { ico: '🏦', text: line2 },
      { ico: '🌡️', text: line3 }
    ];
  }

  function readCounters() {
    var journeyCnt = 0;
    var glossaryCnt = 0;
    var savedCnt = 0;
    try {
      var j = JSON.parse(localStorage.getItem('valus_journey_progress_v1') || '{}');
      journeyCnt = ['signal', 'budget', 'compare', 'tradeup', 'portfolio'].filter(function (k) { return !!j[k]; }).length;
    } catch (e) {}
    try {
      var g = JSON.parse(localStorage.getItem('valus_veg_mastered_v1') || '[]');
      if (Array.isArray(g)) glossaryCnt = g.length;
    } catch (e) {}
    try {
      var c = JSON.parse(localStorage.getItem('valus_saved_complexes_v1') || '[]');
      var s = JSON.parse(localStorage.getItem('valus_saved_stocks_v1') || '[]');
      savedCnt = (Array.isArray(c) ? c.length : 0) + (Array.isArray(s) ? s.length : 0);
    } catch (e) {}
    return { journeyCnt: journeyCnt, glossaryCnt: glossaryCnt, savedCnt: savedCnt };
  }

  function mount(target) {
    var el = typeof target === 'string' ? document.getElementById(target) : target;
    if (!el) return;

    var streakState = recordTodayVisit();
    var copied = false;

    Promise.all([
      fetch('./macro_pulse.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch('./market_quotes.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (pair) {
      var macro = pair[0];
      var quotes = pair[1];
      var updatedAt = (macro && macro.updated_at) || (quotes && quotes.updated_at) || '최신';
      var lines = buildPlainLines(macro, quotes);
      var cnt = readCounters();

      function render() {
        var now = new Date();
        var daysHtml = '';
        for (var i = 6; i >= 0; i--) {
          var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
          var dk = dateKey(d);
          var hit = streakState.days.indexOf(dk) !== -1;
          var isToday = (i === 0);
          daysHtml += '<div class="vdp-day' + (hit ? ' is-hit' : '') + (isToday ? ' is-today' : '') + '">' +
            '<span>' + DAY_LABELS[d.getDay()] + '</span>' +
            '<span>' + (hit ? '✓' : '·') + '</span>' +
          '</div>';
        }

        el.innerHTML =
          '<section class="vdp-card" aria-label="오늘 10초 3줄 쉬운 경제 브리핑 및 연속 출석 현황">' +
            '<div class="vdp-left">' +
              '<div class="vdp-head">' +
                '<div class="vdp-title-wrap">' +
                  '<span class="vdp-kicker">쉬운 3줄 번역</span>' +
                  '<h2 class="vdp-title">오늘 꼭 알면 좋은 경제 3줄 요약</h2>' +
                '</div>' +
                '<span class="vdp-time">기준 ' + esc(updatedAt) + '</span>' +
              '</div>' +
              '<ul class="vdp-lines">' +
                lines.map(function (l) {
                  return '<li class="vdp-line"><span class="vdp-line-ico">' + l.ico + '</span><span>' + esc(l.text) + '</span></li>';
                }).join('') +
              '</ul>' +
              '<div class="vdp-acts">' +
                '<button type="button" class="vdp-btn is-primary" id="vdp-open-hub">☰ 계산기·도구 41종 열기</button>' +
                '<button type="button" class="vdp-btn" id="vdp-copy-lines">' + (copied ? '✓ 3줄 요약 복사됨!' : '📋 3줄 요약 복사') + '</button>' +
                '<a class="vdp-btn" href="./easy-glossary.html">📖 쉬운 10초 용어사전 ›</a>' +
              '</div>' +
            '</div>' +

            '<div class="vdp-right">' +
              '<div class="vdp-streak-box">' +
                '<div class="vdp-streak-top">' +
                  '<span class="vdp-streak-num">🔥 ' + streakState.streak + '일 연속 경제 체크 중</span>' +
                  '<span class="vdp-streak-badge">로컬 저장</span>' +
                '</div>' +
                '<div class="vdp-days" aria-label="최근 7일 출석 스탬프">' + daysHtml + '</div>' +
                '<div class="vdp-stats-row">' +
                  '<a class="vdp-stat" href="./decision-board.html"><span class="vdp-stat-v">' + cnt.journeyCnt + '/5</span><span class="vdp-stat-l">5단계 코스</span></a>' +
                  '<a class="vdp-stat" href="./easy-glossary.html"><span class="vdp-stat-v">' + cnt.glossaryCnt + '/30</span><span class="vdp-stat-l">용어 마스터</span></a>' +
                  '<a class="vdp-stat" href="./watchlist-briefing.html"><span class="vdp-stat-v">' + cnt.savedCnt + '건</span><span class="vdp-stat-l">내 관심목록</span></a>' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</section>';

        var copyBtn = el.querySelector('#vdp-copy-lines');
        if (copyBtn) {
          copyBtn.onclick = function () {
            var txt = '[VALUS 오늘 3줄 쉬운 경제 요약 · ' + updatedAt + ']\n' +
              lines.map(function (l) { return l.ico + ' ' + l.text; }).join('\n');
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(txt).catch(function () {});
            }
            copied = true;
            render();
          };
        }
        var hubBtn = el.querySelector('#vdp-open-hub');
        if (hubBtn) {
          hubBtn.onclick = function () {
            if (window.ValusNextJourney && typeof window.ValusNextJourney.openSheet === 'function') {
              window.ValusNextJourney.openSheet();
            } else {
              window.location.href = './decision-board.html';
            }
          };
        }
      }

      render();
    });
  }

  window.ValusDailyPulse = {
    mount: mount
  };

  window.addEventListener('DOMContentLoaded', function () {
    var el = document.getElementById('valus-daily-pulse-mount');
    if (el) mount(el);
  });
})();

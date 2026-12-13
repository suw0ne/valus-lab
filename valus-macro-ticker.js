/**
 * VALUS LAB v103.0 — 토스증권식 데스크톱 최하단 실시간 거시 지수 틱바 (valus-macro-ticker.js)
 * - 데스크톱(>=960px) 최하단 38px 고정 바: 코스피·코스닥·S&P500·나스닥·환율·미10년금리·비트코인 실시간 순환
 * - 클릭 시 해당 섹션 또는 3초 신호등으로 1클릭 이동 · ✕ 접기(sessionStorage) · 0원 로컬
 */
(function () {
  'use strict';

  if (window.ValusMacroTicker) return;

  var HIDE_KEY = 'valus_vmt_hidden_v1';

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"'`]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c];
    });
  }

  function fmtNum(n, dec) {
    var x = Number(n);
    if (!isFinite(x)) return '-';
    return x.toLocaleString('ko-KR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }

  function buildGroups(macro, quotes) {
    var snap = (macro && macro.snapshots) || {};
    var idx = (quotes && quotes.indices) || {};

    var ks = idx.idx_kospi || {};
    var kq = idx.idx_kosdaq || {};
    var sp = idx.idx_sp500 || {};
    var nq = idx.idx_nasdaq || {};

    var mkIdx = function (lbl, obj, act) {
      var chg = Number(obj.chg_pct);
      return {
        lbl: lbl,
        val: obj.price ? fmtNum(obj.price, 1) : '-',
        chg: isFinite(chg) ? ((chg >= 0 ? '+' : '') + chg.toFixed(2) + '%') : '',
        cls: isFinite(chg) ? (chg > 0 ? 'up' : (chg < 0 ? 'dn' : '')) : '',
        act: act
      };
    };

    var usd = Number(snap.usd_krw || 0);
    var us10 = Number(snap.us_10y || 0);
    var fed = Number(snap.fed_funds || 0);
    var cpi = Number(snap.us_cpi_yoy_pct || 0);
    var btcKrw = Number(snap.btc_krw || 0);
    var btcChg = Number(snap.btc_change_24h || 0);
    var fng = Number(snap.btc_fng || 0);

    return [
      {
        name: '한·미 증시',
        items: [
          mkIdx('코스피', ks, 'kr'),
          mkIdx('코스닥', kq, 'kr'),
          mkIdx('S&P 500', sp, 'us'),
          mkIdx('나스닥', nq, 'us')
        ]
      },
      {
        name: '환율 · 금리',
        items: [
          { lbl: '달러 환율', val: usd ? (fmtNum(usd, 1) + '원') : '-', chg: usd && usd < 1350 ? '싼 편' : '보통', cls: usd && usd < 1350 ? 'dn' : '', act: 'fx' },
          { lbl: '미 국채 10년', val: us10 ? (us10.toFixed(2) + '%') : '-', chg: us10 >= 4.5 ? '금리 높음' : '안정', cls: us10 >= 4.5 ? 'up' : '', href: './decision-board.html' },
          { lbl: '미국 기준금리', val: fed ? (fed.toFixed(2) + '%') : '-', chg: 'FRED', cls: '', href: './decision-board.html' },
          { lbl: '미국 물가(CPI)', val: cpi ? (cpi.toFixed(2) + '%') : '-', chg: 'YoY', cls: cpi >= 3.0 ? 'up' : '', href: './decision-board.html' }
        ]
      },
      {
        name: '코인 · 알림',
        items: [
          { lbl: '비트코인', val: btcKrw ? (Math.round(btcKrw / 10000).toLocaleString('ko-KR') + '만원') : '-', chg: (btcChg >= 0 ? '+' : '') + btcChg.toFixed(2) + '%', cls: btcChg > 0 ? 'up' : (btcChg < 0 ? 'dn' : ''), act: 'btc' },
          { lbl: '크립토 심리', val: fng ? (fng + '점') : '-', chg: fng <= 25 ? '극단 공포' : (fng >= 75 ? '과열' : '보통'), cls: fng <= 25 ? 'dn' : (fng >= 75 ? 'up' : ''), act: 'btc' },
          { lbl: '10초 관심 브리핑', val: '목표가 알림', chg: '열기 ›', cls: '', href: './watchlist-briefing.html' },
          { lbl: '3초 쉬운 신호등', val: '4대 자산 요약', chg: '열기 ›', cls: '', href: './decision-board.html' }
        ]
      }
    ];
  }

  function init() {
    if (document.getElementById('valus-macro-ticker')) return;
    try {
      if (sessionStorage.getItem(HIDE_KEY) === '1') return;
    } catch (e) {}

    var bar = document.createElement('aside');
    bar.id = 'valus-macro-ticker';
    bar.className = 'vmt-bar';
    bar.setAttribute('aria-label', '실시간 글로벌 거시·증시 틱바');
    document.body.appendChild(bar);
    document.body.classList.add('vmt-on');

    var grpIdx = 0;
    var groups = [];
    var timer = null;

    function render() {
      if (!groups.length) return;
      var g = groups[grpIdx % groups.length];
      bar.innerHTML =
        '<div class="vmt-left">' +
          '<a class="vmt-brand" href="./decision-board.html"><span class="vmt-live-dot"></span>3초 신호등</a>' +
        '</div>' +
        '<div class="vmt-items">' +
          g.items.map(function (it) {
            if (it.href) {
              return '<a class="vmt-item" href="' + it.href + '"><span class="vmt-lbl">' + esc(it.lbl) + '</span><strong class="vmt-val">' + esc(it.val) + '</strong>' + (it.chg ? '<span class="vmt-chg ' + it.cls + '">' + esc(it.chg) + '</span>' : '') + '</a>';
            }
            return '<button type="button" class="vmt-item" data-vmt-act="' + esc(it.act || '') + '"><span class="vmt-lbl">' + esc(it.lbl) + '</span><strong class="vmt-val">' + esc(it.val) + '</strong>' + (it.chg ? '<span class="vmt-chg ' + it.cls + '">' + esc(it.chg) + '</span>' : '') + '</button>';
          }).join('') +
        '</div>' +
        '<div class="vmt-right">' +
          '<span class="vmt-grp-tag">' + esc(g.name) + ' ' + ((grpIdx % groups.length) + 1) + '/' + groups.length + '</span>' +
          '<button type="button" class="vmt-ctrl-btn" id="vmt-prev" aria-label="이전 지수">‹</button>' +
          '<button type="button" class="vmt-ctrl-btn" id="vmt-next" aria-label="다음 지수">›</button>' +
          '<button type="button" class="vmt-ctrl-btn" id="vmt-close" aria-label="거시 틱바 닫기">×</button>' +
        '</div>';

      bar.querySelectorAll('[data-vmt-act]').forEach(function (btn) {
        btn.onclick = function () {
          var act = btn.getAttribute('data-vmt-act');
          if (act && typeof window.jumpToCategory === 'function') {
            window.jumpToCategory(act);
          } else {
            window.location.href = './decision-board.html';
          }
        };
      });
      var prev = bar.querySelector('#vmt-prev');
      if (prev) prev.onclick = function () { grpIdx = (grpIdx - 1 + groups.length) % groups.length; render(); };
      var next = bar.querySelector('#vmt-next');
      if (next) next.onclick = function () { grpIdx = (grpIdx + 1) % groups.length; render(); };
      var cls = bar.querySelector('#vmt-close');
      if (cls) {
        cls.onclick = function () {
          bar.classList.add('is-hidden');
          document.body.classList.remove('vmt-on');
          if (timer) clearInterval(timer);
          try { sessionStorage.setItem(HIDE_KEY, '1'); } catch (e) {}
        };
      }
    }

    Promise.all([
      fetch('./macro_pulse.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch('./market_quotes.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (pair) {
      groups = buildGroups(pair[0], pair[1]);
      render();
      timer = setInterval(function () {
        if (document.hidden || bar.classList.contains('is-hidden')) return;
        grpIdx = (grpIdx + 1) % groups.length;
        render();
      }, 9000);
    });
  }

  window.ValusMacroTicker = { init: init };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

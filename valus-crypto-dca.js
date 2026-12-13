/**
 * VALUS LAB v83.0 — 코인 적립식(DCA) · 김치프리미엄 진입 비교 시뮬레이터
 * - 0원 · 100% 브라우저 로컬 연산 · ValusLiveFeed 업비트/바이낸스 실시간 시세 연동
 * - 법무 준수: 특정 코인 매수 권유·수익 보장 0% · 고변동성 원금 손실 유의 고지
 */
(function () {
  'use strict';

  if (window.ValusCryptoDCA) return;

  var COINS = [
    { sym: 'BTC', name: '비트코인', fallbackKrw: 62900000, basePct: 12 },
    { sym: 'ETH', name: '이더리움', fallbackKrw: 3295000, basePct: 10 },
    { sym: 'SOL', name: '솔라나', fallbackKrw: 184800, basePct: 14 },
    { sym: 'XRP', name: '리플', fallbackKrw: 1895, basePct: 8 }
  ];

  var state = {
    sym: 'BTC',
    initMan: 500,
    monthlyMan: 30,
    years: 3,
    annualPct: 12,
    live: null
  };

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"'`]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c];
    });
  }

  function fmtMan(man) {
    var n = Math.round(Number(man) || 0);
    var sign = n < 0 ? '-' : '';
    var a = Math.abs(n);
    if (a >= 10000) {
      var uk = Math.floor(a / 10000);
      var rem = a % 10000;
      return sign + uk.toLocaleString('ko-KR') + '억' + (rem > 0 ? ' ' + rem.toLocaleString('ko-KR') + '만' : '');
    }
    return sign + a.toLocaleString('ko-KR') + '만';
  }

  function getCoinQuote(sym) {
    var meta = COINS.find(function (c) { return c.sym === sym; }) || COINS[0];
    var lv = state.live || (window.ValusLiveFeed && window.ValusLiveFeed.getSnapshot ? window.ValusLiveFeed.getSnapshot() : null);
    var c = lv && lv.crypto && lv.crypto[sym] ? lv.crypto[sym] : null;
    var krw = (c && c.krw > 0) ? Number(c.krw) : meta.fallbackKrw;
    var chg = (c && isFinite(Number(c.chgKrw))) ? Number(c.chgKrw) : 0;
    var kimp = (c && c.kimpPct != null && isFinite(Number(c.kimpPct))) ? Number(c.kimpPct) : null;
    return { meta: meta, krw: krw, chg: chg, kimp: kimp };
  }

  function runDca(annualPct) {
    var init = Math.max(0, Number(state.initMan) || 0);
    var mon = Math.max(0, Number(state.monthlyMan) || 0);
    var yrs = Math.max(1, Math.min(10, Number(state.years) || 3));
    var rM = (annualPct / 100) / 12;
    var bal = init;
    var contrib = init;
    for (var m = 0; m < yrs * 12; m++) {
      bal = Math.max(0, bal * (1 + rM) + mon);
      contrib += mon;
    }
    var gain = bal - contrib;
    var roi = contrib > 0 ? (gain / contrib) * 100 : 0;
    return { contrib: Math.round(contrib), finalVal: Math.round(bal), gain: Math.round(gain), roi: roi };
  }

  function render(el) {
    if (!el) return;
    var cur = getCoinQuote(state.sym);
    var lowPct = Math.max(-35, state.annualPct - 15);
    var midPct = state.annualPct;
    var highPct = Math.min(45, state.annualPct + 15);

    var low = runDca(lowPct);
    var mid = runDca(midPct);
    var high = runDca(highPct);

    var initKrw = state.initMan * 10000;
    var qtyNow = cur.krw > 0 ? (initKrw / cur.krw) : 0;
    var kimpDiffPct = cur.kimp != null ? cur.kimp : 2.0;
    var kimpCostMan = Math.round((state.initMan * Math.abs(kimpDiffPct)) / 100);
    var kimpMsg = cur.kimp != null
      ? ('현재 ' + cur.meta.sym + ' 김프는 <strong>' + (cur.kimp >= 0 ? '+' : '') + cur.kimp.toFixed(2) + '%</strong>입니다. 초기 ' + fmtMan(state.initMan) + '원 기준 해외 시세 대비 약 <strong>' + fmtMan(kimpCostMan) + '원</strong> ' + (cur.kimp >= 0 ? '프리미엄(고가)' : '역프리미엄(할인)') + ' 구간입니다.')
      : ('실시간 업비트·바이낸스 김프 동기화 중입니다. 김프 +2% vs 역프 -2% 진입 시 동일 금액 대비 매수 수량이 약 4% 차이 납니다.');

    el.innerHTML =
      '<section class="vcd-wrap" aria-label="코인 적립식 및 김치프리미엄 시뮬레이터">' +
        '<span class="vcd-kicker">실시간 국내·해외 시세 연동 · 쉬운 계산기</span>' +
        '<h3 class="vcd-title">₿ 매달 코인 모으기 · 국내 가격 차이 계산기</h3>' +
        '<p class="vcd-sub">비트코인·이더리움 등 주요 코인을 매달 조금씩 모았을 때, 가격이 오르거나 내렸을 때 내 돈이 얼마가 되는지 쉽게 계산해 드립니다.</p>' +

        '<div class="vcd-coins">' +
          COINS.map(function (c) {
            var q = getCoinQuote(c.sym);
            var pTxt = q.krw >= 100000 ? (Math.round(q.krw / 10000).toLocaleString('ko-KR') + '만원') : (Math.round(q.krw).toLocaleString('ko-KR') + '원');
            var kpTxt = q.kimp != null ? ('김프 ' + (q.kimp >= 0 ? '+' : '') + q.kimp.toFixed(1) + '%') : '실시간';
            return '<button type="button" class="vcd-coin' + (state.sym === c.sym ? ' is-on' : '') + '" data-vcd-sym="' + c.sym + '">' +
              '<div class="vcd-coin-top"><span class="vcd-coin-nm">' + esc(c.name) + ' (' + c.sym + ')</span><span class="vcd-coin-kp">' + esc(kpTxt) + '</span></div>' +
              '<div class="vcd-coin-pr">' + esc(pTxt) + '</div>' +
              '<div class="vcd-coin-chg ' + (q.chg >= 0 ? 'up' : 'dn') + '">' + (q.chg >= 0 ? '+' : '') + q.chg.toFixed(2) + '%</div>' +
            '</button>';
          }).join('') +
        '</div>' +

        '<div class="vcd-grid">' +
          '<div class="vcd-ctrl">' +
            '<div class="vcd-fld">' +
              '<div class="vcd-fld-hd"><span>초기 진입금</span><span class="vcd-fld-val">' + esc(fmtMan(state.initMan)) + '원</span></div>' +
              '<div class="vcd-chips">' +
                [100, 300, 500, 1000, 3000].map(function (v) {
                  return '<button type="button" class="vcd-chip' + (state.initMan === v ? ' is-on' : '') + '" data-vcd-init="' + v + '">' + esc(fmtMan(v)) + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +
            '<div class="vcd-fld">' +
              '<div class="vcd-fld-hd"><span>월 적립금 (DCA)</span><span class="vcd-fld-val">' + esc(fmtMan(state.monthlyMan)) + '원/월</span></div>' +
              '<div class="vcd-chips">' +
                [0, 10, 30, 50, 100].map(function (v) {
                  return '<button type="button" class="vcd-chip' + (state.monthlyMan === v ? ' is-on' : '') + '" data-vcd-mon="' + v + '">' + (v === 0 ? '없음' : (v + '만')) + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +
            '<div class="vcd-fld">' +
              '<div class="vcd-fld-hd"><span>보유 기간</span><span class="vcd-fld-val">' + state.years + '년</span></div>' +
              '<div class="vcd-chips">' +
                [1, 2, 3, 5, 10].map(function (y) {
                  return '<button type="button" class="vcd-chip' + (state.years === y ? ' is-on' : '') + '" data-vcd-yr="' + y + '">' + y + '년</button>';
                }).join('') +
              '</div>' +
            '</div>' +
            '<div class="vcd-fld">' +
              '<div class="vcd-fld-hd"><span>1년에 얼마나 오를지 가정 (보통 기준)</span><span class="vcd-fld-val">' + (midPct >= 0 ? '+' : '') + midPct + '% /년</span></div>' +
              '<input type="range" id="vcd-rng" class="vcd-rng" min="-20" max="30" step="2" value="' + midPct + '" />' +
            '</div>' +
          '</div>' +

          '<div class="vcd-res">' +
            '<div class="vcd-kpis">' +
              '<div class="vcd-kpi hl">' +
                '<div class="vcd-kpi-lbl">' + state.years + '년 후 예상 평가금 (중립 가정)</div>' +
                '<div class="vcd-kpi-val amber">' + esc(fmtMan(mid.finalVal)) + '원</div>' +
                '<div class="vcd-kpi-sub">총 투입 원금 ' + esc(fmtMan(mid.contrib)) + '원</div>' +
              '</div>' +
              '<div class="vcd-kpi">' +
                '<div class="vcd-kpi-lbl">예상 손익 · 현재가 기준 수량</div>' +
                '<div class="vcd-kpi-val ' + (mid.gain >= 0 ? 'red' : 'blue') + '">' + (mid.gain >= 0 ? '+' : '') + esc(fmtMan(mid.gain)) + '원 (' + (mid.roi >= 0 ? '+' : '') + mid.roi.toFixed(1) + '%)</div>' +
                '<div class="vcd-kpi-sub">초기 약 ' + qtyNow.toFixed(cur.krw > 1000000 ? 4 : 2) + ' ' + cur.meta.sym + '</div>' +
              '</div>' +
            '</div>' +

            '<div class="vcd-scs">' +
              '<div class="vcd-sc"><div class="vcd-sc-t">하락 스트레스 (연 ' + (lowPct >= 0 ? '+' : '') + lowPct + '%)</div><div class="vcd-sc-v">' + esc(fmtMan(low.finalVal)) + '원</div><div class="vcd-sc-s">' + (low.gain >= 0 ? '+' : '') + esc(fmtMan(low.gain)) + '원</div></div>' +
              '<div class="vcd-sc mid"><div class="vcd-sc-t">중립 가정 (연 ' + (midPct >= 0 ? '+' : '') + midPct + '%)</div><div class="vcd-sc-v">' + esc(fmtMan(mid.finalVal)) + '원</div><div class="vcd-sc-s">' + (mid.gain >= 0 ? '+' : '') + esc(fmtMan(mid.gain)) + '원</div></div>' +
              '<div class="vcd-sc"><div class="vcd-sc-t">상승 시나리오 (연 +' + highPct + '%)</div><div class="vcd-sc-v">' + esc(fmtMan(high.finalVal)) + '원</div><div class="vcd-sc-s">+' + esc(fmtMan(high.gain)) + '원</div></div>' +
            '</div>' +

            '<div class="vcd-kimp-box">' + kimpMsg + '</div>' +
          '</div>' +
        '</div>' +

        '<div class="vcd-foot">' +
          '<div class="vcd-disc">※ 디지털자산은 가격 변동성이 매우 크며 원금 전액 손실 위험이 있습니다. 본 도구는 사용자 가정 기반 단순 계산기이며 특정 가상자산의 매수·매도 권유나 수익 보장이 아닙니다.</div>' +
          '<button type="button" class="vcd-copy" id="vcd-copy-btn">시뮬레이션 복사</button>' +
        '</div>' +
      '</section>';

    el.querySelectorAll('[data-vcd-sym]').forEach(function (b) {
      b.onclick = function () {
        var found = COINS.find(function (c) { return c.sym === b.dataset.vcdSym; });
        if (found) { state.sym = found.sym; state.annualPct = found.basePct; render(el); }
      };
    });
    el.querySelectorAll('[data-vcd-init]').forEach(function (b) {
      b.onclick = function () { state.initMan = Number(b.dataset.vcdInit) || 0; render(el); };
    });
    el.querySelectorAll('[data-vcd-mon]').forEach(function (b) {
      b.onclick = function () { state.monthlyMan = Number(b.dataset.vcdMon) || 0; render(el); };
    });
    el.querySelectorAll('[data-vcd-yr]').forEach(function (b) {
      b.onclick = function () { state.years = Number(b.dataset.vcdYr) || 3; render(el); };
    });
    var rng = el.querySelector('#vcd-rng');
    if (rng) rng.oninput = function () { state.annualPct = Number(rng.value) || 0; render(el); };
    var copyBtn = el.querySelector('#vcd-copy-btn');
    if (copyBtn) {
      copyBtn.onclick = function () {
        var txt = '[VALUS ' + cur.meta.name + ' DCA 시뮬레이션]\n' +
          '조건: 초기 ' + fmtMan(state.initMan) + '원 + 월 ' + fmtMan(state.monthlyMan) + '원 × ' + state.years + '년 (원금 ' + fmtMan(mid.contrib) + '원)\n' +
          '하락(' + lowPct + '%): ' + fmtMan(low.finalVal) + '원 | 중립(' + midPct + '%): ' + fmtMan(mid.finalVal) + '원 | 상승(+' + highPct + '%): ' + fmtMan(high.finalVal) + '원\n' +
          '※ 단순 가정 계산이며 매수 권유·수익 보장이 아닙니다.';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            copyBtn.textContent = '✓ 복사 완료';
            setTimeout(function () { copyBtn.textContent = '시뮬레이션 복사'; }, 1500);
          }).catch(function () {});
        }
      };
    }
  }

  var _mountedEl = null;

  function mount(target) {
    var el = typeof target === 'string' ? document.getElementById(target) : target;
    if (!el) return;
    _mountedEl = el;
    render(el);
    window.addEventListener('valus:live-updated', function (ev) {
      if (ev && ev.detail) {
        state.live = ev.detail;
        render(el);
      }
    });
  }

  function selectCoin(sym) {
    var found = COINS.find(function (c) { return c.sym === sym; });
    if (!found) return;
    state.sym = found.sym;
    state.annualPct = found.basePct;
    if (_mountedEl) render(_mountedEl);
  }

  window.ValusCryptoDCA = { mount: mount, selectCoin: selectCoin };

  window.addEventListener('DOMContentLoaded', function () {
    var autoEl = document.getElementById('valus-crypto-dca-mount');
    if (autoEl) mount(autoEl);
  });
})();

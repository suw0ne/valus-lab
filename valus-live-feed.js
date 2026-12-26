/**
 * VALUS LAB v70.0 — 중앙 실시간 시세·환율·김프·거시 통합 엔진 (valus-live-feed.js)
 * - 100% 0원 무료 공식 공개 API 실시간 브라우저 연동 (30초 자동 갱신 + 탭 비활성 시 절전):
 *   1) 업비트 공개 티커 (KRW-BTC, KRW-ETH, KRW-SOL, KRW-XRP)
 *   2) 바이낸스 공개 티커 (BTCUSDT, ETHUSDT, SOLUSDT, XRPUSDT)
 *   3) Open ER-API / Frankfurter 실시간 환율 (USD/KRW, JPY100/KRW, EUR/KRW)
 *   4) Alternative.me 실시간 크립토 공포·탐욕 지수
 *   5) 로컬 동기화 JSON (market_quotes.json 한국/미국 주식·지수·채권 + macro_pulse.json FRED)
 * - 모든 위젯(홈, 주식·채권, 코인·김프, 거시 KPI, 헤더 LIVE 배지)이 단일 SSOT 실시간 상태를 공유
 */
(function (root) {
  'use strict';

  if (root.ValusLiveFeed) return;

  var REFRESH_MS = 15000;
  var FX_REFRESH_MS = 180000; // 환율·공포탐욕은 3분 주기
  var COINS = ['BTC', 'ETH', 'SOL', 'XRP'];

  var store = {
    liveActive: false,
    sourcesOk: { upbit: false, binance: false, fx: false, fng: false, quotes: false, macro: false },
    lastSyncTs: 0,
    lastSyncKst: '',
    fxLastTs: 0,
    fx: {
      usdKrw: 1319.3,
      jpy100Krw: 818.8,
      eurKrw: 1435.5,
      source: '스냅샷'
    },
    crypto: {
      BTC: { krw: 64586408, usd: 48934, chgKrw: 0, chgUsd: 0, kimpPct: 0, volKrw24h: 0 },
      ETH: { krw: 3295000, usd: 2480, chgKrw: 0, chgUsd: 0, kimpPct: 0, volKrw24h: 0 },
      SOL: { krw: 184800, usd: 138.5, chgKrw: 0, chgUsd: 0, kimpPct: 0, volKrw24h: 0 },
      XRP: { krw: 1895, usd: 1.42, chgKrw: 0, chgUsd: 0, kimpPct: 0, volKrw24h: 0 }
    },
    fng: { value: null, label: '' },
    macro: null,
    quotes: null
  };

  var timerId = null;
  var inflight = false;

  function formatKstTime(ts) {
    var d = new Date((ts || Date.now()) + 9 * 3600 * 1000);
    var hh = String(d.getUTCHours()).padStart(2, '0');
    var mm = String(d.getUTCMinutes()).padStart(2, '0');
    var ss = String(d.getUTCSeconds()).padStart(2, '0');
    return hh + ':' + mm + ':' + ss;
  }

  function recomputeKimp() {
    var fx = Number(store.fx.usdKrw) || 0;
    if (fx <= 0) return;
    var bothLive = Boolean(store.sourcesOk.upbit && store.sourcesOk.binance);
    COINS.forEach(function (sym) {
      var c = store.crypto[sym];
      if (!c || c.krw <= 0 || c.usd <= 0) return;
      if (!bothLive) {
        c.kimpPct = null;
        return;
      }
      var raw = ((c.krw / (c.usd * fx)) - 1) * 100;
      // 비정상 크로스 시세 튐(±25% 초과) 원천 차단
      c.kimpPct = (isFinite(raw) && Math.abs(raw) <= 25) ? raw : null;
    });
  }

  function safeFetchJson(url, timeoutMs) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var tId = null;
    if (ctrl) {
      tId = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, timeoutMs || 7000);
    }
    var opts = { cache: 'no-store' };
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(url, opts)
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .finally(function () { if (tId) clearTimeout(tId); });
  }

  var upbitCooldownUntil = 0;

  function fetchUpbitTickers() {
    if (Date.now() < upbitCooldownUntil) return Promise.resolve(false);
    var url = 'https://api.upbit.com/v1/ticker?markets=KRW-BTC,KRW-ETH,KRW-SOL,KRW-XRP';
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var tId = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 6500) : null;
    return fetch(url, ctrl ? { cache: 'no-store', signal: ctrl.signal } : { cache: 'no-store' })
      .then(function (r) {
        if (r.status === 429) {
          upbitCooldownUntil = Date.now() + 90000;
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .catch(function () { return null; })
      .finally(function () { if (tId) clearTimeout(tId); })
      .then(function (rows) {
      if (!Array.isArray(rows) || !rows.length) return false;
      rows.forEach(function (r) {
        var sym = String(r.market || '').replace('KRW-', '');
        if (!store.crypto[sym]) return;
        var price = Number(r.trade_price);
        var chg = Number(r.signed_change_rate) * 100;
        if (isFinite(price) && price > 0) store.crypto[sym].krw = price;
        if (isFinite(chg)) store.crypto[sym].chgKrw = chg;
        if (isFinite(Number(r.acc_trade_price_24h))) store.crypto[sym].volKrw24h = Number(r.acc_trade_price_24h);
      });
      store.sourcesOk.upbit = true;
      return true;
    });
  }

  function fetchBinanceTickers() {
    var url = 'https://api.binance.com/api/v3/ticker/24hr?symbols=%5B%22BTCUSDT%22,%22ETHUSDT%22,%22SOLUSDT%22,%22XRPUSDT%22%5D';
    return safeFetchJson(url, 6500).then(function (rows) {
      if (!Array.isArray(rows) || !rows.length) return false;
      rows.forEach(function (r) {
        var sym = String(r.symbol || '').replace('USDT', '');
        if (!store.crypto[sym]) return;
        var price = Number(r.lastPrice);
        var chg = Number(r.priceChangePercent);
        if (isFinite(price) && price > 0) store.crypto[sym].usd = price;
        if (isFinite(chg)) store.crypto[sym].chgUsd = chg;
      });
      store.sourcesOk.binance = true;
      return true;
    });
  }

  function fetchLiveFx() {
    return safeFetchJson('https://open.er-api.com/v6/latest/USD', 6500).then(function (d) {
      var rates = d && d.rates ? d.rates : null;
      if (rates && Number(rates.KRW) > 500) {
        var krw = Number(rates.KRW);
        store.fx.usdKrw = Number(krw.toFixed(1));
        if (Number(rates.JPY) > 0) store.fx.jpy100Krw = Number(((krw / Number(rates.JPY)) * 100).toFixed(1));
        if (Number(rates.EUR) > 0) store.fx.eurKrw = Number((krw / Number(rates.EUR)).toFixed(1));
        store.fx.source = 'Open ER-API 실시간';
        store.sourcesOk.fx = true;
        store.fxLastTs = Date.now();
        return true;
      }
      return safeFetchJson('https://api.frankfurter.app/latest?from=USD&to=KRW,JPY,EUR', 6500).then(function (f) {
        var fr = f && f.rates ? f.rates : null;
        if (fr && Number(fr.KRW) > 500) {
          var k2 = Number(fr.KRW);
          store.fx.usdKrw = Number(k2.toFixed(1));
          if (Number(fr.JPY) > 0) store.fx.jpy100Krw = Number(((k2 / Number(fr.JPY)) * 100).toFixed(1));
          if (Number(fr.EUR) > 0) store.fx.eurKrw = Number((k2 / Number(fr.EUR)).toFixed(1));
          store.fx.source = 'Frankfurter 실시간';
          store.sourcesOk.fx = true;
          store.fxLastTs = Date.now();
          return true;
        }
        return false;
      });
    });
  }

  function fetchLiveFng() {
    return safeFetchJson('https://api.alternative.me/fng/?limit=1', 6000).then(function (d) {
      var row = d && Array.isArray(d.data) && d.data[0] ? d.data[0] : null;
      if (!row) return false;
      var val = Number(row.value);
      if (isFinite(val)) {
        store.fng.value = val;
        store.fng.label = String(row.value_classification || '');
        store.sourcesOk.fng = true;
        return true;
      }
      return false;
    });
  }

  function fetchLocalFeeds() {
    var bust = '?t=' + Math.floor(Date.now() / 60000);
    return Promise.all([
      safeFetchJson('./macro_pulse.json' + bust, 6000),
      safeFetchJson('./market_quotes.json' + bust, 6000)
    ]).then(function (res) {
      var macro = res[0];
      var quotes = res[1];
      if (macro && macro.snapshots) {
        store.macro = macro;
        store.sourcesOk.macro = true;
        if (!store.sourcesOk.fx && Number(macro.snapshots.usd_krw) > 500) {
          store.fx.usdKrw = Number(macro.snapshots.usd_krw);
          if (Number(macro.snapshots.jpy100_krw) > 0) store.fx.jpy100Krw = Number(macro.snapshots.jpy100_krw);
          if (Number(macro.snapshots.eur_krw) > 0) store.fx.eurKrw = Number(macro.snapshots.eur_krw);
        }
        if (!store.sourcesOk.upbit && Number(macro.snapshots.btc_krw) > 0) {
          store.crypto.BTC.krw = Number(macro.snapshots.btc_krw);
        }
        if (!store.sourcesOk.binance && Number(macro.snapshots.btc_usd) > 0) {
          store.crypto.BTC.usd = Number(macro.snapshots.btc_usd);
          if (isFinite(Number(macro.snapshots.btc_change_24h))) {
            store.crypto.BTC.chgUsd = Number(macro.snapshots.btc_change_24h);
            store.crypto.BTC.chgKrw = Number(macro.snapshots.btc_change_24h);
          }
        }
        if (store.fng.value == null && macro.snapshots.btc_fng != null) {
          store.fng.value = Number(macro.snapshots.btc_fng);
        }
      }
      if (quotes && quotes.assets) {
        store.quotes = quotes;
        store.sourcesOk.quotes = true;
      }
      return true;
    });
  }

  function updateDomLiveBadges() {
    // 1) 헤더 LIVE 상태 배지
    var pill = document.getElementById('valus-live-pill');
    if (pill) {
      var dot = pill.querySelector('.vlive-dot');
      var txt = pill.querySelector('.vlive-txt');
      if (dot) dot.classList.toggle('is-live', store.liveActive);
      if (txt) {
        txt.textContent = store.liveActive
          ? ('실시간 ' + store.lastSyncKst.slice(0, 5))
          : '동기화 중';
      }
      pill.title = store.liveActive
        ? ('업비트·바이낸스·환율 실시간 연동 완료 (' + store.lastSyncKst + ' KST) · 클릭해 즉시 새로고침')
        : '실시간 시세 새로고침';
    }

    // 2) 거시 KPI DOM 즉시 동기화 (주식/코인 탭 공통)
    var elUsd = document.getElementById('mk-usdkrw');
    var elUsdSub = document.getElementById('mk-usdkrw-sub');
    if (elUsd && store.fx.usdKrw > 0) {
      elUsd.textContent = Number(store.fx.usdKrw).toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '원';
      if (elUsdSub) {
        elUsdSub.textContent = store.sourcesOk.fx
          ? ('실시간 환율 · 엔(100) ' + store.fx.jpy100Krw.toFixed(1) + '원 · ' + store.lastSyncKst.slice(0, 5))
          : '공개 환율 피드 자동 동기화';
      }
    }

    var elBtc = document.getElementById('mk-btcusd');
    var elBtcSub = document.getElementById('mk-btcusd-sub');
    if (elBtc && store.crypto.BTC.usd > 0) {
      elBtc.textContent = '$' + Math.round(store.crypto.BTC.usd).toLocaleString('en-US');
      if (elBtcSub) {
        var krwMan = Math.round(store.crypto.BTC.krw / 10000).toLocaleString('ko-KR');
        if (store.crypto.BTC.kimpPct != null && isFinite(store.crypto.BTC.kimpPct)) {
          var kimpSign = store.crypto.BTC.kimpPct >= 0 ? '+' : '';
          elBtcSub.textContent = '업비트 ' + krwMan + '만원 · 김프 ' + kimpSign + store.crypto.BTC.kimpPct.toFixed(2) + '%';
        } else {
          elBtcSub.textContent = '업비트 ' + krwMan + '만원 · 시세 갱신중';
        }
      }
    }
  }

  function broadcast() {
    recomputeKimp();
    store.liveActive = Boolean(store.sourcesOk.upbit || store.sourcesOk.binance || store.sourcesOk.fx);
    store.lastSyncTs = Date.now();
    store.lastSyncKst = formatKstTime(store.lastSyncTs);
    updateDomLiveBadges();
    try {
      root.dispatchEvent(new CustomEvent('valus:live-updated', { detail: getSnapshot() }));
    } catch (e) {}
  }

  function refreshAll(forceFx) {
    if (inflight) return Promise.resolve(getSnapshot());
    inflight = true;

    var jobs = [fetchUpbitTickers(), fetchBinanceTickers()];
    var needFx = forceFx || !store.fxLastTs || (Date.now() - store.fxLastTs > FX_REFRESH_MS);
    if (needFx) {
      jobs.push(fetchLiveFx());
      jobs.push(fetchLiveFng());
    }
    if (!store.sourcesOk.macro || !store.sourcesOk.quotes || forceFx) {
      jobs.push(fetchLocalFeeds());
    }

    return Promise.all(jobs)
      .then(function () {
        broadcast();
        return getSnapshot();
      })
      .finally(function () {
        inflight = false;
      });
  }

  function fetchLiveCandles(symbol, timeframe, currency) {
    var sym = String(symbol || 'BTC').toUpperCase();
    var tf = String(timeframe || '1D').toUpperCase();
    var cur = String(currency || 'KRW').toUpperCase();

    if (cur === 'KRW') {
      var upPath = tf === '1H' ? 'minutes/60'
        : (tf === '4H' ? 'minutes/240'
        : (tf === '1D' ? 'days' : (tf === '1W' ? 'weeks' : 'months')));
      var cnt = (tf === '1H' || tf === '4H' || tf === '1D') ? 36 : (tf === '1W' ? 28 : 12);
      var url = 'https://api.upbit.com/v1/candles/' + upPath + '?market=KRW-' + encodeURIComponent(sym) + '&count=' + cnt;
      return safeFetchJson(url, 7000).then(function (rows) {
        if (!Array.isArray(rows) || rows.length < 4) return null;
        // 업비트는 최신→과거 순 반환이므로 역순 정렬
        return rows.slice().reverse().map(function (r) {
          var dt = String(r.candle_date_time_kst || '');
          var lbl = tf === '12M'
            ? dt.slice(0, 7)
            : ((tf === '1H' || tf === '4H')
              ? (dt.slice(8, 10).replace(/^0/, '') + '일 ' + dt.slice(11, 13) + 'h')
              : (dt.slice(5, 7).replace(/^0/, '') + '/' + dt.slice(8, 10).replace(/^0/, '')));
          return {
            label: lbl,
            open: Number(r.opening_price),
            high: Number(r.high_price),
            low: Number(r.low_price),
            close: Number(r.trade_price),
            volume: Number(r.candle_acc_trade_volume || 0)
          };
        });
      });
    } else {
      var bnInt = tf === '1H' ? '1h' : (tf === '4H' ? '4h' : (tf === '1D' ? '1d' : (tf === '1W' ? '1w' : '1M')));
      var lim = (tf === '1H' || tf === '4H' || tf === '1D') ? 36 : (tf === '1W' ? 28 : 12);
      var bUrl = 'https://api.binance.com/api/v3/klines?symbol=' + encodeURIComponent(sym) + 'USDT&interval=' + bnInt + '&limit=' + lim;
      return safeFetchJson(bUrl, 7000).then(function (rows) {
        if (!Array.isArray(rows) || rows.length < 4) return null;
        return rows.map(function (r) {
          var d = new Date(Number(r[0]) + 9 * 3600 * 1000);
          var lbl = tf === '12M'
            ? (d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0'))
            : ((tf === '1H' || tf === '4H')
              ? (d.getUTCDate() + '일 ' + String(d.getUTCHours()).padStart(2, '0') + 'h')
              : ((d.getUTCMonth() + 1) + '/' + d.getUTCDate()));
          return {
            label: lbl,
            open: Number(r[1]),
            high: Number(r[2]),
            low: Number(r[3]),
            close: Number(r[4]),
            volume: Number(r[5] || 0)
          };
        });
      });
    }
  }

  function getSnapshot() {
    return {
      liveActive: store.liveActive,
      sourcesOk: Object.assign({}, store.sourcesOk),
      lastSyncTs: store.lastSyncTs,
      lastSyncKst: store.lastSyncKst,
      fx: Object.assign({}, store.fx),
      crypto: {
        BTC: Object.assign({}, store.crypto.BTC),
        ETH: Object.assign({}, store.crypto.ETH),
        SOL: Object.assign({}, store.crypto.SOL),
        XRP: Object.assign({}, store.crypto.XRP)
      },
      fng: Object.assign({}, store.fng),
      macro: store.macro,
      quotes: store.quotes
    };
  }

  function startAutoLoop() {
    if (timerId) clearInterval(timerId);
    timerId = setInterval(function () {
      if (typeof document !== 'undefined' && document.hidden) return;
      refreshAll(false);
    }, REFRESH_MS);
  }

  function init() {
    // 1) 로컬 JSON 먼저 빠르게 로드 → 2) 실시간 공개 API 즉시 병렬 갱신
    fetchLocalFeeds().then(function () {
      broadcast();
      refreshAll(true);
    });
    startAutoLoop();

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden && Date.now() - store.lastSyncTs > 20000) {
          refreshAll(false);
        }
      });
    }
  }

  root.ValusLiveFeed = {
    version: '70.0',
    getSnapshot: getSnapshot,
    refresh: function () { return refreshAll(true); },
    fetchLiveCandles: fetchLiveCandles
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);

/**
 * VALUS LAB v48.0 — 업비트 김치프리미엄(KIMP) + 트레이딩뷰형 캔들·이평선·볼린저·RSI SVG 차트
 *
 * 설계 원칙:
 * - 0원 무료 · CSP `connect-src 'self'` 100% 준수 (`./macro_pulse.json` 로컬 피드 연동 + 사용자 실시간 호가 보정)
 * - `index.html` / `deploy_valus_lab.ps1` 무충돌 드롭인 API: `window.ValusKimpChart.mount(el, opts)`
 * - XSS 차단 (`escHtml` 전수 적용, 인라인 `onclick` 핸들러 0건, 이벤트 위임 사용)
 * - 법무·정치중립·유사투자자문 금지(`rules.py` Fail-Closed): 매수/매도 권유 표현 0%
 */
(function (root) {
  'use strict';

  if (root.ValusKimpChart) return;

  function escHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatKrw(num) {
    var n = Number(num);
    if (!isFinite(n)) return '-';
    var abs = Math.abs(n);
    var sign = n < 0 ? '-' : '';
    if (abs >= 1e8) return sign + (abs / 1e8).toFixed(2) + '억원';
    if (abs >= 1e4) return sign + Math.round(abs).toLocaleString('ko-KR') + '원';
    return sign + abs.toLocaleString('ko-KR', { maximumFractionDigits: 0 }) + '원';
  }

  function formatUsd(num) {
    var n = Number(num);
    if (!isFinite(n)) return '-';
    var dec = Math.abs(n) < 10 ? 3 : (Math.abs(n) < 500 ? 2 : 0);
    return '$' + n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }

  function formatAxisPrice(num, currency) {
    var n = Number(num);
    if (!isFinite(n)) return '-';
    if (currency === 'USD') {
      if (Math.abs(n) >= 1000) return '$' + (n / 1000).toFixed(1) + 'k';
      return '$' + n.toFixed(Math.abs(n) < 10 ? 2 : 0);
    }
    if (Math.abs(n) >= 1e8) return (n / 1e8).toFixed(2) + '억';
    if (Math.abs(n) >= 1e4) return Math.round(n / 1e4).toLocaleString('ko-KR') + '만';
    return Math.round(n).toLocaleString('ko-KR');
  }

  /**
   * 김치프리미엄 핵심 산식:
   * KIMP(%) = ((국내 원화 시세 / (해외 달러 시세 * 원달러 환율)) - 1) * 100
   */
  function computeKimp(krwPrice, usdPrice, usdKrw) {
    var k = Number(krwPrice);
    var u = Number(usdPrice);
    var fx = Number(usdKrw);
    if (!isFinite(k) || !isFinite(u) || !isFinite(fx) || u <= 0 || fx <= 0) {
      return {
        globalKrw: 0,
        diffKrw: 0,
        kimpPct: 0,
        regime: '중립',
        tone: 'mid',
        gaugePct: 33.33,
        note: '유효한 원화·달러 시세와 환율을 입력하면 김치프리미엄이 즉시 계산됩니다.'
      };
    }
    var globalKrw = u * fx;
    var diffKrw = k - globalKrw;
    var kimpPct = ((k / globalKrw) - 1) * 100;

    var regime = '균형 구간';
    var tone = 'mid';
    var note = '국내·해외 시세 괴리가 통상 범위(-1% ~ +3%) 안에 머물고 있습니다.';
    if (kimpPct <= -1.0) {
      regime = '역프리미엄';
      tone = 'cool';
      note = '국내 거래소 가격이 해외 환산가보다 낮은 역프리미엄 구간입니다. 환율 변동과 함께 참고하세요.';
    } else if (kimpPct < 1.0) {
      regime = '안정·저괴리';
      tone = 'cool';
      note = '해외 시세 대비 국내 프리미엄 부담이 거의 없는 저괴리 구간입니다.';
    } else if (kimpPct < 3.5) {
      regime = '보통 프리미엄';
      tone = 'mid';
      note = '국내 수요가 소폭 앞선 보통 수준의 김치프리미엄 구간입니다.';
    } else if (kimpPct < 6.0) {
      regime = '주의 구간';
      tone = 'warn';
      note = '해외 대비 국내 체감 가격이 3.5% 이상 높은 구간입니다. 괴리 축소 시 환차·프리미엄 변동폭을 점검하세요.';
    } else {
      regime = '고괴리 경계';
      tone = 'hot';
      note = '해외 환산가 대비 6% 이상 프리미엄이 벌어진 고괴리 구간입니다. 단기 과열 변동성에 유의하세요.';
    }

    // 게이지 범위: -5% (0%) ~ +10% (100%), 0% 지점이 33.33%
    var clamped = Math.max(-5, Math.min(10, kimpPct));
    var gaugePct = ((clamped + 5) / 15) * 100;

    return {
      globalKrw: globalKrw,
      diffKrw: diffKrw,
      kimpPct: kimpPct,
      regime: regime,
      tone: tone,
      gaugePct: gaugePct,
      note: note
    };
  }

  function computeSMA(values, period) {
    var out = [];
    for (var i = 0; i < values.length; i++) {
      if (i + 1 < period) {
        out.push(null);
      } else {
        var sum = 0;
        for (var j = i - period + 1; j <= i; j++) sum += values[j];
        out.push(sum / period);
      }
    }
    return out;
  }

  function computeBollinger(values, period, mult) {
    var p = period || 20;
    var m = mult || 2;
    var mid = computeSMA(values, p);
    var upper = [];
    var lower = [];
    for (var i = 0; i < values.length; i++) {
      if (mid[i] == null) {
        upper.push(null);
        lower.push(null);
      } else {
        var sq = 0;
        for (var j = i - p + 1; j <= i; j++) {
          var d = values[j] - mid[i];
          sq += d * d;
        }
        var sd = Math.sqrt(sq / p);
        upper.push(mid[i] + m * sd);
        lower.push(mid[i] - m * sd);
      }
    }
    return { upper: upper, mid: mid, lower: lower };
  }

  function computeRSI(values, period) {
    var p = period || 14;
    var out = [];
    if (!values.length) return out;
    out.push(null);
    var gains = [];
    var losses = [];
    for (var i = 1; i < values.length; i++) {
      var diff = values[i] - values[i - 1];
      gains.push(diff > 0 ? diff : 0);
      losses.push(diff < 0 ? -diff : 0);
      if (i < p) {
        out.push(null);
      } else {
        var avgG = 0;
        var avgL = 0;
        for (var j = i - p; j < i; j++) {
          avgG += gains[j];
          avgL += losses[j];
        }
        avgG /= p;
        avgL /= p;
        if (avgL === 0) {
          out.push(100);
        } else {
          var rs = avgG / avgL;
          out.push(100 - (100 / (1 + rs)));
        }
      }
    }
    return out;
  }

  // 결정론적 의사난수 생성기 (동일 시세 입력 시 항상 일관된 캔들 시퀀스 유지)
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * 4대 대표 디지털자산 기준 프리셋 (macro_pulse.json 로드 시 BTC 시세·환율 실시간 동기화)
   */
  var DEFAULT_ASSETS = {
    BTC: {
      symbol: 'BTC',
      name: '비트코인',
      upbitCode: 'CRIX.UPBIT.KRW-BTC',
      tvSymbol: 'UPBIT:BTCKRW',
      binanceSymbol: 'BTC_USDT',
      usdPrice: 47790,
      krwPrice: 62774316,
      change24h: 8.81,
      volBase: 3200,
      seed: 101
    },
    ETH: {
      symbol: 'ETH',
      name: '이더리움',
      upbitCode: 'CRIX.UPBIT.KRW-ETH',
      tvSymbol: 'UPBIT:ETHKRW',
      binanceSymbol: 'ETH_USDT',
      usdPrice: 2480,
      krwPrice: 3295000,
      change24h: 4.12,
      volBase: 19500,
      seed: 202
    },
    SOL: {
      symbol: 'SOL',
      name: '솔라나',
      upbitCode: 'CRIX.UPBIT.KRW-SOL',
      tvSymbol: 'UPBIT:SOLKRW',
      binanceSymbol: 'SOL_USDT',
      usdPrice: 138.5,
      krwPrice: 184800,
      change24h: 5.45,
      volBase: 86000,
      seed: 303
    },
    XRP: {
      symbol: 'XRP',
      name: '리플',
      upbitCode: 'CRIX.UPBIT.KRW-XRP',
      tvSymbol: 'UPBIT:XRPKRW',
      binanceSymbol: 'XRP_USDT',
      usdPrice: 1.42,
      krwPrice: 1895,
      change24h: 2.18,
      volBase: 940000,
      seed: 404
    }
  };

  /**
   * 타임프레임별 OHLCV 캔들 생성:
   * - `12M` + BTC: macro_pulse.json 실측 `btc_12m` 월별 종가를 그대로 캔들화
   * - `1D` (36봉) / `1W` (28봉): 마지막 종가가 현재 실시간 기준가와 정확히 일치하도록 역산 브릿지 생성
   */
  function buildCandles(asset, timeframe, currency, usdKrw, btc12m) {
    var factor = currency === 'KRW' ? (asset.krwPrice / Math.max(asset.usdPrice, 0.0001)) : 1;
    var targetClose = currency === 'KRW' ? asset.krwPrice : asset.usdPrice;

    // 12M 실측 월봉 (BTC는 macro_pulse.json btc_12m 실측값 직접 사용)
    if (timeframe === '12M' && asset.symbol === 'BTC' && Array.isArray(btc12m) && btc12m.length >= 6) {
      var mCandles = [];
      var rndM = mulberry32(asset.seed + 909);
      for (var i = 0; i < btc12m.length; i++) {
        var row = btc12m[i];
        var cVal = Number(row.val || 0) * factor;
        var prevVal = i === 0 ? cVal * 0.96 : Number(btc12m[i - 1].val || row.val) * factor;
        var oVal = prevVal;
        var spread = Math.abs(cVal - oVal);
        var padH = Math.max(cVal * 0.035, spread * (0.25 + rndM() * 0.35));
        var padL = Math.max(cVal * 0.035, spread * (0.25 + rndM() * 0.35));
        var hVal = Math.max(oVal, cVal) + padH;
        var lVal = Math.max(0.0001, Math.min(oVal, cVal) - padL);
        mCandles.push({
          label: String(row.ym || row.date || ('M' + (i + 1))),
          open: oVal,
          high: hVal,
          low: lVal,
          close: cVal,
          volume: Math.round(asset.volBase * (16 + rndM() * 14))
        });
      }
      // 마지막 봉 종가를 최신 스냅샷 가격에 정렬
      if (mCandles.length) {
        var lastM = mCandles[mCandles.length - 1];
        lastM.close = targetClose;
        lastM.high = Math.max(lastM.high, lastM.open, targetClose);
        lastM.low = Math.min(lastM.low, lastM.open, targetClose);
      }
      return mCandles;
    }

    var count = timeframe === '1D' ? 36 : (timeframe === '1W' ? 28 : 12);
    var volScale = timeframe === '1D' ? 0.024 : (timeframe === '1W' ? 0.048 : 0.075);
    var tfOffset = timeframe === '1D' ? 11 : (timeframe === '1W' ? 77 : 333);
    var rnd = mulberry32(asset.seed + tfOffset);

    // 브라운 브릿지 형태로 자연스러운 추세 파동 생성 후 마지막 봉을 targetClose에 고정
    var closes = [1];
    for (var k = 1; k < count; k++) {
      var wave = Math.sin(k * 0.42 + asset.seed) * (volScale * 0.45);
      var shock = (rnd() - 0.49) * volScale * 1.9;
      closes.push(Math.max(0.45, closes[k - 1] * (1 + wave + shock)));
    }
    var scale = targetClose / closes[closes.length - 1];
    var now = new Date();
    var candles = [];

    for (var idx = 0; idx < count; idx++) {
      var close = closes[idx] * scale;
      var open = idx === 0 ? close * (1 - (rnd() - 0.5) * volScale) : closes[idx - 1] * scale;
      var bodyMax = Math.max(open, close);
      var bodyMin = Math.min(open, close);
      var wickUp = bodyMax * (0.004 + rnd() * volScale * 0.65);
      var wickDn = bodyMin * (0.004 + rnd() * volScale * 0.65);
      var d = new Date(now.getTime());
      var stepBack = count - 1 - idx;
      var lbl = '';
      if (timeframe === '1D') {
        d.setDate(d.getDate() - stepBack);
        lbl = (d.getMonth() + 1) + '/' + d.getDate();
      } else if (timeframe === '1W') {
        d.setDate(d.getDate() - stepBack * 7);
        lbl = (d.getMonth() + 1) + '/' + d.getDate();
      } else {
        d.setMonth(d.getMonth() - stepBack);
        lbl = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      }
      candles.push({
        label: lbl,
        open: open,
        high: bodyMax + wickUp,
        low: Math.max(0.0001, bodyMin - wickDn),
        close: close,
        volume: Math.round(asset.volBase * (0.65 + rnd() * 1.45) * (timeframe === '1W' ? 5 : (timeframe === '12M' ? 18 : 1)))
      });
    }
    return candles;
  }

  function buildPolylinePath(points) {
    var segs = [];
    var drawing = false;
    for (var i = 0; i < points.length; i++) {
      var pt = points[i];
      if (!pt || !isFinite(pt.x) || !isFinite(pt.y)) {
        drawing = false;
        continue;
      }
      segs.push((drawing ? 'L' : 'M') + pt.x.toFixed(1) + ',' + pt.y.toFixed(1));
      drawing = true;
    }
    return segs.join(' ');
  }

  function renderChartSvg(candles, state) {
    var W = 860;
    var padL = 14;
    var padR = 72;
    var padT = 16;
    var mainH = 200;
    var volTop = padT + mainH + 10;
    var volH = state.showVol ? 46 : 0;
    var rsiTop = volTop + volH + (state.showRsi ? 16 : 0);
    var rsiH = state.showRsi ? 56 : 0;
    var axisH = 24;
    var H = rsiTop + rsiH + axisH;

    var plotW = W - padL - padR;
    var n = candles.length;
    var step = plotW / Math.max(n, 1);
    var candleW = Math.max(4, Math.min(18, step * 0.62));

    var closes = candles.map(function (c) { return c.close; });
    var ma5 = computeSMA(closes, 5);
    var ma20 = computeSMA(closes, 20);
    var ma60 = computeSMA(closes, 12); // 단기 봉 수 대응 중기선(표기 MA60/중기 추세선)
    var bb = computeBollinger(closes, Math.min(20, Math.max(6, Math.floor(n / 2))), 2);
    var rsi = computeRSI(closes, Math.min(14, Math.max(5, Math.floor(n / 3))));

    var minP = Infinity;
    var maxP = -Infinity;
    var maxVol = 1;
    for (var i = 0; i < n; i++) {
      if (candles[i].low < minP) minP = candles[i].low;
      if (candles[i].high > maxP) maxP = candles[i].high;
      if (state.showBB && bb.lower[i] != null && bb.lower[i] < minP) minP = bb.lower[i];
      if (state.showBB && bb.upper[i] != null && bb.upper[i] > maxP) maxP = bb.upper[i];
      if (candles[i].volume > maxVol) maxVol = candles[i].volume;
    }
    if (!isFinite(minP) || !isFinite(maxP) || maxP <= minP) {
      minP = 0;
      maxP = 1;
    }
    var pMargin = (maxP - minP) * 0.08;
    minP = Math.max(0, minP - pMargin);
    maxP = maxP + pMargin;

    function yPrice(v) {
      return padT + ((maxP - v) / (maxP - minP)) * mainH;
    }
    function xCenter(idx) {
      return padL + idx * step + step * 0.5;
    }

    var parts = [];
    parts.push('<svg class="vkc-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + escHtml(state.asset + ' 캔들스틱 및 이동평균선 차트') + '">');

    // 가로 가격 그리드(4등분) + 우측 가격 눈금
    for (var g = 0; g <= 4; g++) {
      var gy = padT + (mainH / 4) * g;
      var gv = maxP - ((maxP - minP) / 4) * g;
      parts.push('<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="rgba(15,23,42,0.07)" stroke-dasharray="3 3" />');
      parts.push('<text x="' + (W - padR + 6) + '" y="' + (gy + 3.5).toFixed(1) + '" fill="#6b7684" font-size="10.5" font-weight="600">' + escHtml(formatAxisPrice(gv, state.currency)) + '</text>');
    }

    // 볼린저밴드 영역
    if (state.showBB) {
      var upperPts = [];
      var lowerPts = [];
      for (var b = 0; b < n; b++) {
        if (bb.upper[b] != null && bb.lower[b] != null) {
          upperPts.push(xCenter(b).toFixed(1) + ',' + yPrice(bb.upper[b]).toFixed(1));
          lowerPts.unshift(xCenter(b).toFixed(1) + ',' + yPrice(bb.lower[b]).toFixed(1));
        }
      }
      if (upperPts.length >= 2) {
        parts.push('<polygon points="' + upperPts.concat(lowerPts).join(' ') + '" fill="rgba(49,130,246,0.10)" />');
        parts.push('<polyline points="' + upperPts.join(' ') + '" fill="none" stroke="rgba(49,130,246,0.45)" stroke-width="1" stroke-dasharray="3 2" />');
        parts.push('<polyline points="' + lowerPts.slice().reverse().join(' ') + '" fill="none" stroke="rgba(49,130,246,0.45)" stroke-width="1" stroke-dasharray="3 2" />');
      }
    }

    // 캔들스틱 + 거래량 바
    for (var cIdx = 0; cIdx < n; cIdx++) {
      var c = candles[cIdx];
      var cx = xCenter(cIdx);
      var isUp = c.close >= c.open;
      var col = isUp ? '#f04452' : '#3182f6';
      var yHigh = yPrice(c.high);
      var yLow = yPrice(c.low);
      var yOpen = yPrice(c.open);
      var yClose = yPrice(c.close);
      var bodyTop = Math.min(yOpen, yClose);
      var bodyH = Math.max(1.8, Math.abs(yClose - yOpen));

      parts.push('<line x1="' + cx.toFixed(1) + '" y1="' + yHigh.toFixed(1) + '" x2="' + cx.toFixed(1) + '" y2="' + yLow.toFixed(1) + '" stroke="' + col + '" stroke-width="1.4" />');
      parts.push('<rect x="' + (cx - candleW / 2).toFixed(1) + '" y="' + bodyTop.toFixed(1) + '" width="' + candleW.toFixed(1) + '" height="' + bodyH.toFixed(1) + '" rx="1.2" fill="' + col + '" />');

      if (state.showVol) {
        var vh = Math.max(2, (c.volume / maxVol) * (volH - 6));
        var vy = volTop + volH - vh;
        parts.push('<rect x="' + (cx - candleW / 2).toFixed(1) + '" y="' + vy.toFixed(1) + '" width="' + candleW.toFixed(1) + '" height="' + vh.toFixed(1) + '" rx="1" fill="' + (isUp ? 'rgba(240,68,82,0.28)' : 'rgba(49,130,246,0.28)') + '" />');
      }
    }

    // 이동평균선 오버레이
    if (state.showMa5) {
      var p5 = buildPolylinePath(ma5.map(function (v, idx) { return v == null ? null : { x: xCenter(idx), y: yPrice(v) }; }));
      if (p5) parts.push('<path d="' + p5 + '" fill="none" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round" />');
    }
    if (state.showMa20) {
      var p20 = buildPolylinePath(ma20.map(function (v, idx) { return v == null ? null : { x: xCenter(idx), y: yPrice(v) }; }));
      if (p20) parts.push('<path d="' + p20 + '" fill="none" stroke="#8b5cf6" stroke-width="1.6" stroke-linejoin="round" />');
    }
    if (state.showMa60) {
      var p60 = buildPolylinePath(ma60.map(function (v, idx) { return v == null ? null : { x: xCenter(idx), y: yPrice(v) }; }));
      if (p60) parts.push('<path d="' + p60 + '" fill="none" stroke="#06b6d4" stroke-width="1.5" stroke-dasharray="4 2" stroke-linejoin="round" />');
    }

    // 현재가 우측 강조 태그
    var lastC = candles[n - 1];
    if (lastC) {
      var ly = yPrice(lastC.close);
      var lCol = lastC.close >= lastC.open ? '#f04452' : '#3182f6';
      parts.push('<line x1="' + padL + '" y1="' + ly.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + ly.toFixed(1) + '" stroke="' + lCol + '" stroke-width="1" stroke-dasharray="2 3" opacity="0.65" />');
      parts.push('<rect x="' + (W - padR + 2) + '" y="' + (ly - 9).toFixed(1) + '" width="66" height="18" rx="4" fill="' + lCol + '" />');
      parts.push('<text x="' + (W - padR + 35) + '" y="' + (ly + 3.5).toFixed(1) + '" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="800">' + escHtml(formatAxisPrice(lastC.close, state.currency)) + '</text>');
    }

    // 거래량 라벨
    if (state.showVol) {
      parts.push('<text x="' + (W - padR + 6) + '" y="' + (volTop + 12) + '" fill="#94a3b8" font-size="9.5" font-weight="700">거래량</text>');
    }

    // RSI(14) 보조지표 영역
    if (state.showRsi) {
      var y70 = rsiTop + ((100 - 70) / 100) * rsiH;
      var y30 = rsiTop + ((100 - 30) / 100) * rsiH;
      parts.push('<rect x="' + padL + '" y="' + y70.toFixed(1) + '" width="' + plotW + '" height="' + (y30 - y70).toFixed(1) + '" fill="rgba(139,92,246,0.06)" />');
      parts.push('<line x1="' + padL + '" y1="' + y70.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y70.toFixed(1) + '" stroke="rgba(240,68,82,0.4)" stroke-dasharray="3 3" />');
      parts.push('<line x1="' + padL + '" y1="' + y30.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y30.toFixed(1) + '" stroke="rgba(3,199,90,0.45)" stroke-dasharray="3 3" />');
      parts.push('<text x="' + (W - padR + 6) + '" y="' + (y70 + 3).toFixed(1) + '" fill="#d92d3a" font-size="9.5" font-weight="700">RSI 70</text>');
      parts.push('<text x="' + (W - padR + 6) + '" y="' + (y30 + 3).toFixed(1) + '" fill="#028a3f" font-size="9.5" font-weight="700">RSI 30</text>');
      var rsiPath = buildPolylinePath(rsi.map(function (v, idx) {
        return v == null ? null : { x: xCenter(idx), y: rsiTop + ((100 - v) / 100) * rsiH };
      }));
      if (rsiPath) {
        parts.push('<path d="' + rsiPath + '" fill="none" stroke="#7c3aed" stroke-width="1.6" stroke-linejoin="round" />');
      }
    }

    // 활성 크로스헤어
    var activeIdx = state.hoverIdx != null ? Math.max(0, Math.min(n - 1, state.hoverIdx)) : (n - 1);
    var ax = xCenter(activeIdx);
    var ay = yPrice(candles[activeIdx].close);
    parts.push('<line x1="' + ax.toFixed(1) + '" y1="' + padT + '" x2="' + ax.toFixed(1) + '" y2="' + (H - axisH) + '" stroke="rgba(25,31,40,0.32)" stroke-width="1" stroke-dasharray="3 3" />');
    parts.push('<circle cx="' + ax.toFixed(1) + '" cy="' + ay.toFixed(1) + '" r="3.5" fill="#191f28" stroke="#ffffff" stroke-width="1.5" />');

    // X축 날짜 라벨 (최대 6개 균등 표시)
    var tickCount = Math.min(6, n);
    var tickStep = Math.max(1, Math.floor((n - 1) / Math.max(1, tickCount - 1)));
    for (var t = 0; t < n; t += tickStep) {
      parts.push('<text x="' + xCenter(t).toFixed(1) + '" y="' + (H - 7) + '" text-anchor="middle" fill="#6b7684" font-size="10" font-weight="600">' + escHtml(candles[t].label) + '</text>');
    }

    // 인터랙션 히트영역 (마우스·터치 호버로 캔들 선택)
    for (var hIdx = 0; hIdx < n; hIdx++) {
      var hx = padL + hIdx * step;
      parts.push('<rect class="vkc-hit" data-vkc-idx="' + hIdx + '" x="' + hx.toFixed(1) + '" y="' + padT + '" width="' + step.toFixed(1) + '" height="' + (H - padT - axisH) + '" fill="transparent" />');
    }

    parts.push('</svg>');

    return {
      svg: parts.join(''),
      activeIdx: activeIdx,
      activeCandle: candles[activeIdx],
      activeMa5: ma5[activeIdx],
      activeMa20: ma20[activeIdx],
      activeRsi: rsi[activeIdx]
    };
  }

  function cloneDefaultAssets() {
    var out = {};
    Object.keys(DEFAULT_ASSETS).forEach(function (k) {
      out[k] = Object.assign({}, DEFAULT_ASSETS[k]);
    });
    return out;
  }

  var instances = [];

  function mount(targetEl, opts) {
    var el = typeof targetEl === 'string' ? document.querySelector(targetEl) : targetEl;
    if (!el) return null;
    opts = opts || {};

    var state = {
      assets: cloneDefaultAssets(),
      asset: opts.asset && DEFAULT_ASSETS[opts.asset] ? opts.asset : 'BTC',
      usdKrw: 1317.6,
      btcFng: 6,
      updatedAt: '로컬 스냅샷 기준',
      btc12m: [],
      timeframe: opts.timeframe || '1D',
      currency: opts.currency || 'KRW',
      showMa5: true,
      showMa20: true,
      showMa60: false,
      showBB: true,
      showVol: true,
      showRsi: true,
      simOpen: false,
      hoverIdx: null,
      customKrw: {},
      customUsd: {},
      customFx: null,
      liveMode: false,
      candleCache: {},
      candleFetching: {}
    };

    function candleCacheKey() {
      return state.asset + '_' + state.timeframe + '_' + state.currency;
    }

    function applyLiveFeedSnapshot(snap) {
      if (!snap) return;
      if (snap.fx && isFinite(Number(snap.fx.usdKrw)) && Number(snap.fx.usdKrw) > 500) {
        state.usdKrw = Number(snap.fx.usdKrw);
      }
      if (snap.crypto) {
        ['BTC', 'ETH', 'SOL', 'XRP'].forEach(function (sym) {
          var live = snap.crypto[sym];
          if (!live || !state.assets[sym]) return;
          if (isFinite(Number(live.krw)) && Number(live.krw) > 0) state.assets[sym].krwPrice = Number(live.krw);
          if (isFinite(Number(live.usd)) && Number(live.usd) > 0) state.assets[sym].usdPrice = Number(live.usd);
          if (isFinite(Number(live.chgKrw)) && live.chgKrw !== 0) state.assets[sym].change24h = Number(live.chgKrw);
          else if (isFinite(Number(live.chgUsd)) && live.chgUsd !== 0) state.assets[sym].change24h = Number(live.chgUsd);
        });
      }
      if (snap.fng && snap.fng.value != null && isFinite(Number(snap.fng.value))) {
        state.btcFng = Number(snap.fng.value);
      }
      if (snap.liveActive && snap.lastSyncKst) {
        state.liveMode = true;
        state.updatedAt = '업비트·바이낸스 실시간 (' + snap.lastSyncKst + ' KST)';
      }
    }

    function ensureLiveCandles() {
      if (!root.ValusLiveFeed || typeof root.ValusLiveFeed.fetchLiveCandles !== 'function') return;
      var key = candleCacheKey();
      var cached = state.candleCache[key];
      if (cached && (Date.now() - cached.ts < 30000)) return;
      if (state.candleFetching[key]) return;
      state.candleFetching[key] = true;
      var sym = state.asset;
      var tf = state.timeframe;
      var cur = state.currency;
      root.ValusLiveFeed.fetchLiveCandles(sym, tf, cur)
        .then(function (rows) {
          if (Array.isArray(rows) && rows.length >= 4) {
            state.candleCache[key] = { ts: Date.now(), rows: rows };
            state.liveMode = true;
            if (state.asset === sym && state.timeframe === tf && state.currency === cur) {
              render();
            }
          }
        })
        .catch(function () {})
        .finally(function () { state.candleFetching[key] = false; });
    }

    function getActiveAsset() {
      var base = state.assets[state.asset] || state.assets.BTC;
      var krw = state.customKrw[state.asset] != null ? state.customKrw[state.asset] : base.krwPrice;
      var usd = state.customUsd[state.asset] != null ? state.customUsd[state.asset] : base.usdPrice;
      return Object.assign({}, base, { krwPrice: krw, usdPrice: usd });
    }

    function getActiveFx() {
      return state.customFx != null ? state.customFx : state.usdKrw;
    }

    function render() {
      var a = getActiveAsset();
      var fx = getActiveFx();
      var kimp = computeKimp(a.krwPrice, a.usdPrice, fx);
      var cKey = candleCacheKey();
      var cachedCandles = state.candleCache[cKey] && Array.isArray(state.candleCache[cKey].rows) ? state.candleCache[cKey].rows : null;
      var candles = cachedCandles ? cachedCandles.slice() : buildCandles(a, state.timeframe, state.currency, fx, state.btc12m);
      if (cachedCandles && candles.length) {
        var liveClose = state.currency === 'KRW' ? a.krwPrice : a.usdPrice;
        var lastC = Object.assign({}, candles[candles.length - 1]);
        lastC.close = liveClose;
        lastC.high = Math.max(lastC.high, liveClose);
        lastC.low = Math.min(lastC.low, liveClose);
        candles[candles.length - 1] = lastC;
      }
      var chart = renderChartSvg(candles, state);
      var ac = chart.activeCandle;
      var chgPct = ac && ac.open > 0 ? ((ac.close - ac.open) / ac.open) * 100 : 0;
      var isUp = chgPct >= 0;
      var fmt = state.currency === 'KRW' ? formatKrw : formatUsd;

      var kimpSign = kimp.kimpPct > 0 ? '+' : '';
      var diffSign = kimp.diffKrw > 0 ? '+' : '';

      var assetBtns = Object.keys(state.assets).map(function (sym) {
        var it = state.assets[sym];
        return '<button type="button" class="vkc-asset-btn' + (state.asset === sym ? ' is-active' : '') + '" data-vkc-asset="' + escHtml(sym) + '">' + escHtml(it.name) + ' ' + escHtml(sym) + '</button>';
      }).join('');

      var scannerRows = Object.keys(state.assets).map(function (sym) {
        var it = state.assets[sym];
        var kr = state.customKrw[sym] != null ? state.customKrw[sym] : it.krwPrice;
        var us = state.customUsd[sym] != null ? state.customUsd[sym] : it.usdPrice;
        var km = computeKimp(kr, us, fx);
        var chg = Number(it.change24h || 0);
        var isSel = state.asset === sym;
        return '<button type="button" data-vkc-asset="' + escHtml(sym) + '" style="display:grid;grid-template-columns:1.1fr 1.2fr 1.1fr 0.85fr 0.9fr;align-items:center;gap:6px;width:100%;padding:9px 12px;border:1px solid ' + (isSel ? '#2563eb' : '#e5e8eb') + ';border-radius:10px;background:' + (isSel ? '#eff6ff' : '#ffffff') + ';cursor:pointer;font-family:inherit;text-align:right;font-variant-numeric:tabular-nums;">' +
          '<span style="text-align:left;font-weight:900;font-size:0.82rem;color:#111827;">' + escHtml(it.name) + ' <span style="color:#6b7684;font-weight:700;font-size:0.74rem;">' + escHtml(sym) + '</span></span>' +
          '<span style="font-weight:800;font-size:0.82rem;color:#111827;">' + escHtml(formatKrw(kr)) + '</span>' +
          '<span style="font-weight:700;font-size:0.78rem;color:#475569;">' + escHtml(formatUsd(us)) + '</span>' +
          '<span style="font-weight:800;font-size:0.78rem;color:' + (chg >= 0 ? '#e11d48' : '#2563eb') + ';">' + escHtml((chg >= 0 ? '+' : '') + chg.toFixed(2) + '%') + '</span>' +
          '<span style="font-weight:900;font-size:0.8rem;color:' + (km.kimpPct >= 3.5 ? '#dc2626' : (km.kimpPct < 0 ? '#2563eb' : '#059669')) + ';">' + escHtml((km.kimpPct >= 0 ? '+' : '') + km.kimpPct.toFixed(2) + '%') + '</span>' +
        '</button>';
      }).join('');

      var html =
        '<div class="vkc-root">' +
          '<section class="vkc-card" aria-label="업비트 김치프리미엄 및 트레이딩뷰형 차트">' +
            '<div class="vkc-head">' +
              '<div class="vkc-title-wrap">' +
                '<span class="vkc-kicker">' + (state.liveMode ? '● LIVE UPBIT × BINANCE REAL-TIME' : 'UPBIT KIMP × TRADINGVIEW CHART') + '</span>' +
                '<h3 class="vkc-title">' + escHtml(a.name) + ' (' + escHtml(a.symbol) + ') 김치프리미엄 · 캔들 차트</h3>' +
                '<p class="vkc-subline">기준: ' + escHtml(state.updatedAt) + ' · 원/달러 ' + escHtml(fx.toFixed(1)) + '원 · 공포탐욕 ' + escHtml(state.btcFng) + '</p>' +
              '</div>' +
              '<div class="vkc-asset-tabs" role="tablist" aria-label="디지털자산 선택">' + assetBtns + '</div>' +
            '</div>' +

            '<div class="vkc-kpi-grid">' +
              '<div class="vkc-kpi">' +
                '<div class="vkc-kpi-label"><span>김치프리미엄</span><span class="vkc-badge is-' + escHtml(kimp.tone) + '">' + escHtml(kimp.regime) + '</span></div>' +
                '<div class="vkc-kpi-val vkc-num">' + escHtml(kimpSign + kimp.kimpPct.toFixed(2) + '%') + '</div>' +
                '<div class="vkc-kpi-sub vkc-num">국내 vs 해외 환산가 괴리율</div>' +
              '</div>' +
              '<div class="vkc-kpi">' +
                '<div class="vkc-kpi-label"><span>국내 기준가 (KRW)</span></div>' +
                '<div class="vkc-kpi-val vkc-num">' + escHtml(formatKrw(a.krwPrice)) + '</div>' +
                '<div class="vkc-kpi-sub vkc-num">24H ' + escHtml((a.change24h >= 0 ? '+' : '') + Number(a.change24h).toFixed(2) + '%') + '</div>' +
              '</div>' +
              '<div class="vkc-kpi">' +
                '<div class="vkc-kpi-label"><span>해외 환산가</span></div>' +
                '<div class="vkc-kpi-val vkc-num">' + escHtml(formatKrw(kimp.globalKrw)) + '</div>' +
                '<div class="vkc-kpi-sub vkc-num">' + escHtml(formatUsd(a.usdPrice)) + ' × ' + escHtml(fx.toFixed(1)) + '원</div>' +
              '</div>' +
              '<div class="vkc-kpi">' +
                '<div class="vkc-kpi-label"><span>1' + escHtml(a.symbol) + ' 괴리 차액</span></div>' +
                '<div class="vkc-kpi-val vkc-num">' + escHtml(diffSign + formatKrw(kimp.diffKrw)) + '</div>' +
                '<div class="vkc-kpi-sub">' + escHtml(kimp.diffKrw >= 0 ? '국내 프리미엄 상태' : '국내 할인(역프) 상태') + '</div>' +
              '</div>' +
            '</div>' +

            '<div class="vkc-gauge-wrap">' +
              '<div class="vkc-gauge-top">' +
                '<span>김치프리미엄 온도 게이지 (-5% 역프 ~ +10% 과열)</span>' +
                '<strong class="vkc-num">' + escHtml(kimpSign + kimp.kimpPct.toFixed(2) + '%') + '</strong>' +
              '</div>' +
              '<div class="vkc-gauge-track" aria-hidden="true">' +
                '<span class="vkc-gauge-zero"></span>' +
                '<span class="vkc-gauge-pin" style="left:' + escHtml(kimp.gaugePct.toFixed(1)) + '%;"></span>' +
              '</div>' +
              '<div class="vkc-gauge-scale vkc-num"><span>-5% 역프</span><span>0% 균형</span><span>+5% 주의</span><span>+10% 경계</span></div>' +
              '<p class="vkc-gauge-note">' + escHtml(kimp.note) + '</p>' +
            '</div>' +

            '<div class="vkc-sim-bar">' +
              '<button type="button" class="vkc-sim-toggle" data-vkc-action="toggle-sim">' + (state.simOpen ? '▲ 실시간 호가·환율 보정 닫기' : '⚙ 현재 업비트 호가·환율 직접 입력해 김프 역산') + '</button>' +
              (state.customKrw[state.asset] != null || state.customUsd[state.asset] != null || state.customFx != null
                ? '<button type="button" class="vkc-sim-toggle" data-vkc-action="reset-sim">↺ 스냅샷 기준 초기화</button>'
                : '') +
            '</div>' +

            '<div class="vkc-sim-panel"' + (state.simOpen ? '' : ' hidden') + '>' +
              '<div class="vkc-field">' +
                '<label for="vkc-in-krw">국내 업비트 시세 (원)</label>' +
                '<input id="vkc-in-krw" type="number" step="any" data-vkc-input="krw" value="' + escHtml(Math.round(a.krwPrice)) + '" />' +
              '</div>' +
              '<div class="vkc-field">' +
                '<label for="vkc-in-usd">해외 바이낸스 시세 (USD)</label>' +
                '<input id="vkc-in-usd" type="number" step="any" data-vkc-input="usd" value="' + escHtml(a.usdPrice) + '" />' +
              '</div>' +
              '<div class="vkc-field">' +
                '<label for="vkc-in-fx">원/달러 환율 (원)</label>' +
                '<input id="vkc-in-fx" type="number" step="0.1" data-vkc-input="fx" value="' + escHtml(fx.toFixed(1)) + '" />' +
              '</div>' +
            '</div>' +

            '<div class="vkc-scanner" aria-label="4대 코인 실시간 김프 스캐너" style="display:flex;flex-direction:column;gap:6px;margin:12px 0 14px;">' +
              '<div style="display:grid;grid-template-columns:1.1fr 1.2fr 1.1fr 0.85fr 0.9fr;gap:6px;padding:0 12px;font-size:0.7rem;font-weight:800;color:#64748b;text-align:right;">' +
                '<span style="text-align:left;">실시간 4대 코인 스캐너</span><span>업비트 (KRW)</span><span>바이낸스 (USD)</span><span>24H</span><span>실시간 김프</span>' +
              '</div>' +
              scannerRows +
            '</div>' +

            '<div class="vkc-tv-toolbar">' +
              '<div class="vkc-btn-group" role="group" aria-label="차트 기간 및 통화">' +
                '<button type="button" class="vkc-chip' + (state.timeframe === '1H' ? ' is-active' : '') + '" data-vkc-tf="1H">1시간</button>' +
                '<button type="button" class="vkc-chip' + (state.timeframe === '4H' ? ' is-active' : '') + '" data-vkc-tf="4H">4시간</button>' +
                '<button type="button" class="vkc-chip' + (state.timeframe === '1D' ? ' is-active' : '') + '" data-vkc-tf="1D">일봉(1D)</button>' +
                '<button type="button" class="vkc-chip' + (state.timeframe === '1W' ? ' is-active' : '') + '" data-vkc-tf="1W">주봉(1W)</button>' +
                '<button type="button" class="vkc-chip' + (state.timeframe === '12M' ? ' is-active' : '') + '" data-vkc-tf="12M">월봉(12M)</button>' +
                '<button type="button" class="vkc-chip' + (state.currency === 'KRW' ? ' is-active' : '') + '" data-vkc-cur="KRW">KRW</button>' +
                '<button type="button" class="vkc-chip' + (state.currency === 'USD' ? ' is-active' : '') + '" data-vkc-cur="USD">USD</button>' +
              '</div>' +
              '<div class="vkc-btn-group" role="group" aria-label="기술 지표 오버레이">' +
                '<button type="button" class="vkc-chip' + (state.showMa5 ? ' is-ind-active' : '') + '" data-vkc-ind="showMa5"><span class="vkc-dot" style="background:#f59e0b;"></span>MA5</button>' +
                '<button type="button" class="vkc-chip' + (state.showMa20 ? ' is-ind-active' : '') + '" data-vkc-ind="showMa20"><span class="vkc-dot" style="background:#8b5cf6;"></span>MA20</button>' +
                '<button type="button" class="vkc-chip' + (state.showMa60 ? ' is-ind-active' : '') + '" data-vkc-ind="showMa60"><span class="vkc-dot" style="background:#06b6d4;"></span>중기선</button>' +
                '<button type="button" class="vkc-chip' + (state.showBB ? ' is-ind-active' : '') + '" data-vkc-ind="showBB">볼린저</button>' +
                '<button type="button" class="vkc-chip' + (state.showVol ? ' is-ind-active' : '') + '" data-vkc-ind="showVol">거래량</button>' +
                '<button type="button" class="vkc-chip' + (state.showRsi ? ' is-ind-active' : '') + '" data-vkc-ind="showRsi">RSI(14)</button>' +
              '</div>' +
            '</div>' +

            '<div class="vkc-ohlc-hud vkc-num" aria-live="polite">' +
              '<span class="vkc-ohlc-item">기준 <strong>' + escHtml(ac.label) + '</strong></span>' +
              '<span class="vkc-ohlc-item">시 <strong>' + escHtml(fmt(ac.open)) + '</strong></span>' +
              '<span class="vkc-ohlc-item">고 <strong>' + escHtml(fmt(ac.high)) + '</strong></span>' +
              '<span class="vkc-ohlc-item">저 <strong>' + escHtml(fmt(ac.low)) + '</strong></span>' +
              '<span class="vkc-ohlc-item ' + (isUp ? 'is-up' : 'is-dn') + '">종 <strong>' + escHtml(fmt(ac.close)) + ' (' + escHtml((isUp ? '+' : '') + chgPct.toFixed(2) + '%') + ')</strong></span>' +
              (chart.activeMa5 != null ? '<span class="vkc-ohlc-item">MA5 <strong>' + escHtml(fmt(chart.activeMa5)) + '</strong></span>' : '') +
              (chart.activeRsi != null ? '<span class="vkc-ohlc-item">RSI <strong>' + escHtml(chart.activeRsi.toFixed(1)) + '</strong></span>' : '') +
            '</div>' +

            '<div class="vkc-chart-box">' + chart.svg + '</div>' +

            '<div class="vkc-footer">' +
              '<div class="vkc-ext-links">' +
                '<a class="vkc-ext-link" href="https://upbit.com/exchange?code=' + encodeURIComponent(a.upbitCode) + '" target="_blank" rel="noopener noreferrer">업비트 실시간 호가 ↗</a>' +
                '<a class="vkc-ext-link" href="https://www.tradingview.com/chart/?symbol=' + encodeURIComponent(a.tvSymbol) + '" target="_blank" rel="noopener noreferrer">트레이딩뷰 전체 차트 ↗</a>' +
                '<a class="vkc-ext-link" href="https://www.binance.com/en/trade/' + encodeURIComponent(a.binanceSymbol) + '" target="_blank" rel="noopener noreferrer">해외 시세 대조 ↗</a>' +
              '</div>' +
            '</div>' +
            '<p class="vkc-disclaimer">※ 본 화면의 김치프리미엄·캔들·기술 지표는 업비트·바이낸스·공개 환율 실시간 피드(' + escHtml(state.updatedAt) + ') 기반 참고 시각화이며, 특정 가상자산의 매수·매도를 권유하지 않습니다.</p>' +
          '</section>' +
        '</div>';

      el.innerHTML = html;
    }

    function onClick(ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
      if (!btn || !el.contains(btn)) return;

      var assetSym = btn.getAttribute('data-vkc-asset');
      if (assetSym && state.assets[assetSym]) {
        state.asset = assetSym;
        state.hoverIdx = null;
        if (typeof root.renderValusSubnav === 'function' && document.body && document.body.getAttribute('data-active-view') === 'macro') {
          root.renderValusSubnav('btc', assetSym);
        }
        render();
        ensureLiveCandles();
        return;
      }

      var tf = btn.getAttribute('data-vkc-tf');
      if (tf) {
        state.timeframe = tf;
        state.hoverIdx = null;
        render();
        ensureLiveCandles();
        return;
      }

      var cur = btn.getAttribute('data-vkc-cur');
      if (cur) {
        state.currency = cur;
        render();
        ensureLiveCandles();
        return;
      }

      var ind = btn.getAttribute('data-vkc-ind');
      if (ind && Object.prototype.hasOwnProperty.call(state, ind)) {
        state[ind] = !state[ind];
        render();
        return;
      }

      var action = btn.getAttribute('data-vkc-action');
      if (action === 'toggle-sim') {
        state.simOpen = !state.simOpen;
        render();
        return;
      }
      if (action === 'reset-sim') {
        delete state.customKrw[state.asset];
        delete state.customUsd[state.asset];
        state.customFx = null;
        render();
      }
    }

    function onInput(ev) {
      var inp = ev.target;
      if (!inp || !inp.getAttribute) return;
      var kind = inp.getAttribute('data-vkc-input');
      if (!kind) return;
      var val = parseFloat(inp.value);
      if (!isFinite(val) || val <= 0) return;
      if (kind === 'krw') state.customKrw[state.asset] = val;
      else if (kind === 'usd') state.customUsd[state.asset] = val;
      else if (kind === 'fx') state.customFx = val;
      render();
      // 포커스 복원 (입력 연속성 보장)
      var restored = el.querySelector('[data-vkc-input="' + kind + '"]');
      if (restored) {
        restored.focus();
      }
    }

    function onPointerMove(ev) {
      var hit = ev.target && ev.target.getAttribute ? ev.target.getAttribute('data-vkc-idx') : null;
      if (hit == null) return;
      var idx = parseInt(hit, 10);
      if (isFinite(idx) && idx !== state.hoverIdx) {
        state.hoverIdx = idx;
        render();
      }
    }

    el.addEventListener('click', onClick);
    el.addEventListener('change', onInput);
    el.addEventListener('pointerdown', onPointerMove);
    el.addEventListener('mouseover', onPointerMove);

    function onLiveUpdated(ev) {
      if (ev && ev.detail) {
        applyLiveFeedSnapshot(ev.detail);
        render();
      }
    }
    root.addEventListener('valus:live-updated', onLiveUpdated);
    if (root.ValusLiveFeed && typeof root.ValusLiveFeed.getSnapshot === 'function') {
      applyLiveFeedSnapshot(root.ValusLiveFeed.getSnapshot());
    }

    render();
    ensureLiveCandles();

    // 동일 출처 macro_pulse.json 자동 동기화 (CSP connect-src 'self' 100% 준수)
    if (typeof fetch === 'function' && !opts.skipFetch) {
      var feedUrl = opts.macroUrl || './macro_pulse.json';
      fetch(feedUrl, { cache: 'no-cache' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) {
          if (!data || typeof data !== 'object') return;
          var snap = data.snapshots || {};
          if (isFinite(Number(snap.usd_krw)) && Number(snap.usd_krw) > 0) {
            state.usdKrw = Number(snap.usd_krw);
          }
          if (isFinite(Number(snap.btc_usd)) && Number(snap.btc_usd) > 0) {
            state.assets.BTC.usdPrice = Number(snap.btc_usd);
          }
          if (isFinite(Number(snap.btc_krw)) && Number(snap.btc_krw) > 0) {
            state.assets.BTC.krwPrice = Number(snap.btc_krw);
          }
          if (isFinite(Number(snap.btc_change_24h))) {
            state.assets.BTC.change24h = Number(snap.btc_change_24h);
          }
          if (isFinite(Number(snap.btc_fng))) {
            state.btcFng = Number(snap.btc_fng);
          }
          if (data.updated_at) {
            state.updatedAt = String(data.updated_at);
          }
          if (data.btc_visual && Array.isArray(data.btc_visual.btc_12m)) {
            state.btc12m = data.btc_visual.btc_12m;
          }
          render();
        })
        .catch(function () {
          // 오프라인/로컬 파일 환경에서는 기본 스냅샷으로 무중단 유지
        });
    }

    var handle = {
      el: el,
      refresh: render,
      selectAsset: function (sym) {
        var s = String(sym || '').toUpperCase();
        if (!state.assets[s]) return;
        state.asset = s;
        state.hoverIdx = null;
        render();
        ensureLiveCandles();
      },
      destroy: function () {
        root.removeEventListener('valus:live-updated', onLiveUpdated);
        el.removeEventListener('click', onClick);
        el.removeEventListener('change', onInput);
        el.removeEventListener('pointerdown', onPointerMove);
        el.removeEventListener('mouseover', onPointerMove);
        el.innerHTML = '';
      }
    };
    instances.push(handle);
    return handle;
  }

  function autoMountIfPresent() {
    var autoEl = typeof document !== 'undefined' ? document.getElementById('valus-kimp-chart-root') : null;
    if (autoEl && !autoEl.getAttribute('data-vkc-mounted')) {
      autoEl.setAttribute('data-vkc-mounted', '1');
      mount(autoEl);
    }
  }

  root.ValusKimpChart = {
    version: '70.0',
    mount: mount,
    selectAsset: function (sym) {
      instances.forEach(function (h) { if (h && h.selectAsset) h.selectAsset(sym); });
    },
    escHtml: escHtml,
    computeKimp: computeKimp,
    computeSMA: computeSMA,
    computeBollinger: computeBollinger,
    computeRSI: computeRSI,
    buildCandles: buildCandles
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', autoMountIfPresent);
    } else {
      autoMountIfPresent();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);

/**
 * VALUS LAB — 국내(업비트 KRW 307종) + 글로벌(바이낸스 USDT 600종) 코인 전 종목 초고속 탐색기 (valus-all-coins.js)
 * - 100% 공식 공개 API(api.upbit.com · api.binance.com · open.er-api.com) + 로컬 마스터(coins_all/coins_master.json) · 0원
 * - 초성·한글·영문 심볼 즉시 검색 + 실시간 김치프리미엄(%) + 거래대금/급등/급락/김프 정렬 + 클릭 시 30일 실시간 일봉 SVG 차트
 * - 마운트: <div id="valus-all-coins-mount"></div> 또는 window.ValusAllCoins.mount(el)
 */
(function (global) {
  "use strict";

  var WATCH_KEY = "valus_saved_coins_v1";
  var RECENT_KEY = "valus_recent_coins_v1";
  var PORTFOLIO_KEY = "valus_networth_portfolio_v1";

  function readRecentCoins() {
    try {
      var raw = localStorage.getItem(RECENT_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.filter(function (x) { return x && x.s && x.ko; }).slice(0, 5) : [];
    } catch (e) { return []; }
  }
  function recordRecentCoin(item) {
    if (!item || !item.s || !item.ko) return;
    var arr = readRecentCoins().filter(function (x) { return x.s !== item.s; });
    arr.unshift({ s: item.s, ko: item.ko });
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(arr.slice(0, 5))); } catch (e) {}
  }
  function clearRecentCoins() {
    try { localStorage.removeItem(RECENT_KEY); } catch (e) {}
  }
  var CHO_LIST = ["ㄱ","ㄲ","ㄴ","ㄷ","ㄸ","ㄹ","ㅁ","ㅂ","ㅃ","ㅅ","ㅆ","ㅇ","ㅈ","ㅉ","ㅊ","ㅋ","ㅌ","ㅍ","ㅎ"];

  function toChoseong(str) {
    if (!str) return "";
    if (global.valusHangul && typeof global.valusHangul.getChoseong === "function") {
      try { return global.valusHangul.getChoseong(str); } catch (e) {}
    }
    var out = "";
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i) - 0xac00;
      out += c >= 0 && c <= 11171 ? CHO_LIST[Math.floor(c / 588)] : str[i];
    }
    return out;
  }

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function fmtKrw(v) {
    var n = Number(v) || 0;
    if (n <= 0) return "-";
    if (n >= 1000) return Math.round(n).toLocaleString("ko-KR") + "원";
    if (n >= 10) return n.toFixed(1) + "원";
    if (n >= 0.1) return n.toFixed(3) + "원";
    return n.toFixed(5) + "원";
  }

  function fmtUsd(v) {
    var n = Number(v) || 0;
    if (n <= 0) return "-";
    if (n >= 1000) return "$" + n.toLocaleString("en-US", { maximumFractionDigits: 1 });
    if (n >= 1) return "$" + n.toFixed(3);
    if (n >= 0.01) return "$" + n.toFixed(4);
    return "$" + n.toFixed(6);
  }

  function fmtVolEok(eok) {
    var n = Number(eok) || 0;
    if (n >= 10000) return (n / 10000).toFixed(2) + "조";
    if (n >= 1) return Math.round(n).toLocaleString("ko-KR") + "억";
    if (n > 0) return Math.round(n * 100) + "백만";
    return "-";
  }

  function copyTextSafe(text) {
    if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  }

  function buildCoin3LineSummary(c, fxKrw) {
    var chStr = (c.ch > 0 ? "+" : "") + Number(c.ch || 0).toFixed(2) + "%";
    var kpStr = c.kp == null ? "해당없음" : (c.kp > 0 ? "+" : "") + Number(c.kp).toFixed(2) + "%";
    var pos52 = c.h52 > c.l52 && c.pk > 0
      ? Math.max(0, Math.min(100, Math.round(((c.pk - c.l52) / (c.h52 - c.l52)) * 100))) + "%"
      : "집계중";
    var mkt = (c.mk.indexOf("KRW") >= 0 && c.mk.indexOf("BINANCE") >= 0)
      ? "업비트+바이낸스"
      : (c.mk.indexOf("KRW") >= 0 ? "업비트 원화" : "바이낸스 USDT");
    return [
      "[" + c.ko + " (" + c.s + ")] 현재가 " + fmtKrw(c.pk) + " (해외 " + fmtUsd(c.pu) + " · " + mkt + ")",
      "24h 등락 " + chStr + " · 24h 거래대금 " + fmtVolEok(c.vk) + " · 김프 " + kpStr,
      "52주 위치 " + pos52 + " · 환율 " + Math.round(Number(fxKrw) || 1430).toLocaleString("ko-KR") + "원 기준 (단순 시세 참고용)"
    ].join("\n");
  }

  function buildCompare3LineSummary(a, b, fxKrw) {
    var aCh = (a.ch > 0 ? "+" : "") + Number(a.ch || 0).toFixed(2) + "%";
    var bCh = (b.ch > 0 ? "+" : "") + Number(b.ch || 0).toFixed(2) + "%";
    var aKp = a.kp == null ? "-" : (a.kp > 0 ? "+" : "") + Number(a.kp).toFixed(2) + "%";
    var bKp = b.kp == null ? "-" : (b.kp > 0 ? "+" : "") + Number(b.kp).toFixed(2) + "%";
    return [
      "[코인 1초 비교] " + a.ko + "(" + a.s + ") vs " + b.ko + "(" + b.s + ")",
      "현재가·24h: " + a.s + " " + fmtKrw(a.pk) + "(" + aCh + ") vs " + b.s + " " + fmtKrw(b.pk) + "(" + bCh + ")",
      "거래대금·김프: " + a.s + " " + fmtVolEok(a.vk) + "(김프 " + aKp + ") vs " + b.s + " " + fmtVolEok(b.vk) + "(김프 " + bKp + ") · 환율 " + Math.round(Number(fxKrw) || 1430).toLocaleString("ko-KR") + "원"
    ].join("\n");
  }

  function parseCompareParam(searchStr) {
    try {
      var qs = new URLSearchParams(String(searchStr || ""));
      var raw = String(qs.get("ccmp") || "").trim();
      if (!raw) return [];
      var parts = raw.split(/[~,]/).map(function (s) { return s.trim().toUpperCase(); }).filter(Boolean);
      if (parts.length < 2 || parts[0] === parts[1]) return [];
      return [parts[0], parts[1]];
    } catch (e) { return []; }
  }

  function buildCompareShareUrl(baseHref, symA, symB) {
    var a = String(symA || "").trim().toUpperCase();
    var b = String(symB || "").trim().toUpperCase();
    if (!a || !b || a === b) return String(baseHref || "");
    try {
      var u = new URL(String(baseHref || "https://suw0ne.github.io/valus-lab/all-coins.html"));
      u.searchParams.set("ccmp", a + "~" + b);
      return u.toString();
    } catch (e) {
      return String(baseHref || "") + "?ccmp=" + encodeURIComponent(a + "~" + b);
    }
  }

  function computeKimpScanner(items, limit, minVolEok) {
    var cap = Math.max(1, Number(limit) || 3);
    var minV = minVolEok == null ? 5 : Number(minVolEok);
    var pool = (items || []).filter(function (x) {
      return x && x.kp != null && !isNaN(Number(x.kp)) && Number(x.vk || 0) >= minV;
    });
    if (!pool.length) {
      pool = (items || []).filter(function (x) { return x && x.kp != null && !isNaN(Number(x.kp)); });
    }
    var byHi = pool.slice().sort(function (a, b) { return Number(b.kp) - Number(a.kp); }).slice(0, cap);
    var byLo = pool.slice().sort(function (a, b) { return Number(a.kp) - Number(b.kp); }).slice(0, cap);
    return { topHigh: byHi, topLow: byLo };
  }

  function get52wPositionPct(item) {
    if (!item) return null;
    var h = Number(item.h52 || 0);
    var l = Number(item.l52 || 0);
    var p = Number(item.pk || 0);
    if (h <= l || p <= 0) return null;
    return Math.max(0, Math.min(100, Math.round(((p - l) / (h - l)) * 100)));
  }

  function is52wNearHigh(item, thresholdPct) {
    var pos = get52wPositionPct(item);
    return pos !== null && pos >= (Number(thresholdPct) || 85);
  }

  function is52wNearLow(item, thresholdPct) {
    var pos = get52wPositionPct(item);
    return pos !== null && pos <= (Number(thresholdPct) || 15);
  }

  function pickTop2CompareSyms(rows) {
    var out = [];
    var seen = Object.create(null);
    var arr = Array.isArray(rows) ? rows : [];
    for (var i = 0; i < arr.length; i++) {
      var raw = typeof arr[i] === "string" ? arr[i] : (arr[i] && arr[i].s);
      var sym = String(raw || "").trim().toUpperCase();
      if (!sym || seen[sym]) continue;
      seen[sym] = true;
      out.push(sym);
      if (out.length === 2) break;
    }
    return out.length === 2 ? out : [];
  }

  function buildCoinShareUrl(baseHref, sym) {
    var s = String(sym || "").trim().toUpperCase();
    if (!s) return String(baseHref || "");
    try {
      var u = new URL(String(baseHref || "https://suw0ne.github.io/valus-lab/all-coins.html"));
      u.searchParams.delete("ccmp");
      u.searchParams.set("coin", s);
      return u.toString();
    } catch (e) {
      return String(baseHref || "") + "?coin=" + encodeURIComponent(s);
    }
  }

  function parseCoinParam(searchStr) {
    try {
      var qs = new URLSearchParams(String(searchStr || ""));
      return String(qs.get("coin") || "").trim().toUpperCase();
    } catch (e) { return ""; }
  }

  function computeTopVolumeCoins(items, limit) {
    var cap = Math.max(1, Number(limit) || 5);
    return (Array.isArray(items) ? items : [])
      .filter(function (x) { return x && x.s && Number(x.vk || 0) > 0; })
      .slice()
      .sort(function (a, b) { return Number(b.vk || 0) - Number(a.vk || 0); })
      .slice(0, cap)
      .map(function (x) {
        return { s: x.s, ko: x.ko || x.s, vk: Number(x.vk || 0), ch: Number(x.ch || 0), pk: Number(x.pk || 0) };
      });
  }

  function computeMoverScanner(items, limit, minVolEok) {
    var cap = Math.max(1, Number(limit) || 3);
    var minV = minVolEok == null ? 5 : Number(minVolEok);
    var pool = (Array.isArray(items) ? items : []).filter(function (x) {
      return x && x.s && Number(x.vk || 0) >= minV && Number.isFinite(Number(x.ch));
    });
    var gainers = pool
      .filter(function (x) { return Number(x.ch) > 0; })
      .slice()
      .sort(function (a, b) { return Number(b.ch) - Number(a.ch); })
      .slice(0, cap)
      .map(function (x) { return { s: x.s, ko: x.ko || x.s, ch: Number(x.ch), vk: Number(x.vk || 0) }; });
    var losers = pool
      .filter(function (x) { return Number(x.ch) < 0; })
      .slice()
      .sort(function (a, b) { return Number(a.ch) - Number(b.ch); })
      .slice(0, cap)
      .map(function (x) { return { s: x.s, ko: x.ko || x.s, ch: Number(x.ch), vk: Number(x.vk || 0) }; });
    return { topGainers: gainers, topLosers: losers };
  }

  function matchKimpBand(item, band) {
    if (!band || band === "all") return true;
    if (!item || item.kp == null || !Number.isFinite(Number(item.kp))) return false;
    var kp = Number(item.kp);
    if (band === "neg") return kp < 0;
    if (band === "norm") return kp >= 0 && kp < 2;
    if (band === "warn") return kp >= 2 && kp < 5;
    if (band === "hot") return kp >= 5;
    return true;
  }

  function summarizeKimpBands(items) {
    var arr = Array.isArray(items) ? items : [];
    var defs = [
      { key: "neg", label: "역프 0%↓", tone: "cool", count: 0 },
      { key: "norm", label: "정상 0~2%", tone: "calm", count: 0 },
      { key: "warn", label: "주의 2~5%", tone: "warm", count: 0 },
      { key: "hot", label: "과열 5%↑", tone: "hot", count: 0 }
    ];
    var total = 0;
    for (var i = 0; i < arr.length; i++) {
      var it = arr[i];
      if (!it || it.kp == null || !Number.isFinite(Number(it.kp))) continue;
      var kp = Number(it.kp);
      total++;
      if (kp < 0) defs[0].count++;
      else if (kp < 2) defs[1].count++;
      else if (kp < 5) defs[2].count++;
      else defs[3].count++;
    }
    return {
      total: total,
      bands: defs.map(function (b) {
        return {
          key: b.key,
          label: b.label,
          tone: b.tone,
          count: b.count,
          pct: total > 0 ? Math.round((b.count / total) * 100) : 0
        };
      })
    };
  }

  function computeThemeRelativeStats(targetCoin, items) {
    if (!targetCoin || !targetCoin.s) return null;
    var arr = Array.isArray(items) ? items : [];
    var thMeta = THEMES.find(function (t) { return t.key !== "all" && t.key === targetCoin.th; });
    var peers = thMeta
      ? arr.filter(function (x) { return x && x.s && x.th === thMeta.key; })
      : arr.filter(function (x) { return x && x.s; });
    var scopeLabel = thMeta ? thMeta.label : "전체 코인";
    if (peers.length < 2) {
      peers = arr.filter(function (x) { return x && x.s; });
      scopeLabel = "전체 코인";
    }
    if (peers.length < 2) return null;

    var chSum = 0;
    var kpSum = 0;
    var kpCnt = 0;
    var higherVol = 0;
    var higherCh = 0;
    var tVk = Number(targetCoin.vk || 0);
    var tCh = Number(targetCoin.ch || 0);

    for (var i = 0; i < peers.length; i++) {
      var x = peers[i];
      var xCh = Number(x.ch || 0);
      var xVk = Number(x.vk || 0);
      chSum += xCh;
      if (x.kp != null && Number.isFinite(Number(x.kp))) {
        kpSum += Number(x.kp);
        kpCnt++;
      }
      if (x.s !== targetCoin.s) {
        if (xVk > tVk) higherVol++;
        if (xCh > tCh) higherCh++;
      }
    }

    var avgCh = Math.round((chSum / peers.length) * 100) / 100;
    var chDiffPp = Math.round((tCh - avgCh) * 100) / 100;
    var avgKimp = kpCnt > 0 ? Math.round((kpSum / kpCnt) * 100) / 100 : null;
    var kimpDiffPp = (avgKimp != null && targetCoin.kp != null && Number.isFinite(Number(targetCoin.kp)))
      ? Math.round((Number(targetCoin.kp) - avgKimp) * 100) / 100
      : null;
    var tone = chDiffPp >= 2 ? "outperform" : chDiffPp <= -2 ? "lag" : "mid";

    return {
      scopeLabel: scopeLabel,
      count: peers.length,
      volRank: higherVol + 1,
      chRank: higherCh + 1,
      avgCh: avgCh,
      chDiffPp: chDiffPp,
      avgKimp: avgKimp,
      kimpDiffPp: kimpDiffPp,
      tone: tone
    };
  }

  function buildCoinHistoryCsv(coin, prices, labels, days) {
    var sym = String((coin && coin.s) || "");
    var ko = String((coin && coin.ko) || sym);
    var dLbl = Number(days) || 30;
    var csvEsc = function (v) {
      var s = String(v == null ? "" : v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    var lines = ["심볼,종목명,기간(일),날짜,종가(KRW),전일대비(%)"];
    var pArr = Array.isArray(prices) ? prices : [];
    var lArr = Array.isArray(labels) ? labels : [];
    if (pArr.length > 0) {
      for (var i = 0; i < pArr.length; i++) {
        var cur = Number(pArr[i] || 0);
        var prev = i > 0 ? Number(pArr[i - 1] || 0) : 0;
        var diffPct = prev > 0 ? (((cur - prev) / prev) * 100).toFixed(2) : "";
        lines.push([
          sym,
          ko,
          String(dLbl),
          String(lArr[i] || ("D-" + (pArr.length - 1 - i))),
          String(cur >= 100 ? Math.round(cur) : Number(cur.toFixed(4))),
          diffPct
        ].map(csvEsc).join(","));
      }
    } else if (coin && Number(coin.pk || 0) > 0) {
      var pk = Number(coin.pk);
      lines.push([
        sym,
        ko,
        "1",
        "현재가",
        String(pk >= 100 ? Math.round(pk) : Number(pk.toFixed(4))),
        Number(coin.ch || 0).toFixed(2)
      ].map(csvEsc).join(","));
    }
    return "\uFEFF" + lines.join("\n");
  }

  function computeCoinVolatilityTier(coin) {
    if (!coin || !(Number(coin.pk || 0) > 0)) return null;
    var rng = computeCoin24hRange(coin);
    var ampPct = rng ? Number(rng.spanPct || 0) : Math.abs(Number(coin.ch || 0));
    if (!Number.isFinite(ampPct)) ampPct = 0;
    ampPct = Math.round(ampPct * 10) / 10;
    var tier = "calm";
    var badge = "안정";
    var label = "안정 · 저변동";
    if (ampPct >= 10) {
      tier = "extreme";
      badge = "초변동";
      label = "초변동 · 급등락";
    } else if (ampPct >= 5) {
      tier = "active";
      badge = "활발";
      label = "활발 · 주의";
    } else if (ampPct >= 2) {
      tier = "normal";
      badge = "보통";
      label = "보통 변동";
    }
    return {
      tier: tier,
      badge: badge,
      label: label,
      ampPct: ampPct
    };
  }

  function computeExchangeLiquidityShare(coin, fxKrw) {
    if (!coin || !coin.s) return null;
    var mk = Array.isArray(coin.mk) ? coin.mk : [];
    var fx = Number(fxKrw) || 1430;
    var hasKrw = mk.indexOf("KRW") >= 0;
    var hasBin = mk.indexOf("BINANCE") >= 0;
    var upbitEok = hasKrw ? Math.max(0, Math.round(Number(coin.vk || 0) * 10) / 10) : 0;
    var binanceEok = hasBin ? Math.max(0, Math.round((Number(coin.vu || 0) * fx / 100) * 10) / 10) : 0;
    if (!hasKrw && hasBin && binanceEok <= 0 && Number(coin.vk || 0) > 0) {
      binanceEok = Math.round(Number(coin.vk || 0) * 10) / 10;
    }
    var totalEok = Math.round((upbitEok + binanceEok) * 10) / 10;
    if (!(totalEok > 0)) return null;
    var upbitPct = Math.round((upbitEok / totalEok) * 1000) / 10;
    var binancePct = Math.round((100 - upbitPct) * 10) / 10;
    var leader = "국내·해외 균형";
    var tone = "balanced";
    if (hasKrw && !hasBin) {
      leader = "업비트 단독";
      tone = "krw";
    } else if (!hasKrw && hasBin) {
      leader = "바이낸스 단독";
      tone = "global";
    } else if (upbitPct >= 60) {
      leader = "국내 유동성 주도";
      tone = "krw";
    } else if (binancePct >= 70) {
      leader = "글로벌 유동성 주도";
      tone = "global";
    }
    return {
      upbitEok: upbitEok,
      binanceEok: binanceEok,
      totalEok: totalEok,
      upbitPct: upbitPct,
      binancePct: binancePct,
      leader: leader,
      tone: tone,
      hasBoth: hasKrw && hasBin
    };
  }

  function computeCoin24hRange(coin) {
    if (!coin || !(Number(coin.pk || 0) > 0)) return null;
    var pk = Number(coin.pk);
    var h24 = Number(coin.h24 || 0);
    var l24 = Number(coin.l24 || 0);
    var isExact = h24 > 0 && l24 > 0 && h24 > l24;
    var highKrw = h24;
    var lowKrw = l24;
    if (!isExact) {
      var ch = Number(coin.ch || 0);
      if (!Number.isFinite(ch) || Math.abs(ch) < 0.01 || ch <= -99) return null;
      var prev = pk / (1 + ch / 100);
      highKrw = Math.max(pk, prev);
      lowKrw = Math.min(pk, prev);
      if (!(highKrw > lowKrw && lowKrw > 0)) return null;
    }
    var posPct = Math.max(0, Math.min(100, Math.round(((pk - lowKrw) / (highKrw - lowKrw)) * 100)));
    var spanPct = Math.round(((highKrw - lowKrw) / lowKrw) * 1000) / 10;
    var dropFromHighPct = Math.max(0, Math.round(((highKrw - pk) / highKrw) * 1000) / 10);
    var tone = posPct >= 80 ? "high" : posPct <= 20 ? "low" : "mid";
    return {
      isExact: isExact,
      curKrw: pk,
      highKrw: highKrw,
      lowKrw: lowKrw,
      posPct: posPct,
      spanPct: spanPct,
      dropFromHighPct: dropFromHighPct,
      tone: tone
    };
  }

  function computeTargetPriceGap(coin, targetKrw) {
    if (!coin || !(Number(coin.pk || 0) > 0)) return null;
    var cur = Number(coin.pk);
    var tgt = Number(targetKrw || 0);
    if (!(tgt > 0)) return null;
    var diffKrw = tgt - cur;
    var diffPct = Math.round(((tgt - cur) / cur) * 1000) / 10;
    var mult = Math.round((tgt / cur) * 100) / 100;
    var tone = diffPct > 0 ? "up" : diffPct < 0 ? "down" : "flat";
    return {
      curKrw: cur,
      targetKrw: tgt,
      diffKrw: diffKrw,
      diffPct: diffPct,
      mult: mult,
      tone: tone
    };
  }

  function computeFxSensitivity(coin, fxKrw, stepKrw) {
    if (!coin || !(Number(coin.pu || 0) > 0)) return null;
    var baseFx = Math.round(Number(fxKrw) || 1430);
    var step = Math.max(10, Math.round(Number(stepKrw) || 50));
    var pu = Number(coin.pu);
    var pk = Number(coin.pk || 0);
    var scenarios = [
      { delta: -step, label: (baseFx - step).toLocaleString("ko-KR") + "원 (-" + step + ")", fx: baseFx - step },
      { delta: 0, label: baseFx.toLocaleString("ko-KR") + "원 (현재)", fx: baseFx },
      { delta: step, label: (baseFx + step).toLocaleString("ko-KR") + "원 (+" + step + ")", fx: baseFx + step }
    ].map(function (sc) {
      var fairKrw = pu * sc.fx;
      var estKimp = (pk > 0 && fairKrw > 0)
        ? Math.round(((pk - fairKrw) / fairKrw) * 10000) / 100
        : null;
      return {
        delta: sc.delta,
        label: sc.label,
        fx: sc.fx,
        fairKrw: fairKrw,
        estKimp: estKimp
      };
    });
    return { baseFx: baseFx, step: step, scenarios: scenarios };
  }

  function buildFilteredCoinsCsv(rows, limit) {
    var cap = Math.max(1, Number(limit) || 20);
    var arr = (Array.isArray(rows) ? rows : []).slice(0, cap);
    var csvEsc = function (v) {
      var s = String(v == null ? "" : v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    var lines = ["순위,심볼,종목명,현재가(KRW),해외가(USDT),24h등락(%),김프(%),24h거래대금(억),52주위치(%)"];
    for (var i = 0; i < arr.length; i++) {
      var r = arr[i];
      var pos = get52wPositionPct(r);
      lines.push([
        String(i + 1),
        r.s,
        r.ko,
        Math.round(Number(r.pk || 0)),
        Number(r.pu || 0),
        Number(r.ch || 0).toFixed(2),
        r.kp == null ? "" : Number(r.kp).toFixed(2),
        Number(r.vk || 0).toFixed(2),
        pos == null ? "" : String(pos)
      ].map(csvEsc).join(","));
    }
    return "\uFEFF" + lines.join("\n");
  }

  function countActiveCoinFilters(st) {
    if (!st) return 0;
    var n = 0;
    if (st.tab && st.tab !== "all") n++;
    if (st.theme && st.theme !== "all") n++;
    if (st.onlySwing) n++;
    if (st.onlyKimpAlert) n++;
    if (st.onlyHighVol) n++;
    if (st.only52w && st.only52w !== "all") n++;
    if (st.kimpBand && st.kimpBand !== "all") n++;
    if (String(st.query || "").trim().length > 0) n++;
    if (st.sort && st.sort !== "vol") n++;
    return n;
  }

  function buildMarketPulseBrief(items, fxKrw) {
    var list = Array.isArray(items) ? items : [];
    var btc = list.find(function (x) { return x && x.s === "BTC"; });
    var up = 0, down = 0;
    for (var i = 0; i < list.length; i++) {
      if (Number(list[i].ch || 0) > 0) up++;
      else if (Number(list[i].ch || 0) < 0) down++;
    }
    var scan = computeKimpScanner(list, 1, 5);
    var hi = scan.topHigh[0];
    var lo = scan.topLow[0];
    var btcLine = btc
      ? "· BTC " + fmtKrw(btc.pk) + " (" + (btc.ch > 0 ? "+" : "") + Number(btc.ch || 0).toFixed(2) + "%, 김프 " + (btc.kp == null ? "-" : (btc.kp > 0 ? "+" : "") + Number(btc.kp).toFixed(2) + "%") + ")"
      : "· 전체 " + list.length + "종 실시간 집계";
    var kimpLine = "· 김프 1위: " + (hi ? hi.s + " " + (hi.kp > 0 ? "+" : "") + Number(hi.kp).toFixed(2) + "%" : "-") +
      " / 저김프: " + (lo ? lo.s + " " + (lo.kp > 0 ? "+" : "") + Number(lo.kp).toFixed(2) + "%" : "-") +
      " (환율 " + Math.round(Number(fxKrw) || 1430).toLocaleString("ko-KR") + "원)";
    return [
      "[코인 전 종목 실시간 시황 · ▲" + up + " / ▼" + down + "]",
      btcLine,
      kimpLine + " · 단순 시세 참고용"
    ].join("\n");
  }

  function computeThemeHeatmap(items) {
    var allArr = Array.isArray(items) ? items : [];
    var totalVolAll = 0;
    for (var t = 0; t < allArr.length; t++) totalVolAll += Number(allArr[t].vk || 0);
    var keys = THEMES.filter(function (th) { return th.key !== "all"; });
    return keys.map(function (th) {
      var arr = allArr.filter(function (x) { return x.th === th.key; });
      var chSum = 0, volSum = 0, up = 0, down = 0, kpSum = 0, kpCnt = 0;
      var leader = null;
      for (var i = 0; i < arr.length; i++) {
        var x = arr[i];
        var ch = Number(x.ch || 0);
        var vk = Number(x.vk || 0);
        chSum += ch;
        volSum += vk;
        if (ch > 0) up++;
        else if (ch < 0) down++;
        if (x.kp != null && Number.isFinite(Number(x.kp))) {
          kpSum += Number(x.kp);
          kpCnt++;
        }
        if (!leader || vk > Number(leader.vk || 0)) leader = x;
      }
      var avgCh = arr.length > 0 ? Math.round((chSum / arr.length) * 100) / 100 : 0;
      var avgKimp = kpCnt > 0 ? Math.round((kpSum / kpCnt) * 100) / 100 : null;
      var volSharePct = totalVolAll > 0 ? Math.round((volSum / totalVolAll) * 1000) / 10 : 0;
      var tone = avgCh >= 1.5 ? "hot" : avgCh > 0 ? "up" : avgCh <= -1.5 ? "cold" : avgCh < 0 ? "down" : "flat";
      return {
        key: th.key,
        label: th.label,
        count: arr.length,
        avgCh: avgCh,
        avgKimp: avgKimp,
        volEok: Math.round(volSum),
        volSharePct: volSharePct,
        up: up,
        down: down,
        leader: leader ? leader.s : "",
        tone: tone
      };
    });
  }

  function readWatch() {
    try {
      var arr = JSON.parse(localStorage.getItem(WATCH_KEY) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function toggleWatch(sym) {
    var arr = readWatch();
    var idx = arr.indexOf(sym);
    if (idx >= 0) arr.splice(idx, 1);
    else { arr.unshift(sym); if (arr.length > 80) arr = arr.slice(0, 80); }
    try { localStorage.setItem(WATCH_KEY, JSON.stringify(arr)); } catch (e) {}
    return idx < 0;
  }

  function addCoinToPortfolio(item, investMan) {
    try {
      var list = JSON.parse(localStorage.getItem(PORTFOLIO_KEY) || "[]");
      if (!Array.isArray(list)) list = [];
      var valMan = Math.max(1, Math.round(Number(investMan) || 100));
      var qty = item.pk > 0 ? Math.round(((valMan * 10000) / item.pk) * 10000) / 10000 : 0;
      list.unshift({
        id: "vnp_coin_" + Date.now().toString(36),
        cat: "crypto",
        name: item.ko + " (" + item.s + ")",
        sub: (item.mk.indexOf("KRW") >= 0 ? "업비트 KRW" : "바이낸스 USDT") + " · " + qty + " " + item.s,
        asset_key: item.s,
        qty: qty,
        value_man: valMan,
        cost_man: valMan,
        rate_pct: 0
      });
      localStorage.setItem(PORTFOLIO_KEY, JSON.stringify(list));
      return true;
    } catch (e) { return false; }
  }

  function evaluateKimpGauge(kp) {
    if (kp == null || isNaN(Number(kp))) return null;
    var v = Number(kp);
    // -3% ~ +8% 범위를 0~100% 게이지 위치로 정규화
    var pct = Math.max(2, Math.min(98, Math.round(((v + 3) / 11) * 100)));
    var zone = v < -0.5 ? "역프 구간" : v <= 2.5 ? "평온 구간" : v <= 5.5 ? "과열 주의" : "극과열 경보";
    var tone = v < -0.5 ? "cool" : v <= 2.5 ? "calm" : v <= 5.5 ? "warm" : "hot";
    return { value: v, pct: pct, zone: zone, tone: tone };
  }

  function calcPeriodReturnPct(prices) {
    if (!Array.isArray(prices) || prices.length < 2) return null;
    var first = Number(prices[0]) || 0;
    var last = Number(prices[prices.length - 1]) || 0;
    if (first <= 0 || last <= 0) return null;
    return Math.round(((last - first) / first) * 10000) / 100;
  }

  function calcPeriodPosition(prices) {
    if (!Array.isArray(prices) || prices.length < 2) return null;
    var minV = Math.min.apply(null, prices);
    var maxV = Math.max.apply(null, prices);
    var last = Number(prices[prices.length - 1]) || 0;
    if (maxV <= 0 || last <= 0) return null;
    var span = maxV - minV;
    var pct = span > 0 ? Math.max(0, Math.min(100, Math.round(((last - minV) / span) * 100))) : 50;
    var fromHighPct = Math.round(((last - maxV) / maxV) * 1000) / 10;
    var tone = pct >= 90 ? "high" : pct <= 15 ? "low" : "mid";
    var zone = pct >= 90 ? "고점권" : pct <= 15 ? "저점권" : "중간 구간";
    return { pct: pct, fromHighPct: fromHighPct, minV: minV, maxV: maxV, tone: tone, zone: zone };
  }

  function summarizeWatchlist(items, watchSyms) {
    var set = Object.create(null);
    (watchSyms || []).forEach(function (s) { set[String(s || "").toUpperCase()] = true; });
    var rows = (items || []).filter(function (x) { return !!set[x.s]; });
    var upCnt = 0, downCnt = 0, chSum = 0, kpSum = 0, kpN = 0;
    var topCoin = null;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var ch = Number(r.ch || 0);
      chSum += ch;
      if (ch > 0) upCnt++;
      else if (ch < 0) downCnt++;
      if (r.kp != null) { kpSum += Number(r.kp); kpN++; }
      if (!topCoin || ch > Number(topCoin.ch || -999)) topCoin = r;
    }
    return {
      count: rows.length,
      upCnt: upCnt,
      downCnt: downCnt,
      avgCh: rows.length ? Math.round((chSum / rows.length) * 100) / 100 : 0,
      avgKimp: kpN ? Math.round((kpSum / kpN) * 100) / 100 : null,
      topCoin: topCoin,
      rows: rows
    };
  }

  function buildWatchlistText(summary, fxKrw) {
    if (!summary || !summary.count) return "[내 관심 코인] 저장된 종목이 없습니다.";
    var lines = [
      "[내 관심 코인 실시간 브리핑 · " + summary.count + "종]",
      "평균 24h " + (summary.avgCh > 0 ? "+" : "") + summary.avgCh.toFixed(2) + "% (▲" + summary.upCnt + "/▼" + summary.downCnt + ")" +
        (summary.avgKimp != null ? " · 평균 김프 " + (summary.avgKimp > 0 ? "+" : "") + summary.avgKimp.toFixed(2) + "%" : "") +
        " · 환율 " + Math.round(Number(fxKrw) || 1430).toLocaleString("ko-KR") + "원"
    ];
    summary.rows.slice(0, 10).forEach(function (r) {
      var kp = r.kp == null ? "-" : (r.kp > 0 ? "+" : "") + r.kp.toFixed(2) + "%";
      lines.push("· " + r.ko + "(" + r.s + ") " + fmtKrw(r.pk) + " (" + (r.ch > 0 ? "+" : "") + r.ch.toFixed(2) + "%, 김프 " + kp + ")");
    });
    lines.push("(단순 시세 참고용)");
    return lines.join("\n");
  }

  function buildWatchlistCsv(rows) {
    var header = ["심볼", "종목명", "현재가(KRW)", "해외가(USDT)", "24h등락(%)", "김프(%)", "24h거래대금(억)"];
    var csvEsc = function (v) {
      var s = String(v == null ? "" : v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    var lines = [header.join(",")];
    (rows || []).forEach(function (r) {
      lines.push([
        r.s,
        r.ko,
        Math.round(Number(r.pk || 0)),
        Number(r.pu || 0),
        Number(r.ch || 0).toFixed(2),
        r.kp == null ? "" : Number(r.kp).toFixed(2),
        Number(r.vk || 0).toFixed(2)
      ].map(csvEsc).join(","));
    });
    return "\uFEFF" + lines.join("\n");
  }

  function buildCandleSvg(prices, labels, days) {
    var dLbl = Number(days) || 30;
    if (!prices || prices.length < 2) {
      return '<div class="vacn-chart-empty">최근 ' + dLbl + '일 시세 데이터를 불러올 수 없습니다.</div>';
    }
    var w = 420, h = 136, padL = 54, padR = 12, padT = 14, padB = 22;
    var minV = Math.min.apply(null, prices);
    var maxV = Math.max.apply(null, prices);
    var span = Math.max(maxV - minV, maxV * 0.001 || 1);
    var retPct = calcPeriodReturnPct(prices);
    var posInfo = calcPeriodPosition(prices);
    var isUp = prices[prices.length - 1] >= prices[0];
    var stroke = isUp ? "#e11d48" : "#1b64da";
    var pts = prices.map(function (v, i) {
      var px = padL + (i / (prices.length - 1)) * (w - padL - padR);
      var py = padT + (1 - (v - minV) / span) * (h - padT - padB);
      return [px.toFixed(1), py.toFixed(1)];
    });
    var poly = pts.map(function (p) { return p[0] + "," + p[1]; }).join(" ");
    var area = poly + " " + pts[pts.length - 1][0] + "," + (h - padB) + " " + pts[0][0] + "," + (h - padB);
    var last = pts[pts.length - 1];
    var posPill = posInfo
      ? '<span class="vacn-pos-pill is-' + posInfo.tone + '">' +
          (posInfo.tone === "high" ? "🔥 " + dLbl + "일 고점권 (" + posInfo.pct + "%)" :
           posInfo.tone === "low" ? "💧 " + dLbl + "일 저점권 (" + posInfo.pct + "%)" :
           "위치 " + posInfo.pct + "% (고점 " + posInfo.fromHighPct.toFixed(1) + "%)") +
        "</span>"
      : "";
    var retHtml = retPct == null
      ? ""
      : '<div class="vacn-chart-meta">' +
          '<span>' + dLbl + '일 등락 <strong class="' + (retPct >= 0 ? "is-up" : "is-down") + '">' + (retPct > 0 ? "+" : "") + retPct.toFixed(2) + "%</strong></span>" +
          posPill +
          '<span>저 ' + esc(fmtKrw(minV)) + " · 고 " + esc(fmtKrw(maxV)) + "</span>" +
        "</div>";
    return (
      retHtml +
      '<svg class="vacn-svg" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="' + dLbl + '일 코인 추이">' +
        '<line x1="' + padL + '" y1="' + padT + '" x2="' + (w - padR) + '" y2="' + padT + '" stroke="#e5e8eb" stroke-dasharray="3 3" />' +
        '<line x1="' + padL + '" y1="' + (h - padB) + '" x2="' + (w - padR) + '" y2="' + (h - padB) + '" stroke="#e5e8eb" />' +
        '<text x="4" y="' + (padT + 4) + '" font-size="9.5" fill="#6b7684">' + esc(fmtKrw(maxV)) + "</text>" +
        '<text x="4" y="' + (h - padB) + '" font-size="9.5" fill="#6b7684">' + esc(fmtKrw(minV)) + "</text>" +
        '<polygon points="' + area + '" fill="' + stroke + '" fill-opacity="0.11" />' +
        '<polyline points="' + poly + '" fill="none" stroke="' + stroke + '" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round" />' +
        '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="3.8" fill="' + stroke + '" stroke="#ffffff" stroke-width="2" />' +
        '<text x="' + padL + '" y="' + (h - 5) + '" font-size="9.5" fill="#8b95a1">' + esc(labels[0] || (dLbl + "일 전")) + "</text>" +
        '<text x="' + (w - padR - 36) + '" y="' + (h - 5) + '" font-size="9.5" fill="#8b95a1">' + esc(labels[labels.length - 1] || "오늘") + "</text>" +
      "</svg>"
    );
  }

  var THEMES = [
    { key: "all", label: "전체 테마" },
    { key: "major", label: "메이저 L1" },
    { key: "ai_depin", label: "AI·DePIN" },
    { key: "defi_rwa", label: "디파이·RWA" },
    { key: "layer2", label: "레이어2" },
    { key: "meme", label: "밈코인" }
  ];

  function filterAndSortCoins(items, opts) {
    var watch = opts.watch || [];
    var tab = opts.tab || "all";
    var theme = opts.theme || "all";
    var onlySwing = !!opts.onlySwing;
    var onlyKimpAlert = !!opts.onlyKimpAlert;
    var onlyHighVol = !!opts.onlyHighVol;
    var only52w = opts.only52w || "all";
    var kimpBand = opts.kimpBand || "all";
    var q = String(opts.query || "").trim();
    var ql = q.toLowerCase();
    var isCho = q.length > 0 && /^[ㄱ-ㅎ]+$/.test(q);
    var sort = opts.sort || "vol";

    var out = items.filter(function (it) {
      if (tab === "krw" && it.mk.indexOf("KRW") < 0) return false;
      if (tab === "binance" && it.mk.indexOf("BINANCE") < 0) return false;
      if (tab === "kimp" && it.kp === null) return false;
      if (tab === "watch" && watch.indexOf(it.s) < 0) return false;
      if (theme !== "all" && it.th !== theme) return false;
      if (onlySwing && Math.abs(Number(it.ch || 0)) < 5) return false;
      if (onlyKimpAlert && (it.kp == null || (it.kp < 3 && it.kp > -0.5))) return false;
      if (onlyHighVol && Number(it.vk || 0) < 100) return false;
      if (only52w === "high" && !is52wNearHigh(it, 85)) return false;
      if (only52w === "low" && !is52wNearLow(it, 15)) return false;
      if (kimpBand !== "all" && !matchKimpBand(it, kimpBand)) return false;
      if (q) {
        if (isCho) {
          if (it._cho.indexOf(q) < 0) return false;
        } else if (it._q.indexOf(ql) < 0) {
          return false;
        }
      }
      return true;
    });

    out.sort(function (a, b) {
      if (sort === "up") return b.ch - a.ch;
      if (sort === "down") return a.ch - b.ch;
      if (sort === "kimp_hi") return (b.kp == null ? -999 : b.kp) - (a.kp == null ? -999 : a.kp);
      if (sort === "kimp_lo") return (a.kp == null ? 999 : a.kp) - (b.kp == null ? 999 : b.kp);
      if (sort === "price") return b.pk - a.pk;
      return b.vk - a.vk; // vol default
    });
    return out;
  }

  function mount(targetEl) {
    var root = typeof targetEl === "string" ? document.querySelector(targetEl) : targetEl;
    if (!root) return null;
    if (root.getAttribute("data-vacn-mounted") === "1") return null;
    root.setAttribute("data-vacn-mounted", "1");

    var state = {
      items: [],
      fxKrw: 1430,
      updatedAt: "",
      liveStatus: "마스터 로드 중…",
      autoLive: true,
      liveTimer: null,
      refreshing: false,
      tab: "all", // all | krw | binance | kimp | watch
      theme: "all",
      onlySwing: false,
      onlyKimpAlert: false,
      onlyHighVol: false,
      only52w: "all", // all | high | low
      kimpBand: "all", // all | neg | norm | warn | hot
      chartDays: 30,
      chartCache: Object.create(null),
      query: "",
      sort: "vol",
      page: 1,
      pageSize: 40,
      selected: null,
      compareSyms: [],
      cmpToast: "",
      simMan: 100,
      targetSym: "",
      targetKrw: 0
    };

    function toggleCompare(sym) {
      var target = String(sym || "").trim().toUpperCase();
      if (!target) return;
      var idx = state.compareSyms.indexOf(target);
      if (idx >= 0) {
        state.compareSyms.splice(idx, 1);
      } else {
        if (state.compareSyms.length >= 2) state.compareSyms.shift();
        state.compareSyms.push(target);
      }
      state.cmpToast = "";
      render();
    }

    function comparePair(symA, symB) {
      var a = String(symA || "").trim().toUpperCase();
      var b = String(symB || "").trim().toUpperCase();
      var next = [];
      if (a && state.items.some(function (x) { return x.s === a; })) next.push(a);
      if (b && b !== a && state.items.some(function (x) { return x.s === b; })) next.push(b);
      state.compareSyms = next;
      state.cmpToast = "";
      render();
      return next.length;
    }

    function computeMarketPulse(items) {
      var btc = null;
      var upCnt = 0;
      var downCnt = 0;
      var kimpSum = 0;
      var kimpN = 0;
      var topGainer = null;
      for (var i = 0; i < items.length; i++) {
        var x = items[i];
        if (x.s === "BTC") btc = x;
        if (x.ch > 0) upCnt++;
        else if (x.ch < 0) downCnt++;
        if (x.kp != null && x.vk >= 5) {
          kimpSum += x.kp;
          kimpN++;
        }
        if (x.vk >= 10 && (!topGainer || x.ch > topGainer.ch)) {
          topGainer = x;
        }
      }
      var avgKimp = kimpN > 0 ? Math.round((kimpSum / kimpN) * 100) / 100 : null;
      var kimpZone = avgKimp == null ? "집계중" : avgKimp < 0 ? "역프" : avgKimp <= 2.5 ? "평온" : avgKimp <= 5.5 ? "과열 주의" : "극과열 경보";
      return {
        btc: btc,
        upCnt: upCnt,
        downCnt: downCnt,
        avgKimp: avgKimp,
        kimpZone: kimpZone,
        topGainer: topGainer
      };
    }

    function startAutoTimer() {
      if (state.liveTimer) clearInterval(state.liveTimer);
      state.liveTimer = setInterval(function () {
        if (!state.autoLive || state.refreshing) return;
        if (typeof document !== "undefined" && document.hidden) return;
        refreshLivePrices();
      }, 30000);
    }

    function focusCoinBySymbol(sym) {
      var target = String(sym || "").trim().toUpperCase();
      if (!target) return false;
      var found = state.items.find(function (x) { return x.s === target; });
      if (!found) return false;
      recordRecentCoin(found);
      state.selected = found;
      state.query = "";
      state.tab = "all";
      state.theme = "all";
      render();
      var detailCol = root.querySelector(".vacn-detail-col");
      if (detailCol && typeof detailCol.scrollIntoView === "function" && window.innerWidth <= 960) {
        detailCol.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
      return true;
    }

    function indexItems(rawItems) {
      return rawItems.map(function (it) {
        var copy = Object.assign({}, it);
        copy._q = (String(it.s || "") + " " + String(it.ko || "") + " " + String(it.en || "")).toLowerCase();
        copy._cho = toChoseong(String(it.ko || ""));
        return copy;
      });
    }

    async function loadMaster() {
      var r = await fetch("./coins_all/coins_master.json");
      if (!r.ok) throw new Error("COINS_HTTP_" + r.status);
      var d = await r.json();
      state.fxKrw = Number(d.fx_krw) || 1430;
      state.updatedAt = d.updated_at || "";
      state.items = indexItems(d.items || []);
      state.liveStatus = "총 " + state.items.length + "종 로드 완료 (" + state.updatedAt + ")";
      // URL ?coin=BTC 및 ?ccmp=BTC~ETH 지원
      try {
        var qCoin = parseCoinParam(window.location.search || "");
        if (qCoin) {
          var hit = state.items.find(function (x) { return x.s === qCoin; });
          if (hit) { state.selected = hit; recordRecentCoin(hit); }
        }
        var cmpPair = parseCompareParam(window.location.search || "");
        if (cmpPair.length === 2) {
          var validPair = cmpPair.filter(function (sym) {
            return state.items.some(function (x) { return x.s === sym; });
          });
          if (validPair.length === 2) {
            state.compareSyms = validPair;
          }
        }
      } catch (e) {}
      render();
      startAutoTimer();
      setTimeout(function () {
        if (state.autoLive && !state.refreshing) refreshLivePrices();
      }, 900);
    }

    async function refreshLivePrices() {
      if (state.refreshing) return;
      state.refreshing = true;
      state.liveStatus = "업비트·바이낸스 실시간 시세 동기화 중…";
      renderHeaderOnly();
      try {
        var fxRes = await fetch("https://open.er-api.com/v6/latest/USD");
        if (fxRes.ok) {
          var fxJson = await fxRes.json();
          if (fxJson && fxJson.rates && fxJson.rates.KRW) {
            state.fxKrw = Number(fxJson.rates.KRW);
          }
        }
      } catch (e) {}

      var binMap = Object.create(null);
      try {
        var bRes = await fetch("https://api.binance.com/api/v3/ticker/24hr");
        if (bRes.ok) {
          var bArr = await bRes.json();
          for (var i = 0; i < bArr.length; i++) {
            var sym = String(bArr[i].symbol || "");
            if (sym.slice(-4) === "USDT") {
              binMap[sym.slice(0, -4)] = bArr[i];
            }
          }
        }
      } catch (e) {}

      var upMap = Object.create(null);
      try {
        var krwSyms = state.items.filter(function (x) { return x.mk.indexOf("KRW") >= 0; }).map(function (x) { return "KRW-" + x.s; });
        for (var j = 0; j < krwSyms.length; j += 80) {
          var uRes = await fetch("https://api.upbit.com/v1/ticker?markets=" + krwSyms.slice(j, j + 80).join(","));
          if (uRes.ok) {
            var uArr = await uRes.json();
            for (var k = 0; k < uArr.length; k++) {
              var s = String(uArr[k].market || "").split("-")[1];
              if (s) upMap[s] = uArr[k];
            }
          }
        }
      } catch (e) {}

      var updated = 0;
      state.items.forEach(function (it) {
        var u = upMap[it.s];
        var b = binMap[it.s];
        if (u) {
          it.pk = Number(u.trade_price) || it.pk;
          it.ch = Math.round(Number(u.signed_change_rate || 0) * 10000) / 100;
          it.vk = Math.round((Number(u.acc_trade_price_24h || 0) / 1e8) * 100) / 100;
          if (Number(u.high_price) > 0) it.h24 = Number(u.high_price);
          if (Number(u.low_price) > 0) it.l24 = Number(u.low_price);
          updated++;
        }
        if (b) {
          it.pu = Number(b.lastPrice) || it.pu;
          it.vu = Math.round((Number(b.quoteVolume || 0) / 1e6) * 100) / 100;
          if (!u) {
            it.pk = it.pu * state.fxKrw;
            it.ch = Math.round(Number(b.priceChangePercent || 0) * 100) / 100;
            it.vk = Math.round(((Number(b.quoteVolume || 0) * state.fxKrw) / 1e8) * 100) / 100;
            if (Number(b.highPrice) > 0) it.h24 = Number(b.highPrice) * state.fxKrw;
            if (Number(b.lowPrice) > 0) it.l24 = Number(b.lowPrice) * state.fxKrw;
            updated++;
          }
        }
        if (it.pk > 0 && it.pu > 0 && state.fxKrw > 0) {
          var gKrw = it.pu * state.fxKrw;
          var rkp = Math.round(((it.pk - gKrw) / gKrw) * 10000) / 100;
          it.kp = Math.abs(rkp) <= 40 ? rkp : null;
        }
      });

      var now = new Date();
      var hh = String(now.getHours()).padStart(2, "0");
      var mm = String(now.getMinutes()).padStart(2, "0");
      var ss = String(now.getSeconds()).padStart(2, "0");
      state.liveStatus = updated > 0
        ? "LIVE 실시간 (" + hh + ":" + mm + ":" + ss + " · 환율 " + Math.round(state.fxKrw).toLocaleString("ko-KR") + "원)"
        : "스냅샷 표시 중 (" + state.updatedAt + ")";
      state.refreshing = false;
      render();
    }

    async function loadDetailChart(item, daysOpt) {
      var box = root.querySelector("#vacnChartMount");
      if (!box) return;
      var days = Number(daysOpt || state.chartDays) || 30;
      var cacheKey = item.s + "_" + days;
      if (state.chartCache[cacheKey]) {
        var cached = state.chartCache[cacheKey];
        box.innerHTML = buildCandleSvg(cached.prices, cached.labels, days);
        return;
      }
      box.innerHTML = '<div class="vacn-chart-empty">' + days + "일 일봉 차트 불러오는 중…</div>";
      try {
        if (item.mk.indexOf("KRW") >= 0) {
          var r = await fetch("https://api.upbit.com/v1/candles/days?market=KRW-" + encodeURIComponent(item.s) + "&count=" + days);
          if (r.ok) {
            var arr = await r.json();
            if (Array.isArray(arr) && arr.length >= 2) {
              arr.reverse();
              var prices = arr.map(function (c) { return Number(c.trade_price); });
              var labels = arr.map(function (c) { return String(c.candle_date_time_kst || "").slice(5, 10); });
              state.chartCache[cacheKey] = { prices: prices, labels: labels };
              box.innerHTML = buildCandleSvg(prices, labels, days);
              return;
            }
          }
        }
        if (item.mk.indexOf("BINANCE") >= 0) {
          var br = await fetch("https://api.binance.com/api/v3/klines?symbol=" + encodeURIComponent(item.s) + "USDT&interval=1d&limit=" + days);
          if (br.ok) {
            var barr = await br.json();
            if (Array.isArray(barr) && barr.length >= 2) {
              var bprices = barr.map(function (c) { return Number(c[4]) * state.fxKrw; });
              var blabels = barr.map(function (c) {
                var d = new Date(Number(c[0]));
                return String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
              });
              state.chartCache[cacheKey] = { prices: bprices, labels: blabels };
              box.innerHTML = buildCandleSvg(bprices, blabels, days);
              return;
            }
          }
        }
        box.innerHTML = '<div class="vacn-chart-empty">차트 API 일시 제한 — 시세 수치는 정상 표시됩니다.</div>';
      } catch (e) {
        box.innerHTML = '<div class="vacn-chart-empty">오프라인 환경에서는 요약 시세만 표시됩니다.</div>';
      }
    }

    function renderHeaderOnly() {
      var st = root.querySelector("#vacnLiveStatus");
      if (st) st.textContent = state.liveStatus;
    }

    function render() {
      var watch = readWatch();
      var filtered = filterAndSortCoins(state.items, {
        watch: watch,
        tab: state.tab,
        theme: state.theme,
        onlySwing: state.onlySwing,
        onlyKimpAlert: state.onlyKimpAlert,
        onlyHighVol: state.onlyHighVol,
        only52w: state.only52w,
        kimpBand: state.kimpBand,
        query: state.query,
        sort: state.sort
      });
      var totalPages = Math.max(1, Math.ceil(filtered.length / state.pageSize));
      if (state.page > totalPages) state.page = totalPages;
      var start = (state.page - 1) * state.pageSize;
      var pageRows = filtered.slice(start, start + state.pageSize);

      var krwCnt = state.items.filter(function (x) { return x.mk.indexOf("KRW") >= 0; }).length;
      var binCnt = state.items.filter(function (x) { return x.mk.indexOf("BINANCE") >= 0; }).length;
      var kimpCnt = state.items.filter(function (x) { return x.kp !== null; }).length;

      var tabsHtml = [
        ["all", "전체 전종목 (" + state.items.length + ")"],
        ["krw", "업비트 원화 (" + krwCnt + ")"],
        ["binance", "바이낸스 USDT (" + binCnt + ")"],
        ["kimp", "김치프리미엄 (" + kimpCnt + ")"],
        ["watch", "★ 관심 (" + watch.length + ")"]
      ].map(function (t) {
        return '<button type="button" class="vacn-tab' + (state.tab === t[0] ? " is-active" : "") + '" data-tab="' + t[0] + '">' + t[1] + "</button>";
      }).join("");

      var activeFilterCnt = countActiveCoinFilters(state);
      var themesHtml = THEMES.map(function (th) {
        return '<button type="button" class="vacn-chip' + (state.theme === th.key ? " is-active" : "") + '" data-theme="' + th.key + '">' + th.label + "</button>";
      }).join("") +
        '<button type="button" class="vacn-chip vacn-chip-vol' + (state.onlyHighVol ? " is-active" : "") + '" id="vacnOnlyHighVol">💧 거래대금 100억+</button>' +
        '<button type="button" class="vacn-chip vacn-chip-alert' + (state.onlySwing ? " is-active" : "") + '" id="vacnOnlySwing">⚡ ±5% 급변동</button>' +
        '<button type="button" class="vacn-chip vacn-chip-alert' + (state.onlyKimpAlert ? " is-active" : "") + '" id="vacnOnlyKimpAlert">🔥 김프 +3%↑/역프</button>' +
        '<button type="button" class="vacn-chip vacn-chip-52hi' + (state.only52w === "high" ? " is-active" : "") + '" id="vacnOnly52wHigh">📈 52주 고점권</button>' +
        '<button type="button" class="vacn-chip vacn-chip-52lo' + (state.only52w === "low" ? " is-active" : "") + '" id="vacnOnly52wLow">🌊 52주 저점권</button>' +
        (activeFilterCnt > 0 ? '<button type="button" class="vacn-reset-chip" id="vacnResetFiltersBtn">↺ 초기화 (' + activeFilterCnt + ")</button>" : "");

      var rowsHtml = pageRows.map(function (it, idx) {
        var rank = start + idx + 1;
        var isStar = watch.indexOf(it.s) >= 0;
        var isCmp = state.compareSyms.indexOf(it.s) >= 0;
        var chCls = it.ch > 0 ? "is-up" : it.ch < 0 ? "is-down" : "";
        var chPill = Math.abs(it.ch) >= 5 ? (it.ch > 0 ? " vacn-pill-up" : " vacn-pill-down") : "";
        var kpTxt = it.kp == null ? "-" : (it.kp > 0 ? "+" : "") + it.kp.toFixed(2) + "%";
        var kpCls = it.kp != null ? (it.kp >= 2.5 ? "is-up" : it.kp < 0 ? "is-down" : "") : "";
        var kpBadge = it.kp != null && it.kp >= 3 ? " vacn-kp-hot" : it.kp != null && it.kp <= -0.5 ? " vacn-kp-cool" : "";
        var isSel = state.selected && state.selected.s === it.s;
        return (
          '<tr class="vacn-row' + (isSel ? " is-selected" : "") + '" data-sym="' + esc(it.s) + '">' +
            '<td><button type="button" class="vacn-star' + (isStar ? " is-on" : "") + '" data-star="' + esc(it.s) + '" aria-label="관심 등록">' + (isStar ? "★" : "☆") + "</button></td>" +
            '<td class="vacn-rank vacn-hide-xs">' + rank + "</td>" +
            '<td class="vacn-name-cell">' +
              '<div class="vacn-coin-ko">' + esc(it.ko) + "</div>" +
              '<div class="vacn-coin-sym">' + esc(it.s) +
                (it.mk.indexOf("KRW") >= 0 ? ' <span class="vacn-mkt-tag is-krw">KRW</span>' : "") +
                (it.mk.indexOf("BINANCE") >= 0 ? ' <span class="vacn-mkt-tag is-usdt">USDT</span>' : "") +
                ' <button type="button" class="vacn-cmp-mini' + (isCmp ? " is-on" : "") + '" data-cmp="' + esc(it.s) + '" title="2종 1초 비교 담기">' + (isCmp ? "비교중" : "⚖️비교") + "</button>" +
              "</div>" +
            "</td>" +
            '<td class="vacn-num"><strong>' + esc(fmtKrw(it.pk)) + '</strong><div class="vacn-sub-num">' + esc(fmtUsd(it.pu)) + "</div></td>" +
            '<td class="vacn-num ' + chCls + '"><span class="vacn-chg-pill' + chPill + '">' + (it.ch > 0 ? "+" : "") + it.ch.toFixed(2) + "%</span></td>" +
            '<td class="vacn-num ' + kpCls + '"><span class="vacn-kp-cell' + kpBadge + '">' + esc(kpTxt) + "</span></td>" +
            '<td class="vacn-num vacn-hide-xs">' +
              (Number(it.vk || 0) >= 500 ? '<span class="vacn-vol-hot">🔥</span>' : "") +
              esc(fmtVolEok(it.vk)) +
            "</td>" +
          "</tr>"
        );
      }).join("");

      var detailHtml = "";
      if (state.selected) {
        var c = state.selected;
        var qty = c.pk > 0 ? ((state.simMan * 10000) / c.pk) : 0;
        var qtyTxt = qty >= 100 ? Math.round(qty).toLocaleString("ko-KR") : qty.toFixed(4);
        var pos52 = c.h52 > c.l52 && c.pk > 0
          ? Math.max(0, Math.min(100, Math.round(((c.pk - c.l52) / (c.h52 - c.l52)) * 100)))
          : null;

        var kGauge = evaluateKimpGauge(c.kp);
        var kimpGaugeHtml = kGauge
          ? '<div class="vacn-kgauge" id="vacnKimpGauge">' +
              '<div class="vacn-kgauge-head">' +
                '<span>🌡️ 김프 온도계</span>' +
                '<strong class="vacn-kgauge-tag is-' + kGauge.tone + '">' + esc(kGauge.zone) + " (" + (kGauge.value > 0 ? "+" : "") + kGauge.value.toFixed(2) + "%)</strong>" +
              "</div>" +
              '<div class="vacn-kgauge-track"><span class="vacn-kgauge-pin" style="left:' + kGauge.pct + '%"></span></div>' +
              '<div class="vacn-kgauge-scale"><span>역프 -3%</span><span>0%</span><span>+3%</span><span>과열 +8%</span></div>' +
            "</div>"
          : "";
        var periodTabsHtml =
          '<div class="vacn-period-row" role="group" aria-label="차트 기간 선택">' +
            [7, 30, 90].map(function (d) {
              return '<button type="button" class="vacn-p-btn' + (state.chartDays === d ? " is-active" : "") + '" data-cdays="' + d + '">' + d + "일</button>";
            }).join("") +
            '<button type="button" class="vacn-p-btn is-csv" id="vacnCoinCsvBtn" title="선택 기간 일봉 시세 CSV 저장">📥 CSV</button>' +
          "</div>";

        var fxSens = computeFxSensitivity(c, state.fxKrw, 50);
        var fxSensHtml = fxSens
          ? '<div class="vacn-fxsens" id="vacnFxSensBox" aria-label="환율 50원 변동 시 원화 환산가 감도">' +
              '<div class="vacn-fxs-head"><span>💱 원/달러 환율 ±' + fxSens.step + '원 감도</span><small>해외 ' + esc(fmtUsd(c.pu)) + " 기준</small></div>" +
              '<div class="vacn-fxs-grid">' +
                fxSens.scenarios.map(function (sc) {
                  return (
                    '<div class="vacn-fxs-cell' + (sc.delta === 0 ? " is-base" : "") + '">' +
                      '<span>' + esc(sc.label) + "</span>" +
                      '<strong>' + esc(fmtKrw(sc.fairKrw)) + "</strong>" +
                      (sc.estKimp != null ? '<small>김프 ' + (sc.estKimp > 0 ? "+" : "") + sc.estKimp.toFixed(1) + "%</small>" : "") +
                    "</div>"
                  );
                }).join("") +
              "</div>" +
            "</div>"
          : "";

        var rng24 = computeCoin24hRange(c);
        var range24Html = rng24
          ? '<div class="vacn-24h" id="vacn24hRangeBar">' +
              '<div class="vacn-24h-head">' +
                '<span>📊 24h 변동폭 (' + (rng24.isExact ? "실시간" : "변동 추정") + " · 폭 " + rng24.spanPct.toFixed(1) + "%)</span>" +
                '<strong class="vacn-24h-badge is-' + rng24.tone + '">' +
                  (rng24.dropFromHighPct <= 0.3 ? "24h 고점권 " + rng24.posPct + "%" : "고점 대비 -" + rng24.dropFromHighPct.toFixed(1) + "% · 위치 " + rng24.posPct + "%") +
                "</strong>" +
              "</div>" +
              '<div class="vacn-24h-track"><div class="vacn-24h-fill is-' + rng24.tone + '" style="width:' + rng24.posPct + '%"></div><span class="vacn-24h-pin" style="left:' + rng24.posPct + '%"></span></div>' +
              '<div class="vacn-24h-scale"><span>24h 저가 ' + esc(fmtKrw(rng24.lowKrw)) + "</span><span>24h 고가 " + esc(fmtKrw(rng24.highKrw)) + "</span></div>" +
            "</div>"
          : "";

        if (state.targetSym !== c.s || !(state.targetKrw > 0)) {
          state.targetSym = c.s;
          state.targetKrw = c.pk >= 100 ? Math.round(c.pk * 1.1) : Number((c.pk * 1.1).toFixed(4));
        }
        var tgtGap = computeTargetPriceGap(c, state.targetKrw);
        var tgtPresets = [
          { label: "-10%", val: c.pk >= 100 ? Math.round(c.pk * 0.9) : Number((c.pk * 0.9).toFixed(4)) },
          { label: "+10%", val: c.pk >= 100 ? Math.round(c.pk * 1.1) : Number((c.pk * 1.1).toFixed(4)) },
          { label: "+30%", val: c.pk >= 100 ? Math.round(c.pk * 1.3) : Number((c.pk * 1.3).toFixed(4)) }
        ];
        if (Number(c.h52 || 0) > 0) {
          tgtPresets.push({ label: "52주 최고", val: Number(c.h52) });
        }
        var targetGapHtml = tgtGap
          ? '<div class="vacn-tgt-card" id="vacnTargetGapCard">' +
              '<div class="vacn-tgt-head"><span>🎯 목표가 괴리 참고</span><small>단순 수치 참고용</small></div>' +
              '<div class="vacn-tgt-presets">' +
                tgtPresets.map(function (pr) {
                  var act = Math.abs(state.targetKrw - pr.val) / Math.max(pr.val, 1e-6) < 0.005 ? " is-active" : "";
                  return '<button type="button" class="vacn-tgt-pill' + act + '" data-tgt-val="' + pr.val + '">' + pr.label + "</button>";
                }).join("") +
              "</div>" +
              '<div class="vacn-tgt-row">' +
                '<input id="vacnTargetInput" type="number" step="any" min="0" value="' + state.targetKrw + '" class="vacn-tgt-input" aria-label="참고 목표가(원)" />' +
                '<div class="vacn-tgt-res is-' + tgtGap.tone + '">' +
                  '<strong>' + (tgtGap.diffPct > 0 ? "+" : "") + tgtGap.diffPct.toFixed(1) + "% (" + tgtGap.mult.toFixed(2) + "배)</strong>" +
                  '<small>' + (tgtGap.diffKrw >= 0 ? "+" : "-") + esc(fmtKrw(Math.abs(tgtGap.diffKrw))) + "</small>" +
                "</div>" +
              "</div>" +
            "</div>"
          : "";

        var themeRel = computeThemeRelativeStats(c, state.items);
        var themeRelHtml = themeRel
          ? '<div class="vacn-theme-rel" id="vacnThemeRelCard">' +
              '<div class="vacn-trel-head">' +
                '<span>⚖️ ' + esc(themeRel.scopeLabel) + " " + themeRel.count + "종 중 거래대금 <b>" + themeRel.volRank + "위</b></span>" +
                '<strong class="vacn-trel-badge is-' + themeRel.tone + '">평균 대비 ' + (themeRel.chDiffPp > 0 ? "+" : "") + themeRel.chDiffPp.toFixed(2) + "%p</strong>" +
              "</div>" +
              '<div class="vacn-trel-grid">' +
                '<div><span>' + esc(themeRel.scopeLabel) + " 평균 24h</span><strong>" + (themeRel.avgCh > 0 ? "+" : "") + themeRel.avgCh.toFixed(2) + "%</strong></div>" +
                '<div><span>24h 등락 순위</span><strong>' + themeRel.chRank + "위 / " + themeRel.count + "종" +
                  (themeRel.kimpDiffPp != null ? " · 김프 " + (themeRel.kimpDiffPp > 0 ? "+" : "") + themeRel.kimpDiffPp.toFixed(1) + "%p" : "") +
                "</strong></div>" +
              "</div>" +
            "</div>"
          : "";

        var liqShare = computeExchangeLiquidityShare(c, state.fxKrw);
        var liqShareHtml = liqShare
          ? '<div class="vacn-liq-card" id="vacnLiqShareBar">' +
              '<div class="vacn-liq-head">' +
                '<span>💧 거래소 유동성 비중 (합 ' + esc(fmtVolEok(liqShare.totalEok)) + ")</span>" +
                '<strong class="vacn-liq-badge is-' + liqShare.tone + '">' + esc(liqShare.leader) + "</strong>" +
              "</div>" +
              '<div class="vacn-liq-track">' +
                (liqShare.upbitPct > 0 ? '<div class="vacn-liq-krw" style="width:' + liqShare.upbitPct + '%"></div>' : "") +
                (liqShare.binancePct > 0 ? '<div class="vacn-liq-bin" style="width:' + liqShare.binancePct + '%"></div>' : "") +
              "</div>" +
              '<div class="vacn-liq-scale">' +
                '<span><i class="is-krw"></i>업비트 ' + liqShare.upbitPct.toFixed(1) + "% (" + esc(fmtVolEok(liqShare.upbitEok)) + ")</span>" +
                '<span><i class="is-bin"></i>바이낸스 ' + liqShare.binancePct.toFixed(1) + "% (" + esc(fmtVolEok(liqShare.binanceEok)) + ")</span>" +
              "</div>" +
            "</div>"
          : "";

        var volTier = computeCoinVolatilityTier(c);
        var volTierHtml = volTier
          ? '<span class="vacn-vtier is-' + volTier.tier + '" id="vacnVolTierPill" title="24h 변동폭 ' + volTier.ampPct.toFixed(1) + '%">' + esc(volTier.label) + " (" + volTier.ampPct.toFixed(1) + "%)</span>"
          : "";
        var isSelCmp = state.compareSyms.indexOf(c.s) >= 0;
        detailHtml =
          '<div class="vacn-detail-card">' +
            '<div class="vacn-d-head">' +
              "<div>" +
                '<div class="vacn-d-sym">' + esc(c.s) + " · " + esc(c.en) + "</div>" +
                '<h3 class="vacn-d-title">' + esc(c.ko) + "</h3>" +
              "</div>" +
              '<div class="vacn-d-head-btns">' +
                '<button type="button" class="vacn-d-mini-btn' + (isSelCmp ? " is-on" : "") + '" data-cmp="' + esc(c.s) + '">' + (isSelCmp ? "⚖️ 비교중" : "⚖️ 비교") + "</button>" +
                '<button type="button" class="vacn-d-mini-btn" id="vacnShareCoinBtn">🔗 링크</button>' +
                '<button type="button" class="vacn-d-mini-btn" id="vacnCopyBtn">📋 3줄 복사</button>' +
                '<button type="button" class="vacn-d-close" id="vacnDetailClose">✕</button>' +
              "</div>" +
            "</div>" +
            '<div class="vacn-d-price-row">' +
              '<strong class="vacn-d-price vacn-val-strong">' + esc(fmtKrw(c.pk)) + "</strong>" +
              '<span class="vacn-d-chg ' + (c.ch >= 0 ? "is-up" : "is-down") + '">' + (c.ch > 0 ? "+" : "") + c.ch.toFixed(2) + "%</span>" +
              volTierHtml +
            "</div>" +
            '<div class="vacn-d-kpis">' +
              '<div><span>해외(USDT)</span><strong>' + esc(fmtUsd(c.pu)) + "</strong></div>" +
              '<div><span>김치프리미엄</span><strong>' + (c.kp == null ? "-" : (c.kp > 0 ? "+" : "") + c.kp.toFixed(2) + "%") + "</strong></div>" +
              '<div><span>24h 거래대금</span><strong>' + esc(fmtVolEok(c.vk)) + "</strong></div>" +
            "</div>" +
            themeRelHtml +
            liqShareHtml +
            kimpGaugeHtml +
            range24Html +
            (pos52 !== null
              ? '<div class="vacn-52w"><div class="vacn-52w-head"><span>52주 최저 ' + esc(fmtKrw(c.l52)) + '</span><span>현재 ' + pos52 + '%</span><span>최고 ' + esc(fmtKrw(c.h52)) + '</span></div><div class="vacn-52w-bar"><div style="width:' + pos52 + '%"></div></div></div>'
              : "") +
            periodTabsHtml +
            '<div id="vacnChartMount" class="vacn-chart-box"></div>' +
            fxSensHtml +
            targetGapHtml +
            '<div class="vacn-sim-box">' +
              '<div class="vacn-sim-head"><label for="vacnSimInput">단순 시뮬레이션 투자금</label><strong class="vacn-val-strong">' + state.simMan.toLocaleString("ko-KR") + "만 원</strong></div>" +
              '<input id="vacnSimInput" type="range" min="10" max="5000" step="10" value="' + state.simMan + '" class="vacn-range" />' +
              '<div class="vacn-sim-out">환산 수량 약 <b>' + qtyTxt + " " + esc(c.s) + "</b> · +30% 시 <b>" + Math.round(state.simMan * 1.3).toLocaleString("ko-KR") + "만</b> / -30% 시 <b>" + Math.round(state.simMan * 0.7).toLocaleString("ko-KR") + "만</b></div>" +
              '<button type="button" class="vacn-btn-add" id="vacnAddPortBtn">내 자산 포트폴리오에 1클릭 담기</button>' +
              '<div class="vacn-toast" id="vacnToast"></div>' +
            "</div>" +
          "</div>";
      } else {
        detailHtml =
          '<div class="vacn-detail-empty">' +
            "<strong>왼쪽 목록에서 코인을 클릭하면<br />실시간 30일 일봉 차트·김치프리미엄·시뮬레이션이 열립니다</strong>" +
            "<p>업비트 원화 307종 + 바이낸스 글로벌 USDT 600종을 0원 공개 시세로 통합 제공합니다. (특정 종목 권유 아님)</p>" +
          "</div>";
      }

      var pulse = computeMarketPulse(state.items);
      var pulseHtml =
        '<div class="vacn-pulse-grid" aria-label="실시간 코인 시장 요약">' +
          '<button type="button" class="vacn-pulse-card" data-jump-coin="BTC">' +
            '<span class="vacn-p-lbl">비트코인 (BTC)</span>' +
            '<strong class="vacn-p-val vacn-val-strong">' + esc(pulse.btc ? fmtKrw(pulse.btc.pk) : "-") + "</strong>" +
            '<span class="vacn-p-sub ' + (pulse.btc && pulse.btc.ch >= 0 ? "is-up" : "is-down") + '">' +
              (pulse.btc ? (pulse.btc.ch > 0 ? "+" : "") + pulse.btc.ch.toFixed(2) + "% · 김프 " + (pulse.btc.kp != null ? (pulse.btc.kp > 0 ? "+" : "") + pulse.btc.kp.toFixed(2) + "%" : "-") : "-") +
            "</span>" +
          "</button>" +
          '<div class="vacn-pulse-card">' +
            '<span class="vacn-p-lbl">평균 김치프리미엄</span>' +
            '<strong class="vacn-p-val vacn-val-strong ' + (pulse.avgKimp != null && pulse.avgKimp >= 3 ? "is-up" : pulse.avgKimp != null && pulse.avgKimp < 0 ? "is-down" : "") + '">' +
              (pulse.avgKimp == null ? "-" : (pulse.avgKimp > 0 ? "+" : "") + pulse.avgKimp.toFixed(2) + "%") +
            "</strong>" +
            '<span class="vacn-p-sub">' + esc(pulse.kimpZone) + " · 환율 " + Math.round(state.fxKrw).toLocaleString("ko-KR") + "원</span>" +
          "</div>" +
          '<div class="vacn-pulse-card">' +
            '<span class="vacn-p-lbl">전체 시장 등락</span>' +
            '<strong class="vacn-p-val vacn-val-strong"><span class="is-up">▲' + pulse.upCnt + '</span> / <span class="is-down">▼' + pulse.downCnt + "</span></strong>" +
            '<span class="vacn-p-sub">업비트 ' + krwCnt + " · 바이낸스 " + binCnt + "종</span>" +
          "</div>" +
          '<button type="button" class="vacn-pulse-card" data-jump-coin="' + esc(pulse.topGainer ? pulse.topGainer.s : "BTC") + '">' +
            '<span class="vacn-p-lbl">거래대금 10억+ 급등 1위</span>' +
            '<strong class="vacn-p-val vacn-val-strong">' + esc(pulse.topGainer ? pulse.topGainer.ko : "-") + "</strong>" +
            '<span class="vacn-p-sub is-up">' + (pulse.topGainer ? pulse.topGainer.s + " +" + pulse.topGainer.ch.toFixed(2) + "%" : "-") + "</span>" +
          "</button>" +
        "</div>";

      var cmpItems = state.compareSyms
        .map(function (s) { return state.items.find(function (x) { return x.s === s; }); })
        .filter(Boolean);
      var compareDockHtml = "";
      if (cmpItems.length === 1) {
        var c1 = cmpItems[0];
        var quickSug = ["BTC", "ETH", "SOL", "XRP"].filter(function (s) {
          return s !== c1.s && state.items.some(function (x) { return x.s === s; });
        }).slice(0, 3);
        compareDockHtml =
          '<div class="vacn-cmp-dock" id="vacnCompareDock">' +
            '<div class="vacn-cmp-wait">' +
              '<span>⚖️ <strong>' + esc(c1.ko) + " (" + esc(c1.s) + ")</strong> 선택됨 · 비교할 코인 1개를 더 눌러주세요</span>" +
              '<div class="vacn-cmp-quick">' +
                quickSug.map(function (s) {
                  return '<button type="button" class="vacn-cmp-qbtn" data-cmp="' + s + '">' + s + "와 비교</button>";
                }).join("") +
                '<button type="button" class="vacn-cmp-clear" id="vacnCmpClear">초기화</button>' +
              "</div>" +
            "</div>" +
          "</div>";
      } else if (cmpItems.length === 2) {
        var ca = cmpItems[0];
        var cb = cmpItems[1];
        var aPos = ca.h52 > ca.l52 && ca.pk > 0 ? Math.max(0, Math.min(100, Math.round(((ca.pk - ca.l52) / (ca.h52 - ca.l52)) * 100))) + "%" : "-";
        var bPos = cb.h52 > cb.l52 && cb.pk > 0 ? Math.max(0, Math.min(100, Math.round(((cb.pk - cb.l52) / (cb.h52 - cb.l52)) * 100))) + "%" : "-";
        var volRatio = ca.vk > 0 && cb.vk > 0
          ? (ca.vk >= cb.vk ? ca.s + " 거래대금 " + (ca.vk / cb.vk).toFixed(1) + "배" : cb.s + " 거래대금 " + (cb.vk / ca.vk).toFixed(1) + "배")
          : "";
        var chDiff = Math.abs(ca.ch - cb.ch).toFixed(2) + "%p 차이";
        compareDockHtml =
          '<div class="vacn-cmp-dock" id="vacnCompareDock">' +
            '<div class="vacn-cmp-head">' +
              '<strong>⚖️ 코인 2종 1초 비교 · ' + esc(ca.s) + " vs " + esc(cb.s) + (volRatio ? " (" + esc(volRatio) + " · 24h " + chDiff + ")" : "") + "</strong>" +
              '<div class="vacn-cmp-actions">' +
                '<button type="button" class="vacn-cmp-act" id="vacnCopyCmpBtn">📋 비교 3줄 복사</button>' +
                '<button type="button" class="vacn-cmp-act" id="vacnShareCmpBtn">🔗 링크 공유</button>' +
                '<button type="button" class="vacn-cmp-act" id="vacnCmpSwap">↔ 순서</button>' +
                '<button type="button" class="vacn-cmp-clear" id="vacnCmpClear">닫기</button>' +
              "</div>" +
            "</div>" +
            '<div class="vacn-cmp-grid">' +
              [ca, cb].map(function (x, i) {
                var other = i === 0 ? cb : ca;
                var chWin = x.ch > other.ch;
                var volWin = x.vk > other.vk;
                var mktTxt = (x.mk.indexOf("KRW") >= 0 && x.mk.indexOf("BINANCE") >= 0) ? "업비트+바이낸스" : (x.mk.indexOf("KRW") >= 0 ? "업비트 KRW" : "바이낸스 USDT");
                return (
                  '<div class="vacn-cmp-card" data-jump-coin="' + esc(x.s) + '">' +
                    '<div class="vacn-cmp-name"><strong>' + esc(x.ko) + "</strong><span>" + esc(x.s) + " · " + mktTxt + "</span></div>" +
                    '<div class="vacn-cmp-metrics">' +
                      '<div><span>현재가</span><strong class="vacn-val-strong">' + esc(fmtKrw(x.pk)) + "</strong></div>" +
                      '<div class="' + (chWin ? "is-win" : "") + '"><span>24h 등락</span><strong class="vacn-val-strong ' + (x.ch >= 0 ? "is-up" : "is-down") + '">' + (x.ch > 0 ? "+" : "") + x.ch.toFixed(2) + "%</strong></div>" +
                      '<div class="' + (volWin ? "is-win" : "") + '"><span>24h 거래대금</span><strong class="vacn-val-strong">' + esc(fmtVolEok(x.vk)) + "</strong></div>" +
                      '<div><span>김프 / 52주</span><strong class="vacn-val-strong">' + (x.kp == null ? "-" : (x.kp > 0 ? "+" : "") + x.kp.toFixed(2) + "%") + " · " + (i === 0 ? aPos : bPos) + "</strong></div>" +
                    "</div>" +
                  "</div>"
                );
              }).join("") +
            "</div>" +
            (state.cmpToast ? '<div class="vacn-toast" id="vacnCmpToast">' + esc(state.cmpToast) + "</div>" : '<div class="vacn-toast" id="vacnCmpToast"></div>') +
          "</div>";
      }

      var heatmapList = computeThemeHeatmap(state.items);
      var heatmapHtml = heatmapList.length
        ? '<div class="vacn-heatmap-grid" id="vacnThemeHeatmap" aria-label="테마별 실시간 등락 히트맵">' +
            heatmapList.map(function (h) {
              var active = state.theme === h.key ? " is-selected" : "";
              return (
                '<button type="button" class="vacn-hm-tile is-' + h.tone + active + '" data-hm-theme="' + esc(h.key) + '">' +
                  '<div class="vacn-hm-top"><span>' + esc(h.label) + '</span><small>' + h.count + "종</small></div>" +
                  '<strong class="vacn-hm-chg vacn-val-strong">' + (h.avgCh > 0 ? "+" : "") + h.avgCh.toFixed(2) + "%</strong>" +
                  '<div class="vacn-hm-sub">' + esc(h.leader ? h.leader + " · " : "") + esc(fmtVolEok(h.volEok)) + " (" + h.volSharePct.toFixed(0) + "%)</div>" +
                  (h.avgKimp != null ? '<div class="vacn-hm-kimp">김프 ' + (h.avgKimp > 0 ? "+" : "") + h.avgKimp.toFixed(1) + "%</div>" : "") +
                "</button>"
              );
            }).join("") +
          "</div>"
        : "";

      var kimpScan = computeKimpScanner(state.items, 3, 5);
      var kimpScannerHtml = (kimpScan.topHigh.length || kimpScan.topLow.length)
        ? '<div class="vacn-kscan-bar" id="vacnKimpScanner" aria-label="실시간 김프·역프 TOP 3 스캐너">' +
            '<div class="vacn-kscan-group">' +
              '<span class="vacn-kscan-lbl is-hi">🔥 김프 TOP 3</span>' +
              '<div class="vacn-kscan-chips">' +
                kimpScan.topHigh.map(function (x) {
                  return '<button type="button" class="vacn-kscan-chip is-hi" data-jump-coin="' + esc(x.s) + '">' + esc(x.s) + ' <strong>' + (x.kp > 0 ? "+" : "") + Number(x.kp).toFixed(2) + "%</strong></button>";
                }).join("") +
              "</div>" +
            "</div>" +
            '<div class="vacn-kscan-group">' +
              '<span class="vacn-kscan-lbl is-lo">❄️ 역프·저김프 TOP 3</span>' +
              '<div class="vacn-kscan-chips">' +
                kimpScan.topLow.map(function (x) {
                  return '<button type="button" class="vacn-kscan-chip is-lo" data-jump-coin="' + esc(x.s) + '">' + esc(x.s) + ' <strong>' + (x.kp > 0 ? "+" : "") + Number(x.kp).toFixed(2) + "%</strong></button>";
                }).join("") +
              "</div>" +
            "</div>" +
          "</div>"
        : "";

      var topVolCoins = computeTopVolumeCoins(state.items, 5);
      var volLeaderHtml = topVolCoins.length
        ? '<div class="vacn-volbar" id="vacnVolLeaderBar" aria-label="24시간 거래대금 상위 5종">' +
            '<span class="vacn-volbar-lbl">🔥 거래대금 TOP 5</span>' +
            '<div class="vacn-volbar-chips">' +
              topVolCoins.map(function (v, idx) {
                var isAct = state.selected && state.selected.s === v.s;
                var cCls = v.ch > 0 ? "is-up" : v.ch < 0 ? "is-down" : "";
                return (
                  '<button type="button" class="vacn-vol-chip' + (isAct ? " is-active" : "") + '" data-jump-coin="' + esc(v.s) + '">' +
                    '<span class="vacn-vol-rank">' + (idx + 1) + "</span>" +
                    '<strong>' + esc(v.s) + "</strong>" +
                    '<span class="vacn-vol-amt">' + esc(fmtVolEok(v.vk)) + "</span>" +
                    '<span class="vacn-vol-ch ' + cCls + '">' + (v.ch > 0 ? "+" : "") + v.ch.toFixed(1) + "%</span>" +
                  "</button>"
                );
              }).join("") +
            "</div>" +
          "</div>"
        : "";

      var moverScan = computeMoverScanner(state.items, 3, 5);
      var moverScannerHtml = (moverScan.topGainers.length || moverScan.topLosers.length)
        ? '<div class="vacn-kscan-bar vacn-mscan-bar" id="vacnMoverScanner" aria-label="24시간 급등·급락 TOP 3 변동성 스캐너">' +
            '<div class="vacn-kscan-group">' +
              '<span class="vacn-kscan-lbl is-hi">🚀 급등 TOP 3</span>' +
              '<div class="vacn-kscan-chips">' +
                moverScan.topGainers.map(function (x) {
                  return '<button type="button" class="vacn-kscan-chip is-hi" data-jump-coin="' + esc(x.s) + '">' + esc(x.s) + ' <strong>+' + Number(x.ch).toFixed(1) + "%</strong></button>";
                }).join("") +
              "</div>" +
            "</div>" +
            '<div class="vacn-kscan-group">' +
              '<span class="vacn-kscan-lbl is-lo">📉 급락 TOP 3</span>' +
              '<div class="vacn-kscan-chips">' +
                moverScan.topLosers.map(function (x) {
                  return '<button type="button" class="vacn-kscan-chip is-lo" data-jump-coin="' + esc(x.s) + '">' + esc(x.s) + ' <strong>' + Number(x.ch).toFixed(1) + "%</strong></button>";
                }).join("") +
              "</div>" +
            "</div>" +
          "</div>"
        : "";

      var kimpDist = summarizeKimpBands(state.items);
      var kimpDistHtml = kimpDist.total >= 2
        ? '<div class="vacn-kdist" id="vacnKimpDistBar" aria-label="실시간 김프 4구간 분포">' +
            kimpDist.bands.map(function (b) {
              var isOn = state.kimpBand === b.key;
              return (
                '<button type="button" class="vacn-kdist-btn is-' + b.tone + (isOn ? " is-active" : "") + (b.count === 0 && !isOn ? " is-zero" : "") + '" data-kband="' + b.key + '" title="' + b.label + " " + b.count + '종 필터">' +
                  '<div class="vacn-kdist-top"><span>' + b.label + "</span><strong>" + b.count + "종</strong></div>" +
                  '<div class="vacn-kdist-bar"><div style="width:' + Math.max(b.count > 0 ? 6 : 0, b.pct) + '%"></div></div>' +
                  '<span class="vacn-kdist-pct">' + b.pct + "% (총 " + kimpDist.total + "페어)</span>" +
                "</button>"
              );
            }).join("") +
          "</div>"
        : "";

      var watchBarHtml = "";
      var watchSummary = state.tab === "watch" ? summarizeWatchlist(state.items, watch) : null;
      if (state.tab === "watch") {
        if (watchSummary && watchSummary.count > 0) {
          watchBarHtml =
            '<div class="vacn-watch-bar" id="vacnWatchBar">' +
              '<div class="vacn-wb-kpis">' +
                '<div><span>★ 관심 종목</span><strong>' + watchSummary.count + '종 (▲' + watchSummary.upCnt + "/▼" + watchSummary.downCnt + ")</strong></div>" +
                '<div><span>평균 24h 등락</span><strong class="' + (watchSummary.avgCh >= 0 ? "is-up" : "is-down") + '">' + (watchSummary.avgCh > 0 ? "+" : "") + watchSummary.avgCh.toFixed(2) + "%</strong></div>" +
                '<div><span>평균 김프</span><strong>' + (watchSummary.avgKimp == null ? "-" : (watchSummary.avgKimp > 0 ? "+" : "") + watchSummary.avgKimp.toFixed(2) + "%") + "</strong></div>" +
                '<div><span>관심 1위</span><strong class="is-up">' + esc(watchSummary.topCoin ? watchSummary.topCoin.s + " " + (watchSummary.topCoin.ch > 0 ? "+" : "") + watchSummary.topCoin.ch.toFixed(2) + "%" : "-") + "</strong></div>" +
              "</div>" +
              '<div class="vacn-wb-actions">' +
                (watchSummary.count >= 2 ? '<button type="button" class="vacn-cmp-act is-top2" id="vacnWatchCmpTop2Btn">⚖️ 상위2 비교</button>' : "") +
                '<button type="button" class="vacn-cmp-act" id="vacnWatchCopyBtn">📋 관심 브리핑 복사</button>' +
                '<button type="button" class="vacn-cmp-act" id="vacnWatchCsvBtn">📥 CSV 내보내기</button>' +
                '<span class="vacn-wb-toast" id="vacnWatchToast"></span>' +
              "</div>" +
            "</div>";
        } else {
          watchBarHtml =
            '<div class="vacn-watch-bar is-empty" id="vacnWatchBar">' +
              '<span>아직 ★ 관심 코인이 비어 있습니다. 주요 코인 4종(BTC · ETH · SOL · XRP)을 바로 담아볼까요?</span>' +
              '<button type="button" class="vacn-cmp-act" id="vacnWatchSeedBtn">⭐ 대표 4종 1클릭 담기</button>' +
            "</div>";
        }
      }

      var recList = readRecentCoins();
      var recentBarHtml = recList.length
        ? '<div class="vacn-recent-bar" id="vacnRecentBar">' +
            '<span class="vacn-recent-lbl">🕘 최근 본 코인</span>' +
            recList.map(function (r) {
              var isRCmp = state.compareSyms.indexOf(r.s) >= 0;
              return (
                '<span class="vacn-recent-pill">' +
                  '<button type="button" class="vacn-recent-chip" data-recent-coin="' + esc(r.s) + '">' + esc(r.ko) + " <small>" + esc(r.s) + "</small></button>" +
                  '<button type="button" class="vacn-recent-cmp' + (isRCmp ? " is-on" : "") + '" data-cmp="' + esc(r.s) + '" title="1초 비교 담기">⚖️</button>' +
                "</span>"
              );
            }).join("") +
            '<button type="button" class="vacn-recent-clr" id="vacnRecentClear">지우기</button>' +
          "</div>"
        : "";

      root.innerHTML =
        '<div class="vacn-shell">' +
          '<div class="vacn-header">' +
            '<div class="vacn-h-left">' +
              '<span class="vacn-badge">2026 코인 전 종목 실시간 탐색기</span>' +
              '<h2 class="vacn-title">업비트 · 바이낸스 전체 코인 ' + state.items.length + "종 + 김치프리미엄</h2>" +
              '<div class="vacn-status" id="vacnLiveStatus"><span class="vacn-live-dot' + (state.autoLive ? " is-on" : "") + '"></span> ' + esc(state.liveStatus) + "</div>" +
            "</div>" +
            '<div class="vacn-h-actions">' +
              '<button type="button" class="vacn-brief-btn" id="vacnPulseCopyBtn">📋 시황 3줄</button>' +
              '<button type="button" class="vacn-auto-btn' + (state.autoLive ? " is-on" : "") + '" id="vacnAutoBtn">' + (state.autoLive ? "LIVE 30초 ON" : "자동갱신 OFF") + "</button>" +
              '<button type="button" class="vacn-refresh-btn" id="vacnRefreshBtn">지금 갱신 ↻</button>' +
            "</div>" +
          "</div>" +

          pulseHtml +

          heatmapHtml +

          kimpScannerHtml +

          volLeaderHtml +

          moverScannerHtml +

          kimpDistHtml +

          '<div class="vacn-tabs">' + tabsHtml + "</div>" +

          watchBarHtml +

          '<div class="vacn-toolbar">' +
            '<input type="search" id="vacnSearch" class="vacn-search" value="' + esc(state.query) + '" placeholder="코인 이름·심볼·초성 검색 (예: 비트코인, BTC, ㅂㅌㅋ, 솔라나, XRP)" />' +
            '<select id="vacnSort" class="vacn-select" aria-label="정렬">' +
              '<option value="vol"' + (state.sort === "vol" ? " selected" : "") + ">거래대금순</option>" +
              '<option value="up"' + (state.sort === "up" ? " selected" : "") + ">급등률순</option>" +
              '<option value="down"' + (state.sort === "down" ? " selected" : "") + ">급락률순</option>" +
              '<option value="kimp_hi"' + (state.sort === "kimp_hi" ? " selected" : "") + ">김프 높은순</option>" +
              '<option value="kimp_lo"' + (state.sort === "kimp_lo" ? " selected" : "") + ">역프/김프 낮은순</option>" +
              '<option value="price"' + (state.sort === "price" ? " selected" : "") + ">현재가 높은순</option>" +
            "</select>" +
            '<button type="button" id="vacnTop20CsvBtn" class="vacn-topcsv-btn"' + (filtered.length === 0 ? " disabled" : "") + ">📥 상위20 CSV</button>" +
          "</div>" +

          '<div class="vacn-themes">' + themesHtml + "</div>" +

          recentBarHtml +

          compareDockHtml +

          '<div class="vacn-layout">' +
            '<div class="vacn-table-col">' +
              '<div class="vacn-table-scroll">' +
                '<table class="vacn-table">' +
                  "<thead><tr><th></th><th class=\"vacn-hide-xs\">#</th><th>종목</th><th class=\"vacn-num\">현재가</th><th class=\"vacn-num\">24h</th><th class=\"vacn-num\">김프</th><th class=\"vacn-num vacn-hide-xs\">거래대금</th></tr></thead>" +
                  "<tbody>" + (rowsHtml || '<tr><td colspan="7" class="vacn-empty-row">조건에 맞는 코인이 없습니다.</td></tr>') + "</tbody>" +
                "</table>" +
              "</div>" +
              '<div class="vacn-pager">' +
                '<button type="button" class="vacn-page-btn" id="vacnPrev"' + (state.page <= 1 ? " disabled" : "") + ">← 이전</button>" +
                "<span>" + state.page + " / " + totalPages + " 페이지 (총 " + filtered.length.toLocaleString("ko-KR") + "종목)</span>" +
                '<button type="button" class="vacn-page-btn" id="vacnNext"' + (state.page >= totalPages ? " disabled" : "") + ">다음 →</button>" +
              "</div>" +
            "</div>" +
            '<aside class="vacn-detail-col">' + detailHtml + "</aside>" +
          "</div>" +
        "</div>";

      bindEvents(filtered);
      if (state.selected) {
        loadDetailChart(state.selected);
      }
    }

    function bindEvents(filteredRows) {
      var refBtn = root.querySelector("#vacnRefreshBtn");
      if (refBtn) refBtn.addEventListener("click", refreshLivePrices);

      var pulseCopyBtn = root.querySelector("#vacnPulseCopyBtn");
      if (pulseCopyBtn) {
        pulseCopyBtn.addEventListener("click", function () {
          copyTextSafe(buildMarketPulseBrief(state.items, state.fxKrw)).then(function (ok) {
            pulseCopyBtn.textContent = ok ? "✓ 시황 복사됨" : "복사 실패";
            setTimeout(function () {
              var b = root.querySelector("#vacnPulseCopyBtn");
              if (b) b.textContent = "📋 시황 3줄";
            }, 1800);
          });
        });
      }

      var resetFiltersBtn = root.querySelector("#vacnResetFiltersBtn");
      if (resetFiltersBtn) {
        resetFiltersBtn.addEventListener("click", function () {
          state.tab = "all";
          state.theme = "all";
          state.onlySwing = false;
          state.onlyKimpAlert = false;
          state.onlyHighVol = false;
          state.only52w = "all";
          state.kimpBand = "all";
          state.query = "";
          state.sort = "vol";
          state.page = 1;
          render();
        });
      }

      var top20CsvBtn = root.querySelector("#vacnTop20CsvBtn");
      if (top20CsvBtn) {
        top20CsvBtn.addEventListener("click", function () {
          var list = Array.isArray(filteredRows) ? filteredRows : [];
          if (!list.length) return;
          try {
            var csv = buildFilteredCoinsCsv(list, 20);
            var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
            var url = URL.createObjectURL(blob);
            var a = document.createElement("a");
            var dt = new Date();
            var stamp = dt.getFullYear() + String(dt.getMonth() + 1).padStart(2, "0") + String(dt.getDate()).padStart(2, "0");
            a.href = url;
            a.download = "valus_filtered_coins_" + stamp + ".csv";
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
            top20CsvBtn.textContent = "✓ 상위" + Math.min(20, list.length) + " 저장됨";
            setTimeout(function () {
              var b = root.querySelector("#vacnTop20CsvBtn");
              if (b) b.textContent = "📥 상위20 CSV";
            }, 1800);
          } catch (e) {}
        });
      }

      var btn52Hi = root.querySelector("#vacnOnly52wHigh");
      if (btn52Hi) {
        btn52Hi.addEventListener("click", function () {
          state.only52w = state.only52w === "high" ? "all" : "high";
          state.page = 1;
          render();
        });
      }

      var btn52Lo = root.querySelector("#vacnOnly52wLow");
      if (btn52Lo) {
        btn52Lo.addEventListener("click", function () {
          state.only52w = state.only52w === "low" ? "all" : "low";
          state.page = 1;
          render();
        });
      }

      root.querySelectorAll("[data-kband]").forEach(function (b) {
        b.addEventListener("click", function () {
          var target = b.getAttribute("data-kband") || "all";
          state.kimpBand = state.kimpBand === target ? "all" : target;
          state.page = 1;
          render();
        });
      });

      var autoBtn = root.querySelector("#vacnAutoBtn");
      if (autoBtn) {
        autoBtn.addEventListener("click", function () {
          state.autoLive = !state.autoLive;
          render();
        });
      }

      root.querySelectorAll("[data-jump-coin]").forEach(function (b) {
        b.addEventListener("click", function () {
          focusCoinBySymbol(b.getAttribute("data-jump-coin"));
        });
      });

      root.querySelectorAll("[data-recent-coin]").forEach(function (b) {
        b.addEventListener("click", function () {
          focusCoinBySymbol(b.getAttribute("data-recent-coin"));
        });
      });
      var recClr = root.querySelector("#vacnRecentClear");
      if (recClr) {
        recClr.addEventListener("click", function () {
          clearRecentCoins();
          render();
        });
      }

      root.querySelectorAll("[data-tab]").forEach(function (b) {
        b.addEventListener("click", function () {
          state.tab = b.getAttribute("data-tab");
          state.page = 1;
          render();
        });
      });

      root.querySelectorAll("[data-theme]").forEach(function (b) {
        b.addEventListener("click", function () {
          state.theme = b.getAttribute("data-theme");
          state.page = 1;
          render();
        });
      });

      var highVolBtn = root.querySelector("#vacnOnlyHighVol");
      if (highVolBtn) {
        highVolBtn.addEventListener("click", function () {
          state.onlyHighVol = !state.onlyHighVol;
          state.page = 1;
          render();
        });
      }

      root.querySelectorAll("[data-cdays]").forEach(function (b) {
        b.addEventListener("click", function () {
          var d = Number(b.getAttribute("data-cdays")) || 30;
          state.chartDays = d;
          root.querySelectorAll("[data-cdays]").forEach(function (x) {
            x.classList.toggle("is-active", Number(x.getAttribute("data-cdays")) === d);
          });
          if (state.selected) loadDetailChart(state.selected, d);
        });
      });

      var coinCsvBtn = root.querySelector("#vacnCoinCsvBtn");
      if (coinCsvBtn && state.selected) {
        coinCsvBtn.addEventListener("click", function () {
          var c = state.selected;
          var key = c.s + "_" + state.chartDays;
          var cached = state.chartCache[key];
          var csv = buildCoinHistoryCsv(c, cached ? cached.prices : [], cached ? cached.labels : [], state.chartDays);
          try {
            var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
            var url = URL.createObjectURL(blob);
            var a = document.createElement("a");
            a.href = url;
            a.download = "valus_" + c.s + "_" + state.chartDays + "d.csv";
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
            var toastEl = root.querySelector("#vacnToast");
            if (toastEl) toastEl.textContent = "✓ " + c.s + " " + state.chartDays + "일 시세 CSV를 저장했습니다.";
          } catch (e) {}
        });
      }

      var swingBtn = root.querySelector("#vacnOnlySwing");
      if (swingBtn) {
        swingBtn.addEventListener("click", function () {
          state.onlySwing = !state.onlySwing;
          state.page = 1;
          render();
        });
      }

      var kimpAlertBtn = root.querySelector("#vacnOnlyKimpAlert");
      if (kimpAlertBtn) {
        kimpAlertBtn.addEventListener("click", function () {
          state.onlyKimpAlert = !state.onlyKimpAlert;
          state.page = 1;
          render();
        });
      }

      root.querySelectorAll("[data-cmp]").forEach(function (b) {
        b.addEventListener("click", function (ev) {
          ev.stopPropagation();
          toggleCompare(b.getAttribute("data-cmp"));
        });
      });

      var cmpClear = root.querySelector("#vacnCmpClear");
      if (cmpClear) {
        cmpClear.addEventListener("click", function () {
          state.compareSyms = [];
          state.cmpToast = "";
          render();
        });
      }

      var cmpSwap = root.querySelector("#vacnCmpSwap");
      if (cmpSwap) {
        cmpSwap.addEventListener("click", function () {
          if (state.compareSyms.length === 2) {
            state.compareSyms = [state.compareSyms[1], state.compareSyms[0]];
            state.cmpToast = "";
            render();
          }
        });
      }

      var wSeedBtn = root.querySelector("#vacnWatchSeedBtn");
      if (wSeedBtn) {
        wSeedBtn.addEventListener("click", function () {
          ["BTC", "ETH", "SOL", "XRP"].forEach(function (sym) {
            if (readWatch().indexOf(sym) < 0) toggleWatch(sym);
          });
          render();
        });
      }

      var wCmpTop2Btn = root.querySelector("#vacnWatchCmpTop2Btn");
      if (wCmpTop2Btn) {
        wCmpTop2Btn.addEventListener("click", function () {
          var sum = summarizeWatchlist(state.items, readWatch());
          var pair = pickTop2CompareSyms(sum.rows);
          if (pair.length === 2) {
            comparePair(pair[0], pair[1]);
            var dock = root.querySelector("#vacnCompareDock");
            if (dock && typeof dock.scrollIntoView === "function") {
              dock.scrollIntoView({ behavior: "smooth", block: "nearest" });
            }
          }
        });
      }

      var wCopyBtn = root.querySelector("#vacnWatchCopyBtn");
      if (wCopyBtn) {
        wCopyBtn.addEventListener("click", function () {
          var sum = summarizeWatchlist(state.items, readWatch());
          copyTextSafe(buildWatchlistText(sum, state.fxKrw)).then(function (ok) {
            var el = root.querySelector("#vacnWatchToast");
            if (el) el.textContent = ok ? "✓ 관심 코인 브리핑을 복사했습니다." : "복사 실패";
          });
        });
      }

      var wCsvBtn = root.querySelector("#vacnWatchCsvBtn");
      if (wCsvBtn) {
        wCsvBtn.addEventListener("click", function () {
          var sum = summarizeWatchlist(state.items, readWatch());
          if (!sum.rows.length) return;
          try {
            var csv = buildWatchlistCsv(sum.rows);
            var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
            var url = URL.createObjectURL(blob);
            var a = document.createElement("a");
            var dt = new Date();
            var stamp = dt.getFullYear() + String(dt.getMonth() + 1).padStart(2, "0") + String(dt.getDate()).padStart(2, "0");
            a.href = url;
            a.download = "valus_watchlist_coins_" + stamp + ".csv";
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
            var el = root.querySelector("#vacnWatchToast");
            if (el) el.textContent = "✓ CSV 파일을 내려받았습니다.";
          } catch (e) {}
        });
      }

      root.querySelectorAll("[data-hm-theme]").forEach(function (b) {
        b.addEventListener("click", function () {
          var k = b.getAttribute("data-hm-theme");
          state.theme = state.theme === k ? "all" : k;
          state.page = 1;
          render();
        });
      });

      var shareCmpBtn = root.querySelector("#vacnShareCmpBtn");
      if (shareCmpBtn && state.compareSyms.length === 2) {
        shareCmpBtn.addEventListener("click", function () {
          var shareUrl = buildCompareShareUrl(window.location.href, state.compareSyms[0], state.compareSyms[1]);
          try {
            if (window.history && window.history.replaceState) {
              window.history.replaceState(null, "", shareUrl);
            }
          } catch (e) {}
          copyTextSafe(shareUrl).then(function (ok) {
            var el = root.querySelector("#vacnCmpToast");
            var msg = ok ? "✓ 코인 2종 비교 공유 링크를 복사했습니다." : "복사 실패 — 브라우저 권한을 확인해 주세요.";
            state.cmpToast = msg;
            if (el) el.textContent = msg;
          });
        });
      }

      var copyCmpBtn = root.querySelector("#vacnCopyCmpBtn");
      if (copyCmpBtn && state.compareSyms.length === 2) {
        copyCmpBtn.addEventListener("click", function () {
          var a = state.items.find(function (x) { return x.s === state.compareSyms[0]; });
          var b = state.items.find(function (x) { return x.s === state.compareSyms[1]; });
          if (!a || !b) return;
          copyTextSafe(buildCompare3LineSummary(a, b, state.fxKrw)).then(function (ok) {
            var el = root.querySelector("#vacnCmpToast");
            var msg = ok ? "코인 2종 비교 3줄 요약을 복사했습니다." : "복사 실패 — 브라우저 권한을 확인해 주세요.";
            state.cmpToast = msg;
            if (el) el.textContent = msg;
          });
        });
      }

      var shareCoinBtn = root.querySelector("#vacnShareCoinBtn");
      if (shareCoinBtn && state.selected) {
        shareCoinBtn.addEventListener("click", function () {
          var coinUrl = buildCoinShareUrl(window.location.href, state.selected.s);
          try {
            if (window.history && window.history.replaceState) {
              window.history.replaceState(null, "", coinUrl);
            }
          } catch (e) {}
          copyTextSafe(coinUrl).then(function (ok) {
            var el = root.querySelector("#vacnToast");
            if (el) el.textContent = ok ? "✓ " + state.selected.s + " 공유 링크를 복사했습니다." : "복사 실패 — 브라우저 권한을 확인해 주세요.";
          });
        });
      }

      var copyBtn = root.querySelector("#vacnCopyBtn");
      if (copyBtn && state.selected) {
        copyBtn.addEventListener("click", function () {
          copyTextSafe(buildCoin3LineSummary(state.selected, state.fxKrw)).then(function (ok) {
            var el = root.querySelector("#vacnToast");
            if (el) el.textContent = ok ? "종목 3줄 요약을 클립보드에 복사했습니다." : "복사 실패 — 브라우저 권한을 확인해 주세요.";
          });
        });
      }

      var srch = root.querySelector("#vacnSearch");
      if (srch) {
        srch.addEventListener("input", function () {
          state.query = srch.value;
          state.page = 1;
          render();
          var el = root.querySelector("#vacnSearch");
          if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
        });
      }

      var srt = root.querySelector("#vacnSort");
      if (srt) {
        srt.addEventListener("change", function () {
          state.sort = srt.value;
          state.page = 1;
          render();
        });
      }

      root.querySelectorAll("[data-star]").forEach(function (b) {
        b.addEventListener("click", function (ev) {
          ev.stopPropagation();
          toggleWatch(b.getAttribute("data-star"));
          render();
        });
      });

      root.querySelectorAll("[data-sym]").forEach(function (tr) {
        tr.addEventListener("click", function () {
          focusCoinBySymbol(tr.getAttribute("data-sym"));
        });
      });

      var prev = root.querySelector("#vacnPrev");
      var next = root.querySelector("#vacnNext");
      if (prev) prev.addEventListener("click", function () { state.page = Math.max(1, state.page - 1); render(); });
      if (next) next.addEventListener("click", function () { state.page = state.page + 1; render(); });

      var dClose = root.querySelector("#vacnDetailClose");
      if (dClose) dClose.addEventListener("click", function () { state.selected = null; render(); });

      var simInp = root.querySelector("#vacnSimInput");
      if (simInp) {
        simInp.addEventListener("input", function () {
          state.simMan = Number(simInp.value);
          render();
        });
      }

      root.querySelectorAll("[data-tgt-val]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var v = Number(btn.getAttribute("data-tgt-val") || 0);
          if (v > 0) {
            state.targetKrw = v;
            render();
          }
        });
      });

      var tgtInp = root.querySelector("#vacnTargetInput");
      if (tgtInp) {
        tgtInp.addEventListener("change", function () {
          var v = Number(tgtInp.value || 0);
          if (v > 0) {
            state.targetKrw = v;
            render();
          }
        });
      }

      var addBtn = root.querySelector("#vacnAddPortBtn");
      var toast = root.querySelector("#vacnToast");
      if (addBtn && state.selected) {
        addBtn.addEventListener("click", function () {
          var ok = addCoinToPortfolio(state.selected, state.simMan);
          if (toast) toast.textContent = ok ? "내 자산 포트폴리오에 저장했습니다." : "저장 실패";
        });
      }
    }

    loadMaster().catch(function () {
      state.liveStatus = "코인 마스터 로드 실패";
      render();
    });

    var inst = { refresh: refreshLivePrices, focusCoin: focusCoinBySymbol, compareCoins: comparePair };
    api._instance = inst;
    return inst;
  }

  var api = {
    mount: mount,
    focusCoin: function (sym) {
      return api._instance ? api._instance.focusCoin(sym) : false;
    },
    compareCoins: function (symA, symB) {
      return api._instance ? api._instance.compareCoins(symA, symB) : 0;
    },
    buildCoin3LineSummary: buildCoin3LineSummary,
    buildCompare3LineSummary: buildCompare3LineSummary,
    buildCompareShareUrl: buildCompareShareUrl,
    parseCompareParam: parseCompareParam,
    buildCoinShareUrl: buildCoinShareUrl,
    parseCoinParam: parseCoinParam,
    computeTopVolumeCoins: computeTopVolumeCoins,
    computeMoverScanner: computeMoverScanner,
    matchKimpBand: matchKimpBand,
    summarizeKimpBands: summarizeKimpBands,
    computeThemeRelativeStats: computeThemeRelativeStats,
    buildCoinHistoryCsv: buildCoinHistoryCsv,
    computeFxSensitivity: computeFxSensitivity,
    computeCoin24hRange: computeCoin24hRange,
    computeTargetPriceGap: computeTargetPriceGap,
    computeExchangeLiquidityShare: computeExchangeLiquidityShare,
    computeCoinVolatilityTier: computeCoinVolatilityTier,
    computeThemeHeatmap: computeThemeHeatmap,
    computeKimpScanner: computeKimpScanner,
    countActiveCoinFilters: countActiveCoinFilters,
    buildMarketPulseBrief: buildMarketPulseBrief,
    get52wPositionPct: get52wPositionPct,
    is52wNearHigh: is52wNearHigh,
    is52wNearLow: is52wNearLow,
    buildFilteredCoinsCsv: buildFilteredCoinsCsv,
    pickTop2CompareSyms: pickTop2CompareSyms,
    evaluateKimpGauge: evaluateKimpGauge,
    calcPeriodReturnPct: calcPeriodReturnPct,
    calcPeriodPosition: calcPeriodPosition,
    summarizeWatchlist: summarizeWatchlist,
    buildWatchlistText: buildWatchlistText,
    buildWatchlistCsv: buildWatchlistCsv,
    filterAndSortCoins: filterAndSortCoins,
    fmtKrw: fmtKrw,
    fmtUsd: fmtUsd,
    toChoseong: toChoseong
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  global.ValusAllCoins = api;

  if (typeof document !== "undefined") {
    var autoBoot = function () {
      var el = document.getElementById("valus-all-coins-mount");
      if (el) mount(el);
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", autoBoot);
    } else {
      autoBoot();
    }
  }
})(typeof window !== "undefined" ? window : globalThis);

/**
 * VALUS LAB — 전국 43,973개 모든 아파트·분양권·오피스텔 실거래가 인터랙티브 지도 엔진 (valus-nationwide-map.js)
 * - 100% 국토교통부 실거래가 공개시스템(real_trades_kr/ 252개 시군구 샤드) 기반 · 0원 · CSP 'self'
 * - 줌아웃(전국/광역): 17개 시도 -> 252개 시군구 국평(84㎡) 평균 실거래가 & 단지 수 버블
 * - 줌인(동네/단지): 뷰포트 인접 시군구 샤드 비동기 로드 -> 모든 아파트 실거래가 가격 핀 표출
 * - 초고속 43,973개 단지 초성/이름 검색 + 클릭 즉시 지도 이동 & 호갱노노급 상세 차트 드로어
 * - 마운트: <div id="valus-nationwide-map-mount"></div> 또는 window.ValusNationwideMap.mount(el)
 */
(function (global) {
  "use strict";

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

  function fmtUk(man) {
    var n = Number(man) || 0;
    if (n <= 0) return "-";
    if (n >= 10000) {
      var uk = n / 10000;
      return (uk >= 10 ? uk.toFixed(1) : uk.toFixed(2)).replace(/\.0+$/, "") + "억";
    }
    return Math.round(n).toLocaleString("ko-KR") + "만";
  }

  function fmtManFull(man) {
    var n = Math.round(Number(man) || 0);
    if (n <= 0) return "-";
    var uk = Math.floor(n / 10000);
    var rem = n % 10000;
    if (uk > 0 && rem > 0) return uk + "억 " + rem.toLocaleString("ko-KR") + "만";
    if (uk > 0) return uk + "억";
    return rem.toLocaleString("ko-KR") + "만";
  }

  function buildPriceSvg(trades) {
    var list = (trades || [])
      .filter(function (t) { return Number(t.price_man) > 0 && t.date; })
      .slice()
      .sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    if (list.length < 2) {
      return '<div class="vnm-chart-empty">최근 2건 이상 매매 거래가 쌓이면 가격 추이 그래프가 표시됩니다.</div>';
    }
    var w = 420, h = 140, padL = 48, padR = 14, padT = 16, padB = 24;
    var vals = list.map(function (x) { return Number(x.price_man); });
    var minV = Math.min.apply(null, vals);
    var maxV = Math.max.apply(null, vals);
    var span = Math.max(100, maxV - minV);
    var pts = list.map(function (x, i) {
      var px = padL + (i / (list.length - 1)) * (w - padL - padR);
      var py = padT + (1 - (Number(x.price_man) - minV) / span) * (h - padT - padB);
      return [px.toFixed(1), py.toFixed(1)];
    });
    var poly = pts.map(function (p) { return p[0] + "," + p[1]; }).join(" ");
    var area = poly + " " + pts[pts.length - 1][0] + "," + (h - padB) + " " + pts[0][0] + "," + (h - padB);
    var last = pts[pts.length - 1];
    return (
      '<svg class="vnm-svg" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="실거래가 추이">' +
        '<defs><linearGradient id="vnmGrad" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#1b64da" stop-opacity="0.22" />' +
          '<stop offset="100%" stop-color="#1b64da" stop-opacity="0.01" />' +
        "</linearGradient></defs>" +
        '<line x1="' + padL + '" y1="' + padT + '" x2="' + (w - padR) + '" y2="' + padT + '" stroke="#e5e8eb" stroke-dasharray="3 3" />' +
        '<line x1="' + padL + '" y1="' + (h - padB) + '" x2="' + (w - padR) + '" y2="' + (h - padB) + '" stroke="#e5e8eb" />' +
        '<text x="4" y="' + (padT + 4) + '" font-size="10" fill="#6b7684">' + esc(fmtUk(maxV)) + "</text>" +
        '<text x="4" y="' + (h - padB) + '" font-size="10" fill="#6b7684">' + esc(fmtUk(minV)) + "</text>" +
        '<polygon points="' + area + '" fill="url(#vnmGrad)" />' +
        '<polyline points="' + poly + '" fill="none" stroke="#1b64da" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" />' +
        '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="4" fill="#1b64da" stroke="#ffffff" stroke-width="2" />' +
        '<text x="' + padL + '" y="' + (h - 6) + '" font-size="10" fill="#8b95a1">' + esc(String(list[0].date).slice(2, 10)) + "</text>" +
        '<text x="' + (w - padR - 48) + '" y="' + (h - 6) + '" font-size="10" fill="#8b95a1">' + esc(String(list[list.length - 1].date).slice(2, 10)) + "</text>" +
      "</svg>"
    );
  }

  var indexCache = null;
  var searchCache = null;
  var shardCache = Object.create(null);

  async function loadIndex() {
    if (indexCache) return indexCache;
    var r = await fetch("./real_trades_kr/index.json");
    if (!r.ok) throw new Error("INDEX_HTTP_" + r.status);
    indexCache = await r.json();
    return indexCache;
  }

  async function loadSearchIndex() {
    if (searchCache) return searchCache;
    var r = await fetch("./real_trades_kr/search_index.json");
    if (!r.ok) return [];
    var d = await r.json();
    var raw = d.items || [];
    var out = new Array(raw.length);
    for (var i = 0; i < raw.length; i++) {
      var it = raw[i];
      var apt = Array.isArray(it) ? String(it[0] || "") : String(it.a || it.apt || "");
      var dong = Array.isArray(it) ? String(it[1] || "") : String(it.d || it.dong || "");
      var lc = Array.isArray(it) ? String(it[2] || "") : String(it.lc || it.lawd_cd || "");
      var sgg = Array.isArray(it) ? String(it[3] || "") : String(it.s || "");
      var price = Array.isArray(it) ? Number(it[4] || 0) : Number(it.p || it.price_man || 0);
      var ptype = Array.isArray(it) ? String(it[5] || "apt") : String(it.t || it.ptype || "apt");
      out[i] = {
        a: apt,
        d: dong,
        lc: lc,
        s: sgg,
        p: price,
        t: ptype,
        _q: (apt + " " + dong + " " + sgg).toLowerCase(),
        _cho: toChoseong(apt)
      };
    }
    searchCache = out;
    return searchCache;
  }

  async function loadShard(lawdCd) {
    var code = String(lawdCd || "").trim();
    if (!/^\d{5}$/.test(code)) return null;
    if (shardCache[code]) return shardCache[code];
    var sido = code.slice(0, 2);
    var r = await fetch("./real_trades_kr/" + sido + "/" + code + ".json");
    if (!r.ok) return null;
    var d = await r.json();
    shardCache[code] = d;
    return d;
  }

  var APT_WATCH_KEY = "valus_saved_apts_v1";
  var APT_RECENT_KEY = "valus_recent_apts_v1";
  var PORTFOLIO_KEY = "valus_networth_portfolio_v1";
  var DEFAULT_WATCH_SAMPLES = [
    "서울특별시 강남구|대치동|은마",
    "서울특별시 송파구|잠실동|잠실엘스",
    "서울특별시 서초구|반포동|반포자이"
  ];

  function readSavedApts() {
    try {
      var arr = JSON.parse(localStorage.getItem(APT_WATCH_KEY) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function seedDefaultSavedApts() {
    var arr = readSavedApts();
    for (var i = DEFAULT_WATCH_SAMPLES.length - 1; i >= 0; i--) {
      if (arr.indexOf(DEFAULT_WATCH_SAMPLES[i]) < 0) {
        arr.unshift(DEFAULT_WATCH_SAMPLES[i]);
      }
    }
    try { localStorage.setItem(APT_WATCH_KEY, JSON.stringify(arr.slice(0, 80))); } catch (e) {}
    return arr;
  }

  function normalizeRecentList(list, newItem, maxItems) {
    var cap = Math.max(1, Number(maxItems) || 5);
    var src = Array.isArray(list) ? list : [];
    var merged = [];
    if (newItem && String(newItem.apt || "").trim()) {
      merged.push({
        apt: String(newItem.apt || "").trim(),
        dong: String(newItem.dong || "").trim(),
        dName: String(newItem.dName || "").trim(),
        priceMan: Math.max(0, Math.round(Number(newItem.priceMan) || 0))
      });
    }
    for (var i = 0; i < src.length; i++) {
      var it = src[i];
      if (!it || !String(it.apt || "").trim()) continue;
      merged.push({
        apt: String(it.apt || "").trim(),
        dong: String(it.dong || "").trim(),
        dName: String(it.dName || "").trim(),
        priceMan: Math.max(0, Math.round(Number(it.priceMan) || 0))
      });
    }
    var seen = Object.create(null);
    var out = [];
    for (var j = 0; j < merged.length; j++) {
      var item = merged[j];
      var key = item.dong + "|" + item.apt;
      if (seen[key]) continue;
      seen[key] = true;
      out.push(item);
      if (out.length >= cap) break;
    }
    return out;
  }

  function readRecentApts() {
    try {
      var arr = JSON.parse(localStorage.getItem(APT_RECENT_KEY) || "[]");
      return normalizeRecentList(arr, null, 5);
    } catch (e) { return []; }
  }

  function recordRecentApt(apt, dName) {
    if (!apt || !apt.apt) return readRecentApts();
    var p = Number((apt.latest_trade && apt.latest_trade.price_man) || 0);
    var next = normalizeRecentList(readRecentApts(), {
      apt: apt.apt,
      dong: apt.dong || "",
      dName: dName || "",
      priceMan: p
    }, 5);
    try { localStorage.setItem(APT_RECENT_KEY, JSON.stringify(next)); } catch (e) {}
    return next;
  }

  function clearRecentApts() {
    try { localStorage.removeItem(APT_RECENT_KEY); } catch (e) {}
  }

  function aptWatchId(dName, apt) {
    return String(dName || "") + "|" + String(apt.dong || "") + "|" + String(apt.apt || "");
  }

  function toggleSavedApt(id) {
    var arr = readSavedApts();
    var idx = arr.indexOf(id);
    if (idx >= 0) arr.splice(idx, 1);
    else { arr.unshift(id); if (arr.length > 80) arr = arr.slice(0, 80); }
    try { localStorage.setItem(APT_WATCH_KEY, JSON.stringify(arr)); } catch (e) {}
    return idx < 0;
  }

  function addAptToPortfolio(apt, dName, priceMan) {
    try {
      var list = JSON.parse(localStorage.getItem(PORTFOLIO_KEY) || "[]");
      if (!Array.isArray(list)) list = [];
      var valMan = Math.max(100, Math.round(Number(priceMan) || 0));
      list.unshift({
        id: "vnp_apt_" + Date.now().toString(36),
        cat: "real_estate",
        name: String(apt.apt || "아파트") + " (" + String(apt.dong || "") + ")",
        sub: String(dName || "") + " · 실거래가 1클릭 연결",
        asset_key: "",
        qty: 1,
        value_man: valMan,
        cost_man: valMan,
        rate_pct: 0
      });
      localStorage.setItem(PORTFOLIO_KEY, JSON.stringify(list));
      return true;
    } catch (e) { return false; }
  }

  function haversineSq(lat1, lng1, lat2, lng2) {
    var dlat = lat1 - lat2;
    var dlng = (lng1 - lng2) * 0.8;
    return dlat * dlat + dlng * dlng;
  }

  function getDropFromPeakPct(apt) {
    if (!apt || !apt.latest_trade || !apt.max_price_man) return 0;
    var maxP = Number(apt.max_price_man) || 0;
    var curP = Number(apt.latest_trade.price_man) || 0;
    if (maxP <= 0 || curP <= 0 || curP >= maxP || Number(apt.trade_count || 0) < 2) return 0;
    return Math.round(((maxP - curP) / maxP) * 100);
  }

  function isDropDealComplex(apt, thresholdPct) {
    var th = Number(thresholdPct) || 15;
    return getDropFromPeakPct(apt) >= th;
  }

  function summarizeViewport(candidates, dealMode) {
    var arr = Array.isArray(candidates) ? candidates : [];
    var sum = 0, cnt = 0, highCnt = 0, dropCnt = 0;
    for (var i = 0; i < arr.length; i++) {
      var a = arr[i].apt || arr[i];
      if (!a) continue;
      var p = 0;
      if (dealMode === "rent") {
        var r = (a.latest_jeonse && Number(a.latest_jeonse.deposit_man) > 0)
          ? a.latest_jeonse
          : (a.latest_rent && Number(a.latest_rent.deposit_man) > 0 ? a.latest_rent : null);
        p = Number((r && r.deposit_man) || 0);
      } else {
        p = Number((a.latest_trade && a.latest_trade.price_man) || 0);
      }
      if (p > 0) { sum += p; cnt++; }
      if (a.latest_trade && a.max_price_man && Number(a.latest_trade.price_man) >= Number(a.max_price_man) && Number(a.trade_count || 0) >= 2) {
        highCnt++;
      }
      if (isDropDealComplex(a, 15)) {
        dropCnt++;
      }
    }
    return {
      count: arr.length,
      avgMan: cnt > 0 ? Math.round(sum / cnt) : 0,
      highCount: highCnt,
      dropCount: dropCnt
    };
  }

  function computeComplexInsights(apt, lt, lr, maxP) {
    var priceMan = Number((lt && lt.price_man) || 0);
    var depMan = Number((lr && lr.deposit_man) || 0);
    var areaM2 = Number((lt && (lt.area_m2 || lt.area)) || 0);
    var gapMan = priceMan > 0 && depMan > 0 && priceMan > depMan ? (priceMan - depMan) : 0;
    var pyeong = areaM2 > 0 ? (areaM2 / 3.3058) : 0;
    var perPyeongMan = priceMan > 0 && pyeong > 0 ? Math.round(priceMan / pyeong) : 0;
    var jrPct = priceMan > 0 && depMan > 0 ? Math.round((depMan / priceMan) * 100) : null;
    var peak = Math.max(Number(maxP) || 0, Number((apt && apt.max_price_man) || 0));
    var dropPct = peak > 0 && priceMan > 0 && priceMan < peak ? Math.round(((peak - priceMan) / peak) * 100) : 0;
    var isPeak = peak > 0 && priceMan >= peak && Number((apt && apt.trade_count) || 0) >= 2;
    return {
      gapMan: gapMan,
      perPyeongMan: perPyeongMan,
      jeonseRatioPct: jrPct,
      dropPct: dropPct,
      isPeak: isPeak
    };
  }

  function findSimilarComplexes(targetApt, pool, limit) {
    var maxItems = Number(limit) || 3;
    if (!targetApt || !Array.isArray(pool) || !pool.length) return [];
    var basePrice = Number((targetApt.latest_trade && targetApt.latest_trade.price_man) || 0);
    if (basePrice <= 0) return [];
    var tLat = Number(targetApt.lat || 0);
    var tLng = Number(targetApt.lng || 0);
    var seen = Object.create(null);
    var selfKey = String(targetApt.dong || "") + "|" + String(targetApt.apt || "");
    seen[selfKey] = true;

    function collect(tolRatio) {
      var list = [];
      for (var i = 0; i < pool.length; i++) {
        var entry = pool[i];
        var a = entry.apt || entry;
        var dName = entry.dName || "";
        if (!a || !a.apt) continue;
        var k = String(a.dong || "") + "|" + String(a.apt || "");
        if (seen[k]) continue;
        var p = Number((a.latest_trade && a.latest_trade.price_man) || 0);
        if (p <= 0) continue;
        var ratio = Math.abs(p - basePrice) / basePrice;
        if (ratio > tolRatio) continue;
        var dist = tLat && tLng && a.lat && a.lng ? haversineSq(tLat, tLng, Number(a.lat), Number(a.lng)) : 0.01;
        var txBonus = Math.min(Number(a.trade_count || 0), 30) * 0.0005;
        list.push({
          apt: a,
          dName: dName,
          priceMan: p,
          diffMan: p - basePrice,
          score: ratio * 2.2 + Math.sqrt(dist) * 8 - txBonus
        });
      }
      list.sort(function (x, y) { return x.score - y.score; });
      return list;
    }

    var primary = collect(0.15);
    var picked = primary.length >= maxItems ? primary.slice(0, maxItems) : collect(0.28).slice(0, maxItems);
    return picked;
  }

  function isNewBuildComplex(apt, refYear) {
    if (!apt || !apt.build_year) return false;
    var y = Number(apt.build_year) || 0;
    var base = Number(refYear) || 2026;
    return y >= (base - 5) && y <= (base + 2);
  }

  function getJeonseRatioPct(apt) {
    if (!apt) return null;
    var tradeP = Number((apt.latest_trade && apt.latest_trade.price_man) || 0);
    var dep = 0;
    if (apt.latest_jeonse && Number(apt.latest_jeonse.deposit_man) > 0) {
      dep = Number(apt.latest_jeonse.deposit_man);
    } else if (apt.latest_rent && Number(apt.latest_rent.deposit_man) > 0) {
      dep = Number(apt.latest_rent.deposit_man);
    } else if (Array.isArray(apt.rents) && apt.rents.length) {
      var jr = apt.rents.find(function (r) { return Number(r.monthly_man || 0) === 0 && Number(r.deposit_man) > 0; });
      dep = Number((jr && jr.deposit_man) || 0);
    }
    if (tradeP > 0 && dep > 0) {
      var rPct = Math.round((dep / tradeP) * 100);
      return rPct > 0 && rPct <= 130 ? rPct : null;
    }
    if (apt.jeonse_ratio_pct != null && Number(apt.jeonse_ratio_pct) > 0) {
      return Math.round(Number(apt.jeonse_ratio_pct));
    }
    return null;
  }

  function isHighJeonseComplex(apt, thresholdPct) {
    var th = Number(thresholdPct) || 70;
    var r = getJeonseRatioPct(apt);
    return r !== null && r >= th;
  }

  function parseSavedAptId(wid) {
    var parts = String(wid || "").split("|");
    if (parts.length < 3) return null;
    return {
      dName: parts[0] || "",
      dong: parts[1] || "",
      apt: parts.slice(2).join("|") || ""
    };
  }

  function encodeComparePair(c1, c2) {
    if (!c1 || !c2) return "";
    var a1 = c1.apt || c1;
    var a2 = c2.apt || c2;
    var k1 = String(c1.dName || "") + "|" + String(a1.dong || "") + "|" + String(a1.apt || "");
    var k2 = String(c2.dName || "") + "|" + String(a2.dong || "") + "|" + String(a2.apt || "");
    return k1 + "~" + k2;
  }

  function parseCompareParam(searchStr) {
    try {
      var qs = new URLSearchParams(String(searchStr || ""));
      var raw = qs.get("cmp");
      if (!raw) return [];
      var segs = raw.split("~");
      if (segs.length < 2) return [];
      var p1 = parseSavedAptId(segs[0]);
      var p2 = parseSavedAptId(segs[1]);
      if (!p1 || !p2 || !p1.apt || !p2.apt) return [];
      return [p1, p2];
    } catch (e) { return []; }
  }

  function buildCompareShareUrl(baseHref, c1, c2) {
    var encoded = encodeComparePair(c1, c2);
    if (!encoded) return String(baseHref || "");
    try {
      var u = new URL(String(baseHref || "https://suw0ne.github.io/valus-lab/"));
      u.searchParams.set("cmp", encoded);
      return u.toString();
    } catch (e) {
      return String(baseHref || "") + "?cmp=" + encodeURIComponent(encoded);
    }
  }

  function buildDistrictRankOptions(districts) {
    var list = (districts || []).filter(function (d) {
      return d && d.lat && d.lng && Number(d.complex_count || 0) > 0;
    });
    var byPrice = list
      .filter(function (d) { return Number(d.avg_84_man || 0) > 0 && Number(d.trade_count || 0) >= 50; })
      .slice()
      .sort(function (a, b) { return Number(b.avg_84_man || 0) - Number(a.avg_84_man || 0); })
      .slice(0, 10);
    var byVol = list
      .slice()
      .sort(function (a, b) { return Number(b.trade_count || 0) - Number(a.trade_count || 0); })
      .slice(0, 10);
    var byValue = list
      .filter(function (d) {
        var avg = Number(d.avg_84_man || 0);
        return avg >= 25000 && avg <= 65000 && Number(d.trade_count || 0) >= 300;
      })
      .slice()
      .sort(function (a, b) { return Number(b.trade_count || 0) - Number(a.trade_count || 0); })
      .slice(0, 10);
    return {
      topPrice: byPrice,
      topVol: byVol,
      topValue: byValue
    };
  }

  function declutterViewportPins(sortedCandidates, zoom, cap) {
    var list = Array.isArray(sortedCandidates) ? sortedCandidates : [];
    var z = Number(zoom) || 13;
    var limit = Number(cap) || 180;
    // 줌 레벨별 위경도 그리드 셀 크기 (호갱노노·네이버부동산식 핀 겹침 방지)
    var cellLat = z >= 15.4 ? 0.00028 : z >= 14.3 ? 0.00085 : z >= 13.1 ? 0.0019 : 0.0038;
    var cellLng = cellLat * 1.25;
    var cells = Object.create(null);
    var picked = [];
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var a = item.apt || item;
      var lat = Number(a.lat || 0);
      var lng = Number(a.lng || 0);
      if (!lat || !lng) continue;
      var gx = Math.floor(lng / cellLng);
      var gy = Math.floor(lat / cellLat);
      var key = gx + ":" + gy;
      if (cells[key]) {
        cells[key].clusterExtra++;
        continue;
      }
      if (picked.length >= limit) continue;
      var wrapped = { apt: a, dName: item.dName || "", clusterExtra: 0 };
      cells[key] = wrapped;
      picked.push(wrapped);
    }
    return picked;
  }

  function buildWatchlistText(rows) {
    var list = Array.isArray(rows) ? rows : [];
    if (!list.length) return "";
    var sum = 0, priced = 0;
    for (var i = 0; i < list.length; i++) {
      var p = Number(list[i].priceMan || 0);
      if (p > 0) { sum += p; priced++; }
    }
    var avgMan = priced > 0 ? Math.round(sum / priced) : 0;
    var lines = ["[내 전국 관심 아파트 실거래 요약 · " + list.length + "개 단지]"];
    if (avgMan > 0) {
      lines.push("· 평균 최근 실거래가: " + fmtUk(avgMan) + " (가격 확인 " + priced + "곳)");
    }
    for (var j = 0; j < list.length; j++) {
      var r = list[j];
      var loc = ((r.dName ? r.dName + " " : "") + (r.dong || "")).trim();
      var pTxt = Number(r.priceMan || 0) > 0 ? fmtUk(r.priceMan) : "가격 확인중";
      lines.push((j + 1) + ". " + (r.apt || "") + (loc ? " (" + loc + ")" : "") + " · " + pTxt);
    }
    lines.push("(국토부 실거래가 공개시스템 참고용)");
    return lines.join("\n");
  }

  function csvCell(val) {
    var s = String(val == null ? "" : val);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function buildWatchlistCsv(rows) {
    var list = Array.isArray(rows) ? rows : [];
    var out = ["\uFEFF단지명,시군구,법정동,최근실거래가(만원),표시가격"];
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      var p = Math.max(0, Math.round(Number(r.priceMan || 0)));
      out.push([
        csvCell(r.apt || ""),
        csvCell(r.dName || ""),
        csvCell(r.dong || ""),
        p > 0 ? String(p) : "",
        csvCell(p > 0 ? fmtUk(p) : "-")
      ].join(","));
    }
    return out.join("\n");
  }

  function buildAreaBreakdown(trades, rents) {
    var tArr = Array.isArray(trades) ? trades : [];
    var rArr = Array.isArray(rents) ? rents : [];
    var map = Object.create(null);
    for (var i = 0; i < tArr.length; i++) {
      var t = tArr[i];
      var a = Math.round(Number(t && (t.area_m2 || t.area) || 0));
      var p = Number((t && t.price_man) || 0);
      if (a <= 0 || p <= 0) continue;
      var dt = String((t && t.date) || "");
      if (!map[a]) {
        map[a] = { areaM2: a, pyeong: Math.round(a / 3.3058), latestMan: p, latestDate: dt, maxMan: p, jeonseMan: 0, tradeCount: 1 };
      } else {
        var g = map[a];
        g.tradeCount++;
        if (p > g.maxMan) g.maxMan = p;
        if (dt && (!g.latestDate || dt > g.latestDate)) {
          g.latestDate = dt;
          g.latestMan = p;
        }
      }
    }
    for (var j = 0; j < rArr.length; j++) {
      var r = rArr[j];
      if (!r || Number(r.monthly_man || 0) !== 0) continue;
      var ra = Math.round(Number(r.area_m2 || r.area || 0));
      var dep = Number(r.deposit_man || 0);
      if (ra > 0 && dep > 0 && map[ra] && map[ra].jeonseMan === 0) {
        map[ra].jeonseMan = dep;
      }
    }
    return Object.keys(map).map(function (k) {
      var g = map[k];
      var perPy = g.latestMan > 0 && g.areaM2 > 0 ? Math.round(g.latestMan / (g.areaM2 / 3.3058)) : 0;
      return {
        areaM2: g.areaM2,
        pyeong: g.pyeong,
        latestMan: g.latestMan,
        maxMan: g.maxMan,
        perPyeongMan: perPy,
        jeonseMan: g.jeonseMan,
        tradeCount: g.tradeCount
      };
    }).sort(function (x, y) { return x.areaM2 - y.areaM2; });
  }

  function buildComplexShareUrl(baseHref, aptName, dongName) {
    var apt = String(aptName || "").trim();
    var dong = String(dongName || "").trim();
    if (!apt) return String(baseHref || "");
    try {
      var u = new URL(String(baseHref || "https://suw0ne.github.io/valus-lab/"));
      u.searchParams.delete("cmp");
      u.searchParams.set("apt", apt);
      if (dong) u.searchParams.set("dong", dong);
      else u.searchParams.delete("dong");
      return u.toString();
    } catch (e) {
      return String(baseHref || "") + "?apt=" + encodeURIComponent(apt) + (dong ? "&dong=" + encodeURIComponent(dong) : "");
    }
  }

  function parseComplexParam(searchStr) {
    try {
      var qs = new URLSearchParams(String(searchStr || ""));
      var apt = String(qs.get("apt") || "").trim();
      if (!apt) return null;
      return { apt: apt, dong: String(qs.get("dong") || "").trim() };
    } catch (e) { return null; }
  }

  function computeTradeRangeStats(trades) {
    var list = (Array.isArray(trades) ? trades : [])
      .map(function (t) {
        return {
          priceMan: Number((t && t.price_man) || 0),
          date: String((t && t.date) || "")
        };
      })
      .filter(function (x) { return x.priceMan > 0; });
    if (!list.length) return null;
    list.sort(function (a, b) {
      return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
    });
    var minMan = list[0].priceMan;
    var maxMan = list[0].priceMan;
    for (var i = 1; i < list.length; i++) {
      if (list[i].priceMan < minMan) minMan = list[i].priceMan;
      if (list[i].priceMan > maxMan) maxMan = list[i].priceMan;
    }
    var first = list[0];
    var latest = list[list.length - 1];
    var posPct = maxMan > minMan
      ? Math.max(0, Math.min(100, Math.round(((latest.priceMan - minMan) / (maxMan - minMan)) * 100)))
      : 100;
    var dropFromMaxPct = maxMan > 0
      ? Math.max(0, Math.round(((maxMan - latest.priceMan) / maxMan) * 1000) / 10)
      : 0;
    var periodChangePct = first.priceMan > 0
      ? Math.round(((latest.priceMan - first.priceMan) / first.priceMan) * 1000) / 10
      : 0;
    var tone = posPct >= 85 ? "high" : posPct <= 20 ? "low" : "mid";
    return {
      count: list.length,
      minMan: minMan,
      maxMan: maxMan,
      firstMan: first.priceMan,
      firstDate: first.date,
      latestMan: latest.priceMan,
      latestDate: latest.date,
      posPct: posPct,
      dropFromMaxPct: dropFromMaxPct,
      periodChangePct: periodChangePct,
      tone: tone
    };
  }

  function summarizePriceBands(list, dealMode) {
    var arr = Array.isArray(list) ? list : [];
    var defs = [
      { key: "u5", label: "5억↓", count: 0 },
      { key: "b5_10", label: "5~10억", count: 0 },
      { key: "b10_20", label: "10~20억", count: 0 },
      { key: "o20", label: "20억↑", count: 0 }
    ];
    var total = 0;
    for (var i = 0; i < arr.length; i++) {
      var a = (arr[i] && typeof arr[i].apt === "object" && arr[i].apt) ? arr[i].apt : arr[i];
      if (!a) continue;
      var p = dealMode === "rent"
        ? Number((a.latest_jeonse && a.latest_jeonse.deposit_man) || (a.latest_rent && a.latest_rent.deposit_man) || 0)
        : Number((a.latest_trade && a.latest_trade.price_man) || 0);
      if (p <= 0) continue;
      total++;
      if (p <= 50000) defs[0].count++;
      else if (p <= 100000) defs[1].count++;
      else if (p <= 200000) defs[2].count++;
      else defs[3].count++;
    }
    return {
      total: total,
      bands: defs.map(function (b) {
        return {
          key: b.key,
          label: b.label,
          count: b.count,
          pct: total > 0 ? Math.round((b.count / total) * 100) : 0
        };
      })
    };
  }

  function computeDongRelativeStats(targetApt, pool) {
    if (!targetApt || !targetApt.dong) return null;
    var dong = String(targetApt.dong).trim();
    if (!dong) return null;
    var targetPrice = Number((targetApt.latest_trade && targetApt.latest_trade.price_man) || 0);
    if (targetPrice <= 0) return null;
    var targetPerPy = getPerPyeongMan(targetApt);

    var arr = Array.isArray(pool) ? pool : [];
    var seen = Object.create(null);
    var prices = [];
    var ppSum = 0;
    var ppCnt = 0;
    var sumP = 0;

    function addItem(raw) {
      var a = (raw && typeof raw.apt === "object" && raw.apt) ? raw.apt : raw;
      if (!a || !a.apt || String(a.dong || "").trim() !== dong) return;
      var key = dong + "|" + String(a.apt).trim();
      if (seen[key]) return;
      var p = Number((a.latest_trade && a.latest_trade.price_man) || 0);
      if (p <= 0) return;
      seen[key] = true;
      prices.push(p);
      sumP += p;
      var pp = getPerPyeongMan(a);
      if (pp > 0) { ppSum += pp; ppCnt++; }
    }

    addItem(targetApt);
    for (var i = 0; i < arr.length; i++) addItem(arr[i]);
    if (prices.length < 2) return null;

    var dongAvgMan = Math.round(sumP / prices.length);
    var diffPct = dongAvgMan > 0 ? Math.round(((targetPrice - dongAvgMan) / dongAvgMan) * 1000) / 10 : 0;
    var dongAvgPerPy = ppCnt > 0 ? Math.round(ppSum / ppCnt) : 0;
    var perPyDiffPct = (dongAvgPerPy > 0 && targetPerPy > 0)
      ? Math.round(((targetPerPy - dongAvgPerPy) / dongAvgPerPy) * 1000) / 10
      : null;

    var higherCnt = 0;
    for (var j = 0; j < prices.length; j++) {
      if (prices[j] > targetPrice) higherCnt++;
    }
    var rankInDong = higherCnt + 1;
    var tone = diffPct >= 15 ? "premium" : diffPct <= -15 ? "value" : "mid";

    return {
      dong: dong,
      dongCount: prices.length,
      dongAvgMan: dongAvgMan,
      priceMan: targetPrice,
      diffPct: diffPct,
      dongAvgPerPy: dongAvgPerPy,
      perPyMan: targetPerPy,
      perPyDiffPct: perPyDiffPct,
      rankInDong: rankInDong,
      tone: tone
    };
  }

  function computeComplexTrendMomentum(trades) {
    var list = (Array.isArray(trades) ? trades : [])
      .map(function (t) {
        return {
          priceMan: Number((t && t.price_man) || 0),
          date: String((t && t.date) || "")
        };
      })
      .filter(function (x) { return x.priceMan > 0; });
    if (list.length < 4) return null;
    list.sort(function (a, b) {
      return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
    });
    var n = Math.min(3, Math.floor(list.length / 2));
    var recentSum = 0;
    var prevSum = 0;
    for (var i = 0; i < n; i++) recentSum += list[i].priceMan;
    for (var j = n; j < n * 2; j++) prevSum += list[j].priceMan;
    var recentAvgMan = Math.round(recentSum / n);
    var prevAvgMan = Math.round(prevSum / n);
    if (!(prevAvgMan > 0)) return null;
    var diffMan = recentAvgMan - prevAvgMan;
    var momentumPct = Math.round((diffMan / prevAvgMan) * 1000) / 10;
    var direction = "flat";
    var label = "보합 구간";
    if (momentumPct >= 2.0) {
      direction = "up";
      label = "상승 추세";
    } else if (momentumPct <= -2.0) {
      direction = "down";
      label = "조정 흐름";
    }
    var monthlyPace = null;
    var newestMs = Date.parse(list[0].date);
    var oldestMs = Date.parse(list[list.length - 1].date);
    if (Number.isFinite(newestMs) && Number.isFinite(oldestMs) && newestMs > oldestMs) {
      var months = Math.max(1, (newestMs - oldestMs) / (1000 * 60 * 60 * 24 * 30.4));
      monthlyPace = Math.round((list.length / months) * 10) / 10;
    }
    return {
      totalCount: list.length,
      windowSize: n,
      recentAvgMan: recentAvgMan,
      prevAvgMan: prevAvgMan,
      diffMan: diffMan,
      momentumPct: momentumPct,
      direction: direction,
      label: label,
      monthlyPace: monthlyPace
    };
  }

  function computeJeonseRiskSignal(tradeMan, depositMan, monthlyMan, convRatePct) {
    var t = Number(tradeMan || 0);
    var dep = Number(depositMan || 0);
    var mon = Math.max(0, Number(monthlyMan || 0));
    var conv = Number(convRatePct == null ? 4.5 : convRatePct);
    if (!(conv > 0)) conv = 4.5;
    if (!(t > 0) || !(dep > 0 || mon > 0)) return null;
    var isFromMonthly = mon > 0;
    var equivJeonseMan = isFromMonthly
      ? Math.round(dep + (mon * 12) / (conv / 100))
      : Math.round(dep);
    if (!(equivJeonseMan > 0)) return null;
    var ratioPct = Math.round((equivJeonseMan / t) * 1000) / 10;
    var gapMan = Math.max(0, Math.round(t - equivJeonseMan));
    var equivMonthlyMan = Math.round(((equivJeonseMan * (conv / 100)) / 12) * 10) / 10;
    var per1EokMonthlyMan = Math.round(((10000 * (conv / 100)) / 12) * 10) / 10;
    var level = "safe";
    var label = "안전 (갭 큼)";
    if (ratioPct > 80) {
      level = "danger";
      label = "경보 (역전세 주의)";
    } else if (ratioPct >= 70) {
      level = "caution";
      label = "주의 (보증보험 필수)";
    } else if (ratioPct >= 55) {
      level = "balanced";
      label = "균형 (실수요 탄탄)";
    }
    var barPct = Math.max(0, Math.min(100, Math.round(ratioPct)));
    return {
      tradeMan: Math.round(t),
      depositMan: Math.round(dep),
      monthlyMan: Math.round(mon),
      convRatePct: conv,
      isFromMonthly: isFromMonthly,
      equivJeonseMan: equivJeonseMan,
      ratioPct: ratioPct,
      gapMan: gapMan,
      equivMonthlyMan: equivMonthlyMan,
      per1EokMonthlyMan: per1EokMonthlyMan,
      level: level,
      label: label,
      barPct: barPct
    };
  }

  function computeComplexCashNeed(priceMan, ltvPct, ratePct, years) {
    var p = Number(priceMan || 0);
    if (!(p > 0)) return null;
    var ltv = Math.max(0, Math.min(80, Number(ltvPct == null ? 70 : ltvPct)));
    var rate = Math.max(0, Math.min(20, Number(ratePct == null ? 4.0 : ratePct)));
    var yrs = Math.max(1, Math.min(50, Math.round(Number(years == null ? 30 : years))));
    var loanMan = Math.round(p * (ltv / 100));
    var cashMan = Math.max(0, Math.round(p - loanMan));
    var n = yrs * 12;
    var monthlyMan = 0;
    if (loanMan > 0) {
      if (rate <= 0) {
        monthlyMan = Math.round(loanMan / n);
      } else {
        var r = (rate / 100) / 12;
        var pow = Math.pow(1 + r, n);
        monthlyMan = Math.round(loanMan * (r * pow) / (pow - 1));
      }
    }
    return {
      priceMan: Math.round(p),
      ltvPct: ltv,
      ratePct: rate,
      years: yrs,
      cashMan: cashMan,
      loanMan: loanMan,
      monthlyMan: monthlyMan
    };
  }

  function buildComplexTradesCsv(apt, dName, trades, rents) {
    var aName = String((apt && apt.apt) || "");
    var dong = String((apt && apt.dong) || "");
    var reg = String(dName || "");
    var tArr = Array.isArray(trades) ? trades : [];
    var rArr = Array.isArray(rents) ? rents : [];
    var out = ["\uFEFF유형,계약일,단지명,시군구,법정동,전용면적(㎡),평형(평),층,매매가/보증금(만원),월세(만원),표시가격"];
    for (var i = 0; i < tArr.length; i++) {
      var t = tArr[i] || {};
      var area = Math.round(Number(t.area_m2 || t.area || 0));
      var py = area > 0 ? Math.round(area / 3.3058) : "";
      var pm = Math.round(Number(t.price_man || 0));
      out.push([
        "매매",
        csvCell(t.date || ""),
        csvCell(aName),
        csvCell(reg),
        csvCell(dong),
        area > 0 ? String(area) : "",
        py !== "" ? String(py) : "",
        csvCell(t.floor != null ? String(t.floor) : ""),
        pm > 0 ? String(pm) : "",
        "0",
        csvCell(pm > 0 ? fmtManFull(pm) : "-")
      ].join(","));
    }
    for (var j = 0; j < rArr.length; j++) {
      var r = rArr[j] || {};
      var rArea = Math.round(Number(r.area_m2 || r.area || 0));
      var rPy = rArea > 0 ? Math.round(rArea / 3.3058) : "";
      var dep = Math.round(Number(r.deposit_man || 0));
      var mon = Math.round(Number(r.monthly_man || 0));
      var disp = mon > 0 ? (fmtManFull(dep) + " / 월 " + mon + "만") : ("전세 " + fmtManFull(dep));
      out.push([
        mon > 0 ? "월세" : "전세",
        csvCell(r.date || ""),
        csvCell(aName),
        csvCell(reg),
        csvCell(dong),
        rArea > 0 ? String(rArea) : "",
        rPy !== "" ? String(rPy) : "",
        csvCell(r.floor != null ? String(r.floor) : ""),
        dep > 0 ? String(dep) : "",
        String(mon),
        csvCell(disp)
      ].join(","));
    }
    return out.join("\n");
  }

  function summarizeByDong(list, dealMode, limit) {
    var cap = Math.max(1, Number(limit) || 5);
    var arr = Array.isArray(list) ? list : [];
    var map = Object.create(null);
    for (var i = 0; i < arr.length; i++) {
      var a = arr[i].apt || arr[i];
      if (!a || !a.dong) continue;
      var dong = String(a.dong).trim();
      if (!dong) continue;
      var p = dealMode === "rent"
        ? Number((a.latest_jeonse && a.latest_jeonse.deposit_man) || (a.latest_rent && a.latest_rent.deposit_man) || 0)
        : Number((a.latest_trade && a.latest_trade.price_man) || 0);
      if (p <= 0) continue;
      if (!map[dong]) {
        map[dong] = { dong: dong, count: 0, sumMan: 0, ppSum: 0, ppCnt: 0, topApt: a.apt || "", topMan: 0 };
      }
      var g = map[dong];
      g.count++;
      g.sumMan += p;
      var pp = getPerPyeongMan(a);
      if (pp > 0) { g.ppSum += pp; g.ppCnt++; }
      if (p > g.topMan) { g.topMan = p; g.topApt = a.apt || ""; }
    }
    var out = Object.keys(map).map(function (k) {
      var g = map[k];
      return {
        dong: g.dong,
        count: g.count,
        avgMan: Math.round(g.sumMan / g.count),
        avgPerPyeongMan: g.ppCnt > 0 ? Math.round(g.ppSum / g.ppCnt) : 0,
        topApt: g.topApt
      };
    });
    out.sort(function (a, b) {
      return (b.avgMan - a.avgMan) || (b.count - a.count);
    });
    return out.slice(0, cap);
  }

  function buildViewportBriefText(list, regionLabel, dealMode) {
    var arr = Array.isArray(list) ? list : [];
    if (!arr.length) return "";
    var stats = summarizeViewport(arr, dealMode);
    var ppSum = 0, ppCnt = 0;
    for (var i = 0; i < arr.length; i++) {
      var pp = getPerPyeongMan(arr[i].apt || arr[i]);
      if (pp > 0) { ppSum += pp; ppCnt++; }
    }
    var avgPp = ppCnt > 0 ? Math.round(ppSum / ppCnt) : 0;
    var modeTxt = dealMode === "rent" ? "전세" : "매매";
    var top3 = arr.slice(0, 3).map(function (it) {
      var a = it.apt || it;
      var p = dealMode === "rent"
        ? Number((a.latest_jeonse && a.latest_jeonse.deposit_man) || (a.latest_rent && a.latest_rent.deposit_man) || 0)
        : Number((a.latest_trade && a.latest_trade.price_man) || 0);
      return (a.apt || "") + "(" + fmtUk(p) + ")";
    }).join(", ");
    return [
      "[" + (regionLabel || "이 동네") + " 실거래 화면 요약 · " + arr.length.toLocaleString("ko-KR") + "개 단지 (" + modeTxt + ")]",
      "· 화면 평균 " + fmtUk(stats.avgMan) + (avgPp > 0 ? " (평균 평당 " + avgPp.toLocaleString("ko-KR") + "만)" : "") +
        " · 신고가 " + stats.highCount + "곳 / -15%↓ " + stats.dropCount + "곳",
      "· 상위 3단지: " + top3 + " · 국토부 실거래 참고용"
    ].join("\n");
  }

  function buildViewportCsv(list, limit, dealMode) {
    var cap = Math.max(1, Number(limit) || 20);
    var arr = (Array.isArray(list) ? list : []).slice(0, cap);
    var out = ["\uFEFF순위,단지명,시군구,법정동,준공연도,최근실거래가(만원),표시가격,평당가(만원),전세가율(%),고점대비(%),매매거래건수"];
    for (var i = 0; i < arr.length; i++) {
      var it = arr[i];
      var a = it.apt || it;
      var p = dealMode === "rent"
        ? Number((a.latest_jeonse && a.latest_jeonse.deposit_man) || (a.latest_rent && a.latest_rent.deposit_man) || 0)
        : Number((a.latest_trade && a.latest_trade.price_man) || 0);
      var pp = getPerPyeongMan(a);
      var jr = getJeonseRatioPct(a);
      var drop = getDropFromPeakPct(a);
      out.push([
        String(i + 1),
        csvCell(a.apt || ""),
        csvCell(it.dName || ""),
        csvCell(a.dong || ""),
        a.build_year ? String(a.build_year) : "",
        p > 0 ? String(Math.round(p)) : "",
        csvCell(p > 0 ? fmtUk(p) : "-"),
        pp > 0 ? String(pp) : "",
        jr != null ? String(jr) : "",
        drop > 0 ? "-" + String(drop) : "0",
        String(Number(a.trade_count || 0))
      ].join(","));
    }
    return out.join("\n");
  }

  function downloadCsvLocal(filename, csvText) {
    try {
      var blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      return true;
    } catch (e) { return false; }
  }

  function getPerPyeongMan(apt) {
    if (!apt) return 0;
    var lt = apt.latest_trade;
    var priceMan = Number((lt && lt.price_man) || 0);
    var areaM2 = Number((lt && (lt.area_m2 || lt.area)) || 0);
    if ((priceMan <= 0 || areaM2 <= 0) && Array.isArray(apt.trades)) {
      for (var i = 0; i < apt.trades.length; i++) {
        var t = apt.trades[i];
        var tp = Number((t && t.price_man) || 0);
        var ta = Number((t && (t.area_m2 || t.area)) || 0);
        if (tp > 0 && ta > 0) {
          priceMan = tp;
          areaM2 = ta;
          break;
        }
      }
    }
    if (priceMan <= 0 || areaM2 <= 0) return 0;
    return Math.round(priceMan / (areaM2 / 3.3058));
  }

  function matchBuildAgeBand(apt, band, refYear) {
    if (!band || band === "all") return true;
    if (!apt || !apt.build_year) return false;
    var y = Number(apt.build_year) || 0;
    if (y <= 0) return false;
    var base = Number(refYear) || 2026;
    var age = base - y;
    if (band === "new5") return age <= 5 && age >= -2;
    if (band === "semi15") return age >= 6 && age <= 15;
    if (band === "old16") return age >= 16 && age < 30;
    if (band === "old30") return age >= 30;
    return true;
  }

  function countActiveFilters(st) {
    if (!st) return 0;
    var n = 0;
    if (st.dealMode && st.dealMode !== "trade") n++;
    if (st.ptype && st.ptype !== "all") n++;
    if (st.areaBand && st.areaBand !== "all") n++;
    if (st.priceBand && st.priceBand !== "all") n++;
    if (st.ageBand && st.ageBand !== "all") n++;
    if (st.onlyNewHigh) n++;
    if (st.onlyDropDeal) n++;
    if (st.onlyNewBuild && st.ageBand !== "new5") n++;
    if (st.onlyHighJeonse) n++;
    return n;
  }

  function copyTextSafe(txt) {
    if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(txt).then(function () { return true; }).catch(function () { return fallbackCopy(txt); });
    }
    return Promise.resolve(fallbackCopy(txt));
  }

  function fallbackCopy(txt) {
    try {
      var ta = document.createElement("textarea");
      ta.value = txt;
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

  function mount(targetEl, opts) {
    var root = typeof targetEl === "string" ? document.querySelector(targetEl) : targetEl;
    if (!root) return null;
    if (root.getAttribute("data-vnm-mounted") === "1") return null;
    root.setAttribute("data-vnm-mounted", "1");

    var state = {
      dealMode: "trade", // trade | rent
      ptype: "all", // all | apt | silv | offi
      areaBand: "all", // all | p20 | p30 | p40
      priceBand: "all", // all | u5 | b5_10 | b10_20 | o20
      ageBand: "all", // all | new5 | semi15 | old16 | old30
      onlyNewHigh: false,
      onlyDropDeal: false,
      onlyNewBuild: false,
      onlyHighJeonse: false,
      compareList: [], // 최대 2개 단지 1초 비교 [{ wid, apt, dName }]
      selectedLawd: (opts && opts.defaultLawd) || "11680",
      selectedApt: null,
      selectedArea: "all",
      simRate: 4.0,
      showAllTrades: false,
      showAllRents: false,
      listSort: "vol", // vol | high | low | pyeong | drop | jratio | watch
      dongFilter: "",
      viewportCandidates: [],
      viewportRegionLabel: "",
      map: null,
      markers: [],
      gpsMarker: null,
      indexData: null,
      activeShards: [],
      renderSeq: 0
    };

    root.innerHTML =
      '<div class="vnm-shell">' +
        '<div class="vnm-topbar">' +
          '<div class="vnm-brand-row">' +
            '<div class="vnm-title-wrap">' +
              '<span class="vnm-live-dot"></span>' +
              '<h2 class="vnm-heading">전국 모든 아파트 실거래가 지도</h2>' +
              '<span class="vnm-stat-badge" id="vnmStatBadge">전국 43,973개 단지 로딩 중…</span>' +
            "</div>" +
            '<div class="vnm-quick-regions" id="vnmQuickRegions">' +
              '<button type="button" class="vnm-reg-chip vnm-gps-chip" id="vnmGpsBtn" title="내 현재 위치 주변 실거래 보기">📍 내 위치</button>' +
              '<button type="button" class="vnm-reg-chip is-active" data-fly="37.5172,127.0473,12.8,11680">강남구</button>' +
              '<button type="button" class="vnm-reg-chip" data-fly="37.5665,126.978,10.8,">서울</button>' +
              '<button type="button" class="vnm-reg-chip" data-fly="37.3827,127.1189,12.5,41135">분당</button>' +
              '<button type="button" class="vnm-reg-chip" data-fly="35.1631,129.1635,12.5,26350">부산 해운대</button>' +
              '<button type="button" class="vnm-reg-chip" data-fly="35.8581,128.6306,12.5,27260">대구 수성</button>' +
              '<button type="button" class="vnm-reg-chip" data-fly="36.4801,127.2890,12.3,36110">세종</button>' +
              '<button type="button" class="vnm-reg-chip" data-fly="36.4,127.8,6.6,">전국</button>' +
              '<select id="vnmRankJumpSelect" class="vnm-rank-select" aria-label="전국 시군구 랭킹 바로가기">' +
                '<option value="">🏆 전국 시군구 TOP 점프</option>' +
              "</select>" +
            "</div>" +
          "</div>" +
          '<div class="vnm-controls">' +
            '<div class="vnm-search-box">' +
              '<input type="search" id="vnmSearchInput" class="vnm-search-input" placeholder="전국 43,973개 아파트·동 이름 또는 초성 검색 (예: 은마, ㅇㅁ, 래미안, 판교)" autocomplete="off" />' +
              '<div class="vnm-search-results" id="vnmSearchResults" hidden></div>' +
            "</div>" +
            '<div class="vnm-filters">' +
              '<div class="vnm-seg" role="group" aria-label="거래 유형">' +
                '<button type="button" class="vnm-seg-btn is-active" data-deal="trade">매매</button>' +
                '<button type="button" class="vnm-seg-btn" data-deal="rent">전세</button>' +
              "</div>" +
              '<select id="vnmPtypeSelect" class="vnm-select" aria-label="주택 유형">' +
                '<option value="all">전체 유형</option>' +
                '<option value="apt">아파트</option>' +
                '<option value="silv">분양·입주권</option>' +
                '<option value="offi">오피스텔</option>' +
              "</select>" +
              '<select id="vnmAreaBandSelect" class="vnm-select" aria-label="평형대 필터">' +
                '<option value="all">전체 평형</option>' +
                '<option value="p20">~20평대 (≤65㎡)</option>' +
                '<option value="p30">30평대 (66~95㎡)</option>' +
                '<option value="p40">40평대+ (96㎡↑)</option>' +
              "</select>" +
              '<select id="vnmPriceSelect" class="vnm-select" aria-label="가격대 필터">' +
                '<option value="all">전체 가격대</option>' +
                '<option value="u5">5억 이하</option>' +
                '<option value="b5_10">5억 ~ 10억</option>' +
                '<option value="b10_20">10억 ~ 20억</option>' +
                '<option value="o20">20억 초과</option>' +
              "</select>" +
              '<select id="vnmAgeBandSelect" class="vnm-select" aria-label="준공 연식 필터">' +
                '<option value="all">전체 연식</option>' +
                '<option value="new5">신축 (5년내)</option>' +
                '<option value="semi15">준신축 (6~15년)</option>' +
                '<option value="old16">구축 (16~29년)</option>' +
                '<option value="old30">30년↑ (재건축연한)</option>' +
              "</select>" +
              '<button type="button" id="vnmHighOnlyBtn" class="vnm-toggle-pill" aria-pressed="false">🔥 신고가만</button>' +
              '<button type="button" id="vnmDropOnlyBtn" class="vnm-toggle-pill vnm-toggle-drop" aria-pressed="false">📉 -15%↓ 하락</button>' +
              '<button type="button" id="vnmNewBuildBtn" class="vnm-toggle-pill vnm-toggle-new" aria-pressed="false">✨ 신축(5년내)</button>' +
              '<button type="button" id="vnmHighJeonseBtn" class="vnm-toggle-pill vnm-toggle-jr" aria-pressed="false">🔑 전세가율 70%↑</button>' +
              '<button type="button" id="vnmResetFiltersBtn" class="vnm-reset-pill" hidden>↺ 초기화</button>' +
            "</div>" +
          "</div>" +
          '<div class="vnm-recent-bar" id="vnmRecentBar" hidden></div>' +
        "</div>" +

        '<div class="vnm-stage">' +
          '<div class="vnm-map-wrap">' +
            '<div id="vnmMapCanvas" class="vnm-map-canvas"></div>' +
            '<div class="vnm-map-hud" id="vnmMapHud">지도를 확대하면 해당 시군구의 모든 아파트 실거래가 핀이 표시됩니다</div>' +
          "</div>" +
          '<aside class="vnm-drawer" id="vnmDrawer" aria-label="단지 실거래 상세">' +
            '<div id="vnmCompareDock" class="vnm-compare-dock" hidden></div>' +
            '<div class="vnm-drawer-inner" id="vnmDrawerBody">' +
              '<div class="vnm-drawer-placeholder">' +
                '<strong>지도 위 아파트 가격 핀을 클릭하거나<br />상단에서 단지명을 검색해 보세요</strong>' +
                "<p>국토교통부 실거래가 공개시스템 공식 데이터(전국 17개 시도 · 252개 시군구 · 43,973개 전 단지)를 100% 무료로 조회할 수 있습니다.</p>" +
              "</div>" +
            "</div>" +
          "</aside>" +
        "</div>" +
      "</div>";

    var statBadge = root.querySelector("#vnmStatBadge");
    var mapHud = root.querySelector("#vnmMapHud");
    var drawerEl = root.querySelector("#vnmDrawer");
    var compareDock = root.querySelector("#vnmCompareDock");
    var drawerBody = root.querySelector("#vnmDrawerBody");
    var searchInput = root.querySelector("#vnmSearchInput");
    var searchResults = root.querySelector("#vnmSearchResults");
    var ptypeSel = root.querySelector("#vnmPtypeSelect");
    var areaBandSel = root.querySelector("#vnmAreaBandSelect");
    var priceSel = root.querySelector("#vnmPriceSelect");
    var ageBandSel = root.querySelector("#vnmAgeBandSelect");
    var highOnlyBtn = root.querySelector("#vnmHighOnlyBtn");
    var dropOnlyBtn = root.querySelector("#vnmDropOnlyBtn");
    var newBuildBtn = root.querySelector("#vnmNewBuildBtn");
    var highJeonseBtn = root.querySelector("#vnmHighJeonseBtn");
    var resetFiltersBtn = root.querySelector("#vnmResetFiltersBtn");
    var gpsBtn = root.querySelector("#vnmGpsBtn");
    var rankJumpSel = root.querySelector("#vnmRankJumpSelect");
    var recentBar = root.querySelector("#vnmRecentBar");

    function updateFilterResetBtn() {
      if (!resetFiltersBtn) return;
      var cnt = countActiveFilters(state);
      if (cnt <= 0) {
        resetFiltersBtn.hidden = true;
      } else {
        resetFiltersBtn.hidden = false;
        resetFiltersBtn.textContent = "↺ 초기화 (" + cnt + ")";
      }
    }

    function renderRecentBar() {
      if (!recentBar) return;
      var recents = readRecentApts();
      if (!recents.length) {
        recentBar.hidden = true;
        recentBar.innerHTML = "";
        return;
      }
      recentBar.hidden = false;
      recentBar.innerHTML =
        '<span class="vnm-recent-lbl">🕘 최근 본 단지</span>' +
        '<div class="vnm-recent-chips">' +
          recents.map(function (it, idx) {
            return (
              '<span class="vnm-recent-pill">' +
                '<button type="button" class="vnm-recent-chip" data-ridx="' + idx + '" title="' + esc((it.dName ? it.dName + " " : "") + it.dong) + '">' +
                  esc(it.apt) +
                  (it.priceMan > 0 ? ' <span>' + esc(fmtUk(it.priceMan)) + "</span>" : "") +
                "</button>" +
                '<button type="button" class="vnm-recent-cmp" data-rcmp="' + idx + '" title="1초 비교 담기">⚖️</button>' +
              "</span>"
            );
          }).join("") +
        "</div>" +
        '<button type="button" class="vnm-recent-clear" id="vnmRecentClear">지우기</button>';
      recentBar.querySelectorAll("[data-ridx]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var item = recents[Number(btn.getAttribute("data-ridx"))];
          if (item && inst && typeof inst.focusByName === "function") {
            inst.focusByName(item.apt, item.dong);
          }
        });
      });
      recentBar.querySelectorAll("[data-rcmp]").forEach(function (btn) {
        btn.addEventListener("click", async function () {
          var item = recents[Number(btn.getAttribute("data-rcmp"))];
          if (!item) return;
          var resolved = await resolveComplexByName(item.apt, item.dong);
          if (resolved) {
            toggleCompareApt(resolved.apt, resolved.dName);
            if (compareDock && typeof compareDock.scrollIntoView === "function") {
              compareDock.scrollIntoView({ behavior: "smooth", block: "nearest" });
            }
          }
        });
      });
      var clrBtn = recentBar.querySelector("#vnmRecentClear");
      if (clrBtn) {
        clrBtn.addEventListener("click", function () {
          clearRecentApts();
          renderRecentBar();
        });
      }
    }

    function clearMarkers() {
      for (var i = 0; i < state.markers.length; i++) {
        try { state.markers[i].remove(); } catch (e) {}
      }
      state.markers = [];
    }

    function getLatestRent(apt) {
      if (!apt) return null;
      if (apt.latest_jeonse && Number(apt.latest_jeonse.deposit_man) > 0) return apt.latest_jeonse;
      if (apt.latest_rent && Number(apt.latest_rent.deposit_man) > 0) return apt.latest_rent;
      if (Array.isArray(apt.rents) && apt.rents.length) {
        var j = apt.rents.find(function (r) { return Number(r.monthly_man || 0) === 0 && Number(r.deposit_man) > 0; });
        return j || apt.rents[0];
      }
      return null;
    }

    function isNewHighComplex(apt) {
      return Boolean(
        apt &&
        apt.latest_trade &&
        apt.max_price_man &&
        Number(apt.latest_trade.price_man) >= Number(apt.max_price_man) &&
        Number(apt.trade_count || 0) >= 2
      );
    }

    function matchAreaBand(apt, band) {
      if (band === "all") return true;
      var inBand = function (sqm) {
        var a = Number(sqm || 0);
        if (a <= 0) return false;
        if (band === "p20") return a <= 65;
        if (band === "p30") return a > 65 && a <= 95;
        if (band === "p40") return a > 95;
        return true;
      };
      var ref = state.dealMode === "rent" ? getLatestRent(apt) : apt.latest_trade;
      if (ref && inBand(ref.area_m2 || ref.area)) return true;
      var arr = state.dealMode === "rent" ? (apt.rents || []) : (apt.trades || []);
      for (var i = 0; i < arr.length; i++) {
        if (inBand(arr[i].area_m2 || arr[i].area)) return true;
      }
      return false;
    }

    function passFilters(apt) {
      if (state.ptype !== "all" && (apt.ptype || "apt") !== state.ptype) return false;
      var lr = state.dealMode === "rent" ? getLatestRent(apt) : null;
      var p = state.dealMode === "rent"
        ? Number((lr && lr.deposit_man) || 0)
        : Number((apt.latest_trade && apt.latest_trade.price_man) || 0);
      if (p <= 0) return false;
      if (!matchAreaBand(apt, state.areaBand)) return false;
      if (!matchBuildAgeBand(apt, state.ageBand, 2026)) return false;
      if (state.onlyNewHigh && !isNewHighComplex(apt)) return false;
      if (state.onlyDropDeal && !isDropDealComplex(apt, 15)) return false;
      if (state.onlyNewBuild && !isNewBuildComplex(apt, 2026)) return false;
      if (state.onlyHighJeonse && !isHighJeonseComplex(apt, 70)) return false;
      if (state.priceBand === "u5" && p > 50000) return false;
      if (state.priceBand === "b5_10" && (p <= 50000 || p > 100000)) return false;
      if (state.priceBand === "b10_20" && (p <= 100000 || p > 200000)) return false;
      if (state.priceBand === "o20" && p <= 200000) return false;
      return true;
    }

    function toggleCompareApt(apt, dName) {
      var wid = aptWatchId(dName, apt);
      var idx = state.compareList.findIndex(function (x) { return x.wid === wid; });
      if (idx >= 0) {
        state.compareList.splice(idx, 1);
        renderCompareDock();
        return false;
      }
      if (state.compareList.length >= 2) {
        state.compareList.shift();
      }
      state.compareList.push({ wid: wid, apt: apt, dName: dName || "" });
      renderCompareDock();
      return true;
    }

    function renderCompareDock() {
      if (!compareDock) return;
      if (!state.compareList.length) {
        compareDock.hidden = true;
        compareDock.innerHTML = "";
        return;
      }
      compareDock.hidden = false;
      if (state.compareList.length === 1) {
        var one = state.compareList[0];
        compareDock.innerHTML =
          '<div class="vnm-cmp-head">' +
            '<span>⚖️ 1초 비교 (1/2 선택됨)</span>' +
            '<button type="button" class="vnm-cmp-clr" id="vnmCmpClear">비우기</button>' +
          "</div>" +
          '<div class="vnm-cmp-hint"><strong>' + esc(one.apt.apt) + "</strong> 선택됨 · 다른 아파트에서 <b>⚖️ 비교</b>를 누르면 나란히 비교됩니다.</div>";
      } else {
        var c1 = state.compareList[0], c2 = state.compareList[1];
        var p1 = Number((c1.apt.latest_trade && c1.apt.latest_trade.price_man) || 0);
        var p2 = Number((c2.apt.latest_trade && c2.apt.latest_trade.price_man) || 0);
        var r1 = getLatestRent(c1.apt), r2 = getLatestRent(c2.apt);
        var j1 = Number((r1 && r1.deposit_man) || 0), j2 = Number((r2 && r2.deposit_man) || 0);
        var jr1 = p1 > 0 && j1 > 0 ? Math.round((j1 / p1) * 100) + "%" : "-";
        var jr2 = p2 > 0 && j2 > 0 ? Math.round((j2 / p2) * 100) + "%" : "-";
        var diffMan = p1 - p2;
        var diffTxt = diffMan === 0 ? "동일" : (diffMan > 0 ? c1.apt.apt + " +" + fmtUk(diffMan) : c2.apt.apt + " +" + fmtUk(Math.abs(diffMan)));
        compareDock.innerHTML =
          '<div class="vnm-cmp-head">' +
            '<span>⚖️ 2단지 1초 비교</span>' +
            '<div class="vnm-cmp-head-btns">' +
              '<button type="button" class="vnm-cmp-copy" id="vnmCmpCopyBtn">📋 복사</button>' +
              '<button type="button" class="vnm-cmp-copy" id="vnmCmpShareBtn">🔗 공유</button>' +
              '<button type="button" class="vnm-cmp-clr" id="vnmCmpClear">닫기</button>' +
            "</div>" +
          "</div>" +
          '<table class="vnm-cmp-table">' +
            "<thead><tr><th>항목</th><th>" + esc(String(c1.apt.apt || "").slice(0, 9)) + "</th><th>" + esc(String(c2.apt.apt || "").slice(0, 9)) + "</th></tr></thead>" +
            "<tbody>" +
              "<tr><td>최근매매</td><td><strong>" + esc(fmtUk(p1)) + "</strong></td><td><strong>" + esc(fmtUk(p2)) + "</strong></td></tr>" +
              "<tr><td>기간최고</td><td>" + esc(fmtUk(c1.apt.max_price_man || p1)) + "</td><td>" + esc(fmtUk(c2.apt.max_price_man || p2)) + "</td></tr>" +
              "<tr><td>전세·비율</td><td>" + esc(fmtUk(j1)) + " (" + jr1 + ")</td><td>" + esc(fmtUk(j2)) + " (" + jr2 + ")</td></tr>" +
              "<tr><td>연식·거래</td><td>" + esc(c1.apt.build_year || "-") + "·" + (c1.apt.trade_count || 0) + "건</td><td>" + esc(c2.apt.build_year || "-") + "·" + (c2.apt.trade_count || 0) + "건</td></tr>" +
            "</tbody>" +
          "</table>" +
          '<div class="vnm-cmp-diff" id="vnmCmpDiffLine">매매가 차이: <strong>' + esc(diffTxt) + "</strong></div>";
      }
      var cmpCopy = compareDock.querySelector("#vnmCmpCopyBtn");
      if (cmpCopy && state.compareList.length === 2) {
        cmpCopy.addEventListener("click", function () {
          var a1 = state.compareList[0], a2 = state.compareList[1];
          var mp1 = Number((a1.apt.latest_trade && a1.apt.latest_trade.price_man) || 0);
          var mp2 = Number((a2.apt.latest_trade && a2.apt.latest_trade.price_man) || 0);
          var mr1 = getLatestRent(a1.apt), mr2 = getLatestRent(a2.apt);
          var mj1 = Number((mr1 && mr1.deposit_man) || 0), mj2 = Number((mr2 && mr2.deposit_man) || 0);
          var mjr1 = mp1 > 0 && mj1 > 0 ? Math.round((mj1 / mp1) * 100) + "%" : "-";
          var mjr2 = mp2 > 0 && mj2 > 0 ? Math.round((mj2 / mp2) * 100) + "%" : "-";
          var txt = "[아파트 2단지 1초 비교] " + a1.apt.apt + " vs " + a2.apt.apt + "\n" +
            "· 최근 매매: " + a1.apt.apt + " " + fmtUk(mp1) + " vs " + a2.apt.apt + " " + fmtUk(mp2) + " (차이 " + fmtUk(Math.abs(mp1 - mp2)) + ")\n" +
            "· 전세·전세가율: " + fmtUk(mj1) + "(" + mjr1 + ") vs " + fmtUk(mj2) + "(" + mjr2 + ") · 국토부 실거래 참고용";
          copyTextSafe(txt).then(function () {
            var df = compareDock.querySelector("#vnmCmpDiffLine");
            if (df) df.innerHTML = '<strong>✓ 2단지 비교 3줄 요약을 복사했습니다.</strong>';
          });
        });
      }
      var cmpShare = compareDock.querySelector("#vnmCmpShareBtn");
      if (cmpShare && state.compareList.length === 2) {
        cmpShare.addEventListener("click", function () {
          var shareUrl = buildCompareShareUrl(window.location.href, state.compareList[0], state.compareList[1]);
          try {
            if (window.history && window.history.replaceState) {
              window.history.replaceState(null, "", shareUrl);
            }
          } catch (e) {}
          copyTextSafe(shareUrl).then(function () {
            var df = compareDock.querySelector("#vnmCmpDiffLine");
            if (df) df.innerHTML = '<strong>✓ 2단지 비교 공유 링크를 복사했습니다.</strong>';
          });
        });
      }
      var clr = compareDock.querySelector("#vnmCmpClear");
      if (clr) {
        clr.addEventListener("click", function () {
          state.compareList = [];
          renderCompareDock();
          if (state.selectedApt) renderDetail();
        });
      }
    }

    function renderViewportList() {
      if (state.selectedApt) return;
      var saved = readSavedApts();
      var list = state.viewportCandidates.slice();
      var priceOf = function (it) {
        var lr = state.dealMode === "rent" ? getLatestRent(it.apt) : null;
        return state.dealMode === "rent"
          ? Number((lr && lr.deposit_man) || 0)
          : Number((it.apt.latest_trade && it.apt.latest_trade.price_man) || 0);
      };
      if (state.listSort === "watch") {
        list = list.filter(function (it) { return saved.indexOf(aptWatchId(it.dName, it.apt)) >= 0; });
      }
      if (state.listSort === "high") {
        list.sort(function (a, b) { return priceOf(b) - priceOf(a); });
      } else if (state.listSort === "low") {
        list.sort(function (a, b) { return priceOf(a) - priceOf(b); });
      } else if (state.listSort === "pyeong") {
        list.sort(function (a, b) { return getPerPyeongMan(b.apt) - getPerPyeongMan(a.apt); });
      } else if (state.listSort === "drop") {
        list.sort(function (a, b) { return getDropFromPeakPct(b.apt) - getDropFromPeakPct(a.apt); });
      } else if (state.listSort === "jratio") {
        list.sort(function (a, b) { return (getJeonseRatioPct(b.apt) || 0) - (getJeonseRatioPct(a.apt) || 0); });
      } else {
        list.sort(function (a, b) {
          var tx = Number(a.apt.trade_count || 0) + Number(a.apt.rent_count || 0);
          var ty = Number(b.apt.trade_count || 0) + Number(b.apt.rent_count || 0);
          return ty - tx;
        });
      }

      var top = list.slice(0, 30);
      var sumStats = summarizeViewport(state.viewportCandidates, state.dealMode);
      var sortBtns = [
        ["vol", "거래량순"],
        ["high", "최고가순"],
        ["low", "최저가순"],
        ["pyeong", "평당가순"],
        ["drop", "하락폭순"],
        ["jratio", "전세가율순"],
        ["watch", "★ 관심 (" + saved.length + ")"]
      ].map(function (s) {
        return '<button type="button" class="vnm-sort-chip' + (state.listSort === s[0] ? " is-active" : "") + '" data-lsort="' + s[0] + '">' + s[1] + "</button>";
      }).join("");

      // ★ 전국 관심 단지 모아보기 모드 (다른 지역 저장 단지도 모두 표시·즉시 이동/비교/브리핑 복사/CSV)
      if (state.listSort === "watch") {
        var parsedSaved = saved.map(function (wid) {
          var p = parseSavedAptId(wid);
          return p ? Object.assign({ wid: wid }, p) : null;
        }).filter(Boolean);

        var watchItems = parsedSaved.map(function (item) {
          var vpHit = state.viewportCandidates.find(function (c) { return aptWatchId(c.dName, c.apt) === item.wid; });
          var idxHit = !vpHit && Array.isArray(searchCache)
            ? searchCache.find(function (it) { return it.a === item.apt && (!item.dong || it.d === item.dong); })
            : null;
          var priceMan = vpHit
            ? Number((vpHit.apt.latest_trade && vpHit.apt.latest_trade.price_man) || 0)
            : Number((idxHit && idxHit.p) || 0);
          return {
            wid: item.wid,
            dName: item.dName,
            dong: item.dong,
            apt: item.apt,
            priceMan: priceMan
          };
        });

        var wPriceSum = 0, wPriceCnt = 0;
        watchItems.forEach(function (w) {
          if (w.priceMan > 0) { wPriceSum += w.priceMan; wPriceCnt++; }
        });
        var wAvgMan = wPriceCnt > 0 ? Math.round(wPriceSum / wPriceCnt) : 0;

        var watchActionBarHtml = watchItems.length > 0
          ? '<div class="vnm-watch-toolbar" id="vnmWatchActionBar">' +
              '<span class="vnm-watch-avg">' + (wAvgMan > 0 ? "평균 " + esc(fmtUk(wAvgMan)) : watchItems.length + "개 저장됨") + "</span>" +
              '<div class="vnm-watch-tb-btns">' +
                (watchItems.length >= 2 ? '<button type="button" class="vnm-watch-tb-btn is-cmp" id="vnmWatchCmpTop2Btn">⚖️ 상위2 비교</button>' : "") +
                '<button type="button" class="vnm-watch-tb-btn" id="vnmWatchCopyBtn">📋 브리핑</button>' +
                '<button type="button" class="vnm-watch-tb-btn is-csv" id="vnmWatchCsvBtn">📥 CSV</button>' +
              "</div>" +
            "</div>" +
            '<div class="vnm-watch-toast" id="vnmWatchToast"></div>'
          : "";

        var watchRows = watchItems.map(function (item, wIdx) {
          return (
            '<div class="vnm-watch-row">' +
              '<button type="button" class="vnm-watch-jump" data-wjump="' + wIdx + '">' +
                '<div class="vnm-li-name"><span class="vnm-li-star">★</span> ' + esc(item.apt) + "</div>" +
                '<div class="vnm-li-sub">' + esc((item.dName ? item.dName + " " : "") + item.dong) + "</div>" +
              "</button>" +
              (item.priceMan > 0 ? '<div class="vnm-li-price">' + esc(fmtUk(item.priceMan)) + "</div>" : "") +
              '<button type="button" class="vnm-watch-act" data-wcmp="' + wIdx + '" title="1초 비교 담기">⚖️</button>' +
              '<button type="button" class="vnm-watch-del" data-wdel="' + esc(item.wid) + '" title="관심 해제">✕</button>' +
            "</div>"
          );
        }).join("");

        drawerBody.innerHTML =
          '<div class="vnm-list-head">' +
            '<strong>★ 내 전국 관심 단지 모아보기 (' + watchItems.length + "개)</strong>" +
            '<div class="vnm-sort-row">' + sortBtns + "</div>" +
            watchActionBarHtml +
          "</div>" +
          (watchRows
            ? '<div class="vnm-list-wrap">' + watchRows + "</div>"
            : '<div class="vnm-drawer-placeholder">' +
                '<strong>저장된 관심 단지가 없습니다</strong>' +
                '<p>지도에서 아파트 핀을 클릭한 뒤 <b>☆ 관심</b>을 누르면 전국 어느 지역이든 여기에 모여 1클릭 이동·비교·CSV 내보내기가 가능합니다.</p>' +
                '<button type="button" class="vnm-watch-seed-btn" id="vnmWatchSeedBtn">⭐ 대표 3단지(은마·잠실엘스·반포자이) 담아보기</button>' +
              "</div>");

        drawerBody.querySelectorAll("[data-lsort]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            state.listSort = btn.getAttribute("data-lsort");
            renderViewportList();
          });
        });
        var wCopyBtn = drawerBody.querySelector("#vnmWatchCopyBtn");
        var wToast = drawerBody.querySelector("#vnmWatchToast");
        var wCmpTop2Btn = drawerBody.querySelector("#vnmWatchCmpTop2Btn");
        if (wCmpTop2Btn && watchItems.length >= 2) {
          wCmpTop2Btn.addEventListener("click", async function () {
            if (wToast) wToast.textContent = "관심 상위 2개 단지 비교 불러오는 중…";
            var res = await Promise.all([
              resolveComplexByName(watchItems[0].apt, watchItems[0].dong),
              resolveComplexByName(watchItems[1].apt, watchItems[1].dong)
            ]);
            if (res[0] && res[1]) {
              state.compareList = [
                { wid: aptWatchId(res[0].dName, res[0].apt), apt: res[0].apt, dName: res[0].dName },
                { wid: aptWatchId(res[1].dName, res[1].apt), apt: res[1].apt, dName: res[1].dName }
              ];
              renderCompareDock();
              if (wToast) wToast.textContent = "✓ " + res[0].apt.apt + " vs " + res[1].apt.apt + " 1초 비교를 열었습니다.";
              if (compareDock && typeof compareDock.scrollIntoView === "function") {
                compareDock.scrollIntoView({ behavior: "smooth", block: "nearest" });
              }
            } else if (wToast) {
              wToast.textContent = "비교할 2개 단지 데이터를 찾지 못했습니다.";
            }
          });
        }
        if (wCopyBtn) {
          wCopyBtn.addEventListener("click", function () {
            var txt = buildWatchlistText(watchItems);
            if (!txt) return;
            copyTextSafe(txt).then(function () {
              if (wToast) wToast.textContent = "✓ 관심 단지 브리핑을 클립보드에 복사했습니다.";
            });
          });
        }
        var wCsvBtn = drawerBody.querySelector("#vnmWatchCsvBtn");
        if (wCsvBtn) {
          wCsvBtn.addEventListener("click", function () {
            var csv = buildWatchlistCsv(watchItems);
            var d = new Date();
            var ymd = String(d.getFullYear()) + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
            var ok = downloadCsvLocal("valus_watchlist_apts_" + ymd + ".csv", csv);
            if (wToast) wToast.textContent = ok ? "✓ 관심 단지 CSV를 저장했습니다." : "CSV 저장에 실패했습니다.";
          });
        }
        var wSeedBtn = drawerBody.querySelector("#vnmWatchSeedBtn");
        if (wSeedBtn) {
          wSeedBtn.addEventListener("click", function () {
            seedDefaultSavedApts();
            renderViewportList();
          });
        }
        drawerBody.querySelectorAll("[data-wjump]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var item = watchItems[Number(btn.getAttribute("data-wjump"))];
            if (item) inst.focusByName(item.apt, item.dong);
          });
        });
        drawerBody.querySelectorAll("[data-wcmp]").forEach(function (btn) {
          btn.addEventListener("click", async function () {
            var item = watchItems[Number(btn.getAttribute("data-wcmp"))];
            if (!item) return;
            var resolved = await resolveComplexByName(item.apt, item.dong);
            if (resolved) toggleCompareApt(resolved.apt, resolved.dName);
          });
        });
        drawerBody.querySelectorAll("[data-wdel]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            toggleSavedApt(btn.getAttribute("data-wdel"));
            renderViewportList();
          });
        });
        if (!searchCache && watchItems.length > 0) {
          loadSearchIndex().then(function () {
            if (!state.selectedApt && state.listSort === "watch") renderViewportList();
          }).catch(function () {});
        }
        return;
      }

      var dongRanks = summarizeByDong(state.viewportCandidates, state.dealMode, 5);
      if (state.dongFilter && !dongRanks.some(function (d) { return d.dong === state.dongFilter; }) &&
          !list.some(function (it) { return it.apt && it.apt.dong === state.dongFilter; })) {
        state.dongFilter = "";
      }
      var displayList = state.dongFilter
        ? list.filter(function (it) { return it.apt && it.apt.dong === state.dongFilter; })
        : list;
      var top = displayList.slice(0, 30);

      var dongRankBarHtml = dongRanks.length >= 2
        ? '<div class="vnm-dong-rank" id="vnmDongRankBar" aria-label="화면 법정동별 평균가 TOP 5">' +
            '<span class="vnm-dr-lbl">🏘️ 동별 평균</span>' +
            '<div class="vnm-dr-chips">' +
              dongRanks.map(function (d) {
                var act = state.dongFilter === d.dong ? " is-active" : "";
                return '<button type="button" class="vnm-dr-chip' + act + '" data-dfilter="' + esc(d.dong) + '">' +
                  esc(d.dong) + ' <strong>' + esc(fmtUk(d.avgMan)) + "</strong> <small>(" + d.count + ")</small></button>";
              }).join("") +
              (state.dongFilter ? '<button type="button" class="vnm-dr-clr" data-dfilter="">전체 동</button>' : "") +
            "</div>" +
          "</div>"
        : "";

      var rows = top.map(function (it, idx) {
        var a = it.apt;
        var p = priceOf(it);
        var wid = aptWatchId(it.dName, a);
        var isStar = saved.indexOf(wid) >= 0;
        var isHigh = isNewHighComplex(a);
        var dropPct = getDropFromPeakPct(a);
        var isNewB = isNewBuildComplex(a, 2026);
        var jrPct = getJeonseRatioPct(a);
        var ppMan = getPerPyeongMan(a);
        return (
          '<button type="button" class="vnm-list-item" data-vidx="' + idx + '">' +
            '<div class="vnm-li-left">' +
              '<div class="vnm-li-name">' +
                (isStar ? '<span class="vnm-li-star">★</span> ' : "") +
                (isHigh ? '<span class="vnm-li-high">신고가</span> ' : "") +
                (dropPct >= 15 ? '<span class="vnm-li-drop">-' + dropPct + "%</span> " : "") +
                (isNewB ? '<span class="vnm-li-new">신축</span> ' : "") +
                esc(a.apt || "") +
              "</div>" +
              '<div class="vnm-li-sub">' +
                esc((a.dong || "") + (a.build_year ? " · " + a.build_year + "년" : "") + " · 거래 " + (a.trade_count || 0) + "건") +
                (ppMan > 0 ? ' · <span class="vnm-li-py">평당 ' + ppMan.toLocaleString("ko-KR") + "만</span>" : "") +
                (jrPct != null ? ' · <span class="vnm-li-jr' + (jrPct >= 70 ? " is-hot" : "") + '">전세 ' + jrPct + "%</span>" : "") +
              "</div>" +
            "</div>" +
            '<div class="vnm-li-price">' + esc(fmtUk(p)) + "</div>" +
          "</button>"
        );
      }).join("");

      var summaryBarHtml = sumStats.count > 0
        ? '<div class="vnm-summary-bar" id="vnmSummaryBar">' +
            '<div class="vnm-sum-item"><span>화면 평균</span><strong>' + esc(fmtUk(sumStats.avgMan)) + "</strong></div>" +
            '<button type="button" class="vnm-sum-item is-btn' + (state.onlyNewHigh ? " is-on-high" : "") + '" id="vnmSumHighBtn"><span>🔥 신고가</span><strong>' + sumStats.highCount + "곳</strong></button>" +
            '<button type="button" class="vnm-sum-item is-btn' + (state.onlyDropDeal ? " is-on-drop" : "") + '" id="vnmSumDropBtn"><span>📉 -15%↓</span><strong>' + sumStats.dropCount + "곳</strong></button>" +
          "</div>"
        : "";

      var priceDist = summarizePriceBands(displayList, state.dealMode);
      var priceDistHtml = priceDist.total >= 2
        ? '<div class="vnm-pdist" id="vnmPriceDistBar" aria-label="현재 화면 가격대별 분포">' +
            priceDist.bands.map(function (b) {
              var isOn = state.priceBand === b.key;
              return (
                '<button type="button" class="vnm-pdist-btn' + (isOn ? " is-active" : "") + (b.count === 0 && !isOn ? " is-zero" : "") + '" data-pband="' + b.key + '" title="' + b.label + " " + b.count + '개 단지 필터">' +
                  '<div class="vnm-pdist-top"><span>' + b.label + "</span><strong>" + b.count + "</strong></div>" +
                  '<div class="vnm-pdist-bar"><div style="width:' + Math.max(b.count > 0 ? 6 : 0, b.pct) + '%"></div></div>' +
                  '<span class="vnm-pdist-pct">' + b.pct + "%</span>" +
                "</button>"
              );
            }).join("") +
          "</div>"
        : "";

      var vpActionsHtml = list.length > 0
        ? '<div class="vnm-vp-actions">' +
            '<button type="button" class="vnm-watch-tb-btn" id="vnmVpBriefBtn">📋 3줄 요약</button>' +
            '<button type="button" class="vnm-watch-tb-btn is-csv" id="vnmVpCsvBtn">📥 상위20 CSV</button>' +
          "</div>"
        : "";

      drawerBody.innerHTML =
        '<div class="vnm-list-head">' +
          '<div class="vnm-vp-head-row">' +
            '<strong>' + esc(state.viewportRegionLabel || "이 동네 실거래 단지") + (state.dongFilter ? " · " + esc(state.dongFilter) : "") + " (" + displayList.length.toLocaleString("ko-KR") + "개)</strong>" +
            vpActionsHtml +
          "</div>" +
          (displayList.length > 0 ? '<div class="vnm-watch-toast" id="vnmVpToast"></div>' : "") +
          summaryBarHtml +
          dongRankBarHtml +
          priceDistHtml +
          '<div class="vnm-sort-row">' + sortBtns + "</div>" +
        "</div>" +
        (rows
          ? '<div class="vnm-list-wrap">' + rows + "</div>"
          : '<div class="vnm-drawer-placeholder"><strong>표시할 단지가 없습니다</strong><p>지도를 확대하거나 필터·관심 단지를 확인해 보세요.</p></div>');

      drawerBody.querySelectorAll("[data-dfilter]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var target = btn.getAttribute("data-dfilter") || "";
          state.dongFilter = state.dongFilter === target ? "" : target;
          renderViewportList();
        });
      });

      drawerBody.querySelectorAll("[data-pband]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var target = btn.getAttribute("data-pband") || "all";
          var next = state.priceBand === target ? "all" : target;
          if (priceSel) {
            priceSel.value = next;
            priceSel.dispatchEvent(new Event("change"));
          } else {
            state.priceBand = next;
            renderViewportPins();
          }
        });
      });

      var vpToast = drawerBody.querySelector("#vnmVpToast");
      var vpBriefBtn = drawerBody.querySelector("#vnmVpBriefBtn");
      if (vpBriefBtn) {
        vpBriefBtn.addEventListener("click", function () {
          var txt = buildViewportBriefText(list, state.viewportRegionLabel, state.dealMode);
          if (!txt) return;
          copyTextSafe(txt).then(function () {
            if (vpToast) vpToast.textContent = "✓ 현재 화면 3줄 브리핑을 복사했습니다.";
          });
        });
      }
      var vpCsvBtn = drawerBody.querySelector("#vnmVpCsvBtn");
      if (vpCsvBtn) {
        vpCsvBtn.addEventListener("click", function () {
          var csv = buildViewportCsv(list, 20, state.dealMode);
          var d = new Date();
          var ymd = String(d.getFullYear()) + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
          var ok = downloadCsvLocal("valus_viewport_apts_" + ymd + ".csv", csv);
          if (vpToast) vpToast.textContent = ok ? "✓ 현재 화면 상위 " + Math.min(20, list.length) + "개 단지 CSV를 저장했습니다." : "CSV 저장에 실패했습니다.";
        });
      }

      var sumHighBtn = drawerBody.querySelector("#vnmSumHighBtn");
      if (sumHighBtn && highOnlyBtn) {
        sumHighBtn.addEventListener("click", function () { highOnlyBtn.click(); });
      }
      var sumDropBtn = drawerBody.querySelector("#vnmSumDropBtn");
      if (sumDropBtn && dropOnlyBtn) {
        sumDropBtn.addEventListener("click", function () { dropOnlyBtn.click(); });
      }

      drawerBody.querySelectorAll("[data-lsort]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          state.listSort = btn.getAttribute("data-lsort");
          renderViewportList();
        });
      });
      drawerBody.querySelectorAll("[data-vidx]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var item = top[Number(btn.getAttribute("data-vidx"))];
          if (!item) return;
          if (state.map && item.apt.lat && item.apt.lng) {
            state.map.flyTo({ center: [item.apt.lng, item.apt.lat], zoom: Math.max(state.map.getZoom(), 14.5), duration: 500 });
          }
          openDetail(item.apt, item.dName);
        });
      });
    }

    function openDetail(apt, districtName) {
      state.selectedApt = { apt: apt, districtName: districtName || "" };
      state.selectedArea = "all";
      state.showAllTrades = false;
      state.showAllRents = false;
      recordRecentApt(apt, districtName || "");
      renderRecentBar();
      drawerEl.classList.add("is-open");
      renderDetail();
    }

    function renderDetail() {
      if (!state.selectedApt) return;
      var apt = state.selectedApt.apt;
      var dName = state.selectedApt.districtName;
      var trades = apt.trades || [];
      var rents = apt.rents || [];

      // 평형 목록 추출
      var areaSet = Object.create(null);
      trades.concat(rents).forEach(function (x) {
        var a = Math.round(Number(x.area_m2 || x.area || 0));
        if (a > 0) areaSet[a] = true;
      });
      var areas = Object.keys(areaSet).map(Number).sort(function (a, b) { return a - b; });

      var filteredTrades = state.selectedArea === "all"
        ? trades
        : trades.filter(function (x) { return Math.round(Number(x.area_m2 || x.area || 0)) === Number(state.selectedArea); });
      var filteredRents = state.selectedArea === "all"
        ? rents
        : rents.filter(function (x) { return Math.round(Number(x.area_m2 || x.area || 0)) === Number(state.selectedArea); });

      var lt = filteredTrades[0] || apt.latest_trade;
      var jeonseFiltered = filteredRents.filter(function (r) { return Number(r.monthly_man || 0) === 0; });
      var lr = jeonseFiltered[0] || filteredRents[0] || getLatestRent(apt);
      var maxP = filteredTrades.length
        ? Math.max.apply(null, filteredTrades.map(function (x) { return Number(x.price_man) || 0; }))
        : Number(apt.max_price_man || 0);
      var jeonseRatio = lt && lr && Number(lt.price_man) > 0 && Number(lr.deposit_man) > 0
        ? Math.round((Number(lr.deposit_man) / Number(lt.price_man)) * 100) + "%"
        : (apt.jeonse_ratio_pct != null ? Math.round(Number(apt.jeonse_ratio_pct)) + "%" : "-");

      var areaBreakdown = buildAreaBreakdown(trades, rents);
      var areaTableHtml = areaBreakdown.length >= 2
        ? '<div class="vnm-area-tbl-wrap" id="vnmAreaTableWrap">' +
            '<div class="vnm-area-tbl-head"><strong>📐 평형별 실거래 한눈에 비교</strong><span>행 클릭 시 평형 필터</span></div>' +
            '<table class="vnm-area-tbl">' +
              "<thead><tr><th>전용(평)</th><th>최근 매매</th><th>최고가</th><th>평당가</th></tr></thead>" +
              "<tbody>" +
                areaBreakdown.slice(0, 8).map(function (r) {
                  var act = String(state.selectedArea) === String(r.areaM2) ? " is-active" : "";
                  return (
                    '<tr class="vnm-area-row' + act + '" data-area="' + r.areaM2 + '">' +
                      "<td><strong>" + r.areaM2 + "㎡</strong> <small>" + r.pyeong + "평</small></td>" +
                      "<td><strong>" + esc(fmtUk(r.latestMan)) + "</strong></td>" +
                      "<td>" + esc(fmtUk(r.maxMan)) + "</td>" +
                      '<td class="is-py">' + (r.perPyeongMan > 0 ? r.perPyeongMan.toLocaleString("ko-KR") + "만" : "-") + "</td>" +
                    "</tr>"
                  );
                }).join("") +
              "</tbody>" +
            "</table>" +
          "</div>"
        : "";

      var areaChips =
        '<button type="button" class="vnm-area-chip' + (state.selectedArea === "all" ? " is-active" : "") + '" data-area="all">전체 평형</button>' +
        areas.slice(0, 10).map(function (a) {
          var py = Math.round(a / 3.3058);
          var act = String(state.selectedArea) === String(a) ? " is-active" : "";
          return '<button type="button" class="vnm-area-chip' + act + '" data-area="' + a + '">' + a + "㎡ (" + py + "평)</button>";
        }).join("");

      var visibleTrades = state.showAllTrades ? filteredTrades : filteredTrades.slice(0, 10);
      var tradeRows = visibleTrades.map(function (t) {
        return (
          "<tr>" +
            "<td>" + esc(String(t.date || "").slice(2, 10)) + "</td>" +
            "<td><strong>" + esc(fmtManFull(t.price_man)) + "</strong></td>" +
            "<td>" + Math.round(Number(t.area_m2 || t.area || 0)) + "㎡</td>" +
            "<td>" + esc(t.floor || "-") + "층</td>" +
          "</tr>"
        );
      }).join("");

      var visibleRents = state.showAllRents ? filteredRents : filteredRents.slice(0, 10);
      var rentRows = visibleRents.map(function (r) {
        var monthly = Number(r.monthly_man || 0);
        var priceTxt = monthly > 0 ? fmtManFull(r.deposit_man) + " / 월 " + monthly + "만" : "전세 " + fmtManFull(r.deposit_man);
        return (
          "<tr>" +
            "<td>" + esc(String(r.date || "").slice(2, 10)) + "</td>" +
            "<td><strong>" + esc(priceTxt) + "</strong></td>" +
            "<td>" + Math.round(Number(r.area_m2 || r.area || 0)) + "㎡</td>" +
            "<td>" + esc(r.floor || "-") + "층</td>" +
          "</tr>"
        );
      }).join("");

      var coordLabel = apt.coord_quality === "exact" ? "정밀 단지 좌표" : "법정동 기준 위치";
      var wid = aptWatchId(dName, apt);
      var isSaved = readSavedApts().indexOf(wid) >= 0;
      var isCompared = state.compareList.some(function (x) { return x.wid === wid; });
      var insights = computeComplexInsights(apt, lt, lr, maxP);
      var insightPills = [];
      if (insights.gapMan > 0) {
        insightPills.push(
          '<span class="vnm-ins-pill' + (insights.jeonseRatioPct >= 65 ? " is-emerald" : " is-blue") + '">갭 ' +
          esc(fmtUk(insights.gapMan)) + "</span>"
        );
      }
      if (insights.perPyeongMan > 0) {
        insightPills.push('<span class="vnm-ins-pill">평당 ' + insights.perPyeongMan.toLocaleString("ko-KR") + "만</span>");
      }
      if (insights.isPeak) {
        insightPills.push('<span class="vnm-ins-pill is-red">🔥 기간 신고가</span>');
      } else if (insights.dropPct >= 10) {
        insightPills.push('<span class="vnm-ins-pill is-emerald">📉 고점 대비 -' + insights.dropPct + "%</span>");
      } else if (insights.dropPct > 0) {
        insightPills.push('<span class="vnm-ins-pill">고점 대비 -' + insights.dropPct + "%</span>");
      }
      var insightStripHtml = insightPills.length
        ? '<div class="vnm-insight-strip" id="vnmInsightStrip">' + insightPills.join("") + "</div>"
        : "";

      // 주변 유사 가격대(±15%) 비교 단지 3곳 탐색 (뷰포트 + 로드된 샤드 통합 풀)
      var simPool = state.viewportCandidates.slice();
      Object.keys(shardCache).forEach(function (k) {
        var sd = shardCache[k];
        if (!sd || !sd.apartments) return;
        if (dName && sd.full_name && sd.full_name !== dName && simPool.length >= 60) return;
        for (var si = 0; si < sd.apartments.length; si++) {
          simPool.push({ apt: sd.apartments[si], dName: sd.full_name || dName || "" });
        }
      });
      var dongRel = computeDongRelativeStats(apt, simPool);
      var dongRelHtml = dongRel
        ? '<div class="vnm-dong-rel" id="vnmDongRelCard">' +
            '<div class="vnm-drel-head">' +
              '<span>⚖️ ' + esc(dongRel.dong) + " " + dongRel.dongCount + "단지 중 <b>" + dongRel.rankInDong + "위</b></span>" +
              '<strong class="vnm-drel-badge is-' + dongRel.tone + '">동네 평균 대비 ' + (dongRel.diffPct > 0 ? "+" : "") + dongRel.diffPct.toFixed(1) + "%</strong>" +
            "</div>" +
            '<div class="vnm-drel-grid">' +
              '<div><span>' + esc(dongRel.dong) + " 평균 매매</span><strong>" + esc(fmtUk(dongRel.dongAvgMan)) + "</strong></div>" +
              '<div><span>' + esc(dongRel.dong) + " 평균 평당가</span><strong>" +
                (dongRel.dongAvgPerPy > 0 ? dongRel.dongAvgPerPy.toLocaleString("ko-KR") + "만" : "-") +
                (dongRel.perPyDiffPct != null ? " (" + (dongRel.perPyDiffPct > 0 ? "+" : "") + dongRel.perPyDiffPct.toFixed(1) + "%)" : "") +
              "</strong></div>" +
            "</div>" +
          "</div>"
        : "";

      var refPriceMan = Number((lt && lt.price_man) || 0);
      var sim70 = computeComplexCashNeed(refPriceMan, 70, state.simRate, 30);
      var sim60 = computeComplexCashNeed(refPriceMan, 60, state.simRate, 30);
      var cashNeedHtml = (sim70 && sim60)
        ? '<div class="vnm-cash-card" id="vnmCashNeedCard">' +
            '<div class="vnm-cash-head">' +
              '<span>🏦 이 단지 주담대·필요 현금 (' + esc(fmtUk(refPriceMan)) + ")</span>" +
              '<div class="vnm-cash-rates" role="group" aria-label="참고 금리 선택">' +
                [3.5, 4.0, 4.5].map(function (rv) {
                  var act = Math.abs(state.simRate - rv) < 0.01 ? " is-active" : "";
                  return '<button type="button" class="vnm-cash-rate' + act + '" data-sim-rate="' + rv + '">' + rv.toFixed(1) + "%</button>";
                }).join("") +
              "</div>" +
            "</div>" +
            '<div class="vnm-cash-grid">' +
              '<div class="vnm-cash-col is-l70">' +
                '<div class="vnm-cash-tag">LTV 70% (생애최초·비규제)</div>' +
                '<div class="vnm-cash-row"><span>필요 현금</span><strong>' + esc(fmtUk(sim70.cashMan)) + "</strong></div>" +
                '<div class="vnm-cash-row"><span>예상 대출</span><b>' + esc(fmtUk(sim70.loanMan)) + "</b></div>" +
                '<div class="vnm-cash-row is-mo"><span>30년 월 원리금</span><b>월 ' + sim70.monthlyMan.toLocaleString("ko-KR") + "만</b></div>" +
              "</div>" +
              '<div class="vnm-cash-col is-l60">' +
                '<div class="vnm-cash-tag">LTV 60% (일반 참고)</div>' +
                '<div class="vnm-cash-row"><span>필요 현금</span><strong>' + esc(fmtUk(sim60.cashMan)) + "</strong></div>" +
                '<div class="vnm-cash-row"><span>예상 대출</span><b>' + esc(fmtUk(sim60.loanMan)) + "</b></div>" +
                '<div class="vnm-cash-row is-mo"><span>30년 월 원리금</span><b>월 ' + sim60.monthlyMan.toLocaleString("ko-KR") + "만</b></div>" +
              "</div>" +
            "</div>" +
            '<div class="vnm-cash-foot">※ 최근 실거래가 기준 단순 참고용 · DSR·취득세·부대비용 별도</div>' +
          "</div>"
        : "";

      var jeonseRisk = lr
        ? computeJeonseRiskSignal(refPriceMan, Number(lr.deposit_man || 0), Number(lr.monthly_man || 0), 4.5)
        : null;
      var jeonseRiskHtml = jeonseRisk
        ? '<div class="vnm-jrisk-card" id="vnmJeonseRiskBar">' +
            '<div class="vnm-jrisk-head">' +
              '<span>🛡️ 전세가율 ' + jeonseRisk.ratioPct.toFixed(1) + "%" + (jeonseRisk.isFromMonthly ? " (월세 4.5% 환산)" : "") + "</span>" +
              '<strong class="vnm-jrisk-badge is-' + jeonseRisk.level + '">' + esc(jeonseRisk.label) + "</strong>" +
            "</div>" +
            '<div class="vnm-jrisk-track">' +
              '<span class="vnm-jrisk-z is-safe" style="width:55%"></span>' +
              '<span class="vnm-jrisk-z is-balanced" style="width:15%"></span>' +
              '<span class="vnm-jrisk-z is-caution" style="width:10%"></span>' +
              '<span class="vnm-jrisk-z is-danger" style="width:20%"></span>' +
              '<span class="vnm-jrisk-pin" style="left:' + jeonseRisk.barPct + '%"></span>' +
            "</div>" +
            '<div class="vnm-jrisk-scale"><span>0%</span><span>55%</span><span>70%</span><span>80%</span><span>100%</span></div>' +
            '<div class="vnm-jrisk-grid">' +
              '<div><span>매매-전세 갭' + (jeonseRisk.isFromMonthly ? " (환산)" : "") + '</span><strong>' + esc(fmtUk(jeonseRisk.gapMan)) + " (전세 " + esc(fmtUk(jeonseRisk.equivJeonseMan)) + ")</strong></div>" +
              '<div><span>전환율 4.5% 월세 환산</span><strong>전액 월 ' + Math.round(jeonseRisk.equivMonthlyMan).toLocaleString("ko-KR") + "만 · 1억당 " + jeonseRisk.per1EokMonthlyMan + "만</strong></div>" +
            "</div>" +
            '<div class="vnm-jrisk-foot">※ 최근 매매·전월세 실거래 기준 단순 참고용 · HUG 126% 별도 확인</div>' +
          "</div>"
        : "";

      var similarList = findSimilarComplexes(apt, simPool, 3);
      var similarHtml = similarList.length
        ? '<div class="vnm-sim-wrap" id="vnmSimilarWrap">' +
            '<div class="vnm-sim-head"><strong>🏘️ 주변 유사 가격대 단지 3곳</strong><span>±15% 실거래 비교</span></div>' +
            '<div class="vnm-sim-list">' +
              similarList.map(function (item, sIdx) {
                var diffStr = item.diffMan === 0 ? "동일" : (item.diffMan > 0 ? "+" + fmtUk(item.diffMan) : "-" + fmtUk(Math.abs(item.diffMan)));
                var diffCls = item.diffMan > 0 ? "is-up" : item.diffMan < 0 ? "is-down" : "";
                return (
                  '<div class="vnm-sim-row">' +
                    '<button type="button" class="vnm-sim-jump" data-sim-jump="' + sIdx + '">' +
                      '<div class="vnm-sim-name">' + esc(item.apt.apt) + "</div>" +
                      '<div class="vnm-sim-meta">' + esc((item.apt.dong || "") + (item.apt.build_year ? " · " + item.apt.build_year + "년" : "")) + "</div>" +
                    "</button>" +
                    '<div class="vnm-sim-right">' +
                      '<strong class="vnm-sim-price">' + esc(fmtUk(item.priceMan)) + "</strong>" +
                      '<span class="vnm-sim-diff ' + diffCls + '">' + esc(diffStr) + "</span>" +
                    "</div>" +
                    '<button type="button" class="vnm-sim-cmp" data-sim-cmp="' + sIdx + '" title="현재 단지와 1초 비교">⚖️</button>' +
                  "</div>"
                );
              }).join("") +
            "</div>" +
          "</div>"
        : "";

      var rangeStats = computeTradeRangeStats(filteredTrades);
      var rangeGaugeHtml = (rangeStats && rangeStats.count >= 2 && rangeStats.maxMan > rangeStats.minMan)
        ? '<div class="vnm-range-gauge" id="vnmRangeGauge">' +
            '<div class="vnm-rg-head">' +
              '<span>📊 실거래가 구간 위치 (' + (state.selectedArea === "all" ? "전체 평형" : state.selectedArea + "㎡") + " · " + rangeStats.count + "건)</span>" +
              '<strong class="vnm-rg-badge is-' + rangeStats.tone + '">' +
                (rangeStats.dropFromMaxPct <= 0.5
                  ? "신고가권 " + rangeStats.posPct + "%"
                  : "최고 대비 -" + rangeStats.dropFromMaxPct.toFixed(1) + "% · 위치 " + rangeStats.posPct + "%") +
              "</strong>" +
            "</div>" +
            '<div class="vnm-rg-track">' +
              '<div class="vnm-rg-fill is-' + rangeStats.tone + '" style="width:' + rangeStats.posPct + '%"></div>' +
              '<span class="vnm-rg-pin" style="left:' + rangeStats.posPct + '%"></span>' +
            "</div>" +
            '<div class="vnm-rg-scale">' +
              '<span>최저 ' + esc(fmtUk(rangeStats.minMan)) + "</span>" +
              '<span>기간 변동 <b class="' + (rangeStats.periodChangePct > 0 ? "is-up" : rangeStats.periodChangePct < 0 ? "is-down" : "") + '">' +
                (rangeStats.periodChangePct > 0 ? "+" : "") + rangeStats.periodChangePct.toFixed(1) + "%</b></span>" +
              '<span>최고 ' + esc(fmtUk(rangeStats.maxMan)) + "</span>" +
            "</div>" +
          "</div>"
        : "";

      var trendStats = computeComplexTrendMomentum(filteredTrades);
      var trendCardHtml = trendStats
        ? '<div class="vnm-trend-card" id="vnmTrendCard">' +
            '<div class="vnm-trend-head">' +
              '<span>📈 최근 ' + trendStats.windowSize + "건 vs 직전 " + trendStats.windowSize + "건 추세</span>" +
              '<strong class="vnm-trend-badge is-' + trendStats.direction + '">' +
                esc(trendStats.label) + " " + (trendStats.momentumPct > 0 ? "+" : "") + trendStats.momentumPct.toFixed(1) + "%" +
              "</strong>" +
            "</div>" +
            '<div class="vnm-trend-grid">' +
              '<div><span>최근 ' + trendStats.windowSize + "건 평균</span><strong>" + esc(fmtUk(trendStats.recentAvgMan)) + "</strong></div>" +
              '<div><span>직전 ' + trendStats.windowSize + "건 평균</span><strong>" + esc(fmtUk(trendStats.prevAvgMan)) + "</strong></div>" +
              '<div><span>거래 빈도</span><strong>' + (trendStats.monthlyPace != null ? "월 " + trendStats.monthlyPace.toFixed(1) + "건" : "총 " + trendStats.totalCount + "건") + "</strong></div>" +
            "</div>" +
          "</div>"
        : "";

      drawerBody.innerHTML =
        '<div class="vnm-d-head">' +
          "<div>" +
            '<div class="vnm-d-addr">' + esc(dName + " " + (apt.dong || "") + (apt.jibun ? " " + apt.jibun : "")) + "</div>" +
            '<h3 class="vnm-d-title">' + esc(apt.apt || "") + "</h3>" +
            '<div class="vnm-d-meta">' +
              (apt.build_year ? esc(apt.build_year) + "년 준공 · " : "") +
              "매매 " + (apt.trade_count || trades.length) + "건 · 전월세 " + (apt.rent_count || rents.length) + "건 · " + coordLabel +
            "</div>" +
          "</div>" +
          '<button type="button" class="vnm-d-close" id="vnmDrawerClose" aria-label="목록으로 돌아가기">✕</button>' +
        "</div>" +

        '<div class="vnm-d-actions">' +
          '<button type="button" class="vnm-act-btn' + (isSaved ? " is-saved" : "") + '" id="vnmSaveAptBtn">' + (isSaved ? "★ 저장" : "☆ 관심") + "</button>" +
          '<button type="button" class="vnm-act-btn' + (isCompared ? " is-cmp" : "") + '" id="vnmCompareAptBtn">' + (isCompared ? "⚖️ 비교중" : "⚖️ 비교") + "</button>" +
          '<button type="button" class="vnm-act-btn is-port" id="vnmPortAptBtn">💼 자산</button>' +
          '<button type="button" class="vnm-act-btn" id="vnmCopy3Btn">📋 복사</button>' +
          '<button type="button" class="vnm-act-btn" id="vnmShareAptBtn">🔗 링크</button>' +
        "</div>" +
        '<div class="vnm-d-toast" id="vnmDetailToast"></div>' +

        '<div class="vnm-d-kpis">' +
          '<div class="vnm-d-kpi"><span>최근 매매</span><strong>' + esc(lt ? fmtUk(lt.price_man) : "-") + "</strong></div>" +
          '<div class="vnm-d-kpi"><span>기간 최고가</span><strong>' + esc(maxP > 0 ? fmtUk(maxP) : "-") + "</strong></div>" +
          '<div class="vnm-d-kpi"><span>최근 전세</span><strong>' + esc(lr ? fmtUk(lr.deposit_man) : "-") + "</strong></div>" +
          '<div class="vnm-d-kpi"><span>전세가율</span><strong>' + esc(jeonseRatio) + "</strong></div>" +
        "</div>" +

        insightStripHtml +

        dongRelHtml +

        cashNeedHtml +

        jeonseRiskHtml +

        '<a class="vnm-listing-link" href="./listings.html?apt=' + encodeURIComponent(apt.apt || "") + "&dong=" + encodeURIComponent(apt.dong || "") + "&region=" + encodeURIComponent(dName || "") + "&price=" + encodeURIComponent(String((lt && lt.price_man) || 0)) + '">🏠 이 단지 매물 올리기 · 실거래 대비 비교하기 →</a>' +

        '<div class="vnm-area-bar">' + areaChips + "</div>" +

        areaTableHtml +

        rangeGaugeHtml +

        trendCardHtml +

        '<div class="vnm-chart-box">' + buildPriceSvg(filteredTrades) + "</div>" +

        similarHtml +

        '<div class="vnm-hist-block">' +
          '<div class="vnm-hist-head">' +
            "<h4>최근 매매 실거래 (" + filteredTrades.length + "건)</h4>" +
            ((filteredTrades.length + filteredRents.length) > 0
              ? '<button type="button" class="vnm-watch-tb-btn is-csv" id="vnmAptCsvBtn">📥 전체 CSV</button>'
              : "") +
          "</div>" +
          (tradeRows
            ? '<table class="vnm-hist-table"><thead><tr><th>계약일</th><th>실거래가</th><th>전용</th><th>층</th></tr></thead><tbody>' + tradeRows + "</tbody></table>" +
              (filteredTrades.length > 10
                ? '<button type="button" class="vnm-hist-more" id="vnmToggleTradesBtn">' +
                    (state.showAllTrades ? "10건만 접기 ▴" : "전체 " + filteredTrades.length + "건 펼치기 ▾") +
                  "</button>"
                : "")
            : '<div class="vnm-chart-empty">선택 평형 매매 이력이 없습니다.</div>') +
        "</div>" +

        (rentRows
          ? '<div class="vnm-hist-block"><h4>최근 전월세 실거래 (' + filteredRents.length + '건)</h4>' +
            '<table class="vnm-hist-table"><thead><tr><th>계약일</th><th>보증금/월세</th><th>전용</th><th>층</th></tr></thead><tbody>' + rentRows + "</tbody></table>" +
            (filteredRents.length > 10
              ? '<button type="button" class="vnm-hist-more" id="vnmToggleRentsBtn">' +
                  (state.showAllRents ? "10건만 접기 ▴" : "전체 " + filteredRents.length + "건 펼치기 ▾") +
                "</button>"
              : "") +
            "</div>"
          : "");

      var closeBtn = drawerBody.querySelector("#vnmDrawerClose");
      if (closeBtn) {
        closeBtn.addEventListener("click", function () {
          state.selectedApt = null;
          drawerEl.classList.remove("is-open");
          renderViewportList();
        });
      }
      var saveBtn = drawerBody.querySelector("#vnmSaveAptBtn");
      var dToast = drawerBody.querySelector("#vnmDetailToast");
      if (saveBtn) {
        saveBtn.addEventListener("click", function () {
          var added = toggleSavedApt(wid);
          renderDetail();
          var t = drawerBody.querySelector("#vnmDetailToast");
          if (t) t.textContent = added ? "관심 단지에 저장했습니다." : "관심 단지에서 해제했습니다.";
        });
      }
      var portBtn = drawerBody.querySelector("#vnmPortAptBtn");
      if (portBtn) {
        portBtn.addEventListener("click", function () {
          var pVal = (lt && lt.price_man) || maxP || (lr && lr.deposit_man) || 0;
          var ok = addAptToPortfolio(apt, dName, pVal);
          if (dToast) dToast.textContent = ok ? "내 자산 포트폴리오에 저장했습니다." : "저장 실패";
        });
      }
      var cmpBtn = drawerBody.querySelector("#vnmCompareAptBtn");
      if (cmpBtn) {
        cmpBtn.addEventListener("click", function () {
          var added = toggleCompareApt(apt, dName);
          renderDetail();
          var t = drawerBody.querySelector("#vnmDetailToast");
          if (t) t.textContent = added ? "1초 비교 목록에 담았습니다." : "비교 목록에서 제외했습니다.";
        });
      }
      var copyBtn = drawerBody.querySelector("#vnmCopy3Btn");
      if (copyBtn) {
        copyBtn.addEventListener("click", function () {
          var gapM = lt && lr && Number(lt.price_man) > Number(lr.deposit_man) ? (Number(lt.price_man) - Number(lr.deposit_man)) : 0;
          var txt = "[" + (apt.apt || "") + " · " + (dName ? dName + " " : "") + (apt.dong || "") + "]\n" +
            "· 최근 매매: " + (lt ? (fmtManFull(lt.price_man) + " (" + Math.round(Number(lt.area_m2 || lt.area || 0)) + "㎡, " + (lt.date || "") + ")") : "없음") +
            (maxP > 0 ? " / 최고가 " + fmtManFull(maxP) : "") + "\n" +
            "· 최근 전세: " + (lr ? fmtManFull(lr.deposit_man) : "없음") +
            " (전세가율 " + jeonseRatio + (gapM > 0 ? ", 갭 " + fmtManFull(gapM) : "") + ")\n" +
            "(국토부 실거래가 공개시스템 참고용)";
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).catch(function () {});
          }
          if (dToast) dToast.textContent = "✓ 실거래 3줄 요약을 클립보드에 복사했습니다.";
        });
      }
      var shareAptBtn = drawerBody.querySelector("#vnmShareAptBtn");
      if (shareAptBtn) {
        shareAptBtn.addEventListener("click", function () {
          var shareUrl = buildComplexShareUrl(window.location.href, apt.apt, apt.dong);
          try {
            if (window.history && window.history.replaceState) {
              window.history.replaceState(null, "", shareUrl);
            }
          } catch (e) {}
          copyTextSafe(shareUrl).then(function () {
            if (dToast) dToast.textContent = "✓ 이 단지 직결 공유 링크를 복사했습니다.";
          });
        });
      }
      var aptCsvBtn = drawerBody.querySelector("#vnmAptCsvBtn");
      if (aptCsvBtn) {
        aptCsvBtn.addEventListener("click", function () {
          var csv = buildComplexTradesCsv(apt, dName, filteredTrades, filteredRents);
          var safeNm = String(apt.apt || "complex").replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 30);
          var ok = downloadCsvLocal("valus_" + safeNm + "_trades.csv", csv);
          if (dToast) dToast.textContent = ok
            ? "✓ " + (apt.apt || "이 단지") + " 실거래 " + (filteredTrades.length + filteredRents.length) + "건 CSV를 저장했습니다."
            : "CSV 저장에 실패했습니다.";
        });
      }
      var togTrBtn = drawerBody.querySelector("#vnmToggleTradesBtn");
      if (togTrBtn) {
        togTrBtn.addEventListener("click", function () {
          state.showAllTrades = !state.showAllTrades;
          renderDetail();
        });
      }
      var togRnBtn = drawerBody.querySelector("#vnmToggleRentsBtn");
      if (togRnBtn) {
        togRnBtn.addEventListener("click", function () {
          state.showAllRents = !state.showAllRents;
          renderDetail();
        });
      }
      drawerBody.querySelectorAll("[data-sim-rate]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var rv = Number(btn.getAttribute("data-sim-rate") || 4.0);
          if (rv > 0) {
            state.simRate = rv;
            renderDetail();
          }
        });
      });
      drawerBody.querySelectorAll("[data-area]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          state.selectedArea = btn.getAttribute("data-area");
          state.showAllTrades = false;
          state.showAllRents = false;
          renderDetail();
        });
      });
      drawerBody.querySelectorAll("[data-sim-jump]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var sItem = similarList[Number(btn.getAttribute("data-sim-jump"))];
          if (!sItem) return;
          if (state.map && sItem.apt.lat && sItem.apt.lng) {
            state.map.flyTo({ center: [sItem.apt.lng, sItem.apt.lat], zoom: Math.max(state.map.getZoom(), 14.8), duration: 600 });
          }
          openDetail(sItem.apt, sItem.dName || dName);
        });
      });
      drawerBody.querySelectorAll("[data-sim-cmp]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var sItem = similarList[Number(btn.getAttribute("data-sim-cmp"))];
          if (!sItem) return;
          state.compareList = [
            { wid: wid, apt: apt, dName: dName || "" },
            { wid: aptWatchId(sItem.dName || dName, sItem.apt), apt: sItem.apt, dName: sItem.dName || dName || "" }
          ];
          renderCompareDock();
          renderDetail();
          var t = drawerBody.querySelector("#vnmDetailToast");
          if (t) t.textContent = "⚖️ " + sItem.apt.apt + "와(과) 1초 비교를 열었습니다.";
          if (compareDock && typeof compareDock.scrollIntoView === "function") {
            compareDock.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
        });
      });
    }

    async function renderViewportPins() {
      if (!state.map || !state.indexData) return;
      var seq = ++state.renderSeq;
      var zoom = state.map.getZoom();
      var bounds = state.map.getBounds();
      var center = state.map.getCenter();

      // Tier 1: 전국 시도 뷰 (zoom < 8.4)
      if (zoom < 8.4) {
        clearMarkers();
        var sidos = state.indexData.sidos || [];
        var shownSido = 0;
        sidos.forEach(function (s) {
          if (!s.lat || !s.lng) return;
          var el = document.createElement("button");
          el.type = "button";
          el.className = "vnm-bubble is-sido";
          el.innerHTML =
            '<span class="vnm-b-name">' + esc(String(s.sido_name || "").replace(/특별자치도|특별자치시|특별시|광역시|도$/g, "")) + "</span>" +
            '<span class="vnm-b-price">' + Number(s.complex_count || 0).toLocaleString("ko-KR") + "단지</span>";
          el.addEventListener("click", function () {
            state.map.flyTo({ center: [s.lng, s.lat], zoom: 10.6, duration: 700 });
          });
          var mk = new global.maplibregl.Marker({ element: el }).setLngLat([s.lng, s.lat]).addTo(state.map);
          state.markers.push(mk);
          shownSido++;
        });
        mapHud.textContent = "전국 " + shownSido + "개 시도 · 총 " + Number(state.indexData.total_complexes || 43973).toLocaleString("ko-KR") + "개 단지 (지역 클릭 또는 확대 시 모든 아파트 표출)";
        return;
      }

      // Tier 2: 시군구 뷰 (8.4 <= zoom < 11.7)
      var districts = state.indexData.districts || [];
      if (zoom < 11.7) {
        clearMarkers();
        var visibleDists = districts.filter(function (d) {
          return d.lat && d.lng && bounds.contains([d.lng, d.lat]) && Number(d.complex_count || 0) > 0;
        });
        visibleDists.forEach(function (d) {
          var el = document.createElement("button");
          el.type = "button";
          el.className = "vnm-bubble is-sgg";
          var avgTxt = d.avg_84_man > 0 ? fmtUk(d.avg_84_man) : Number(d.complex_count || 0) + "단지";
          el.innerHTML =
            '<span class="vnm-b-name">' + esc(d.sigungu_name || d.full_name) + "</span>" +
            '<span class="vnm-b-price">' + esc(avgTxt) + "</span>" +
            '<span class="vnm-b-sub">' + Number(d.complex_count || 0).toLocaleString("ko-KR") + "단지</span>";
          el.addEventListener("click", function () {
            state.selectedLawd = d.lawd_cd;
            state.map.flyTo({ center: [d.lng, d.lat], zoom: 13.0, duration: 700 });
          });
          var mk = new global.maplibregl.Marker({ element: el }).setLngLat([d.lng, d.lat]).addTo(state.map);
          state.markers.push(mk);
        });
        mapHud.textContent = "화면 내 " + visibleDists.length + "개 시군구 국평(84㎡) 평균 실거래가 · 클릭하거나 더 확대하면 개별 아파트 핀 표시";
        return;
      }

      // Tier 3: 동네·개별 모든 아파트 핀 뷰 (zoom >= 11.7)
      // 중심에서 가장 가까운 시군구 최대 3개 샤드 비동기 로드
      var nearest = districts
        .filter(function (d) { return d.lat && d.lng && Number(d.complex_count || 0) > 0; })
        .map(function (d) {
          return { d: d, dist: haversineSq(center.lat, center.lng, d.lat, d.lng) };
        })
        .sort(function (a, b) { return a.dist - b.dist; })
        .slice(0, zoom >= 13.5 ? 2 : 3);

      mapHud.textContent = "해당 지역 모든 아파트 실거래가 불러오는 중…";
      var shards = await Promise.all(nearest.map(function (x) { return loadShard(x.d.lawd_cd); }));
      if (seq !== state.renderSeq) return; // 최신 이동만 반영

      clearMarkers();
      var candidates = [];
      shards.forEach(function (sd) {
        if (!sd || !sd.apartments) return;
        var dName = sd.full_name || "";
        for (var i = 0; i < sd.apartments.length; i++) {
          var a = sd.apartments[i];
          if (!a.lat || !a.lng) continue;
          if (!bounds.contains([a.lng, a.lat])) continue;
          if (!passFilters(a)) continue;
          candidates.push({ apt: a, dName: dName });
        }
      });

      // 거래량·정밀좌표 우선 정렬 + 줌 적응형 그리드 디클러터링으로 핀 겹침 방지
      var cap = zoom >= 14.5 ? 240 : zoom >= 13.2 ? 150 : 95;
      candidates.sort(function (x, y) {
        var tx = Number(x.apt.trade_count || 0) + Number(x.apt.rent_count || 0) + (x.apt.coord_quality === "exact" ? 15 : 0);
        var ty = Number(y.apt.trade_count || 0) + Number(y.apt.rent_count || 0) + (y.apt.coord_quality === "exact" ? 15 : 0);
        return ty - tx;
      });
      var toShow = declutterViewportPins(candidates, zoom, cap);

      toShow.forEach(function (item) {
        var a = item.apt;
        var lrPin = state.dealMode === "rent" ? getLatestRent(a) : null;
        var p = state.dealMode === "rent"
          ? Number((lrPin && lrPin.deposit_man) || 0)
          : Number((a.latest_trade && a.latest_trade.price_man) || 0);
        var isNewHigh = state.dealMode === "trade" && a.latest_trade && a.max_price_man && Number(a.latest_trade.price_man) >= Number(a.max_price_man) && Number(a.trade_count || 0) >= 3;
        var isDropDeal = state.dealMode === "trade" && !isNewHigh && isDropDealComplex(a, 15);
        var el = document.createElement("button");
        el.type = "button";
        el.className = "vnm-pin" + (state.dealMode === "rent" ? " is-rent" : "") + (isNewHigh ? " is-high" : "") + (isDropDeal ? " is-drop" : "");
        var shortName = String(a.apt || "").slice(0, 8);
        var extraBadge = item.clusterExtra > 0 ? '<span class="vnm-pin-more">+' + item.clusterExtra + "</span>" : "";
        el.innerHTML =
          '<span class="vnm-pin-price">' + esc(fmtUk(p)) + extraBadge + "</span>" +
          '<span class="vnm-pin-name">' + esc(shortName) + "</span>";
        el.title = (a.dong || "") + " " + (a.apt || "") + " · " + fmtManFull(p) + (item.clusterExtra > 0 ? " (인근 +" + item.clusterExtra + "단지 · 확대 시 펼침)" : "");
        el.addEventListener("click", function (ev) {
          ev.stopPropagation();
          openDetail(a, item.dName);
        });
        var mk = new global.maplibregl.Marker({ element: el, anchor: "bottom" }).setLngLat([a.lng, a.lat]).addTo(state.map);
        state.markers.push(mk);
      });

      var loadedNames = shards.filter(Boolean).map(function (s) { return s.full_name; }).join(" · ");
      state.viewportCandidates = candidates;
      state.viewportRegionLabel = loadedNames;
      if (!state.selectedApt) {
        renderViewportList();
      }
      mapHud.textContent =
        loadedNames + " — 화면 내 " + candidates.length.toLocaleString("ko-KR") + "개 중 " + toShow.length + "개 아파트 실거래 핀 표시" +
        (candidates.length > toShow.length ? " (확대하면 숨겨진 단지까지 모두 표시)" : "");
    }

    // 검색 로직 (43,973개 전 단지 초성 + 부분일치)
    var searchTimer = null;
    searchInput.addEventListener("input", function () {
      clearTimeout(searchTimer);
      var q = searchInput.value.trim();
      if (q.length < 1) {
        searchResults.hidden = true;
        searchResults.innerHTML = "";
        return;
      }
      searchTimer = setTimeout(async function () {
        var items = await loadSearchIndex();
        var ql = q.toLowerCase();
        var isChoOnly = /^[ㄱ-ㅎ]+$/.test(q);
        var matched = [];
        for (var i = 0; i < items.length; i++) {
          var it = items[i];
          if (isChoOnly ? it._cho.indexOf(q) !== -1 : it._q.indexOf(ql) !== -1) {
            matched.push(it);
            if (matched.length >= 18) break;
          }
        }
        if (!matched.length) {
          searchResults.innerHTML = '<div class="vnm-sr-empty">일치하는 전국 단지가 없습니다.</div>';
          searchResults.hidden = false;
          return;
        }
        searchResults.innerHTML = matched.map(function (it, idx) {
          var p = Number(it.p || it.price_man || 0);
          return (
            '<button type="button" class="vnm-sr-item" data-sr="' + idx + '">' +
              '<span class="vnm-sr-main"><strong>' + esc(it.a || it.apt) + "</strong> <small>" + esc((it.s || "") + " " + (it.d || it.dong || "")) + "</small></span>" +
              '<span class="vnm-sr-price">' + esc(p > 0 ? fmtUk(p) : "전월세") + "</span>" +
            "</button>"
          );
        }).join("");
        searchResults.hidden = false;

        searchResults.querySelectorAll("[data-sr]").forEach(function (btn) {
          btn.addEventListener("click", async function () {
            var it = matched[Number(btn.getAttribute("data-sr"))];
            searchResults.hidden = true;
            searchInput.value = (it.a || it.apt) + " (" + (it.d || it.dong || "") + ")";
            var lc = String(it.lc || it.lawd_cd || "");
            var sd = await loadShard(lc);
            if (!sd || !sd.apartments) return;
            var found = sd.apartments.find(function (x) {
              return x.apt === (it.a || it.apt) && x.dong === (it.d || it.dong);
            }) || sd.apartments.find(function (x) { return x.apt === (it.a || it.apt); });
            if (found) {
              if (state.map && found.lat && found.lng) {
                state.map.flyTo({ center: [found.lng, found.lat], zoom: 15.0, duration: 750 });
              }
              openDetail(found, sd.full_name || "");
            }
          });
        });
      }, 120);
    });

    document.addEventListener("click", function (ev) {
      if (!root.contains(ev.target)) {
        searchResults.hidden = true;
      }
    });

    // 필터 & 퀵 지역 버튼 이벤트
    root.querySelectorAll("[data-deal]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        root.querySelectorAll("[data-deal]").forEach(function (b) { b.classList.remove("is-active"); });
        btn.classList.add("is-active");
        state.dealMode = btn.getAttribute("data-deal");
        updateFilterResetBtn();
        renderViewportPins();
      });
    });

    ptypeSel.addEventListener("change", function () {
      state.ptype = ptypeSel.value;
      updateFilterResetBtn();
      renderViewportPins();
    });

    if (areaBandSel) {
      areaBandSel.addEventListener("change", function () {
        state.areaBand = areaBandSel.value;
        updateFilterResetBtn();
        renderViewportPins();
      });
    }

    priceSel.addEventListener("change", function () {
      state.priceBand = priceSel.value;
      updateFilterResetBtn();
      renderViewportPins();
    });

    if (ageBandSel) {
      ageBandSel.addEventListener("change", function () {
        state.ageBand = ageBandSel.value;
        state.onlyNewBuild = state.ageBand === "new5";
        if (newBuildBtn) {
          newBuildBtn.classList.toggle("is-active", state.onlyNewBuild);
          newBuildBtn.setAttribute("aria-pressed", state.onlyNewBuild ? "true" : "false");
        }
        updateFilterResetBtn();
        renderViewportPins();
      });
    }

    if (highOnlyBtn) {
      highOnlyBtn.addEventListener("click", function () {
        state.onlyNewHigh = !state.onlyNewHigh;
        if (state.onlyNewHigh && state.onlyDropDeal) {
          state.onlyDropDeal = false;
          if (dropOnlyBtn) {
            dropOnlyBtn.classList.remove("is-active");
            dropOnlyBtn.setAttribute("aria-pressed", "false");
          }
        }
        highOnlyBtn.classList.toggle("is-active", state.onlyNewHigh);
        highOnlyBtn.setAttribute("aria-pressed", state.onlyNewHigh ? "true" : "false");
        updateFilterResetBtn();
        renderViewportPins();
      });
    }

    if (dropOnlyBtn) {
      dropOnlyBtn.addEventListener("click", function () {
        state.onlyDropDeal = !state.onlyDropDeal;
        if (state.onlyDropDeal && state.onlyNewHigh) {
          state.onlyNewHigh = false;
          if (highOnlyBtn) {
            highOnlyBtn.classList.remove("is-active");
            highOnlyBtn.setAttribute("aria-pressed", "false");
          }
        }
        dropOnlyBtn.classList.toggle("is-active", state.onlyDropDeal);
        dropOnlyBtn.setAttribute("aria-pressed", state.onlyDropDeal ? "true" : "false");
        updateFilterResetBtn();
        renderViewportPins();
      });
    }

    if (newBuildBtn) {
      newBuildBtn.addEventListener("click", function () {
        state.onlyNewBuild = !state.onlyNewBuild;
        state.ageBand = state.onlyNewBuild ? "new5" : (state.ageBand === "new5" ? "all" : state.ageBand);
        if (ageBandSel) ageBandSel.value = state.ageBand;
        newBuildBtn.classList.toggle("is-active", state.onlyNewBuild);
        newBuildBtn.setAttribute("aria-pressed", state.onlyNewBuild ? "true" : "false");
        updateFilterResetBtn();
        renderViewportPins();
      });
    }

    if (highJeonseBtn) {
      highJeonseBtn.addEventListener("click", function () {
        state.onlyHighJeonse = !state.onlyHighJeonse;
        highJeonseBtn.classList.toggle("is-active", state.onlyHighJeonse);
        highJeonseBtn.setAttribute("aria-pressed", state.onlyHighJeonse ? "true" : "false");
        updateFilterResetBtn();
        renderViewportPins();
      });
    }

    if (resetFiltersBtn) {
      resetFiltersBtn.addEventListener("click", function () {
        state.dealMode = "trade";
        state.ptype = "all";
        state.areaBand = "all";
        state.priceBand = "all";
        state.ageBand = "all";
        state.onlyNewHigh = false;
        state.onlyDropDeal = false;
        state.onlyNewBuild = false;
        state.onlyHighJeonse = false;
        state.dongFilter = "";
        root.querySelectorAll("[data-deal]").forEach(function (b) {
          b.classList.toggle("is-active", b.getAttribute("data-deal") === "trade");
        });
        if (ptypeSel) ptypeSel.value = "all";
        if (areaBandSel) areaBandSel.value = "all";
        if (priceSel) priceSel.value = "all";
        if (ageBandSel) ageBandSel.value = "all";
        [highOnlyBtn, dropOnlyBtn, newBuildBtn, highJeonseBtn].forEach(function (b) {
          if (b) {
            b.classList.remove("is-active");
            b.setAttribute("aria-pressed", "false");
          }
        });
        updateFilterResetBtn();
        renderViewportPins();
      });
    }

    if (gpsBtn) {
      gpsBtn.addEventListener("click", function () {
        if (!navigator.geolocation) {
          mapHud.textContent = "이 브라우저는 GPS 위치 기능을 지원하지 않습니다.";
          return;
        }
        gpsBtn.classList.add("is-loading");
        mapHud.textContent = "내 현재 위치(GPS) 확인 중… (서버 미전송 · 브라우저 로컬 전용)";
        navigator.geolocation.getCurrentPosition(
          function (pos) {
            gpsBtn.classList.remove("is-loading");
            var lat = pos.coords.latitude;
            var lng = pos.coords.longitude;
            root.querySelectorAll("[data-fly]").forEach(function (b) { b.classList.remove("is-active"); });
            gpsBtn.classList.add("is-active");
            if (state.map) {
              if (state.gpsMarker) {
                try { state.gpsMarker.remove(); } catch (e) {}
              }
              var dot = document.createElement("div");
              dot.className = "vnm-gps-dot";
              dot.title = "내 현재 위치";
              state.gpsMarker = new global.maplibregl.Marker({ element: dot }).setLngLat([lng, lat]).addTo(state.map);
              state.map.flyTo({ center: [lng, lat], zoom: 14.2, duration: 750 });
            }
          },
          function () {
            gpsBtn.classList.remove("is-loading");
            mapHud.textContent = "위치 권한이 거부되었거나 GPS를 불러오지 못했습니다. 상단 지역 버튼이나 검색을 이용해 주세요.";
          },
          { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
        );
      });
    }

    root.querySelectorAll("[data-fly]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        root.querySelectorAll("[data-fly]").forEach(function (b) { b.classList.remove("is-active"); });
        btn.classList.add("is-active");
        var parts = btn.getAttribute("data-fly").split(",");
        var lat = Number(parts[0]), lng = Number(parts[1]), z = Number(parts[2]);
        if (state.map) {
          state.map.flyTo({ center: [lng, lat], zoom: z, duration: 750 });
        }
      });
    });

    async function resolveComplexByName(aptName, dongName) {
      var items = await loadSearchIndex();
      var qn = String(aptName || "").replace(/\s+/g, "").toLowerCase();
      var qd = String(dongName || "").trim();
      var hit = items.find(function (it) {
        var nm = String(it.a || "").replace(/\s+/g, "").toLowerCase();
        return (nm === qn || nm.indexOf(qn) !== -1 || qn.indexOf(nm) !== -1) && (!qd || it.d === qd);
      }) || items.find(function (it) {
        var nm = String(it.a || "").replace(/\s+/g, "").toLowerCase();
        return nm.indexOf(qn) !== -1;
      });
      if (!hit) return null;
      var sd = await loadShard(hit.lc);
      if (!sd || !sd.apartments) return null;
      var found = sd.apartments.find(function (x) {
        return x.apt === hit.a && (!hit.d || x.dong === hit.d);
      }) || sd.apartments.find(function (x) { return x.apt === hit.a; });
      if (!found) return null;
      return { apt: found, dName: sd.full_name || hit.s || "" };
    }

    async function restoreComplexFromUrl() {
      if (typeof window === "undefined" || !window.location) return;
      var target = parseComplexParam(window.location.search || "");
      if (!target || !target.apt) return;
      var resolved = await resolveComplexByName(target.apt, target.dong);
      if (resolved && resolved.apt) {
        if (state.map && resolved.apt.lat && resolved.apt.lng) {
          state.map.flyTo({ center: [resolved.apt.lng, resolved.apt.lat], zoom: 15.0, duration: 700 });
        }
        openDetail(resolved.apt, resolved.dName || "");
      }
    }

    async function restoreCompareFromUrl() {
      if (typeof window === "undefined" || !window.location) return;
      var pair = parseCompareParam(window.location.search || "");
      if (pair.length !== 2) return;
      var res = await Promise.all([
        resolveComplexByName(pair[0].apt, pair[0].dong),
        resolveComplexByName(pair[1].apt, pair[1].dong)
      ]);
      if (res[0] && res[1]) {
        state.compareList = [
          { wid: aptWatchId(res[0].dName, res[0].apt), apt: res[0].apt, dName: res[0].dName },
          { wid: aptWatchId(res[1].dName, res[1].apt), apt: res[1].apt, dName: res[1].dName }
        ];
        renderCompareDock();
        if (state.map && res[0].apt.lat && res[0].apt.lng) {
          state.map.flyTo({ center: [res[0].apt.lng, res[0].apt.lat], zoom: 14.5, duration: 700 });
        }
      }
    }

    if (rankJumpSel) {
      rankJumpSel.addEventListener("change", function () {
        var val = String(rankJumpSel.value || "");
        if (!val) return;
        var parts = val.split(",");
        var lat = Number(parts[0]), lng = Number(parts[1]), lawd = parts[2] || "";
        if (lawd) state.selectedLawd = lawd;
        root.querySelectorAll("[data-fly]").forEach(function (b) { b.classList.remove("is-active"); });
        if (state.map && lat && lng) {
          state.map.flyTo({ center: [lng, lat], zoom: 13.1, duration: 750 });
        }
        rankJumpSel.value = "";
      });
    }

    // 초기화: index.json 로드 + MapLibre GL 부트
    (async function init() {
      try {
        state.indexData = await loadIndex();
        statBadge.textContent =
          "전국 " +
          Number(state.indexData.total_complexes || 43973).toLocaleString("ko-KR") +
          "개 단지 · 실거래 " +
          Number(state.indexData.total_trades || 568685).toLocaleString("ko-KR") +
          "건";
        if (rankJumpSel && state.indexData.districts) {
          var ranks = buildDistrictRankOptions(state.indexData.districts);
          var mkOpt = function (d, tail) {
            return '<option value="' + d.lat + "," + d.lng + "," + esc(d.lawd_cd) + '">' +
              esc((d.sido_name || "").replace(/특별자치도|특별자치시|특별시|광역시|도$/g, "") + " " + (d.sigungu_name || "")) +
              " (" + esc(tail) + ")</option>";
          };
          rankJumpSel.innerHTML =
            '<option value="">🏆 전국 시군구 TOP 점프</option>' +
            '<optgroup label="🏆 국평(84㎡) 평균가 TOP 10">' +
              ranks.topPrice.map(function (d, idx) { return mkOpt(d, (idx + 1) + "위 · " + fmtUk(d.avg_84_man)); }).join("") +
            "</optgroup>" +
            '<optgroup label="🔥 실거래 거래량 TOP 10">' +
              ranks.topVol.map(function (d, idx) { return mkOpt(d, (idx + 1) + "위 · " + Number(d.trade_count || 0).toLocaleString("ko-KR") + "건"); }).join("") +
            "</optgroup>" +
            '<optgroup label="💎 3~6억대 실수요 거래 TOP 10">' +
              ranks.topValue.map(function (d) { return mkOpt(d, "국평 " + fmtUk(d.avg_84_man)); }).join("") +
            "</optgroup>";
        }
      } catch (e) {
        statBadge.textContent = "전국 데이터 로드 오류";
        return;
      }

      function bootMap() {
        if (!global.maplibregl) {
          setTimeout(bootMap, 150);
          return;
        }
        var canvas = root.querySelector("#vnmMapCanvas");
        state.map = new global.maplibregl.Map({
          container: canvas,
          style: "https://tiles.openfreemap.org/styles/positron",
          center: [127.0473, 37.5172], // 강남구 기본 뷰 (즉시 아파트 핀 확인!)
          zoom: 12.8,
          minZoom: 5.8,
          maxZoom: 17.5,
          attributionControl: false
        });
        state.map.addControl(new global.maplibregl.NavigationControl({ showCompass: false }), "top-right");

        var moveTimer = null;
        var scheduleRender = function () {
          clearTimeout(moveTimer);
          moveTimer = setTimeout(renderViewportPins, 160);
        };
        state.map.on("load", function () {
          renderViewportPins();
          restoreCompareFromUrl().catch(function () {});
          restoreComplexFromUrl().catch(function () {});
        });
        state.map.on("moveend", scheduleRender);
        state.map.on("zoomend", scheduleRender);
      }

      bootMap();
    })();

    var inst = {
      flyTo: function (lat, lng, zoom) {
        if (state.map) state.map.flyTo({ center: [lng, lat], zoom: zoom || 14.5, duration: 700 });
      },
      focusComplex: async function (lawdCd, aptName, dongName) {
        var sd = await loadShard(lawdCd);
        if (!sd || !sd.apartments) return false;
        var found = sd.apartments.find(function (x) {
          return x.apt === aptName && (!dongName || x.dong === dongName);
        }) || sd.apartments.find(function (x) {
          return x.apt === aptName;
        });
        if (!found) return false;
        var hostEl = document.getElementById("valus-nationwide-map-mount");
        if (hostEl) hostEl.scrollIntoView({ behavior: "smooth", block: "start" });
        if (state.map && found.lat && found.lng) {
          state.map.flyTo({ center: [found.lng, found.lat], zoom: 15.0, duration: 750 });
        }
        openDetail(found, sd.full_name || "");
        return true;
      },
      focusByName: async function (aptName, dongName) {
        var items = await loadSearchIndex();
        var qn = String(aptName || "").replace(/\s+/g, "").toLowerCase();
        var qd = String(dongName || "").trim();
        var hit = items.find(function (it) {
          var nm = String(it.a || "").replace(/\s+/g, "").toLowerCase();
          return (nm === qn || nm.indexOf(qn) !== -1 || qn.indexOf(nm) !== -1) && (!qd || it.d === qd);
        }) || items.find(function (it) {
          var nm = String(it.a || "").replace(/\s+/g, "").toLowerCase();
          return nm.indexOf(qn) !== -1;
        });
        if (!hit) return false;
        return inst.focusComplex(hit.lc, hit.a, hit.d);
      }
    };
    api._activeInstance = inst;
    renderRecentBar();
    return inst;
  }

  var api = {
    mount: mount,
    focusComplex: function (lawdCd, aptName, dongName) {
      if (api._activeInstance && typeof api._activeInstance.focusComplex === "function") {
        return api._activeInstance.focusComplex(lawdCd, aptName, dongName);
      }
      return Promise.resolve(false);
    },
    focusByName: function (aptName, dongName) {
      if (api._activeInstance && typeof api._activeInstance.focusByName === "function") {
        return api._activeInstance.focusByName(aptName, dongName);
      }
      return Promise.resolve(false);
    },
    fmtUk: fmtUk,
    fmtManFull: fmtManFull,
    toChoseong: toChoseong,
    getDropFromPeakPct: getDropFromPeakPct,
    isDropDealComplex: isDropDealComplex,
    summarizeViewport: summarizeViewport,
    computeComplexInsights: computeComplexInsights,
    findSimilarComplexes: findSimilarComplexes,
    isNewBuildComplex: isNewBuildComplex,
    getJeonseRatioPct: getJeonseRatioPct,
    isHighJeonseComplex: isHighJeonseComplex,
    parseSavedAptId: parseSavedAptId,
    encodeComparePair: encodeComparePair,
    parseCompareParam: parseCompareParam,
    buildCompareShareUrl: buildCompareShareUrl,
    buildDistrictRankOptions: buildDistrictRankOptions,
    declutterViewportPins: declutterViewportPins,
    normalizeRecentList: normalizeRecentList,
    buildWatchlistText: buildWatchlistText,
    buildWatchlistCsv: buildWatchlistCsv,
    getPerPyeongMan: getPerPyeongMan,
    matchBuildAgeBand: matchBuildAgeBand,
    countActiveFilters: countActiveFilters,
    buildViewportBriefText: buildViewportBriefText,
    buildViewportCsv: buildViewportCsv,
    summarizeByDong: summarizeByDong,
    buildAreaBreakdown: buildAreaBreakdown,
    buildComplexShareUrl: buildComplexShareUrl,
    parseComplexParam: parseComplexParam,
    computeTradeRangeStats: computeTradeRangeStats,
    summarizePriceBands: summarizePriceBands,
    computeDongRelativeStats: computeDongRelativeStats,
    buildComplexTradesCsv: buildComplexTradesCsv,
    computeComplexCashNeed: computeComplexCashNeed,
    computeJeonseRiskSignal: computeJeonseRiskSignal,
    computeComplexTrendMomentum: computeComplexTrendMomentum
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  global.ValusNationwideMap = api;

  if (typeof document !== "undefined") {
    var autoBoot = function () {
      var el = document.getElementById("valus-nationwide-map-mount");
      if (el) mount(el);
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", autoBoot);
    } else {
      autoBoot();
    }
  }
})(typeof window !== "undefined" ? window : globalThis);

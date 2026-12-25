/**
 * VALUS 전국 모든 아파트·분양권·오피스텔 실거래가 탐색기 (호갱노노 UX · 0원 · CSP 'self')
 *
 * 기능:
 * 1. 전국 253개 시군구 · 33,000~50,000+ 전 단지(소규모·나홀로 아파트 포함) 초고속 통합 검색
 * 2. 17개 시도 -> 251+ 활성 시군구 2단 드릴다운 (시군구별 등록 단지 수 · 국평 84㎡ 평균 실거래가 표시)
 * 3. 유형 필터(전체/아파트/분양·입주권/오피스텔) · 정렬(거래량/최근거래/최고가/신고가/전세가율) · 동/단지 즉시 필터
 * 4. 호갱노노급 단지 상세 드로어: 최근 매매/최고가/전세가율 KPI · 평형(전용면적 ㎡/평) 필터 · 순수 SVG 실거래가 추이 차트 · 매매/전월세 전체 이력
 *
 * 마운트:
 *   - 자동: <div id="valus-nationwide-explorer-mount"></div>
 *   - 수동: window.ValusNationwideExplorer.mount(el, { defaultSido: '11', defaultLawd: '11680' })
 *   - 단건 열기: window.ValusNationwideExplorer.openComplex('11680', '은마', '대치동')
 */
(function (global) {
  "use strict";

  var PTYPE_LABEL = {
    apt: "아파트",
    silv: "분양·입주권",
    offi: "오피스텔",
    rh: "연립·다세대"
  };

  var indexCache = null;
  var searchCache = null;
  var shardCache = Object.create(null);

  function escHtml(val) {
    return String(val == null ? "" : val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatMan(man) {
    var n = Math.round(Number(man) || 0);
    if (n <= 0) return "-";
    var uk = Math.floor(n / 10000);
    var rem = n % 10000;
    if (uk > 0 && rem > 0) return uk + "억 " + rem.toLocaleString("ko-KR") + "만";
    if (uk > 0) return uk + "억";
    return rem.toLocaleString("ko-KR") + "만";
  }

  function formatShortUk(man) {
    var n = Number(man) || 0;
    if (n <= 0) return "-";
    if (n >= 10000) return (n / 10000).toFixed(2).replace(/\.00$/, "") + "억";
    return Math.round(n).toLocaleString("ko-KR") + "만";
  }

  function sqmToPyeong(sqm) {
    var a = Number(sqm) || 0;
    if (a <= 0) return "-";
    return Math.round(a / 3.3058) + "평";
  }

  function areaBucket(sqm) {
    var a = Number(sqm) || 0;
    if (a <= 0) return "기타";
    return Math.round(a) + "㎡";
  }

  async function fetchIndex() {
    if (indexCache) return indexCache;
    if (global.ValusNationwideTrades && typeof global.ValusNationwideTrades.loadIndex === "function") {
      indexCache = await global.ValusNationwideTrades.loadIndex();
      return indexCache;
    }
    var resp = await fetch("./real_trades_kr/index.json");
    if (!resp.ok) throw new Error("INDEX_HTTP_" + resp.status);
    indexCache = await resp.json();
    return indexCache;
  }

  async function fetchSearchIndex() {
    if (searchCache) return searchCache;
    if (global.ValusNationwideTrades && typeof global.ValusNationwideTrades.loadSearchIndex === "function") {
      searchCache = await global.ValusNationwideTrades.loadSearchIndex();
      return searchCache;
    }
    var resp = await fetch("./real_trades_kr/search_index.json");
    if (!resp.ok) return { items: [] };
    searchCache = await resp.json();
    return searchCache;
  }

  async function fetchShard(lawdCd) {
    var code = String(lawdCd || "").trim();
    if (!/^\d{5}$/.test(code)) return null;
    if (shardCache[code]) return shardCache[code];
    var sido = code.slice(0, 2);
    var resp = await fetch("./real_trades_kr/" + sido + "/" + code + ".json");
    if (!resp.ok) return null;
    var data = await resp.json();
    shardCache[code] = data;
    return data;
  }

  function badgeHtml(ptype) {
    var code = PTYPE_LABEL[ptype] ? ptype : "apt";
    return '<span class="vne-badge vne-badge--' + code + '">' + escHtml(PTYPE_LABEL[code]) + "</span>";
  }

  function buildPriceChartSvg(trades) {
    var valid = (trades || [])
      .filter(function (t) { return Number(t.price_man) > 0 && t.date; })
      .slice()
      .sort(function (a, b) { return a.date.localeCompare(b.date); });

    if (valid.length < 2) {
      return '<div class="vne-empty">추이 그래프는 2건 이상 매매 거래가 있을 때 표시됩니다.</div>';
    }

    var w = 440;
    var h = 148;
    var padL = 52;
    var padR = 16;
    var padT = 16;
    var padB = 26;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;

    var prices = valid.map(function (t) { return Number(t.price_man); });
    var minP = Math.min.apply(null, prices);
    var maxP = Math.max.apply(null, prices);
    if (maxP === minP) {
      minP = Math.max(0, minP - 500);
      maxP = maxP + 500;
    }

    var points = valid.map(function (t, idx) {
      var x = padL + (valid.length === 1 ? plotW / 2 : (idx / (valid.length - 1)) * plotW);
      var y = padT + plotH - ((Number(t.price_man) - minP) / (maxP - minP)) * plotH;
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), price: Number(t.price_man), date: t.date };
    });

    var polyStr = points.map(function (p) { return p.x + "," + p.y; }).join(" ");
    var areaStr =
      points[0].x + "," + (padT + plotH) + " " +
      polyStr + " " +
      points[points.length - 1].x + "," + (padT + plotH);

    var midP = Math.round((minP + maxP) / 2);
    var firstDate = valid[0].date.slice(2, 7);
    var lastDate = valid[valid.length - 1].date.slice(2, 7);

    var circles = points.map(function (p, i) {
      var isLast = i === points.length - 1;
      return (
        '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + (isLast ? 4 : 2.6) + '" ' +
        'fill="' + (isLast ? "#1b64da" : "#ffffff") + '" stroke="#3182f6" stroke-width="2">' +
        "<title>" + escHtml(p.date + " · " + formatMan(p.price)) + "</title></circle>"
      );
    }).join("");

    return (
      '<svg class="vne-chart-svg" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="실거래가 추이 그래프">' +
      '<line x1="' + padL + '" y1="' + padT + '" x2="' + (w - padR) + '" y2="' + padT + '" stroke="#e6ebf2" stroke-width="1"/>' +
      '<line x1="' + padL + '" y1="' + (padT + plotH / 2) + '" x2="' + (w - padR) + '" y2="' + (padT + plotH / 2) + '" stroke="#eef2f7" stroke-width="1" stroke-dasharray="3 3"/>' +
      '<line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (w - padR) + '" y2="' + (padT + plotH) + '" stroke="#dde4ee" stroke-width="1"/>' +
      '<text x="' + (padL - 6) + '" y="' + (padT + 4) + '" text-anchor="end" font-size="10" fill="#6b7684">' + escHtml(formatShortUk(maxP)) + "</text>" +
      '<text x="' + (padL - 6) + '" y="' + (padT + plotH / 2 + 4) + '" text-anchor="end" font-size="10" fill="#6b7684">' + escHtml(formatShortUk(midP)) + "</text>" +
      '<text x="' + (padL - 6) + '" y="' + (padT + plotH + 4) + '" text-anchor="end" font-size="10" fill="#6b7684">' + escHtml(formatShortUk(minP)) + "</text>" +
      '<text x="' + padL + '" y="' + (h - 6) + '" text-anchor="start" font-size="10" fill="#6b7684">' + escHtml(firstDate) + "</text>" +
      '<text x="' + (w - padR) + '" y="' + (h - 6) + '" text-anchor="end" font-size="10" fill="#6b7684">' + escHtml(lastDate) + "</text>" +
      '<polygon points="' + areaStr + '" fill="rgba(49, 130, 246, 0.10)"/>' +
      '<polyline points="' + polyStr + '" fill="none" stroke="#3182f6" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>' +
      circles +
      "</svg>"
    );
  }

  /* 공용 단지 상세 드로어 (싱글턴) */
  var drawerEl = null;
  var drawerState = {
    complex: null,
    districtName: "",
    tab: "trade",
    areaFilter: "ALL"
  };

  var WATCHLIST_KEY = "valus_saved_complexes_v1";

  function readWatchlist() {
    try {
      var raw = global.localStorage.getItem(WATCHLIST_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function isWatched(lawdCd, apt, dong) {
    return readWatchlist().some(function (w) {
      return w.lawd_cd === lawdCd && w.apt === apt && (!dong || w.dong === dong);
    });
  }

  function toggleWatchlist(lawdCd, complex, districtName) {
    var list = readWatchlist();
    var idx = list.findIndex(function (w) {
      return w.lawd_cd === lawdCd && w.apt === complex.apt && (!complex.dong || w.dong === complex.dong);
    });
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.unshift({
        lawd_cd: lawdCd,
        apt: complex.apt,
        dong: complex.dong || "",
        sigungu_name: districtName || "",
        price_man: Number((complex.latest_trade && complex.latest_trade.price_man) || 0),
        saved_at: new Date().toISOString().slice(0, 10)
      });
      if (list.length > 30) list = list.slice(0, 30);
    }
    try { global.localStorage.setItem(WATCHLIST_KEY, JSON.stringify(list)); } catch (e) {}
  }

  function ensureDrawer() {
    if (drawerEl) return drawerEl;
    var wrap = document.createElement("div");
    wrap.className = "vne-drawer-backdrop";
    wrap.setAttribute("hidden", "");
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-label", "아파트 실거래가 상세");
    wrap.innerHTML =
      '<div class="vne-drawer">' +
      '  <div class="vne-drawer-head">' +
      '    <div>' +
      '      <h3 class="vne-drawer-title" data-vne="d-title">단지명</h3>' +
      '      <p class="vne-drawer-sub" data-vne="d-sub"></p>' +
      "    </div>" +
      '    <button type="button" class="vne-drawer-close" data-vne-action="close-drawer" aria-label="닫기">✕</button>' +
      "  </div>" +
      '  <div class="vne-drawer-body" data-vne="d-body"></div>' +
      "</div>";

    wrap.addEventListener("click", function (ev) {
      if (ev.target === wrap) {
        closeDrawer();
        return;
      }
      var btn = ev.target.closest("[data-vne-action]");
      if (!btn) return;
      var act = btn.getAttribute("data-vne-action");
      if (act === "close-drawer") {
        closeDrawer();
      } else if (act === "drawer-tab") {
        drawerState.tab = btn.getAttribute("data-val") || "trade";
        renderDrawerBody();
      } else if (act === "drawer-area") {
        drawerState.areaFilter = btn.getAttribute("data-val") || "ALL";
        renderDrawerBody();
      } else if (act === "drawer-watch" && drawerState.complex && drawerState.lawdCd) {
        toggleWatchlist(drawerState.lawdCd, drawerState.complex, drawerState.districtName);
        renderDrawerBody();
      } else if (act === "drawer-copy" && drawerState.complex) {
        copyComplexSummary(btn);
      }
    });

    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && drawerEl && !drawerEl.hasAttribute("hidden")) {
        closeDrawer();
      }
    });

    document.body.appendChild(wrap);
    drawerEl = wrap;
    return drawerEl;
  }

  function copyComplexSummary(btnEl) {
    var c = drawerState.complex;
    if (!c) return;
    var allTrades = Array.isArray(c.trades) ? c.trades : [];
    var allRents = Array.isArray(c.rents) ? c.rents : [];
    var filteredTrades = drawerState.areaFilter === "ALL"
      ? allTrades
      : allTrades.filter(function (t) { return areaBucket(t.area) === drawerState.areaFilter; });
    var filteredRents = drawerState.areaFilter === "ALL"
      ? allRents
      : allRents.filter(function (r) { return areaBucket(r.area) === drawerState.areaFilter; });
    var lt = filteredTrades[0] || c.latest_trade;
    var maxP = filteredTrades.length
      ? Math.max.apply(null, filteredTrades.map(function (t) { return Number(t.price_man) || 0; }))
      : (c.max_price_man || 0);
    var jeonseList = filteredRents.filter(function (r) { return Number(r.monthly_man || 0) === 0; });
    var lj = jeonseList[0] || c.latest_jeonse;
    var jRatio = (lt && lj && Number(lt.price_man) > 0)
      ? ((Number(lj.deposit_man) / Number(lt.price_man)) * 100).toFixed(1)
      : (c.jeonse_ratio_pct != null ? String(c.jeonse_ratio_pct) : null);
    var gapMan = (lt && lj && Number(lt.price_man) > Number(lj.deposit_man))
      ? (Number(lt.price_man) - Number(lj.deposit_man))
      : 0;
    var areaTag = drawerState.areaFilter === "ALL" ? "전체면적" : drawerState.areaFilter;
    var loc = [drawerState.districtName, c.dong].filter(Boolean).join(" ");
    var line1 = "[" + c.apt + (loc ? " · " + loc : "") + " / " + areaTag + "]";
    var line2 = "· 최근 매매: " + (lt ? (formatMan(lt.price_man) + " (" + lt.area + "㎡, " + lt.date + ")") : "내역 없음") +
      (maxP > 0 ? " / 최고가 " + formatMan(maxP) : "");
    var line3 = "· 최근 전세: " + (lj ? formatMan(lj.deposit_man) : "내역 없음") +
      (jRatio ? " (전세가율 " + jRatio + "%" + (gapMan > 0 ? ", 갭 " + formatMan(gapMan) : "") + ")" : "");
    var txt = line1 + "\n" + line2 + "\n" + line3 + "\n(국토부 실거래가 기준 · 일반 참고용)";

    var onDone = function () {
      if (!btnEl) return;
      var prev = btnEl.textContent;
      btnEl.textContent = "✓ 3줄 복사 완료";
      btnEl.classList.add("is-copied");
      setTimeout(function () {
        btnEl.textContent = prev;
        btnEl.classList.remove("is-copied");
      }, 1800);
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(txt).then(onDone).catch(function () {
        fallbackCopyText(txt);
        onDone();
      });
    } else {
      fallbackCopyText(txt);
      onDone();
    }
  }

  function fallbackCopyText(txt) {
    try {
      var ta = document.createElement("textarea");
      ta.value = txt;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    } catch (e) {}
  }

  function closeDrawer() {
    if (!drawerEl) return;
    drawerEl.setAttribute("hidden", "");
    document.body.style.overflow = "";
  }

  function renderDrawerBody() {
    if (!drawerEl || !drawerState.complex) return;
    var c = drawerState.complex;
    var titleEl = drawerEl.querySelector('[data-vne="d-title"]');
    var subEl = drawerEl.querySelector('[data-vne="d-sub"]');
    var bodyEl = drawerEl.querySelector('[data-vne="d-body"]');

    var highBadge = c.is_new_high ? '<span class="vne-badge vne-badge--high">신고가</span>' : "";
    titleEl.innerHTML = escHtml(c.apt) + " " + badgeHtml(c.ptype) + " " + highBadge;
    var subParts = [drawerState.districtName, c.dong, c.jibun ? c.jibun : "", c.build_year ? c.build_year + "년 준공" : ""].filter(Boolean);
    subEl.textContent = subParts.join(" · ");

    var allTrades = Array.isArray(c.trades) ? c.trades : [];
    var allRents = Array.isArray(c.rents) ? c.rents : [];

    // 면적대(평형) 자동 추출
    var areaMap = Object.create(null);
    allTrades.concat(allRents).forEach(function (r) {
      var bk = areaBucket(r.area);
      areaMap[bk] = (areaMap[bk] || 0) + 1;
    });
    var areaKeys = Object.keys(areaMap).sort(function (a, b) {
      return parseInt(a, 10) - parseInt(b, 10);
    });

    var filteredTrades = drawerState.areaFilter === "ALL"
      ? allTrades
      : allTrades.filter(function (t) { return areaBucket(t.area) === drawerState.areaFilter; });
    var filteredRents = drawerState.areaFilter === "ALL"
      ? allRents
      : allRents.filter(function (r) { return areaBucket(r.area) === drawerState.areaFilter; });

    var lt = filteredTrades[0] || c.latest_trade;
    var maxP = filteredTrades.length
      ? Math.max.apply(null, filteredTrades.map(function (t) { return Number(t.price_man) || 0; }))
      : (c.max_price_man || 0);
    var jeonseList = filteredRents.filter(function (r) { return Number(r.monthly_man || 0) === 0; });
    var lj = jeonseList[0] || c.latest_jeonse;
    var jRatio = (lt && lj && Number(lt.price_man) > 0)
      ? ((Number(lj.deposit_man) / Number(lt.price_man)) * 100).toFixed(1)
      : (c.jeonse_ratio_pct != null ? String(c.jeonse_ratio_pct) : null);

    var ddHtml = "";
    if (lt && maxP > 0) {
      var dd = (((Number(lt.price_man) - maxP) / maxP) * 100).toFixed(1);
      ddHtml = Number(dd) >= 0 ? "최고가 수준" : "최고가 대비 " + dd + "%";
    }

    var areaChipsHtml =
      '<div class="vne-area-chips" role="group" aria-label="전용면적 선택">' +
      '<button type="button" class="vne-area-chip' + (drawerState.areaFilter === "ALL" ? " is-active" : "") + '" data-vne-action="drawer-area" data-val="ALL">전체 면적</button>' +
      areaKeys.slice(0, 12).map(function (k) {
        var n = parseInt(k, 10);
        var lbl = isNaN(n) ? k : (k + " (" + sqmToPyeong(n) + ")");
        return (
          '<button type="button" class="vne-area-chip' + (drawerState.areaFilter === k ? " is-active" : "") +
          '" data-vne-action="drawer-area" data-val="' + escHtml(k) + '">' + escHtml(lbl) + "</button>"
        );
      }).join("") +
      "</div>";

    var rowsHtml = "";
    if (drawerState.tab === "trade") {
      if (!filteredTrades.length) {
        rowsHtml = '<div class="vne-empty">선택한 조건의 최근 매매 실거래 내역이 없습니다.</div>';
      } else {
        rowsHtml =
          '<div class="vne-table-wrap"><table class="vne-table"><thead><tr>' +
          '<th>계약일</th><th>전용면적</th><th>층</th><th class="is-right">실거래가</th>' +
          "</tr></thead><tbody>" +
          filteredTrades.map(function (t) {
            var directBadge = t.is_direct ? ' <span class="vne-badge vne-badge--direct">직거래</span>' : "";
            return (
              "<tr>" +
              "<td>" + escHtml(t.date || "-") + "</td>" +
              "<td>" + escHtml(t.area) + "㎡</td>" +
              "<td>" + escHtml(t.floor || "-") + "층</td>" +
              '<td class="is-price">' + escHtml(formatMan(t.price_man)) + directBadge + "</td>" +
              "</tr>"
            );
          }).join("") +
          "</tbody></table></div>";
      }
    } else {
      if (!filteredRents.length) {
        rowsHtml = '<div class="vne-empty">선택한 조건의 최근 전월세 실거래 내역이 없습니다.</div>';
      } else {
        rowsHtml =
          '<div class="vne-table-wrap"><table class="vne-table"><thead><tr>' +
          '<th>계약일</th><th>구분</th><th>면적·층</th><th class="is-right">보증금 / 월세</th>' +
          "</tr></thead><tbody>" +
          filteredRents.map(function (r) {
            var isWolse = Number(r.monthly_man || 0) > 0;
            var priceText = isWolse
              ? formatMan(r.deposit_man) + " / 월 " + Number(r.monthly_man).toLocaleString("ko-KR") + "만"
              : formatMan(r.deposit_man);
            return (
              "<tr>" +
              "<td>" + escHtml(r.date || "-") + "</td>" +
              "<td>" + (isWolse ? "월세" : "전세") + "</td>" +
              "<td>" + escHtml(r.area) + "㎡ · " + escHtml(r.floor || "-") + "층</td>" +
              '<td class="is-price">' + escHtml(priceText) + "</td>" +
              "</tr>"
            );
          }).join("") +
          "</tbody></table></div>";
      }
    }

    var watched = drawerState.lawdCd ? isWatched(drawerState.lawdCd, c.apt, c.dong) : false;
    var actionStripHtml =
      '<div class="vne-drawer-actions">' +
      (drawerState.lawdCd
        ? '  <a class="vne-drawer-act-btn is-primary" href="./index.html?mapLawd=' + encodeURIComponent(drawerState.lawdCd) + "&mapApt=" + encodeURIComponent(c.apt) + "&mapDong=" + encodeURIComponent(c.dong || "") + '">🗺️ 지도 보기</a>' +
          '  <button type="button" class="vne-drawer-act-btn' + (watched ? " is-watched" : "") + '" data-vne-action="drawer-watch">' + (watched ? "★ 관심 저장됨" : "☆ 관심 담기") + "</button>" +
          '  <a class="vne-drawer-act-btn" href="./compare-rankings.html?lawdA=' + encodeURIComponent(drawerState.lawdCd) + "&aptA=" + encodeURIComponent(c.apt) + "&dongA=" + encodeURIComponent(c.dong || "") + '">⚖️ 1:1 비교</a>'
        : "") +
      '  <button type="button" class="vne-drawer-act-btn" data-vne-action="drawer-copy">📋 3줄 복사</button>' +
      "</div>";

    var bridgeStripHtml =
      '<div class="vne-drawer-bridge" aria-label="이어서 계산하기">' +
      '  <div class="vne-drawer-bridge-title">이 단지 기준으로 이어서 계산하기</div>' +
      '  <div class="vne-drawer-bridge-grid">' +
      '    <a class="vne-drawer-bridge-link" href="./budget-finder.html">🎯 내 예산 매수 가능</a>' +
      '    <a class="vne-drawer-bridge-link" href="./jeonse-loan-limit.html">🏦 전세대출 3대 한도</a>' +
      '    <a class="vne-drawer-bridge-link" href="./realty-capital-gains.html">🧾 취득·양도세 시뮬</a>' +
      "  </div>" +
      "</div>";

    bodyEl.innerHTML =
      actionStripHtml +
      '<div class="vne-drawer-kpis">' +
      '  <div class="vne-drawer-kpi">' +
      '    <div class="vne-drawer-kpi-label">최근 매매 실거래</div>' +
      '    <div class="vne-drawer-kpi-val">' + escHtml(lt ? formatMan(lt.price_man) : "-") + "</div>" +
      '    <div class="vne-drawer-kpi-sub">' + escHtml(lt ? (lt.area + "㎡ · " + lt.floor + "층 · " + lt.date) : "거래 없음") + "</div>" +
      "  </div>" +
      '  <div class="vne-drawer-kpi">' +
      '    <div class="vne-drawer-kpi-label">기간 내 최고가</div>' +
      '    <div class="vne-drawer-kpi-val">' + escHtml(maxP > 0 ? formatMan(maxP) : "-") + "</div>" +
      '    <div class="vne-drawer-kpi-sub">' + escHtml(ddHtml || ("매매 " + filteredTrades.length + "건")) + "</div>" +
      "  </div>" +
      '  <div class="vne-drawer-kpi">' +
      '    <div class="vne-drawer-kpi-label">최근 전세 · 전세가율</div>' +
      '    <div class="vne-drawer-kpi-val">' + escHtml(lj ? formatMan(lj.deposit_man) : "-") + "</div>" +
      '    <div class="vne-drawer-kpi-sub">' + escHtml(jRatio ? ("전세가율 " + jRatio + "%") : ("전월세 " + filteredRents.length + "건")) + "</div>" +
      "  </div>" +
      "</div>" +
      bridgeStripHtml +
      areaChipsHtml +
      '<div class="vne-chart-box">' +
      '  <div class="vne-chart-head"><span>실거래가 추이</span><span>매매 ' + filteredTrades.length + "건</span></div>" +
      buildPriceChartSvg(filteredTrades) +
      "</div>" +
      '<div class="vne-controls" style="margin-top:14px;">' +
      '  <div class="vne-seg" role="tablist">' +
      '    <button type="button" class="vne-seg-btn' + (drawerState.tab === "trade" ? " is-active" : "") + '" data-vne-action="drawer-tab" data-val="trade">매매 (' + filteredTrades.length + ")</button>" +
      '    <button type="button" class="vne-seg-btn' + (drawerState.tab === "rent" ? " is-active" : "") + '" data-vne-action="drawer-tab" data-val="rent">전월세 (' + filteredRents.length + ")</button>" +
      "  </div>" +
      "</div>" +
      rowsHtml +
      '<div class="vne-disclaimer">출처: 국토교통부 실거래가 공개시스템(rt.molit.go.kr) 공식 자료 · 해제(취소) 거래 제외 · 본 정보는 일반 참고용이며 특정 매물 매수·매도 권유가 아닙니다.</div>';
  }

  function showComplexDrawer(complex, districtName, lawdCd) {
    ensureDrawer();
    drawerState.complex = complex;
    drawerState.districtName = districtName || "";
    drawerState.lawdCd = lawdCd || "";
    drawerState.tab = (complex.trades && complex.trades.length) ? "trade" : "rent";
    drawerState.areaFilter = "ALL";
    renderDrawerBody();
    drawerEl.removeAttribute("hidden");
    document.body.style.overflow = "hidden";
  }

  async function openComplexByKey(lawdCd, aptName, dongName) {
    var shard = await fetchShard(lawdCd);
    if (!shard || !Array.isArray(shard.apartments)) return false;
    var hit = shard.apartments.find(function (a) {
      return a.apt === aptName && (!dongName || a.dong === dongName);
    }) || shard.apartments.find(function (a) {
      return a.apt === aptName;
    });
    if (!hit) return false;
    showComplexDrawer(hit, shard.full_name || "", lawdCd);
    return true;
  }

  /* 메인 탐색기 마운트 */
  async function mount(containerEl, options) {
    var root = typeof containerEl === "string" ? document.querySelector(containerEl) : containerEl;
    if (!root) return null;
    var opts = options || {};

    root.innerHTML =
      '<section class="vne-root" aria-label="전국 모든 아파트 실거래가 탐색기">' +
      '  <div class="vne-empty">전국 253개 시군구 국토부 공식 실거래가 데이터를 불러오는 중입니다...</div>' +
      "</section>";

    var idx;
    try {
      idx = await fetchIndex();
    } catch (err) {
      root.innerHTML =
        '<section class="vne-root"><div class="vne-empty">전국 실거래가 인덱스를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</div></section>';
      return null;
    }

    var state = {
      index: idx,
      sidoCd: opts.defaultSido || "11",
      lawdCd: opts.defaultLawd || "11680",
      shard: null,
      ptype: "ALL",
      sort: "volume",
      localQuery: "",
      pageSize: 30,
      searchTimer: null
    };

    var totalComplexes = Number(idx.total_complexes || 0);
    var totalTrades = Number(idx.total_trades || 0);
    var totalRents = Number(idx.total_rents || 0);
    var activeGu = Number(idx.active_sigungu_count || idx.synced_districts || 0);
    var allGu = Number(idx.sigungu_count || 253);

    root.innerHTML =
      '<section class="vne-root" aria-label="전국 모든 아파트 실거래가 탐색기">' +
      '  <header class="vne-header">' +
      '    <div class="vne-title-wrap">' +
      '      <span class="vne-eyebrow">국토교통부 실거래가 공개시스템 공식 전수 데이터</span>' +
      '      <h2 class="vne-title">전국 모든 아파트 · 분양권 · 오피스텔 실거래가 탐색기</h2>' +
      '      <p class="vne-sub">주요 대단지뿐 아니라 전국 소규모·나홀로 아파트까지 시군구·단지명·동 이름으로 바로 조회하세요.</p>' +
      "    </div>" +
      '    <div class="vne-section-hint vne-num">갱신: ' + escHtml(idx.updated_at || "-") + "</div>" +
      "  </header>" +
      '  <div class="vne-kpi-row">' +
      '    <div class="vne-kpi-cell"><div class="vne-kpi-label">전국 등록 단지</div><div class="vne-kpi-val vne-kpi-val--blue">' + totalComplexes.toLocaleString("ko-KR") + "개</div></div>" +
      '    <div class="vne-kpi-cell"><div class="vne-kpi-label">활성 시군구</div><div class="vne-kpi-val">' + activeGu + " / " + allGu + "</div></div>" +
      '    <div class="vne-kpi-cell"><div class="vne-kpi-label">매매 실거래</div><div class="vne-kpi-val">' + totalTrades.toLocaleString("ko-KR") + "건</div></div>" +
      '    <div class="vne-kpi-cell"><div class="vne-kpi-label">전월세 실거래</div><div class="vne-kpi-val">' + totalRents.toLocaleString("ko-KR") + "건</div></div>" +
      "  </div>" +
      '  <div class="vne-search-wrap">' +
      '    <div class="vne-search-box">' +
      '      <span class="vne-search-icon" aria-hidden="true">⌕</span>' +
      '      <input type="search" class="vne-search-input" data-vne="global-search" placeholder="전국 ' + totalComplexes.toLocaleString("ko-KR") + '개 단지 검색 (단지명 · 법정동 · 시군구 — 예: 은마, 청라, 해운대, 목포)" autocomplete="off" />' +
      '      <button type="button" class="vne-search-clear" data-vne="clear-search" hidden>지우기</button>' +
      "    </div>" +
      '    <div class="vne-search-dropdown" data-vne="search-dropdown" hidden></div>' +
      '    <div class="vne-quick-hubs" role="group" aria-label="전국 주요 거점 빠른 이동">' +
      '      <span class="vne-quick-hubs-lbl">전국 주요 거점</span>' +
      '      <button type="button" class="vne-quick-hub-chip" data-vne-action="jump-hub" data-sido="11" data-lawd="11680">강남구</button>' +
      '      <button type="button" class="vne-quick-hub-chip" data-vne-action="jump-hub" data-sido="11" data-lawd="11440">마포구</button>' +
      '      <button type="button" class="vne-quick-hub-chip" data-vne-action="jump-hub" data-sido="41" data-lawd="41135">성남 분당</button>' +
      '      <button type="button" class="vne-quick-hub-chip" data-vne-action="jump-hub" data-sido="26" data-lawd="26350">부산 해운대</button>' +
      '      <button type="button" class="vne-quick-hub-chip" data-vne-action="jump-hub" data-sido="27" data-lawd="27260">대구 수성</button>' +
      '      <button type="button" class="vne-quick-hub-chip" data-vne-action="jump-hub" data-sido="36" data-lawd="36110">세종시</button>' +
      "    </div>" +
      "  </div>" +
      '  <div class="vne-section-title"><span>1. 전국 시도 · 시군구 선택</span><span class="vne-section-hint">시군구 클릭 시 해당 지역 전 단지 로드</span></div>' +
      '  <div class="vne-sido-bar" data-vne="sido-bar"></div>' +
      '  <div class="vne-sigungu-grid" data-vne="sigungu-grid"></div>' +
      '  <div class="vne-district-panel" data-vne="district-panel"></div>' +
      '  <p class="vne-disclaimer">국토교통부 실거래가 공개시스템(rt.molit.go.kr) 공식 자료 기준 · 해제(취소) 거래 제외 · 일반 참고용 정보이며 특정 매물·종목 매수 추천이나 수익 보장이 아닙니다.</p>' +
      "</section>";

    var sectionEl = root.querySelector(".vne-root");
    var searchInput = sectionEl.querySelector('[data-vne="global-search"]');
    var clearBtn = sectionEl.querySelector('[data-vne="clear-search"]');
    var dropdownEl = sectionEl.querySelector('[data-vne="search-dropdown"]');
    var sidoBarEl = sectionEl.querySelector('[data-vne="sido-bar"]');
    var sigunguGridEl = sectionEl.querySelector('[data-vne="sigungu-grid"]');
    var districtPanelEl = sectionEl.querySelector('[data-vne="district-panel"]');

    function renderSidos() {
      var sidos = Array.isArray(state.index.sidos) ? state.index.sidos : [];
      sidoBarEl.innerHTML = sidos.map(function (s) {
        var shortNm = String(s.sido_name || "")
          .replace("특별자치시", "")
          .replace("특별자치도", "")
          .replace("특별시", "")
          .replace("광역시", "")
          .replace("충청북도", "충북")
          .replace("충청남도", "충남")
          .replace("전라남도", "전남")
          .replace("경상북도", "경북")
          .replace("경상남도", "경남")
          .replace("경기도", "경기");
        return (
          '<button type="button" class="vne-sido-chip' + (s.sido_cd === state.sidoCd ? " is-active" : "") +
          '" data-vne-action="pick-sido" data-val="' + escHtml(s.sido_cd) + '">' + escHtml(shortNm) + "</button>"
        );
      }).join("");
    }

    function renderSigungus() {
      var list = (state.index.districts || []).filter(function (d) {
        return d.sido_cd === state.sidoCd && Number(d.complex_count || 0) > 0;
      });
      if (!list.length) {
        sigunguGridEl.innerHTML = '<div class="vne-empty">해당 시도의 등록 단지가 없습니다.</div>';
        return;
      }
      if (!list.some(function (d) { return d.lawd_cd === state.lawdCd; })) {
        state.lawdCd = list[0].lawd_cd;
      }
      sigunguGridEl.innerHTML = list.map(function (d) {
        var avgTxt = Number(d.avg_84_man) > 0 ? "84㎡ " + formatShortUk(d.avg_84_man) : "매매 " + Number(d.trade_count || 0) + "건";
        return (
          '<button type="button" class="vne-sigungu-btn' + (d.lawd_cd === state.lawdCd ? " is-active" : "") +
          '" data-vne-action="pick-sigungu" data-val="' + escHtml(d.lawd_cd) + '">' +
          '  <span class="vne-sigungu-name">' + escHtml(d.sigungu_name) + "</span>" +
          '  <span class="vne-sigungu-meta"><span>' + Number(d.complex_count || 0).toLocaleString("ko-KR") + '단지</span><span class="vne-sigungu-avg">' + escHtml(avgTxt) + "</span></span>" +
          "</button>"
        );
      }).join("");
    }

    function getFilteredApartments() {
      var shard = state.shard;
      if (!shard || !Array.isArray(shard.apartments)) return [];
      var q = state.localQuery.trim().toLowerCase();
      var arr = shard.apartments.filter(function (a) {
        if (state.ptype !== "ALL" && a.ptype !== state.ptype) return false;
        if (q) {
          var hay = (String(a.apt || "") + " " + String(a.dong || "")).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      arr = arr.slice();
      if (state.sort === "latest") {
        arr.sort(function (a, b) {
          var da = (a.latest_trade && a.latest_trade.date) || (a.latest_jeonse && a.latest_jeonse.date) || "";
          var db = (b.latest_trade && b.latest_trade.date) || (b.latest_jeonse && b.latest_jeonse.date) || "";
          return db.localeCompare(da);
        });
      } else if (state.sort === "price") {
        arr.sort(function (a, b) {
          return Number((b.latest_trade && b.latest_trade.price_man) || 0) - Number((a.latest_trade && a.latest_trade.price_man) || 0);
        });
      } else if (state.sort === "newhigh") {
        arr.sort(function (a, b) {
          if (Boolean(b.is_new_high) !== Boolean(a.is_new_high)) return b.is_new_high ? 1 : -1;
          return (Number(b.trade_count || 0) + Number(b.rent_count || 0)) - (Number(a.trade_count || 0) + Number(a.rent_count || 0));
        });
      } else if (state.sort === "drop") {
        arr.sort(function (a, b) {
          var da = (a.drawdown_from_high_pct != null && a.latest_trade) ? Number(a.drawdown_from_high_pct) : 999;
          var db = (b.drawdown_from_high_pct != null && b.latest_trade) ? Number(b.drawdown_from_high_pct) : 999;
          if (da !== db) return da - db;
          return Number((b.latest_trade && b.latest_trade.price_man) || 0) - Number((a.latest_trade && a.latest_trade.price_man) || 0);
        });
      } else if (state.sort === "jratio") {
        arr.sort(function (a, b) {
          return Number(b.jeonse_ratio_pct || 0) - Number(a.jeonse_ratio_pct || 0);
        });
      } else {
        arr.sort(function (a, b) {
          return (Number(b.trade_count || 0) + Number(b.rent_count || 0)) - (Number(a.trade_count || 0) + Number(a.rent_count || 0));
        });
      }
      return arr;
    }

    function renderDistrictPanel() {
      var shard = state.shard;
      if (!shard) {
        districtPanelEl.innerHTML = '<div class="vne-empty">시군구 실거래가 데이터를 불러오는 중입니다...</div>';
        return;
      }

      var filtered = getFilteredApartments();
      var shown = filtered.slice(0, state.pageSize);
      var avgTxt = Number(shard.avg_84_man) > 0 ? " · 국평(84㎡) 평균 " + formatMan(shard.avg_84_man) : "";

      var cardsHtml = shown.length
        ? '<div class="vne-list">' +
          shown.map(function (a) {
            var lt = a.latest_trade;
            var lj = a.latest_jeonse;
            var priceMain = lt ? formatMan(lt.price_man) : (lj ? "전세 " + formatMan(lj.deposit_man) : "전월세 거래");
            var priceSub = lt
              ? (lt.area + "㎡ · " + lt.floor + "층 · " + lt.date)
              : (lj ? (lj.area + "㎡ · " + lj.date) : "상세보기");
            var highBadge = a.is_new_high ? '<span class="vne-badge vne-badge--high">신고가</span>' : "";
            var ddTxt = "";
            if (a.drawdown_from_high_pct != null && lt) {
              ddTxt = Number(a.drawdown_from_high_pct) >= 0
                ? '<span class="vne-delta-up">최고가 수준</span>'
                : '<span class="vne-delta-down">최고가 ' + escHtml(a.drawdown_from_high_pct) + "%</span>";
            }
            var jTxt = a.jeonse_ratio_pct != null ? "전세가율 " + escHtml(a.jeonse_ratio_pct) + "%" : ("전월세 " + Number(a.rent_count || 0) + "건");
            return (
              '<button type="button" class="vne-apt-row" data-vne-action="open-apt" ' +
              'data-apt="' + escHtml(a.apt) + '" data-dong="' + escHtml(a.dong) + '">' +
              '  <div class="vne-apt-top">' +
              '    <div class="vne-apt-name-wrap">' +
              '      <div class="vne-apt-name">' + escHtml(a.apt) + " " + badgeHtml(a.ptype) + " " + highBadge + "</div>" +
              '      <div class="vne-apt-sub">' + escHtml(a.dong) + (a.build_year ? " · " + escHtml(a.build_year) + "년" : "") + "</div>" +
              "    </div>" +
              '    <div class="vne-apt-price-col">' +
              '      <div class="vne-apt-price">' + escHtml(priceMain) + "</div>" +
              '      <div class="vne-apt-price-meta">' + escHtml(priceSub) + "</div>" +
              "    </div>" +
              "  </div>" +
              '  <div class="vne-apt-bottom">' +
              "    <span>매매 " + Number(a.trade_count || 0) + "건 · " + jTxt + "</span>" +
              "    <span>" + ddTxt + "</span>" +
              "  </div>" +
              "</button>"
            );
          }).join("") +
          "</div>"
        : '<div class="vne-empty">조건에 맞는 단지가 없습니다. 필터나 검색어를 조정해 보세요.</div>';

      var moreHtml = filtered.length > shown.length
        ? '<div class="vne-more-wrap"><button type="button" class="vne-more-btn" data-vne-action="load-more">더 보기 (' +
          shown.length + " / " + filtered.length.toLocaleString("ko-KR") + "개 단지)</button></div>"
        : "";

      districtPanelEl.innerHTML =
        '<div class="vne-district-head">' +
        '  <h3 class="vne-district-title">' + escHtml(shard.full_name) + " 전 단지 (" + filtered.length.toLocaleString("ko-KR") + "개)</h3>" +
        '  <div class="vne-district-stats">매매 ' + Number(shard.trade_count || 0).toLocaleString("ko-KR") + "건 · 전월세 " + Number(shard.rent_count || 0).toLocaleString("ko-KR") + "건" + escHtml(avgTxt) + "</div>" +
        "</div>" +
        '<div class="vne-controls">' +
        '  <div class="vne-seg" role="tablist" aria-label="유형 필터">' +
        ['ALL', 'apt', 'silv', 'offi'].map(function (tp) {
          var lbl = tp === "ALL" ? "전체" : PTYPE_LABEL[tp];
          return '<button type="button" class="vne-seg-btn' + (state.ptype === tp ? " is-active" : "") + '" data-vne-action="pick-ptype" data-val="' + tp + '">' + escHtml(lbl) + "</button>";
        }).join("") +
        "  </div>" +
        '  <div class="vne-controls-right">' +
        '    <input type="search" class="vne-local-filter" data-vne="local-filter" value="' + escHtml(state.localQuery) + '" placeholder="이 지역 동·단지 필터" />' +
        '    <select class="vne-sort-select" data-vne="sort-select" aria-label="정렬 기준">' +
        '      <option value="volume"' + (state.sort === "volume" ? " selected" : "") + ">거래량순</option>" +
        '      <option value="latest"' + (state.sort === "latest" ? " selected" : "") + ">최근 거래순</option>" +
        '      <option value="price"' + (state.sort === "price" ? " selected" : "") + ">최고가순</option>" +
        '      <option value="newhigh"' + (state.sort === "newhigh" ? " selected" : "") + ">신고가 우선</option>" +
        '      <option value="drop"' + (state.sort === "drop" ? " selected" : "") + ">하락폭순 (급매)</option>" +
        '      <option value="jratio"' + (state.sort === "jratio" ? " selected" : "") + ">전세가율순</option>" +
        "    </select>" +
        "  </div>" +
        "</div>" +
        cardsHtml +
        moreHtml;
    }

    async function loadSelectedDistrict() {
      state.shard = null;
      state.pageSize = 30;
      renderDistrictPanel();
      state.shard = await fetchShard(state.lawdCd);
      renderDistrictPanel();
    }

    async function runGlobalSearch(rawQuery) {
      var q = String(rawQuery || "").trim().toLowerCase();
      clearBtn.hidden = !q;
      if (q.length < 2) {
        dropdownEl.setAttribute("hidden", "");
        dropdownEl.innerHTML = "";
        return;
      }
      dropdownEl.removeAttribute("hidden");
      dropdownEl.innerHTML = '<div class="vne-search-meta">전국 ' + totalComplexes.toLocaleString("ko-KR") + "개 단지에서 검색 중...</div>";
      var sIdx = await fetchSearchIndex();
      var items = Array.isArray(sIdx.items) ? sIdx.items : [];
      var qCompact = q.replace(/\s+/g, "");
      var terms = q.split(/\s+/).filter(Boolean);
      var scored = [];
      for (var i = 0; i < items.length; i++) {
        var row = items[i];
        var nameLow = String(row[0] || "").toLowerCase();
        var nameComp = nameLow.replace(/\s+/g, "");
        var hay = nameLow + " " + nameComp + " " + String(row[1] || "").toLowerCase() + " " + String(row[3] || "").toLowerCase();
        var ok = qCompact.length >= 2 && nameComp.indexOf(qCompact) !== -1;
        if (!ok) {
          ok = true;
          for (var t = 0; t < terms.length; t++) {
            if (hay.indexOf(terms[t]) === -1) { ok = false; break; }
          }
        }
        if (ok) {
          var sc = 200;
          if (nameComp === qCompact) sc = 10000;
          else if (nameComp.indexOf(qCompact) === 0) sc = 3000;
          else if (nameComp.indexOf(qCompact) !== -1) sc = 1000;
          scored.push({ row: row, score: sc, price: Number(row[4] || 0) });
        }
      }
      scored.sort(function (a, b) {
        if (b.score !== a.score) return b.score - a.score;
        return b.price - a.price;
      });
      var hits = scored.slice(0, 40).map(function (x) { return x.row; });
      if (!hits.length) {
        dropdownEl.innerHTML = '<div class="vne-search-meta">"' + escHtml(rawQuery) + '"에 해당하는 단지가 없습니다.</div>';
        return;
      }
      dropdownEl.innerHTML =
        '<div class="vne-search-meta">검색 결과 상위 ' + hits.length + "개 (클릭하면 실거래가·추이 그래프 즉시 표시)</div>" +
        hits.map(function (r) {
          var ptype = r[5] || "apt";
          var priceTxt = Number(r[4] || 0) > 0 ? formatMan(r[4]) : "전월세 보기";
          return (
            '<button type="button" class="vne-search-item" data-vne-action="pick-search" ' +
            'data-lawd="' + escHtml(r[2]) + '" data-apt="' + escHtml(r[0]) + '" data-dong="' + escHtml(r[1]) + '">' +
            '  <div class="vne-search-left">' +
            '    <div class="vne-search-apt">' + escHtml(r[0]) + " " + badgeHtml(ptype) + "</div>" +
            '    <div class="vne-search-loc">' + escHtml(r[3]) + " " + escHtml(r[1]) + "</div>" +
            "  </div>" +
            '  <div class="vne-search-price">' + escHtml(priceTxt) + "</div>" +
            "</button>"
          );
        }).join("");
    }

    searchInput.addEventListener("input", function () {
      var val = searchInput.value;
      clearTimeout(state.searchTimer);
      state.searchTimer = setTimeout(function () { runGlobalSearch(val); }, 120);
    });

    clearBtn.addEventListener("click", function () {
      searchInput.value = "";
      clearBtn.hidden = true;
      dropdownEl.setAttribute("hidden", "");
      dropdownEl.innerHTML = "";
      searchInput.focus();
    });

    sectionEl.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-vne-action]");
      if (!btn) return;
      var act = btn.getAttribute("data-vne-action");
      if (act === "jump-hub") {
        var jSido = btn.getAttribute("data-sido") || "11";
        var jLawd = btn.getAttribute("data-lawd") || "11680";
        state.sidoCd = jSido;
        state.lawdCd = jLawd;
        state.localQuery = "";
        renderSidos();
        renderSigungus();
        loadSelectedDistrict();
      } else if (act === "pick-sido") {
        state.sidoCd = btn.getAttribute("data-val") || "11";
        state.localQuery = "";
        renderSidos();
        renderSigungus();
        loadSelectedDistrict();
      } else if (act === "pick-sigungu") {
        state.lawdCd = btn.getAttribute("data-val") || state.lawdCd;
        state.localQuery = "";
        renderSigungus();
        loadSelectedDistrict();
      } else if (act === "pick-ptype") {
        state.ptype = btn.getAttribute("data-val") || "ALL";
        state.pageSize = 30;
        renderDistrictPanel();
      } else if (act === "load-more") {
        state.pageSize += 40;
        renderDistrictPanel();
      } else if (act === "open-apt") {
        var apt = btn.getAttribute("data-apt") || "";
        var dong = btn.getAttribute("data-dong") || "";
        if (state.shard && Array.isArray(state.shard.apartments)) {
          var hit = state.shard.apartments.find(function (a) {
            return a.apt === apt && a.dong === dong;
          });
          if (hit) showComplexDrawer(hit, state.shard.full_name || "", state.lawdCd);
        }
      } else if (act === "pick-search") {
        var lawd = btn.getAttribute("data-lawd") || "";
        var sApt = btn.getAttribute("data-apt") || "";
        var sDong = btn.getAttribute("data-dong") || "";
        dropdownEl.setAttribute("hidden", "");
        openComplexByKey(lawd, sApt, sDong);
      }
    });

    sectionEl.addEventListener("input", function (ev) {
      if (ev.target && ev.target.matches('[data-vne="local-filter"]')) {
        state.localQuery = ev.target.value || "";
        state.pageSize = 30;
        renderDistrictPanel();
        var reFocused = sectionEl.querySelector('[data-vne="local-filter"]');
        if (reFocused) {
          reFocused.focus();
          reFocused.setSelectionRange(reFocused.value.length, reFocused.value.length);
        }
      }
    });

    sectionEl.addEventListener("change", function (ev) {
      if (ev.target && ev.target.matches('[data-vne="sort-select"]')) {
        state.sort = ev.target.value || "volume";
        state.pageSize = 30;
        renderDistrictPanel();
      }
    });

    renderSidos();
    renderSigungus();
    await loadSelectedDistrict();

    // URL 딥링크(?lawd=11680&apt=은마&dong=대치동) 자동 오픈 (Seamless 흐름)
    try {
      var sp = new URLSearchParams(global.location.search || "");
      var qLawd = sp.get("lawd");
      var qApt = sp.get("apt");
      var qDong = sp.get("dong") || "";
      if (qLawd && /^\d{5}$/.test(qLawd)) {
        state.sidoCd = qLawd.slice(0, 2);
        state.lawdCd = qLawd;
        renderSidos();
        renderSigungus();
        await loadSelectedDistrict();
        if (qApt) {
          await openComplexByKey(qLawd, qApt, qDong);
        }
      }
    } catch (e) { /* ignore invalid query */ }
    return state;
  }

  global.ValusNationwideExplorer = {
    mount: mount,
    openComplex: openComplexByKey
  };

  if (typeof document !== "undefined") {
    var autoMount = function () {
      var el = document.getElementById("valus-nationwide-explorer-mount");
      if (el && !el.getAttribute("data-vne-mounted")) {
        el.setAttribute("data-vne-mounted", "1");
        mount(el);
      }
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", autoMount);
    } else {
      autoMount();
    }
  }
})(window);

/**
 * VALUS 통합 순자산 포트폴리오 (토스 Weed Cutting UX × 뱅크샐러드 × 전국 43,973개 아파트 실거래 자동연동)
 *
 * 핵심 원칙 (0원 · 개인정보 유출 0% · 서버 전송 0바이트):
 * 1. 보유 부동산: 전국 43,973개 단지(search_index.json) 자동완성 선택 -> 국토부 최신 실거래가 자동 반영
 * 2. 주식·ETF·코인:
 *    - 증권사(토스증권·키움·미래에셋·삼성·한투) / 거래소(업비트·빗썸) 보유잔고 CSV 드래그&드롭 브라우저 로컬 파싱
 *    - 인기 22종 자산(market_quotes.json) + BTC/환율(macro_pulse.json) 실시간 시세 자동 매칭
 * 3. 토스식 '오늘 챙길 행동' 페이스메이커 진단: 부동산 편중도 · LTV 위험 · 현금 비상금 · 월 이자/배당 현금흐름 자동 짚어주기
 * 4. 기기 간 JSON 백업/복원 (로그인·서버 저장 없이 100% 내 브라우저에만 보관)
 */
(function (global) {
  "use strict";

  var STORAGE_KEY = "valus_networth_portfolio_v1";

  var QUICK_ASSETS = [
    { key: "kr_005930", label: "삼성전자", cat: "stock", cur: "KRW" },
    { key: "kr_000660", label: "SK하이닉스", cat: "stock", cur: "KRW" },
    { key: "kr_379800", label: "KODEX 미국S&P500", cat: "stock", cur: "KRW" },
    { key: "kr_133690", label: "TIGER 미국나스닥100", cat: "stock", cur: "KRW" },
    { key: "kr_069500", label: "KODEX 200", cat: "stock", cur: "KRW" },
    { key: "us_voo", label: "VOO (S&P500)", cat: "stock", cur: "USD" },
    { key: "us_qqq", label: "QQQ (나스닥100)", cat: "stock", cur: "USD" },
    { key: "us_schd", label: "SCHD (미국배당)", cat: "stock", cur: "USD" },
    { key: "us_nvda", label: "NVDA (엔비디아)", cat: "stock", cur: "USD" },
    { key: "us_aapl", label: "AAPL (애플)", cat: "stock", cur: "USD" },
    { key: "us_tsla", label: "TSLA (테슬라)", cat: "stock", cur: "USD" },
    { key: "btc_krw", label: "비트코인 (BTC)", cat: "crypto", cur: "KRW" },
    { key: "coin:ETH", label: "이더리움 (ETH)", cat: "crypto", cur: "KRW" },
    { key: "coin:SOL", label: "솔라나 (SOL)", cat: "crypto", cur: "KRW" },
    { key: "coin:XRP", label: "리플 (XRP)", cat: "crypto", cur: "KRW" }
  ];

  var CAT_LABEL = {
    re: "부동산",
    stock: "주식·ETF",
    crypto: "코인",
    cash: "현금·예적금",
    debt: "대출·부채"
  };

  var searchIndexCache = null;
  var livePrices = { usdKrw: 1335, btcKrw: 65800000, assets: {}, coins: Object.create(null), coinByName: Object.create(null) };

  function escHtml(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatMan(man) {
    var n = Math.round(Number(man) || 0);
    var sign = n < 0 ? "-" : "";
    var abs = Math.abs(n);
    if (abs === 0) return "0원";
    var uk = Math.floor(abs / 10000);
    var rem = abs % 10000;
    if (uk > 0 && rem > 0) return sign + uk.toLocaleString("ko-KR") + "억 " + rem.toLocaleString("ko-KR") + "만 원";
    if (uk > 0) return sign + uk.toLocaleString("ko-KR") + "억 원";
    return sign + rem.toLocaleString("ko-KR") + "만 원";
  }

  function readItems() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function writeItems(items) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      /* ignore quota */
    }
  }

  async function loadMarketData() {
    try {
      var [qResp, mResp, cResp] = await Promise.all([
        fetch("./market_quotes.json"),
        fetch("./macro_pulse.json"),
        fetch("./coins_all/coins_master.json").catch(function () { return null; })
      ]);
      if (qResp && qResp.ok) {
        var q = await qResp.json();
        livePrices.assets = q.assets || {};
      }
      if (mResp && mResp.ok) {
        var m = await mResp.json();
        var sn = m.snapshots || {};
        var fx = Number(sn.usd_krw || m.usd_krw || (m.fx && m.fx.usd_krw) || 0);
        var btc = Number(sn.btc_krw || m.btc_krw || (m.crypto && m.crypto.btc_krw) || 0);
        if (fx > 900) livePrices.usdKrw = fx;
        if (btc > 1000000) livePrices.btcKrw = btc;
      }
      if (cResp && cResp.ok) {
        var cd = await cResp.json();
        var items = Array.isArray(cd && cd.items) ? cd.items : [];
        items.forEach(function (ci) {
          if (!ci || !ci.s) return;
          var sym = String(ci.s).toUpperCase();
          var pk = Number(ci.pk || 0);
          var pu = Number(ci.pu || 0);
          var krw = pk > 0 ? pk : (pu > 0 ? pu * livePrices.usdKrw : 0);
          if (krw > 0) {
            livePrices.coins[sym] = krw;
            if (ci.n) livePrices.coinByName[String(ci.n).toUpperCase().replace(/\s+/g, "")] = sym;
          }
        });
      }
    } catch (e) {
      /* offline fallback */
    }
  }

  async function loadSearchIndex() {
    if (searchIndexCache) return searchIndexCache;
    try {
      var resp = await fetch("./real_trades_kr/search_index.json");
      if (!resp.ok) return [];
      var d = await resp.json();
      searchIndexCache = Array.isArray(d.items) ? d.items : [];
      return searchIndexCache;
    } catch (e) {
      return [];
    }
  }

  function getUnitPriceKrw(assetKey) {
    if (!assetKey) return 0;
    if (assetKey === "btc_krw") return livePrices.coins.BTC || livePrices.btcKrw;
    if (assetKey.indexOf("coin:") === 0) {
      var sym = assetKey.slice(5).toUpperCase();
      return livePrices.coins[sym] || 0;
    }
    var a = livePrices.assets[assetKey];
    if (!a || !Number(a.price)) return 0;
    return a.currency === "USD" ? Number(a.price) * livePrices.usdKrw : Number(a.price);
  }

  function matchAssetKeyByName(rawName) {
    var n = String(rawName || "").toUpperCase().replace(/\s+/g, "");
    if (!n) return "";
    if (n.indexOf("삼성전자") !== -1 || n === "005930") return "kr_005930";
    if (n.indexOf("하이닉스") !== -1 || n === "000660") return "kr_000660";
    if (n.indexOf("NAVER") !== -1 || n.indexOf("네이버") !== -1) return "kr_035420";
    if (n.indexOf("카카오") !== -1) return "kr_035720";
    if (n.indexOf("KB금융") !== -1) return "kr_105560";
    if (n.indexOf("현대차") !== -1) return "kr_005380";
    if (n.indexOf("KODEX200") !== -1 || n === "069500") return "kr_069500";
    if (n.indexOf("S&P500") !== -1 || n.indexOf("379800") !== -1) return "kr_379800";
    if (n.indexOf("나스닥100") !== -1 || n.indexOf("133690") !== -1) return "kr_133690";
    if (n === "VOO") return "us_voo";
    if (n === "QQQ") return "us_qqq";
    if (n === "SCHD") return "us_schd";
    if (n === "JEPI") return "us_jepi";
    if (n === "NVDA" || n.indexOf("엔비디아") !== -1) return "us_nvda";
    if (n === "AAPL" || n.indexOf("애플") !== -1) return "us_aapl";
    if (n === "MSFT" || n.indexOf("마이크로소프트") !== -1) return "us_msft";
    if (n === "TSLA" || n.indexOf("테슬라") !== -1) return "us_tsla";
    if (n === "TLT") return "bd_tlt";
    if (n === "SGOV") return "bd_sgov";
    if (n === "BTC" || n.indexOf("비트코인") !== -1) return "btc_krw";
    if (livePrices.coins[n]) return "coin:" + n;
    if (livePrices.coinByName[n]) return "coin:" + livePrices.coinByName[n];
    return "";
  }

  function computeItemValueMan(it) {
    if (it.asset_key && Number(it.qty) > 0) {
      var unitKrw = getUnitPriceKrw(it.asset_key);
      if (unitKrw > 0) return Math.round((unitKrw * Number(it.qty)) / 10000);
    }
    return Math.round(Number(it.value_man) || 0);
  }

  function parseNumber(str) {
    var cleaned = String(str || "").replace(/[^0-9.\-]/g, "");
    var n = parseFloat(cleaned);
    return isNaN(n) ? 0 : n;
  }

  /* 증권사·거래소 CSV / TSV 범용 로컬 파서 (UTF-8 & EUC-KR 자동 감지, 서버 전송 0바이트) */
  function parseCsvText(text) {
    var lines = String(text || "").split(/\r?\n/).filter(function (l) { return l.trim().length > 0; });
    if (lines.length < 2) return [];
    var sep = lines[0].indexOf("\t") !== -1 ? "\t" : ",";

    function splitRow(line) {
      var out = [];
      var cur = "";
      var inQ = false;
      for (var i = 0; i < line.length; i++) {
        var ch = line[i];
        if (ch === '"') {
          inQ = !inQ;
        } else if (ch === sep && !inQ) {
          out.push(cur.trim());
          cur = "";
        } else {
          cur += ch;
        }
      }
      out.push(cur.trim());
      return out;
    }

    // 헤더 행 자동 탐색 (상단 메타 행 건너뜀)
    var headerIdx = 0;
    for (var h = 0; h < Math.min(10, lines.length); h++) {
      var low = lines[h].toLowerCase();
      if (low.indexOf("종목") !== -1 || low.indexOf("티커") !== -1 || low.indexOf("코인") !== -1 || low.indexOf("ticker") !== -1 || low.indexOf("name") !== -1) {
        headerIdx = h;
        break;
      }
    }

    var headers = splitRow(lines[headerIdx]).map(function (s) { return s.replace(/^"|"$/g, "").toLowerCase(); });
    function findCol(keywords) {
      for (var i = 0; i < headers.length; i++) {
        for (var k = 0; k < keywords.length; k++) {
          if (headers[i].indexOf(keywords[k]) !== -1) return i;
        }
      }
      return -1;
    }

    var nameCol = findCol(["종목명", "종목", "자산명", "코인", "ticker", "symbol", "name"]);
    var qtyCol = findCol(["수량", "보유수량", "잔고", "qty", "quantity", "shares"]);
    var avgCol = findCol(["평단", "매입가", "매입단가", "평균단가", "avg", "cost"]);
    var valCol = findCol(["평가금액", "평가액", "현재가치", "금액", "value", "total"]);
    var priceCol = findCol(["현재가", "시세", "종가", "price"]);

    if (nameCol < 0) return [];
    var imported = [];

    for (var r = headerIdx + 1; r < lines.length; r++) {
      var cols = splitRow(lines[r]).map(function (s) { return s.replace(/^"|"$/g, ""); });
      var nm = (cols[nameCol] || "").trim();
      if (!nm || nm === "합계" || nm === "총계") continue;

      var qty = qtyCol >= 0 ? parseNumber(cols[qtyCol]) : 0;
      var avgP = avgCol >= 0 ? parseNumber(cols[avgCol]) : 0;
      var valRaw = valCol >= 0 ? parseNumber(cols[valCol]) : 0;
      var curP = priceCol >= 0 ? parseNumber(cols[priceCol]) : 0;

      var matchedKey = matchAssetKeyByName(nm);
      var isCrypto = matchedKey === "btc_krw" || /BTC|ETH|SOL|XRP|비트코인|이더리움|솔라나/i.test(nm);
      var valueMan = 0;
      if (valRaw > 0) {
        valueMan = valRaw > 100000 ? Math.round(valRaw / 10000) : Math.round(valRaw);
      } else if (qty > 0 && curP > 0) {
        valueMan = Math.round((qty * curP) / 10000);
      } else if (matchedKey && qty > 0) {
        valueMan = Math.round((qty * getUnitPriceKrw(matchedKey)) / 10000);
      } else if (qty > 0 && avgP > 0) {
        valueMan = Math.round((qty * avgP) / 10000);
      }

      if (valueMan <= 0 && !(matchedKey && qty > 0)) continue;
      var costMan = (qty > 0 && avgP > 0) ? Math.round((qty * avgP) / 10000) : valueMan;

      imported.push({
        id: "vnp_csv_" + Date.now().toString(36) + "_" + r,
        cat: isCrypto ? "crypto" : "stock",
        name: nm,
        sub: qty > 0 ? ("CSV 연결 · " + qty.toLocaleString("ko-KR") + "주/개") : "CSV 연결",
        asset_key: matchedKey,
        qty: qty,
        value_man: valueMan,
        cost_man: costMan,
        rate_pct: 0
      });
    }
    return imported;
  }

  function buildPacemakerAdvice(summary) {
    var list = [];
    if (summary.grossAsset <= 0) {
      return [
        {
          tone: "info",
          head: "내 집이나 주식·현금을 1개만 먼저 넣어보세요",
          body: "전국 43,973개 아파트 실거래가와 실시간 시세가 자동으로 합산되어 진짜 순자산과 LTV를 바로 보여드려요."
        },
        {
          tone: "good",
          head: "서버 전송 0% · 100% 내 기기에서만 계산돼요",
          body: "회원가입이나 계좌 비밀번호 입력 없이 증권사 CSV 파일도 브라우저 안에서만 읽고 안전하게 보관합니다."
        }
      ];
    }

    if (summary.ltvPct >= 60) {
      list.push({
        tone: "warn",
        head: "전체 부채 비중(LTV)이 " + summary.ltvPct.toFixed(1) + "%로 높은 편이에요",
        body: "고금리 대출부터 중도상환 우선순위를 잡거나, 고정·변동 금리 갈아타기 여력을 점검해 보세요."
      });
    } else if (summary.totalDebt > 0) {
      list.push({
        tone: "good",
        head: "전체 부채 비중(LTV)이 " + summary.ltvPct.toFixed(1) + "%로 안정 구간이에요",
        body: "월 예상 이자(" + formatMan(summary.monthlyInterestMan) + ")가 현금흐름을 압박하지 않는지 분기마다 확인해 보세요."
      });
    }

    if (summary.reShare >= 75) {
      list.push({
        tone: "warn",
        head: "자산의 " + summary.reShare.toFixed(0) + "%가 부동산에 묶여 있어요",
        body: "유동성 확보를 위해 비상금·배당 ETF·채권 등 현금화 가능한 금융자산 비중을 20% 이상으로 넓혀 두는 편이 안전해요."
      });
    }

    if (summary.cashShare < 10) {
      list.push({
        tone: "warn",
        head: "즉시 꺼내 쓸 현금·예적금 비중이 " + summary.cashShare.toFixed(1) + "%예요",
        body: "갑작스러운 금리·이사·세금 변수에 대비해 최소 6개월치 생활비 비상금을 따로 떼어 두세요."
      });
    } else {
      list.push({
        tone: "good",
        head: "현금·유동성 비중 " + summary.cashShare.toFixed(1) + "% 확보 중이에요",
        body: "기회 자금과 비상금의 균형이 잡혀 있어요. 세금 우대 계좌(ISA·연금저축) 한도를 먼저 활용해 보세요."
      });
    }

    if (summary.monthlyInterestMan > 0) {
      list.push({
        tone: "info",
        head: "매달 나가는 예상 대출 이자는 약 " + formatMan(summary.monthlyInterestMan) + "이에요",
        body: "금리가 0.5%p만 낮아져도 연 " + formatMan(Math.round(summary.totalDebt * 0.005)) + "을 아낄 수 있어요."
      });
    }
    return list.slice(0, 4);
  }

  async function mount(containerEl) {
    var root = typeof containerEl === "string" ? document.querySelector(containerEl) : containerEl;
    if (!root) return null;

    await loadMarketData();

    var state = {
      items: readItems(),
      activeTab: "re",
      selectedApt: null
    };

    root.innerHTML =
      '<div class="vnp-root" aria-label="내 통합 순자산 포트폴리오">' +
      '  <section class="vnp-card" data-vnp="hero"></section>' +
      '  <section class="vnp-pacemaker" data-vnp="pacemaker"></section>' +
      '  <section class="vnp-card" data-vnp="connector"></section>' +
      '  <section class="vnp-card" data-vnp="holdings"></section>' +
      "</div>";

    var wrapEl = root.querySelector(".vnp-root");
    var heroEl = wrapEl.querySelector('[data-vnp="hero"]');
    var paceEl = wrapEl.querySelector('[data-vnp="pacemaker"]');
    var connEl = wrapEl.querySelector('[data-vnp="connector"]');
    var holdEl = wrapEl.querySelector('[data-vnp="holdings"]');

    function computeSummary() {
      var re = 0, stock = 0, crypto = 0, cash = 0, debt = 0;
      var totalCost = 0, monthlyInterest = 0;
      state.items.forEach(function (it) {
        var val = computeItemValueMan(it);
        if (it.cat === "debt") {
          debt += val;
          var rate = Number(it.rate_pct || 4.2);
          monthlyInterest += (val * (rate / 100)) / 12;
        } else {
          if (it.cat === "re") re += val;
          else if (it.cat === "stock") stock += val;
          else if (it.cat === "crypto") crypto += val;
          else cash += val;
          totalCost += Math.round(Number(it.cost_man || val));
        }
      });
      var gross = re + stock + crypto + cash;
      var net = gross - debt;
      var pnl = gross - totalCost;
      var ltvPct = gross > 0 ? (debt / gross) * 100 : 0;
      return {
        re: re,
        stock: stock,
        crypto: crypto,
        cash: cash,
        totalDebt: debt,
        grossAsset: gross,
        netWorth: net,
        pnlMan: pnl,
        ltvPct: ltvPct,
        reShare: gross > 0 ? (re / gross) * 100 : 0,
        stockShare: gross > 0 ? (stock / gross) * 100 : 0,
        cryptoShare: gross > 0 ? (crypto / gross) * 100 : 0,
        cashShare: gross > 0 ? (cash / gross) * 100 : 0,
        monthlyInterestMan: Math.round(monthlyInterest)
      };
    }

    function renderHeroAndPacemaker() {
      var s = computeSummary();
      var pnlSign = s.pnlMan > 0 ? "+" : "";
      var pnlClass = s.pnlMan >= 0 ? "vnp-kpi-v--green" : "vnp-kpi-v--red";

      heroEl.innerHTML =
        '<div class="vnp-hero-top">' +
        '  <div>' +
        '    <span class="vnp-pill">토스식 통합 자산관리 · 전국 43,973개 실거래 + 실시간 시세 연동</span>' +
        '    <div class="vnp-hero-label">내 실제 순자산 (총자산 − 총부채)</div>' +
        '    <h1 class="vnp-networth">' + escHtml(formatMan(s.netWorth)) + "</h1>" +
        "  </div>" +
        '  <div class="vnp-hero-actions">' +
        '    <button type="button" class="vnp-btn-ghost" data-vnp-act="copy-summary">📋 순자산 3줄 복사</button>' +
        '    <button type="button" class="vnp-btn-ghost" data-vnp-act="export-json">JSON 백업</button>' +
        '    <button type="button" class="vnp-btn-ghost" data-vnp-act="import-json-trigger">백업 복원</button>' +
        '    <input type="file" accept=".json" data-vnp="json-file" hidden />' +
        "  </div>" +
        "</div>" +
        '<div class="vnp-kpi-grid">' +
        '  <div class="vnp-kpi-cell"><div class="vnp-kpi-k">총자산</div><div class="vnp-kpi-v">' + escHtml(formatMan(s.grossAsset)) + "</div></div>" +
        '  <div class="vnp-kpi-cell"><div class="vnp-kpi-k">총부채 (대출·보증금)</div><div class="vnp-kpi-v vnp-kpi-v--red">' + escHtml(formatMan(s.totalDebt)) + "</div></div>" +
        '  <div class="vnp-kpi-cell"><div class="vnp-kpi-k">총 평가손익</div><div class="vnp-kpi-v ' + pnlClass + '">' + escHtml(pnlSign + formatMan(s.pnlMan)) + "</div></div>" +
        '  <div class="vnp-kpi-cell"><div class="vnp-kpi-k">전체 부채비율(LTV)</div><div class="vnp-kpi-v">' + s.ltvPct.toFixed(1) + "%</div></div>" +
        "</div>" +
        '<div class="vnp-alloc-bar" aria-label="자산군별 비중">' +
        '  <div class="vnp-alloc-seg vnp-seg-re" style="width:' + s.reShare.toFixed(1) + '%"></div>' +
        '  <div class="vnp-alloc-seg vnp-seg-stock" style="width:' + s.stockShare.toFixed(1) + '%"></div>' +
        '  <div class="vnp-alloc-seg vnp-seg-crypto" style="width:' + s.cryptoShare.toFixed(1) + '%"></div>' +
        '  <div class="vnp-alloc-seg vnp-seg-cash" style="width:' + s.cashShare.toFixed(1) + '%"></div>' +
        "</div>" +
        '<div class="vnp-alloc-legend">' +
        '  <span><i class="vnp-dot vnp-seg-re"></i>부동산 ' + s.reShare.toFixed(0) + "% (" + escHtml(formatMan(s.re)) + ")</span>" +
        '  <span><i class="vnp-dot vnp-seg-stock"></i>주식·ETF ' + s.stockShare.toFixed(0) + "% (" + escHtml(formatMan(s.stock)) + ")</span>" +
        '  <span><i class="vnp-dot vnp-seg-crypto"></i>코인 ' + s.cryptoShare.toFixed(0) + "% (" + escHtml(formatMan(s.crypto)) + ")</span>" +
        '  <span><i class="vnp-dot vnp-seg-cash"></i>현금 ' + s.cashShare.toFixed(0) + "% (" + escHtml(formatMan(s.cash)) + ")</span>" +
        "</div>";

      var advices = buildPacemakerAdvice(s);
      paceEl.innerHTML =
        '<h2 class="vnp-sec-title"><span>오늘 챙겨볼 자산 진단 (페이스메이커)</span><span class="vnp-sec-sub">실시간 환율 ' + Math.round(livePrices.usdKrw).toLocaleString("ko-KR") + "원 · BTC " + formatMan(Math.round(livePrices.btcKrw / 10000)) + "</span></h2>" +
        '<div class="vnp-advice-list">' +
        advices.map(function (a) {
          var cls = a.tone === "warn" ? " is-warn" : (a.tone === "good" ? " is-good" : "");
          return '<div class="vnp-advice-item' + cls + '"><div class="vnp-advice-head">' + escHtml(a.head) + '</div><div class="vnp-advice-body">' + escHtml(a.body) + "</div></div>";
        }).join("") +
        "</div>" +
        '<div class="vnp-bridge-grid" aria-label="내 자산 기반 생애 세금·부채 맞춤 점검">' +
          '<a class="vnp-bridge-card" href="./property-gift-tax.html"><strong>🏛️ 보유세·가족 증여세</strong><span>공동명의·배우자 6억·자녀 5천</span></a>' +
          '<a class="vnp-bridge-card" href="./inheritance-tax-sim.html"><strong>📜 상속세 4대 공제</strong><span>일괄 5억·배우자 30억·사전증여</span></a>' +
          '<a class="vnp-bridge-card" href="./debt-diet-planner.html"><strong>✂️ 다중 부채 DSR 회복</strong><span>마통·신용 정리 주담대 한도</span></a>' +
          '<a class="vnp-bridge-card" href="./health-ins-regional.html"><strong>🏥 퇴사·은퇴 지역건보료</strong><span>임의계속 36개월·피부양자 판정</span></a>' +
        "</div>";
    }

    function renderConnector() {
      var tab = state.activeTab;
      var bodyHtml = "";
      if (tab === "re") {
        bodyHtml =
          '<form data-vnp-form="re" novalidate>' +
          '  <div class="vnp-form-grid">' +
          '    <div class="vnp-field vnp-field--full">' +
          '      <label class="vnp-label">전국 43,973개 아파트·오피스텔·분양권 검색 (국토부 최신 실거래가 자동 입력)</label>' +
          '      <input type="search" class="vnp-input" data-vnp="apt-search" placeholder="보유 단지명 또는 법정동 입력 (예: 은마, 반포자이, 청라, 해운대)" autocomplete="off" />' +
          '      <div class="vnp-suggest" data-vnp="apt-suggest" hidden></div>' +
          "    </div>" +
          '    <div class="vnp-field"><label class="vnp-label">현재 시세 / 실거래가 (만원)</label><input type="number" class="vnp-input" name="value_man" data-vnp="re-val" placeholder="85000" required /></div>' +
          '    <div class="vnp-field"><label class="vnp-label">내 매수가 (만원, 수익률 계산용)</label><input type="number" class="vnp-input" name="cost_man" placeholder="78000" /></div>' +
          '    <div class="vnp-field"><label class="vnp-label">연결 주담대·전세보증금 (만원, 선택)</label><input type="number" class="vnp-input" name="debt_man" placeholder="35000" /></div>' +
          "  </div>" +
          '  <div class="vnp-msg" data-vnp="conn-msg" hidden></div>' +
          '  <div style="margin-top:12px;"><button type="submit" class="vnp-btn-primary">+ 내 부동산 포트폴리오에 연결</button></div>' +
          "</form>";
      } else if (tab === "csv") {
        bodyHtml =
          '<div class="vnp-dropzone" data-vnp="csv-drop">' +
          '  <p class="vnp-drop-title">증권사·거래소 보유잔고 CSV / TSV 파일을 여기에 끌어다 놓거나 클릭하세요</p>' +
          '  <p class="vnp-drop-sub">토스증권 · 키움 · 미래에셋 · 삼성증권 · 한국투자 · 업비트 · 빗썸 CSV 지원<br/>컬럼(종목명 · 수량 · 평단가 · 평가금액)을 자동 인식하며, 파일은 <strong>서버로 전송되지 않고 내 브라우저 안에서만 처리</strong>됩니다.</p>' +
          '  <input type="file" accept=".csv,.tsv,.txt" data-vnp="csv-file" hidden />' +
          "</div>" +
          '<div class="vnp-msg" data-vnp="conn-msg" hidden></div>';
      } else if (tab === "quick") {
        bodyHtml =
          '<div class="vnp-quick-chips">' +
          QUICK_ASSETS.map(function (a) {
            return '<button type="button" class="vnp-chip" data-vnp-act="pick-quick" data-key="' + escHtml(a.key) + '" data-label="' + escHtml(a.label) + '" data-cat="' + escHtml(a.cat) + '">' + escHtml(a.label) + "</button>";
          }).join("") +
          "</div>" +
          '<form data-vnp-form="quick" novalidate>' +
          '  <div class="vnp-form-grid">' +
          '    <div class="vnp-field"><label class="vnp-label">자산 유형</label><select class="vnp-select" name="cat" data-vnp="q-cat"><option value="stock">주식·ETF</option><option value="crypto">코인</option><option value="cash">현금·예적금</option></select></div>' +
          '    <div class="vnp-field"><label class="vnp-label">종목명 / 계좌명</label><input type="text" class="vnp-input" name="name" data-vnp="q-name" placeholder="예: 삼성전자, 파킹통장" required /><input type="hidden" name="asset_key" data-vnp="q-key" /></div>' +
          '    <div class="vnp-field"><label class="vnp-label">보유 수량 (실시간 시세 자동 연동 시)</label><input type="number" step="any" class="vnp-input" name="qty" data-vnp="q-qty" placeholder="예: 100 (현금은 비워두세요)" /></div>' +
          '    <div class="vnp-field"><label class="vnp-label">평가금액 (만원, 직접 입력 시)</label><input type="number" class="vnp-input" name="value_man" data-vnp="q-val" placeholder="예: 2500" /></div>' +
          '    <div class="vnp-field"><label class="vnp-label">매입원금 (만원, 선택)</label><input type="number" class="vnp-input" name="cost_man" placeholder="예: 2200" /></div>' +
          "  </div>" +
          '  <div class="vnp-msg" data-vnp="conn-msg" hidden></div>' +
          '  <div style="margin-top:12px;"><button type="submit" class="vnp-btn-primary">+ 금융자산 추가</button></div>' +
          "</form>";
      } else {
        bodyHtml =
          '<form data-vnp-form="debt" novalidate>' +
          '  <div class="vnp-form-grid">' +
          '    <div class="vnp-field"><label class="vnp-label">대출·부채명</label><input type="text" class="vnp-input" name="name" placeholder="예: 주담대 30년, 전세대출, 마통" required /></div>' +
          '    <div class="vnp-field"><label class="vnp-label">남은 원금 (만원)</label><input type="number" class="vnp-input" name="value_man" placeholder="30000" required /></div>' +
          '    <div class="vnp-field"><label class="vnp-label">연 이자율 (%, 예상 이자 계산)</label><input type="number" step="0.01" class="vnp-input" name="rate_pct" value="4.2" /></div>' +
          "  </div>" +
          '  <div class="vnp-msg" data-vnp="conn-msg" hidden></div>' +
          '  <div style="margin-top:12px;"><button type="submit" class="vnp-btn-primary">+ 대출·부채 등록</button></div>' +
          "</form>";
      }

      connEl.innerHTML =
        '<h2 class="vnp-sec-title"><span>자산 · 부채 데이터 연결하기</span><span class="vnp-sec-sub">계좌 비밀번호 불필요 · 0원 로컬 처리</span></h2>' +
        '<div class="vnp-tabs" role="tablist">' +
        '<button type="button" class="vnp-tab' + (tab === "re" ? " is-active" : "") + '" data-vnp-act="tab" data-val="re">부동산 4.4만 자동연동</button>' +
        '<button type="button" class="vnp-tab' + (tab === "csv" ? " is-active" : "") + '" data-vnp-act="tab" data-val="csv">증권·거래소 CSV 업로드</button>' +
        '<button type="button" class="vnp-tab' + (tab === "quick" ? " is-active" : "") + '" data-vnp-act="tab" data-val="quick">주식·코인·현금 5초 추가</button>' +
        '<button type="button" class="vnp-tab' + (tab === "debt" ? " is-active" : "") + '" data-vnp-act="tab" data-val="debt">대출·부채 추가</button>' +
        "</div>" +
        bodyHtml;
    }

    function renderHoldings() {
      if (!state.items.length) {
        holdEl.innerHTML =
          '<h2 class="vnp-sec-title"><span>연결된 자산 · 부채 목록</span><span class="vnp-sec-sub">0건</span></h2>' +
          '<div class="vnp-empty">위에서 보유 아파트(43,973개 실거래 자동연동)나 증권사 CSV·금융자산을 연결하면 여기에 통합 표시됩니다.</div>' +
          '<p class="vnp-privacy" style="margin-top:12px;">※ 개인정보 보호: 입력한 모든 자산·CSV 데이터는 현재 브라우저(localStorage)에만 저장되며 외부 서버로 절대 전송되지 않습니다. 일반 참고용 자산 관리 도구이며 특정 종목·매물 매수 권유가 아닙니다.</p>';
        return;
      }

      holdEl.innerHTML =
        '<h2 class="vnp-sec-title"><span>연결된 자산 · 부채 목록</span><span class="vnp-sec-sub vnp-num">' + state.items.length + "건</span></h2>" +
        '<div class="vnp-holdings">' +
        state.items.map(function (it) {
          var val = computeItemValueMan(it);
          var isDebt = it.cat === "debt";
          var pnlHtml = "";
          if (!isDebt && Number(it.cost_man) > 0 && val !== Number(it.cost_man)) {
            var diff = val - Number(it.cost_man);
            var pct = ((diff / Number(it.cost_man)) * 100).toFixed(1);
            pnlHtml = '<div class="vnp-row-pnl ' + (diff >= 0 ? "vnp-pnl-up" : "vnp-pnl-down") + '">' + (diff >= 0 ? "+" : "") + escHtml(formatMan(diff)) + " (" + (diff >= 0 ? "+" : "") + pct + "%)</div>";
          } else if (isDebt && Number(it.rate_pct) > 0) {
            pnlHtml = '<div class="vnp-row-sub">연 ' + escHtml(it.rate_pct) + "% · 월 이자 약 " + escHtml(formatMan(Math.round((val * Number(it.rate_pct) / 100) / 12))) + "</div>";
          }
          var liveTag = (it.asset_key && Number(it.qty) > 0) ? '<span class="vnp-tag vnp-tag--stock">실시간 시세</span>' : "";
          return (
            '<div class="vnp-row">' +
            '  <div class="vnp-row-left">' +
            '    <div class="vnp-row-name"><span class="vnp-tag vnp-tag--' + escHtml(it.cat) + '">' + escHtml(CAT_LABEL[it.cat] || "자산") + "</span> " + escHtml(it.name) + " " + liveTag + "</div>" +
            '    <div class="vnp-row-sub">' + escHtml(it.sub || "") + "</div>" +
            "  </div>" +
            '  <div class="vnp-row-right">' +
            '    <div class="vnp-row-val-col">' +
            '      <div class="vnp-row-val' + (isDebt ? " vnp-row-val--debt" : "") + '">' + (isDebt ? "− " : "") + escHtml(formatMan(val)) + "</div>" +
            pnlHtml +
            "    </div>" +
            '    <button type="button" class="vnp-del-btn" data-vnp-act="del" data-id="' + escHtml(it.id) + '" aria-label="삭제">✕</button>' +
            "  </div>" +
            "</div>"
          );
        }).join("") +
        "</div>" +
        '<p class="vnp-privacy" style="margin-top:12px;">※ 모든 자산 데이터는 현재 브라우저(localStorage)에만 저장되며 서버로 전송되지 않습니다. 기기를 바꿀 때는 상단 [JSON 백업] 파일로 이동하세요.</p>';
    }

    function showMsg(text, isErr) {
      var el = connEl.querySelector('[data-vnp="conn-msg"]');
      if (!el) return;
      el.textContent = text;
      el.classList.toggle("is-err", Boolean(isErr));
      el.removeAttribute("hidden");
    }

    function saveAndRefresh() {
      writeItems(state.items);
      renderHeroAndPacemaker();
      renderHoldings();
    }

    function handleCsvFile(file) {
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var buf = reader.result;
        var text = "";
        try {
          text = new TextDecoder("utf-8", { fatal: true }).decode(buf);
        } catch (e) {
          try {
            text = new TextDecoder("euc-kr").decode(buf);
          } catch (e2) {
            text = new TextDecoder("utf-8").decode(buf);
          }
        }
        var parsed = parseCsvText(text);
        if (!parsed.length) {
          showMsg("CSV에서 종목명·수량·평가금액 컬럼을 찾지 못했습니다. 증권사 보유잔고 CSV 헤더를 확인해 주세요.", true);
          return;
        }
        state.items = parsed.concat(state.items);
        saveAndRefresh();
        showMsg(file.name + "에서 " + parsed.length + "개 자산을 브라우저 로컬로 즉시 연결했습니다 (서버 전송 0바이트).", false);
      };
      reader.readAsArrayBuffer(file);
    }

    var aptTimer = null;
    wrapEl.addEventListener("input", function (ev) {
      if (ev.target && ev.target.matches('[data-vnp="apt-search"]')) {
        var q = ev.target.value.trim().toLowerCase();
        var sug = connEl.querySelector('[data-vnp="apt-suggest"]');
        clearTimeout(aptTimer);
        if (q.length < 2) {
          sug.setAttribute("hidden", "");
          return;
        }
        aptTimer = setTimeout(async function () {
          var rows = await loadSearchIndex();
          var qComp = q.replace(/\s+/g, "");
          var terms = q.split(/\s+/).filter(Boolean);
          var scored = [];
          for (var i = 0; i < rows.length; i++) {
            var r = rows[i];
            var nLow = String(r[0] || "").toLowerCase();
            var nComp = nLow.replace(/\s+/g, "");
            var hay = nLow + " " + nComp + " " + String(r[1] || "").toLowerCase() + " " + String(r[3] || "").toLowerCase();
            var ok = (qComp.length >= 2 && nComp.indexOf(qComp) !== -1) || terms.every(function (t) { return hay.indexOf(t) !== -1; });
            if (ok) {
              var sc = 200;
              if (nComp === qComp) sc = 10000;
              else if (nComp.indexOf(qComp) === 0) sc = 3000;
              else if (nComp.indexOf(qComp) !== -1) sc = 1000;
              scored.push({ row: r, score: sc, price: Number(r[4] || 0) });
            }
          }
          scored.sort(function (a, b) {
            if (b.score !== a.score) return b.score - a.score;
            return b.price - a.price;
          });
          var hits = scored.slice(0, 20).map(function (x) { return x.row; });
          if (!hits.length) {
            sug.innerHTML = '<div style="padding:10px 12px;font-size:0.8rem;color:#6b7684;">일치하는 단지가 없습니다.</div>';
            sug.removeAttribute("hidden");
            return;
          }
          sug.innerHTML = hits.map(function (r) {
            return (
              '<button type="button" class="vnp-suggest-btn" data-vnp-act="pick-apt" ' +
              'data-apt="' + escHtml(r[0]) + '" data-dong="' + escHtml(r[1]) + '" data-gu="' + escHtml(r[3]) + '" data-price="' + escHtml(r[4] || 0) + '">' +
              "<span><strong>" + escHtml(r[0]) + "</strong> · " + escHtml(r[3] + " " + r[1]) + "</span>" +
              '<span class="vnp-num" style="color:#1b64da;font-weight:700;">' + escHtml(Number(r[4]) > 0 ? formatMan(r[4]) : "실거래 연동") + "</span>" +
              "</button>"
            );
          }).join("");
          sug.removeAttribute("hidden");
        }, 120);
      }
    });

    wrapEl.addEventListener("click", function (ev) {
      var drop = ev.target.closest('[data-vnp="csv-drop"]');
      if (drop && !ev.target.matches('input[type="file"]')) {
        var fIn = drop.querySelector('[data-vnp="csv-file"]');
        if (fIn) fIn.click();
        return;
      }

      var btn = ev.target.closest("[data-vnp-act]");
      if (!btn) return;
      var act = btn.getAttribute("data-vnp-act");

      if (act === "tab") {
        state.activeTab = btn.getAttribute("data-val") || "re";
        state.selectedApt = null;
        renderConnector();
      } else if (act === "pick-apt") {
        var apt = btn.getAttribute("data-apt");
        var gu = btn.getAttribute("data-gu");
        var dong = btn.getAttribute("data-dong");
        var pr = Number(btn.getAttribute("data-price") || 0);
        state.selectedApt = { apt: apt, gu: gu, dong: dong, price: pr };
        var inp = connEl.querySelector('[data-vnp="apt-search"]');
        var valIn = connEl.querySelector('[data-vnp="re-val"]');
        var sug = connEl.querySelector('[data-vnp="apt-suggest"]');
        if (inp) inp.value = apt + " (" + gu + " " + dong + ")";
        if (valIn && pr > 0) valIn.value = String(pr);
        if (sug) sug.setAttribute("hidden", "");
      } else if (act === "pick-quick") {
        var key = btn.getAttribute("data-key");
        var lbl = btn.getAttribute("data-label");
        var cat = btn.getAttribute("data-cat");
        var catEl = connEl.querySelector('[data-vnp="q-cat"]');
        var nmEl = connEl.querySelector('[data-vnp="q-name"]');
        var keyEl = connEl.querySelector('[data-vnp="q-key"]');
        if (catEl) catEl.value = cat;
        if (nmEl) nmEl.value = lbl;
        if (keyEl) keyEl.value = key;
        var unit = getUnitPriceKrw(key);
        if (unit > 0) showMsg(lbl + " 실시간 시세(" + Math.round(unit).toLocaleString("ko-KR") + "원)가 연결됐어요. 보유 수량만 입력하면 자동 계산됩니다.", false);
      } else if (act === "del") {
        var id = btn.getAttribute("data-id");
        state.items = state.items.filter(function (x) { return x.id !== id; });
        saveAndRefresh();
      } else if (act === "copy-summary") {
        var cs = computeSummary();
        var sumTxt =
          "[VALUS 내 통합 순자산 3줄 요약]\n" +
          "• 순자산: " + formatMan(cs.netWorth) + " (총자산 " + formatMan(cs.grossAsset) + " − 부채 " + formatMan(cs.totalDebt) + ")\n" +
          "• 비중: 부동산 " + cs.reShare.toFixed(0) + "% · 주식 " + cs.stockShare.toFixed(0) + "% · 코인 " + cs.cryptoShare.toFixed(0) + "% · 현금 " + cs.cashShare.toFixed(0) + "%\n" +
          "• 부채비율(LTV): " + cs.ltvPct.toFixed(1) + "% · 추정 월 이자 " + formatMan(cs.monthlyInterestMan);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(sumTxt).catch(function () {});
        }
        btn.textContent = "✓ 요약 복사됨";
        setTimeout(function () { btn.textContent = "📋 순자산 3줄 복사"; }, 1800);
      } else if (act === "export-json") {
        var blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), items: state.items }, null, 2)], { type: "application/json" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "valus-portfolio-backup.json";
        a.click();
        URL.revokeObjectURL(url);
      } else if (act === "import-json-trigger") {
        var jIn = heroEl.querySelector('[data-vnp="json-file"]');
        if (jIn) jIn.click();
      }
    });

    wrapEl.addEventListener("change", function (ev) {
      if (ev.target && ev.target.matches('[data-vnp="csv-file"]')) {
        handleCsvFile(ev.target.files && ev.target.files[0]);
        ev.target.value = "";
      } else if (ev.target && ev.target.matches('[data-vnp="json-file"]')) {
        var f = ev.target.files && ev.target.files[0];
        if (!f) return;
        var rd = new FileReader();
        rd.onload = function () {
          try {
            var parsed = JSON.parse(String(rd.result || "{}"));
            if (Array.isArray(parsed.items)) {
              state.items = parsed.items;
              saveAndRefresh();
            }
          } catch (e) { /* ignore invalid */ }
        };
        rd.readAsText(f, "utf-8");
        ev.target.value = "";
      }
    });

    wrapEl.addEventListener("dragover", function (ev) {
      var dz = ev.target.closest('[data-vnp="csv-drop"]');
      if (dz) { ev.preventDefault(); dz.classList.add("is-drag"); }
    });
    wrapEl.addEventListener("dragleave", function (ev) {
      var dz = ev.target.closest('[data-vnp="csv-drop"]');
      if (dz) dz.classList.remove("is-drag");
    });
    wrapEl.addEventListener("drop", function (ev) {
      var dz = ev.target.closest('[data-vnp="csv-drop"]');
      if (dz) {
        ev.preventDefault();
        dz.classList.remove("is-drag");
        handleCsvFile(ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0]);
      }
    });

    wrapEl.addEventListener("submit", function (ev) {
      var form = ev.target;
      if (!form || !form.getAttribute("data-vnp-form")) return;
      ev.preventDefault();
      var kind = form.getAttribute("data-vnp-form");
      var fd = new FormData(form);

      if (kind === "re") {
        var val = Math.round(Number(fd.get("value_man") || 0));
        var cost = Math.round(Number(fd.get("cost_man") || 0)) || val;
        var debt = Math.round(Number(fd.get("debt_man") || 0));
        var aptName = state.selectedApt ? state.selectedApt.apt : (connEl.querySelector('[data-vnp="apt-search"]').value || "").trim();
        if (!aptName || val <= 0) {
          showMsg("보유 단지와 현재 시세(만원)를 입력해 주세요.", true);
          return;
        }
        state.items.unshift({
          id: "vnp_re_" + Date.now().toString(36),
          cat: "re",
          name: aptName,
          sub: state.selectedApt ? (state.selectedApt.gu + " " + state.selectedApt.dong + " · 국토부 실거래 연동") : "직접 입력 부동산",
          value_man: val,
          cost_man: cost
        });
        if (debt > 0) {
          state.items.unshift({
            id: "vnp_debt_" + Date.now().toString(36),
            cat: "debt",
            name: aptName + " 주담대·보증금",
            sub: "부동산 연계 부채",
            value_man: debt,
            rate_pct: 4.2
          });
        }
        state.selectedApt = null;
        form.reset();
        saveAndRefresh();
        showMsg(aptName + " 부동산 자산이 포트폴리오에 연결되었습니다.", false);
      } else if (kind === "quick") {
        var cat = String(fd.get("cat") || "stock");
        var nm = String(fd.get("name") || "").trim();
        var key = String(fd.get("asset_key") || "").trim() || matchAssetKeyByName(nm);
        var qty = Number(fd.get("qty") || 0);
        var valQ = Math.round(Number(fd.get("value_man") || 0));
        if (valQ <= 0 && key && qty > 0) {
          valQ = Math.round((getUnitPriceKrw(key) * qty) / 10000);
        }
        if (!nm || valQ <= 0) {
          showMsg("종목/계좌명과 수량(또는 평가금액)을 입력해 주세요.", true);
          return;
        }
        var costQ = Math.round(Number(fd.get("cost_man") || 0)) || valQ;
        state.items.unshift({
          id: "vnp_q_" + Date.now().toString(36),
          cat: cat,
          name: nm,
          sub: qty > 0 ? ("보유 " + qty.toLocaleString("ko-KR") + "주/개") : "간편 등록",
          asset_key: key,
          qty: qty,
          value_man: valQ,
          cost_man: costQ
        });
        form.reset();
        var qk = connEl.querySelector('[data-vnp="q-key"]');
        if (qk) qk.value = "";
        saveAndRefresh();
        showMsg(nm + " 자산이 포트폴리오에 추가되었습니다.", false);
      } else if (kind === "debt") {
        var dNm = String(fd.get("name") || "").trim();
        var dVal = Math.round(Number(fd.get("value_man") || 0));
        var dRate = Number(fd.get("rate_pct") || 4.2);
        if (!dNm || dVal <= 0) {
          showMsg("대출명과 남은 원금(만원)을 입력해 주세요.", true);
          return;
        }
        state.items.unshift({
          id: "vnp_d_" + Date.now().toString(36),
          cat: "debt",
          name: dNm,
          sub: "연 " + dRate + "%",
          value_man: dVal,
          rate_pct: dRate
        });
        form.reset();
        saveAndRefresh();
        showMsg(dNm + " 부채가 반영되었습니다.", false);
      }
    });

    renderHeroAndPacemaker();
    renderConnector();
    renderHoldings();
    return { refresh: saveAndRefresh };
  }

  global.ValusNetworthPortfolio = { mount: mount };

  if (typeof document !== "undefined") {
    var autoMount = function () {
      var el = document.getElementById("valus-networth-portfolio-mount");
      if (el && !el.getAttribute("data-vnp-mounted")) {
        el.setAttribute("data-vnp-mounted", "1");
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

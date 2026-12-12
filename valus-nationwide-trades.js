/**
 * VALUS 전국 모든 아파트 실거래가 온디맨드 로더 SDK (0원 · CSP 'self' 100% 준수)
 * - 전국 252개 전 시군구 샤드(`./real_trades_kr/{sido}/{lawd_cd}.json`)를
 *   사용자가 선택한 지역·검색어에 맞춰 0.05초 만에 온디맨드 로드 + 메모리 캐시한다.
 * - 외부 API 직접 호출 0%(브라우저 429·키 유출 원천 차단), 인라인 onclick 0%, XSS 이스케이프 적용.
 */
(function () {
  'use strict';

  var indexCache = null;
  var searchCache = null;
  var shardCache = Object.create(null);

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMan(man) {
    var n = Number(man) || 0;
    if (n <= 0) return '-';
    var uk = Math.floor(n / 10000);
    var rem = n % 10000;
    if (uk > 0 && rem > 0) return uk + '억 ' + rem.toLocaleString('ko-KR') + '만';
    if (uk > 0) return uk + '억';
    return rem.toLocaleString('ko-KR') + '만';
  }

  async function loadIndex() {
    if (indexCache) return indexCache;
    var resp = await fetch('./real_trades_kr/index.json');
    if (!resp.ok) throw new Error('NATIONWIDE_INDEX_HTTP_' + resp.status);
    indexCache = await resp.json();
    return indexCache;
  }

  async function loadDistrict(lawdCd) {
    var code = String(lawdCd || '').trim();
    if (!/^\d{5}$/.test(code)) return null;
    if (shardCache[code]) return shardCache[code];
    try {
      var idx = await loadIndex();
      if (!idx || idx.mode === 'awaiting_key' || (Number(idx.active_sigungu_count || idx.synced_districts || 0) === 0)) {
        return null;
      }
    } catch (e) {
      return null;
    }
    var sido = code.slice(0, 2);
    var resp = await fetch('./real_trades_kr/' + sido + '/' + code + '.json');
    if (!resp.ok) return null;
    var data = await resp.json();
    shardCache[code] = data;
    return data;
  }

  async function loadSearchIndex() {
    if (searchCache) return searchCache;
    var resp = await fetch('./real_trades_kr/search_index.json');
    if (!resp.ok) return { items: [] };
    searchCache = await resp.json();
    return searchCache;
  }

  async function searchApartments(query, limit) {
    var q = String(query || '').trim().toLowerCase();
    var cap = Number(limit) || 30;
    if (q.length < 2) return [];
    var idx = await loadSearchIndex();
    var items = Array.isArray(idx.items) ? idx.items : [];
    var hits = [];
    for (var i = 0; i < items.length; i++) {
      var row = items[i];
      var apt = String(row[0] || '');
      var dong = String(row[1] || '');
      var gu = String(row[3] || '');
      if (
        apt.toLowerCase().indexOf(q) !== -1 ||
        dong.toLowerCase().indexOf(q) !== -1 ||
        gu.toLowerCase().indexOf(q) !== -1
      ) {
        hits.push({
          apt: apt,
          dong: dong,
          lawd_cd: String(row[2] || ''),
          sigungu_name: gu,
          latest_price_man: Number(row[4] || 0),
          ptype: String(row[5] || 'apt')
        });
        if (hits.length >= cap) break;
      }
    }
    return hits;
  }

  async function findApartmentDetail(lawdCd, aptName, dongName) {
    var shard = await loadDistrict(lawdCd);
    if (!shard || !Array.isArray(shard.apartments)) return null;
    var targetApt = String(aptName || '').trim();
    var targetDong = String(dongName || '').trim();
    for (var i = 0; i < shard.apartments.length; i++) {
      var a = shard.apartments[i];
      if (a.apt === targetApt && (!targetDong || a.dong === targetDong)) {
        return a;
      }
    }
    return null;
  }

  function renderSummaryCardHtml(aptRecord) {
    if (!aptRecord) return '';
    var lt = aptRecord.latest_trade;
    var lj = aptRecord.latest_jeonse;
    var tradeTxt = lt ? formatMan(lt.price_man) + ' (' + escHtml(lt.area) + '㎡ · ' + escHtml(lt.floor) + '층 · ' + escHtml(lt.date) + ')' : '최근 매매 없음';
    var jeonseTxt = lj ? formatMan(lj.deposit_man) + ' (' + escHtml(lj.area) + '㎡ · ' + escHtml(lj.date) + ')' : '최근 전세 없음';
    var ratioTxt = aptRecord.jeonse_ratio_pct != null ? escHtml(aptRecord.jeonse_ratio_pct) + '%' : '-';
    return (
      '<div class="vnt-card">' +
      '<div class="vnt-title">' + escHtml(aptRecord.apt) + ' <span>' + escHtml(aptRecord.dong) + '</span></div>' +
      '<div class="vnt-row"><strong>최근 매매</strong><span>' + tradeTxt + '</span></div>' +
      '<div class="vnt-row"><strong>최근 전세</strong><span>' + jeonseTxt + '</span></div>' +
      '<div class="vnt-row"><strong>전세가율</strong><span>' + ratioTxt + '</span></div>' +
      '</div>'
    );
  }

  window.ValusNationwideTrades = {
    loadIndex: loadIndex,
    loadDistrict: loadDistrict,
    searchApartments: searchApartments,
    findApartmentDetail: findApartmentDetail,
    renderSummaryCardHtml: renderSummaryCardHtml,
    formatMan: formatMan
  };
})();

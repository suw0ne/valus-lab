/**
 * Valus Lab v15.0 — 권역 인텔리전스 순수 SVG 미니 차트 모듈
 *
 * - 외부 차트 라이브러리 0% (순수 SVG + Vanilla JS)
 * - 공개 API:
 *   - window.ValusIntelCharts.loadData(url?)
 *   - window.ValusIntelCharts.matchRegion(regionText, fallbackText?)
 *   - window.ValusIntelCharts.renderForRegion(containerEl, regionText, opts?)
 *   - window.ValusIntelCharts.attachAutoObserver(opts?)
 * - 모바일 390px 가로 넘침 0px, 키보드·터치·마우스 12개월 지수 탐색 지원
 */
(function (global) {
  'use strict';

  var DEFAULT_DATA_URL = './regional_intel.json';
  var cachedData = null;
  var inflightPromise = null;
  var renderSeqMap = typeof WeakMap === 'function' ? new WeakMap() : null;
  var activeObserver = null;

  /** HTML 특수문자 이스케이프 */
  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** 숫자 천단위 콤마 포맷 */
  function formatNumber(num) {
    var n = Number(num);
    if (!isFinite(n)) return '0';
    return Math.round(n).toLocaleString('ko-KR');
  }

  /** 부호 포함 퍼센트 포맷 */
  function formatPct(val) {
    var n = Number(val);
    if (!isFinite(n)) return '0.0%';
    return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  }

  /** regional_intel.json 비동기 1회 로드 및 캐시 */
  function loadData(url) {
    if (cachedData) return Promise.resolve(cachedData);
    if (inflightPromise) return inflightPromise;

    var targetUrl = url || DEFAULT_DATA_URL;
    inflightPromise = fetch(targetUrl, { cache: 'default' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (json) {
        if (!json || !Array.isArray(json.regions)) {
          throw new Error('잘못된 regional_intel.json 스키마');
        }
        cachedData = json;
        return cachedData;
      })
      .catch(function (err) {
        inflightPromise = null;
        throw err;
      });

    return inflightPromise;
  }

  /** 외부 테스트나 SSR 주입용 데이터 세터 */
  function setData(dataset) {
    if (dataset && Array.isArray(dataset.regions)) {
      cachedData = dataset;
    }
  }

  /** #md-region 텍스트로 가장 적합한 권역 객체 매칭 (긴 별칭 우선 가중치) */
  function matchRegion(regionText, fallbackText, dataset) {
    var ds = dataset || cachedData;
    if (!ds || !Array.isArray(ds.regions)) return null;

    var primary = String(regionText || '').trim();
    var secondary = String(fallbackText || '').trim();
    var combined = (primary + ' ' + secondary).trim();
    if (!combined) return null;

    var bestRegion = null;
    var bestScore = 0;

    for (var i = 0; i < ds.regions.length; i++) {
      var reg = ds.regions[i];
      var score = 0;

      if (primary && reg.name && primary.indexOf(reg.name) !== -1) {
        score = Math.max(score, 100 + reg.name.length);
      }

      var aliases = Array.isArray(reg.aliases) ? reg.aliases : [];
      for (var j = 0; j < aliases.length; j++) {
        var alias = String(aliases[j] || '').trim();
        if (!alias) continue;
        if (primary && primary.indexOf(alias) !== -1) {
          score = Math.max(score, 60 + alias.length * 4);
        } else if (secondary && secondary.indexOf(alias) !== -1) {
          score = Math.max(score, 30 + alias.length * 3);
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestRegion = reg;
      }
    }

    return bestScore > 0 ? bestRegion : null;
  }

  /** 공급 상태 배지 클래스 반환 */
  function getSupplyBadgeClass(status) {
    if (status === '부족') return 'vic-pill-shortage';
    if (status === '과잉') return 'vic-pill-oversupply';
    if (status === '적정') return 'vic-pill-balanced';
    return 'vic-pill-neutral';
  }

  /** 공급 상태 막대 색상 반환 */
  function getSupplyBarColor(status) {
    if (status === '부족') return '#3182f6';
    if (status === '과잉') return '#e11d48';
    return '#10b981';
  }

  /** 통근 소요시간(분) 단계별 텍스트 색상 클래스 */
  function getCommuteTierClass(mins) {
    if (mins <= 25) return 'vic-tier-fast';
    if (mins <= 45) return 'vic-tier-mid';
    return 'vic-tier-far';
  }

  /** 카드 1: 4대 핵심 업무지구 통근시간 칩 렌더링 */
  function buildCommuteCardHtml(reg) {
    var order = ['gbd', 'ybd', 'cbd', 'pangyo'];
    var c = reg.commute_min || {};
    var chipsHtml = '';

    for (var i = 0; i < order.length; i++) {
      var item = c[order[i]];
      if (!item) continue;
      var tierCls = getCommuteTierClass(Number(item.min));
      chipsHtml +=
        '<div class="vic-commute-chip" title="' + escapeHtml(item.label + ' ' + item.min + '분 (' + item.route + ')') + '">' +
          '<div class="vic-commute-top">' +
            '<span class="vic-commute-hub">' + escapeHtml(item.label) + '</span>' +
            '<span class="vic-commute-min ' + tierCls + '">' + escapeHtml(item.min) + '분</span>' +
          '</div>' +
          '<span class="vic-commute-route">' + escapeHtml(item.route) + '</span>' +
        '</div>';
    }

    return (
      '<section class="vic-card" aria-label="4대 핵심 업무지구 대중교통 출퇴근 시간">' +
        '<div class="vic-card-head">' +
          '<h5 class="vic-card-title">4대 업무지구 대중교통 통근</h5>' +
          '<span class="vic-pill vic-pill-neutral">평일 피크 기준</span>' +
        '</div>' +
        '<div class="vic-commute-grid">' + chipsHtml + '</div>' +
      '</section>'
    );
  }

  /** 카드 2: 2026~2028 연도별 입주예정물량 순수 SVG 미니 바 차트 */
  function buildSupplyCardHtml(reg) {
    var sup = reg.supply_2026_2028;
    if (!sup || !Array.isArray(sup.years) || !sup.years.length) return '';

    var years = sup.years;
    var optimal = Math.max(Number(sup.optimal_annual) || 1, 1);
    var maxVal = optimal * 1.25;
    for (var i = 0; i < years.length; i++) {
      if (Number(years[i].units) > maxVal) maxVal = Number(years[i].units);
    }
    maxVal = maxVal * 1.16;

    var W = 320;
    var H = 114;
    var padTop = 20;
    var padBottom = 28;
    var chartH = H - padTop - padBottom;
    var baseY = padTop + chartH;

    var optY = (baseY - (optimal / maxVal) * chartH).toFixed(1);
    var slotW = W / years.length;
    var barW = 44;

    var barsSvg = '';
    for (var k = 0; k < years.length; k++) {
      var yObj = years[k];
      var units = Math.max(Number(yObj.units) || 0, 0);
      var hPx = Math.max((units / maxVal) * chartH, 4);
      var x = (k * slotW + (slotW - barW) / 2).toFixed(1);
      var cx = (k * slotW + slotW / 2).toFixed(1);
      var y = (baseY - hPx).toFixed(1);
      var color = getSupplyBarColor(yObj.status);
      var delayMs = k * 55;

      barsSvg +=
        '<rect class="vic-bar-rect" style="animation-delay:' + delayMs + 'ms" x="' + x + '" y="' + y +
        '" width="' + barW + '" height="' + hPx.toFixed(1) + '" rx="6" fill="' + color + '" fill-opacity="0.9">' +
          '<title>' + escapeHtml(yObj.year + '년 ' + formatNumber(units) + '세대 (' + yObj.status + ')') + '</title>' +
        '</rect>' +
        '<text x="' + cx + '" y="' + (Number(y) - 5).toFixed(1) + '" text-anchor="middle" font-size="10.5" font-weight="800" fill="#191f28">' +
          escapeHtml(formatNumber(units)) +
        '</text>' +
        '<text x="' + cx + '" y="' + (baseY + 14) + '" text-anchor="middle" font-size="10" font-weight="700" fill="#4e5968">' +
          escapeHtml(yObj.year + '년') +
        '</text>' +
        '<text x="' + cx + '" y="' + (baseY + 25) + '" text-anchor="middle" font-size="9" font-weight="800" fill="' + color + '">' +
          escapeHtml(yObj.status) +
        '</text>';
    }

    var pillCls = getSupplyBadgeClass(sup.overall_status);
    var ariaDesc = reg.name + ' 2026~2028년 입주예정물량: ' + years.map(function (y) {
      return y.year + '년 ' + formatNumber(y.units) + '세대(' + y.status + ')';
    }).join(', ') + ', 연간 적정수요 ' + formatNumber(optimal) + '세대';

    return (
      '<section class="vic-card" aria-label="2026~2028 연도별 입주예정물량">' +
        '<div class="vic-card-head">' +
          '<h5 class="vic-card-title">2026~2028 입주물량 (세대)</h5>' +
          '<span class="vic-pill ' + pillCls + '">3년 종합 ' + escapeHtml(sup.overall_status) + '</span>' +
        '</div>' +
        '<div class="vic-legend-row">' +
          '<span class="vic-meta">점선 기준: 연간 적정수요 ' + escapeHtml(formatNumber(optimal)) + '세대</span>' +
          '<span class="vic-meta">3년 합계 ' + escapeHtml(formatNumber(sup.total_3yr)) + '</span>' +
        '</div>' +
        '<div class="vic-svg-wrap">' +
          '<svg class="vic-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + escapeHtml(ariaDesc) + '">' +
            '<line x1="12" y1="' + baseY + '" x2="' + (W - 12) + '" y2="' + baseY + '" stroke="#e5e8eb" stroke-width="1" />' +
            '<line x1="12" y1="' + optY + '" x2="' + (W - 12) + '" y2="' + optY + '" stroke="#8b95a1" stroke-width="1.2" stroke-dasharray="4 3" />' +
            barsSvg +
          '</svg>' +
        '</div>' +
        '<p class="vic-subnote">' + escapeHtml(sup.note || '') + '</p>' +
      '</section>'
    );
  }

  /** 카드 3: 최근 12개월 매매·전세 지수 순수 SVG 듀얼 스파크라인 */
  function buildSparklineCardHtml(reg, uid) {
    var px = reg.price_index_12m;
    if (!px || !Array.isArray(px.sale) || !Array.isArray(px.jeonse) || px.sale.length < 2) return '';

    var months = px.months || [];
    var sale = px.sale;
    var jeonse = px.jeonse;
    var n = Math.min(sale.length, jeonse.length);

    var minV = Infinity;
    var maxV = -Infinity;
    for (var i = 0; i < n; i++) {
      if (sale[i] < minV) minV = sale[i];
      if (sale[i] > maxV) maxV = sale[i];
      if (jeonse[i] < minV) minV = jeonse[i];
      if (jeonse[i] > maxV) maxV = jeonse[i];
    }
    var span = Math.max(maxV - minV, 1.5);
    minV -= span * 0.12;
    maxV += span * 0.15;

    var W = 320;
    var H = 116;
    var padL = 14;
    var padR = 14;
    var padT = 14;
    var padB = 22;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;

    function getX(idx) {
      return padL + (idx / (n - 1)) * plotW;
    }
    function getY(val) {
      return padT + (1 - (val - minV) / (maxV - minV)) * plotH;
    }

    var salePts = [];
    var jeonsePts = [];
    for (var j = 0; j < n; j++) {
      salePts.push(getX(j).toFixed(1) + ',' + getY(sale[j]).toFixed(1));
      jeonsePts.push(getX(j).toFixed(1) + ',' + getY(jeonse[j]).toFixed(1));
    }

    var areaPath =
      'M ' + salePts[0] +
      ' L ' + salePts.slice(1).join(' L ') +
      ' L ' + getX(n - 1).toFixed(1) + ',' + (padT + plotH).toFixed(1) +
      ' L ' + getX(0).toFixed(1) + ',' + (padT + plotH).toFixed(1) + ' Z';

    var lastIdx = n - 1;
    var lastX = getX(lastIdx).toFixed(1);
    var lastSaleY = getY(sale[lastIdx]).toFixed(1);
    var lastJeonseY = getY(jeonse[lastIdx]).toFixed(1);
    var midIdx = Math.floor(n / 2);

    var gradId = 'vicSaleGrad_' + uid;
    var lastMonth = months[lastIdx] || '최근';
    var ariaDesc =
      reg.name + ' 최근 12개월 아파트 지수: 매매 ' + formatPct(px.sale_yoy_pct) +
      '(' + sale[lastIdx].toFixed(1) + '), 전세 ' + formatPct(px.jeonse_yoy_pct) +
      '(' + jeonse[lastIdx].toFixed(1) + ')';

    return (
      '<section class="vic-card" aria-label="최근 12개월 매매 및 전세 지수 흐름">' +
        '<div class="vic-card-head">' +
          '<h5 class="vic-card-title">최근 12개월 매매·전세 지수</h5>' +
          '<span class="vic-pill vic-pill-neutral">기준 100.0</span>' +
        '</div>' +
        '<div class="vic-legend-row">' +
          '<div class="vic-legend-group">' +
            '<span class="vic-legend-item"><i class="vic-dot vic-dot-sale"></i>매매 ' + escapeHtml(formatPct(px.sale_yoy_pct)) + '</span>' +
            '<span class="vic-legend-item"><i class="vic-dot vic-dot-jeonse"></i>전세 ' + escapeHtml(formatPct(px.jeonse_yoy_pct)) + '</span>' +
          '</div>' +
          '<span class="vic-readout" data-vic-readout>' +
            escapeHtml(lastMonth + ' · 매매 ' + sale[lastIdx].toFixed(1) + ' / 전세 ' + jeonse[lastIdx].toFixed(1)) +
          '</span>' +
        '</div>' +
        '<div class="vic-svg-wrap">' +
          '<svg class="vic-svg vic-spark-svg" viewBox="0 0 ' + W + ' ' + H + '" tabindex="0" role="img" aria-label="' + escapeHtml(ariaDesc) + '" data-vic-spark>' +
            '<defs>' +
              '<linearGradient id="' + gradId + '" x1="0" y1="0" x2="0" y2="1">' +
                '<stop offset="0%" stop-color="#3182f6" stop-opacity="0.16" />' +
                '<stop offset="100%" stop-color="#3182f6" stop-opacity="0.01" />' +
              '</linearGradient>' +
            '</defs>' +
            '<line x1="' + padL + '" y1="' + (padT + plotH).toFixed(1) + '" x2="' + (W - padR) + '" y2="' + (padT + plotH).toFixed(1) + '" stroke="#e5e8eb" stroke-width="1" />' +
            '<line x1="' + padL + '" y1="' + (padT + plotH / 2).toFixed(1) + '" x2="' + (W - padR) + '" y2="' + (padT + plotH / 2).toFixed(1) + '" stroke="#f2f4f6" stroke-width="1" />' +
            '<path d="' + areaPath + '" fill="url(#' + gradId + ')" />' +
            '<polyline points="' + jeonsePts.join(' ') + '" fill="none" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />' +
            '<polyline points="' + salePts.join(' ') + '" fill="none" stroke="#3182f6" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />' +
            '<line data-vic-guide x1="' + lastX + '" y1="' + padT + '" x2="' + lastX + '" y2="' + (padT + plotH) + '" stroke="#94a3b8" stroke-width="1" stroke-dasharray="3 2" />' +
            '<circle data-vic-dot-j cx="' + lastX + '" cy="' + lastJeonseY + '" r="3.4" fill="#10b981" stroke="#ffffff" stroke-width="1.5" />' +
            '<circle data-vic-dot-s cx="' + lastX + '" cy="' + lastSaleY + '" r="4" fill="#3182f6" stroke="#ffffff" stroke-width="1.6" />' +
            '<text x="' + padL + '" y="' + (H - 5) + '" text-anchor="start" font-size="9.5" font-weight="700" fill="#8b95a1">' + escapeHtml(months[0] || '') + '</text>' +
            '<text x="' + getX(midIdx).toFixed(1) + '" y="' + (H - 5) + '" text-anchor="middle" font-size="9.5" font-weight="700" fill="#8b95a1">' + escapeHtml(months[midIdx] || '') + '</text>' +
            '<text x="' + (W - padR) + '" y="' + (H - 5) + '" text-anchor="end" font-size="9.5" font-weight="700" fill="#8b95a1">' + escapeHtml(lastMonth) + '</text>' +
          '</svg>' +
        '</div>' +
      '</section>'
    );
  }

  /** 스파크라인 마우스·터치·키보드 탐색 바인딩 */
  function bindSparklineInteractions(rootEl, reg) {
    var svg = rootEl.querySelector('[data-vic-spark]');
    var readout = rootEl.querySelector('[data-vic-readout]');
    var guide = rootEl.querySelector('[data-vic-guide]');
    var dotS = rootEl.querySelector('[data-vic-dot-s]');
    var dotJ = rootEl.querySelector('[data-vic-dot-j]');
    if (!svg || !readout || !guide || !dotS || !dotJ) return;

    var px = reg.price_index_12m;
    var months = px.months || [];
    var sale = px.sale;
    var jeonse = px.jeonse;
    var n = Math.min(sale.length, jeonse.length);

    var minV = Infinity;
    var maxV = -Infinity;
    for (var i = 0; i < n; i++) {
      if (sale[i] < minV) minV = sale[i];
      if (sale[i] > maxV) maxV = sale[i];
      if (jeonse[i] < minV) minV = jeonse[i];
      if (jeonse[i] > maxV) maxV = jeonse[i];
    }
    var span = Math.max(maxV - minV, 1.5);
    minV -= span * 0.12;
    maxV += span * 0.15;

    var W = 320;
    var padL = 14;
    var padR = 14;
    var padT = 14;
    var plotW = W - padL - padR;
    var plotH = 116 - padT - 22;
    var activeIdx = n - 1;

    function updatePoint(idx) {
      var clamped = Math.max(0, Math.min(n - 1, idx));
      activeIdx = clamped;
      var x = padL + (clamped / (n - 1)) * plotW;
      var sy = padT + (1 - (sale[clamped] - minV) / (maxV - minV)) * plotH;
      var jy = padT + (1 - (jeonse[clamped] - minV) / (maxV - minV)) * plotH;

      guide.setAttribute('x1', x.toFixed(1));
      guide.setAttribute('x2', x.toFixed(1));
      dotS.setAttribute('cx', x.toFixed(1));
      dotS.setAttribute('cy', sy.toFixed(1));
      dotJ.setAttribute('cx', x.toFixed(1));
      dotJ.setAttribute('cy', jy.toFixed(1));

      var mLabel = months[clamped] || (clamped + 1) + '월';
      readout.textContent =
        mLabel + ' · 매매 ' + sale[clamped].toFixed(1) + ' / 전세 ' + jeonse[clamped].toFixed(1);
    }

    function handlePointer(ev) {
      var rect = svg.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      var relX = ((ev.clientX - rect.left) / rect.width) * W;
      var ratio = (relX - padL) / plotW;
      var idx = Math.round(ratio * (n - 1));
      updatePoint(idx);
    }

    svg.addEventListener('pointermove', handlePointer);
    svg.addEventListener('pointerdown', handlePointer);
    svg.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        updatePoint(activeIdx - 1);
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        updatePoint(activeIdx + 1);
      }
    });
  }

  /** 지정 컨테이너에 권역 3요소 미니 카드 렌더링 */
  function renderForRegion(containerEl, regionText, opts) {
    if (!containerEl) return Promise.resolve(null);
    var options = opts || {};
    var seq = 1;
    if (renderSeqMap) {
      seq = (renderSeqMap.get(containerEl) || 0) + 1;
      renderSeqMap.set(containerEl, seq);
    }

    if (!cachedData && options.showSkeleton !== false) {
      containerEl.innerHTML = '<div class="vic-root"><div class="vic-skeleton" aria-hidden="true"></div></div>';
    }

    return loadData(options.dataUrl).then(function (dataset) {
      if (renderSeqMap && renderSeqMap.get(containerEl) !== seq) {
        return null;
      }

      var reg = matchRegion(regionText, options.fallbackText, dataset);
      if (!reg) {
        containerEl.innerHTML = '';
        return null;
      }

      var uid = String(reg.id) + '_' + String(seq);
      var html =
        '<div class="vic-root" data-vic-region="' + escapeHtml(reg.id) + '">' +
          '<div class="vic-header">' +
            '<div class="vic-title-wrap">' +
              '<span class="vic-badge-region">' + escapeHtml(reg.short_name || reg.name) + '</span>' +
              '<h4 class="vic-title">권역 입주·통근·지수 브리핑</h4>' +
            '</div>' +
            '<span class="vic-meta">' + escapeHtml(reg.group || '수도권') + '</span>' +
          '</div>' +
          '<div class="vic-stack">' +
            buildCommuteCardHtml(reg) +
            buildSupplyCardHtml(reg) +
            buildSparklineCardHtml(reg, uid) +
          '</div>' +
          '<div class="vic-footer">' + escapeHtml(dataset.disclaimer || '') + '</div>' +
        '</div>';

      containerEl.innerHTML = html;
      bindSparklineInteractions(containerEl, reg);
      return reg;
    }).catch(function () {
      if (!renderSeqMap || renderSeqMap.get(containerEl) === seq) {
        containerEl.innerHTML = '';
      }
      return null;
    });
  }

  /** 선택 사항: #md-region 텍스트 변화를 감지해 자동 렌더링 */
  function attachAutoObserver(opts) {
    if (typeof MutationObserver !== 'function' || typeof document === 'undefined') return null;
    var options = opts || {};
    var regionEl = document.querySelector(options.regionSelector || '#md-region');
    var nameEl = document.querySelector(options.nameSelector || '#md-name');
    var containerEl = document.querySelector(options.containerSelector || '#valus-intel-mount');
    if (!regionEl || !containerEl) return null;

    if (activeObserver) {
      activeObserver.disconnect();
      activeObserver = null;
    }

    var trigger = function () {
      renderForRegion(containerEl, regionEl.textContent || '', {
        fallbackText: nameEl ? nameEl.textContent || '' : '',
        dataUrl: options.dataUrl,
      });
    };

    activeObserver = new MutationObserver(trigger);
    activeObserver.observe(regionEl, { childList: true, characterData: true, subtree: true });
    trigger();
    return activeObserver;
  }

  global.ValusIntelCharts = {
    version: '15.0',
    loadData: loadData,
    setData: setData,
    matchRegion: matchRegion,
    renderForRegion: renderForRegion,
    attachAutoObserver: attachAutoObserver,
  };
})(typeof window !== 'undefined' ? window : globalThis);

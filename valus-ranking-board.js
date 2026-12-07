/**
 * Valus Lab v37.0 — 호갱노노·아실·리치고 스타일 권역 TOP 랭킹 & 청약 프리셋 보드
 *
 * - 외부 라이브러리 0% (순수 SVG 가로 바 + Vanilla JS)
 * - 공개 API:
 *   - window.ValusRankingBoard.mount(containerEl, { onSelectRegion, onApplyPreset, dataUrl, initialTab, initialMetric, defaultLimit })
 *   - window.ValusRankingBoard.loadData(url?)
 *   - window.ValusRankingBoard.setData(dataset)
 *   - window.ValusRankingBoard.getRankings(metric, filter, dataset?)
 * - DESIGN.md OKLCH + Anti-Slop 준수, 모바일 390px 가로 넘침 0px 보장
 */
(function (global) {
  'use strict';

  var DEFAULT_DATA_URL = './region_rankings.json';
  var cachedData = null;
  var inflightPromise = null;

  var METRICS = [
    { id: 'avg_84_uk', label: '매매가', desc: '84㎡ 대표 시세 높은 순' },
    { id: 'pyeong_man', label: '평당가', desc: '3.3㎡당 가격 높은 순' },
    { id: 'jeonse_ratio_pct', label: '전세가율', desc: '매매 대비 전세 비율 높은 순' },
    { id: 'yoy_12m_pct', label: '1년 상승률', desc: '최근 12개월 변동률 높은 순' },
    { id: 'supply_shortage', label: '공급부족', desc: '적정수요 대비 입주물량 적은 순' },
    { id: 'gbd_min', label: '강남 통근', desc: '강남 업무지구 대중교통 빠른 순' },
  ];

  var FILTERS = [
    { id: 'all', label: '전국 전체' },
    { id: 'metro', label: '지방 광역시' },
    { id: 'capital', label: '수도권' },
    { id: 'under15', label: '15억 이하' },
    { id: 'jr60', label: '전세가율 60%+' },
  ];

  /** HTML 특수문자 이스케이프 */
  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** 천단위 콤마 숫자 포맷 */
  function fmtNum(n) {
    var num = Number(n);
    if (!isFinite(num)) return '0';
    return Math.round(num).toLocaleString('ko-KR');
  }

  /** 부호 포함 억 단위 포맷 */
  function fmtSignedUk(val) {
    var n = Number(val);
    if (!isFinite(n)) return '0.0억';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '억';
  }

  /** 부호 포함 퍼센트 포맷 */
  function fmtSignedPct(val) {
    var n = Number(val);
    if (!isFinite(n)) return '0.0%';
    return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  }

  /** region_rankings.json 비동기 1회 로드 및 캐시 */
  function loadData(url) {
    if (cachedData) return Promise.resolve(cachedData);
    if (inflightPromise) return inflightPromise;

    var target = url || DEFAULT_DATA_URL;
    inflightPromise = fetch(target, { cache: 'default' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (json) {
        if (!json || !Array.isArray(json.regions)) {
          throw new Error('잘못된 region_rankings.json 스키마');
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

  /** 외부 테스트 및 프리로드 주입용 세터 */
  function setData(dataset) {
    if (dataset && Array.isArray(dataset.regions)) {
      cachedData = dataset;
    }
  }

  /** 퀵필터 및 6종 정렬 적용 결과 반환 */
  function getRankings(metric, filterId, dataset) {
    var ds = dataset || cachedData;
    if (!ds || !Array.isArray(ds.regions)) return [];

    var rows = ds.regions.filter(function (r) {
      var isCapital = r.group === '서울' || r.group === '경기' || r.group === '인천';
      if (filterId === 'metro') return !isCapital;
      if (filterId === 'capital') return isCapital;
      if (filterId === 'under15') return Number(r.avg_84_uk) <= 15.0;
      if (filterId === 'jr60') return Number(r.jeonse_ratio_pct) >= 60.0;
      if (filterId === 'gbd30') return r.gbd_min != null && Number(r.gbd_min) <= 30;
      return true;
    });

    if (metric === 'gbd_min') {
      rows = rows.filter(function (r) {
        return r.gbd_min != null && isFinite(Number(r.gbd_min));
      });
    }

    rows = rows.slice();
    rows.sort(function (a, b) {
      if (metric === 'supply_shortage') {
        return Number(a.supply_ratio_pct) - Number(b.supply_ratio_pct);
      }
      if (metric === 'gbd_min') {
        return Number(a.gbd_min) - Number(b.gbd_min);
      }
      return Number(b[metric] || 0) - Number(a[metric] || 0);
    });

    return rows;
  }

  /** 지표별 순수 SVG 가로 바 비율(0.08~1.0), 색상, 핵심·보조 KPI 계산 */
  function describeMetric(row, metric, maxRef) {
    if (metric === 'avg_84_uk') {
      return {
        ratio: Math.max(0.08, Math.min(1, Number(row.avg_84_uk) / Math.max(maxRef, 1))),
        color: '#3182f6',
        kpi: Number(row.avg_84_uk).toFixed(1) + '억',
        kpiCls: 'is-blue',
        sub: '평당 ' + fmtNum(row.pyeong_man) + '만',
      };
    }
    if (metric === 'pyeong_man') {
      return {
        ratio: Math.max(0.08, Math.min(1, Number(row.pyeong_man) / Math.max(maxRef, 1))),
        color: '#3182f6',
        kpi: fmtNum(row.pyeong_man) + '만',
        kpiCls: 'is-blue',
        sub: '84㎡ ' + Number(row.avg_84_uk).toFixed(1) + '억',
      };
    }
    if (metric === 'jeonse_ratio_pct') {
      var jr = Number(row.jeonse_ratio_pct);
      return {
        ratio: Math.max(0.1, Math.min(1, jr / 80)),
        color: jr >= 60 ? '#03c75a' : '#3182f6',
        kpi: jr.toFixed(1) + '%',
        kpiCls: jr >= 60 ? 'is-pos' : '',
        sub: '전세 갭 ' + Number(row.gap_uk).toFixed(1) + '억',
      };
    }
    if (metric === 'yoy_12m_pct') {
      var yoy = Number(row.yoy_12m_pct);
      return {
        ratio: Math.max(0.08, Math.min(1, Math.abs(yoy) / Math.max(maxRef, 1))),
        color: yoy >= 5 ? '#03c75a' : (yoy < 0 ? '#f04452' : '#3182f6'),
        kpi: fmtSignedPct(yoy),
        kpiCls: yoy > 0 ? 'is-pos' : (yoy < 0 ? 'is-neg' : ''),
        sub: '84㎡ ' + Number(row.avg_84_uk).toFixed(1) + '억',
      };
    }
    if (metric === 'supply_shortage') {
      var sp = Number(row.supply_ratio_pct);
      // 공급이 부족할수록(비율이 낮을수록) 바가 길게 강조
      var shortageScore = Math.max(0.12, Math.min(1, (160 - sp) / 120));
      var barColor = row.supply_status === '부족' ? '#3182f6' : (row.supply_status === '과잉' ? '#f04452' : '#03c75a');
      return {
        ratio: shortageScore,
        color: barColor,
        kpi: sp + '% ' + row.supply_status,
        kpiCls: row.supply_status === '부족' ? 'is-blue' : (row.supply_status === '과잉' ? 'is-neg' : 'is-pos'),
        sub: '3년 연평균 적정대비',
      };
    }
    // gbd_min (강남 통근 빠른 순)
    var mins = Number(row.gbd_min || 60);
    var speedRatio = Math.max(0.12, Math.min(1, (80 - mins) / 72));
    return {
      ratio: speedRatio,
      color: mins <= 25 ? '#03c75a' : '#3182f6',
      kpi: mins + '분',
      kpiCls: mins <= 25 ? 'is-pos' : 'is-blue',
      sub: row.gbd_note || '대중교통 기준',
    };
  }

  /** 순수 SVG 가로 바 마크업 생성 */
  function buildBarSvg(ratio, color) {
    var fillW = Math.max(8, Math.round(ratio * 120));
    return (
      '<svg class="vrkb-bar-svg" viewBox="0 0 120 6" aria-hidden="true">' +
        '<rect x="0" y="0" width="120" height="6" rx="3" fill="#f2f4f7" />' +
        '<rect x="0" y="0" width="' + fillW + '" height="6" rx="3" fill="' + esc(color) + '" />' +
      '</svg>'
    );
  }

  /** 보드 마운트 및 인터랙션 바인딩 */
  function mount(containerEl, opts) {
    if (!containerEl) return Promise.resolve(null);
    var options = opts || {};
    var state = {
      tab: options.initialTab === 'presets' ? 'presets' : 'rankings',
      metric: options.initialMetric || 'avg_84_uk',
      filter: 'all',
      expanded: false,
      selectedId: '',
      limit: Number(options.defaultLimit) > 0 ? Number(options.defaultLimit) : 10,
    };

    var datasetRef = null;

    function render() {
      if (!datasetRef) return;
      var presets = Array.isArray(datasetRef.cheongyak_presets) ? datasetRef.cheongyak_presets : [];
      var activeMetricObj = METRICS.find(function (m) { return m.id === state.metric; }) || METRICS[0];

      var bodyHtml = '';
      if (state.tab === 'rankings') {
        var rows = getRankings(state.metric, state.filter, datasetRef);
        var maxRef = 1;
        for (var i = 0; i < rows.length; i++) {
          var v = state.metric === 'yoy_12m_pct' ? Math.abs(Number(rows[i].yoy_12m_pct)) : Number(rows[i][state.metric] || 0);
          if (v > maxRef) maxRef = v;
        }

        var sortBtns = METRICS.map(function (m) {
          var cls = m.id === state.metric ? 'vrkb-sort-btn is-active' : 'vrkb-sort-btn';
          return '<button type="button" class="' + cls + '" data-vrkb-metric="' + esc(m.id) + '" aria-pressed="' + (m.id === state.metric ? 'true' : 'false') + '">' + esc(m.label) + '</button>';
        }).join('');

        var filterBtns = FILTERS.map(function (f) {
          var cls = f.id === state.filter ? 'vrkb-filter-btn is-active' : 'vrkb-filter-btn';
          return '<button type="button" class="' + cls + '" data-vrkb-filter="' + esc(f.id) + '" aria-pressed="' + (f.id === state.filter ? 'true' : 'false') + '">' + esc(f.label) + '</button>';
        }).join('');

        var visibleRows = state.expanded ? rows : rows.slice(0, state.limit);
        var listHtml = '';
        if (!visibleRows.length) {
          listHtml = '<div class="vrkb-empty">선택한 조건에 맞는 권역이 없습니다. 필터를 변경해 보세요.</div>';
        } else {
          listHtml = visibleRows.map(function (r, idx) {
            var info = describeMetric(r, state.metric, maxRef);
            var rankCls = idx < 3 ? 'vrkb-rank is-top3' : 'vrkb-rank';
            var rowCls = r.id === state.selectedId ? 'vrkb-row is-selected' : 'vrkb-row';
            return (
              '<button type="button" class="' + rowCls + '" data-vrkb-region="' + esc(r.id) + '" aria-label="' + esc((idx + 1) + '위 ' + r.name + ' ' + info.kpi + ' 지도로 이동') + '">' +
                '<span class="' + rankCls + '">' + (idx + 1) + '</span>' +
                '<span class="vrkb-row-mid">' +
                  '<span class="vrkb-row-title-line">' +
                    '<span class="vrkb-name">' + esc(r.short_name) + '</span>' +
                    '<span class="vrkb-tier">' + esc(r.tier_label) + '</span>' +
                  '</span>' +
                  '<span class="vrkb-meta">' + esc(r.rep_apt + ' · 갭 ' + Number(r.gap_uk).toFixed(1) + '억') + '</span>' +
                  buildBarSvg(info.ratio, info.color) +
                '</span>' +
                '<span class="vrkb-row-right">' +
                  '<span class="vrkb-kpi ' + esc(info.kpiCls) + '">' + esc(info.kpi) + '</span>' +
                  '<span class="vrkb-sub-kpi">' + esc(info.sub) + ' →</span>' +
                '</span>' +
              '</button>'
            );
          }).join('');
        }

        var moreHtml = '';
        if (rows.length > state.limit) {
          moreHtml =
            '<div class="vrkb-more-wrap">' +
              '<button type="button" class="vrkb-more-btn" data-vrkb-toggle-more>' +
                (state.expanded ? '상위 ' + state.limit + '개만 보기' : '전체 ' + rows.length + '개 권역 모두 보기') +
              '</button>' +
            '</div>';
        }

        bodyHtml =
          '<div class="vrkb-controls">' +
            '<div class="vrkb-chip-row" role="group" aria-label="랭킹 정렬 기준">' + sortBtns + '</div>' +
            '<div class="vrkb-filter-row">' +
              '<div class="vrkb-filter-group" role="group" aria-label="권역 퀵 필터">' + filterBtns + '</div>' +
              '<span class="vrkb-count">' + esc(activeMetricObj.desc + ' · ' + rows.length + '곳') + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="vrkb-list">' + listHtml + '</div>' +
          moreHtml;
      } else {
        var presetItems = presets.map(function (p) {
          var isPos = Number(p.est_margin_uk) >= 0;
          var marginCls = isPos ? 'vrkb-kpi-val is-pos' : 'vrkb-kpi-val is-neg';
          return (
            '<article class="vrkb-preset-item" data-vrkb-preset-card="' + esc(p.id) + '">' +
              '<div class="vrkb-preset-head">' +
                '<div class="vrkb-preset-title-box">' +
                  '<h5 class="vrkb-preset-name">' + esc(p.name) + '</h5>' +
                  '<p class="vrkb-preset-reg">' + esc(p.region + ' · 전용 ' + p.area_m2 + '㎡ · 납부 ' + p.plan) + '</p>' +
                '</div>' +
                '<span class="vrkb-deadline">' + esc(p.deadline_badge) + '</span>' +
              '</div>' +
              '<div class="vrkb-kpi-strip">' +
                '<div class="vrkb-kpi-cell"><span class="vrkb-kpi-label">공고 분양가</span><span class="vrkb-kpi-val">' + esc(Number(p.est_price_uk).toFixed(2) + '억') + '</span></div>' +
                '<div class="vrkb-kpi-cell"><span class="vrkb-kpi-label">실질 취득원가</span><span class="vrkb-kpi-val">' + esc(Number(p.est_cost_uk).toFixed(2) + '억') + '</span></div>' +
                '<div class="vrkb-kpi-cell"><span class="vrkb-kpi-label">시세 대비 격차</span><span class="' + marginCls + '">' + esc(fmtSignedUk(p.est_margin_uk) + ' (' + fmtSignedPct(p.est_margin_pct) + ')') + '</span></div>' +
              '</div>' +
              '<p class="vrkb-preset-note">' + esc(p.note) + '</p>' +
              '<div class="vrkb-actions">' +
                '<button type="button" class="vrkb-btn-primary" data-vrkb-apply="' + esc(p.id) + '">안전마진 계산기 대입 →</button>' +
                '<button type="button" class="vrkb-btn-ghost" data-vrkb-preset-map="' + esc(p.id) + '">지도 위치 보기</button>' +
              '</div>' +
            '</article>'
          );
        }).join('');

        bodyHtml = '<div class="vrkb-preset-list">' + presetItems + '</div>';
      }

      containerEl.innerHTML =
        '<section class="vrkb-shell" aria-label="권역 TOP 랭킹 및 청약 원클릭 프리셋 보드">' +
          '<div class="vrkb-top">' +
            '<div class="vrkb-heading">' +
              '<h3 class="vrkb-title">권역 TOP 랭킹 · 청약 원클릭</h3>' +
              '<p class="vrkb-sub">전국 핵심 ' + esc(datasetRef.region_count || 23) + '개 권역 비교 및 청약 ' + esc(presets.length) + '종 즉시 대입</p>' +
            '</div>' +
            '<div class="vrkb-seg" role="tablist" aria-label="보드 보기 전환">' +
              '<button type="button" role="tab" class="vrkb-seg-btn' + (state.tab === 'rankings' ? ' is-active' : '') + '" aria-selected="' + (state.tab === 'rankings' ? 'true' : 'false') + '" data-vrkb-tab="rankings">권역 랭킹</button>' +
              '<button type="button" role="tab" class="vrkb-seg-btn' + (state.tab === 'presets' ? ' is-active' : '') + '" aria-selected="' + (state.tab === 'presets' ? 'true' : 'false') + '" data-vrkb-tab="presets">청약 대입 (' + esc(presets.length) + ')</button>' +
            '</div>' +
          '</div>' +
          bodyHtml +
          '<div class="vrkb-footer">' + esc(datasetRef.source_note || '') + '</div>' +
        '</section>';
    }

    function onClick(ev) {
      var target = ev.target;
      if (!target || !target.closest) return;

      var tabBtn = target.closest('[data-vrkb-tab]');
      if (tabBtn) {
        var nextTab = tabBtn.getAttribute('data-vrkb-tab');
        if (nextTab && nextTab !== state.tab) {
          state.tab = nextTab;
          render();
        }
        return;
      }

      var metricBtn = target.closest('[data-vrkb-metric]');
      if (metricBtn) {
        state.metric = metricBtn.getAttribute('data-vrkb-metric') || 'avg_84_uk';
        render();
        return;
      }

      var filterBtn = target.closest('[data-vrkb-filter]');
      if (filterBtn) {
        state.filter = filterBtn.getAttribute('data-vrkb-filter') || 'all';
        render();
        return;
      }

      if (target.closest('[data-vrkb-toggle-more]')) {
        state.expanded = !state.expanded;
        render();
        return;
      }

      var rowBtn = target.closest('[data-vrkb-region]');
      if (rowBtn && datasetRef) {
        var rid = rowBtn.getAttribute('data-vrkb-region');
        var reg = (datasetRef.regions || []).find(function (x) { return x.id === rid; });
        if (reg) {
          state.selectedId = reg.id;
          render();
          if (typeof options.onSelectRegion === 'function') {
            options.onSelectRegion({
              id: reg.id,
              name: reg.name,
              short_name: reg.short_name,
              lng: reg.lng,
              lat: reg.lat,
              zoom: reg.zoom || 12.6,
              region: reg,
            });
          }
        }
        return;
      }

      var applyBtn = target.closest('[data-vrkb-apply]');
      if (applyBtn && datasetRef) {
        var pid = applyBtn.getAttribute('data-vrkb-apply');
        var preset = (datasetRef.cheongyak_presets || []).find(function (x) { return x.id === pid; });
        if (preset) {
          if (typeof options.onApplyPreset === 'function') {
            options.onApplyPreset(preset);
          } else if (preset.margin_url && typeof global.location !== 'undefined') {
            global.location.href = preset.margin_url;
          }
        }
        return;
      }

      var pMapBtn = target.closest('[data-vrkb-preset-map]');
      if (pMapBtn && datasetRef) {
        var pmid = pMapBtn.getAttribute('data-vrkb-preset-map');
        var pObj = (datasetRef.cheongyak_presets || []).find(function (x) { return x.id === pmid; });
        if (pObj && typeof options.onSelectRegion === 'function') {
          options.onSelectRegion({
            id: pObj.id,
            name: pObj.name,
            short_name: pObj.name,
            lng: pObj.lng,
            lat: pObj.lat,
            zoom: pObj.zoom || 13.4,
            preset: pObj,
          });
        }
      }
    }

    containerEl.removeEventListener('click', containerEl.__vrkbClickHandler);
    containerEl.__vrkbClickHandler = onClick;
    containerEl.addEventListener('click', onClick);

    return loadData(options.dataUrl).then(function (ds) {
      datasetRef = ds;
      render();
      return {
        setTab: function (tabName) {
          state.tab = tabName === 'presets' ? 'presets' : 'rankings';
          render();
        },
        setMetric: function (metricId) {
          state.metric = metricId;
          render();
        },
        setFilter: function (filterId) {
          state.filter = filterId;
          render();
        },
        destroy: function () {
          containerEl.removeEventListener('click', onClick);
          containerEl.innerHTML = '';
        },
      };
    });
  }

  global.ValusRankingBoard = {
    version: '37.0',
    METRICS: METRICS,
    FILTERS: FILTERS,
    loadData: loadData,
    setData: setData,
    getRankings: getRankings,
    mount: mount,
  };
})(typeof window !== 'undefined' ? window : globalThis);

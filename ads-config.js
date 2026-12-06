/**
 * VALUS LAB 중앙 광고 배너 제어 모듈 (Google AdSense · Kakao AdFit · 직접 스폰서 배너 3-in-1)
 *
 * 설계 원칙:
 * 1. 승인·계약 전(`enabled: false`): 모든 `.ad-zone`을 `hidden` 유지해 1px 빈 공간이나 저급한 플레이스홀더를 절대 노출하지 않는다.
 * 2. 3종 수익원 중앙 제어:
 *    - `adsense`: Google AdSense 자동 반응형 디스플레이/인아티클
 *    - `adfit`: Kakao AdFit 반응형 (PC 728×90 / 모바일 320×100 자동 분기)
 *    - `direct`: 직접 계약 스폰서·제휴 배너 (`rel="sponsored noopener noreferrer"`, 노출 기간 `startDate`~`endDate` 자동 제어)
 *    - `dual`: 존(Zone)별 `preferred` 설정에 따라 AdSense / AdFit / Direct 배너를 혼합 운영
 * 3. 팝업·인터스티셜·시뮬레이터 입력 방해 배너는 영구 금지하며 CLS 0 예약 높이와 SPONSORED 프레임을 강제한다.
 */
(function initValusAds() {
  window.VALUS_ADS_CONFIG = {
    enabled: false, // Google AdSense(ca-pub-...) 심사 신청 또는 승인 즉시 true로 전환
    autoAds: true, // true 시 adsenseClient만 입력해도 전 페이지 자동 광고·심사 크롤러 코드 자동 로드
    provider: 'adsense', // 'adsense' | 'adfit' | 'direct' | 'dual' (웹사이트 수익원: 애드센스 기본)
    adsenseClient: '', // 예: 'ca-pub-XXXXXXXXXXXXXXXX' (apply_adsense_id.py로 1초 자동 주입)
    slots: {
      'valus-home-mid': {
        preferred: 'adsense',
        slotId: '',
        format: 'horizontal',
        adfitUnitPc: '',
        adfitUnitMobile: '',
        direct: null,
        minHeight: 104,
        label: 'ADVERTISEMENT'
      },
      'valus-radar-bottom': {
        preferred: 'adsense',
        slotId: '',
        format: 'horizontal',
        adfitUnitPc: '',
        adfitUnitMobile: '',
        direct: null,
        minHeight: 104,
        label: 'ADVERTISEMENT'
      },
      'valus-map-bottom': {
        preferred: 'adsense',
        slotId: '',
        format: 'horizontal',
        adfitUnitPc: '',
        adfitUnitMobile: '',
        direct: null,
        minHeight: 104,
        label: 'ADVERTISEMENT'
      },
      'valus-brief-mid': {
        preferred: 'adsense',
        slotId: '', // AdSense data-ad-slot
        format: 'horizontal',
        adfitUnitPc: '', // 예: 'DAN-XXXXXXXXXXXXXXXX' (728x90)
        adfitUnitMobile: '', // 예: 'DAN-YYYYYYYYYYYYYYYY' (320x100)
        direct: null,
        minHeight: 104,
        label: 'ADVERTISEMENT'
      },
      'valus-macro-bottom': {
        preferred: 'adsense',
        slotId: '',
        format: 'horizontal',
        adfitUnitPc: '',
        adfitUnitMobile: '',
        direct: null,
        minHeight: 104,
        label: 'ADVERTISEMENT'
      },
      'valus-sim-bottom': {
        preferred: 'adsense',
        slotId: '',
        format: 'auto',
        adfitUnitPc: '',
        adfitUnitMobile: '',
        direct: null,
        minHeight: 112,
        label: 'ADVERTISEMENT'
      },
      'valus-pro-mid': {
        preferred: 'adsense',
        slotId: '',
        format: 'horizontal',
        adfitUnitPc: '',
        adfitUnitMobile: '',
        direct: null,
        minHeight: 104,
        label: 'ADVERTISEMENT'
      },
      'valus-article-top': {
        preferred: 'adsense',
        slotId: '',
        format: 'fluid',
        adfitUnitPc: '',
        adfitUnitMobile: '',
        direct: null,
        minHeight: 112,
        label: 'ADVERTISEMENT'
      },
      'valus-article-bottom': {
        preferred: 'adsense',
        slotId: '',
        format: 'autorelaxed',
        adfitUnitPc: '',
        adfitUnitMobile: '',
        direct: null,
        minHeight: 140,
        label: 'ADVERTISEMENT'
      }
    }
  };

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isWithinSchedule(directCfg) {
    if (!directCfg) return false;
    var today = new Date().toISOString().slice(0, 10);
    if (directCfg.startDate && today < directCfg.startDate) return false;
    if (directCfg.endDate && today > directCfg.endDate) return false;
    return true;
  }

  function ensureAdSenseScript(client) {
    if (!client || document.querySelector('script[data-valus-adsense]')) return;
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(client);
    s.crossOrigin = 'anonymous';
    s.setAttribute('data-valus-adsense', '1');
    document.head.appendChild(s);
  }

  function ensureAdFitScript() {
    if (document.querySelector('script[data-valus-adfit]')) return;
    var s = document.createElement('script');
    s.async = true;
    s.type = 'text/javascript';
    s.src = 'https://t1.daumcdn.net/kas/static/ba.min.js';
    s.setAttribute('data-valus-adfit', '1');
    document.head.appendChild(s);
  }

  function renderAdSenseZone(zone, cfg, meta) {
    if (!cfg.adsenseClient || !meta.slotId) return false;
    ensureAdSenseScript(cfg.adsenseClient);
    zone.hidden = false;
    zone.style.minHeight = (meta.minHeight || 104) + 'px';
    zone.innerHTML =
      '<div class="ad-zone-label">' + escHtml(meta.label || 'SPONSORED') + '</div>' +
      '<ins class="adsbygoogle" style="display:block" ' +
        'data-ad-client="' + escHtml(cfg.adsenseClient) + '" ' +
        'data-ad-slot="' + escHtml(meta.slotId) + '" ' +
        'data-ad-format="' + escHtml(meta.format || 'auto') + '" ' +
        'data-full-width-responsive="true"></ins>';
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (e) {}
    return true;
  }

  function renderAdFitZone(zone, meta) {
    var isDesktop = (window.innerWidth || 375) >= 768;
    var unit = isDesktop
      ? (meta.adfitUnitPc || meta.adfitUnitMobile)
      : (meta.adfitUnitMobile || meta.adfitUnitPc);
    if (!unit) return false;

    var w = isDesktop && meta.adfitUnitPc ? 728 : 320;
    var h = isDesktop && meta.adfitUnitPc ? 90 : 100;
    zone.hidden = false;
    zone.style.minHeight = Math.max(meta.minHeight || 104, h + 24) + 'px';
    zone.innerHTML =
      '<div class="ad-zone-label">' + escHtml(meta.label || 'SPONSORED') + '</div>' +
      '<div style="display:flex;justify-content:center;width:100%;overflow:hidden;">' +
        '<ins class="kakao_ad_area" style="display:none;" ' +
          'data-ad-unit="' + escHtml(unit) + '" ' +
          'data-ad-width="' + w + '" ' +
          'data-ad-height="' + h + '"></ins>' +
      '</div>';
    return true;
  }

  function renderDirectZone(zone, meta) {
    var d = meta.direct;
    if (!d || !d.href || !/^https:\/\//.test(d.href) || !isWithinSchedule(d)) return false;

    zone.hidden = false;
    zone.style.minHeight = (meta.minHeight || 104) + 'px';
    if (d.imageUrl && /^https:\/\//.test(d.imageUrl)) {
      zone.innerHTML =
        '<div class="ad-zone-label">' + escHtml(meta.label || 'SPONSORED') + '</div>' +
        '<a href="' + escHtml(d.href) + '" target="_blank" rel="sponsored noopener noreferrer" style="display:block;text-align:center;">' +
          '<img src="' + escHtml(d.imageUrl) + '" alt="' + escHtml(d.alt || d.title || '스폰서 배너') + '" loading="lazy" style="max-width:100%;height:auto;border-radius:10px;display:inline-block;" />' +
        '</a>';
      return true;
    }

    zone.innerHTML =
      '<div class="ad-zone-label">' + escHtml(meta.label || 'SPONSORED') + '</div>' +
      '<a href="' + escHtml(d.href) + '" target="_blank" rel="sponsored noopener noreferrer" ' +
        'style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;border-radius:12px;background:#ffffff;border:1px solid #e2e8f0;text-decoration:none;color:#0f172a;">' +
        '<div style="flex:1 1 240px;">' +
          '<strong style="display:block;font-size:0.95rem;font-weight:800;margin-bottom:3px;">' + escHtml(d.title || '파트너 안내') + '</strong>' +
          '<span style="font-size:0.84rem;color:#475569;">' + escHtml(d.desc || '') + '</span>' +
        '</div>' +
        '<span style="padding:8px 14px;border-radius:8px;background:#0b1324;color:#ffffff;font-size:0.8125rem;font-weight:700;white-space:nowrap;">' + escHtml(d.cta || '자세히 보기') + ' →</span>' +
      '</a>';
    return true;
  }

  function mountAllZones(cfg) {
    var adfitMounted = false;
    var zones = document.querySelectorAll('.ad-zone[data-ad-slot]');
    zones.forEach(function (zone) {
      var key = zone.getAttribute('data-ad-slot');
      var meta = cfg.slots && cfg.slots[key];
      if (!meta) return;

      var mode = cfg.provider === 'dual' ? (meta.preferred || 'adsense') : cfg.provider;
      var order = cfg.provider === 'dual'
        ? [mode, 'direct', 'adsense', 'adfit']
        : [mode];

      for (var i = 0; i < order.length; i++) {
        var m = order[i];
        var ok = false;
        if (m === 'direct') ok = renderDirectZone(zone, meta);
        else if (m === 'adsense') ok = renderAdSenseZone(zone, cfg, meta);
        else if (m === 'adfit') {
          ok = renderAdFitZone(zone, meta);
          if (ok) adfitMounted = true;
        }
        if (ok) break;
      }
    });
    if (adfitMounted) ensureAdFitScript();
  }

  document.addEventListener('DOMContentLoaded', function () {
    var cfg = window.VALUS_ADS_CONFIG;
    if (!cfg) return;
    // AdSense 심사 대기/자동 광고 모드: adsenseClient가 등록되면 전 페이지에 공식 심사·자동광고 스크립트 즉시 로드
    if (cfg.adsenseClient && cfg.autoAds) {
      ensureAdSenseScript(cfg.adsenseClient);
    }
    if (!cfg.enabled) return;
    mountAllZones(cfg);
  });
})();

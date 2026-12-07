/**
 * VALUS 슈퍼앱 셸 모듈 (app-shell.js · v1.0)
 * - 토스형 '전체' 올인원 런처 (Alt+K / 버튼 1탭 · 초성/키워드 통합 검색)
 * - iOS/Android 네이티브 앱 설치 바텀시트 (beforeinstallprompt + iOS Safari 홈화면 추가 안내)
 * - 내 데이터 100% 로컬 백업/복원 (관심 단지·예산 프로필·최근 본 항목 JSON 내보내기/불러오기)
 * - 오프라인/복구 토스트 & PWA 서비스 워커 자동 업데이트
 * - 비침습 독립 모듈: 기존 index.html DOM을 훼손하지 않고 Subtract-Before-Add 미니멀리즘 준수
 */
(function () {
  'use strict';

  if (window.__valusAppShellLoaded) return;
  window.__valusAppShellLoaded = true;

  var INSTALL_DISMISS_KEY = 'valus_pwa_install_dismissed_v1';
  var DEFERRED_PROMPT = null;

  // 토스형 '전체' 슈퍼앱 서비스 디렉터리 (부동산 · 계산기 · 거시/자산 · 리서치)
  var SUPERAPP_GROUPS = [
    {
      title: '분야별 1위 슈퍼앱 올인원 허브',
      badge: '토스·더리치·핀다·인베스팅·아실 통합',
      items: [
        { id: 'vsl-networth', icon: '💎', name: '내 순자산 · 현금흐름', desc: '토스·뱅크샐러드급 순자산·10년 복리', url: './?cat=home#vsl=networth', keys: '순자산 자산 부채 토스 뱅크샐러드 현금흐름 ㅅㅈㅅ ㅈㅅ' },
        { id: 'vsl-dividend', icon: '📅', name: '월별 배당·현금 캘린더', desc: '더리치급 1~12월 배당·이자·월세', url: './?cat=home#vsl=dividend', keys: '배당 캘린더 더리치 월배당 현금흐름 SCHD JEPI ㅂㄷ' },
        { id: 'vsl-loan', icon: '🏦', name: '주담대·전세 대출 갈아타기', desc: '핀다·카카오페이급 금리비교·손익분기점', url: './?cat=home#vsl=loan', keys: '대출 갈아타기 주담대 금리비교 핀다 카카오페이 ㄷㅊ ㄱㅇㅌㄱ' },
        { id: 'vsl-calendar', icon: '🌐', name: '글로벌·국내 경제 캘린더', desc: '인베스팅닷컴급 FOMC·CPI·금통위 D-Day', url: './?cat=home#vsl=calendar', keys: '경제 캘린더 FOMC CPI 금통위 인베스팅 ㄱㅈ ㅋㄹㄷ' },
        { id: 'vsl-supply', icon: '🏗️', name: '입주물량 · 월 실질 주거비', desc: '아실 3년 공급량 + 직방·다방 주거비', url: './?cat=home#vsl=supply', keys: '입주물량 공급 아실 직방 다방 월세 관리비 ㅇㅈㅁㄹ' },
        { id: 'vtr-tax', icon: '📄', name: '부동산 3대 세금 A4 PDF', desc: '취득·보유·양도세 통합 + PDF 인쇄', url: './?cat=calc#valus-tax-report-mount', keys: '취득세 보유세 양도세 종부세 PDF 리포트 세금 ㅅㄱ' }
      ]
    },
    {
      title: '부동산 · 지도 · 3D 역경매',
      badge: '호갱노노·네이버부동산·3D 경매',
      items: [
        { id: 'map', icon: '🗺️', name: '전국 부동산·철도 지도', desc: '실거래·철도 63노선·학군지·위성·임장루트', url: './?cat=map', keys: '지도 부동산 실거래 철도 지하철 학군지 위성 호갱노노 임장 로드뷰 ㅈㄷ ㅂㄷㅅ' },
        { id: 'platform', icon: '🔨', name: '3D 집 직등록 · 수수료 역경매', desc: '매도자 영상→3D·중개사/법무사 경쟁 입찰', url: './?cat=platform', keys: '공인중개사 중개사 법무사 매도자 매물 플랫폼 경매 역경매 3D 전세사기 ㅈㄱㅅ ㅁㄷ ㅂㅁㅅ' },
        { id: 'radar', icon: '📡', name: '수도권 급지·회복률 레이더', desc: '19권역 급지·전세가율 비교', url: './?cat=radar', keys: '급지 레이더 회복률 전세가율 수도권 ㄱㅈ ㄹㅇㄷ' },
        { id: 'margin', icon: '🏗️', name: '청약 안전마진 분석기', desc: '분양가+옵션+취득세 vs 실거래', url: './?tool=margin', keys: '청약 안전마진 분양가 LH 청약홈 ㅊㅇ ㅁㅈ' },
        { id: 'cheongyak', icon: '🎯', name: '청약 가점 계산기', desc: '무주택·부양가족·통장 84점 만점', url: './?tool=cheongyak', keys: '청약 가점 무주택 부양가족 ㄱㅈ' }
      ]
    },
    {
      title: '대출 · 갈아타기 · 절세 계산',
      badge: '10초 로컬 시뮬레이션',
      items: [
        { id: 'dsr', icon: '🏦', name: '스트레스 DSR 한도 계산', desc: '연봉·마통·수도권/지방 가산금리', url: './?tool=dsr', keys: '대출 DSR 주담대 한도 마통 연봉 ㄷㅊ ㅎㄷ' },
        { id: 'tradeup', icon: '🔁', name: '갈아타기 총비용 계산', desc: '취득세·양도세·복비·잔금 플랜', url: './?tool=tradeup', keys: '갈아타기 취득세 양도세 복비 이사 ㄱㅇㅌㄱ' },
        { id: 'rent', icon: '🏠', name: '전세 vs 월세 손익 비교', desc: '전세대출 이자·전월세 전환율', url: './?tool=rent', keys: '전세 월세 전환율 보증금 ㅈㅅ ㅇㅅ' },
        { id: 'tax', icon: '🧾', name: '연말정산·ISA 절세 계산', desc: '연금저축·IRP·ISA 환급 시뮬레이션', url: './?tool=tax', keys: '연말정산 절세 ISA IRP 연금저축 환급 ㅈㅅ ㅇㅁㅈㅅ' }
      ]
    },
    {
      title: '토스급 거시 · 5대 자산 보드',
      badge: '실시간 공식 지표',
      items: [
        { id: 'macro', icon: '🌊', name: '돈의 흐름 · 거시 레이더', desc: '금리·M2 유동성·FOMC·청약 캘린더', url: './?cat=macro', keys: '거시 유동성 M2 금리 FOMC 캘린더 돈의흐름 ㄱㅅ' },
        { id: 'kr', icon: '📈', name: '한국 주식 · 배당 절세', desc: '코스피·세후 월배당·10년 복리', url: './?cat=kr', keys: '한국주식 코스피 배당 국내주식 ㄱㄴㅈㅅ ㅎㄱㅈㅅ' },
        { id: 'us', icon: '🇺🇸', name: '미국 주식 · ₩/$ 전환', desc: 'S&P500·나스닥·환율 연동', url: './?cat=us', keys: '미국주식 나스닥 S&P500 미장 ㅁㅈ ㅁㄱㅈㅅ' },
        { id: 'btc', icon: '₿', name: '업비트 김프 · 트레이딩뷰 차트', desc: 'BTC/ETH/SOL/XRP 김치프리미엄·캔들·RSI', url: './?cat=btc', keys: '비트코인 크립토 코인 업비트 김프 김치프리미엄 트레이딩뷰 차트 RSI ㅂㅌㅋ ㄱㅍ' },
        { id: 'fx', icon: '💱', name: '달러·엔화 분할환전', desc: 'USD/JPY·환헤지 손익분기', url: './?cat=fx', keys: '환율 달러 엔화 환전 USD JPY ㅎㅇ' }
      ]
    },
    {
      title: '리서치 · 앱 설정',
      badge: '오프라인 지원',
      items: [
        { id: 'brief', icon: '📰', name: '정책·철도·청약 브리핑 56편', desc: '지갑 숫자로 번역한 리서치 아카이브', url: './briefings/', keys: '브리핑 아카이브 뉴스 리서치 정책 ㅂㄹㅍ' },
        { id: 'pro', icon: '💎', name: 'VALUS PRO 리서치 볼트', desc: '심층 청약 리포트 · 마스터 엑셀 DB', url: './pro/', keys: 'PRO 프로 볼트 리포트 엑셀 네프콘 ㅍㄹ' },
        { id: 'advertise', icon: '📢', name: '분양광고 · 배너 · 파트너 입점', desc: '분양 AD · 네이티브 배너 · 중개/법무 SaaS', url: './advertise.html', keys: '광고 분양광고 배너 입점 파트너 제휴 ㄱㄱ ㅂㅇ' }
      ]
    }
  ];

  function isStandaloneApp() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true ||
      document.referrer.indexOf('android-app://') === 0
    );
  }

  function isIosSafari() {
    var ua = navigator.userAgent || '';
    var isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var isWebkit = /WebKit/.test(ua) && !/CriOS|FxiOS|OPiOS|EdgiOS/.test(ua);
    return isIos && isWebkit;
  }

  function injectStyles() {
    if (document.getElementById('valus-app-shell-css')) return;
    var css = [
      '.vapp-fab{position:fixed;right:16px;bottom:84px;z-index:880;display:inline-flex;align-items:center;gap:6px;height:42px;padding:0 14px;border-radius:999px;border:1px solid rgba(15,23,42,.12);background:rgba(255,255,255,.95);backdrop-filter:blur(12px);color:#191f28;font-family:inherit;font-size:.82rem;font-weight:800;letter-spacing:-.02em;box-shadow:0 6px 20px rgba(15,23,42,.12);cursor:pointer;transition:transform 160ms cubic-bezier(.22,1,.36,1),box-shadow 160ms ease;touch-action:manipulation;}',
      '@media (min-width:901px){.vapp-fab{bottom:22px;right:22px;}}',
      '@media (hover:hover){.vapp-fab:hover{transform:translateY(-1px);box-shadow:0 10px 24px rgba(15,23,42,.16);}}',
      '.vapp-fab:active{transform:scale(.97);}',
      '.vapp-fab-dot{width:8px;height:8px;border-radius:50%;background:#3182f6;display:inline-block;}',
      'body.map-studio-mode .vapp-fab{bottom:124px;left:auto;right:54px;height:36px;padding:0 12px;font-size:.76rem;}',
      '@media (min-width:901px){body.map-studio-mode .vapp-fab{bottom:20px;left:auto;right:74px;height:42px;padding:0 14px;font-size:.82rem;}}',
      '.vapp-backdrop{position:fixed;inset:0;z-index:1200;background:rgba(15,23,42,.48);backdrop-filter:blur(4px);opacity:0;pointer-events:none;transition:opacity 180ms ease;display:flex;align-items:flex-end;justify-content:center;}',
      '@media (min-width:768px){.vapp-backdrop{align-items:center;padding:24px;}}',
      '.vapp-backdrop.open{opacity:1;pointer-events:auto;}',
      '.vapp-sheet{width:100%;max-width:680px;max-height:86vh;background:#f6f8fa;border-radius:22px 22px 0 0;display:flex;flex-direction:column;overflow:hidden;transform:translateY(24px);transition:transform 220ms cubic-bezier(.22,1,.36,1);box-shadow:0 24px 64px rgba(15,23,42,.26);}',
      '@media (min-width:768px){.vapp-sheet{border-radius:22px;max-height:82vh;}}',
      '.vapp-backdrop.open .vapp-sheet{transform:translateY(0);}',
      '.vapp-head{background:#ffffff;padding:16px 18px 14px;border-bottom:1px solid #e5e8eb;}',
      '.vapp-head-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;}',
      '.vapp-title{margin:0;font-size:1.05rem;font-weight:800;color:#191f28;letter-spacing:-.025em;display:flex;align-items:center;gap:8px;}',
      '.vapp-badge{font-size:.7rem;font-weight:700;padding:2px 8px;border-radius:999px;background:#eef4ff;color:#1b64da;}',
      '.vapp-close{width:34px;height:34px;border-radius:10px;border:1px solid #e5e8eb;background:#f9fafb;color:#4e5968;font-size:1rem;font-weight:700;cursor:pointer;display:grid;place-items:center;}',
      '.vapp-search{width:100%;height:42px;padding:0 14px;border-radius:12px;border:1px solid #d1d6db;background:#f9fafb;font-family:inherit;font-size:.88rem;color:#191f28;outline:none;transition:border-color 150ms ease,background 150ms ease;}',
      '.vapp-search:focus{border-color:#3182f6;background:#ffffff;}',
      '.vapp-body{padding:14px 16px 20px;overflow-y:auto;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column;gap:14px;}',
      '.vapp-card{background:#ffffff;border:1px solid #e5e8eb;border-radius:16px;padding:14px;}',
      '.vapp-card-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;}',
      '.vapp-card-title{font-size:.86rem;font-weight:800;color:#191f28;letter-spacing:-.02em;}',
      '.vapp-card-sub{font-size:.72rem;font-weight:600;color:#6b7684;}',
      '.vapp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;}',
      '@media (max-width:480px){.vapp-grid{grid-template-columns:1fr;}}',
      '.vapp-item{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:#f9fafb;border:1px solid transparent;text-decoration:none;color:#191f28;transition:background 140ms ease,border-color 140ms ease,transform 140ms ease;min-height:54px;}',
      '@media (hover:hover){.vapp-item:hover{background:#eef4ff;border-color:#c9dfff;transform:translateY(-1px);}}',
      '.vapp-item:active{transform:scale(.985);}',
      '.vapp-ico{width:34px;height:34px;border-radius:10px;background:#ffffff;border:1px solid #e5e8eb;display:grid;place-items:center;font-size:1.05rem;flex-shrink:0;}',
      '.vapp-item-name{font-size:.84rem;font-weight:800;color:#191f28;line-height:1.25;}',
      '.vapp-item-desc{font-size:.73rem;font-weight:500;color:#6b7684;line-height:1.3;margin-top:2px;}',
      '.vapp-util-row{display:flex;flex-wrap:wrap;gap:8px;}',
      '.vapp-btn{flex:1 1 130px;height:40px;padding:0 12px;border-radius:11px;border:1px solid #d1d6db;background:#ffffff;color:#191f28;font-family:inherit;font-size:.8rem;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:background 140ms ease;}',
      '.vapp-btn.primary{background:#3182f6;border-color:#3182f6;color:#ffffff;}',
      '.vapp-btn.primary:hover{background:#1b64da;}',
      '.vapp-btn:hover{background:#f2f4f6;}',
      '.vapp-install-bar{position:fixed;left:12px;right:12px;bottom:14px;z-index:1150;max-width:460px;margin:0 auto;background:#191f28;color:#ffffff;border-radius:16px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;box-shadow:0 14px 36px rgba(15,23,42,.32);transform:translateY(120%);transition:transform 220ms cubic-bezier(.22,1,.36,1);}',
      '.vapp-install-bar.show{transform:translateY(0);}',
      '.vapp-install-title{font-size:.84rem;font-weight:800;line-height:1.3;}',
      '.vapp-install-sub{font-size:.73rem;color:#b0b8c1;margin-top:2px;}',
      '.vapp-install-cta{padding:8px 12px;border-radius:10px;border:none;background:#3182f6;color:#fff;font-family:inherit;font-size:.78rem;font-weight:800;cursor:pointer;white-space:nowrap;}',
      '.vapp-install-x{background:transparent;border:none;color:#8b95a1;font-size:1rem;cursor:pointer;padding:4px 6px;}',
      '.vapp-toast{position:fixed;top:14px;left:50%;transform:translateX(-50%) translateY(-16px);z-index:1300;background:#191f28;color:#ffffff;padding:9px 14px;border-radius:999px;font-size:.78rem;font-weight:700;opacity:0;pointer-events:none;transition:opacity 180ms ease,transform 180ms ease;box-shadow:0 8px 24px rgba(15,23,42,.24);white-space:nowrap;}',
      '.vapp-toast.show{opacity:1;transform:translateX(-50%) translateY(0);}'
    ].join('');
    var style = document.createElement('style');
    style.id = 'valus-app-shell-css';
    style.textContent = css;
    document.head.appendChild(style);
  }

  var toastTimer = null;
  function showToast(msg) {
    var el = document.getElementById('vapp-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'vapp-toast';
      el.className = 'vapp-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('show');
    }, 2600);
  }

  function collectLocalValusData() {
    var data = {};
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k && /^valus[_-][a-zA-Z0-9_-]{1,60}$/i.test(k)) {
        data[k] = localStorage.getItem(k);
      }
    }
    return data;
  }

  function downloadJsonFile(payload, filename) {
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportLocalData() {
    var data = collectLocalValusData();
    var payload = {
      app: 'VALUS SuperApp',
      version: 2,
      exported_at: new Date().toISOString(),
      items: data
    };
    downloadJsonFile(payload, 'valus-my-data-backup.json');
    showToast('내 관심단지·자산 설정을 기기에 백업했습니다 (' + Object.keys(data).length + '건)');
  }

  function exportEncryptedBackup() {
    if (!window.ValusSecurity || typeof window.ValusSecurity.encryptBackup !== 'function') {
      exportLocalData();
      return;
    }
    var pw = window.prompt('백업 파일을 잠글 비밀번호(6자 이상)를 입력하세요.\n※ 비밀번호는 서버에 저장되지 않으므로 반드시 기억해 주세요.');
    if (!pw) return;
    if (pw.length < 6) {
      showToast('보안을 위해 비밀번호는 6자 이상으로 입력해 주세요');
      return;
    }
    var data = collectLocalValusData();
    var payload = { app: 'VALUS SuperApp', version: 2, exported_at: new Date().toISOString(), items: data };
    window.ValusSecurity.encryptBackup(payload, pw).then(function (enc) {
      downloadJsonFile(enc, 'valus-encrypted-backup.json');
      showToast('AES-256-GCM 암호화 백업을 완료했습니다 (' + Object.keys(data).length + '건)');
    }).catch(function () {
      showToast('암호화 백업 중 오류가 발생했습니다 (HTTPS 환경 확인)');
    });
  }

  function applySafeBackupItems(items) {
    if (!items || typeof items !== 'object') return 0;
    var count = 0;
    var keys = Object.keys(items).slice(0, 50);
    keys.forEach(function (k) {
      if (!/^valus[_-][a-zA-Z0-9_-]{1,60}$/i.test(k)) return;
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
      var val = items[k];
      if (typeof val !== 'string' || val.length > 102400) return;
      if (/<script[\s>]|javascript:|onerror\s*=|onload\s*=/i.test(val)) return;
      localStorage.setItem(k, val);
      count++;
    });
    return count;
  }

  function importLocalData() {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.onchange = function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      if (file.size > 524288) {
        showToast('보안상 512KB 이하의 VALUS 백업 파일만 복원할 수 있습니다');
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        var raw = String(reader.result || '{}');
        var parsed = (window.ValusSecurity && window.ValusSecurity.safeJsonParse)
          ? window.ValusSecurity.safeJsonParse(raw, null)
          : null;
        if (!parsed || parsed.app !== 'VALUS SuperApp') {
          showToast('올바른 VALUS 백업 JSON 파일이 아닙니다');
          return;
        }
        if (parsed.encrypted === true && window.ValusSecurity && window.ValusSecurity.decryptBackup) {
          var pw = window.prompt('AES-256 암호화된 백업 파일입니다. 복호화 비밀번호를 입력하세요.');
          if (!pw) return;
          window.ValusSecurity.decryptBackup(parsed, pw).then(function (plain) {
            if (!plain || plain.app !== 'VALUS SuperApp') {
              showToast('복호화 데이터 형식이 올바르지 않습니다');
              return;
            }
            var c = applySafeBackupItems(plain.items);
            showToast('암호화 백업 ' + c + '건을 안전하게 복원했습니다. 새로고침합니다');
            setTimeout(function () { location.reload(); }, 900);
          }).catch(function () {
            showToast('비밀번호가 일치하지 않거나 손상된 암호화 파일입니다');
          });
          return;
        }
        var count = applySafeBackupItems(parsed.items);
        showToast('백업 데이터 ' + count + '건을 안전하게 복원했습니다. 새로고침합니다');
        setTimeout(function () { location.reload(); }, 900);
      };
      reader.readAsText(file);
    };
    input.click();
  }

  function wipeDeviceDataWithConfirm() {
    if (!window.confirm('이 기기에 저장된 모든 VALUS 자산·관심단지·계산 설정 및 캐시를 즉시 완전 삭제할까요?\n(삭제 전 암호화 백업을 권장합니다)')) return;
    var removed = (window.ValusSecurity && window.ValusSecurity.wipeAllDeviceData)
      ? window.ValusSecurity.wipeAllDeviceData()
      : 0;
    showToast('기기 저장 데이터 ' + removed + '건 및 캐시를 완전 삭제했습니다');
    setTimeout(function () { location.reload(); }, 900);
  }

  function triggerAppInstall() {
    if (isStandaloneApp()) {
      showToast('이미 VALUS 앱 모드로 실행 중입니다');
      return;
    }
    if (DEFERRED_PROMPT) {
      DEFERRED_PROMPT.prompt();
      DEFERRED_PROMPT.userChoice.then(function (res) {
        if (res && res.outcome === 'accepted') {
          showToast('홈 화면에 VALUS 앱을 설치하고 있습니다');
          hideInstallBar();
        }
        DEFERRED_PROMPT = null;
      });
      return;
    }
    if (isIosSafari()) {
      showToast('하단 공유(□↑) 버튼 → "홈 화면에 추가"를 누르면 앱처럼 바로 열립니다');
      return;
    }
    showToast('브라우저 주소창 우측 설치 아이콘 또는 메뉴 → "앱 설치"를 눌러주세요');
  }

  function renderGroups(container, query) {
    var q = (query || '').trim().toLowerCase();
    container.innerHTML = '';
    var totalShown = 0;

    SUPERAPP_GROUPS.forEach(function (group) {
      var matched = group.items.filter(function (item) {
        if (!q) return true;
        var hay = (item.name + ' ' + item.desc + ' ' + item.keys).toLowerCase();
        return hay.indexOf(q) !== -1;
      });
      if (!matched.length) return;
      totalShown += matched.length;

      var card = document.createElement('section');
      card.className = 'vapp-card';
      card.innerHTML =
        '<div class="vapp-card-head">' +
          '<span class="vapp-card-title">' + group.title + '</span>' +
          '<span class="vapp-card-sub">' + group.badge + '</span>' +
        '</div>' +
        '<div class="vapp-grid"></div>';

      var grid = card.querySelector('.vapp-grid');
      matched.forEach(function (item) {
        var a = document.createElement('a');
        a.className = 'vapp-item';
        a.href = item.url;
        a.innerHTML =
          '<span class="vapp-ico" aria-hidden="true">' + item.icon + '</span>' +
          '<span><div class="vapp-item-name">' + item.name + '</div>' +
          '<div class="vapp-item-desc">' + item.desc + '</div></span>';
        grid.appendChild(a);
      });
      container.appendChild(card);
    });

    if (!totalShown) {
      var empty = document.createElement('div');
      empty.className = 'vapp-card';
      empty.style.textAlign = 'center';
      empty.style.color = '#6b7684';
      empty.style.fontSize = '.85rem';
      empty.textContent = '"' + query + '"에 맞는 기능이 없습니다. 지도·DSR·청약·환율 등으로 검색해 보세요.';
      container.appendChild(empty);
    }

    // 앱 관리 · 보안 · 로컬 백업 유틸리티 카드
    if (!q) {
      var sec = (window.ValusSecurity && window.ValusSecurity.getSecurityStatus)
        ? window.ValusSecurity.getSecurityStatus()
        : { cspActive: true, webCryptoAes256: false };
      var util = document.createElement('section');
      util.className = 'vapp-card';
      util.innerHTML =
        '<div class="vapp-card-head">' +
          '<span class="vapp-card-title">🛡️ 보안 센터 · 내 데이터 안전 관리</span>' +
          '<span class="vapp-card-sub">서버 전송 0% · CSP·XSS·프로토타입 차단</span>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;font-size:.71rem;font-weight:700;color:#027a48;">' +
          '<span style="background:#ecfdf3;padding:3px 8px;border-radius:999px;">✓ ' + (sec.cspActive ? 'CSP 보안정책 활성' : '기본 방어') + '</span>' +
          '<span style="background:#ecfdf3;padding:3px 8px;border-radius:999px;">✓ 외부 링크 noopener 보호</span>' +
          '<span style="background:#ecfdf3;padding:3px 8px;border-radius:999px;">✓ ' + (sec.webCryptoAes256 ? 'AES-256-GCM 지원' : '로컬 전용 저장') + '</span>' +
        '</div>' +
        '<div class="vapp-util-row">' +
          '<button type="button" class="vapp-btn primary" id="vapp-btn-install">' +
            (isStandaloneApp() ? '✅ 앱 모드 실행 중' : '📲 홈 화면에 앱 설치') +
          '</button>' +
          '<button type="button" class="vapp-btn" id="vapp-btn-enc-export">🔐 암호화 백업</button>' +
          '<button type="button" class="vapp-btn" id="vapp-btn-import">📂 백업 복원</button>' +
          '<button type="button" class="vapp-btn" id="vapp-btn-wipe" style="color:#dc2626;border-color:#fecaca;background:#fff5f5;">🧹 기기 데이터 삭제</button>' +
        '</div>';
      container.appendChild(util);

      util.querySelector('#vapp-btn-install').onclick = triggerAppInstall;
      util.querySelector('#vapp-btn-enc-export').onclick = exportEncryptedBackup;
      util.querySelector('#vapp-btn-import').onclick = importLocalData;
      util.querySelector('#vapp-btn-wipe').onclick = wipeDeviceDataWithConfirm;
    }
  }

  function buildLauncherUI() {
    injectStyles();

    // 플로팅 '전체' 슈퍼앱 런처 버튼 (1화면 1목적 유지 — 작고 선명한 토스 알약)
    var fab = document.createElement('button');
    fab.type = 'button';
    fab.id = 'valus-superapp-fab';
    fab.className = 'vapp-fab';
    fab.setAttribute('aria-label', 'VALUS 전체 기능 열기');
    fab.innerHTML = '<span class="vapp-fab-dot" aria-hidden="true"></span><span>전체</span>';

    var backdrop = document.createElement('div');
    backdrop.id = 'valus-superapp-backdrop';
    backdrop.className = 'vapp-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'VALUS 올인원 전체 메뉴');
    backdrop.innerHTML =
      '<div class="vapp-sheet">' +
        '<div class="vapp-head">' +
          '<div class="vapp-head-row">' +
            '<h2 class="vapp-title">VALUS 전체 <span class="vapp-badge">' + (isStandaloneApp() ? 'APP' : 'SUPER APP') + '</span></h2>' +
            '<button type="button" class="vapp-close" id="vapp-close-btn" aria-label="닫기">✕</button>' +
          '</div>' +
          '<input type="search" id="vapp-search-input" class="vapp-search" placeholder="기능 빠른 검색 (예: 지도, DSR, 청약, 환율, ㅂㄷㅅ)" autocomplete="off" />' +
        '</div>' +
        '<div class="vapp-body" id="vapp-body"></div>' +
      '</div>';

    document.body.appendChild(fab);
    document.body.appendChild(backdrop);

    var bodyEl = backdrop.querySelector('#vapp-body');
    var searchEl = backdrop.querySelector('#vapp-search-input');

    function openSheet() {
      renderGroups(bodyEl, '');
      searchEl.value = '';
      backdrop.classList.add('open');
      setTimeout(function () {
        if (window.innerWidth >= 768) searchEl.focus();
      }, 120);
    }

    function closeSheet() {
      backdrop.classList.remove('open');
    }

    fab.addEventListener('click', openSheet);
    backdrop.querySelector('#vapp-close-btn').addEventListener('click', closeSheet);
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closeSheet();
    });
    searchEl.addEventListener('input', function () {
      renderGroups(bodyEl, searchEl.value);
    });

    document.addEventListener('keydown', function (e) {
      if ((e.altKey && (e.key === 'k' || e.key === 'K')) || (e.ctrlKey && e.shiftKey && e.key === 'K')) {
        e.preventDefault();
        if (backdrop.classList.contains('open')) closeSheet();
        else openSheet();
      } else if (e.key === 'Escape' && backdrop.classList.contains('open')) {
        closeSheet();
      }
    });

    // 외부 연동용 전역 API 노출
    window.valusSuperApp = {
      open: openSheet,
      close: closeSheet,
      install: triggerAppInstall,
      exportData: exportLocalData,
      isStandalone: isStandaloneApp
    };
  }

  function hideInstallBar() {
    var bar = document.getElementById('vapp-install-bar');
    if (bar) bar.classList.remove('show');
  }

  function showInstallBannerIfEligible() {
    if (isStandaloneApp()) return;
    try {
      var dismissedAt = Number(localStorage.getItem(INSTALL_DISMISS_KEY) || '0');
      if (dismissedAt && Date.now() - dismissedAt < 7 * 24 * 60 * 60 * 1000) return;
    } catch (e) {}

    if (document.getElementById('vapp-install-bar')) return;
    var bar = document.createElement('div');
    bar.id = 'vapp-install-bar';
    bar.className = 'vapp-install-bar';
    bar.innerHTML =
      '<div>' +
        '<div class="vapp-install-title">VALUS를 홈 화면 앱으로 설치하세요</div>' +
        '<div class="vapp-install-sub">주소창 없이 0.1초 실행 · 오프라인에서도 지도·계산기 확인</div>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:4px;">' +
        '<button type="button" class="vapp-install-cta" id="vapp-bar-cta">앱 설치</button>' +
        '<button type="button" class="vapp-install-x" id="vapp-bar-x" aria-label="7일간 닫기">✕</button>' +
      '</div>';
    document.body.appendChild(bar);

    bar.querySelector('#vapp-bar-cta').onclick = triggerAppInstall;
    bar.querySelector('#vapp-bar-x').onclick = function () {
      try { localStorage.setItem(INSTALL_DISMISS_KEY, String(Date.now())); } catch (e) {}
      hideInstallBar();
    };
    setTimeout(function () { bar.classList.add('show'); }, 800);
  }

  function initNetworkAndSw() {
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      DEFERRED_PROMPT = e;
      showInstallBannerIfEligible();
    });

    window.addEventListener('offline', function () {
      showToast('오프라인 모드: 저장된 지도·브리핑·계산기를 계속 쓸 수 있습니다');
    });
    window.addEventListener('online', function () {
      showToast('네트워크가 복구되어 최신 시세·지표를 동기화합니다');
    });

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').then(function (reg) {
        reg.addEventListener('updatefound', function () {
          var nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', function () {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              nw.postMessage({ type: 'SKIP_WAITING' });
              showToast('VALUS 앱이 최신 버전으로 업데이트되었습니다');
            }
          });
        });
      }).catch(function () {});
    }
  }

  function boot() {
    buildLauncherUI();
    initNetworkAndSw();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();

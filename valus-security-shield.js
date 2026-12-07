/**
 * VALUS LAB v46.0 — 클라이언트 보안 · 개인정보 보호 쉴드 (valus-security-shield.js)
 * - 100% 브라우저 로컬 동작 (외부 전송 0% · 추가 비용 0원)
 * - 방어 계층:
 *   1. XSS HTML 이스케이프 & 안전 URL 스킴 화이트리스트 (javascript:/vbscript:/data:html 차단)
 *   2. 프로토타입 오염(__proto__/constructor/prototype) 차단 안전 JSON 파서
 *   3. Web Crypto API (PBKDF2-SHA256 150,000회 + AES-256-GCM) 비밀번호 암호화 로컬 백업/복원
 *   4. 민감 파라미터(?unlock=) 소비 후 주소창/히스토리 자동 소거
 *   5. 크로스 오리진 아이프레임 클릭재킹 방어 & 외부 새창 링크 rel="noopener noreferrer" 자동 강제
 *   6. 공용 PC·모바일용 1클릭 기기 데이터(localStorage·sessionStorage·SW 캐시) 즉시 완전 삭제
 */
(function () {
  'use strict';

  if (window.ValusSecurity) return;

  var HTML_MAP = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
    '`': '&#96;'
  };

  function escHtml(v) {
    return String(v == null ? '' : v).replace(/[&<>"'`]/g, function (c) {
      return HTML_MAP[c];
    });
  }

  function safeUrl(url) {
    var s = String(url == null ? '' : url).trim();
    if (!s) return '#';
    if (s.indexOf('./') === 0 || s.indexOf('/') === 0 || s.indexOf('#') === 0 || s.indexOf('?') === 0) {
      return s;
    }
    try {
      var u = new URL(s, window.location.origin);
      if (u.protocol === 'https:' || u.protocol === 'blob:') return u.href;
      if (u.protocol === 'http:' && (u.hostname === '127.0.0.1' || u.hostname === 'localhost')) return u.href;
    } catch (e) {}
    return '#';
  }

  function stripDangerousKeys(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(stripDangerousKeys);
    var clean = {};
    Object.keys(obj).forEach(function (k) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
      clean[k] = stripDangerousKeys(obj[k]);
    });
    return clean;
  }

  function safeJsonParse(raw, fallback) {
    try {
      if (typeof raw !== 'string' || raw.length > 524288) return fallback;
      var parsed = JSON.parse(raw);
      return stripDangerousKeys(parsed);
    } catch (e) {
      return fallback;
    }
  }

  function stripPII(text) {
    return String(text == null ? '' : text)
      .replace(/\b\d{6}-?[1-4]\d{6}\b/g, '[주민번호 보호됨]')
      .replace(/\b01[016789]-?\d{3,4}-?\d{4}\b/g, '[연락처 보호됨]')
      .replace(/\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g, '[카드번호 보호됨]')
      .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[이메일 보호됨]');
  }

  // Web Crypto API AES-256-GCM 암호화/복호화 (비밀번호 기반 로컬 백업)
  function toB64(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function fromB64(b64) {
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function deriveAesKey(password, saltBytes) {
    var enc = new TextEncoder();
    return window.crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey'])
      .then(function (baseKey) {
        return window.crypto.subtle.deriveKey(
          { name: 'PBKDF2', salt: saltBytes, iterations: 150000, hash: 'SHA-256' },
          baseKey,
          { name: 'AES-GCM', length: 256 },
          false,
          ['encrypt', 'decrypt']
        );
      });
  }

  function encryptBackup(plainObj, password) {
    if (!window.crypto || !window.crypto.subtle) {
      return Promise.reject(new Error('보안 암호화(Web Crypto)를 지원하지 않는 환경입니다.'));
    }
    var salt = window.crypto.getRandomValues(new Uint8Array(16));
    var iv = window.crypto.getRandomValues(new Uint8Array(12));
    var data = new TextEncoder().encode(JSON.stringify(plainObj));
    return deriveAesKey(password, salt).then(function (key) {
      return window.crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, data);
    }).then(function (cipherBuf) {
      return {
        app: 'VALUS SuperApp',
        encrypted: true,
        alg: 'AES-256-GCM',
        kdf: 'PBKDF2-SHA256-150000',
        salt: toB64(salt),
        iv: toB64(iv),
        ciphertext: toB64(new Uint8Array(cipherBuf)),
        exported_at: new Date().toISOString()
      };
    });
  }

  function decryptBackup(encPayload, password) {
    if (!window.crypto || !window.crypto.subtle) {
      return Promise.reject(new Error('보안 복호화(Web Crypto)를 지원하지 않는 환경입니다.'));
    }
    var salt = fromB64(encPayload.salt);
    var iv = fromB64(encPayload.iv);
    var cipher = fromB64(encPayload.ciphertext);
    return deriveAesKey(password, salt).then(function (key) {
      return window.crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, cipher);
    }).then(function (plainBuf) {
      var text = new TextDecoder().decode(plainBuf);
      return safeJsonParse(text, null);
    });
  }

  // 공용 PC·모바일용 1클릭 기기 데이터 완전 삭제
  function wipeAllDeviceData() {
    var removed = 0;
    try {
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.toLowerCase().indexOf('valus') !== -1) keys.push(k);
      }
      keys.forEach(function (k) {
        localStorage.removeItem(k);
        removed++;
      });
    } catch (e) {}
    try {
      sessionStorage.clear();
    } catch (e) {}
    if ('caches' in window) {
      caches.keys().then(function (names) {
        return Promise.all(names.map(function (n) { return caches.delete(n); }));
      }).catch(function () {});
    }
    return removed;
  }

  // 주소창 민감 파라미터(?unlock=) 소비 완료 후 히스토리에서 자동 소거
  function scheduleSensitiveUrlScrub() {
    window.addEventListener('load', function () {
      try {
        var url = new URL(window.location.href);
        if (url.searchParams.has('unlock') || url.searchParams.has('key') || url.searchParams.has('token')) {
          setTimeout(function () {
            try {
              var clean = new URL(window.location.href);
              clean.searchParams.delete('unlock');
              clean.searchParams.delete('key');
              clean.searchParams.delete('token');
              window.history.replaceState({}, document.title, clean.pathname + clean.search + clean.hash);
            } catch (e) {}
          }, 1200);
        }
      } catch (e) {}
    });
  }

  // 크로스 오리진 클릭재킹 방어
  function guardClickjacking() {
    try {
      if (window.top !== window.self) {
        var sameOrigin = false;
        try {
          sameOrigin = window.top.location.origin === window.location.origin;
        } catch (e) {
          sameOrigin = false;
        }
        if (!sameOrigin) {
          document.documentElement.style.display = 'none';
          try { window.top.location = window.self.location.href; } catch (e) {}
        }
      }
    } catch (e) {}
  }

  // 모든 외부 _blank 링크에 rel="noopener noreferrer" 강제 보장
  function hardenExternalLinks() {
    function patch(root) {
      if (!root || !root.querySelectorAll) return;
      root.querySelectorAll('a[target="_blank"]').forEach(function (a) {
        var rel = (a.getAttribute('rel') || '').toLowerCase();
        var parts = rel.split(/\s+/).filter(Boolean);
        if (parts.indexOf('noopener') === -1) parts.push('noopener');
        if (parts.indexOf('noreferrer') === -1) parts.push('noreferrer');
        a.setAttribute('rel', parts.join(' '));
      });
    }
    window.addEventListener('DOMContentLoaded', function () {
      patch(document);
      if (typeof MutationObserver === 'function') {
        var obs = new MutationObserver(function (muts) {
          muts.forEach(function (m) {
            m.addedNodes.forEach(function (n) {
              if (n.nodeType === 1) {
                if (n.tagName === 'A' && n.getAttribute('target') === '_blank') patch(n.parentNode || document);
                else if (n.querySelectorAll) patch(n);
              }
            });
          });
        });
        obs.observe(document.body, { childList: true, subtree: true });
      }
    });
  }

  function getSecurityStatus() {
    var hasCsp = !!document.querySelector('meta[http-equiv="Content-Security-Policy"]');
    var hasRef = !!document.querySelector('meta[name="referrer"]');
    var hasCrypto = !!(window.crypto && window.crypto.subtle);
    var isSecureCtx = window.isSecureContext || location.hostname === '127.0.0.1' || location.hostname === 'localhost';
    return {
      cspActive: hasCsp,
      referrerPolicy: hasRef,
      webCryptoAes256: hasCrypto,
      secureContext: isSecureCtx,
      zeroServerStorage: true,
      prototypeGuard: true,
      clickjackingGuard: true
    };
  }

  guardClickjacking();
  scheduleSensitiveUrlScrub();
  hardenExternalLinks();

  window.ValusSecurity = {
    version: '46.0',
    escHtml: escHtml,
    safeUrl: safeUrl,
    safeJsonParse: safeJsonParse,
    stripPII: stripPII,
    encryptBackup: encryptBackup,
    decryptBackup: decryptBackup,
    wipeAllDeviceData: wipeAllDeviceData,
    getSecurityStatus: getSecurityStatus
  };
})();

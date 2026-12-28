(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.JPLG_STORAGE = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var KEYS = {
    COMPETITOR_POOL: 'jplg_competitor_pool',
    REVIEW_POOL: 'jplg_review_pool',
    CUSTOM_RULES: 'jplg_custom_rules',
    WHITELIST: 'jplg_whitelist',
    PREFS: 'jplg_prefs',
    AUTH_SESSION: 'jplg_auth_session',
    BYOK_AI: 'jplg_byok_ai'
  };
  var memoryStore = Object.create(null);
  function cloneValue(val) {
    if (val === undefined) return undefined;
    try {
      return JSON.parse(JSON.stringify(val));
    } catch (_e) {
      return val;
    }
  }
  function hasChromeLocalStorage() {
    return (
      typeof chrome !== 'undefined' &&
      chrome.storage &&
      chrome.storage.local &&
      typeof chrome.storage.local.get === 'function' &&
      typeof chrome.storage.local.set === 'function'
    );
  }
  function get(key, fallback) {
    if (hasChromeLocalStorage()) {
      return new Promise(function (resolve) {
        var req = {};
        req[key] = fallback;
        try {
          chrome.storage.local.get(req, function (res) {
            if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.lastError) {
              resolve(cloneValue(fallback));
              return;
            }
            var val = res && Object.prototype.hasOwnProperty.call(res, key) ? res[key] : fallback;
            resolve(val === undefined ? cloneValue(fallback) : val);
          });
        } catch (_e) {
          resolve(cloneValue(fallback));
        }
      });
    }
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        var raw = window.localStorage.getItem(key);
        if (raw !== null) {
          return Promise.resolve(JSON.parse(raw));
        }
        return Promise.resolve(cloneValue(fallback));
      }
    } catch (_e) {
    }
    if (Object.prototype.hasOwnProperty.call(memoryStore, key)) {
      return Promise.resolve(cloneValue(memoryStore[key]));
    }
    return Promise.resolve(cloneValue(fallback));
  }
  function set(key, value) {
    var safeVal = cloneValue(value);
    if (hasChromeLocalStorage()) {
      return new Promise(function (resolve) {
        var obj = {};
        obj[key] = safeVal;
        try {
          chrome.storage.local.set(obj, function () {
            resolve(true);
          });
        } catch (_e) {
          memoryStore[key] = safeVal;
          resolve(false);
        }
      });
    }
    memoryStore[key] = safeVal;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, JSON.stringify(safeVal));
      }
    } catch (_e) {
    }
    return Promise.resolve(true);
  }
  function normalizeCustomRules(rawRules) {
    if (!Array.isArray(rawRules)) return [];
    var seen = Object.create(null);
    var out = [];
    rawRules.forEach(function (item, idx) {
      if (!item || typeof item !== 'object') return;
      var keyword = String(item.keyword || '').trim();
      if (!keyword) return;
      var dedupKey = keyword.toLowerCase();
      if (seen[dedupKey]) return;
      seen[dedupKey] = true;
      var sev = item.severity === 'high' || item.severity === 'low' ? item.severity : 'medium';
      var id = String(item.id || ('custom-' + (idx + 1) + '-' + keyword)).trim();
      out.push({
        id: id,
        keyword: keyword,
        severity: sev,
        reason: String(item.reason || '命中自定义专属违禁词库（请按内部合规标准复核）。').trim(),
        replacement: String(item.replacement || '删除该词或替换为客观参数/场景表达。').trim()
      });
    });
    return out;
  }
  function normalizeWhitelist(rawList) {
    if (!Array.isArray(rawList)) return [];
    var seen = Object.create(null);
    var out = [];
    rawList.forEach(function (item) {
      var word = String(item || '').trim();
      if (!word) return;
      var key = word.toLowerCase();
      if (seen[key]) return;
      seen[key] = true;
      out.push(word);
    });
    return out;
  }
  return {
    KEYS: KEYS,
    get: get,
    set: set,
    normalizeCustomRules: normalizeCustomRules,
    normalizeWhitelist: normalizeWhitelist
  };
});

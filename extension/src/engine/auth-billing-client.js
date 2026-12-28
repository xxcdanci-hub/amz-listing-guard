(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.JPLG_BILLING = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var DEFAULT_API_BASE = 'https://api.example.com';
  function normalizeBase(url) {
    var clean = String(url || DEFAULT_API_BASE).trim().replace(/\/+$/, '');
    return clean || DEFAULT_API_BASE;
  }
  function request(apiBase, path, options) {
    var opts = options || {};
    var url = normalizeBase(apiBase) + path;
    var headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    if (opts.token) {
      headers.Authorization = 'Bearer ' + opts.token;
    }
    return fetch(url, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (resp) {
      return resp.json().catch(function () {
        return { ok: false, message: '服务端返回非 JSON 响应 (HTTP ' + resp.status + ')' };
      }).then(function (data) {
        if (!resp.ok && data && data.ok !== false) {
          data.ok = false;
        }
        data._status = resp.status;
        return data;
      });
    }).catch(function (err) {
      var base = normalizeBase(apiBase);
      var isLocal = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(base);
      var detail = err && err.message ? err.message : err;
      return {
        ok: false,
        networkError: true,
        message: isLocal
          ? ('无法连接本地鉴权服务 (' + base + ')：请确认已运行 python3 server/app.py。详情：' + detail)
          : '无法连接云端服务，请检查网络或代理设置后重试。如持续异常请联系微信 Shokouji525。'
      };
    });
  }
  function sendCode(apiBase, email) {
    return request(apiBase, '/api/auth/send-code', {
      method: 'POST',
      body: { email: String(email || '').trim().toLowerCase() }
    });
  }
  function verifyCode(apiBase, email, code) {
    return request(apiBase, '/api/auth/verify', {
      method: 'POST',
      body: {
        email: String(email || '').trim().toLowerCase(),
        code: String(code || '').trim()
      }
    });
  }
  function getMe(apiBase, token) {
    return request(apiBase, '/api/auth/me', {
      method: 'GET',
      token: token
    });
  }
  function getPlans(apiBase) {
    return request(apiBase, '/api/billing/plans', { method: 'GET' });
  }
  function getLatestVersion(apiBase) {
    return request(apiBase, '/api/version', { method: 'GET' });
  }
  function createOrder(apiBase, token, planCode, channel, acceptedTerms) {
    return request(apiBase, '/api/billing/create-order', {
      method: 'POST',
      token: token,
      body: {
        planCode: planCode,
        channel: channel,
        acceptedTerms: acceptedTerms !== false
      }
    });
  }
  function getOrderStatus(apiBase, token, orderNo) {
    return request(apiBase, '/api/billing/order-status?orderNo=' + encodeURIComponent(orderNo), {
      method: 'GET',
      token: token
    });
  }
  function triggerMockPay(apiBase, orderNo) {
    return request(apiBase, '/api/billing/mock-pay', {
      method: 'POST',
      body: { orderNo: orderNo }
    });
  }
  function notifyPaid(apiBase, token, orderNo) {
    return request(apiBase, '/api/billing/notify-paid', {
      method: 'POST',
      token: token,
      body: { orderNo: String(orderNo || '').trim() }
    });
  }
  function redeemCode(apiBase, token, code) {
    return request(apiBase, '/api/billing/redeem', {
      method: 'POST',
      token: token,
      body: { code: String(code || '').trim().toUpperCase() }
    });
  }
  function buildByokHeaders(byok) {
    if (!byok || !byok.enabled || !String(byok.apiKey || '').trim()) return {};
    var headers = {
      'X-Byok-Key': String(byok.apiKey).trim(),
      'X-Byok-Provider': String(byok.provider || 'deepseek').trim().toLowerCase()
    };
    if (String(byok.model || '').trim()) {
      headers['X-Byok-Model'] = String(byok.model).trim();
    }
    return headers;
  }
  function translateReviews(apiBase, token, items, byok) {
    return request(apiBase, '/api/translate/reviews', {
      method: 'POST',
      token: token,
      headers: buildByokHeaders(byok),
      body: { items: items }
    });
  }
  function redactListingForCloud(listing, brandWord) {
    var src = listing || {};
    var cleanBrand = String(brandWord || '').trim();
    function scrub(val) {
      var s = String(val || '');
      if (!cleanBrand) return s;
      return s.split(cleanBrand).join('[BRAND]');
    }
    return {
      asin: '',
      sourceUrl: '',
      title: scrub(src.title),
      highlights: scrub(src.highlights),
      bullets: Array.isArray(src.bullets) ? src.bullets.map(scrub) : [],
      description: scrub(src.description),
      searchTerms: scrub(src.searchTerms)
    };
  }
  function redactCompetitorSubject(listing, brandWord) {
    var base = redactListingForCloud(listing, brandWord);
    var src = listing || {};
    var keepKeys = [
      'marketplace', 'currency', 'brand',
      'priceYen', 'couponYen', 'pointsYen', 'netPriceYen',
      'priceAmount', 'couponAmount', 'snsAmount', 'netPriceAmount',
      'rating', 'reviewCount', 'monthlySalesBadge', 'bsrText',
      'firstAvailable', 'badges', 'variationCount', 'specs',
      'images', 'aplusImages', 'videos', 'videoCount'
    ];
    keepKeys.forEach(function (k) {
      if (src[k] !== undefined) base[k] = src[k];
    });
    return base;
  }
  function analyzeReviewsCloud(apiBase, token, reviews, myListing, marketplace) {
    return request(apiBase, '/api/v1/analyze/reviews', {
      method: 'POST',
      token: token,
      body: {
        marketplace: marketplace || 'jp',
        reviews: reviews || [],
        myListing: myListing ? redactListingForCloud(myListing) : null
      }
    });
  }
  function exportReviewsXlsxCloud(apiBase, token, reviews, myListing, meta, marketplace) {
    return request(apiBase, '/api/v1/export/reviews-xlsx', {
      method: 'POST',
      token: token,
      body: {
        marketplace: marketplace || 'jp',
        reviews: reviews || [],
        myListing: myListing ? redactListingForCloud(myListing) : null,
        meta: meta || {}
      }
    });
  }
  function analyzeInsiderCloud(apiBase, token, listing, findings, gapTerms, painPoints, marketplace) {
    return request(apiBase, '/api/v1/analyze/insider', {
      method: 'POST',
      token: token,
      body: {
        marketplace: marketplace || 'jp',
        listing: listing ? redactListingForCloud(listing) : {},
        findings: Array.isArray(findings) ? findings : [],
        gapTerms: Array.isArray(gapTerms) ? gapTerms : [],
        painPoints: Array.isArray(painPoints) ? painPoints : []
      }
    });
  }
  function analyzeListingCloud(apiBase, token, listing, marketplace) {
    return request(apiBase, '/api/v1/analyze/listing', {
      method: 'POST',
      token: token,
      body: {
        marketplace: marketplace || 'jp',
        listing: listing ? redactListingForCloud(listing) : {}
      }
    });
  }
  function analyzeAiDeepCloud(apiBase, token, payload, byok) {
    var p = payload || {};
    return request(apiBase, '/api/v1/analyze/ai-deep', {
      method: 'POST',
      token: token,
      headers: buildByokHeaders(byok),
      body: {
        marketplace: p.marketplace || 'us',
        listing: p.listing ? redactCompetitorSubject(p.listing) : {},
        findings: Array.isArray(p.findings) ? p.findings : [],
        competitors: Array.isArray(p.competitors) ? p.competitors : [],
        reviews: Array.isArray(p.reviews) ? p.reviews : []
      }
    });
  }
  function analyzeCompetitorsCloud(apiBase, token, myListing, competitors, reviews, marketplace) {
    return request(apiBase, '/api/v1/analyze/competitors', {
      method: 'POST',
      token: token,
      body: {
        marketplace: marketplace || 'jp',
        myListing: myListing ? redactCompetitorSubject(myListing) : {},
        competitors: Array.isArray(competitors) ? competitors : [],
        reviews: Array.isArray(reviews) ? reviews : []
      }
    });
  }
  function exportCompetitorsXlsxCloud(apiBase, token, myListing, competitors, reviews, marketplace) {
    return request(apiBase, '/api/v1/export/competitors-xlsx', {
      method: 'POST',
      token: token,
      body: {
        marketplace: marketplace || 'jp',
        myListing: myListing ? redactCompetitorSubject(myListing) : {},
        competitors: Array.isArray(competitors) ? competitors : [],
        reviews: Array.isArray(reviews) ? reviews : []
      }
    });
  }
  function base64ToUint8Array(b64) {
    var bin = atob(String(b64 || ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }
  return {
    DEFAULT_API_BASE: DEFAULT_API_BASE,
    normalizeBase: normalizeBase,
    sendCode: sendCode,
    verifyCode: verifyCode,
    getMe: getMe,
    getPlans: getPlans,
    getLatestVersion: getLatestVersion,
    createOrder: createOrder,
    getOrderStatus: getOrderStatus,
    triggerMockPay: triggerMockPay,
    notifyPaid: notifyPaid,
    redeemCode: redeemCode,
    translateReviews: translateReviews,
    redactListingForCloud: redactListingForCloud,
    redactCompetitorSubject: redactCompetitorSubject,
    analyzeReviewsCloud: analyzeReviewsCloud,
    exportReviewsXlsxCloud: exportReviewsXlsxCloud,
    analyzeInsiderCloud: analyzeInsiderCloud,
    analyzeAiDeepCloud: analyzeAiDeepCloud,
    analyzeListingCloud: analyzeListingCloud,
    analyzeCompetitorsCloud: analyzeCompetitorsCloud,
    exportCompetitorsXlsxCloud: exportCompetitorsXlsxCloud,
    base64ToUint8Array: base64ToUint8Array
  };
});

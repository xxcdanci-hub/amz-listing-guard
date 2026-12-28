(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JPLG_REVIEWS = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  function simpleHash(str) {
    var h = 0;
    for (var i = 0; i < str.length; i++) { h = ((h << 5) - h) + str.charCodeAt(i); h = h & h; }
    return 'M' + Math.abs(h).toString(36);
  }
  function normalizeReview(r) {
    if (!r || typeof r !== 'object') return null;
    var body = String(r.body || '').replace(/\s+/g, ' ').trim();
    var title = String(r.title || '').replace(/\s+/g, ' ').trim();
    if (!body && !title) return null;
    var rating = Number(r.rating) || 0;
    if (rating < 0) rating = 0;
    if (rating > 5) rating = 5;
    var id = String(r.id || '').trim() || simpleHash([r.asin || '', title, body.slice(0, 80)].join('|'));
    return {
      id: id,
      asin: String(r.asin || '').trim().toUpperCase(),
      rating: rating,
      title: title,
      body: body,
      zhTitle: String(r.zhTitle || '').trim(),
      zhBody: String(r.zhBody || '').trim(),
      date: String(r.date || '').trim(),
      variant: String(r.variant || '').trim(),
      verified: !!r.verified,
      helpfulVotes: Math.max(0, parseInt(r.helpfulVotes, 10) || 0)
    };
  }
  function mergeReviews(existing, incoming) {
    var base = Array.isArray(existing) ? existing.map(normalizeReview).filter(Boolean) : [];
    var adds = Array.isArray(incoming) ? incoming.map(normalizeReview).filter(Boolean) : [];
    var byId = Object.create(null);
    var byTxt = Object.create(null);
    base.forEach(function (r, idx) {
      byId[r.id] = idx;
      byTxt[(r.title + '|' + r.body.slice(0, 80)).toLowerCase()] = idx;
    });
    var added = 0; var dup = 0;
    adds.forEach(function (item) {
      var k = (item.title + '|' + item.body.slice(0, 80)).toLowerCase();
      var idx = byId[item.id];
      if (idx === undefined) idx = byTxt[k];
      if (idx !== undefined) { dup++; }
      else { byId[item.id] = base.length; byTxt[k] = base.length; base.push(item); added++; }
    });
    return { reviews: base, addedCount: added, duplicateCount: dup };
  }
  function parseManualReviewText(rawText, asin) {
    return String(rawText || '').split(/\r?\n+/).map(function (l) { return l.trim(); }).filter(function (l) { return l.length >= 4; }).map(function (line) {
      var rating = 0; var body = line;
      var m = line.match(/^[\[(【]?\s*([1-5])\s*(?:★|☆|星|つ星|star)?\s*[\])】:]?\s*/i);
      if (m) { rating = parseInt(m[1], 10); body = line.slice(m[0].length).trim(); }
      return normalizeReview({ asin: asin || '', rating: rating, title: '', body: body, verified: false, helpfulVotes: 0 });
    }).filter(Boolean);
  }
  function csvCell(v) {
    var s = String(v === undefined || v === null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s) && s !== '-') {
      s = "'" + s;
    }
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function exportReviewsCsv(reviews) {
    var list = (Array.isArray(reviews) ? reviews : []).map(normalizeReview).filter(Boolean);
    var lines = [['ASIN', '星级', '有用赞数', '变体', '日期', 'VP认证', '标题', '正文'].map(csvCell).join(',')];
    list.forEach(function (r) {
      lines.push([r.asin, r.rating || '', r.helpfulVotes, r.variant, r.date, r.verified ? '是' : '否', r.title, r.body].map(csvCell).join(','));
    });
    return '\uFEFF' + lines.join('\r\n');
  }
  return {
    __cloudManaged: true,
    mergeReviews: mergeReviews,
    parseManualReviewText: parseManualReviewText,
    exportReviewsCsv: exportReviewsCsv,
    analyzeReviewPool: null,
    exportReviewAttributionXlsx: null
  };
});

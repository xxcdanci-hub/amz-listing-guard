(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    var analyzer = require('./analyzer.js');
    var xlsx = null;
    try { xlsx = require('./xlsx-builder.js'); } catch (_e) {}
    module.exports = factory(analyzer, xlsx);
  } else {
    root.JPLG_COMPETITOR = factory(root.JPLG_ANALYZER, root.JPLG_XLSX);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (ANALYZER, XLSX) {
  'use strict';
  var STOPWORDS = new Set([
    'について', 'ください', 'できます', 'ございます', 'おります', 'いたします',
    '商品', '製品', '使用', '場合', '可能', '対応', '設計', '搭載', '仕様',
    '特徴', '内容', '付属', '時間', '最大', '最小', '以上', '以下', '未満',
    'ため', 'こと', 'もの', 'など', '状態', '確認', '保証', '必要', '方法',
    '購入', 'ご購', 'ご購入', 'ご使', 'ご使用', 'お使', 'お使い', '最適',
    '採用', '簡単', '便利', '機能', '性能', 'サイズ', 'カラー', 'デザイン',
    'メーカー', 'サポート', 'カスタマー', 'パッケージ', 'モデル', 'タイプ',
    'セット', 'ポイント', '説明', '注意', '事項', '本体', '通常', '各種',
    '幅広い', '向上', '実現', '搭載し', '対応し', '場合が', 'あり', 'なし'
  ]);
  var KATAKANA_RE = /[ァ-ヶー]{2,}/g;
  var KANJI_RE = /[一-龥々]{2,}/g;
  var ALNUM_RE = /[A-Za-z0-9][A-Za-z0-9._-]{1,}/g;
  var EN_STOPWORDS = new Set([
    'it', 'is', 'to', 'go', 'on', 'or', 'in', 'an', 'at', 'by', 'us', 'of', 'as', 'be', 'do',
    'if', 'no', 'so', 'up', 'we', 'he', 'my', 'me', 'its', 'was', 'has', 'had', 'but', 'who',
    'how', 'why', 'one', 'two', 'out', 'off', 'new', 'now', 'get', 'got', 'way', 'too', 'then',
    'than', 'when', 'what', 'just', 'only', 'over', 'under', 'even', 'much', 'many', 'such',
    'the', 'and', 'for', 'with', 'this', 'that', 'your', 'from', 'have', 'will', 'into',
    'very', 'more', 'also', 'can', 'are', 'not', 'all', 'our', 'you', 'use', 'made',
    'easy', 'design', 'product', 'quality', 'high', 'great', 'perfect', 'best', 'set',
    'plus', 'includes', 'included', 'features', 'designed', 'fits', 'fit', 'keeps',
    'shows', 'using', 'day', 'daily', 'time', 'years', 'year', 'built', 'pack'
  ]);
  function isUsefulToken(tok) {
    if (!tok || tok.length < 2) return false;
    if (/^\d+$/.test(tok)) return false;
    if (/^\d+(?:mm|cm|m|g|kg|ml|l|w|v|a|mah|h|in|ft|lb|lbs|oz|hrs|時間|個|本|枚|年|月|日)$/i.test(tok)) return false;
    if (/^[.\-_]+$/.test(tok)) return false;
    if (STOPWORDS.has(tok)) return false;
    if (EN_STOPWORDS.has(tok.toLowerCase())) return false;
    return true;
  }
  function extractJpTerms(text) {
    if (!text) return [];
    var src = String(text);
    var map = Object.create(null);
    function record(term, scriptType) {
      var clean = term.replace(/^[ー.\-_]+|[.\-_]+$/g, '').trim();
      if (!isUsefulToken(clean)) return;
      var key = clean.toLowerCase();
      if (!map[key]) {
        map[key] = { term: clean, scriptType: scriptType, count: 0 };
      }
      map[key].count += 1;
    }
    var m;
    KATAKANA_RE.lastIndex = 0;
    while ((m = KATAKANA_RE.exec(src)) !== null) {
      record(m[0], 'katakana');
    }
    KANJI_RE.lastIndex = 0;
    while ((m = KANJI_RE.exec(src)) !== null) {
      record(m[0], 'kanji');
    }
    ALNUM_RE.lastIndex = 0;
    while ((m = ALNUM_RE.exec(src)) !== null) {
      record(m[0], 'alnum');
    }
    return Object.keys(map).map(function (k) {
      return map[k];
    });
  }
  function listingSearchSurface(listing) {
    if (!listing) return '';
    var bullets = Array.isArray(listing.bullets)
      ? listing.bullets.join(' ')
      : String(listing.bullets || '');
    return [
      listing.title || '',
      listing.highlights || '',
      bullets,
      listing.searchTerms || ''
    ].join(' ').toLowerCase();
  }
  function compareWithCompetitors(myListing, competitors) {
    var compList = Array.isArray(competitors) ? competitors : [];
    var mySurface = listingSearchSurface(myListing);
    var agg = Object.create(null);
    compList.forEach(function (comp) {
      if (!comp) return;
      var compBullets = Array.isArray(comp.bullets)
        ? comp.bullets.join(' ')
        : String(comp.bullets || '');
      var text = [comp.title || '', compBullets].join(' ');
      var terms = extractJpTerms(text);
      terms.forEach(function (entry) {
        var key = entry.term.toLowerCase();
        if (!agg[key]) {
          agg[key] = {
            term: entry.term,
            scriptType: entry.scriptType,
            competitorCount: 0,
            totalHits: 0
          };
        }
        agg[key].competitorCount += 1;
        agg[key].totalHits += entry.count;
      });
    });
    var gapTerms = [];
    var sharedTerms = [];
    Object.keys(agg).forEach(function (key) {
      var item = agg[key];
      if (mySurface && mySurface.indexOf(key) !== -1) {
        sharedTerms.push(item);
      } else {
        gapTerms.push(item);
      }
    });
    function sorter(a, b) {
      if (b.competitorCount !== a.competitorCount) {
        return b.competitorCount - a.competitorCount;
      }
      if (b.totalHits !== a.totalHits) {
        return b.totalHits - a.totalHits;
      }
      var order = { katakana: 0, kanji: 1, alnum: 2 };
      return (order[a.scriptType] || 9) - (order[b.scriptType] || 9);
    }
    gapTerms.sort(sorter);
    sharedTerms.sort(sorter);
    return {
      competitorCount: compList.length,
      gapTerms: gapTerms,
      sharedTerms: sharedTerms
    };
  }
  function hasHighSeverityComplianceRisk(term, analyzerOptions) {
    if (!ANALYZER || typeof ANALYZER.analyzeListing !== 'function') return false;
    var res = ANALYZER.analyzeListing({ searchTerms: term }, analyzerOptions);
    return res.findings.some(function (f) {
      return f.severity === 'high' && f.ruleId !== 'format-st-bytes';
    });
  }
  function buildOptimizedSearchTerms(myListing, gapTerms, options) {
    var opts = options || {};
    var rawMkt = String(opts.marketplace || (myListing && myListing.marketplace) || 'jp').toLowerCase();
    var mkt = (rawMkt === 'us' || rawMkt === 'uk' || rawMkt === 'de' || rawMkt === 'fr') ? rawMkt : 'jp';
    var isNonJp = mkt !== 'jp';
    var limit = isNonJp ? 250 : 500;
    var maxBytes = typeof opts.maxBytes === 'number' ? opts.maxBytes : (isNonJp ? 245 : 490);
    var analyzerOptions = Object.assign({ marketplace: mkt }, opts.analyzerOptions || {});
    var titleLower = String((myListing && myListing.title) || '').toLowerCase();
    var existingRaw = String((myListing && myListing.searchTerms) || '');
    var existingTokens = existingRaw
      .split(/[\s\u3000、,，。;；]+/)
      .map(function (t) { return t.trim(); })
      .filter(Boolean);
    var gapTokens = (Array.isArray(gapTerms) ? gapTerms : []).map(function (item) {
      return typeof item === 'string' ? item.trim() : String((item && item.term) || '').trim();
    }).filter(Boolean);
    var candidates = existingTokens.concat(gapTokens);
    var seen = Object.create(null);
    var kept = [];
    var currentBytes = 0;
    var skippedTitleDupCount = 0;
    var skippedRiskCount = 0;
    var skippedDupCount = 0;
    var droppedOverflowCount = 0;
    var skippedRiskTerms = [];
    candidates.forEach(function (tok) {
      var key = tok.toLowerCase();
      if (seen[key]) {
        skippedDupCount += 1;
        return;
      }
      seen[key] = true;
      if (titleLower && tok.length >= 2 && titleLower.indexOf(key) !== -1) {
        skippedTitleDupCount += 1;
        return;
      }
      if (hasHighSeverityComplianceRisk(tok, analyzerOptions)) {
        skippedRiskCount += 1;
        skippedRiskTerms.push(tok);
        return;
      }
      var tokenBytes = ANALYZER.utf8ByteLength(tok);
      var extraBytes = kept.length > 0 ? tokenBytes + 1 : tokenBytes;
      if (currentBytes + extraBytes > maxBytes) {
        droppedOverflowCount += 1;
        return;
      }
      kept.push(tok);
      currentBytes += extraBytes;
    });
    var text = kept.join(' ');
    return {
      text: text,
      bytes: ANALYZER.utf8ByteLength(text),
      limit: limit,
      maxBytes: maxBytes,
      includedCount: kept.length,
      skippedDupCount: skippedDupCount,
      skippedTitleDupCount: skippedTitleDupCount,
      skippedRiskCount: skippedRiskCount,
      skippedRiskTerms: skippedRiskTerms,
      droppedOverflowCount: droppedOverflowCount
    };
  }
  function parseJpPricing(raw) {
    var src = raw || {};
    var curUp = String(src.currency || '').toUpperCase();
    var mktLow = String(src.marketplace || '').toLowerCase();
    var isDec = curUp === 'USD' || curUp === 'GBP' || curUp === 'EUR' ||
      mktLow === 'us' || mktLow === 'uk' || mktLow === 'de' || mktLow === 'fr' ||
      (Number(src.priceAmount) > 0 && !(Number(src.priceYen) > 0));
    var currency = (curUp === 'GBP' || mktLow === 'uk') ? 'GBP'
      : ((curUp === 'EUR' || mktLow === 'de' || mktLow === 'fr') ? 'EUR'
        : (isDec ? 'USD' : 'JPY'));
    var currencySymbol = currency === 'GBP' ? '£' : (currency === 'EUR' ? '€' : (currency === 'USD' ? '$' : '¥'));
    var priceYen = Number(src.priceYen) || 0;
    var couponYen = Number(src.couponYen) || 0;
    var couponText = String(src.couponText || '').trim();
    if (!isDec && !couponYen && couponText && priceYen > 0) {
      var yenMatch = couponText.replace(/,/g, '').match(/(\d+)\s*円\s*(?:OFF|オフ|割引)/i);
      var pctMatch = couponText.match(/(\d+(?:\.\d+)?)\s*%\s*(?:OFF|オフ|割引)/i);
      if (yenMatch) couponYen = parseInt(yenMatch[1], 10);
      else if (pctMatch) couponYen = Math.round(priceYen * (parseFloat(pctMatch[1]) / 100));
    }
    var pointsYen = Number(src.pointsYen) || 0;
    var netPriceYen = priceYen > 0
      ? Math.max(0, priceYen - couponYen - pointsYen)
      : (Number(src.netPriceYen) || 0);
    var priceAmount = isDec ? (Number(src.priceAmount) || 0) : priceYen;
    var couponAmount = isDec ? (Number(src.couponAmount) || 0) : couponYen;
    var snsAmount = isDec ? (Number(src.snsAmount) || 0) : pointsYen;
    var netPriceAmount = isDec
      ? (priceAmount > 0 ? Math.max(0, Math.round((priceAmount - couponAmount - snsAmount) * 100) / 100) : (Number(src.netPriceAmount) || 0))
      : netPriceYen;
    return {
      currency: currency,
      currencySymbol: currencySymbol,
      priceYen: priceYen,
      couponText: couponText,
      couponYen: couponYen,
      pointsYen: pointsYen,
      netPriceYen: netPriceYen,
      priceAmount: priceAmount,
      couponAmount: couponAmount,
      snsAmount: snsAmount,
      netPriceAmount: netPriceAmount,
      rating: src.rating !== undefined && src.rating !== '' && src.rating !== null ? Number(src.rating) : null,
      reviewCount: src.reviewCount !== undefined && src.reviewCount !== '' && src.reviewCount !== null ? Number(src.reviewCount) : null
    };
  }
  function formatMoney(amount, currency) {
    var n = Number(amount) || 0;
    if (n <= 0) return '-';
    var c = String(currency || '').toUpperCase();
    if (c === 'GBP') return '£' + n.toFixed(2);
    if (c === 'EUR') return '€' + n.toFixed(2);
    if (c === 'USD') return '$' + n.toFixed(2);
    return '¥' + Math.round(n);
  }
  function csvCell(val) {
    var s = String(val === undefined || val === null ? '' : val);
    if (/^[=+\-@\t\r]/.test(s) && s !== '-') {
      s = "'" + s;
    }
    if (/[",\r\n]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }
  function exportCompetitorComparison(myListing, competitors, analyzerOptions) {
    var opts = analyzerOptions || {};
    var rawMkt = String(opts.marketplace || (myListing && myListing.marketplace) || '').toLowerCase();
    if (!rawMkt && Array.isArray(competitors)) {
      var foundC = competitors.find(function (c) { return c && c.marketplace; });
      if (foundC) rawMkt = String(foundC.marketplace).toLowerCase();
    }
    var market = (rawMkt === 'us' || rawMkt === 'uk' || rawMkt === 'de' || rawMkt === 'fr') ? rawMkt : 'jp';
    var isUs = market !== 'jp';
    var currency = market === 'uk' ? 'GBP' : ((market === 'de' || market === 'fr') ? 'EUR' : (market === 'us' ? 'USD' : 'JPY'));
    var rows = [];
    var items = [];
    if (myListing && (myListing.title || (myListing.bullets && myListing.bullets.length))) {
      items.push({ role: '自家待测', data: myListing });
    }
    (Array.isArray(competitors) ? competitors : []).forEach(function (c, i) {
      items.push({ role: '竞品 #' + (i + 1), data: c });
    });
    items.forEach(function (entry) {
      var d = entry.data || {};
      var pricing = parseJpPricing(d);
      var audit = ANALYZER && typeof ANALYZER.analyzeListing === 'function'
        ? ANALYZER.analyzeListing(d, Object.assign({ marketplace: market }, opts))
        : null;
      var topWords = extractJpTerms([d.title || '', Array.isArray(d.bullets) ? d.bullets.join(' ') : ''].join(' '))
        .slice(0, 6)
        .map(function (t) { return t.term; })
        .join(' / ');
      rows.push({
        role: entry.role,
        asin: d.asin || '-',
        brand: d.brand || '-',
        title: d.title || '',
        currency: pricing.currency,
        priceYen: pricing.priceYen,
        couponYen: pricing.couponYen,
        pointsYen: pricing.pointsYen,
        netPriceYen: pricing.netPriceYen,
        priceAmount: pricing.priceAmount,
        couponAmount: pricing.couponAmount,
        snsAmount: pricing.snsAmount,
        netPriceAmount: pricing.netPriceAmount,
        monthlySalesBadge: d.monthlySalesBadge || '-',
        bsrText: d.bsrText || '-',
        rating: pricing.rating,
        reviewCount: pricing.reviewCount,
        highIssues: audit ? audit.summary.high : 0,
        complianceScore: audit ? audit.scores.complianceScore : '-',
        topWords: topWords || '-'
      });
    });
    var roleHeaders = rows.map(function (r) { return r.role + (r.asin && r.asin !== '-' ? ' (' + r.asin + ')' : ''); });
    var dimensions = [
      { group: '基本信息', label: '品牌', fn: function (r) { return r.brand; } },
      { group: '基本信息', label: 'ASIN', fn: function (r) { return r.asin; } },
      { group: '基本信息', label: '商品标题', fn: function (r) { return r.title; } },
      { group: '销量口碑', label: '月销徽章', fn: function (r) { return r.monthlySalesBadge; } },
      { group: '销量口碑', label: 'BSR 排名', fn: function (r) { return r.bsrText; } },
      { group: '销量口碑', label: '评分 / 评论数', fn: function (r) { return r.rating !== null ? (r.rating + ' (' + (r.reviewCount || 0) + ')') : '-'; } },
      { group: '净价拆解', label: '标价 (' + currency + ')', fn: function (r) { return formatMoney(r.priceAmount, r.currency); } },
      { group: '净价拆解', label: 'Coupon 折扣', fn: function (r) { return r.couponAmount > 0 ? '-' + formatMoney(r.couponAmount, r.currency) : '-'; } },
      { group: '净价拆解', label: isUs ? 'S&S 折扣' : 'Amazon ポイント', fn: function (r) { return r.snsAmount > 0 ? (isUs ? '-' + formatMoney(r.snsAmount, r.currency) : '-' + r.snsAmount + 'pt') : '-'; } },
      { group: '净价拆解', label: '真实净到手价', fn: function (r) { return formatMoney(r.netPriceAmount, r.currency); } },
      { group: '合规与词根', label: '合规分', fn: function (r) { return r.complianceScore; } },
      { group: '合规与词根', label: '高危合规雷数', fn: function (r) { return r.highIssues; } },
      { group: '合规与词根', label: 'Top 核心词根', fn: function (r) { return r.topWords; } }
    ];
    var csvHeader = ['维度分类', '分析维度'].concat(roleHeaders);
    var csvLines = [csvHeader.map(csvCell).join(',')];
    dimensions.forEach(function (dim) {
      csvLines.push([dim.group, dim.label].concat(rows.map(function (r) { return dim.fn(r); })).map(csvCell).join(','));
    });
    var mdDomainMap = { us: '美国站 (Amazon.com)', jp: '日本站 (Amazon.co.jp)', uk: '英国站 (Amazon.co.uk)', de: '德国站 (Amazon.de)', fr: '法国站 (Amazon.fr)' };
    var mdTitle = '# 亚马逊' + (mdDomainMap[market] || mdDomainMap.jp) + ' 竞品纵向对标表（从上往下）';
    var mdLines = [
      mdTitle,
      '',
      isUs
        ? '> 真实净到手价 = List Price − Coupon − Subscribe & Save（本地离线纵向排列）'
        : '> 真实净到手价 = 标价 − Coupon 券 − Amazon ポイント（本地离线纵向排列）',
      '',
      '| 维度分类 | 分析维度 | ' + roleHeaders.join(' | ') + ' |',
      '| :--- | :--- | ' + rows.map(function () { return ':---'; }).join(' | ') + ' |'
    ];
    dimensions.forEach(function (dim) {
      var vals = rows.map(function (r) {
        var v = String(dim.fn(r));
        return dim.label === '真实净到手价' ? '**' + v + '**' : v;
      });
      mdLines.push('| ' + dim.group + ' | ' + dim.label + ' | ' + vals.join(' | ') + ' |');
    });
    return {
      rows: rows,
      csv: '\uFEFF' + csvLines.join('\r\n'),
      markdown: mdLines.join('\n')
    };
  }
  function analyzeCompetitorIntelligence() { return null; }
  function exportCompetitorIntelligenceXlsx() { throw new Error('Cloud-managed in release build'); }
  function escHtml(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function safeHttpUrl(u) {
    var s = String(u === undefined || u === null ? '' : u).trim();
    return /^https?:\/\//i.test(s) ? s : '';
  }
  function sanitizeVideos(rawVideos) {
    if (!Array.isArray(rawVideos)) return [];
    var out = [];
    for (var i = 0; i < rawVideos.length && out.length < 8; i++) {
      var v = rawVideos[i];
      if (!v || typeof v !== 'object') continue;
      var url = safeHttpUrl(v.url);
      var poster = safeHttpUrl(v.poster);
      if (!url && !poster) continue;
      var fmt = String(v.format || '').toLowerCase();
      if (fmt !== 'mp4' && fmt !== 'm3u8' && fmt !== 'page') {
        fmt = /\.mp4(?:\?|$)/i.test(url) ? 'mp4' : (/\.m3u8(?:\?|$)/i.test(url) ? 'm3u8' : 'page');
      }
      out.push({
        url: url,
        poster: poster,
        title: String(v.title || '').replace(/\s+/g, ' ').trim().slice(0, 120),
        duration: String(v.duration || '').replace(/[^0-9:]/g, '').slice(0, 10),
        format: fmt,
        source: v.source === 'main' ? 'main' : 'related'
      });
    }
    return out;
  }
  function buildLocalImageWallPayload(myListing, competitors) {
    var entries = [];
    if (myListing && (myListing.title || (Array.isArray(myListing.images) && myListing.images.length) || (Array.isArray(myListing.videos) && myListing.videos.length))) {
      entries.push({ role: '自家待测', data: myListing });
    }
    (Array.isArray(competitors) ? competitors : []).forEach(function (c, i) {
      if (c && typeof c === 'object') entries.push({ role: '竞品 #' + (i + 1), data: c });
    });
    var profiles = entries.map(function (en) {
      var d = en.data || {};
      var pricing = parseJpPricing(d);
      var imgs = (Array.isArray(d.images) ? d.images : []).map(safeHttpUrl).filter(Boolean).slice(0, 9);
      var apImgs = (Array.isArray(d.aplusImages) ? d.aplusImages : []).map(safeHttpUrl).filter(Boolean).slice(0, 6);
      var vids = sanitizeVideos(d.videos);
      var rawMkt = String(d.marketplace || '').toLowerCase();
      var mkt = (rawMkt === 'us' || rawMkt === 'jp' || rawMkt === 'uk' || rawMkt === 'de' || rawMkt === 'fr')
        ? rawMkt
        : (pricing.currency === 'GBP' ? 'uk' : (pricing.currency === 'EUR' ? 'de' : (pricing.currency === 'USD' ? 'us' : 'jp')));
      return {
        role: en.role,
        marketplace: mkt,
        currency: pricing.currency,
        asin: d.asin || '-',
        brand: d.brand || '',
        title: d.title || '',
        monthlySalesBadge: d.monthlySalesBadge || '',
        firstAvailable: d.firstAvailable || '',
        bsrMain: d.bsrMain || d.bsrText || '',
        fulfillmentType: d.fulfillmentType || '',
        dealBadge: d.dealBadge || '',
        aplusType: d.aplusType || '',
        negReviewPct: (d.negReviewPct !== undefined && d.negReviewPct !== null && !isNaN(Number(d.negReviewPct))) ? Math.round(Number(d.negReviewPct)) : null,
        netPriceYen: pricing.netPriceYen,
        netPriceAmount: pricing.netPriceAmount,
        rating: pricing.rating,
        reviewCount: pricing.reviewCount,
        images: imgs,
        aplusImages: apImgs,
        videos: vids,
        videoCount: vids.length,
        bullets: Array.isArray(d.bullets) ? d.bullets.slice(0, 4) : []
      };
    });
    var compProfs = profiles.filter(function (p) { return p.role !== '自家待测'; });
    var sampleRef = compProfs[0] || profiles[0] || { marketplace: 'jp', currency: 'JPY' };
    var wallCurr = sampleRef.currency || 'JPY';
    var wallMkt = sampleRef.marketplace || 'jp';
    var isDecWall = wallCurr !== 'JPY';
    var netPrices = compProfs.map(function (p) { return isDecWall ? (Number(p.netPriceAmount) || 0) : (p.netPriceYen || 0); }).filter(function (n) { return n > 0; });
    return {
      summary: {
        marketplace: wallMkt,
        currency: wallCurr,
        count: compProfs.length,
        minNetPrice: netPrices.length ? Math.min.apply(null, netPrices) : 0,
        maxNetPrice: netPrices.length ? Math.max.apply(null, netPrices) : 0,
        totalImages: compProfs.reduce(function (acc, p) { return acc + p.images.length; }, 0),
        totalAplusImages: compProfs.reduce(function (acc, p) { return acc + p.aplusImages.length; }, 0),
        totalVideos: compProfs.reduce(function (acc, p) { return acc + (p.videoCount || 0); }, 0)
      },
      profiles: profiles
    };
  }
  function exportCompetitorImageWallHtml(intel) {
    var sm = (intel && intel.summary) || {};
    var profiles = (intel && intel.profiles) || [];
    var symMap = { USD: '$', GBP: '£', EUR: '€', JPY: '¥' };
    var mktTitleMap = { us: 'Amazon.com (US)', jp: 'Amazon.co.jp (JP)', uk: 'Amazon.co.uk (UK)', de: 'Amazon.de (DE)', fr: 'Amazon.fr (FR)' };
    var smCurr = sm.currency || 'JPY';
    var smSym = symMap[smCurr] || (smCurr === 'JPY' ? '¥' : '$');
    var smMktLabel = mktTitleMap[sm.marketplace] || (smCurr === 'GBP' ? 'Amazon.co.uk (UK)' : (smCurr === 'EUR' ? 'Amazon EU' : (smCurr === 'USD' ? 'Amazon.com (US)' : 'Amazon.co.jp (JP)')));
    var cards = profiles.map(function (p) {
      var imgs = (p.images || []).map(safeHttpUrl).filter(Boolean).map(function (u, i) {
        return '<div class="img-box"><span class="img-tag">' + (i === 0 ? '主图' : '副图 ' + i) + '</span>' +
          '<a href="' + escHtml(u) + '" target="_blank" rel="noopener"><img src="' + escHtml(u) + '" alt="' + escHtml(p.asin) + '"></a></div>';
      }).join('');
      var apImgs = (p.aplusImages || []).map(safeHttpUrl).filter(Boolean).map(function (u, i) {
        return '<div class="img-box aplus"><span class="img-tag">A+ ' + (i + 1) + '</span>' +
          '<a href="' + escHtml(u) + '" target="_blank" rel="noopener"><img src="' + escHtml(u) + '" alt="' + escHtml(p.asin) + ' A+"></a></div>';
      }).join('');
      var vids = sanitizeVideos(p.videos);
      var vidHtml = vids.map(function (v, i) {
        var fmtLbl = v.format === 'mp4' ? 'MP4 直链' : (v.format === 'm3u8' ? 'M3U8 流' : '主图视频');
        var srcLbl = v.source === 'main' ? '主图视频' : '关联视频';
        var thumb = v.poster
          ? '<a href="' + escHtml(v.url || v.poster) + '" target="_blank" rel="noopener"><img src="' + escHtml(v.poster) + '" alt="video ' + (i + 1) + '"></a>'
          : '<div class="vid-empty">🎬</div>';
        var actionHtml = '';
        if (v.format === 'mp4' && v.url) {
          actionHtml = '<a class="v-btn" href="' + escHtml(v.url) + '" target="_blank" rel="noopener" download>▶ 播放 / 下载 MP4</a>';
        } else if (v.format === 'm3u8' && v.url) {
          var safeCmdUrl = v.url.replace(/["'`\r\n]/g, '');
          var cmdVal = 'ffmpeg -i "' + safeCmdUrl + '" -c copy video.mp4';
          actionHtml = '<a class="v-btn stream" href="' + escHtml(v.url) + '" target="_blank" rel="noopener">▶ 打开 M3U8 流</a>' +
            '<input class="v-cmd" readonly value="' + escHtml(cmdVal) + '" title="复制命令到终端下载为 MP4">';
        } else if (v.url) {
          actionHtml = '<a class="v-btn page" href="' + escHtml(v.url) + '" target="_blank" rel="noopener">打开原商品页查看</a>';
        }
        return '<div class="vid-box"><div class="vid-thumb">' + thumb +
          '<span class="vid-tag">' + escHtml(srcLbl) + '</span>' +
          (v.duration ? '<span class="vid-dur">' + escHtml(v.duration) + '</span>' : '') +
          '</div><div class="vid-meta"><span class="vid-fmt ' + escHtml(v.format) + '">' + escHtml(fmtLbl) + '</span>' +
          '<div class="vid-title">' + escHtml(v.title || ('视频 #' + (i + 1))) + '</div>' + actionHtml + '</div></div>';
      }).join('');
      var bulletsHtml = (p.bullets || []).slice(0, 3).map(function (b) { return '<li>' + escHtml(b.slice(0, 95)) + '</li>'; }).join('');
      var pCurr = p.currency || smCurr;
      var curSym = symMap[pCurr] || (pCurr === 'JPY' ? '¥' : '$');
      var dispNet = pCurr !== 'JPY'
        ? (p.netPriceAmount ? curSym + Number(p.netPriceAmount).toFixed(2) : '-')
        : (p.netPriceYen ? curSym + p.netPriceYen : '-');
      return '<section class="comp-card">' +
        '<div class="meta"><div><strong>' + escHtml(p.role) + ' · ' + escHtml(p.brand || '未知品牌') + '</strong> <code>' + escHtml(p.asin) + '</code></div>' +
        '<div class="pills">' +
        '<span class="pill price">净价 ' + escHtml(dispNet) + '</span>' +
        (p.monthlySalesBadge ? '<span class="pill sales">' + escHtml(p.monthlySalesBadge) + '</span>' : '') +
        (p.fulfillmentType ? '<span class="pill">' + escHtml(p.fulfillmentType) + '</span>' : '') +
        (p.aplusType === '高级 A+ (Premium)' ? '<span class="pill vid">高级A+</span>' : '') +
        (p.dealBadge ? '<span class="pill sales">' + escHtml(String(p.dealBadge).slice(0, 18)) + '</span>' : '') +
        (p.bsrMain ? '<span class="pill">' + escHtml(String(p.bsrMain).slice(0, 28)) + '</span>' : '') +
        (p.rating !== null ? '<span class="pill">★' + escHtml(p.rating) + ' (' + escHtml(p.reviewCount || 0) + ')</span>' : '') +
        (typeof p.negReviewPct === 'number' && p.negReviewPct >= 10 ? '<span class="pill sales">差评' + escHtml(p.negReviewPct) + '%</span>' : '') +
        (p.firstAvailable ? '<span class="pill">上架 ' + escHtml(p.firstAvailable) + '</span>' : '') +
        (vids.length ? '<span class="pill vid">🎬 ' + vids.length + ' 视频</span>' : '') +
        '</div></div>' +
        '<div class="title">' + escHtml(p.title) + '</div>' +
        '<div class="grid">' + (imgs || '<div class="empty">暂未抓到高清图（请在真实亚马逊前台商品页重新加入竞品池）</div>') + '</div>' +
        (apImgs ? '<div class="ap-head">A+ 视觉模块</div><div class="grid">' + apImgs + '</div>' : '') +
        (vidHtml ? '<div class="ap-head">🎬 Listing 视频拆解区（仅供拆解脚本钩子，请勿搬运盗用）</div><div class="vid-grid">' + vidHtml + '</div>' : '') +
        (bulletsHtml ? '<ul class="bullets">' + bulletsHtml + '</ul>' : '') +
        '</section>';
    }).join('\n');
    var wallTitle = smMktLabel + ' 竞品高清图与视频拆解墙';
    return '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>' + escHtml(wallTitle) + '</title>' +
      '<style>body{font-family:-apple-system,"PingFang SC",sans-serif;background:#f1f5f9;margin:0;padding:20px;color:#0f172a}' +
      '.hd{background:#1e293b;color:#fff;padding:16px 20px;border-radius:12px;margin-bottom:16px}' +
      '.hd h1{margin:0 0 6px;font-size:18px}.hd p{margin:0;font-size:12.5px;color:#cbd5e1}' +
      '.comp-card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;margin-bottom:14px}' +
      '.meta{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:6px}' +
      '.pills{display:flex;gap:6px;flex-wrap:wrap}.pill{background:#f1f5f9;border-radius:999px;padding:2px 8px;font-size:11.5px;font-weight:600}' +
      '.pill.price{background:#ecfdf5;color:#065f46}.pill.sales{background:#fef3c7;color:#92400e}.pill.vid{background:#eff6ff;color:#1d4ed8}' +
      '.title{font-size:13px;font-weight:600;margin-bottom:10px;color:#334155}' +
      '.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}' +
      '.img-box{position:relative;background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:6px;text-align:center}' +
      '.img-box img{width:100%;height:140px;object-fit:contain}.img-tag{position:absolute;top:4px;left:4px;background:rgba(15,23,42,.75);color:#fff;font-size:10px;padding:1px 5px;border-radius:4px}' +
      '.vid-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}' +
      '.vid-box{border:1px solid #dbeafe;background:#f8fafc;border-radius:9px;overflow:hidden;display:flex;flex-direction:column}' +
      '.vid-thumb{position:relative;background:#0f172a;height:130px;display:flex;align-items:center;justify-content:center}' +
      '.vid-thumb img{width:100%;height:130px;object-fit:cover}.vid-empty{font-size:32px;color:#94a3b8}' +
      '.vid-tag{position:absolute;top:6px;left:6px;background:rgba(15,23,42,.78);color:#fff;font-size:10px;padding:2px 6px;border-radius:4px}' +
      '.vid-dur{position:absolute;bottom:6px;right:6px;background:rgba(15,23,42,.82);color:#fff;font-size:10px;padding:1px 5px;border-radius:4px;font-family:ui-monospace,monospace}' +
      '.vid-meta{padding:8px 10px;display:flex;flex-direction:column;gap:5px}' +
      '.vid-fmt{font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;width:fit-content;background:#e2e8f0;color:#334155}' +
      '.vid-fmt.mp4{background:#dcfce7;color:#166534}.vid-fmt.m3u8{background:#fef3c7;color:#92400e}' +
      '.vid-title{font-size:12px;font-weight:600;color:#1e293b;line-height:1.35}' +
      '.v-btn{display:inline-block;text-align:center;text-decoration:none;font-size:11.5px;font-weight:700;padding:5px 8px;border-radius:6px;background:#059669;color:#fff}' +
      '.v-btn.stream{background:#2563eb}.v-btn.page{background:#475569}' +
      '.v-cmd{width:100%;box-sizing:border-box;font-size:10px;font-family:ui-monospace,monospace;padding:3px 5px;border:1px solid #cbd5e1;border-radius:4px;color:#334155;background:#fff}' +
      '.ap-head{font-size:12px;font-weight:700;color:#475569;margin:10px 0 6px}.bullets{margin:10px 0 0;padding-left:18px;font-size:12px;color:#475569}.empty{color:#94a3b8;font-size:12px;padding:12px}' +
      '</style></head><body><div class="hd"><h1>' + escHtml(smMktLabel) + ' 竞品高清视觉图与视频拆解墙（纵向排列）</h1>' +
      '<p>竞品数：' + escHtml(sm.count || 0) + ' ｜ 净价区间：' + escHtml(smSym) + escHtml(sm.minNetPrice || 0) + ' ~ ' + escHtml(smSym) + escHtml(sm.maxNetPrice || 0) + ' ｜ 高清图总数：' + escHtml(sm.totalImages || 0) + ' 张 ｜ 视频总数：' + escHtml(sm.totalVideos || 0) + ' 个（仅供拆解脚本钩子，请勿搬运盗用）</p></div>' +
      cards + '</body></html>';
  }
  return {
    extractJpTerms: extractJpTerms,
    compareWithCompetitors: compareWithCompetitors,
    buildOptimizedSearchTerms: buildOptimizedSearchTerms,
    parseJpPricing: parseJpPricing,
    exportCompetitorComparison: exportCompetitorComparison,
    analyzeCompetitorIntelligence: analyzeCompetitorIntelligence,
    exportCompetitorIntelligenceXlsx: exportCompetitorIntelligenceXlsx,
    buildLocalImageWallPayload: buildLocalImageWallPayload,
    exportCompetitorImageWallHtml: exportCompetitorImageWallHtml
  };
});

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.JPLG_EXTRACTOR = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  function extractAmazonJpProduct() {
    var STOREFRONT_RE = /^(www\.)?amazon\.(?:co\.jp|com|co\.uk|de|fr)$/i;
    function detectMarketplace(h) {
      var host = String(h || '').toLowerCase();
      if (/amazon\.com$/i.test(host)) return 'us';
      if (/amazon\.co\.uk$/i.test(host)) return 'uk';
      if (/amazon\.de$/i.test(host)) return 'de';
      if (/amazon\.fr$/i.test(host)) return 'fr';
      return 'jp';
    }
    function getMarketCurrency(mkt) {
      if (mkt === 'us') return 'USD';
      if (mkt === 'uk') return 'GBP';
      if (mkt === 'de' || mkt === 'fr') return 'EUR';
      return 'JPY';
    }
    function parseDecimalPrice(raw, mkt) {
      var s = String(raw || '').replace(/[\u00a0\u202f\s]/g, '');
      if (mkt === 'de' || mkt === 'fr') {
        var em = s.match(/(\d{1,3}(?:\.\d{3})+,\d{1,2}|\d+,\d{1,2}|\d+(?:\.\d{1,2})?)/);
        if (!em) return 0;
        var tok = em[1];
        if (tok.indexOf(',') !== -1) {
          tok = tok.replace(/\./g, '').replace(',', '.');
        }
        return parseFloat(tok) || 0;
      }
      var um = s.replace(/,/g, '').match(/(\d+(?:\.\d{1,2})?)/);
      return um ? (parseFloat(um[1]) || 0) : 0;
    }
    var hostname = String(window.location.hostname || '').toLowerCase();
    var pathname = String(window.location.pathname || '');
    if (/sellercentral/i.test(hostname)) {
      return {
        ok: false,
        reason: 'BLOCKED_SELLER_CENTRAL',
        message: '安全策略已拦截：本插件绝不读取任何亚马逊卖家后台 (Seller Central) 页面。请仅在普通浏览器的公开前台商品页使用。'
      };
    }
    if (!STOREFRONT_RE.test(hostname)) {
      return {
        ok: false,
        reason: 'NOT_AMAZON_JP',
        message: '当前页面不是受支持的亚马逊公开前台商品页（支持 US / JP / UK / DE / FR），请打开 /dp/ASIN 后重试，或直接使用“预检”手动粘贴。'
      };
    }
    var marketplace = detectMarketplace(hostname);
    var currency = getMarketCurrency(marketplace);
    var isDecimal = marketplace !== 'jp';
    var SUBTITLE_STRIP_SELECTOR = '#itemHighlights, #productHighlights, #productTitleSubtitle, #titleSubtitle, [data-feature-name="itemHighlights"], [data-feature-name="productHighlights"], [data-feature-name="titleSubtitle"], .product-title-subtitle';
    function cleanText(el, stripSubtitle) {
      if (!el) return '';
      var source = el;
      if (typeof el.cloneNode === 'function' && typeof el.querySelectorAll === 'function') {
        try {
          var cloned = el.cloneNode(true);
          var removeSel = 'script, style, noscript, .immersive-translate-target-wrapper, .immersive-translate-target-inner, [data-immersive-translate-translation-element-mark], [id*="seller-sprite"], [class*="seller-sprite"], [id*="helium10"]' +
            (stripSubtitle ? ', ' + SUBTITLE_STRIP_SELECTOR : '');
          var injected = cloned.querySelectorAll(removeSel);
          for (var ii = 0; ii < injected.length; ii++) {
            if (injected[ii] && injected[ii].parentNode) {
              injected[ii].parentNode.removeChild(injected[ii]);
            }
          }
          source = cloned;
        } catch (_ce) {}
      }
      return String(source.textContent || '').replace(/\s+/g, ' ').trim();
    }
    var roots = [document];
    try {
      if (typeof document.querySelectorAll === 'function') {
        var iframes = document.querySelectorAll('iframe');
        for (var fi = 0; fi < iframes.length && roots.length < 9; fi++) {
          try {
            var idoc = iframes[fi] && iframes[fi].contentDocument;
            if (idoc && typeof idoc.querySelector === 'function') roots.push(idoc);
          } catch (_ie) {}
        }
        var hosts = document.querySelectorAll('*');
        for (var hi = 0; hi < hosts.length && roots.length < 16; hi++) {
          try {
            if (hosts[hi] && hosts[hi].shadowRoot && typeof hosts[hi].shadowRoot.querySelector === 'function') {
              roots.push(hosts[hi].shadowRoot);
            }
          } catch (_se) {}
        }
      }
    } catch (_re) {}
    function qOne(sel) {
      for (var ri = 0; ri < roots.length; ri++) {
        var rt = roots[ri];
        if (rt && typeof rt.querySelector === 'function') {
          try {
            var found = rt.querySelector(sel);
            if (found) return found;
          } catch (_qe) {}
        }
      }
      return null;
    }
    function qAll(sel) {
      var out = [];
      for (var ri = 0; ri < roots.length; ri++) {
        var rt = roots[ri];
        if (rt && typeof rt.querySelectorAll === 'function') {
          try {
            var list = rt.querySelectorAll(sel);
            for (var li = 0; li < list.length; li++) out.push(list[li]);
          } catch (_qe) {}
        }
      }
      return out;
    }
    function getMetaContent(sel) {
      var mEl = qOne(sel);
      if (!mEl) return '';
      if (typeof mEl.getAttribute === 'function') {
        var v = mEl.getAttribute('content');
        if (v) return String(v).replace(/\s+/g, ' ').trim();
      }
      return String(mEl.content || '').replace(/\s+/g, ' ').trim();
    }
    function isInsideNavOrHeader(el) {
      var cur = el;
      var hops = 0;
      while (cur && hops < 8) {
        var tag = String(cur.tagName || '').toLowerCase();
        var cid = String(cur.id || '').toLowerCase();
        var ccls = String(cur.className || '').toLowerCase();
        if (
          tag === 'header' || tag === 'nav' ||
          cid === 'navbar' || cid === 'nav-main' || cid === 'nav-belt' ||
          cid.indexOf('seller-sprite') !== -1 || ccls.indexOf('seller-sprite') !== -1 ||
          ccls.indexOf('immersive-translate') !== -1 || cid.indexOf('helium10') !== -1
        ) {
          return true;
        }
        cur = cur.parentElement || null;
        hops += 1;
      }
      return false;
    }
    var asinMatch = pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i);
    var asin = asinMatch ? asinMatch[1].toUpperCase() : '';
    if (!asin) {
      var canonEl = qOne('link[rel="canonical"]');
      var canonHref = canonEl && typeof canonEl.getAttribute === 'function' ? String(canonEl.getAttribute('href') || '') : '';
      var canonMatch = canonHref.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i);
      if (canonMatch) asin = canonMatch[1].toUpperCase();
    }
    if (!asin) {
      var asinInput = qOne('#ASIN, input[name="ASIN"]');
      if (asinInput && asinInput.value) asin = String(asinInput.value).trim().toUpperCase();
    }
    if (!asin) {
      var dataAsinEl = qOne('[role="dialog"] [data-asin], main [data-asin], #dp [data-asin], [data-asin]');
      var da = dataAsinEl && typeof dataAsinEl.getAttribute === 'function' ? String(dataAsinEl.getAttribute('data-asin') || '').trim().toUpperCase() : '';
      if (/^[A-Z0-9]{10}$/.test(da)) asin = da;
    }
    var titleSelectors = [
      '#productTitle',
      '#title',
      '#titleSection h1',
      '[data-feature-name="title"] h1',
      '[data-feature-name="title"]',
      '[data-testid*="product-title"]',
      '[data-testid*="title-text"]',
      '[data-cy="title-recipe"] h1',
      '[data-cy="title-recipe"] span',
      'h1.a-size-large',
      'h1[id*="title"]',
      'h1[class*="title"]',
      'h2[class*="title"]'
    ];
    var title = '';
    var titleEl = null;
    for (var ti = 0; ti < titleSelectors.length; ti++) {
      var tNode = qOne(titleSelectors[ti]);
      var tCand = cleanText(tNode, true);
      if (tCand && tCand.length >= 6) {
        title = tCand;
        titleEl = tNode;
        break;
      }
    }
    var h1Nodes = qAll('h1');
    if (!title) {
      for (var h1i = 0; h1i < h1Nodes.length; h1i++) {
        if (isInsideNavOrHeader(h1Nodes[h1i])) continue;
        var h1Txt = cleanText(h1Nodes[h1i], true);
        if (h1Txt.length >= 10 && h1Txt.length <= 400) {
          title = h1Txt;
          titleEl = h1Nodes[h1i];
          break;
        }
      }
    }
    var NOISE_TITLE_RE = /^(?:add to cart|buy now|free delivery|in stock|customers say|see all details|see more|amazon(?:'s)? choice|best seller|deliver to|account & lists|returns & orders)/i;
    if (!title) {
      var detailScope = qOne('[role="dialog"], [data-testid*="detail"], [class*="pdp"], [class*="product-detail"], main') || document.body || null;
      if (detailScope && typeof detailScope.querySelectorAll === 'function') {
        var blockNodes = detailScope.querySelectorAll('h1, h2, h3, [role="heading"], p, span, div');
        for (var bi = 0; bi < blockNodes.length; bi++) {
          var bn = blockNodes[bi];
          if (isInsideNavOrHeader(bn)) continue;
          if (bn.children && bn.children.length > 2) continue;
          var bTxt = cleanText(bn);
          if (bTxt.length < 22 || bTxt.length > 340) continue;
          if (NOISE_TITLE_RE.test(bTxt)) continue;
          if (/(?:add to cart|buy now|free delivery|in stock|customers say|see all details)/i.test(bTxt)) continue;
          title = bTxt;
          break;
        }
      }
    }
    var pageBodyText = '';
    try {
      var scopeForBody = qOne('#dp, #ppd, #centerCol, [role="dialog"], main') || document.body || null;
      pageBodyText = scopeForBody ? cleanText(scopeForBody) : '';
    } catch (_be) {}
    var looksLikeProductPage = /\/(?:dp|gp\/product)\//i.test(pathname) ||
      /(?:add to cart|add to basket|buy now|see all details|in den einkaufswagen|jetzt kaufen|ajouter au panier|acheter cet article|カートに入れる)/i.test(pageBodyText);
    if (!title && looksLikeProductPage) {
      var rawDocTitle =
        getMetaContent('meta[name="title"]') ||
        getMetaContent('meta[property="og:title"]') ||
        String(document.title || '').replace(/\s+/g, ' ').trim();
      if (rawDocTitle) {
        var stripped = rawDocTitle
          .replace(/^Amazon\.(?:com|co\.jp|co\.uk|de|fr)\s*[:：\-|]\s*/i, '')
          .replace(/\s*[:：\-|]\s*(?:Amazon\.(?:com|co\.jp|co\.uk|de|fr)|Sports\s*&\s*Outdoors|Electronics|Home\s*&\s*Kitchen|Automotive|Tools\s*&\s*Home\s*Improvement|Clothing.*|Health.*|Beauty.*|Toys.*|Baby.*|Patio.*|Office.*|Pet.*|Industrial.*)$/i, '')
          .trim();
        if (stripped.length >= 6 && !/^Amazon\.(?:com|co\.jp|co\.uk|de|fr)$/i.test(stripped)) {
          title = stripped;
        }
      }
    }
    var HIGHLIGHTS_NOISE_RE = /^(?:ブランド|ストア|Visit the|Brand:|Amazon|過去\d+|bought in past|\d[\d,.]*\s*(?:件の評価|ratings?))/i;
    var EXCLUDED_SUBTITLE_RE = /bylineInfo|averageCustomerReviews|social-proofing-faceout-title-tk_bought/i;
    function isInsideExcludedSubtitleContainer(node) {
      var cur = node;
      var hops = 0;
      while (cur && hops < 6) {
        var cid = String(cur.id || '');
        if (cid && EXCLUDED_SUBTITLE_RE.test(cid)) return true;
        cur = cur.parentElement || null;
        hops += 1;
      }
      return false;
    }
    function isValidSubtitleCandidate(txt) {
      if (!txt || txt.length < 10 || txt.length > 300) return false;
      if (title && txt === title) return false;
      if (HIGHLIGHTS_NOISE_RE.test(txt)) return false;
      return true;
    }
    var highlights = '';
    var p1El = qOne(SUBTITLE_STRIP_SELECTOR);
    if (p1El) {
      var p1Txt = cleanText(p1El, false);
      if (p1Txt && (!title || p1Txt !== title)) highlights = p1Txt;
    }
    if (!highlights) {
      var titleContainers = [];
      var tcNodes = qAll('#title_feature_div, #titleSection, [data-feature-name="title"]');
      for (var tci = 0; tci < tcNodes.length; tci++) {
        if (tcNodes[tci]) titleContainers.push(tcNodes[tci]);
      }
      if (titleEl && titleEl.parentElement && titleContainers.indexOf(titleEl.parentElement) === -1) {
        titleContainers.push(titleEl.parentElement);
      }
      for (var ci = 0; ci < titleContainers.length && !highlights; ci++) {
        var cont = titleContainers[ci];
        if (!cont || typeof cont.querySelectorAll !== 'function') continue;
        var subNodes = cont.querySelectorAll(
          'span.a-color-secondary, p.a-color-secondary, div.a-color-secondary, [class*="highlight" i], [class*="subtitle" i]'
        );
        for (var sni = 0; sni < subNodes.length; sni++) {
          var sn = subNodes[sni];
          if (!sn || sn === titleEl || isInsideExcludedSubtitleContainer(sn)) continue;
          var snTxt = cleanText(sn, false);
          if (isValidSubtitleCandidate(snTxt)) {
            highlights = snTxt;
            break;
          }
        }
      }
      if (!highlights && titleEl) {
        var sibAnchors = [titleEl];
        if (titleEl.parentElement) sibAnchors.push(titleEl.parentElement);
        for (var sai = 0; sai < sibAnchors.length && !highlights; sai++) {
          var sib = sibAnchors[sai] && sibAnchors[sai].nextElementSibling;
          var sibHops = 0;
          while (sib && sibHops < 3 && !highlights) {
            var sTag = String(sib.tagName || '').toLowerCase();
            if ((sTag === 'p' || sTag === 'div' || sTag === 'span') && !isInsideExcludedSubtitleContainer(sib)) {
              var sibTxt = cleanText(sib, false);
              if (isValidSubtitleCandidate(sibTxt)) {
                highlights = sibTxt;
                break;
              }
            }
            sib = sib.nextElementSibling;
            sibHops += 1;
          }
        }
      }
    }
    if (!highlights) {
      var p3El = qOne('#productFactsDesktop_feature_div .a-expander-content');
      var p3Txt = cleanText(p3El, false);
      if (p3Txt && (!title || p3Txt !== title)) highlights = p3Txt;
    }
    if (highlights && title && highlights === title) highlights = '';
    var BULLET_NOISE_RE = /^(?:›\s*もっと見る|この商品について|さらに表示|see more product details|about this item|see all details|report an issue with this product|info zu diesem artikel|über diesen artikel|weitere produktdetails|à propos de cet article|voir plus de détails)$/i;
    var bullets = [];
    var seenBullets = Object.create(null);
    function collectBulletNodes(nodesList) {
      for (var i = 0; i < nodesList.length; i++) {
        var node = nodesList[i];
        var li = node && node.closest ? node.closest('li') : null;
        if (li) {
          var cls = String(li.className || '');
          if (/aok-hidden|show-more|replacementParts/i.test(cls)) continue;
          if (li.id === 'replacementPartsFitmentBullet') continue;
        }
        var txt = cleanText(node);
        if (!txt || txt.length < 4) continue;
        if (BULLET_NOISE_RE.test(txt)) continue;
        if (!seenBullets[txt]) {
          seenBullets[txt] = true;
          bullets.push(txt);
        }
      }
    }
    collectBulletNodes(qAll('#feature-bullets ul li span.a-list-item, #featurebullets_feature_div ul li span.a-list-item, #feature-bullets .a-list-item'));
    if (bullets.length === 0) {
      collectBulletNodes(qAll('#productFactsDesktop_feature_div ul li, [data-feature-name="featurebullets"] li, [data-testid*="feature-bullet"] li, [data-testid*="about-this-item"] li, #feature-bullets li, [aria-label*="About this item"] li'));
    }
    if (bullets.length === 0) {
      var headings = qAll('h2, h3, h4, strong, span');
      for (var hi2 = 0; hi2 < headings.length; hi2++) {
        var hTxt = cleanText(headings[hi2]);
        if (/^(?:About this item|この商品について|Info zu diesem Artikel|Über diesen Artikel|À propos de cet article)$/i.test(hTxt)) {
          var sib = headings[hi2].nextElementSibling;
          if (sib && typeof sib.querySelectorAll === 'function') {
            collectBulletNodes(sib.querySelectorAll('li'));
          }
          if (bullets.length === 0 && headings[hi2].parentElement && typeof headings[hi2].parentElement.querySelectorAll === 'function') {
            collectBulletNodes(headings[hi2].parentElement.querySelectorAll('li'));
          }
          if (bullets.length > 0) break;
        }
      }
    }
    var descEl =
      qOne('#productDescription') ||
      qOne('#aplus_feature_div .aplus-module-wrapper') ||
      qOne('#aplus');
    var description = '';
    if (descEl) {
      description = String(descEl.innerText || descEl.textContent || '')
        .replace(/\r?\n\s*\r?\n+/g, '\n')
        .trim()
        .slice(0, 4000);
    }
    var priceNodesForDiag = qAll('.a-price, [data-testid*="price"]');
    if (!title && bullets.length === 0) {
      return {
        ok: false,
        reason: 'NO_PRODUCT_CONTENT',
        message: '未能在当前页面定位到标题或五点描述（路径：' + (pathname.slice(0, 42) || '/') + '，h1：' + h1Nodes.length + '，价格元素：' + priceNodesForDiag.length + '）。可能页面仍在加载或处于折叠预览页，可点击左侧「See all details」或改用“预检”手动粘贴。'
      };
    }
    var priceYen = 0;
    var priceAmount = 0;
    var priceEl =
      qOne('#corePriceDisplay_desktop_feature_div .a-price .a-offscreen') ||
      qOne('#corePrice_feature_div .a-price .a-offscreen') ||
      qOne('#priceblock_ourprice') ||
      qOne('#priceblock_dealprice') ||
      qOne('.a-price .a-offscreen');
    if (priceEl) {
      var priceRaw = String(priceEl.textContent || '');
      if (isDecimal) {
        priceAmount = parseDecimalPrice(priceRaw, marketplace);
      } else {
        var pm = priceRaw.replace(/,/g, '').match(/(\d{2,7})/);
        if (pm) priceYen = parseInt(pm[1], 10);
      }
    }
    if ((isDecimal ? priceAmount : priceYen) <= 0) {
      var splitPriceEl = qOne('.a-price');
      if (splitPriceEl && typeof splitPriceEl.querySelector === 'function') {
        var wholeEl = splitPriceEl.querySelector('.a-price-whole');
        var fracEl = splitPriceEl.querySelector('.a-price-fraction');
        var wholeDigits = wholeEl ? String(wholeEl.textContent || '').replace(/[^\d]/g, '') : '';
        var fracDigits = fracEl ? String(fracEl.textContent || '').replace(/[^\d]/g, '').slice(0, 2) : '';
        if (wholeDigits) {
          if (isDecimal) {
            priceAmount = parseFloat(wholeDigits + (fracDigits ? '.' + fracDigits : ''));
          } else {
            priceYen = parseInt(wholeDigits, 10);
          }
        }
      }
    }
    if ((isDecimal ? priceAmount : priceYen) <= 0) {
      var testidPriceEl = qOne('[data-testid*="price"]');
      var tpTxt = (testidPriceEl ? cleanText(testidPriceEl) : '') || pageBodyText;
      if (tpTxt) {
        if (marketplace === 'us') {
          var usPm2 = tpTxt.replace(/,/g, '').match(/\$\s*(\d+(?:\.\d{2})?)/);
          if (usPm2) priceAmount = parseFloat(usPm2[1]);
        } else if (marketplace === 'uk') {
          var ukPm2 = tpTxt.replace(/,/g, '').match(/£\s*(\d+(?:\.\d{2})?)/);
          if (ukPm2) priceAmount = parseFloat(ukPm2[1]);
        } else if (marketplace === 'de' || marketplace === 'fr') {
          var euPm2 = tpTxt.match(/(?:€\s*([\d.\u00a0\s]+,\d{2})|([\d.\u00a0\s]+,\d{2})\s*€)/);
          if (euPm2) priceAmount = parseDecimalPrice(euPm2[1] || euPm2[2], marketplace);
        } else {
          var jpPm2 = tpTxt.replace(/,/g, '').match(/[￥¥]\s*(\d{2,7})/);
          if (jpPm2) priceYen = parseInt(jpPm2[1], 10);
        }
      }
    }
    var couponText = '';
    var couponYen = 0;
    var couponAmount = 0;
    var cCandidates = [];
    var primaryCouponEl = qOne('#promoPriceBlockMessage_feature_div, #promotionMessageInsideBuyBox_feature_div, .couponLabelText');
    if (primaryCouponEl) {
      var pct0 = cleanText(primaryCouponEl);
      if (pct0) cCandidates.push(pct0);
    }
    var couponNodes = qAll('#promoPriceBlockMessage_feature_div, #promotionMessageInsideBuyBox_feature_div, [data-csa-c-type="widget"] .promoPriceBlockMessage, .couponLabelText, [data-testid*="promo"], [class*="promo"], [class*="coupon"]');
    for (var ci = 0; ci < couponNodes.length; ci++) {
      var ct = cleanText(couponNodes[ci]);
      if (ct) cCandidates.push(ct);
    }
    if (pageBodyText) cCandidates.push(pageBodyText);
    var curSym = currency === 'GBP' ? '£' : (currency === 'EUR' ? '€' : '$');
    for (var cj = 0; cj < cCandidates.length; cj++) {
      var cRaw = cCandidates[cj];
      if (isDecimal) {
        var cSaveFlat = cRaw.match(/(?:Redeem\s+)?(?:Save|[EÉ]conomisez|sparen)\s+(?:[$£€]\s*)?(\d+(?:[.,]\d{1,2})?)\s*(?:[$£€])?/i);
        var cFlatAmt = cRaw.match(/(?:[$£€]\s*(\d+(?:[.,]\d{1,2})?)\s*(?:off|coupon|with\s+coupon|sparen|Rabatt|de\s+r[eé]duction)|(\d+(?:[.,]\d{1,2})?)\s*[$£€]\s*(?:sparen|Rabatt|Gutschein|r[eé]duction|de\s+r[eé]duction))/i);
        var cSavePct = cRaw.match(/(?:Redeem\s+)?(?:Save|[EÉ]conomisez)\s+(\d+(?:[.,]\d+)?)\s*%(?!\s*(?:with\s+Subscribe|avec\s+Pr[eé]voyez))/i);
        var cPctDec = cRaw.match(/(\d+(?:[.,]\d+)?)\s*%\s*(?:off|coupon|with\s+coupon|sparen|Rabatt|Gutschein|de\s+r[eé]duction)/i);
        if (cSaveFlat && /[$£€]/.test(cSaveFlat[0])) {
          couponAmount = parseDecimalPrice(cSaveFlat[1], marketplace);
          couponText = curSym + couponAmount.toFixed(2) + ' off promo';
          break;
        } else if (cFlatAmt) {
          couponAmount = parseDecimalPrice(cFlatAmt[1] || cFlatAmt[2], marketplace);
          couponText = curSym + couponAmount.toFixed(2) + ' off promo';
          break;
        } else if ((cSavePct || cPctDec) && priceAmount > 0) {
          var pctMatch = cSavePct || cPctDec;
          var pctVal = parseFloat(String(pctMatch[1]).replace(',', '.'));
          couponAmount = Math.round(priceAmount * (pctVal / 100) * 100) / 100;
          couponText = pctVal + '% off promo';
          break;
        }
      } else {
        var cYen = cRaw.replace(/,/g, '').match(/(\d+)\s*円\s*(?:OFF|オフ|割引|クーポン)/i);
        var cPct = cRaw.match(/(\d+(?:\.\d+)?)\s*%\s*(?:OFF|オフ|割引|クーポン)/i);
        if (cYen) {
          couponYen = parseInt(cYen[1], 10);
          couponText = cYen[1] + '円 OFFクーポン';
          break;
        } else if (cPct && priceYen > 0) {
          couponYen = Math.round(priceYen * (parseFloat(cPct[1]) / 100));
          couponText = cPct[1] + '% OFFクーポン';
          break;
        }
      }
    }
    var pointsYen = 0;
    var snsAmount = 0;
    if (isDecimal) {
      var snsEl = qOne('#snsDetailPagePrice, #regularAccordionRow, #corePriceDisplay_desktop_feature_div');
      if (snsEl && priceAmount > 0) {
        var snsRaw = cleanText(snsEl);
        var snsPct = snsRaw.match(/(?:save\s+(\d+(?:\.\d+)?)\s*%\D{0,16}subscribe\s*&\s*save|subscribe\s*&\s*save\D{0,16}(\d+(?:\.\d+)?)\s*%|spar[-\s]*abo\D{0,16}(\d+(?:[.,]\d+)?)\s*%|(\d+(?:[.,]\d+)?)\s*%\D{0,16}spar[-\s]*abo|pr[eé]voyez\s+et\s+[eé]conomisez\D{0,16}(\d+(?:[.,]\d+)?)\s*%)/i);
        if (snsPct) {
          var snsNum = parseFloat(String(snsPct[1] || snsPct[2] || snsPct[3] || snsPct[4] || snsPct[5]).replace(',', '.'));
          snsAmount = Math.round(priceAmount * (snsNum / 100) * 100) / 100;
        }
      }
    } else {
      var ptEl =
        qOne('.loyalty-points') ||
        qOne('#points_feature_div') ||
        qOne('#corePriceDisplay_desktop_feature_div');
      if (ptEl) {
        var ptRaw = String(ptEl.textContent || '').replace(/,/g, '');
        var ptm = ptRaw.match(/(\d+)\s*(?:pt|ポイント)/i);
        if (ptm) pointsYen = parseInt(ptm[1], 10);
      }
    }
    var netPriceYen = priceYen > 0 ? Math.max(0, priceYen - couponYen - pointsYen) : 0;
    var netPriceAmount = priceAmount > 0 ? Math.max(0, Math.round((priceAmount - couponAmount - snsAmount) * 100) / 100) : 0;
    var listPriceYen = 0;
    var listPriceAmount = 0;
    var listPriceEl =
      qOne('#corePriceDisplay_desktop_feature_div .basisPrice .a-offscreen') ||
      qOne('.basisPrice .a-offscreen') ||
      qOne('[data-a-strike="true"] .a-offscreen') ||
      qOne('#corePriceDisplay_desktop_feature_div .a-text-price .a-offscreen') ||
      qOne('#priceblock_listprice');
    if (listPriceEl) {
      var lpRaw = String(listPriceEl.textContent || '');
      if (isDecimal) {
        listPriceAmount = parseDecimalPrice(lpRaw, marketplace);
      } else {
        var lpm = lpRaw.replace(/,/g, '').match(/(\d{2,7})/);
        if (lpm) listPriceYen = parseInt(lpm[1], 10);
      }
    }
    var discountPct = 0;
    var discEl = qOne('#corePriceDisplay_desktop_feature_div .savingsPercentage, .reinventPriceSavingsPercentageMargin, .savingsPercentage');
    if (discEl) {
      var dm = cleanText(discEl).match(/-?\s*(\d{1,2})\s*%/);
      if (dm) discountPct = parseInt(dm[1], 10);
    }
    if (!discountPct) {
      if (isDecimal && listPriceAmount > priceAmount && priceAmount > 0) {
        discountPct = Math.round((1 - priceAmount / listPriceAmount) * 100);
      } else if (!isDecimal && listPriceYen > priceYen && priceYen > 0) {
        discountPct = Math.round((1 - priceYen / listPriceYen) * 100);
      }
    }
    if (discountPct < 0 || discountPct > 99) discountPct = 0;
    var dealBadge = '';
    var dealEl = qOne('#dealBadge_feature_div .dealBadgeTextColor, #dealBadge_feature_div, [data-testid*="deal-badge"], #climatePledgeFriendlyBadge, .dealBadgeTextColor');
    if (dealEl) {
      var dbRaw = cleanText(dealEl);
      var dbMatch = dbRaw.match(/(?:Limited\s+time\s+deal|Lightning\s+Deal|Prime\s+(?:Big\s+)?Deal|Top\s+Deal|タイムセール|プライム限定セール|Befristetes\s+Angebot|Blitzangebot|Offre\s+[àa]\s+dur[ée]e\s+limit[ée]e|Vente\s+flash|Climate\s+Pledge\s+Friendly)/i);
      dealBadge = dbMatch ? dbMatch[0] : (dbRaw.length <= 36 ? dbRaw : '');
    }
    var categoryPath = '';
    var bcNodes = qAll('#wayfinding-breadcrumbs_feature_div ul li a');
    if (bcNodes && bcNodes.length > 0) {
      var bcParts = [];
      var seenBc = Object.create(null);
      for (var bci = 0; bci < bcNodes.length; bci++) {
        var bct = cleanText(bcNodes[bci]);
        if (bct && !seenBc[bct]) {
          seenBc[bct] = true;
          bcParts.push(bct);
        }
      }
      categoryPath = bcParts.slice(0, 6).join(' > ');
    }
    var rating = null;
    var ratingEl = qOne('#acrPopover span.a-icon-alt, [data-hook="rating-out-of-text"], [aria-label*="out of 5"], [aria-label*="5つ星のうち"]');
    if (ratingEl) {
      var rSrc = cleanText(ratingEl) || (ratingEl.getAttribute ? String(ratingEl.getAttribute('aria-label') || '') : '');
      var rm = rSrc.match(/(\d+(?:\.\d+)?)\s*(?:つ|\/|\s*out)/i);
      if (rm) rating = parseFloat(rm[1]);
    }
    var reviewCount = null;
    var rcEl = qOne('#acrCustomerReviewText, [data-hook="total-review-count"]');
    if (rcEl) {
      var rcm = String(rcEl.textContent || '').replace(/,/g, '').match(/(\d+)/);
      if (rcm) reviewCount = parseInt(rcm[1], 10);
    }
    if ((rating === null || reviewCount === null) && pageBodyText) {
      var pairMatch = pageBodyText.match(/\b([1-5](?:\.\d)?)\s*(?:out of 5(?:\s*stars?)?|stars?)?\s*\(\s*([\d,]+)\s*\)/i);
      if (pairMatch) {
        if (rating === null) rating = parseFloat(pairMatch[1]);
        if (reviewCount === null) reviewCount = parseInt(pairMatch[2].replace(/,/g, ''), 10);
      }
    }
    var starBreakdown = {};
    var starFoundCount = 0;
    var histRows = qAll('#histogramTable tr, ul#histogramTable li, [data-hook="histogram-table"] tr, #cm_cr_dp_d_rating_histogram li');
    for (var hri = 0; hri < histRows.length; hri++) {
      var hRow = histRows[hri];
      var hAria = (hRow.getAttribute && hRow.getAttribute('aria-label')) || '';
      var hInnerA = hRow.querySelector ? hRow.querySelector('a') : null;
      var hInnerAria = (hInnerA && hInnerA.getAttribute && hInnerA.getAttribute('aria-label')) || '';
      var hTxt = (hAria + ' ' + hInnerAria + ' ' + cleanText(hRow)).replace(/\s+/g, ' ').trim();
      var smStar = hTxt.match(/(?:星\s*([1-5])\s*つ|([1-5])\s*(?:stars?|Sterne|[ée]toiles?))/i);
      var smPct = hTxt.match(/(\d{1,3})\s*%/);
      if (smStar && smPct) {
        var sKey = smStar[1] || smStar[2];
        var sPct = parseInt(smPct[1], 10);
        if (sPct >= 0 && sPct <= 100 && starBreakdown[sKey] === undefined) {
          starBreakdown[sKey] = sPct;
          starFoundCount += 1;
        }
      }
    }
    var negReviewPct = null;
    if (starFoundCount > 0) {
      negReviewPct = (starBreakdown['3'] || 0) + (starBreakdown['2'] || 0) + (starBreakdown['1'] || 0);
      if (negReviewPct > 100) negReviewPct = 100;
    }
    var revNodes = qAll('[data-hook="review-body"] span, .review-text-content span');
    var visibleReviews = [];
    var seenRev = Object.create(null);
    for (var r = 0; r < revNodes.length && visibleReviews.length < 15; r++) {
      var rvTxt = cleanText(revNodes[r]);
      if (!rvTxt || rvTxt.length < 10) continue;
      if (!seenRev[rvTxt]) {
        seenRev[rvTxt] = true;
        visibleReviews.push(rvTxt.slice(0, 400));
      }
    }
    function upgradeAmazonImageHd(url) {
      if (!url) return '';
      var u = String(url).trim();
      if (!/^https?:\/\//i.test(u)) return '';
      if (/transparent-pixel|grey-pixel|play-icon|sprite|overlay|video/i.test(u)) return '';
      if (/media-amazon\.com\/images\/I\//i.test(u)) {
        return u.replace(/\._[A-Z0-9,_\-]+\.(\w{3,4})$/i, '._AC_SL1200_.$1');
      }
      return u;
    }
    var brandEl = qOne('#bylineInfo, tr.po-brand .po-break-word, [data-testid*="brand"], a[href*="/stores/"]');
    var brand = cleanText(brandEl)
      .replace(/^(?:ブランド\s*[:：]|Brand\s*[:：])\s*/i, '')
      .replace(/のストアを表示$/i, '')
      .replace(/^Visit the\s+|\s+Store$/gi, '')
      .trim();
    var monthlySalesBadge = '';
    var salesEl = qOne('#social-proofing-faceout-title-tk_bought, .social-proofing-faceout-title-text');
    if (salesEl) {
      monthlySalesBadge = cleanText(salesEl);
    } else if (pageBodyText) {
      var sm = pageBodyText.match(/過去1か月で[^。]{1,24}購入されました|[\d,.]+K?\+?\s*bought in past (?:month|week)|[\d.,]+\s*(?:Tsd\.?|K)?\+?\s*Mal im letzten Monat gekauft|[\d\s.,]+K?\+?\s*achet[eé]s? au cours du mois dernier/i);
      if (sm) monthlySalesBadge = sm[0].replace(/\s+/g, ' ').trim();
    }
    var badges = [];
    var badgeBlob = '';
    var badgeNodes = qAll('[class*="badge"], [data-testid*="badge"]');
    for (var bdi = 0; bdi < badgeNodes.length; bdi++) {
      badgeBlob += ' ' + cleanText(badgeNodes[bdi]);
    }
    if (qOne('.p13n-best-seller-badge, #zeitgeistBadge_feature_div .zg-badge-text') || /\bBest\s*Seller\b|N[°o]\s*1\s+des\s+ventes|ベストセラー/i.test(badgeBlob)) {
      badges.push(marketplace === 'jp' ? 'ベストセラー' : 'Best Seller');
    }
    if (qOne('#acBadge_feature_div .ac-badge-rectangle, #acBadge_feature_div .a-badge-text') || /Amazon'?s\s+Choice/i.test(badgeBlob)) {
      badges.push("Amazon's Choice");
    }
    if (qOne('#primePopover, .a-icon-prime, #bbop-sbbop-container')) badges.push('Prime');
    var sellerName = '';
    var sellerTriggerEl = qOne('#sellerProfileTriggerId');
    if (sellerTriggerEl) {
      sellerName = cleanText(sellerTriggerEl).slice(0, 60);
    }
    var shipContainerEl = qOne('#tabular-buybox, #merchant-info, #fulfillerInfoFeature_feature_div, #offer-display-feature-text-message');
    var shipText = cleanText(shipContainerEl);
    var buyboxAllText = shipText + ' ' + cleanText(qOne('#offer-display-feature-text-message, #merchantInfoFeature_feature_div'));
    if (!sellerName) {
      var soldByNode = qOne('[tabular-attribute-name*="Sold by" i] .tabular-buybox-text, [tabular-attribute-name*="販売元"] .tabular-buybox-text, [tabular-attribute-name*="Verkäufer" i] .tabular-buybox-text, [tabular-attribute-name*="Vendu par" i] .tabular-buybox-text');
      if (soldByNode) sellerName = cleanText(soldByNode).slice(0, 60);
    }
    if (!sellerName && buyboxAllText) {
      var sbM = buyboxAllText.match(/(?:Sold\s+by|販売元|Verkäufer|Vendu\s+par)\s*[:：]?\s*([^.\n]{2,50}?)(?:\s*(?:Ships|出荷元|Versand|Expédié|and\s+fulfilled|Fulfilled|$))/i);
      if (sbM && sbM[1]) sellerName = sbM[1].trim().slice(0, 60);
    }
    var shippedByAmz = /Amazon(?:\.com|\.co\.jp|\.co\.uk|\.de|\.fr)?\s*が発送|出荷元\s*Amazon|Amazon\s*発送|Ships?\s+from\s+Amazon|Fulfilled\s+by\s+Amazon|Versand\s+durch\s+Amazon|Exp[eé]di[eé]\s+par\s+Amazon/i.test(buyboxAllText);
    var soldByAmz = /(?:Sold\s+by|販売元|Verkäufer|Vendu\s+par)\s*[:：]?\s*Amazon(?:\.com|\.co\.jp|\.co\.uk|\.de|\.fr|\s+EU)?\b/i.test(buyboxAllText) || /^Amazon(?:\.com|\.co\.jp|\.co\.uk|\.de|\.fr|\s+EU)?$/i.test(sellerName);
    var fulfillmentType = '';
    if (shippedByAmz && soldByAmz) {
      fulfillmentType = 'Amazon自营 (1P)';
      if (badges.indexOf('FBA') === -1) badges.push('FBA');
    } else if (shippedByAmz) {
      fulfillmentType = 'FBA';
      if (badges.indexOf('FBA') === -1) badges.push('FBA');
    } else if (sellerName || shipText) {
      fulfillmentType = 'FBM';
    }
    var stockStatus = '';
    var availEl = qOne('#availability span, #availability, #outOfStock');
    if (availEl) {
      stockStatus = cleanText(availEl).replace(/\s+/g, ' ').trim().slice(0, 60);
    }
    var deliveryNote = '';
    var delivEl = qOne('#mir-layout-DELIVERY_BLOCK-slot-PRIMARY_DELIVERY_MESSAGE_LARGE, #deliveryBlockMessage');
    if (delivEl) {
      deliveryNote = cleanText(delivEl).replace(/\s+/g, ' ').trim().slice(0, 80);
    }
    var specs = {};
    var specCount = 0;
    var bsrText = '';
    var bsrMain = '';
    var bsrSub = '';
    var bsrList = [];
    var seenBsr = Object.create(null);
    var firstAvailable = '';
    function recordBsrChunk(rawChunk) {
      var cleaned = String(rawChunk || '')
        .replace(/\([^)]*(?:See\s+Top\s+100|売れ筋ランキングを見る|Siehe\s+Top\s+100|Voir\s+les\s+100)[^)]*\)/gi, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 72);
      if (cleaned && !seenBsr[cleaned] && bsrList.length < 3) {
        seenBsr[cleaned] = true;
        bsrList.push(cleaned);
      }
    }
    var specRows = qAll(
      '#productOverview_feature_div tr, #productDetails_techSpec_section_1 tr, #productDetails_techSpec_section_2 tr, #productDetails_detailBullets_sections1 tr, #productDetails_db_sections tr, #detailBullets_feature_div li, #detailBulletsWrapper_feature_div li, #SalesRank'
    );
    for (var sr = 0; sr < specRows.length; sr++) {
      var rowEl = specRows[sr];
      var th = rowEl.querySelector ? rowEl.querySelector('th, td:first-child, .a-text-bold') : null;
      var td = rowEl.querySelector ? rowEl.querySelector('td:last-child, td.a-span9, span:last-child') : null;
      var fullRowTxt = cleanText(rowEl);
      if (!firstAvailable) {
        var fam = fullRowTxt.match(/取り扱い開始日\D{0,8}(\d{4}\/\d{1,2}\/\d{1,2})/);
        var famUs = fullRowTxt.match(/Date\s+First\s+Available\D{0,8}([A-Za-z]+\s+\d{1,2},?\s+\d{4})/i);
        var famUk = fullRowTxt.match(/Date\s+First\s+Available\D{0,8}(\d{1,2}\s+[A-Za-z]+\s+\d{4})/i);
        var famDe = fullRowTxt.match(/Im\s+Angebot\s+von\s+Amazon\.de\s+seit\D{0,10}(\d{1,2}\.\s*[A-Za-zäöüÄÖÜ]+\s+\d{4}|\d{1,2}\.\d{1,2}\.\d{4})/i);
        var famFr = fullRowTxt.match(/Date\s+de\s+mise\s+en\s+ligne\s+sur\s+Amazon\.fr\D{0,10}(\d{1,2}\s+[A-Za-zàâçéèêëîïôûùüÿ]+\s+\d{4}|\d{1,2}\/\d{1,2}\/\d{4})/i);
        if (fam) firstAvailable = fam[1];
        else if (famUs) firstAvailable = famUs[1];
        else if (famUk) firstAvailable = famUk[1];
        else if (famDe) firstAvailable = famDe[1];
        else if (famFr) firstAvailable = famFr[1];
      }
      if (/売れ筋ランキング|Best\s*Sellers\s*Rank|Bestseller-Rang|Classement\s+des\s+meilleures\s+ventes|\d[\d,]*位|#\d[\d,]*\s+in\s+|Nr\.?\s*[\d.]+\s+in\s+/i.test(fullRowTxt)) {
        var bsrRe = /(?:#[\d,]+\s+in\s+[^(\n#]{2,55}|[\d,]+位\s*[-ー–]?\s*[^(\n]{2,55}|Nr\.?\s*[\d.]+\s+in\s+[^(\n]{2,55}|[\d\s.]+\s+en\s+[^(\n]{2,55})/gi;
        var brm;
        while ((brm = bsrRe.exec(fullRowTxt)) !== null) {
          recordBsrChunk(brm[0]);
        }
        if (bsrList.length === 0 && /売れ筋ランキング|Best\s*Sellers\s*Rank|Bestseller-Rang|Classement\s+des\s+meilleures\s+ventes/i.test(fullRowTxt)) {
          recordBsrChunk(fullRowTxt.replace(/^(?:Amazon\s*売れ筋ランキング|Best\s*Sellers\s*Rank|Amazon\s*Bestseller-Rang|Classement\s+des\s+meilleures\s+ventes\s+d'Amazon)\s*[:：]?\s*/i, ''));
        }
      }
      if (th && td && th !== td && specCount < 24) {
        var sk = cleanText(th).replace(/[:：\u200f\u200e]+/g, '').trim();
        var sv = cleanText(td).replace(/[\u200f\u200e]+/g, '').trim();
        if (sk && sv && sk.length <= 32 && sv.length <= 140 && !/ランキング|カスタマーレビュー|Best\s*Sellers\s*Rank|Bestseller-Rang|Classement\s+des\s+meilleures|Customer\s*Reviews|ASIN/i.test(sk)) {
          if (specs[sk] === undefined) {
            specs[sk] = sv;
            specCount += 1;
          }
        }
      }
    }
    if (bsrList.length > 0) bsrMain = bsrList[0];
    if (bsrList.length > 1) bsrSub = bsrList[1];
    bsrText = bsrSub ? (bsrMain + ' | ' + bsrSub) : (bsrMain || '');
    var dimensions = '';
    var weight = '';
    var material = '';
    var modelNumber = '';
    var specKeys = Object.keys(specs);
    for (var ski = 0; ski < specKeys.length; ski++) {
      var kName = specKeys[ski];
      var kVal = specs[kName];
      if (!dimensions && /Product\s*Dimensions|Item\s*Dimensions|Package\s*Dimensions|Dimensions|商品サイズ|梱包サイズ|サイズ|寸法|Abmessungen|Produktabmessungen/i.test(kName)) {
        dimensions = kVal;
      }
      if (!weight && /Item\s*Weight|Package\s*Weight|Weight|商品の重量|重量|重さ|Gewicht|Poids/i.test(kName)) {
        weight = kVal;
      }
      if (!material && /Material|材質|素材|Mat[eé]riau/i.test(kName)) {
        material = kVal;
      }
      if (!modelNumber && /Item\s*model\s*number|Model\s*Number|Part\s*Number|型番|品番|モデル番号|Modellnummer|Num[eé]ro\s+du\s+mod[eè]le/i.test(kName)) {
        modelNumber = kVal;
      }
    }
    var swatchNodes = qAll(
      '#twister li[data-defaultasin], #twister-plus-inline-twister li[data-asin], #variation_color_name li, #variation_size_name li, #variation_style_name li'
    );
    var variationCount = swatchNodes ? swatchNodes.length : 0;
    if (variationCount === 0) {
      var ddOpts = qAll('select[name*="dropdown_selected"] option');
      var optCnt = 0;
      for (var doi = 0; doi < ddOpts.length; doi++) {
        var oVal = ddOpts[doi] && ddOpts[doi].getAttribute ? String(ddOpts[doi].getAttribute('value') || '').trim() : '';
        var oTxt = cleanText(ddOpts[doi]);
        if (oVal && oTxt && !/^(?:Select|選択|Auswählen|Sélectionner)/i.test(oTxt)) optCnt += 1;
      }
      variationCount = optCnt;
    }
    var varTypeParts = [];
    var dimContainers = [
      { sel: '#variation_color_name', fallbackLbl: 'Color' },
      { sel: '#variation_size_name', fallbackLbl: 'Size' },
      { sel: '#variation_style_name', fallbackLbl: 'Style' }
    ];
    for (var dci = 0; dci < dimContainers.length; dci++) {
      var dBox = qOne(dimContainers[dci].sel);
      if (dBox && dBox.querySelectorAll) {
        var dLis = dBox.querySelectorAll('li');
        if (dLis && dLis.length > 0) {
          var dLblEl = dBox.querySelector('.a-form-label');
          var dLbl = cleanText(dLblEl).replace(/[:：].*$/, '').trim() || dimContainers[dci].fallbackLbl;
          varTypeParts.push(dLbl + '(' + dLis.length + ')');
        }
      }
    }
    if (varTypeParts.length === 0) {
      var inlineHeadings = qAll('.twister-plus-inline-twister-dim-heading');
      for (var ihi = 0; ihi < inlineHeadings.length; ihi++) {
        var ihTxt = cleanText(inlineHeadings[ihi]).replace(/[:：].*$/, '').trim();
        if (ihTxt) varTypeParts.push(ihTxt);
      }
    }
    var variationTypes = varTypeParts.slice(0, 4).join(' / ');
    var selVarParts = [];
    var selVarNodes = qAll('#variation_color_name .selection, #variation_size_name .selection, #variation_style_name .selection, .inline-twister-dim-title-value');
    for (var svi = 0; svi < selVarNodes.length; svi++) {
      var svTxt = cleanText(selVarNodes[svi]);
      if (svTxt && selVarParts.indexOf(svTxt) === -1) selVarParts.push(svTxt);
    }
    var selectedVariant = selVarParts.slice(0, 4).join(' / ');
    var images = [];
    var seenImgs = Object.create(null);
    function pushImg(targetArr, rawUrl, limit) {
      if (targetArr.length >= limit) return;
      var hd = upgradeAmazonImageHd(rawUrl);
      if (!hd || seenImgs[hd]) return;
      seenImgs[hd] = true;
      targetArr.push(hd);
    }
    var mainImgEl = qOne('#imgTagWrapperId img, #landingImage');
    if (mainImgEl) {
      pushImg(images, (mainImgEl.getAttribute && mainImgEl.getAttribute('data-old-hires')) || mainImgEl.src, 9);
      if (mainImgEl.getAttribute) {
        var dyn = mainImgEl.getAttribute('data-a-dynamic-image') || '';
        if (dyn && dyn.charAt(0) === '{') {
          try {
            Object.keys(JSON.parse(dyn)).forEach(function (u) { pushImg(images, u, 9); });
          } catch (_e) {}
        }
      }
    }
    var altImgNodes = qAll('#altImages li.item img, #altImages .imageThumbnail img');
    for (var ai = 0; ai < altImgNodes.length; ai++) {
      pushImg(images, (altImgNodes[ai].getAttribute && altImgNodes[ai].getAttribute('src')) || altImgNodes[ai].src, 9);
    }
    if (images.length === 0) {
      var fallbackImgs = qAll('img[src*="media-amazon.com/images/I/"]');
      for (var fii = 0; fii < fallbackImgs.length && images.length < 9; fii++) {
        pushImg(images, (fallbackImgs[fii].getAttribute && fallbackImgs[fii].getAttribute('src')) || fallbackImgs[fii].src, 9);
      }
    }
    var aplusImages = [];
    var apNodes = qAll('#aplus img, #aplus_feature_div img');
    for (var ap = 0; ap < apNodes.length; ap++) {
      var apNode = apNodes[ap];
      var apSrc = (apNode.getAttribute && (apNode.getAttribute('data-src') || apNode.getAttribute('src'))) || apNode.src || '';
      pushImg(aplusImages, apSrc, 6);
    }
    var bsNode = qOne('#aplusBrandStory_feature_div .apm-brand-story-card, #aplusBrandStory_feature_div img, #aplusBrandStory_feature_div');
    var hasBrandStory = false;
    if (bsNode) {
      var bsTag = String(bsNode.tagName || '').toLowerCase();
      hasBrandStory = bsTag === 'img' || cleanText(bsNode).length > 10 || Boolean(bsNode.querySelector && bsNode.querySelector('img, .apm-brand-story-card'));
    }
    var aplusType = '无 A+';
    if (qOne('.aplus-v2 .premium-aplus-module, [class*="premium-aplus-module"], #aplus_feature_div .aplus-carousel-container')) {
      aplusType = '高级 A+ (Premium)';
    } else if (aplusImages.length > 0 || qOne('#aplus_feature_div .aplus-module-wrapper, #aplus .aplus-module')) {
      aplusType = '基础 A+';
    }
    var customersSay = '';
    var csEl = qOne('#product-summary p[data-testid="product-summary-text"], [data-hook="cr-insights-widget-summary"] p, #product-summary .a-spacing-small span, [data-testid*="customer-says"] p');
    if (csEl) {
      customersSay = cleanText(csEl).slice(0, 320);
    }
    var csAspects = qAll('[data-hook="cr-insights-aspect-link"], [data-testid*="aspect-button"]');
    if (csAspects && csAspects.length > 0) {
      var aspectList = [];
      for (var csi = 0; csi < csAspects.length && aspectList.length < 6; csi++) {
        var atxt = cleanText(csAspects[csi]);
        if (atxt && atxt.length <= 28 && aspectList.indexOf(atxt) === -1) aspectList.push(atxt);
      }
      if (aspectList.length > 0) {
        customersSay = (customersSay ? customersSay + ' ' : '') + '[标签: ' + aspectList.join(' / ') + ']';
      }
    }
    var videos = [];
    var videoKeyIdx = Object.create(null);
    function safeHttpsUrl(u) {
      var s = String(u || '').replace(/\\\//g, '/').trim();
      return /^https:\/\//i.test(s) ? s : '';
    }
    function formatVideoDuration(rawDur) {
      if (rawDur === undefined || rawDur === null || rawDur === '') return '';
      if (typeof rawDur === 'string' && /^\d+:\d{2}$/.test(rawDur.trim())) return rawDur.trim();
      var sec = parseInt(String(rawDur), 10);
      if (isNaN(sec) || sec <= 0 || sec > 36000) return '';
      var m = Math.floor(sec / 60);
      var s = sec % 60;
      return m + ':' + (s < 10 ? '0' : '') + s;
    }
    function inferVideoFormat(url) {
      if (/\.mp4(?:\?|$)/i.test(url)) return 'mp4';
      if (/\.m3u8(?:\?|$)/i.test(url)) return 'm3u8';
      return 'page';
    }
    function normalizeVideoKey(url, poster, fmt) {
      if (fmt === 'page') return 'page|' + (poster || '').split('?')[0];
      return String(url || '').split('?')[0].replace(/\.(?:mp4|m3u8)$/i, '');
    }
    function pushVideo(item) {
      if (!item) return;
      var url = safeHttpsUrl(item.url);
      var poster = safeHttpsUrl(item.poster);
      if (!url && !poster) return;
      var fmt = url ? inferVideoFormat(url) : 'page';
      if (!url) url = safeHttpsUrl(window.location.href);
      var key = normalizeVideoKey(url, poster, fmt);
      if (!key) return;
      var cleanTitle = String(item.title || '').replace(/\s+/g, ' ').trim().slice(0, 120);
      var dur = formatVideoDuration(item.duration);
      var srcType = item.source === 'main' ? 'main' : 'related';
      var existingIdx = videoKeyIdx[key];
      if (typeof existingIdx === 'number') {
        var cur = videos[existingIdx];
        if (fmt === 'mp4' && cur.format !== 'mp4') {
          cur.url = url;
          cur.format = 'mp4';
        }
        if (!cur.poster && poster) cur.poster = poster;
        if (!cur.title && cleanTitle) cur.title = cleanTitle;
        if (!cur.duration && dur) cur.duration = dur;
        if (srcType === 'main') cur.source = 'main';
        return;
      }
      if (videos.length >= 16) return;
      videoKeyIdx[key] = videos.length;
      videos.push({
        url: url,
        poster: poster,
        title: cleanTitle,
        duration: dur,
        format: fmt,
        source: srcType
      });
    }
    var scriptNodes = qAll('script');
    var vseUrlRe = /https?:\\?\/\\?\/m\.media-amazon\.com\\?\/images\\?\/S\\?\/vse-vms-transcoding-artifact[^"'\\\s]+\.(?:mp4|m3u8)(?:\?[^"'\\\s]*)?/gi;
    for (var sci = 0; sci < scriptNodes.length; sci++) {
      var sc = scriptNodes[sci];
      if (sc && sc.getAttribute && sc.getAttribute('src')) continue;
      var stxt = String((sc && sc.textContent) || '');
      if (!stxt || stxt.length > 350000) continue;
      if (stxt.indexOf('vse-vms') === -1 && stxt.indexOf('.mp4') === -1 && stxt.indexOf('.m3u8') === -1 && stxt.indexOf('"videos"') === -1) continue;
      var vArrRe = /"videos"\s*:\s*(\[[\s\S]*?\])/g;
      var vam;
      while ((vam = vArrRe.exec(stxt)) !== null) {
        try {
          var parsedVideos = JSON.parse(vam[1]);
          if (Array.isArray(parsedVideos)) {
            for (var pvi = 0; pvi < parsedVideos.length; pvi++) {
              var pv = parsedVideos[pvi];
              if (!pv || typeof pv !== 'object') continue;
              var pvUrl = pv.mp4Url || pv.url || pv.videoUrl || pv.hlsUrl || '';
              var pvPoster = pv.thumbUrl || pv.slateUrl || pv.poster || '';
              var pvSrc = (pv.isHeroVideo || pv.groupType === 'IB_G1') ? 'main' : 'related';
              pushVideo({
                url: pvUrl,
                poster: pvPoster,
                title: pv.title || pv.videoTitle || '',
                duration: pv.durationSeconds !== undefined ? pv.durationSeconds : pv.duration,
                source: pvSrc
              });
            }
          }
        } catch (_je) {}
      }
      vseUrlRe.lastIndex = 0;
      var vm2;
      while ((vm2 = vseUrlRe.exec(stxt)) !== null) {
        var rawVUrl = vm2[0].replace(/\\\//g, '/');
        var winStart = Math.max(0, vm2.index - 400);
        var winEnd = Math.min(stxt.length, vm2.index + vm2[0].length + 400);
        var winTxt = stxt.slice(winStart, winEnd);
        var tm = winTxt.match(/"(?:title|videoTitle)"\s*:\s*"([^"]{1,120})"/i);
        var pm = winTxt.match(/"(?:thumbUrl|slateUrl|poster)"\s*:\s*"(https?:\\?\/\\?\/[^"]+)"/i);
        var dm = winTxt.match(/"(?:durationSeconds|duration)"\s*:\s*"?(\d{1,5})"?/i);
        var isMain = /"isHeroVideo"\s*:\s*true|"groupType"\s*:\s*"IB_G1"/i.test(winTxt);
        pushVideo({
          url: rawVUrl,
          poster: pm ? pm[1].replace(/\\\//g, '/') : '',
          title: tm ? tm[1] : '',
          duration: dm ? dm[1] : '',
          source: isMain ? 'main' : 'related'
        });
      }
    }
    var videoDomNodes = qAll('video, video source');
    for (var vdi = 0; vdi < videoDomNodes.length; vdi++) {
      var vdn = videoDomNodes[vdi];
      var vdUrl = (vdn.getAttribute && (vdn.getAttribute('src') || vdn.getAttribute('data-src'))) || vdn.currentSrc || vdn.src || '';
      var vdPoster = (vdn.getAttribute && vdn.getAttribute('poster')) || '';
      if (!vdPoster && vdn.parentElement && vdn.parentElement.getAttribute) {
        vdPoster = vdn.parentElement.getAttribute('poster') || '';
      }
      if (/^https:\/\//i.test(String(vdUrl || ''))) {
        pushVideo({ url: vdUrl, poster: vdPoster, title: (vdn.getAttribute && vdn.getAttribute('title')) || '', source: 'main' });
      }
    }
    var vseCards = qAll('[data-video-url], .vse-video-card, li.videoThumbnail, [data-csa-c-item-type="video"]');
    for (var vci = 0; vci < vseCards.length; vci++) {
      var vc = vseCards[vci];
      var vcUrl = (vc.getAttribute && (vc.getAttribute('data-video-url') || vc.getAttribute('data-video-src'))) || '';
      var vcPoster = (vc.getAttribute && vc.getAttribute('data-slate-url')) || '';
      if (!vcPoster && vc.querySelector) {
        var vcImg = vc.querySelector('img');
        if (vcImg) vcPoster = (vcImg.getAttribute && vcImg.getAttribute('src')) || vcImg.src || '';
      }
      var vcTitle = (vc.getAttribute && vc.getAttribute('data-title')) || '';
      if (!vcTitle && vc.querySelector) {
        var vctEl = vc.querySelector('.vse-video-title-text, [class*="video-title"]');
        if (vctEl) vcTitle = cleanText(vctEl);
      }
      var vcDur = (vc.getAttribute && vc.getAttribute('data-duration')) || '';
      if (!vcDur && vc.querySelector) {
        var vcdEl = vc.querySelector('.vse-video-duration, [class*="duration"]');
        if (vcdEl) vcDur = cleanText(vcdEl);
      }
      var vcCls = String(vc.className || '');
      var isGalleryThumb = /videoThumbnail/i.test(vcCls);
      if (vcUrl || (isGalleryThumb && vcPoster)) {
        pushVideo({
          url: vcUrl,
          poster: vcPoster,
          title: vcTitle,
          duration: vcDur,
          source: isGalleryThumb ? 'main' : 'related'
        });
      }
    }
    videos.sort(function (a, b) {
      if (a.source === b.source) return 0;
      return a.source === 'main' ? -1 : 1;
    });
    if (videos.length > 8) videos = videos.slice(0, 8);
    return {
      ok: true,
      data: {
        marketplace: marketplace,
        currency: currency,
        asin: asin,
        brand: brand,
        sourceUrl: window.location.href,
        title: title,
        highlights: highlights,
        bullets: bullets,
        description: description,
        searchTerms: '',
        priceYen: priceYen,
        listPriceYen: listPriceYen,
        couponText: couponText,
        couponYen: couponYen,
        pointsYen: pointsYen,
        netPriceYen: netPriceYen,
        priceAmount: priceAmount,
        listPriceAmount: listPriceAmount,
        discountPct: discountPct,
        dealBadge: dealBadge,
        couponAmount: couponAmount,
        snsAmount: snsAmount,
        netPriceAmount: netPriceAmount,
        rating: rating,
        reviewCount: reviewCount,
        starBreakdown: starBreakdown,
        negReviewPct: negReviewPct,
        monthlySalesBadge: monthlySalesBadge,
        categoryPath: categoryPath,
        bsrText: bsrText,
        bsrMain: bsrMain,
        bsrSub: bsrSub,
        firstAvailable: firstAvailable,
        badges: badges,
        sellerName: sellerName,
        fulfillmentType: fulfillmentType,
        stockStatus: stockStatus,
        deliveryNote: deliveryNote,
        variationCount: variationCount,
        variationTypes: variationTypes,
        selectedVariant: selectedVariant,
        dimensions: dimensions,
        weight: weight,
        material: material,
        modelNumber: modelNumber,
        specs: specs,
        images: images,
        aplusImages: aplusImages,
        aplusType: aplusType,
        hasBrandStory: hasBrandStory,
        customersSay: customersSay,
        videos: videos,
        videoCount: videos.length,
        visibleReviews: visibleReviews,
        compactViewNoBullets: bullets.length === 0
      }
    };
  }
  function extractAmazonJpReviews() {
    var STOREFRONT_RE = /^(www\.)?amazon\.(?:co\.jp|com|co\.uk|de|fr)$/i;
    function detectMarketplace(h) {
      var host = String(h || '').toLowerCase();
      if (/amazon\.com$/i.test(host)) return 'us';
      if (/amazon\.co\.uk$/i.test(host)) return 'uk';
      if (/amazon\.de$/i.test(host)) return 'de';
      if (/amazon\.fr$/i.test(host)) return 'fr';
      return 'jp';
    }
    var DOMAIN_MAP = {
      us: 'Amazon.com',
      jp: 'Amazon.co.jp',
      uk: 'Amazon.co.uk',
      de: 'Amazon.de',
      fr: 'Amazon.fr'
    };
    var hostname = String(window.location.hostname || '').toLowerCase();
    var pathname = String(window.location.pathname || '');
    if (/sellercentral/i.test(hostname)) {
      return {
        ok: false,
        reason: 'BLOCKED_SELLER_CENTRAL',
        message: '安全策略已拦截：本插件绝不读取任何亚马逊卖家后台 (Seller Central) 页面。请仅在普通浏览器的公开前台商品页或评论页使用。'
      };
    }
    if (!STOREFRONT_RE.test(hostname)) {
      return {
        ok: false,
        reason: 'NOT_AMAZON_JP',
        message: '当前页面不是受支持的亚马逊公开前台页面（支持 US / JP / UK / DE / FR）。请打开商品详情页 (/dp/ASIN) 或评论页 (/product-reviews/ASIN) 后点击采集。'
      };
    }
    var marketplace = detectMarketplace(hostname);
    function clean(str) {
      return String(str || '').replace(/\s+/g, ' ').trim();
    }
    function simpleHash(str) {
      var h = 0;
      for (var i = 0; i < str.length; i++) {
        h = ((h << 5) - h) + str.charCodeAt(i);
        h = h & h;
      }
      return 'H' + Math.abs(h).toString(36);
    }
    if (/\/ap\/signin/i.test(pathname) || document.querySelector('form[name="signIn"]')) {
      var domainLabel = DOMAIN_MAP[marketplace] || 'Amazon';
      return {
        ok: false,
        reason: 'SIGNIN_REQUIRED',
        message: '检测到亚马逊登录页：' + domainLabel + ' 评论页需要登录普通买家号才能查看。请在日常选品 Chrome 登录（勿用卖家后台环境）后重试，或直接粘贴评论文本分析。'
      };
    }
    var asinMatch = pathname.match(/\/(?:product-reviews|customer-reviews|reviews|dp|gp\/product)\/([A-Z0-9]{10})/i);
    var asinInput = document.querySelector('#ASIN, input[name="ASIN"], [data-asin]');
    var pageAsin = asinMatch
      ? asinMatch[1].toUpperCase()
      : (asinInput ? String(asinInput.value || asinInput.getAttribute('data-asin') || '').trim().toUpperCase() : '');
    var rawNodes = document.querySelectorAll('[data-hook="review"], li.arp-review-item, li.review, div.review, [id^="customer_review-"]');
    var nodeSet = new Set();
    var nodes = [];
    for (var n = 0; n < rawNodes.length; n++) {
      nodeSet.add(rawNodes[n]);
    }
    for (var k = 0; k < rawNodes.length; k++) {
      var cand = rawNodes[k];
      var isNested = false;
      var p = cand.parentElement;
      while (p) {
        if (nodeSet.has(p)) {
          isNested = true;
          break;
        }
        p = p.parentElement;
      }
      if (!isNested) nodes.push(cand);
    }
    function readBodyText(container) {
      if (!container) return '';
      var source = container;
      if (typeof container.cloneNode === 'function' && typeof container.querySelectorAll === 'function') {
        var cloned = container.cloneNode(true);
        var noise = cloned.querySelectorAll(
          'script, style, noscript, .cr-video-desktop, .video-block, [data-hook="review-video-block"], .immersive-translate-target-wrapper, .immersive-translate-target-inner, [data-immersive-translate-translation-element-mark], [id*="seller-sprite"], [class*="seller-sprite"]'
        );
        for (var j = 0; j < noise.length; j++) {
          if (noise[j].parentNode) noise[j].parentNode.removeChild(noise[j]);
        }
        source = cloned;
      }
      return clean(source.textContent)
        .replace(/(?:続きを読む|もっと読む|Read more|Weiterlesen|Lire la suite)\s*$/i, '')
        .trim();
    }
    var BODY_SELECTORS = [
      '[data-hook="review-collapsed"]',
      '[data-hook="review-body"] .cr-translated-review-content',
      '[data-hook="review-body"] .cr-original-review-content',
      '[data-hook="review-body"]',
      '[data-testid*="review-body"]',
      '[class*="review-body"]',
      '[class*="review-text"]',
      '.review-text-content',
      '.review-text',
      '.a-expander-content',
      '[class*="reviewText"]'
    ];
    var DATE_LINE_RE = /^\d{4}年\d{1,2}月\d{1,2}日に.+レビュー済み|^Reviewed in .+ on /i;
    var HELPFUL_LINE_RE = /(\d[\d,]*)\s*人(?:のお客様)?が.*(?:役に立った|参考になった)|(\d[\d,]*)\s+people found this helpful|One person found this helpful/i;
    var FOOTER_NOISE_RE = /^(?:役に立った|レポート|違反を報告|コメント|Helpful|Report|Share|共有|画像を表示|続きを読む|もっと読む|Read more|\[?\]?)$/i;
    var VARIANT_HINT_RE = /(?:サイズ|色|カラー|スタイル|パターン|容量|数量|サイズ名|Size|Color|Style|Pattern|Edition|Configuration|Flavor|Pack)\s*[:：]/i;
    function extractFromCardLines(card) {
      var rawText = '';
      if (card.innerText && String(card.innerText).trim().length >= 4) {
        rawText = String(card.innerText);
      } else if (card.textContent) {
        rawText = String(card.textContent);
      }
      if (!rawText) return null;
      var lines = rawText
        .split(/\r?\n+/)
        .map(function (l) { return l.replace(/\s+/g, ' ').trim(); })
        .filter(Boolean);
      if (lines.length === 0) return null;
      var dateIdx = -1;
      var date = '';
      var variant = '';
      var verified = false;
      var helpfulVotes = 0;
      var footerIdx = lines.length;
      for (var li = 0; li < lines.length; li++) {
        var ln = lines[li];
        if (dateIdx === -1 && DATE_LINE_RE.test(ln)) {
          dateIdx = li;
          date = ln;
          continue;
        }
        var hm = ln.match(HELPFUL_LINE_RE);
        if (hm) {
          if (hm[1]) helpfulVotes = parseInt(hm[1].replace(/,/g, ''), 10);
          else if (hm[2]) helpfulVotes = parseInt(hm[2].replace(/,/g, ''), 10);
          else helpfulVotes = 1;
          if (li < footerIdx && (dateIdx === -1 || li > dateIdx)) footerIdx = li;
          continue;
        }
        if (FOOTER_NOISE_RE.test(ln) && li > dateIdx && li < footerIdx) {
          footerIdx = li;
          continue;
        }
        if (dateIdx !== -1 && li === dateIdx + 1) {
          if (/Amazonで購入|Verified Purchase/i.test(ln) || VARIANT_HINT_RE.test(ln) || ln.indexOf('|') !== -1) {
            if (/Amazonで購入|Verified Purchase/i.test(ln)) verified = true;
            var cleanedVar = ln
              .replace(/\s*\|\s*(?:Amazonで購入|Verified Purchase)/gi, '')
              .replace(/(?:Amazonで購入|Verified Purchase)\s*\|\s*/gi, '')
              .replace(/(?:Amazonで購入|Verified Purchase)/gi, '')
              .replace(/^\s*\|\s*|\s*\|\s*$/g, '')
              .trim();
            if (cleanedVar) variant = cleanedVar;
          }
        }
      }
      var title = '';
      var bodyStart = 0;
      if (dateIdx !== -1) {
        if (dateIdx >= 1) {
          title = lines[dateIdx - 1]
            .replace(/^(?:5つ星のうち\s*\d+(?:\.\d+)?|\d+(?:\.\d+)?\s*out of 5 stars)\s*/i, '')
            .trim();
        }
        bodyStart = dateIdx + 1;
        if (bodyStart < lines.length) {
          var nextLn = lines[bodyStart];
          if (/Amazonで購入|Verified Purchase/i.test(nextLn) || VARIANT_HINT_RE.test(nextLn) || nextLn === variant) {
            bodyStart += 1;
          }
        }
      }
      var bodyLines = [];
      for (var bi = bodyStart; bi < footerIdx; bi++) {
        var bLn = lines[bi];
        if (!FOOTER_NOISE_RE.test(bLn)) {
          bodyLines.push(bLn);
        }
      }
      return {
        title: title,
        body: clean(bodyLines.join(' ')).replace(/(?:続きを読む|もっと読む|Read more)\s*$/i, '').trim(),
        date: date,
        variant: variant,
        verified: verified,
        helpfulVotes: helpfulVotes
      };
    }
    function extractBestBody(card) {
      var best = '';
      for (var s = 0; s < BODY_SELECTORS.length; s++) {
        var sel = BODY_SELECTORS[s];
        var matchedEls = [];
        if (typeof card.querySelectorAll === 'function') {
          var found = card.querySelectorAll(sel);
          for (var f = 0; f < found.length; f++) matchedEls.push(found[f]);
        } else if (typeof card.querySelector === 'function') {
          var single = card.querySelector(sel);
          if (single) matchedEls.push(single);
        }
        for (var m = 0; m < matchedEls.length; m++) {
          var txt = readBodyText(matchedEls[m]);
          if (txt.length >= 4 && txt.length > best.length) {
            best = txt;
          }
        }
      }
      return best;
    }
    function parseReviewCard(card, fallbackBody) {
      var lineParsed = null;
      var body = fallbackBody || extractBestBody(card);
      if (!body || body.length < 4) {
        lineParsed = extractFromCardLines(card);
        body = lineParsed ? lineParsed.body : '';
      }
      if (!body || body.length < 4) return null;
      var titleEl = card.querySelector('[data-hook="review-title"], .review-title, .review-title-content, [class*="review-title"]');
      var title = '';
      if (titleEl) {
        var bestTitle = '';
        if (typeof titleEl.querySelectorAll === 'function') {
          var tSpans = titleEl.querySelectorAll('span:not(.a-icon-alt)');
          for (var ts = 0; ts < tSpans.length; ts++) {
            var spTxt = clean(tSpans[ts].textContent);
            if (spTxt && spTxt.length > bestTitle.length) {
              bestTitle = spTxt;
            }
          }
        }
        title = (bestTitle || clean(titleEl.textContent))
          .replace(/^(?:5つ星のうち\s*\d+(?:\.\d+)?|\d+(?:\.\d+)?\s*out of 5 stars)\s*/i, '')
          .trim();
      }
      if (!title) {
        if (!lineParsed) lineParsed = extractFromCardLines(card);
        if (lineParsed && lineParsed.title) title = lineParsed.title;
      }
      var rating = 0;
      var starEl = card.querySelector('[data-hook="review-star-rating"] .a-icon-alt, [data-hook="cmps-review-star-rating"] .a-icon-alt, .review-rating .a-icon-alt, .a-icon-alt');
      if (starEl) {
        var sRaw = clean(starEl.textContent);
        var jpMatch = sRaw.match(/5つ星のうち\s*(\d+(?:\.\d+)?)/);
        var enMatch = sRaw.match(/(\d+(?:\.\d+)?)\s*(?:out of 5|つ)/i);
        if (jpMatch) rating = parseFloat(jpMatch[1]);
        else if (enMatch) rating = parseFloat(enMatch[1]);
      }
      if (!rating) {
        var ariaEl = card.querySelector('[aria-label*="5つ星のうち"], [aria-label*="out of 5"], [title*="5つ星のうち"], [title*="out of 5"]');
        if (ariaEl && typeof ariaEl.getAttribute === 'function') {
          var aRaw = String(ariaEl.getAttribute('aria-label') || ariaEl.getAttribute('title') || '');
          var ajp = aRaw.match(/5つ星のうち\s*(\d+(?:\.\d+)?)/);
          var aen = aRaw.match(/(\d+(?:\.\d+)?)\s*(?:out of 5|つ)/i);
          if (ajp) rating = parseFloat(ajp[1]);
          else if (aen) rating = parseFloat(aen[1]);
        }
      }
      if (!rating) {
        var starIcon = card.querySelector('[data-hook="review-star-rating"], [data-hook="cmps-review-star-rating"], i[class*="a-star-"], [class*="a-star-"], .review-rating');
        var starCls = starIcon ? String(starIcon.className || '') : '';
        var clsMatch = starCls.match(/a-star-(?:small-)?(\d)(?:-(\d))?/);
        if (clsMatch) {
          rating = parseFloat(clsMatch[1] + (clsMatch[2] ? '.' + clsMatch[2] : ''));
        }
      }
      var dateEl = card.querySelector('[data-hook="review-date"]');
      var date = clean(dateEl ? dateEl.textContent : '');
      if (!date && lineParsed && lineParsed.date) date = lineParsed.date;
      var varEl = card.querySelector('[data-hook="format-strip"], [data-hook="format-strip-linkless"]');
      var variant = clean(varEl ? varEl.textContent : '');
      if (!variant && lineParsed && lineParsed.variant) variant = lineParsed.variant;
      var vpEl = card.querySelector('[data-hook="avp-badge"], [data-hook="avp-badge-linkless"]');
      var verified = vpEl ? /Amazonで購入|Verified Purchase/i.test(vpEl.textContent || '') : false;
      if (!verified && lineParsed && lineParsed.verified) verified = true;
      var helpfulVotes = 0;
      var hvEl = card.querySelector('[data-hook="helpful-vote-statement"]');
      if (hvEl) {
        var hvRaw = clean(hvEl.textContent).replace(/,/g, '');
        var hvNum = hvRaw.match(/(\d+)\s*人(?:のお客様)?が.*(?:役に立った|参考になった)|(\d+)\s+people found|(\d+)/i);
        if (hvNum) helpfulVotes = parseInt(hvNum[1] || hvNum[2] || hvNum[3], 10);
        else if (/^One person/i.test(hvRaw)) helpfulVotes = 1;
      }
      if (!helpfulVotes && lineParsed && lineParsed.helpfulVotes) {
        helpfulVotes = lineParsed.helpfulVotes;
      }
      var domId = (card.getAttribute && card.getAttribute('id')) || '';
      var cleanedDomId = domId.replace(/^customer_review-/i, '');
      var id = cleanedDomId && /^R[A-Z0-9]{8,}$/i.test(cleanedDomId)
        ? cleanedDomId
        : simpleHash([pageAsin, title, body.slice(0, 80)].join('|'));
      return {
        id: id,
        asin: pageAsin,
        rating: rating || 0,
        title: title,
        body: body.slice(0, 1500),
        date: date,
        variant: variant,
        verified: verified,
        helpfulVotes: helpfulVotes
      };
    }
    var reviews = [];
    var seenIds = Object.create(null);
    for (var i = 0; i < nodes.length; i++) {
      var parsed = parseReviewCard(nodes[i], '');
      if (parsed && !seenIds[parsed.id]) {
        seenIds[parsed.id] = true;
        reviews.push(parsed);
      }
    }
    if (reviews.length === 0) {
      var directBodies = document.querySelectorAll(
        '[data-hook="review-collapsed"], [data-hook="review-body"], .review-text-content, .cr-translated-review-content'
      );
      for (var d = 0; d < directBodies.length; d++) {
        var bNode = directBodies[d];
        var bTxt = readBodyText(bNode);
        if (bTxt.length < 4) continue;
        var hostCard = (typeof bNode.closest === 'function')
          ? (bNode.closest('[data-hook="review"], li.review, div.review, [id^="customer_review-"], li, article') || bNode)
          : bNode;
        var parsed2 = parseReviewCard(hostCard, bTxt);
        if (parsed2 && !seenIds[parsed2.id]) {
          seenIds[parsed2.id] = true;
          reviews.push(parsed2);
        }
      }
    }
    if (reviews.length === 0) {
      var hasMedley = !!document.querySelector('#reviewsMedley, #cm_cr-review_list');
      var isDp = /\/dp\/|\/gp\/product\//i.test(pathname);
      var firstDiag = '';
      if (nodes.length > 0) {
        var fc = nodes[0];
        var fTag = String(fc.tagName || 'NODE').toLowerCase();
        var fCls = String(fc.className || '').trim().split(/\s+/).slice(0, 3).join('.');
        var fLen = clean(fc.textContent || '').length;
        firstDiag = '，首个容器：' + fTag + (fCls ? '.' + fCls : '') + '(' + fLen + '字)';
      }
      var hint = isDp
        ? (marketplace === 'jp'
          ? '若在商品详情页 (/dp/)，请先向下滚动到页面底部评论区等评论加载出来，或点进「すべてのレビューを見る」(/product-reviews/) 后再点采集。'
          : (marketplace === 'de'
            ? '若在商品详情页 (/dp/)，请先向下滚动到底部评论区，或点进「Alle Rezensionen anzeigen」(/product-reviews/) 后再点采集。'
            : (marketplace === 'fr'
              ? '若在商品详情页 (/dp/)，请先向下滚动到底部评论区，或点进「Voir tous les commentaires」(/product-reviews/) 后再点采集。'
              : '若在商品详情页 (/dp/)，请先向下滚动到页面底部评论区等评论加载出来，或点进「See more reviews」(/product-reviews/) 后再点采集。')))
        : '若页面显示登录墙请先登录普通买家号，或直接粘贴评论文本分析。';
      return {
        ok: false,
        reason: 'NO_REVIEWS_FOUND',
        message: '未在本页提取到有效评论（路径：' + (pathname.slice(0, 48) || '/') + '，命中容器：' + nodes.length + (hasMedley ? '，已检测到评论区' : '') + firstDiag + '）。' + hint
      };
    }
    return {
      ok: true,
      data: {
        marketplace: marketplace,
        asin: pageAsin,
        pageUrl: window.location.href,
        reviews: reviews
      }
    };
  }
  return {
    extractAmazonJpProduct: extractAmazonJpProduct,
    extractAmazonJpReviews: extractAmazonJpReviews,
    extractAmazonProduct: extractAmazonJpProduct,
    extractAmazonReviews: extractAmazonJpReviews
  };
});

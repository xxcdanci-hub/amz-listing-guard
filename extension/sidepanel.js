(function () {
  'use strict';
  var FEATURES_MOD = window.JPLG_FEATURES;
  var RULES = window.JPLG_RULES;
  var US_RULES = window.JPLG_US_RULES;
  var EU_RULES = window.JPLG_EU_RULES;
  var INSIDER = window.JPLG_INSIDER;
  var US_INSIDER = window.JPLG_US_INSIDER;
  var EU_INSIDER = window.JPLG_EU_INSIDER;
  var VALID_MARKETS = ['us', 'jp', 'uk', 'de', 'fr'];
  var MARKET_META = {
    us: { name: '美国站', domain: 'Amazon.com', scanLabel: '扫描当前美国站商品页 (Amazon.com)' },
    jp: { name: '日本站', domain: 'Amazon.co.jp', scanLabel: '扫描当前日本站商品页 (Amazon.co.jp)' },
    uk: { name: '英国站', domain: 'Amazon.co.uk', scanLabel: '扫描当前英国站商品页 (Amazon.co.uk)' },
    de: { name: '德国站', domain: 'Amazon.de', scanLabel: '扫描当前德国站商品页 (Amazon.de)' },
    fr: { name: '法国站', domain: 'Amazon.fr', scanLabel: '扫描当前法国站商品页 (Amazon.fr)' }
  };
  var TRANSLATOR = window.JPLG_TRANSLATOR;
  var REV = window.JPLG_REVIEWS;
  var ANALYZER = window.JPLG_ANALYZER;
  var STORAGE = window.JPLG_STORAGE;
  var BILLING = window.JPLG_BILLING;
  var COMP = window.JPLG_COMPETITOR;
  var EXTRACTOR = window.JPLG_EXTRACTOR;
  var FEATURES = FEATURES_MOD.getFeatures();
  var state = {
    marketplace: 'us',
    activeTab: 'scan',
    activeFilter: 'all',
    lastInput: null,
    lastResult: null,
    lastRegGates: [],
    lastRufus: null,
    lastImageBrief: '',
    reviews: [],
    lastReviewAnalysis: null,
    cloudReviewAnnotations: null,
    cloudReviewReport: '',
    cloudPrdPrompt: '',
    cloudReviewKey: '',
    cloudInsiderKey: '',
    cloudListingKey: '',
    cloudCompIntel: null,
    cloudCompKey: '',
    competitors: [],
    selectedGapTerms: Object.create(null),
    lastGapAnalysis: null,
    customRules: [],
    whitelist: [],
    prefs: {
      showServiceHook: FEATURES.defaultShowServiceHook,
      commercialPreview: false,
      apiBase: BILLING.DEFAULT_API_BASE
    },
    auth: {
      token: '',
      user: null
    },
    byok: {
      enabled: false,
      provider: 'deepseek',
      model: 'deepseek-chat',
      apiKey: ''
    },
    lastAiDeep: null,
    selectedPlan: 'pro_quarter',
    selectedChannel: 'wechat',
    activeOrder: null,
    pollTimer: null,
    otpTimer: null,
    otpWait: 0,
    lastAuthSyncAt: 0,
    latestUpdate: null,
    toastTimer: null
  };
  function el(id) {
    return document.getElementById(id);
  }
  function showToast(msg) {
    var toast = el('toast');
    toast.textContent = msg;
    toast.classList.remove('hidden');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      toast.classList.add('hidden');
    }, 2200);
  }
  function showNotice(msg, type) {
    var box = el('statusNotice');
    if (!msg) {
      box.classList.add('hidden');
      box.textContent = '';
      return;
    }
    box.textContent = msg;
    box.className = 'status-notice' + (type === 'info' ? ' info' : '');
  }
  function showRevNotice(msg) {
    var box = el('revNotice');
    if (!msg) {
      box.classList.add('hidden');
      box.textContent = '';
      return;
    }
    box.textContent = msg;
    box.classList.remove('hidden');
  }
  function isExtensionEnv() {
    return (
      typeof chrome !== 'undefined' &&
      chrome.tabs &&
      typeof chrome.tabs.query === 'function' &&
      chrome.scripting &&
      typeof chrome.scripting.executeScript === 'function'
    );
  }
  function isEuMarket() {
    return state.marketplace === 'uk' || state.marketplace === 'de' || state.marketplace === 'fr';
  }
  function getMarketCurrency() {
    if (state.marketplace === 'us') return 'USD';
    if (state.marketplace === 'uk') return 'GBP';
    if (state.marketplace === 'de' || state.marketplace === 'fr') return 'EUR';
    return 'JPY';
  }
  function getActiveRules() {
    if (isEuMarket() && EU_RULES) return EU_RULES;
    return (state.marketplace === 'us' && US_RULES) ? US_RULES : RULES;
  }
  function getActiveInsider() {
    if (isEuMarket() && EU_INSIDER) return EU_INSIDER;
    return (state.marketplace === 'us' && US_INSIDER) ? US_INSIDER : INSIDER;
  }
  function isUsMarket() {
    return state.marketplace !== 'jp';
  }
  function getAnalyzerOptions() {
    return {
      marketplace: state.marketplace,
      customRules: FEATURES.customRules ? state.customRules : [],
      whitelist: FEATURES.customRules ? state.whitelist : [],
      enableHygiene: FEATURES.jpHygiene !== false
    };
  }
  function setRichText(node, parts) {
    if (!node) return;
    node.textContent = '';
    parts.forEach(function (part) {
      if (typeof part === 'string') {
        node.appendChild(document.createTextNode(part));
      } else if (part && part.strong) {
        var st = document.createElement('strong');
        st.textContent = part.strong;
        node.appendChild(st);
      }
    });
  }
  function applyMarketplaceUi() {
    var mkt = state.marketplace;
    var us = isUsMarket();
    var mktBtnIds = { us: 'mktUsBtn', jp: 'mktJpBtn', uk: 'mktUkBtn', de: 'mktDeBtn', fr: 'mktFrBtn' };
    Object.keys(mktBtnIds).forEach(function (k) {
      var b = el(mktBtnIds[k]);
      if (b) b.classList.toggle('active', k === mkt);
    });
    var hint = el('mktSpecHint');
    var hintMap = {
      us: '标题≤75 · 亮点≤125 · 后台<250B · FDA/EPA/TRO',
      jp: '标题≤75 · 亮点≤125 · 后台<500B · 景品/薬機',
      uk: '标题≤75 · 亮点≤125 · 后台<250B · UKCA/MHRA/HSE',
      de: '标题≤75 · 亮点≤125 · 后台<250B · UWG/CE/GPSR/EPR',
      fr: '标题≤75 · 亮点≤125 · 后台<250B · AGEC/Triman/GPSR'
    };
    if (hint) hint.textContent = hintMap[mkt] || hintMap.us;
    var scanHint = el('scanHintText');
    if (scanHint) {
      var scanMap = {
        us: ['一键本地排查 ', { strong: 'FDA / EPA-FIFRA / FTC / TRO 商标 / FCC / 220V' }, ' 并算净价 ($)。'],
        jp: ['一键本地排查 ', { strong: '景品表示法 / 薬機法 / 简体混字 / 220V' }, ' 并计算', { strong: '真实净价' }, '。'],
        uk: ['一键排查 ', { strong: 'UKCA / BS 1363 / MHRA / HSE / 英国商标' }, ' 并算净价 (£)。'],
        de: ['一键排查 ', { strong: 'UWG / CE-geprüft / HWG / GPSR / EPR / 德商标' }, ' 并算净价 (€)。'],
        fr: ['一键排查 ', { strong: 'Loi AGEC / DGCCRF / Triman / 杀菌 / 法商标' }, ' 并算净价 (€)。']
      };
      setRichText(scanHint, scanMap[mkt] || scanMap.us);
    }
    var regTitle = el('regGateTitle');
    var regTitleMap = { us: '① 美国海关 & 平台强制认证门', jp: '① 日本海关 & 平台强制资质安检门', uk: '① 英国 UKCA / OPSS 强制认证门', de: '① 德国 GPSR / EPR / CE 强制认证门', fr: '① 法国 AGEC / Triman / GPSR 强制门' };
    if (regTitle) regTitle.textContent = regTitleMap[mkt] || regTitleMap.us;
    var regHint = el('regGateHint');
    if (regHint) {
      var regHintMap = {
        us: ['自动识别 ', { strong: "FCC / CPSC-CPC / UL-Reese's Law / EPA-FIFRA / FDA-MoCRA / Prop 65" }, ' 红线。'],
        jp: ['自动识别 ', { strong: '技適 / PSE / 食品衛生法 / 乳幼児玩具 / 薬機法 / PSC' }, ' 强制资质红线。'],
        uk: ['自动识别 ', { strong: 'UKCA / BS 1363 / HSE / EN71 / RP 责任人' }, ' 强制资质红线。'],
        de: ['自动识别 ', { strong: 'GPSR 欧代 / LUCID 包装法 / WEEE / BattG / LFGB' }, ' 强制资质红线。'],
        fr: ['自动识别 ', { strong: 'Loi AGEC / Triman / Info-tri / UIN / 法语说明' }, ' 强制资质红线。']
      };
      setRichText(regHint, regHintMap[mkt] || regHintMap.us);
    }
    var compNetHint = el('compNetHint');
    if (compNetHint) {
      setRichText(
        compNetHint,
        us
          ? ['本地计算 ', { strong: '真实净价 = List Price − Coupon − S&S' }, '，支持一键导出全景 Excel 与高清图墙。']
          : ['本地计算 ', { strong: '真实净价 = 标价 − Coupon − ポイント' }, '，支持一键导出全景 Excel 与高清图墙。']
      );
    }
    var npLbl = el('npLbl');
    var npLblMap = { us: '美国站真实净到手价', jp: '日本站真实净到手价', uk: '英国站真实净到手价', de: '德国站真实净到手价', fr: '法国站真实净到手价' };
    if (npLbl) npLbl.textContent = npLblMap[mkt] || npLblMap.us;
    if (isExtensionEnv() && el('scanBtnText')) {
      el('scanBtnText').textContent = (MARKET_META[mkt] || MARKET_META.us).scanLabel;
    }
    var titleIn = el('inputTitle');
    if (titleIn) titleIn.placeholder = us ? '粘贴英文商品标题...' : '粘贴日语商品标题...';
    var stIn = el('inputSearchTerms');
    if (stIn) stIn.placeholder = us ? '半角空格分隔，严格小于 250 UTF-8 字节...' : '半角空格分隔，严格小于 500 UTF-8 字节...';
    var revIn = el('manualReviewInput');
    if (revIn) revIn.placeholder = us ? '例如：[1★] Stopped working after 2 weeks...' : '例如：[1★] 1ヶ月で充電できなくなりました...';
    var lblMap = us
      ? { lblTitle: '商品主标题 (Title，2026新规≤75字符)', lblHighlights: '商品亮点 (Item Highlights，≤125字符 · 标题≤75才展示)', lblBullets: '五点描述 (Bullets，每行一条)', lblDescription: '商品描述 (Description，可选)', lblSearchTerms: '后台搜索词 (Backend Search Terms，可选)', previewTitleLbl: '商品主标题 (Title)', previewHighlightsLbl: '商品亮点（标题下方摘要 · ≤125字符）', previewBulletsLbl: '五点描述 (Bullets)' }
      : { lblTitle: '商品名 / 主标题 (Title，2026新规≤75字符)', lblHighlights: '商品亮点 (Item Highlights，≤125字符 · 标题≤75才展示)', lblBullets: '箇条書き (Bullets，每行一条)', lblDescription: '商品説明 (Description，可选)', lblSearchTerms: '検索キーワード (Backend Search Terms，可选)', previewTitleLbl: '商品名 / 主标题 (Title)', previewHighlightsLbl: '商品亮点（标题下方摘要 · ≤125字符）', previewBulletsLbl: '箇条書き (Bullets)' };
    Object.keys(lblMap).forEach(function (id) {
      var node = el(id);
      if (node) node.textContent = lblMap[id];
    });
    var crKw = el('crKeyword');
    if (crKw) crKw.placeholder = us ? '如：BrandName / 内部禁用词' : '如：独自開発 / 競合ブランド名';
    var wlHint = el('wlHintText');
    if (wlHint) {
      setRichText(
        wlHint,
        us
          ? ['例如确认已持证的 ', { strong: 'FCC ID' }, '、', { strong: 'BPA-free' }, '，加入后本地检测自动豁免。']
          : ['例如确认已持证的 ', { strong: 'PSE認証済み' }, '、', { strong: '抗菌' }, '，加入后本地检测自动豁免。']
      );
    }
    var stTitle = el('stBuilderTitle');
    if (stTitle) stTitle.textContent = us ? '245 字节后台 Search Terms 智能组装' : '490 字节后台 Search Terms 智能组装';
    var stBtn = el('rebuildStBtn');
    if (stBtn) stBtn.textContent = us ? '一键重组 245B' : '一键重组 490B';
    var activeRules = getActiveRules();
    var locked = isLockedReleaseEdition();
    var hasSampleComp = !!(activeRules && activeRules.SAMPLE_COMPETITORS && Object.keys(activeRules.SAMPLE_COMPETITORS).length > 0);
    var hasSampleRev = !!(activeRules && Array.isArray(activeRules.SAMPLE_REVIEWS_DATASET) && activeRules.SAMPLE_REVIEWS_DATASET.length > 0);
    var loadCompBtn = el('loadCompSamplesBtn');
    if (loadCompBtn) {
      loadCompBtn.textContent = us ? '载入 2 个 US 车灯竞品样本' : '载入 2 个车灯竞品样本';
      loadCompBtn.classList.toggle('hidden', locked || !hasSampleComp);
    }
    var loadRevBtn = el('loadSampleReviewsBtn');
    if (loadRevBtn) {
      loadRevBtn.textContent = us ? '载入 12 条 US 英文演示评论' : '载入 16 条演示评论';
      loadRevBtn.classList.toggle('hidden', locked || !hasSampleRev);
    }
    var scriptCard = el('scriptCard');
    if (scriptCard) scriptCard.classList.toggle('hidden', us);
    updateLiveCounters();
  }
  function setMarketplace(mkt, silent) {
    var next = VALID_MARKETS.indexOf(mkt) !== -1 ? mkt : 'us';
    if (state.marketplace === next && !silent) return;
    state.marketplace = next;
    state.prefs.marketplace = next;
    state.cloudListingKey = '';
    state.cloudInsiderKey = '';
    state.cloudReviewKey = '';
    state.cloudCompKey = '';
    state.cloudCompIntel = null;
    state.lastRegGates = [];
    state.lastRufus = null;
    state.lastImageBrief = '';
    STORAGE.set(STORAGE.KEYS.PREFS, state.prefs);
    applyMarketplaceUi();
    if (!silent) {
      var mktToastMap = {
        us: '已切换至 🇺🇸 美国站 (Amazon.com)',
        jp: '已切换至 🇯🇵 日本站 (Amazon.co.jp)',
        uk: '已切换至 🇬🇧 英国站 (Amazon.co.uk)',
        de: '已切换至 🇩🇪 德国站 (Amazon.de)',
        fr: '已切换至 🇫🇷 法国站 (Amazon.fr)'
      };
      showToast(mktToastMap[next] || mktToastMap.us);
      if (state.lastInput && state.lastInput._sampleKey) {
        loadSample(state.lastInput._sampleKey);
      } else {
        reanalyzeIfLoaded();
      }
      if (state.activeTab === 'insider') renderInsiderWorkspace();
      else if (state.activeTab === 'competitor') renderCompetitorWorkspace();
      else if (state.activeTab === 'reviews') renderReviewWorkspace();
    }
  }
  function recomputeFeatures() {
    FEATURES = FEATURES_MOD.resolveEffectiveFeatures(
      FEATURES_MOD.ACTIVE_EDITION,
      state.auth.user,
      state.prefs.commercialPreview
    );
    applyEditionMeta();
  }
  function isTabGated(tabName) {
    if (tabName === 'reviews') return !FEATURES.reviewInsightEngine;
    if (tabName === 'insider') return !(FEATURES.regulatoryGates || FEATURES.rufusAudit || FEATURES.imageBrief);
    if (tabName === 'competitor') return !FEATURES.competitorPool;
    return false;
  }
  function switchTab(tabName) {
    state.activeTab = tabName;
    var tabs = {
      scan: { btn: 'tabScan', panel: 'scanPanel' },
      manual: { btn: 'tabManual', panel: 'manualPanel' },
      reviews: { btn: 'tabReviews', panel: 'reviewPanel' },
      insider: { btn: 'tabInsider', panel: 'insiderPanel' },
      competitor: { btn: 'tabCompetitor', panel: 'competitorPanel' },
      settings: { btn: 'tabSettings', panel: 'settingsPanel' },
      account: { btn: 'accountBadge', panel: 'accountPanel' }
    };
    var isFreePublic = FEATURES.id === 'free_public' && !FEATURES.isCommercialActive;
    var gated = isTabGated(tabName) || (isFreePublic && tabName === 'account');
    Object.keys(tabs).forEach(function (k) {
      var active = k === tabName;
      el(tabs[k].btn).classList.toggle('active', active);
      el(tabs[k].btn).setAttribute('aria-selected', String(active));
      el(tabs[k].panel).classList.toggle('hidden', !active || (gated && active));
    });
    el('paywallCard').classList.toggle('hidden', !gated);
    if (gated) {
      var contact = (FEATURES_MOD.CONTACT_INFO || 'Shokouji525');
      var labels = { reviews: '评论洞察 & 新品推演', insider: '美日欧强制资质 / Rufus / 作图沟通思路', competitor: '竞品净价横评 & 后台词组装' };
      var tq = state.auth.user && state.auth.user.trialQuota;
      var trialDone = Boolean(tq && tq.limit > 0 && tq.remaining <= 0 && !(state.auth.user && state.auth.user.isPro));
      el('paywallContactBtn').textContent = '复制微信 ' + contact + '（咨询 / 领兑换码）';
      if (isFreePublic) {
        el('paywallTitle').textContent = tabName === 'account'
          ? '免费测试版 · 升级 Pro 联系作者'
          : ('「' + (labels[tabName] || '进阶功能') + '」为 Pro 专属功能');
        el('paywallDesc').textContent =
          '当前为免费安检测试版（0 联网、不碰卖家后台，永久开放公开前台扫描 / 250B/500B 字节核对 / 混字与 220V 猎杀 / PDF 导出）。' +
          '想解锁 Pro 版「68 组 5 站法规库 / 34 维全景竞对与 5 表高颜值 Excel / AI 资深运营总监深度诊断 / 高清图墙与视频拆解」，可加微信 ' + contact + ' 领体验码或开通正式版。';
        el('paywallUpgradeBtn').classList.add('hidden');
      } else {
        el('paywallUpgradeBtn').classList.remove('hidden');
        if (trialDone) {
          el('paywallTitle').textContent = '已完成 1 款产品的免费完整体验';
          el('paywallDesc').textContent = '感觉好用？直接扫码充值 Pro 秒解锁不限量（年卡 ¥370 每天约 ¥1），或加微信 ' + contact + ' 咨询 / 领取兑换码。';
        } else {
          el('paywallTitle').textContent = '「' + (labels[tabName] || '进阶功能') + '」需登录体验或开通 Pro';
          el('paywallDesc').textContent = '免费版已永久开放「扫描 / 预检 / 简体混字猎杀 / PDF 导出」。新用户登录即送 1 款产品完整 Pro 体验额度，用完可扫码直开或加微信 ' + contact + '。';
        }
        el('paywallUpgradeBtn').textContent = '扫码充值直接解锁 Pro';
      }
    }
    var showResults = (tabName === 'scan' || tabName === 'manual') && !!state.lastResult;
    el('resultsSection').classList.toggle('hidden', !showResults);
    if (!gated) {
      if (tabName === 'competitor') renderCompetitorWorkspace();
      else if (tabName === 'insider') renderInsiderWorkspace();
      else if (tabName === 'reviews') renderReviewWorkspace();
      else if (tabName === 'account') renderAccountPanel();
    }
    if (state.auth.token && (tabName === 'account' || gated)) {
      syncAuthProfileFromServer(false);
    }
  }
  function populateForm(data) {
    el('inputAsin').value = data.asin || '';
    el('inputTitle').value = data.title || '';
    el('inputHighlights').value = data.highlights || '';
    el('inputBullets').value = Array.isArray(data.bullets)
      ? data.bullets.join('\n')
      : String(data.bullets || '');
    el('inputDescription').value = data.description || '';
    el('inputSearchTerms').value = data.searchTerms || '';
    updateLiveCounters();
  }
  function readFormInput() {
    return {
      marketplace: state.marketplace,
      currency: getMarketCurrency(),
      asin: el('inputAsin').value.trim(),
      sourceUrl: '',
      title: el('inputTitle').value.trim(),
      highlights: el('inputHighlights').value.trim(),
      bullets: el('inputBullets').value
        .split(/\r?\n+/)
        .map(function (b) { return b.trim(); })
        .filter(Boolean),
      description: el('inputDescription').value.trim(),
      searchTerms: el('inputSearchTerms').value.trim(),
      priceYen: state.lastInput && state.lastInput.priceYen ? state.lastInput.priceYen : 0,
      couponText: state.lastInput && state.lastInput.couponText ? state.lastInput.couponText : '',
      couponYen: state.lastInput && state.lastInput.couponYen ? state.lastInput.couponYen : 0,
      pointsYen: state.lastInput && state.lastInput.pointsYen ? state.lastInput.pointsYen : 0,
      netPriceYen: state.lastInput && state.lastInput.netPriceYen ? state.lastInput.netPriceYen : 0,
      priceAmount: state.lastInput && state.lastInput.priceAmount ? state.lastInput.priceAmount : 0,
      couponAmount: state.lastInput && state.lastInput.couponAmount ? state.lastInput.couponAmount : 0,
      snsAmount: state.lastInput && state.lastInput.snsAmount ? state.lastInput.snsAmount : 0,
      netPriceAmount: state.lastInput && state.lastInput.netPriceAmount ? state.lastInput.netPriceAmount : 0,
      rating: state.lastInput ? state.lastInput.rating : null,
      reviewCount: state.lastInput ? state.lastInput.reviewCount : null,
      visibleReviews: state.lastInput && Array.isArray(state.lastInput.visibleReviews)
        ? state.lastInput.visibleReviews
        : [],
      images: state.lastInput && Array.isArray(state.lastInput.images)
        ? state.lastInput.images.slice(0, 9)
        : [],
      aplusImages: state.lastInput && Array.isArray(state.lastInput.aplusImages)
        ? state.lastInput.aplusImages.slice(0, 6)
        : [],
      videos: state.lastInput && Array.isArray(state.lastInput.videos)
        ? state.lastInput.videos.slice(0, 8)
        : [],
      videoCount: state.lastInput && Array.isArray(state.lastInput.videos)
        ? Math.min(8, state.lastInput.videos.length)
        : 0
    };
  }
  function updateLiveCounters() {
    var us = isUsMarket();
    var tLimit = 75;
    var hLimit = 125;
    var stLimit = us ? 250 : 500;
    var tLen = el('inputTitle').value.trim().length;
    var hLen = el('inputHighlights').value.trim().length;
    var stBytes = ANALYZER.utf8ByteLength(el('inputSearchTerms').value.trim());
    var tc = el('liveTitleCount');
    tc.textContent = tLen + ' / ' + tLimit;
    tc.classList.toggle('over', tLen > tLimit);
    var hc = el('liveHighlightsCount');
    hc.textContent = hLen + ' / ' + hLimit;
    hc.classList.toggle('over', hLen > hLimit);
    var bc = el('liveBytesCount');
    bc.textContent = stBytes + ' / ' + stLimit + ' Bytes';
    bc.classList.toggle('over', stBytes >= stLimit);
  }
  function renderHighlightedText(container, text, spans) {
    container.textContent = '';
    if (!text) {
      container.textContent = '（空）';
      return;
    }
    if (!spans || spans.length === 0) {
      container.textContent = text;
      return;
    }
    var cursor = 0;
    spans.forEach(function (sp) {
      if (sp.start > cursor) {
        container.appendChild(document.createTextNode(text.slice(cursor, sp.start)));
      }
      var mark = document.createElement('mark');
      mark.className = 'hl hl-' + sp.severity;
      mark.textContent = text.slice(sp.start, sp.end);
      if (sp.label) mark.title = sp.label;
      container.appendChild(mark);
      cursor = sp.end;
    });
    if (cursor < text.length) {
      container.appendChild(document.createTextNode(text.slice(cursor)));
    }
  }
  function setBar(barEl, valEl, value, limit, suffix, strictLessThan) {
    var pct = limit > 0 ? Math.min(100, Math.round((value / limit) * 100)) : 0;
    barEl.style.width = pct + '%';
    var isOver = strictLessThan ? value >= limit : value > limit;
    var isWarn = !isOver && value >= limit * 0.85;
    barEl.classList.remove('warn', 'bad');
    valEl.classList.remove('warn', 'bad');
    if (isOver) {
      barEl.classList.add('bad');
      valEl.classList.add('bad');
    } else if (isWarn) {
      barEl.classList.add('warn');
      valEl.classList.add('warn');
    }
    valEl.textContent = value + ' / ' + limit + (suffix || '');
  }
  function copyToClipboard(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { showToast(successMsg || '已复制到剪贴板'); },
        function () { fallbackCopy(text, successMsg); }
      );
    } else {
      fallbackCopy(text, successMsg);
    }
  }
  function fallbackCopy(text, successMsg) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(successMsg || '已复制到剪贴板');
    } catch (_err) {
      showToast('复制失败，请手动选中复制');
    }
    document.body.removeChild(ta);
  }
  function downloadLocalCsv(csvText, filename) {
    var blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showToast('已导出本地 CSV（Excel/WPS 不乱码）');
  }
  function downloadLocalHtml(htmlText, filename) {
    var blob = new Blob([htmlText], { type: 'text/html;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showToast('已导出高清视觉图墙 HTML（双击浏览器打开）');
  }
  function applyHookVisibility() {
    el('hookCard').classList.toggle('hidden', !state.prefs.showServiceHook);
    el('toggleServiceHook').checked = !!state.prefs.showServiceHook;
  }
  function downloadLocalXlsx(uint8, filename) {
    var blob = new Blob([uint8], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showToast('已导出 4-Sheet 精美 Excel 归因报告');
  }
  function isCloudBrainActive() {
    return Boolean(
      FEATURES.cloudBrainMode ||
      !REV || typeof REV.analyzeReviewPool !== 'function' ||
      !INSIDER || typeof INSIDER.detectRegulatoryGates !== 'function'
    );
  }
  function isLockedReleaseEdition() {
    return FEATURES_MOD.ACTIVE_EDITION === 'commercial_auth' || FEATURES_MOD.ACTIVE_EDITION === 'free_public';
  }
  function applyEditionMeta() {
    var isTrial = Boolean(FEATURES.isTrialActive);
    var modeTag = FEATURES.isCommercialActive
      ? (state.auth.user && state.auth.user.isPro ? 'Pro 云端版' : (isTrial ? '单品体验中' : '商业版'))
      : (FEATURES.id === 'free_public' ? '免费安检版' : '美日欧5站全解锁');
    el('editionSub').textContent = 'v' + getCurrentExtVersion() + ' · ' + modeTag;
    var edPill = el('editionPill');
    if (edPill) edPill.textContent = 'v' + getCurrentExtVersion();
    updateAiDeepChannelBadge();
    el('editionTitle').textContent = '当前模式：' + (FEATURES.isCommercialActive ? (state.auth.user && state.auth.user.isPro ? '商业模式（Pro 云端核心脑已连接）' : (isTrial ? '商业模式（免费体验 1 款产品）' : '商业模式（未付费拦截中）')) : FEATURES.label);
    el('editionDesc').textContent = FEATURES.description || '业务数据仅留在本机处理。';
    var acct = el('accountBadge');
    acct.classList.remove('pro', 'free', 'trial');
    if (state.auth.user && state.auth.user.isPro) {
      acct.textContent = 'Pro · ' + state.auth.user.daysLeft + '天';
      acct.classList.add('pro');
    } else if (isTrial && state.auth.user && state.auth.user.trialQuota) {
      acct.textContent = '试用 · 剩' + state.auth.user.trialQuota.remaining + '次';
      acct.classList.add('trial');
    } else if (state.auth.user) {
      acct.textContent = 'Free · 升级';
      acct.classList.add('free');
    } else if (FEATURES.isCommercialActive) {
      acct.textContent = '登录 / 体验';
      acct.classList.add('free');
    } else if (FEATURES.id === 'free_public') {
      acct.textContent = '免费测试版';
      acct.classList.add('free');
    } else {
      acct.textContent = '全解锁';
    }
    var contact = FEATURES_MOD.CONTACT_INFO || 'Shokouji525';
    var hookEl = el('hookContactValue');
    if (hookEl) hookEl.textContent = contact;
    var chkEl = el('checkoutContactCode');
    if (chkEl) chkEl.textContent = contact;
    var commCard = el('commercialSettingsCard');
    if (commCard) commCard.classList.toggle('hidden', isLockedReleaseEdition());
    el('toggleCommercialPreview').checked = !!state.prefs.commercialPreview;
    el('apiBaseInput').value = state.prefs.apiBase || BILLING.DEFAULT_API_BASE;
    el('copyPromptBtn').classList.toggle('hidden', !FEATURES.aiPromptExport && !FEATURES.isCommercialActive);
  }
  function renderAccountPanel() {
    var loggedIn = !!(state.auth.token && state.auth.user);
    el('authLoginCard').classList.toggle('hidden', loggedIn);
    el('authProfileCard').classList.toggle('hidden', !loggedIn);
    if (loggedIn) {
      var u = state.auth.user;
      el('profileEmail').textContent = u.email;
      var quotaSuffix = (u.isPro && u.translateQuota && u.translateQuota.limit > 0)
        ? (' ｜ 本月 AI 精译已用 ' + u.translateQuota.used + '/' + u.translateQuota.limit + ' 条')
        : '';
      var cloudSuffix = (u.isPro && u.cloudQuota && u.cloudQuota.limit > 0)
        ? (' ｜ 今日云端深度分析 ' + u.cloudQuota.used + '/' + u.cloudQuota.limit + ' 次')
        : '';
      var verSuffix = (u.isPro && u.rulebookVersion) ? (' ｜ 情报库 ' + u.rulebookVersion) : '';
      var trialText = '当前为 Free 免费版，扫码或输入兑换码即可解锁 Pro。';
      if (!u.isPro && u.trialQuota && u.trialQuota.limit > 0) {
        trialText = u.trialQuota.remaining > 0
          ? ('免费体验额度：剩余 ' + u.trialQuota.remaining + '/' + u.trialQuota.limit + ' 次（够完成 1 款产品完整分析）')
          : ('已完成 1 款产品的免费完整体验；扫码直开 Pro（年卡 ¥370·约¥1/天）或加微信 ' + (FEATURES_MOD.CONTACT_INFO || 'Shokouji525') + '。');
      }
      el('profileMeta').textContent = u.isPro
        ? ('Pro 有效期至 ' + u.proUntilDate + '（剩余 ' + u.daysLeft + ' 天）' + quotaSuffix + cloudSuffix + verSuffix)
        : trialText;
      var b = el('profilePlanBadge');
      b.textContent = u.isPro ? 'Pro 专业版' : ((u.trialQuota && u.trialQuota.remaining > 0) ? '体验中' : 'Free 免费版');
      b.className = 'badge ' + (u.isPro ? 'badge-low' : 'badge-medium');
    }
    BILLING.getPlans(state.prefs.apiBase).then(function (d) {
      if (d && d.ok && d.provider) {
        var providerLabel = d.provider === 'mock'
          ? '沙盒测试'
          : (d.provider === 'manual_qr' ? '微信经营码' : '微信扫码');
        el('payProviderTag').textContent = providerLabel;
      }
    });
  }
  function showInlineNotice(id, msg) {
    var box = el(id);
    if (!msg) {
      box.classList.add('hidden');
      box.textContent = '';
      return;
    }
    box.textContent = msg;
    box.classList.remove('hidden');
  }
  function saveAuthSession() {
    return STORAGE.set(STORAGE.KEYS.AUTH_SESSION, state.auth);
  }
  function handleSessionInvalid(res, noticeId) {
    if (!res || !(res.error === 'SESSION_REPLACED' || res._status === 401)) {
      return false;
    }
    if (!state.auth.token) {
      return false;
    }
    stopOrderPolling();
    state.auth = { token: '', user: null };
    state.activeOrder = null;
    saveAuthSession();
    el('qrCheckoutBox').classList.add('hidden');
    recomputeFeatures();
    renderAccountPanel();
    var msg = res.message || '账号已在其他设备登录或凭证失效，请重新验证登录。';
    showInlineNotice('authNotice', msg);
    if (noticeId && noticeId !== 'authNotice') {
      if (noticeId === 'revNotice') showRevNotice(msg);
      else showInlineNotice(noticeId, msg);
    }
    showToast(res.error === 'SESSION_REPLACED' ? '账号已在其他设备登录，请重新登录' : '登录态已失效，请重新登录');
    return true;
  }
  function handleTrialOrQuotaError(res, noticeFn) {
    if (!res) return false;
    if (res.trialQuota && state.auth.user) {
      state.auth.user.trialQuota = res.trialQuota;
      saveAuthSession();
      recomputeFeatures();
      renderAccountPanel();
    }
    if (res.cloudQuota && state.auth.user) {
      state.auth.user.cloudQuota = res.cloudQuota;
      saveAuthSession();
      renderAccountPanel();
    }
    if (res.error === 'TRIAL_EXHAUSTED') {
      var msg = res.message || ('您已完成 1 款产品的免费完整体验！可扫码开通 Pro 或加微信 ' + (FEATURES_MOD.CONTACT_INFO || 'Shokouji525') + '。');
      if (typeof noticeFn === 'function') noticeFn(msg);
      showToast('免费体验已完成，欢迎开通 Pro 或加微信');
      switchTab(state.activeTab);
      return true;
    }
    return false;
  }
  function syncAuthProfileFromServer(force) {
    if (!state.auth.token) return;
    var now = Date.now();
    if (!force && now - state.lastAuthSyncAt < 5000) return;
    state.lastAuthSyncAt = now;
    BILLING.getMe(state.prefs.apiBase, state.auth.token).then(function (res) {
      if (handleSessionInvalid(res)) return;
      if (res && res.ok && res.user) {
        var wasPro = Boolean(state.auth.user && state.auth.user.isPro);
        state.auth.user = res.user;
        saveAuthSession();
        recomputeFeatures();
        renderAccountPanel();
        if (!wasPro && res.user.isPro) {
          stopOrderPolling();
          showToast('🎉 Pro 专业版已同步解锁！');
          if (state.activeTab === 'reviews' || state.activeTab === 'insider' || state.activeTab === 'competitor') {
            switchTab(state.activeTab);
          }
        }
      }
    });
  }
  function stopOrderPolling() {
    if (state.pollTimer) {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
  }
  function startOrderPolling(orderNo) {
    stopOrderPolling();
    state.pollTimer = setInterval(function () {
      if (!state.auth.token) {
        stopOrderPolling();
        return;
      }
      BILLING.getOrderStatus(state.prefs.apiBase, state.auth.token, orderNo).then(function (res) {
        if (handleSessionInvalid(res)) return;
        if (!res || !res.ok) return;
        if (res.status === 'paid') {
          stopOrderPolling();
          if (res.user) {
            state.auth.user = res.user;
            saveAuthSession();
          }
          recomputeFeatures();
          renderAccountPanel();
          var st = el('qrPollStatus');
          st.textContent = '✅ 付款成功！Pro 专业版已自动解锁。';
          st.classList.add('paid');
          el('notifyPaidBtn').classList.add('hidden');
          el('mockPayNowBtn').classList.add('hidden');
          showToast('🎉 付款成功，已自动解锁 Pro！');
        }
      });
    }, 2000);
  }
  function makeEmptyInline(text) {
    var div = document.createElement('div');
    div.className = 'empty-inline';
    div.textContent = text;
    return div;
  }
  function renderFindingsList() {
    var listEl = el('findingsList');
    listEl.textContent = '';
    if (!state.lastResult) return;
    var allFindings = state.lastResult.findings;
    var filtered = allFindings.filter(function (f) {
      if (state.activeFilter === 'all') return true;
      if (state.activeFilter === 'high') return f.severity === 'high';
      if (state.activeFilter === 'hygiene') return f.category === 'jp_hygiene' || f.category === 'us_hygiene' || f.category === 'eu_hygiene';
      if (state.activeFilter === 'medium') return f.severity === 'medium';
      if (state.activeFilter === 'format_trans') {
        return f.category === 'format' || f.category === 'translationese';
      }
      return true;
    });
    el('findingsCountLabel').textContent = filtered.length + ' / ' + allFindings.length + ' 项';
    if (filtered.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent =
        allFindings.length === 0
          ? '🟢 太棒了！未检测到违禁词、中国简体字混入、220V 电压错标或明显机翻腔。'
          : '当前筛选分类下无检出项。';
      listEl.appendChild(empty);
      return;
    }
    filtered.forEach(function (f) {
      var card = document.createElement('article');
      card.className = 'finding-card sev-' + f.severity;
      var top = document.createElement('div');
      top.className = 'finding-top';
      var badges = document.createElement('div');
      badges.className = 'finding-badges';
      var sevBadge = document.createElement('span');
      sevBadge.className = 'badge badge-' + f.severity;
      sevBadge.textContent = f.severity === 'high' ? '高危红灯' : f.severity === 'medium' ? '预警黄灯' : '语感提示';
      badges.appendChild(sevBadge);
      var activeMeta = getActiveRules().CATEGORY_META || RULES.CATEGORY_META;
      var catMeta = activeMeta ? activeMeta[f.category] : null;
      var catBadge = document.createElement('span');
      var isHygieneCat = f.category === 'jp_hygiene' || f.category === 'us_hygiene' || f.category === 'eu_hygiene';
      catBadge.className = 'badge badge-cat' + (f.category === 'custom' ? ' custom' : isHygieneCat ? ' jp_hygiene' : '');
      catBadge.textContent = catMeta ? catMeta.shortLabel : f.categoryLabel;
      badges.appendChild(catBadge);
      if (f.occurrenceCount && f.occurrenceCount > 1) {
        var occPill = document.createElement('span');
        occPill.className = 'finding-occ-pill';
        occPill.textContent = '合并 ' + f.occurrenceCount + ' 处';
        badges.appendChild(occPill);
      }
      var fieldSpan = document.createElement('span');
      fieldSpan.className = 'finding-field';
      fieldSpan.textContent = f.fieldLabel;
      top.appendChild(badges);
      top.appendChild(fieldSpan);
      card.appendChild(top);
      var matchEl = document.createElement('div');
      matchEl.className = 'finding-match';
      matchEl.textContent = f.matched;
      card.appendChild(matchEl);
      var reasonEl = document.createElement('p');
      reasonEl.className = 'finding-reason';
      reasonEl.textContent = f.reason;
      card.appendChild(reasonEl);
      var repWrap = document.createElement('div');
      repWrap.className = 'finding-replace';
      var repText = document.createElement('span');
      repText.textContent = '建议：' + f.replacement;
      var copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'copy-mini-btn';
      copyBtn.textContent = '复制';
      copyBtn.addEventListener('click', function () {
        copyToClipboard(f.replacement, '已复制安全改写建议');
      });
      repWrap.appendChild(repText);
      repWrap.appendChild(copyBtn);
      card.appendChild(repWrap);
      listEl.appendChild(card);
    });
  }
  function renderResult(input, result) {
    state.lastInput = input;
    state.lastResult = result;
    var activeIns = getActiveInsider();
    var gates = (!isCloudBrainActive() && activeIns && typeof activeIns.detectRegulatoryGates === 'function')
      ? activeIns.detectRegulatoryGates(input)
      : (state.lastRegGates || []);
    state.lastRegGates = gates;
    var badge = el('insiderBadgeCount');
    badge.textContent = String(gates.length);
    badge.classList.toggle('hidden', gates.length === 0);
    var callout = el('jumpInsiderBtn');
    callout.classList.toggle('hidden', gates.length === 0);
    if (gates.length > 0) {
      el('jumpInsiderText').textContent =
        '🛂 触发 ' + gates.length + (isUsMarket() ? ' 项美国强制资质安检（' : ' 项日本强制资质安检（') +
        gates.map(function (g) { return g.lawName.split('（')[0]; }).join(' / ') +
        '）→ 点击查看「深度体检」';
    }
    var showResults = state.activeTab === 'scan' || state.activeTab === 'manual';
    el('resultsSection').classList.toggle('hidden', !showResults);
    var mismatchBanner = el('mktMismatchBanner');
    if (mismatchBanner) {
      var probeTxt = [input.title || '', input.highlights || '', (Array.isArray(input.bullets) ? input.bullets.join(' ') : '')].join(' ');
      var kanaCount = (probeTxt.match(/[\u3040-\u309F\u30A0-\u30FF]/g) || []).length;
      if (state.marketplace !== 'jp' && kanaCount >= 6) {
        var mktNameMap = { us: '美国站', uk: '英国站', de: '德国站', fr: '法国站' };
        var curName = mktNameMap[state.marketplace] || state.marketplace.toUpperCase();
        el('mktMismatchText').textContent = '⚠️ 检测到文案主体为日语，但当前选中「' + curName + '」（按英文/200字评判）→ 点击一键切至 🇯🇵 日本站（75字标题标准）重检';
        mismatchBanner.classList.remove('hidden');
      } else {
        mismatchBanner.classList.add('hidden');
      }
    }
    var pricing = COMP.parseJpPricing(input);
    var strip = el('netPriceStrip');
    var isDecPrice = pricing.currency !== 'JPY';
    var npLbl = el('npLbl');
    var npLblMktMap = { us: '美国站真实净到手价', jp: '日本站真实净到手价', uk: '英国站真实净到手价', de: '德国站真实净到手价', fr: '法国站真实净到手价' };
    var npLblCurrMap = { USD: '美国站真实净到手价', GBP: '英国站真实净到手价', EUR: '欧洲站真实净到手价', JPY: '日本站真实净到手价' };
    if (npLbl) npLbl.textContent = npLblMktMap[state.marketplace] || npLblCurrMap[pricing.currency] || '真实净到手价';
    var dispPrice = isDecPrice ? pricing.priceAmount : pricing.priceYen;
    if (dispPrice > 0) {
      strip.classList.remove('hidden');
      var sym = pricing.currencySymbol || (isDecPrice ? '$' : '¥');
      var parts = ['标价 ' + sym + (isDecPrice ? dispPrice.toFixed(2) : dispPrice)];
      if (isDecPrice) {
        if (pricing.couponAmount > 0) parts.push('券 -' + sym + pricing.couponAmount.toFixed(2));
        if (pricing.snsAmount > 0) parts.push('S&S -' + sym + pricing.snsAmount.toFixed(2));
        el('npFormula').textContent = parts.join('  ');
        el('npValue').textContent = sym + pricing.netPriceAmount.toFixed(2);
      } else {
        if (pricing.couponYen > 0) parts.push('券 -¥' + pricing.couponYen);
        if (pricing.pointsYen > 0) parts.push('积分 -' + pricing.pointsYen + 'pt');
        el('npFormula').textContent = parts.join('  ');
        el('npValue').textContent = '¥' + pricing.netPriceYen;
      }
    } else {
      strip.classList.add('hidden');
    }
    var banner = el('riskBanner');
    banner.classList.remove('risk-danger', 'risk-warning', 'risk-safe');
    banner.classList.add('risk-' + result.scores.riskLevel);
    if (result.scores.riskLevel === 'danger') {
      el('riskTag').textContent = '🔴 红灯高危';
      el('riskTitle').textContent = '存在高危违规 / 混字或电压红线';
      el('riskSubtitle').textContent = '强烈建议先整改标红项再上架或继续投放广告，以防变狗/客诉。';
    } else if (result.scores.riskLevel === 'warning') {
      el('riskTag').textContent = '🟡 黄灯预警';
      el('riskTitle').textContent = '存在待核验或优化风险项';
      el('riskSubtitle').textContent = isUsMarket()
        ? '建议核实 FCC/CPC/UL/兼容表述并补充美制单位。'
        : '建议核实技適/PSE/兼容表述并优化标点或汉字密度。';
    } else {
      el('riskTag').textContent = '🟢 绿灯通过';
      el('riskTitle').textContent = '未触发违禁词库';
      el('riskSubtitle').textContent = isUsMarket()
        ? '结构、字节、美制单位与英文合规整体良好。'
        : '结构、字节、字形纯净度与四类文字配比整体合规。';
    }
    el('complianceScoreVal').textContent = String(result.scores.complianceScore);
    el('nativeScoreVal').textContent = String(result.scores.nativeScore);
    el('chipHigh').textContent = '高危 ' + result.summary.high;
    el('chipMedium').textContent = '预警 ' + result.summary.medium;
    el('chipLow').textContent = '语感/提示 ' + result.summary.low;
    var hygieneCount = ((result.summary.byCategory && result.summary.byCategory.jp_hygiene) || 0) +
      ((result.summary.byCategory && result.summary.byCategory.us_hygiene) || 0) +
      ((result.summary.byCategory && result.summary.byCategory.eu_hygiene) || 0);
    var hyChip = el('chipHygiene');
    hyChip.classList.toggle('hidden', hygieneCount === 0);
    hyChip.textContent = '混字/电压 ' + hygieneCount;
    var wlChip = el('chipWhitelist');
    var wlCount = result.summary.suppressedWhitelistCount || 0;
    wlChip.classList.toggle('hidden', wlCount === 0);
    wlChip.textContent = '白名单豁免 ' + wlCount;
    setBar(el('barTitle'), el('metricTitle'), result.metrics.titleChars, result.metrics.titleLimit, '', false);
    setBar(el('barHighlights'), el('metricHighlights'), result.metrics.highlightsChars, result.metrics.highlightsLimit, '', false);
    setBar(el('barBytes'), el('metricBytes'), result.metrics.searchTermsBytes, result.metrics.searchTermsLimit, ' B', true);
    var tNoteEl = el('metricTitleNote');
    if (tNoteEl && result.metrics.titleLimitNote) tNoteEl.textContent = result.metrics.titleLimitNote;
    var hNoteEl = el('metricHighlightsNote');
    if (hNoteEl && result.metrics.highlightsLimitNote) hNoteEl.textContent = result.metrics.highlightsLimitNote;
    var emojiVal = el('metricEmoji');
    emojiVal.textContent = result.metrics.emojiCount + ' 个';
    emojiVal.classList.toggle('bad', result.metrics.emojiCount > 0);
    el('metricBullets').textContent = '五点：' + result.metrics.bulletCount + ' 条';
    var ss = result.scriptStats;
    el('segKanji').style.width = ss.kanji.pct + '%';
    el('segHira').style.width = ss.hiragana.pct + '%';
    el('segKata').style.width = ss.katakana.pct + '%';
    el('segAlnum').style.width = ss.alnum.pct + '%';
    el('pctKanji').textContent = ss.kanji.pct + '%';
    el('pctHira').textContent = ss.hiragana.pct + '%';
    el('pctKata').textContent = ss.katakana.pct + '%';
    el('pctAlnum').textContent = ss.alnum.pct + '%';
    var scriptHint = el('scriptHint');
    if (ss.total >= 30 && ss.kanji.pct > 55) {
      scriptHint.textContent = '漢字偏高（中华味警告）';
      scriptHint.className = 'script-hint warn';
    } else if (ss.total >= 30 && ss.katakana.pct < 5) {
      scriptHint.textContent = 'カタカナ偏少';
      scriptHint.className = 'script-hint warn';
    } else {
      scriptHint.textContent = '配比自然均衡';
      scriptHint.className = 'script-hint';
    }
    renderHighlightedText(el('previewTitle'), input.title, result.highlightsMap.title);
    var hlBlock = el('previewHighlightsBlock');
    if (hlBlock) {
      var hasHl = Boolean(input.highlights && String(input.highlights).trim());
      hlBlock.classList.toggle('hidden', !hasHl);
      if (hasHl) {
        renderHighlightedText(el('previewHighlights'), input.highlights, result.highlightsMap.highlights || []);
      }
    }
    var previewBullets = el('previewBullets');
    previewBullets.textContent = '';
    var bulletsArr = Array.isArray(input.bullets) ? input.bullets : [];
    if (bulletsArr.length === 0) {
      var liEmpty = document.createElement('li');
      liEmpty.textContent = '（未检测到五点描述）';
      previewBullets.appendChild(liEmpty);
    } else {
      bulletsArr.forEach(function (b, idx) {
        var li = document.createElement('li');
        renderHighlightedText(li, b, result.highlightsMap.bullets[idx] || []);
        previewBullets.appendChild(li);
      });
    }
    renderFindingsList();
    applyHookVisibility();
  }
  function updateReviewBadge() {
    var cnt = state.reviews.length;
    var badge = el('reviewBadgeCount');
    badge.textContent = String(cnt);
    badge.classList.toggle('hidden', cnt === 0);
    el('reviewPoolMeta').textContent = cnt + ' 条评论';
  }
  function saveReviews() {
    updateReviewBadge();
    return STORAGE.set(STORAGE.KEYS.REVIEW_POOL, state.reviews);
  }
  function renderClusterCard(item, isPain) {
    var card = document.createElement('div');
    card.className = 'cluster-card' + (isPain ? ' pain' + (item.coveredInListing ? ' covered' : '') : '');
    var head = document.createElement('div');
    head.className = 'cluster-head';
    var nm = document.createElement('span');
    nm.className = 'cluster-name';
    nm.textContent = (isPain ? '[' + item.priority + '] ' : '') + item.label;
    var st = document.createElement('span');
    st.className = 'cluster-stats';
    st.textContent = item.count + '条 · ' + item.pct + '% · 热度' + item.weightedScore;
    head.appendChild(nm);
    head.appendChild(st);
    card.appendChild(head);
    var bar = document.createElement('div');
    bar.className = 'cluster-bar';
    var fill = document.createElement('div');
    fill.style.width = Math.min(100, Math.max(8, item.pct)) + '%';
    bar.appendChild(fill);
    card.appendChild(bar);
    var words = document.createElement('div');
    words.className = 'cluster-words';
    words.textContent = '高频原词：' + item.matchedWords.join(' / ');
    card.appendChild(words);
    if (item.samples && item.samples.length > 0) {
      var details = document.createElement('details');
      details.className = 'cluster-details';
      var sum = document.createElement('summary');
      sum.textContent = '查看高赞买家原声（' + item.samples.length + ' 条）';
      details.appendChild(sum);
      var ul = document.createElement('ul');
      ul.className = 'cluster-samples';
      item.samples.forEach(function (smp) {
        var li = document.createElement('li');
        var cnTxt = '';
        if (TRANSLATOR && typeof TRANSLATOR.annotateSingleReview === 'function') {
          var ann = TRANSLATOR.annotateSingleReview({ rating: smp.rating, body: smp.excerpt });
          if (ann && ann.cnSummary && ann.cnSummary.indexOf('未细分命中') === -1) {
            cnTxt = '【中文速读】' + ann.cnSummary + '  ';
          }
        }
        li.textContent = '[' + (smp.rating || '?') + '★ · ' + smp.helpfulVotes + '赞' + (smp.variant ? ' · ' + smp.variant : '') + '] ' + cnTxt + smp.excerpt;
        ul.appendChild(li);
      });
      details.appendChild(ul);
      card.appendChild(details);
    }
    if (isPain) {
      var imm = document.createElement('div');
      imm.className = 'cluster-immune';
      var immTextVal = (isUsMarket() && item.immunizationEn) ? item.immunizationEn : item.immunizationJp;
      var immTxt = document.createElement('span');
      immTxt.textContent = (item.coveredInListing ? '✅ 文案已免疫｜' : '⚠️ 建议补防｜') + immTextVal;
      var cp = document.createElement('button');
      cp.type = 'button';
      cp.className = 'copy-mini-btn';
      cp.textContent = '复制';
      cp.addEventListener('click', function () {
        copyToClipboard(immTextVal, isUsMarket() ? '已复制美站防差评英文预防句' : '已复制日式防差评预防针句');
      });
      imm.appendChild(immTxt);
      imm.appendChild(cp);
      card.appendChild(imm);
    }
    return card;
  }
  function renderReviewAnalysisData(analysis, annotations) {
    state.lastReviewAnalysis = analysis;
    state.cloudReviewAnnotations = annotations || null;
    var ov = analysis.overview;
    el('revAvgLabel').textContent = '均分 ' + ov.avgRating.toFixed(2);
    el('kpiTotal').textContent = String(ov.total);
    el('kpiPos').textContent = String(ov.positiveCount);
    el('kpiNeu').textContent = String(ov.neutralCount);
    el('kpiNeg').textContent = String(ov.negativeCount);
    var starWrap = el('starBarsWrap');
    starWrap.textContent = '';
    [5, 4, 3, 2, 1].forEach(function (star) {
      var cnt = ov.starDist[star] || 0;
      var pct = ov.total > 0 ? Math.round((cnt / ov.total) * 100) : 0;
      var row = document.createElement('div');
      row.className = 'star-row';
      var lbl = document.createElement('span');
      lbl.textContent = star + '★';
      var track = document.createElement('div');
      track.className = 'star-track';
      var fill = document.createElement('div');
      fill.className = 'star-fill' + (star >= 4 ? ' high' : star <= 2 ? ' low' : '');
      fill.style.width = pct + '%';
      track.appendChild(fill);
      var num = document.createElement('span');
      num.textContent = cnt + '';
      row.appendChild(lbl);
      row.appendChild(track);
      row.appendChild(num);
      starWrap.appendChild(row);
    });
    el('revMetaFoot').textContent = 'VP 认证购买：' + ov.verifiedCount + ' 条 ｜ 累计有用赞：' + ov.totalHelpfulVotes;
    el('praiseCountMeta').textContent = analysis.praisePoints.length + ' 维';
    var praiseWrap = el('praiseClustersList');
    praiseWrap.textContent = '';
    if (analysis.praisePoints.length === 0) {
      praiseWrap.appendChild(makeEmptyInline('当前样本未命中明显好评爽点（可继续翻页采集 4〜5★ 评论）。'));
    } else {
      analysis.praisePoints.forEach(function (p) {
        praiseWrap.appendChild(renderClusterCard(p, false));
      });
    }
    el('painCountMeta').textContent = analysis.painPoints.length + ' 维';
    var painWrap = el('painClustersList');
    painWrap.textContent = '';
    if (analysis.painPoints.length === 0) {
      painWrap.appendChild(makeEmptyInline('当前样本未命中 1〜3★ 差评痛点。'));
    } else {
      analysis.painPoints.forEach(function (p) {
        painWrap.appendChild(renderClusterCard(p, true));
      });
    }
    var varWrap = el('variantMatrixWrap');
    varWrap.textContent = '';
    if (analysis.variantBreakdown.length === 0) {
      el('revVariantCard').classList.add('hidden');
    } else {
      el('revVariantCard').classList.remove('hidden');
      var tbl = document.createElement('table');
      tbl.className = 'variant-table';
      var thead = document.createElement('thead');
      var hTr = document.createElement('tr');
      ['变体', '数', '均分', '差评率', '首要痛点'].forEach(function (label) {
        var th = document.createElement('th');
        th.textContent = label;
        hTr.appendChild(th);
      });
      thead.appendChild(hTr);
      tbl.appendChild(thead);
      var tbody = document.createElement('tbody');
      analysis.variantBreakdown.forEach(function (v) {
        var tr = document.createElement('tr');
        var tdName = document.createElement('td');
        tdName.textContent = v.variant;
        var tdCnt = document.createElement('td');
        tdCnt.textContent = String(v.count);
        var tdAvg = document.createElement('td');
        tdAvg.textContent = v.avgRating.toFixed(2);
        var tdNeg = document.createElement('td');
        tdNeg.textContent = v.negRate + '%';
        if (v.negRate >= 35) tdNeg.className = 'neg-hot';
        var tdPain = document.createElement('td');
        tdPain.textContent = v.topPainLabel;
        tr.appendChild(tdName);
        tr.appendChild(tdCnt);
        tr.appendChild(tdAvg);
        tr.appendChild(tdNeg);
        tr.appendChild(tdPain);
        tbody.appendChild(tr);
      });
      tbl.appendChild(tbody);
      varWrap.appendChild(tbl);
    }
    el('wishlistMeta').textContent = analysis.wishlistSignals.length + ' 条';
    var wList = el('wishlistList');
    wList.textContent = '';
    if (analysis.wishlistSignals.length === 0) {
      el('revWishlistCard').classList.add('hidden');
    } else {
      el('revWishlistCard').classList.remove('hidden');
      analysis.wishlistSignals.forEach(function (w) {
        var li = document.createElement('li');
        li.className = 'wish-item';
        var meta = document.createElement('div');
        meta.className = 'wish-meta';
        meta.textContent = '[' + (w.rating || '?') + '★ · ' + w.helpfulVotes + '赞' + (w.variant ? ' · ' + w.variant : '') + ']';
        var txt = document.createElement('div');
        var wishAnn = (TRANSLATOR && typeof TRANSLATOR.annotateSingleReview === 'function')
          ? TRANSLATOR.annotateSingleReview({ rating: w.rating, body: w.snippet })
          : null;
        txt.textContent = (wishAnn && wishAnn.wishNote ? '【中文意图】' + wishAnn.wishNote + ' ｜ 原文：' : '') + w.snippet;
        li.appendChild(meta);
        li.appendChild(txt);
        wList.appendChild(li);
      });
    }
    var imList = el('improvementIdeasList');
    imList.textContent = '';
    if (analysis.improvementIdeas.length === 0) {
      imList.appendChild(makeEmptyInline('暂无足够差评数据推导改良项。'));
    } else {
      analysis.improvementIdeas.forEach(function (im) {
        var card = document.createElement('div');
        card.className = 'idea-card';
        var head = document.createElement('div');
        head.className = 'idea-head';
        var pBadge = document.createElement('span');
        pBadge.className = 'badge ' + (im.priority === 'P0' ? 'badge-high' : 'badge-medium');
        pBadge.textContent = im.priority;
        var title = document.createElement('span');
        title.className = 'idea-title';
        title.textContent = im.title;
        head.appendChild(pBadge);
        head.appendChild(title);
        card.appendChild(head);
        var meta = document.createElement('div');
        meta.className = 'idea-meta';
        meta.textContent = '针对痛点：' + im.targetPain + '（' + im.evidenceCount + ' 条 / ' + im.evidencePct + '%）';
        card.appendChild(meta);
        var act = document.createElement('div');
        act.textContent = im.action;
        card.appendChild(act);
        if (im.keepBaseline && im.keepBaseline.length > 0) {
          var kp = document.createElement('div');
          kp.className = 'idea-proof';
          kp.textContent = '必保好评基线：' + im.keepBaseline.join(' / ');
          card.appendChild(kp);
        }
        imList.appendChild(card);
      });
    }
    var npList = el('newProductIdeasList');
    npList.textContent = '';
    if (analysis.newProductIdeas.length === 0) {
      npList.appendChild(makeEmptyInline('继续多采几页评论后，系统将自动推测可立项的衍生新品方向。'));
    } else {
      analysis.newProductIdeas.forEach(function (np) {
        var card = document.createElement('div');
        card.className = 'idea-card new-prod';
        var title = document.createElement('div');
        title.className = 'idea-title';
        title.textContent = np.title;
        card.appendChild(title);
        var meta = document.createElement('div');
        meta.className = 'idea-meta';
        meta.textContent = np.positioning + ' ｜ 场景：' + np.targetScene;
        card.appendChild(meta);
        var ev = document.createElement('div');
        ev.textContent = '证据：' + np.evidenceSummary;
        card.appendChild(ev);
        var ul = document.createElement('ul');
        ul.className = 'idea-specs';
        np.coreSpecs.forEach(function (sp) {
          var li = document.createElement('li');
          li.textContent = sp;
          ul.appendChild(li);
        });
        card.appendChild(ul);
        if (np.quoteProof) {
          var pr = document.createElement('div');
          pr.className = 'idea-proof';
          pr.textContent = '原声佐证：“' + np.quoteProof + '”';
          card.appendChild(pr);
        }
        npList.appendChild(card);
      });
    }
  }
  function renderReviewWorkspace() {
    updateReviewBadge();
    var hasReviews = state.reviews.length > 0;
    ['revOverviewCard', 'revPraiseCard', 'revPainCard', 'revVariantCard', 'revWishlistCard', 'revIdeasCard'].forEach(function (id) {
      el(id).classList.toggle('hidden', !hasReviews);
    });
    if (!hasReviews) {
      state.lastReviewAnalysis = null;
      state.cloudReviewKey = '';
      return;
    }
    var myListing = state.lastInput || readFormInput();
    if (isCloudBrainActive()) {
      var revSig = state.marketplace + '|' + state.reviews.map(function (r) { return r.id + ':' + (r.zhBody ? 1 : 0); }).join(',') + '|' + (myListing.title || '').slice(0, 40);
      if (state.cloudReviewKey === revSig && state.lastReviewAnalysis) {
        renderReviewAnalysisData(state.lastReviewAnalysis, state.cloudReviewAnnotations);
        return;
      }
      if (!state.auth.token) {
        showRevNotice('云端核心脑模式：请先登录 Pro 账号以执行防反推归因分析。');
        return;
      }
      showRevNotice('正在云端核心脑执行 28 维深度归因（内存即算即焚，0 落盘）...');
      BILLING.analyzeReviewsCloud(state.prefs.apiBase, state.auth.token, state.reviews, myListing, state.marketplace).then(function (res) {
        if (handleSessionInvalid(res, 'revNotice')) return;
        if (handleTrialOrQuotaError(res, showRevNotice)) return;
        if (!res || !res.ok || !res.analysis) {
          showRevNotice((res && res.message) || '云端归因失败，请稍后重试。');
          return;
        }
        state.cloudReviewKey = revSig;
        state.cloudReviewReport = res.reportMarkdown || '';
        state.cloudPrdPrompt = res.prdPrompt || '';
        renderReviewAnalysisData(res.analysis, res.annotations);
        showRevNotice('✅ 云端归因完成（情报库 ' + (res.rulebookVersion || '') + ' · 内存即算即焚）。');
      });
      return;
    }
    var analysis = REV.analyzeReviewPool(state.reviews, myListing);
    renderReviewAnalysisData(analysis, null);
  }
  function handleCaptureReviews(switchToTab) {
    if (!isExtensionEnv()) {
      var res = REV.mergeReviews(state.reviews, RULES.SAMPLE_REVIEWS_DATASET || []);
      state.reviews = res.reviews;
      saveReviews();
      showRevNotice('预览模式已导入 ' + RULES.SAMPLE_REVIEWS_DATASET.length + ' 条模拟评论（新增 ' + res.addedCount + ' / 去重跳过 ' + res.duplicateCount + '）。');
      if (switchToTab) switchTab('reviews');
      else renderReviewWorkspace();
      showToast('已导入演示评论');
      return;
    }
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      function reportError(msg) {
        showRevNotice(msg);
        showNotice(msg);
        showToast(msg.slice(0, 42));
        if (switchToTab) switchTab('reviews');
      }
      if (!tabs || !tabs[0] || typeof tabs[0].id !== 'number') {
        reportError('未能获取当前标签页，请重试。');
        return;
      }
      var tab = tabs[0];
      if (/sellercentral/i.test(String(tab.url || ''))) {
        reportError('安全策略已拦截：绝不读取卖家后台 (Seller Central) 页面。');
        return;
      }
      chrome.scripting.executeScript(
        { target: { tabId: tab.id }, func: EXTRACTOR.extractAmazonJpReviews },
        function (results) {
          if (chrome.runtime && chrome.runtime.lastError) {
            reportError('无法读取当前页面：' + chrome.runtime.lastError.message + '（仅授权公开 Amazon 美/日/英/德/法 5 站页面；若刚升级插件，请先在 chrome://extensions/ 点「刷新」插件并刷新网页）。');
            return;
          }
          var payload = results && results[0] ? results[0].result : null;
          if (!payload || !payload.ok) {
            reportError(payload && payload.message ? payload.message : '未找到评论卡片。');
            return;
          }
          if (payload.data.marketplace && payload.data.marketplace !== state.marketplace) {
            setMarketplace(payload.data.marketplace, true);
          }
          var merged = REV.mergeReviews(state.reviews, payload.data.reviews);
          state.reviews = merged.reviews;
          saveReviews();
          var okMsg =
            '✅ 本页采集完成：新增 ' + merged.addedCount + ' 条，去重跳过 ' + merged.duplicateCount +
            ' 条（累计 ' + state.reviews.length + ' 条）。可手动翻至下一页继续点采集！';
          showRevNotice(okMsg);
          showNotice(okMsg, 'info');
          if (switchToTab) switchTab('reviews');
          else renderReviewWorkspace();
          showToast('新增 ' + merged.addedCount + ' 条评论（共 ' + state.reviews.length + '）');
        }
      );
    });
  }
  function renderInsiderData(gates, rufus, brief) {
    state.lastRegGates = gates || [];
    state.lastRufus = rufus || null;
    state.lastImageBrief = brief || '';
    var badge = el('insiderBadgeCount');
    badge.textContent = String(state.lastRegGates.length);
    badge.classList.toggle('hidden', state.lastRegGates.length === 0);
    el('regGateMeta').textContent = state.lastRegGates.length + ' 项触发';
    var gateWrap = el('regGatesList');
    gateWrap.textContent = '';
    if (state.lastRegGates.length === 0) {
      gateWrap.appendChild(makeEmptyInline(
        isUsMarket()
          ? '当前文案未触发 FCC / CPSC-CPC / UL 4200A / EPA-FIFRA / FDA-MoCRA / Prop 65 特定品类词（上架前仍请核对实物资质）。'
          : '当前文案未触发技適 / PSE / 食品衛生法 / 乳幼児玩具 / 薬機法 / PSC 特定品类词（上架前仍请核对实物资质）。'
      ));
    } else {
      state.lastRegGates.forEach(function (g) {
        var card = document.createElement('div');
        card.className = 'gate-card';
        var head = document.createElement('div');
        head.className = 'gate-head';
        var nm = document.createElement('span');
        nm.className = 'gate-name';
        nm.textContent = g.lawName;
        var trig = document.createElement('span');
        trig.className = 'gate-triggers';
        trig.textContent = (g.triggers || []).join(' / ');
        head.appendChild(nm);
        head.appendChild(trig);
        card.appendChild(head);
        var ul = document.createElement('ul');
        ul.className = 'gate-list-items';
        (g.checklist || []).forEach(function (c) {
          var li = document.createElement('li');
          li.textContent = c;
          ul.appendChild(li);
        });
        card.appendChild(ul);
        var note = document.createElement('p');
        note.className = 'gate-note';
        note.textContent = g.note;
        card.appendChild(note);
        gateWrap.appendChild(card);
      });
    }
    if (rufus) {
      var rBadge = el('rufusScoreBadge');
      rBadge.textContent = rufus.score + ' 分 (' + rufus.passedCount + '/' + rufus.totalCount + ')';
      rBadge.classList.toggle('low', rufus.score < 70);
      var rGrid = el('rufusChecklist');
      rGrid.textContent = '';
      (rufus.items || []).forEach(function (it) {
        var box = document.createElement('div');
        box.className = 'rufus-item ' + (it.present ? 'ok' : 'miss');
        var st = document.createElement('strong');
        st.textContent = (it.present ? '✅ ' : '⚠️ ') + it.label;
        var sp = document.createElement('span');
        sp.textContent = it.present ? '已提供可抓取事实' : it.tip;
        box.appendChild(st);
        box.appendChild(sp);
        rGrid.appendChild(box);
      });
      el('rufusQaPreview').textContent = rufus.qaSnippet || '';
    }
    el('imageBriefPreview').textContent = brief || '';
  }
  function renderInsiderWorkspace() {
    var listing = state.lastInput || readFormInput();
    var gap = state.competitors.length > 0 ? COMP.compareWithCompetitors(listing, state.competitors) : null;
    var painLabels = (state.lastReviewAnalysis && Array.isArray(state.lastReviewAnalysis.painPoints))
      ? state.lastReviewAnalysis.painPoints.slice(0, 4).map(function (p) { return p.label; }).filter(Boolean)
      : [];
    if (isCloudBrainActive()) {
      var gapTerms = (gap && Array.isArray(gap.gapTerms)) ? gap.gapTerms.slice(0, 6).map(function (g) { return g.term; }) : [];
      var insSig = state.marketplace + '|' + (listing.title || '') + '|' + (listing.bullets || []).join('|').slice(0, 120) + '|' + gapTerms.join(',') + '|' + painLabels.join(',');
      if (state.cloudInsiderKey === insSig && state.lastRufus) {
        renderInsiderData(state.lastRegGates, state.lastRufus, state.lastImageBrief);
        return;
      }
      if (!state.auth.token) {
        el('imageBriefPreview').textContent = '请先登录 Pro 或使用免费单品体验，以生成云端作图沟通思路单。';
        return;
      }
      var findings = state.lastResult && Array.isArray(state.lastResult.findings) ? state.lastResult.findings : [];
      BILLING.analyzeInsiderCloud(state.prefs.apiBase, state.auth.token, listing, findings, gapTerms, painLabels, state.marketplace).then(function (res) {
        if (handleSessionInvalid(res)) return;
        if (handleTrialOrQuotaError(res, function (m) { el('imageBriefPreview').textContent = m; })) return;
        if (!res || !res.ok) {
          el('imageBriefPreview').textContent = (res && res.message) || '云端深度体检暂不可用。';
          return;
        }
        state.cloudInsiderKey = insSig;
        renderInsiderData(res.regulatoryGates, res.rufus, res.imageBrief);
      });
      return;
    }
    var activeIns = getActiveInsider();
    var gates = activeIns.detectRegulatoryGates(listing);
    var rufus = activeIns.evaluateRufusReadiness(listing);
    var brief = activeIns.generateImageBrief(listing, state.lastResult, gap, state.lastReviewAnalysis);
    renderInsiderData(gates, rufus, brief);
  }
  function runAnalysis(input, noticeMsg) {
    var hasText =
      (input.title && input.title.length > 0) ||
      (input.highlights && input.highlights.length > 0) ||
      (Array.isArray(input.bullets) && input.bullets.length > 0) ||
      (input.description && input.description.length > 0) ||
      (input.searchTerms && input.searchTerms.length > 0);
    if (!hasText) {
      showNotice('请先输入至少一项文案内容，或点击“高危翻车样本 / 合规参考样本”快速体验。');
      return;
    }
    showNotice(noticeMsg || '', 'info');
    var result = ANALYZER.analyzeListing(input, getAnalyzerOptions());
    renderResult(input, result);
    if (isCloudBrainActive() && state.auth.token && state.auth.user && (state.auth.user.isPro || FEATURES.isTrialActive)) {
      var lsSig = state.marketplace + '|' + (input.title || '') + '|' + (input.bullets || []).join('|').slice(0, 120) + '|' + (input.searchTerms || '').slice(0, 60);
      if (state.cloudListingKey !== lsSig) {
        BILLING.analyzeListingCloud(state.prefs.apiBase, state.auth.token, input, state.marketplace).then(function (res) {
          if (handleSessionInvalid(res)) return;
          if (handleTrialOrQuotaError(res, function (m) { showNotice(m); })) return;
          if (!res || !res.ok || !Array.isArray(res.findings)) {
            showNotice((res && res.message) || '云端规则复核暂不可用（当前仅展示本地基础结果）。');
            return;
          }
          state.cloudListingKey = lsSig;
          var wlSet = Object.create(null);
          (state.whitelist || []).forEach(function (w) { wlSet[String(w || '').trim().toLowerCase()] = true; });
          var filteredCloud = res.findings.filter(function (f) {
            var mKey = String((f && f.matched) || '').trim().toLowerCase();
            if (mKey && wlSet[mKey]) {
              result.summary.suppressedWhitelistCount = (result.summary.suppressedWhitelistCount || 0) + 1;
              return false;
            }
            return true;
          });
          var mergedFindings = ANALYZER.deduplicateFindings(result.findings.concat(filteredCloud));
          result.findings = mergedFindings;
          result.summary.high = mergedFindings.filter(function (f) { return f.severity === 'high'; }).length;
          result.summary.medium = mergedFindings.filter(function (f) { return f.severity === 'medium'; }).length;
          result.summary.low = mergedFindings.filter(function (f) { return f.severity === 'low'; }).length;
          result.summary.total = mergedFindings.length;
          var byCat = Object.create(null);
          mergedFindings.forEach(function (f) {
            byCat[f.category] = (byCat[f.category] || 0) + 1;
          });
          result.summary.byCategory = byCat;
          var penaltyKeys = Object.create(null);
          var cloudPenalty = 0;
          filteredCloud.forEach(function (f) {
            var pk = String(f.category || '') + '|' + String(f.field || '') + '|' + String(f.matched || '').toLowerCase();
            if (penaltyKeys[pk]) return;
            penaltyKeys[pk] = true;
            cloudPenalty += f.severity === 'high' ? 15 : (f.severity === 'medium' ? 6 : 2);
          });
          result.scores.complianceScore = Math.max(0, Math.min(100, result.scores.complianceScore - cloudPenalty));
          result.scores.riskLevel = result.summary.high > 0 ? 'danger' : (result.summary.medium > 0 ? 'warning' : 'safe');
          renderResult(input, result);
          showNotice('已完成本地基础体检 + 云端核心词库复核（情报库 ' + (res.rulebookVersion || '') + ' · 已脱敏 ASIN）。', 'info');
        });
      }
    }
  }
  function reanalyzeIfLoaded() {
    if (state.lastInput) {
      var result = ANALYZER.analyzeListing(state.lastInput, getAnalyzerOptions());
      renderResult(state.lastInput, result);
    }
  }
  function loadSample(key) {
    var activePack = getActiveRules();
    var listings = (activePack && activePack.SAMPLE_LISTINGS) || {};
    var sample = listings[state.marketplace + '_' + key] || listings[key];
    if (!sample) return;
    populateForm(sample);
    runAnalysis(
      {
        _sampleKey: key,
        marketplace: sample.marketplace || state.marketplace,
        currency: sample.currency || (isUsMarket() ? getMarketCurrency() : 'JPY'),
        asin: sample.asin,
        sourceUrl: sample.sourceUrl,
        title: sample.title,
        highlights: sample.highlights,
        bullets: sample.bullets.slice(),
        description: sample.description,
        searchTerms: sample.searchTerms,
        priceYen: sample.priceYen || 0,
        couponText: sample.couponText || '',
        couponYen: sample.couponYen || 0,
        pointsYen: sample.pointsYen || 0,
        netPriceYen: sample.netPriceYen || 0,
        priceAmount: sample.priceAmount || 0,
        couponAmount: sample.couponAmount || 0,
        snsAmount: sample.snsAmount || 0,
        netPriceAmount: sample.netPriceAmount || 0,
        rating: sample.rating || null,
        reviewCount: sample.reviewCount || null,
        visibleReviews: []
      },
      '已载入「' + sample.label + '」（100% 本地检测，0 网络请求）。'
    );
  }
  function updateCompBadge() {
    var count = state.competitors.length;
    var badge = el('compBadgeCount');
    badge.textContent = String(count);
    badge.classList.toggle('hidden', count === 0);
    el('compPoolMeta').textContent = count + ' 个竞品';
  }
  function saveCompetitors() {
    updateCompBadge();
    return STORAGE.set(STORAGE.KEYS.COMPETITOR_POOL, state.competitors);
  }
  function upsertCompetitor(item) {
    if (!item || (!item.title && (!item.bullets || item.bullets.length === 0))) return false;
    var key = item.asin || item.title.slice(0, 24);
    var pricing = COMP.parseJpPricing(item);
    var entry = {
      id: key,
      marketplace: item.marketplace || state.marketplace,
      currency: item.currency || pricing.currency,
      asin: item.asin || '',
      sourceUrl: item.sourceUrl || '',
      brand: item.brand || '',
      title: item.title || '',
      highlights: item.highlights || '',
      bullets: Array.isArray(item.bullets) ? item.bullets.slice(0, 8) : [],
      categoryPath: item.categoryPath || '',
      monthlySalesBadge: item.monthlySalesBadge || '',
      bsrText: item.bsrText || '',
      bsrMain: item.bsrMain || '',
      bsrSub: item.bsrSub || '',
      firstAvailable: item.firstAvailable || '',
      badges: Array.isArray(item.badges) ? item.badges.slice(0, 6) : [],
      sellerName: item.sellerName || '',
      fulfillmentType: item.fulfillmentType || '',
      stockStatus: item.stockStatus || '',
      deliveryNote: item.deliveryNote || '',
      variationCount: Number(item.variationCount) || 0,
      variationTypes: item.variationTypes || '',
      selectedVariant: item.selectedVariant || '',
      dimensions: item.dimensions || '',
      weight: item.weight || '',
      material: item.material || '',
      modelNumber: item.modelNumber || '',
      specs: (item.specs && typeof item.specs === 'object') ? item.specs : {},
      images: Array.isArray(item.images) ? item.images.filter(Boolean).slice(0, 9) : [],
      aplusImages: Array.isArray(item.aplusImages) ? item.aplusImages.filter(Boolean).slice(0, 6) : [],
      aplusType: item.aplusType || '',
      hasBrandStory: Boolean(item.hasBrandStory),
      customersSay: item.customersSay || '',
      videos: Array.isArray(item.videos) ? item.videos.filter(Boolean).slice(0, 8) : [],
      videoCount: Array.isArray(item.videos) ? Math.min(8, item.videos.filter(Boolean).length) : 0,
      visibleReviews: Array.isArray(item.visibleReviews) ? item.visibleReviews.slice(0, 8) : [],
      priceYen: pricing.priceYen,
      listPriceYen: Number(item.listPriceYen) || 0,
      couponText: pricing.couponText,
      couponYen: pricing.couponYen,
      pointsYen: pricing.pointsYen,
      netPriceYen: pricing.netPriceYen,
      priceAmount: pricing.priceAmount,
      listPriceAmount: Number(item.listPriceAmount) || 0,
      discountPct: Number(item.discountPct) || 0,
      dealBadge: item.dealBadge || '',
      couponAmount: pricing.couponAmount,
      snsAmount: pricing.snsAmount,
      netPriceAmount: pricing.netPriceAmount,
      rating: pricing.rating,
      reviewCount: pricing.reviewCount,
      starBreakdown: (item.starBreakdown && typeof item.starBreakdown === 'object') ? item.starBreakdown : {},
      negReviewPct: (item.negReviewPct !== undefined && item.negReviewPct !== null && !isNaN(Number(item.negReviewPct))) ? Number(item.negReviewPct) : null
    };
    state.cloudCompKey = '';
    state.cloudCompIntel = null;
    state.lastRegGates = [];
    state.lastRufus = null;
    state.lastImageBrief = '';
    var idx = state.competitors.findIndex(function (c) { return c.id === key; });
    if (idx >= 0) {
      state.competitors[idx] = entry;
    } else {
      state.competitors.push(entry);
    }
    saveCompetitors();
    return true;
  }
  function renderCrossValidationCard(intel) {
    var card = el('compCrossValCard');
    if (!intel || !intel.crossValidation || state.competitors.length === 0) {
      card.classList.add('hidden');
      return;
    }
    card.classList.remove('hidden');
    var cv = intel.crossValidation;
    var cList = el('cvContradictionsList');
    cList.textContent = '';
    var claims = cv.claimVsReality || [];
    if (claims.length === 0) {
      cList.appendChild(makeEmptyInline('暂无冲突命中（在「评论洞察」多采几页评论后自动交叉比对竞品文案自吹点）。'));
    } else {
      claims.forEach(function (c) {
        var box = document.createElement('div');
        box.className = 'cv-alert-card' + (c.severity === 'high' ? '' : ' med');
        var t = document.createElement('div');
        t.className = 'cv-alert-title';
        t.textContent = (c.severity === 'high' ? '🔴 ' : '🟡 ') + c.topic + '（' + (c.claimAsins || []).join(', ') + '）';
        var ins = document.createElement('div');
        ins.textContent = c.insight;
        var act = document.createElement('div');
        act.className = 'cv-alert-action';
        act.textContent = '反超建议：' + c.counterAction;
        box.appendChild(t);
        box.appendChild(ins);
        box.appendChild(act);
        cList.appendChild(box);
      });
    }
    var consBox = el('cvConsensusBox');
    consBox.textContent = '';
    var cm = cv.consensusMatrix || {};
    [
      { label: '全类目标配', items: cm.mustHaveSpecs || [], cls: '' },
      { label: '高价溢价卖点', items: cm.premiumDrivers || [], cls: 'premium' },
      { label: '共性空白机会', items: cm.marketBlindSpots || [], cls: 'blind' }
    ].forEach(function (row) {
      var rDiv = document.createElement('div');
      rDiv.className = 'cv-cons-row';
      var lbl = document.createElement('span');
      lbl.className = 'cv-cons-lbl';
      lbl.textContent = row.label + '：';
      rDiv.appendChild(lbl);
      if (row.items.length === 0) {
        var dash = document.createElement('span');
        dash.className = 'muted-small';
        dash.textContent = '样本不足';
        rDiv.appendChild(dash);
      } else {
        row.items.forEach(function (val) {
          var p = document.createElement('span');
          p.className = 'cv-pill' + (row.cls ? ' ' + row.cls : '');
          p.textContent = val;
          rDiv.appendChild(p);
        });
      }
      consBox.appendChild(rDiv);
    });
    var lawList = el('cvComplianceList');
    lawList.textContent = '';
    var laws = cv.complianceCrossCheck || [];
    if (laws.length === 0) {
      lawList.appendChild(makeEmptyInline('当前竞品规格表 / 文案 / 评论未交叉命中强制准入词。'));
    } else {
      laws.forEach(function (lw) {
        var box = document.createElement('div');
        box.className = 'cv-alert-card law';
        var t = document.createElement('div');
        t.className = 'cv-alert-title';
        t.textContent = '🛂 ' + lw.lawName + '（命中来源：' + (lw.sources || []).join(' + ') + '）';
        var d = document.createElement('div');
        d.textContent = '触发词：' + (lw.triggers || []).join(' / ') + ' ｜ ' + lw.note;
        box.appendChild(t);
        box.appendChild(d);
        lawList.appendChild(box);
      });
    }
    el('cvStatusMeta').textContent = claims.length + ' 条反差 · ' + laws.length + ' 项法规';
  }
  function renderCompetitorKpisAndTags(intel) {
    var strip = el('compKpiStrip');
    if (!intel || !intel.summary || state.competitors.length === 0) {
      strip.classList.add('hidden');
      return;
    }
    var sm = intel.summary;
    strip.classList.remove('hidden');
    el('compKpiCount').textContent = String(sm.count || 0);
    var avgSymMap = { USD: '$', GBP: '£', EUR: '€', JPY: '¥' };
    var avgCurr = sm.currency || getMarketCurrency();
    var avgSym = avgSymMap[avgCurr] || (avgCurr === 'JPY' ? '¥' : '$');
    el('compKpiAvgPrice').textContent = sm.avgNetPrice
      ? (avgCurr !== 'JPY' ? avgSym + Number(sm.avgNetPrice).toFixed(2) : '¥' + sm.avgNetPrice)
      : '—';
    el('compKpiAvgRating').textContent = sm.avgRating ? ('★' + sm.avgRating) : '—';
    var totalImgCnt = (sm.totalImages || 0) + (sm.totalAplusImages || 0);
    var totalVidCnt = sm.totalVideos || 0;
    el('compKpiImgs').textContent = totalVidCnt > 0 ? (totalImgCnt + '图·' + totalVidCnt + '视') : String(totalImgCnt);
  }
  function getActiveCompetitorIntel() {
    var myListing = state.lastInput || readFormInput();
    if (!isCloudBrainActive()) {
      return COMP.analyzeCompetitorIntelligence(myListing, state.competitors, state.reviews, getAnalyzerOptions());
    }
    return state.cloudCompIntel;
  }
  function renderCompetitorWorkspace() {
    updateCompBadge();
    var listEl = el('compPoolList');
    listEl.textContent = '';
    if (state.competitors.length === 0) {
      var empty = document.createElement('li');
      empty.className = 'empty-inline';
      empty.textContent = '竞品池为空。在商品页点「＋ 加入竞品池」或点击上方“载入 2 个车灯竞品样本”。';
      listEl.appendChild(empty);
    } else {
      state.competitors.forEach(function (comp) {
        var li = document.createElement('li');
        li.className = 'comp-item';
        var main = document.createElement('div');
        main.className = 'comp-item-main';
        if (comp.asin) {
          var asinSpan = document.createElement('span');
          asinSpan.className = 'comp-item-asin';
          asinSpan.textContent = comp.asin;
          main.appendChild(asinSpan);
        }
        var titleSpan = document.createElement('span');
        titleSpan.className = 'comp-item-title';
        titleSpan.textContent = comp.title || '（无标题）';
        main.appendChild(titleSpan);
        var p = COMP.parseJpPricing(comp);
        var pIsDec = p.currency !== 'JPY';
        var pSym = p.currencySymbol || (pIsDec ? '$' : '¥');
        if ((pIsDec ? p.priceAmount : p.priceYen) > 0) {
          var pLine = document.createElement('div');
          pLine.className = 'comp-price-line';
          pLine.textContent = pIsDec
            ? ('标 ' + pSym + p.priceAmount.toFixed(2) +
              (p.couponAmount ? ' -券' + pSym + p.couponAmount.toFixed(2) : '') +
              (p.snsAmount ? ' -S&S' + pSym + p.snsAmount.toFixed(2) : '') +
              ' → 实付 ' + pSym + p.netPriceAmount.toFixed(2) +
              (p.rating !== null ? ' · ★' + p.rating + '(' + (p.reviewCount || 0) + ')' : ''))
            : ('标 ¥' + p.priceYen +
              (p.couponYen ? ' -券¥' + p.couponYen : '') +
              (p.pointsYen ? ' -' + p.pointsYen + 'pt' : '') +
              ' → 实付 ¥' + p.netPriceYen +
              (p.rating !== null ? ' · ★' + p.rating + '(' + (p.reviewCount || 0) + ')' : ''));
          main.appendChild(pLine);
        }
        var tags = document.createElement('div');
        tags.className = 'comp-meta-tags';
        if (comp.brand) {
          var tb = document.createElement('span');
          tb.className = 'comp-tag';
          tb.textContent = comp.brand;
          tags.appendChild(tb);
        }
        if (comp.monthlySalesBadge) {
          var ts = document.createElement('span');
          ts.className = 'comp-tag sales';
          ts.textContent = comp.monthlySalesBadge;
          tags.appendChild(ts);
        }
        var fulfillLbl = comp.fulfillmentType || (Array.isArray(comp.badges) && comp.badges.indexOf('FBA') !== -1 ? 'FBA' : '');
        if (fulfillLbl) {
          var tf = document.createElement('span');
          tf.className = 'comp-tag fba';
          tf.textContent = fulfillLbl;
          tags.appendChild(tf);
        }
        if (comp.aplusType === '高级 A+ (Premium)') {
          var tap = document.createElement('span');
          tap.className = 'comp-tag img';
          tap.textContent = '高级A+';
          tags.appendChild(tap);
        }
        if (comp.dealBadge) {
          var tdl = document.createElement('span');
          tdl.className = 'comp-tag sales';
          tdl.textContent = String(comp.dealBadge).slice(0, 16);
          tags.appendChild(tdl);
        }
        if (typeof comp.negReviewPct === 'number' && comp.negReviewPct >= 12) {
          var tng = document.createElement('span');
          tng.className = 'comp-tag sales';
          tng.textContent = '差评' + comp.negReviewPct + '%';
          tags.appendChild(tng);
        }
        if (comp.variationCount && comp.variationCount > 1) {
          var tvr = document.createElement('span');
          tvr.className = 'comp-tag';
          tvr.textContent = comp.variationCount + '变体';
          tags.appendChild(tvr);
        }
        var imgCnt = Array.isArray(comp.images) ? comp.images.length : 0;
        var apCnt = Array.isArray(comp.aplusImages) ? comp.aplusImages.length : 0;
        if (imgCnt > 0 || apCnt > 0) {
          var ti = document.createElement('span');
          ti.className = 'comp-tag img';
          ti.textContent = imgCnt + '图' + (apCnt > 0 ? '+A' + apCnt : '');
          tags.appendChild(ti);
        }
        var vidCnt = Array.isArray(comp.videos) ? comp.videos.length : 0;
        if (vidCnt > 0) {
          var tv = document.createElement('span');
          tv.className = 'comp-tag img';
          tv.textContent = '🎬 ' + vidCnt + '视频';
          tags.appendChild(tv);
        }
        if (tags.children.length > 0) main.appendChild(tags);
        var delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'mini-del-btn';
        delBtn.textContent = '移除';
        delBtn.addEventListener('click', function () {
          state.competitors = state.competitors.filter(function (c) { return c.id !== comp.id; });
          state.cloudCompKey = '';
          state.cloudCompIntel = null;
          saveCompetitors();
          renderCompetitorWorkspace();
        });
        li.appendChild(main);
        li.appendChild(delBtn);
        listEl.appendChild(li);
      });
    }
    var myListing = state.lastInput || readFormInput();
    var intel = getActiveCompetitorIntel();
    renderCompetitorKpisAndTags(intel);
    renderCrossValidationCard(intel);
    if (isCloudBrainActive() && state.competitors.length > 0 && state.auth.token) {
      var cSig = state.marketplace + '|' + state.competitors.map(function (c) { return c.id; }).join(',') + '|' + state.reviews.length + '|' + (myListing.title || '').slice(0, 30);
      if (state.cloudCompKey !== cSig) {
        BILLING.analyzeCompetitorsCloud(state.prefs.apiBase, state.auth.token, myListing, state.competitors, state.reviews, state.marketplace).then(function (res) {
          if (handleSessionInvalid(res)) return;
          if (handleTrialOrQuotaError(res, function (m) { showToast(m); })) return;
          if (!res || !res.ok || !res.intelligence) return;
          state.cloudCompKey = cSig;
          state.cloudCompIntel = res.intelligence;
          renderCompetitorKpisAndTags(res.intelligence);
          renderCrossValidationCard(res.intelligence);
        });
      }
    }
    var gap = COMP.compareWithCompetitors(myListing, state.competitors);
    state.lastGapAnalysis = gap;
    if (Object.keys(state.selectedGapTerms).length === 0 && gap.gapTerms.length > 0) {
      gap.gapTerms.slice(0, 25).forEach(function (g) {
        state.selectedGapTerms[g.term] = true;
      });
    }
    var gapWrap = el('gapTermsWrap');
    gapWrap.textContent = '';
    if (state.competitors.length === 0) {
      gapWrap.appendChild(makeEmptyInline('先加入至少 1 个竞品即可分析漏埋词根。'));
      el('gapSummaryLabel').textContent = '等待竞品数据';
    } else if (gap.gapTerms.length === 0) {
      gapWrap.appendChild(makeEmptyInline('你的文案已覆盖当前竞品池全部提取词根。'));
      el('gapSummaryLabel').textContent = '0 个漏埋词';
    } else {
      el('gapSummaryLabel').textContent = '共 ' + gap.gapTerms.length + ' 个漏埋词（点选纳入）';
      gap.gapTerms.slice(0, 40).forEach(function (g) {
        var btn = document.createElement('button');
        btn.type = 'button';
        var selected = !!state.selectedGapTerms[g.term];
        btn.className = 'kw-chip' + (selected ? ' selected' : '');
        var dot = document.createElement('span');
        dot.className = 'kw-dot ' + g.scriptType;
        btn.appendChild(dot);
        btn.appendChild(document.createTextNode(g.term));
        var cnt = document.createElement('span');
        cnt.className = 'kw-cnt';
        cnt.textContent = '×' + g.competitorCount;
        btn.appendChild(cnt);
        btn.addEventListener('click', function () {
          if (state.selectedGapTerms[g.term]) delete state.selectedGapTerms[g.term];
          else state.selectedGapTerms[g.term] = true;
          renderCompetitorWorkspace();
          runBuildSearchTerms(true);
        });
        gapWrap.appendChild(btn);
      });
    }
    var sharedWrap = el('sharedTermsWrap');
    sharedWrap.textContent = '';
    if (gap.sharedTerms.length === 0) {
      sharedWrap.appendChild(makeEmptyInline('暂无共同覆盖词'));
    } else {
      gap.sharedTerms.slice(0, 24).forEach(function (s) {
        var chip = document.createElement('span');
        chip.className = 'kw-chip shared';
        var dot = document.createElement('span');
        dot.className = 'kw-dot ' + s.scriptType;
        chip.appendChild(dot);
        chip.appendChild(document.createTextNode(s.term + ' ×' + s.competitorCount));
        sharedWrap.appendChild(chip);
      });
    }
    runBuildSearchTerms(true);
  }
  function runBuildSearchTerms(silent) {
    var myListing = state.lastInput || readFormInput();
    var selectedTerms = Object.keys(state.selectedGapTerms);
    var built = COMP.buildOptimizedSearchTerms(myListing, selectedTerms, {
      marketplace: state.marketplace,
      maxBytes: isUsMarket() ? 245 : 490,
      analyzerOptions: getAnalyzerOptions()
    });
    el('builtSearchTerms').value = built.text;
    var label = el('builtBytesLabel');
    label.textContent = built.bytes + ' / ' + built.limit + ' B';
    label.classList.toggle('over', built.bytes >= built.limit);
    var stats = el('builderStats');
    stats.textContent = '';
    stats.appendChild(makeStatPill('已纳入 ' + built.includedCount + ' 词', 'safe-filtered'));
    stats.appendChild(makeStatPill('去重标题词 ' + built.skippedTitleDupCount, ''));
    if (built.skippedRiskCount > 0) {
      stats.appendChild(makeStatPill('拦截高危词 ' + built.skippedRiskCount + ' (' + built.skippedRiskTerms.slice(0, 3).join(',') + ')', 'warn-filtered'));
    }
    if (built.droppedOverflowCount > 0) {
      stats.appendChild(makeStatPill('超 ' + built.maxBytes + 'B 截断 ' + built.droppedOverflowCount, 'warn-filtered'));
    }
    if (!silent) {
      showToast('已重组为 ' + built.bytes + ' Bytes 合规后台词');
    }
  }
  function makeStatPill(text, extraClass) {
    var span = document.createElement('span');
    span.className = 'stat-pill' + (extraClass ? ' ' + extraClass : '');
    span.textContent = text;
    return span;
  }
  function renderCustomRulesAndWhitelist() {
    el('customRulesCount').textContent = state.customRules.length + ' 条';
    var ruleList = el('customRulesList');
    ruleList.textContent = '';
    if (state.customRules.length === 0) {
      var empty = document.createElement('li');
      empty.className = 'empty-inline';
      empty.textContent = '暂无自定义违禁词，可按自家类目补充。';
      ruleList.appendChild(empty);
    } else {
      state.customRules.forEach(function (rule) {
        var li = document.createElement('li');
        li.className = 'rule-item';
        var main = document.createElement('div');
        main.className = 'rule-item-main';
        var b = document.createElement('span');
        b.className = 'badge badge-' + rule.severity;
        b.textContent = rule.severity === 'high' ? '高危' : rule.severity === 'medium' ? '预警' : '提示';
        main.appendChild(b);
        main.appendChild(document.createTextNode(' '));
        var kw = document.createElement('strong');
        kw.textContent = rule.keyword;
        main.appendChild(kw);
        if (rule.reason) {
          var r = document.createElement('div');
          r.className = 'muted-small';
          r.textContent = rule.reason;
          main.appendChild(r);
        }
        var del = document.createElement('button');
        del.type = 'button';
        del.className = 'mini-del-btn';
        del.textContent = '删除';
        del.addEventListener('click', function () {
          state.customRules = state.customRules.filter(function (x) { return x.id !== rule.id; });
          STORAGE.set(STORAGE.KEYS.CUSTOM_RULES, state.customRules);
          renderCustomRulesAndWhitelist();
          reanalyzeIfLoaded();
        });
        li.appendChild(main);
        li.appendChild(del);
        ruleList.appendChild(li);
      });
    }
    el('whitelistCount').textContent = state.whitelist.length + ' 个';
    var wlWrap = el('whitelistWrap');
    wlWrap.textContent = '';
    if (state.whitelist.length === 0) {
      wlWrap.appendChild(makeEmptyInline('暂无白名单豁免词'));
    } else {
      state.whitelist.forEach(function (word) {
        var chip = document.createElement('span');
        chip.className = 'kw-chip wl-chip';
        chip.appendChild(document.createTextNode(word));
        var x = document.createElement('button');
        x.type = 'button';
        x.className = 'wl-del';
        x.textContent = '×';
        x.setAttribute('aria-label', '移除 ' + word);
        x.addEventListener('click', function () {
          state.whitelist = state.whitelist.filter(function (w) { return w !== word; });
          STORAGE.set(STORAGE.KEYS.WHITELIST, state.whitelist);
          renderCustomRulesAndWhitelist();
          reanalyzeIfLoaded();
        });
        chip.appendChild(x);
        wlWrap.appendChild(chip);
      });
    }
  }
  function extractFromCurrentTab(onSuccess) {
    if (!isExtensionEnv()) {
      showNotice('当前处于网页预览模式（非 Chrome 插件环境）。可在左侧 Demo 页切换商品并点击模拟扫描，或使用“载入样本”。', 'info');
      return;
    }
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      if (!tabs || !tabs[0] || typeof tabs[0].id !== 'number') {
        showNotice('未能获取当前标签页，请重试或改用“预检”手动粘贴。');
        return;
      }
      var tab = tabs[0];
      if (/sellercentral/i.test(String(tab.url || ''))) {
        showNotice('安全策略已拦截：本插件绝不读取卖家后台 (Seller Central) 页面。请切换至公开前台商品页使用。');
        return;
      }
      chrome.scripting.executeScript(
        { target: { tabId: tab.id }, func: EXTRACTOR.extractAmazonJpProduct },
        function (results) {
          if (chrome.runtime && chrome.runtime.lastError) {
            showNotice('无法读取当前页面：' + chrome.runtime.lastError.message + '（仅授权公开 Amazon 美/日/英/德/法 5 站商品页；若刚升级插件，请先在 chrome://extensions/ 点「刷新」插件并刷新当前网页）。');
            return;
          }
          var payload = results && results[0] ? results[0].result : null;
          if (!payload || !payload.ok) {
            var curDomain = (MARKET_META[state.marketplace] || MARKET_META.us).domain;
            showNotice(payload && payload.message ? payload.message : '未能提取商品信息，请打开当前站点 ' + curDomain + ' 的 /dp/ASIN 商品页（支持美/日/英/德/法 5 站）。');
            return;
          }
          onSuccess(payload.data);
        }
      );
    });
  }
  function handleScanCurrentTab() {
    if (!isExtensionEnv()) {
      switchTab('manual');
      showNotice('预览模式已切换至手动预检，也可点击左侧「模拟点击插件扫描当前页」。', 'info');
      return;
    }
    extractFromCurrentTab(function (data) {
      if (data.marketplace && data.marketplace !== state.marketplace) {
        setMarketplace(data.marketplace, true);
      }
      populateForm(data);
      var mktName = (MARKET_META[data.marketplace] || MARKET_META.jp).domain;
      var asinTag = data.asin ? ' · ' + data.asin : '';
      var note = data.compactViewNoBullets
        ? '已完成本地离线扫描（' + mktName + asinTag + '）· 当前窄屏/预览视图折叠了五点描述，点击左侧「See all details」或拉宽网页窗口后重扫可抓全五点。'
        : '已完成本地离线扫描（' + mktName + asinTag + '）· 0 字节上传。';
      runAnalysis(data, note);
    });
  }
  function handleAddCompetitor() {
    if (!isExtensionEnv()) {
      var candidate = state.lastInput || readFormInput();
      if (candidate && (candidate.title || (candidate.bullets && candidate.bullets.length))) {
        upsertCompetitor(candidate);
        state.selectedGapTerms = Object.create(null);
        showToast('已加入本地竞品池（当前 ' + state.competitors.length + ' 个）');
        renderCompetitorWorkspace();
      } else {
        showNotice('请先在左侧 Demo 页点击扫描，或载入样本后再加入竞品池。', 'info');
      }
      return;
    }
    extractFromCurrentTab(function (data) {
      if (data.marketplace && data.marketplace !== state.marketplace) {
        setMarketplace(data.marketplace, true);
      }
      upsertCompetitor(data);
      state.selectedGapTerms = Object.create(null);
      showNotice('已将 ' + (data.asin || '当前竞品') + ' 加入本地竞品池（共 ' + state.competitors.length + ' 个）。', 'info');
      showToast('已加入本地竞品池');
    });
  }
  function getCurrentExtVersion() {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') {
        var m = chrome.runtime.getManifest();
        if (m && m.version) return String(m.version);
      }
    } catch (_e) {}
    return '1.2.2';
  }
  function compareSemver(a, b) {
    var pa = String(a || '0.0.0').replace(/^v/i, '').split('.').map(function (x) { return parseInt(x, 10) || 0; });
    var pb = String(b || '0.0.0').replace(/^v/i, '').split('.').map(function (x) { return parseInt(x, 10) || 0; });
    var len = Math.max(pa.length, pb.length, 3);
    for (var i = 0; i < len; i++) {
      var va = pa[i] || 0;
      var vb = pb[i] || 0;
      if (va > vb) return 1;
      if (va < vb) return -1;
    }
    return 0;
  }
  function isSafeDownloadUrl(url) {
    var s = String(url || '').trim();
    return /^https:\/\//i.test(s) || /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\//i.test(s);
  }
  function checkForAppUpdate(manual) {
    if (FEATURES_MOD.ACTIVE_EDITION === 'free_public') {
      if (manual) showToast('当前为 0 联网免费测试版，联系微信 ' + (FEATURES_MOD.CONTACT_INFO || 'Shokouji525') + ' 获取新版');
      return;
    }
    if (!BILLING || typeof BILLING.getLatestVersion !== 'function') return;
    if (manual) showToast('正在检查最新版本...');
    BILLING.getLatestVersion(state.prefs.apiBase).then(function (res) {
      if (!res || !res.ok || !res.latestVersion) {
        if (manual) showToast('检查更新失败，请稍后重试');
        return;
      }
      var curVer = getCurrentExtVersion();
      if (compareSemver(res.latestVersion, curVer) > 0) {
        var isForced = Boolean(res.minVersion && compareSemver(res.minVersion, curVer) > 0);
        if (!manual && !isForced && state.prefs.dismissedUpdateVersion === res.latestVersion) {
          return;
        }
        state.latestUpdate = Object.assign({}, res, { _forced: isForced });
        el('updateBannerTitle').textContent = (isForced ? '⚠️ 重要更新 v' : '🆕 发现新版本 v') + res.latestVersion + '（当前 v' + curVer + '）';
        el('updateBannerNotes').textContent = res.notes || '包含最新站点适配、合规规则与体验优化。';
        var dlBtn = el('downloadUpdateBtn');
        var canDl = Boolean(res.downloadAvailable && isSafeDownloadUrl(res.downloadUrl));
        dlBtn.classList.toggle('hidden', !canDl);
        el('dismissUpdateBtn').classList.toggle('hidden', isForced);
        el('updateBanner').classList.remove('hidden');
      } else {
        el('updateBanner').classList.add('hidden');
        if (manual) showToast('✅ 当前已是最新版本 (v' + curVer + ')');
      }
    });
  }
  var BYOK_DEFAULT_MODELS = {
    deepseek: 'deepseek-chat',
    openai: 'gpt-4o-mini',
    siliconflow: 'deepseek-ai/DeepSeek-V3',
    dashscope: 'qwen-plus',
    moonshot: 'moonshot-v1-8k',
    openrouter: 'deepseek/deepseek-chat'
  };
  function isByokActive() {
    return Boolean(state.byok && state.byok.enabled && String(state.byok.apiKey || '').trim());
  }
  function updateAiDeepChannelBadge() {
    var badge = el('aiDeepChannelBadge');
    if (!badge) return;
    if (isByokActive()) {
      badge.textContent = '自带 Key · ' + (state.byok.provider || 'deepseek');
      return;
    }
    var q = state.auth.user && state.auth.user.aiDiagQuota;
    if (state.auth.user && state.auth.user.isPro && q && q.limit > 0) {
      badge.textContent = '官方 DeepSeek · 剩' + q.remaining + '/' + q.limit;
    } else {
      badge.textContent = '官方 DeepSeek';
    }
  }
  function renderByokSettings() {
    var tog = el('byokEnabledToggle');
    var prov = el('byokProviderSelect');
    var mod = el('byokModelInput');
    var key = el('byokKeyInput');
    if (tog) tog.checked = Boolean(state.byok.enabled);
    if (prov) prov.value = state.byok.provider || 'deepseek';
    if (mod) mod.value = state.byok.model || BYOK_DEFAULT_MODELS[state.byok.provider] || 'deepseek-chat';
    if (key) key.value = state.byok.apiKey || '';
    updateAiDeepChannelBadge();
  }
  function buildAiDeepMarkdown(diag, meta) {
    if (!diag) return '';
    var v = diag.verdict || {};
    var lines = [
      '# AMZ Listing Guard — AI 资深运营总监深度诊断报告',
      '',
      '- **站点**：' + (MARKET_META[state.marketplace] ? MARKET_META[state.marketplace].domain : state.marketplace.toUpperCase()),
      '- **渠道**：' + (meta && meta.source === 'byok' ? ('自带 Key (' + (meta.provider || '') + '/' + (meta.model || '') + ')') : ('官方 AI (' + ((meta && meta.model) || 'deepseek-chat') + ')')),
      '- **转化力综合分**：' + (v.conversionScore !== undefined ? v.conversionScore : '-') + ' / 100',
      '- **总评**：' + (v.headline || ''),
      '- **定价带判断**：' + (v.pricePosition || ''),
      ''
    ];
    if ((diag.hiddenCompliance || []).length) {
      lines.push('## 一、隐性合规语义复审');
      diag.hiddenCompliance.forEach(function (it, i) {
        lines.push((i + 1) + '. **' + it.risk + '**（原文：' + it.evidence + '） → ' + it.fix);
      });
      lines.push('');
    }
    if ((diag.ctrCvrIssues || []).length) {
      lines.push('## 二、CTR / CVR 转化短板');
      diag.ctrCvrIssues.forEach(function (it, i) {
        lines.push((i + 1) + '. [' + it.dimension + '] ' + it.issue + ' → ' + it.action);
      });
      lines.push('');
    }
    if ((diag.bulletRewrites || []).length) {
      lines.push('## 三、成品五点改写（可直接贴前台）');
      diag.bulletRewrites.forEach(function (it) {
        lines.push('- **Bullet #' + it.index + '**（原问题：' + it.originalIssue + '）：' + it.rewritten + '  \n  *思路：' + it.cnExplain + '*');
      });
      lines.push('');
    }
    if ((diag.rufusQa || []).length) {
      lines.push('## 四、零占位符 Rufus Q&A');
      diag.rufusQa.forEach(function (it) {
        lines.push('Q: ' + it.q + '\nA: ' + it.a + '\n');
      });
    }
    if ((diag.imageStoryboard || []).length) {
      lines.push('## 五、主副图分镜脚本');
      diag.imageStoryboard.forEach(function (it) {
        lines.push('- **' + it.slot + '**：' + it.visual + ' ｜ 短标：' + it.headline + ' ｜ 避雷：' + it.avoid);
      });
    }
    return lines.join('\n');
  }
  function renderAiDeepDiagnosis(diag, meta) {
    var box = el('aiDeepResultBox');
    var copyBtn = el('copyAiDeepMdBtn');
    if (!box) return;
    box.textContent = '';
    if (!diag) {
      box.classList.add('hidden');
      if (copyBtn) copyBtn.classList.add('hidden');
      return;
    }
    box.classList.remove('hidden');
    if (copyBtn) copyBtn.classList.remove('hidden');
    var v = diag.verdict || {};
    var vCard = document.createElement('div');
    vCard.className = 'ai-verdict-box';
    var vMain = document.createElement('div');
    vMain.className = 'ai-verdict-main';
    var vHead = document.createElement('strong');
    vHead.textContent = v.headline || '已完成深度诊断';
    var vSub = document.createElement('div');
    vSub.className = 'ai-verdict-sub';
    vSub.textContent = '定价判断：' + (v.pricePosition || '待补充竞品');
    vMain.appendChild(vHead);
    vMain.appendChild(vSub);
    var vScore = document.createElement('div');
    vScore.className = 'ai-score-circle';
    var vsStrong = document.createElement('strong');
    vsStrong.textContent = String(v.conversionScore !== undefined ? v.conversionScore : '-');
    var vsLbl = document.createElement('span');
    vsLbl.textContent = '转化分';
    vScore.appendChild(vsStrong);
    vScore.appendChild(vsLbl);
    vCard.appendChild(vMain);
    vCard.appendChild(vScore);
    box.appendChild(vCard);
    if ((diag.hiddenCompliance || []).length) {
      var s1 = document.createElement('div');
      s1.className = 'ai-section';
      var t1 = document.createElement('div');
      t1.className = 'ai-section-title';
      t1.textContent = '🕵️ 隐性合规语义复审（正则盲区）';
      s1.appendChild(t1);
      diag.hiddenCompliance.forEach(function (it) {
        var c = document.createElement('div');
        c.className = 'ai-item-card';
        var st = document.createElement('strong');
        st.textContent = it.risk;
        var p = document.createElement('div');
        p.textContent = (it.evidence ? '原文：「' + it.evidence + '」 → ' : '') + it.fix;
        c.appendChild(st);
        c.appendChild(p);
        s1.appendChild(c);
      });
      box.appendChild(s1);
    }
    if ((diag.ctrCvrIssues || []).length) {
      var s2 = document.createElement('div');
      s2.className = 'ai-section';
      var t2 = document.createElement('div');
      t2.className = 'ai-section-title';
      t2.textContent = '📉 CTR / CVR 转化短板';
      s2.appendChild(t2);
      diag.ctrCvrIssues.forEach(function (it) {
        var c = document.createElement('div');
        c.className = 'ai-item-card cvr';
        var st = document.createElement('strong');
        st.textContent = '[' + it.dimension + '] ' + it.issue;
        var p = document.createElement('div');
        p.textContent = '优化：' + it.action;
        c.appendChild(st);
        c.appendChild(p);
        s2.appendChild(c);
      });
      box.appendChild(s2);
    }
    if ((diag.bulletRewrites || []).length) {
      var s3 = document.createElement('div');
      s3.className = 'ai-section';
      var t3 = document.createElement('div');
      t3.className = 'ai-section-title';
      t3.textContent = '✍️ 成品五点改写（复制即可贴前台）';
      s3.appendChild(t3);
      diag.bulletRewrites.forEach(function (it) {
        var c = document.createElement('div');
        c.className = 'ai-rewrite-box';
        var hd = document.createElement('div');
        hd.className = 'ai-rewrite-head';
        var lbl = document.createElement('strong');
        lbl.textContent = 'Bullet #' + it.index + ' · ' + (it.originalIssue || '优化重写');
        var cp = document.createElement('button');
        cp.type = 'button';
        cp.className = 'copy-mini-btn';
        cp.textContent = '复制';
        cp.addEventListener('click', function () { copyToClipboard(it.rewritten, '已复制 Bullet #' + it.index + ' 成品改写'); });
        hd.appendChild(lbl);
        hd.appendChild(cp);
        var rw = document.createElement('div');
        rw.textContent = it.rewritten;
        var ex = document.createElement('div');
        ex.className = 'muted-small';
        ex.textContent = '思路：' + (it.cnExplain || '');
        c.appendChild(hd);
        c.appendChild(rw);
        c.appendChild(ex);
        s3.appendChild(c);
      });
      box.appendChild(s3);
    }
    if ((diag.rufusQa || []).length) {
      var s4 = document.createElement('div');
      s4.className = 'ai-section';
      var h4 = document.createElement('div');
      h4.className = 'ai-rewrite-head';
      var t4 = document.createElement('div');
      t4.className = 'ai-section-title';
      t4.textContent = '💬 零占位符 Rufus Q&A';
      var cpQa = document.createElement('button');
      cpQa.type = 'button';
      cpQa.className = 'copy-mini-btn';
      cpQa.textContent = '复制全部';
      var qaText = diag.rufusQa.map(function (q) { return 'Q: ' + q.q + '<br>A: ' + q.a; }).join('<br><br>');
      cpQa.addEventListener('click', function () { copyToClipboard(qaText, '已复制零占位符 Rufus Q&A'); });
      h4.appendChild(t4);
      h4.appendChild(cpQa);
      s4.appendChild(h4);
      diag.rufusQa.forEach(function (q) {
        var row = document.createElement('div');
        row.className = 'ai-storyboard-row';
        var qs = document.createElement('strong');
        qs.textContent = 'Q: ' + q.q;
        var ans = document.createElement('div');
        ans.textContent = 'A: ' + q.a;
        row.appendChild(qs);
        row.appendChild(ans);
        s4.appendChild(row);
      });
      box.appendChild(s4);
    }
    if ((diag.imageStoryboard || []).length) {
      var s5 = document.createElement('div');
      s5.className = 'ai-section';
      var t5 = document.createElement('div');
      t5.className = 'ai-section-title';
      t5.textContent = '🎨 落地主副图分镜脚本';
      s5.appendChild(t5);
      diag.imageStoryboard.forEach(function (it) {
        var row = document.createElement('div');
        row.className = 'ai-storyboard-row';
        var st = document.createElement('strong');
        st.textContent = it.slot + '｜' + (it.headline || '');
        var ds = document.createElement('div');
        ds.textContent = '画面：' + it.visual + (it.avoid ? ' ｜ 避雷：' + it.avoid : '');
        row.appendChild(st);
        row.appendChild(ds);
        s5.appendChild(row);
      });
      box.appendChild(s5);
    }
    var foot = document.createElement('div');
    foot.className = 'muted-small';
    foot.textContent = meta && meta.source === 'byok'
      ? ('已完成 · 通道：个人自带 Key (' + meta.provider + ' / ' + meta.model + '，未扣官方额度)')
      : ('已完成 · 通道：官方 ' + ((meta && meta.model) || 'deepseek-chat'));
    box.appendChild(foot);
  }
  function initEvents() {
    if (el('byokProviderSelect')) {
      el('byokProviderSelect').addEventListener('change', function () {
        var pv = el('byokProviderSelect').value || 'deepseek';
        if (el('byokModelInput')) el('byokModelInput').value = BYOK_DEFAULT_MODELS[pv] || 'deepseek-chat';
      });
    }
    if (el('saveByokBtn')) {
      el('saveByokBtn').addEventListener('click', function () {
        var prov = el('byokProviderSelect').value || 'deepseek';
        var model = el('byokModelInput').value.trim() || BYOK_DEFAULT_MODELS[prov] || 'deepseek-chat';
        var apiKey = el('byokKeyInput').value.trim();
        var enabled = Boolean(el('byokEnabledToggle').checked);
        if (enabled && !apiKey) {
          showInlineNotice('byokNotice', '启用自带 Key 前请先填写有效的 API Key（如 sk-...）。');
          return;
        }
        state.byok = { enabled: enabled, provider: prov, model: model, apiKey: apiKey };
        STORAGE.set(STORAGE.KEYS.BYOK_AI, state.byok);
        updateAiDeepChannelBadge();
        showInlineNotice('byokNotice', enabled
          ? ('✅ 已保存并启用个人通道：' + prov + ' / ' + model + '（仅存本机，服务器内存透传不落盘）。')
          : '已保存配置（当前未启用个人通道，默认走官方 DeepSeek）。');
        showToast('已保存自定义 AI 配置');
      });
    }
    if (el('clearByokBtn')) {
      el('clearByokBtn').addEventListener('click', function () {
        state.byok = { enabled: false, provider: 'deepseek', model: 'deepseek-chat', apiKey: '' };
        STORAGE.set(STORAGE.KEYS.BYOK_AI, state.byok);
        renderByokSettings();
        showInlineNotice('byokNotice', '已清空本机保存的 API Key。');
        showToast('已清空 API Key');
      });
    }
    if (el('runAiDeepBtn')) {
      el('runAiDeepBtn').addEventListener('click', function () {
        var listing = state.lastInput || readFormInput();
        if (!listing.title && !(listing.bullets && listing.bullets.length)) {
          showInlineNotice('aiDeepNotice', '请先在「扫描」或「预检」中载入一条商品文案再启动深度诊断。');
          showToast('请先扫描或输入商品文案');
          return;
        }
        if (!state.auth.token) {
          showInlineNotice('aiDeepNotice', '请先登录邮箱账号（新账号自带免费体验额度，Pro 会员可配自带 Key 无限用）。');
          switchTab('account');
          return;
        }
        var btn = el('runAiDeepBtn');
        btn.disabled = true;
        btn.textContent = 'AI 深度分析中...';
        showInlineNotice('aiDeepNotice', isByokActive()
          ? ('正在通过你的个人 Key (' + state.byok.provider + ') 深度诊断，服务器 0 落盘...')
          : '正在调用云端 DeepSeek 深度诊断（约 5–15 秒，请稍候）...');
        var findings = state.lastResult && Array.isArray(state.lastResult.findings) ? state.lastResult.findings : [];
        BILLING.analyzeAiDeepCloud(state.prefs.apiBase, state.auth.token, {
          marketplace: state.marketplace,
          listing: listing,
          findings: findings,
          competitors: state.competitors.slice(0, 5),
          reviews: state.reviews.slice(0, 12)
        }, state.byok).then(function (res) {
          btn.disabled = false;
          btn.textContent = '🧠 启动 AI 深度诊断';
          if (handleSessionInvalid(res, 'aiDeepNotice')) return;
          if (handleTrialOrQuotaError(res, function (m) { showInlineNotice('aiDeepNotice', m); })) return;
          if (!res || !res.ok || !res.diagnosis) {
            showInlineNotice('aiDeepNotice', (res && res.message) || 'AI 深度诊断暂不可用，请稍后重试。');
            return;
          }
          if (res.aiDiagQuota && state.auth.user) {
            state.auth.user.aiDiagQuota = res.aiDiagQuota;
            saveAuthSession();
          }
          updateAiDeepChannelBadge();
          state.lastAiDeep = { diagnosis: res.diagnosis, source: res.source, provider: res.provider, model: res.model };
          showInlineNotice('aiDeepNotice', '');
          renderAiDeepDiagnosis(res.diagnosis, state.lastAiDeep);
          showToast('🧠 AI 深度诊断完成');
        });
      });
    }
    if (el('copyAiDeepMdBtn')) {
      el('copyAiDeepMdBtn').addEventListener('click', function () {
        if (!state.lastAiDeep) return;
        copyToClipboard(buildAiDeepMarkdown(state.lastAiDeep.diagnosis, state.lastAiDeep), '已复制 AI 深度诊断报告 (MD)');
      });
    }
    if (el('toggleUpdateStepsBtn')) {
      el('toggleUpdateStepsBtn').addEventListener('click', function () {
        var steps = el('updateGuideSteps');
        if (steps) steps.classList.toggle('hidden');
      });
    }
    if (el('downloadUpdateBtn')) {
      el('downloadUpdateBtn').addEventListener('click', function () {
        var upd = state.latestUpdate;
        if (!upd || !isSafeDownloadUrl(upd.downloadUrl)) {
          showToast('暂无可用下载地址，请联系微信 ' + (FEATURES_MOD.CONTACT_INFO || 'Shokouji525'));
          return;
        }
        window.open(upd.downloadUrl, '_blank', 'noopener');
        if (el('updateGuideSteps')) el('updateGuideSteps').classList.remove('hidden');
        showToast('已开始下载 amz-listing-guard-pro.zip！请解压后全选内部文件粘贴替换原目录，再去扩展页点「刷新」');
      });
    }
    if (el('dismissUpdateBtn')) {
      el('dismissUpdateBtn').addEventListener('click', function () {
        el('updateBanner').classList.add('hidden');
        if (state.latestUpdate && !state.latestUpdate._forced && state.latestUpdate.latestVersion) {
          state.prefs.dismissedUpdateVersion = state.latestUpdate.latestVersion;
          STORAGE.set(STORAGE.KEYS.PREFS, state.prefs);
        }
      });
    }
    if (el('checkUpdateBtn')) {
      el('checkUpdateBtn').addEventListener('click', function () {
        checkForAppUpdate(true);
      });
    }
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && state.auth.token && !(state.auth.user && state.auth.user.isPro)) {
        syncAuthProfileFromServer(false);
      }
    });
    window.addEventListener('focus', function () {
      if (!document.hidden && state.auth.token && !(state.auth.user && state.auth.user.isPro)) {
        syncAuthProfileFromServer(false);
      }
    });
    el('privacyBadge').addEventListener('click', function () {
      var pop = el('privacyPopover');
      var willOpen = pop.classList.contains('hidden');
      pop.classList.toggle('hidden', !willOpen);
      el('privacyBadge').setAttribute('aria-expanded', String(willOpen));
    });
    el('closePrivacyBtn').addEventListener('click', function () {
      el('privacyPopover').classList.add('hidden');
      el('privacyBadge').setAttribute('aria-expanded', 'false');
    });
    el('mktUsBtn').addEventListener('click', function () { setMarketplace('us'); });
    el('mktJpBtn').addEventListener('click', function () { setMarketplace('jp'); });
    el('mktUkBtn').addEventListener('click', function () { setMarketplace('uk'); });
    el('mktDeBtn').addEventListener('click', function () { setMarketplace('de'); });
    el('mktFrBtn').addEventListener('click', function () { setMarketplace('fr'); });
    el('tabScan').addEventListener('click', function () { switchTab('scan'); });
    el('tabManual').addEventListener('click', function () { switchTab('manual'); });
    el('tabReviews').addEventListener('click', function () { switchTab('reviews'); });
    el('tabInsider').addEventListener('click', function () { switchTab('insider'); });
    el('tabCompetitor').addEventListener('click', function () { switchTab('competitor'); });
    el('tabSettings').addEventListener('click', function () {
      switchTab(state.activeTab === 'settings' ? 'scan' : 'settings');
    });
    el('accountBadge').addEventListener('click', function () {
      if (FEATURES.id === 'free_public' && !FEATURES.isCommercialActive) {
        switchTab(state.activeTab === 'account' ? 'scan' : 'account');
        return;
      }
      switchTab(state.activeTab === 'account' ? 'scan' : 'account');
    });
    el('paywallUpgradeBtn').addEventListener('click', function () {
      switchTab('account');
    });
    el('paywallContactBtn').addEventListener('click', function () {
      var contact = FEATURES_MOD.CONTACT_INFO || 'Shokouji525';
      copyToClipboard(contact, '已复制微信 ' + contact + '，欢迎添加咨询或领兑换码');
    });
    el('copyHookWechatBtn').addEventListener('click', function () {
      var contact = FEATURES_MOD.CONTACT_INFO || 'Shokouji525';
      copyToClipboard(contact, '已复制微信 ' + contact);
    });
    el('copyWechatCheckoutBtn').addEventListener('click', function () {
      var contact = FEATURES_MOD.CONTACT_INFO || 'Shokouji525';
      copyToClipboard(contact, '已复制微信 ' + contact);
    });
    el('jumpInsiderBtn').addEventListener('click', function () { switchTab('insider'); });
    el('jumpReviewsBtn').addEventListener('click', function () { switchTab('reviews'); });
    if (el('mktMismatchBanner')) {
      el('mktMismatchBanner').addEventListener('click', function () {
        if (state.lastInput && state.lastInput._sampleKey) {
          delete state.lastInput._sampleKey;
        }
        setMarketplace('jp');
      });
    }
    el('sendOtpBtn').addEventListener('click', function () {
      var email = el('authEmailInput').value.trim();
      if (!email) return showInlineNotice('authNotice', '请先输入邮箱地址。');
      var sendBtn = el('sendOtpBtn');
      sendBtn.disabled = true;
      sendBtn.textContent = '发送中...';
      showInlineNotice('authNotice', '正在发送验证码...');
      BILLING.sendCode(state.prefs.apiBase, email).then(function (res) {
        if (!res || !res.ok) {
          sendBtn.disabled = false;
          sendBtn.textContent = '发送验证码';
          showInlineNotice('authNotice', (res && res.message) || '发送失败');
          return;
        }
        var msg = res.message;
        if (res.devCode) {
          msg += ' ｜ 沙盒验证码：' + res.devCode;
          el('authOtpInput').value = res.devCode;
        }
        showInlineNotice('authNotice', msg);
        clearInterval(state.otpTimer);
        state.otpWait = 60;
        sendBtn.disabled = true;
        state.otpTimer = setInterval(function () {
          state.otpWait -= 1;
          if (state.otpWait <= 0) {
            clearInterval(state.otpTimer);
            sendBtn.disabled = false;
            sendBtn.textContent = '发送验证码';
          } else {
            sendBtn.textContent = state.otpWait + 's';
          }
        }, 1000);
      });
    });
    el('verifyOtpBtn').addEventListener('click', function () {
      var email = el('authEmailInput').value.trim();
      var code = el('authOtpInput').value.trim();
      var verifyBtn = el('verifyOtpBtn');
      verifyBtn.disabled = true;
      verifyBtn.textContent = '验证中...';
      BILLING.verifyCode(state.prefs.apiBase, email, code).then(function (res) {
        verifyBtn.disabled = false;
        verifyBtn.textContent = '验证并登录 / 注册';
        if (!res || !res.ok) {
          showInlineNotice('authNotice', (res && res.message) || '验证失败');
          return;
        }
        state.auth = { token: res.token, user: res.user };
        saveAuthSession();
        recomputeFeatures();
        renderAccountPanel();
        showInlineNotice('authNotice', '');
        showToast('登录成功：' + res.user.email);
      });
    });
    el('authOtpInput').addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        if (!el('verifyOtpBtn').disabled) {
          el('verifyOtpBtn').click();
        }
      }
    });
    el('refreshMeBtn').addEventListener('click', function () {
      if (!state.auth.token) return;
      BILLING.getMe(state.prefs.apiBase, state.auth.token).then(function (res) {
        if (handleSessionInvalid(res)) return;
        if (res && res.ok && res.user) {
          state.auth.user = res.user;
          saveAuthSession();
          recomputeFeatures();
          renderAccountPanel();
          showToast('会员状态已刷新');
        } else {
          showToast((res && res.message) || '刷新失败');
        }
      });
    });
    el('logoutBtn').addEventListener('click', function () {
      stopOrderPolling();
      state.auth = { token: '', user: null };
      state.activeOrder = null;
      saveAuthSession();
      el('qrCheckoutBox').classList.add('hidden');
      recomputeFeatures();
      renderAccountPanel();
      showToast('已退出登录');
    });
    document.querySelectorAll('.plan-card').forEach(function (card) {
      card.addEventListener('click', function () {
        document.querySelectorAll('.plan-card').forEach(function (c) { c.classList.remove('active'); });
        card.classList.add('active');
        state.selectedPlan = card.getAttribute('data-plan') || 'pro_quarter';
      });
    });
    document.querySelectorAll('.ch-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.ch-btn').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        state.selectedChannel = btn.getAttribute('data-channel') || 'wechat';
      });
    });
    el('createOrderBtn').addEventListener('click', function () {
      if (!state.auth.token) {
        showToast('请先用邮箱验证码登录');
        showInlineNotice('authNotice', '请先完成邮箱登录，再生成专属收款二维码。');
        return;
      }
      var termsBox = el('acceptTermsCheckbox');
      if (termsBox && !termsBox.checked) {
        showInlineNotice('orderNotice', '请先勾选同意《服务条款与免责声明》再生成收款二维码。');
        showToast('请先同意服务条款');
        return;
      }
      showInlineNotice('orderNotice', '');
      var coBtn = el('createOrderBtn');
      coBtn.disabled = true;
      coBtn.textContent = '生成中...';
      BILLING.createOrder(state.prefs.apiBase, state.auth.token, state.selectedPlan, state.selectedChannel, true).then(function (res) {
        coBtn.disabled = false;
        coBtn.textContent = '生成收款二维码';
        if (handleSessionInvalid(res)) return;
        if (!res || !res.ok) {
          showToast((res && res.message) || '下单失败');
          showInlineNotice('orderNotice', (res && res.message) || '下单失败');
          return;
        }
        state.activeOrder = res;
        el('qrCheckoutBox').classList.remove('hidden');
        el('qrCodeImg').src = res.qrSvgDataUri;
        el('qrOrderMeta').textContent = res.planName + ' · ¥' + (res.amountFen / 100).toFixed(2) + ' · 单号 ' + res.orderNo;
        var st = el('qrPollStatus');
        st.textContent = res.manualConfirmRequired
          ? ('扫码付款时请备注单号 ' + res.orderNo + '，付款后点击下方「通知站长核实」加速开通...')
          : '等待扫码付款（每 2 秒自动检测到账）...';
        st.classList.remove('paid');
        el('notifyPaidBtn').classList.toggle('hidden', !res.manualConfirmRequired);
        el('notifyPaidBtn').disabled = false;
        el('notifyPaidBtn').textContent = '✅ 我已付款，通知站长核实';
        el('openPayPageBtn').classList.toggle('hidden', !res.codeUrl);
        el('mockPayNowBtn').classList.toggle('hidden', res.provider !== 'mock');
        startOrderPolling(res.orderNo);
      });
    });
    el('notifyPaidBtn').addEventListener('click', function () {
      if (!state.activeOrder || !state.auth.token) return;
      var npBtn = el('notifyPaidBtn');
      npBtn.disabled = true;
      npBtn.textContent = '正在通知...';
      BILLING.notifyPaid(state.prefs.apiBase, state.auth.token, state.activeOrder.orderNo).then(function (res) {
        if (handleSessionInvalid(res, 'orderNotice')) return;
        if (res && res.alreadyPaid && res.user) {
          state.auth.user = res.user;
          saveAuthSession();
          recomputeFeatures();
          renderAccountPanel();
          stopOrderPolling();
          npBtn.classList.add('hidden');
          showToast('🎉 已确认到账，Pro 已解锁！');
          return;
        }
        var msg = (res && res.message) || '已提醒站长核实，请稍候。';
        el('qrPollStatus').textContent = msg;
        showToast(msg);
        npBtn.textContent = '已通知站长 ✓';
        setTimeout(function () {
          if (state.activeOrder && !(state.auth.user && state.auth.user.isPro)) {
            npBtn.disabled = false;
            npBtn.textContent = '✅ 我已付款，通知站长核实';
          }
        }, 60000);
      });
    });
    el('openPayPageBtn').addEventListener('click', function () {
      if (state.activeOrder && state.activeOrder.codeUrl) {
        window.open(state.activeOrder.codeUrl, '_blank');
      }
    });
    el('mockPayNowBtn').addEventListener('click', function () {
      if (!state.activeOrder) return;
      BILLING.triggerMockPay(state.prefs.apiBase, state.activeOrder.orderNo).then(function (res) {
        if (!res || !res.ok) {
          showToast((res && res.message) || '模拟付款失败');
          return;
        }
        showToast('已触发沙盒回调，等待轮询解锁...');
      });
    });
    el('redeemBtn').addEventListener('click', function () {
      if (!state.auth.token) {
        showInlineNotice('redeemNotice', '请先登录邮箱账号后再兑换。');
        return;
      }
      var code = el('redeemCodeInput').value.trim();
      if (!code) return showInlineNotice('redeemNotice', '请输入兑换码。');
      var rdBtn = el('redeemBtn');
      rdBtn.disabled = true;
      rdBtn.textContent = '兑换中...';
      BILLING.redeemCode(state.prefs.apiBase, state.auth.token, code).then(function (res) {
        rdBtn.disabled = false;
        rdBtn.textContent = '兑换';
        if (handleSessionInvalid(res, 'redeemNotice')) return;
        if (!res || !res.ok) {
          showInlineNotice('redeemNotice', (res && res.message) || '兑换失败');
          return;
        }
        state.auth.user = res.user;
        saveAuthSession();
        el('redeemCodeInput').value = '';
        recomputeFeatures();
        renderAccountPanel();
        showInlineNotice('redeemNotice', '✅ 兑换成功！已增加 ' + res.daysAdded + ' 天 Pro（至 ' + res.user.proUntilDate + '）。');
        showToast('兑换成功，Pro 已解锁');
      });
    });
    el('redeemCodeInput').addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        if (!el('redeemBtn').disabled) el('redeemBtn').click();
      }
    });
    el('saveApiBaseBtn').addEventListener('click', function () {
      if (isLockedReleaseEdition()) {
        showToast('正式发布版已锁定官方后端地址');
        return;
      }
      state.prefs.apiBase = BILLING.normalizeBase(el('apiBaseInput').value);
      STORAGE.set(STORAGE.KEYS.PREFS, state.prefs);
      showToast('已保存后端地址：' + state.prefs.apiBase);
    });
    el('toggleCommercialPreview').addEventListener('change', function () {
      if (isLockedReleaseEdition()) return;
      state.prefs.commercialPreview = !!el('toggleCommercialPreview').checked;
      STORAGE.set(STORAGE.KEYS.PREFS, state.prefs);
      recomputeFeatures();
      showToast(state.prefs.commercialPreview ? '已开启商业售卖模式预览' : '已切回自用全解锁模式');
    });
    el('scanCurrentBtn').addEventListener('click', handleScanCurrentTab);
    el('addCompetitorBtn').addEventListener('click', handleAddCompetitor);
    el('quickCaptureRevBtn').addEventListener('click', function () { handleCaptureReviews(true); });
    el('loadRiskyBtn').addEventListener('click', function () { loadSample('risky'); });
    el('loadCleanBtn').addEventListener('click', function () { loadSample('clean'); });
    el('manualRiskyBtn').addEventListener('click', function () { loadSample('risky'); });
    el('manualCleanBtn').addEventListener('click', function () { loadSample('clean'); });
    el('clearFormBtn').addEventListener('click', function () {
      populateForm({ asin: '', title: '', highlights: '', bullets: [], description: '', searchTerms: '' });
      state.lastInput = null;
      state.lastResult = null;
      state.lastRegGates = [];
      el('insiderBadgeCount').classList.add('hidden');
      el('resultsSection').classList.add('hidden');
      showNotice('');
    });
    el('runManualBtn').addEventListener('click', function () {
      runAnalysis(readFormInput(), '已完成本地草稿预检 · 0 网络请求。');
    });
    ['inputTitle', 'inputHighlights', 'inputSearchTerms'].forEach(function (id) {
      el(id).addEventListener('input', updateLiveCounters);
    });
    el('captureReviewsBtn').addEventListener('click', function () { handleCaptureReviews(false); });
    el('loadSampleReviewsBtn').addEventListener('click', function () {
      var activePack = getActiveRules();
      var dataset = (activePack && Array.isArray(activePack.SAMPLE_REVIEWS_DATASET)) ? activePack.SAMPLE_REVIEWS_DATASET : [];
      if (dataset.length === 0) {
        showRevNotice('商业薄壳版不含内置演示数据，请直接打开 ' + (MARKET_META[state.marketplace] || MARKET_META.us).domain + ' 评论页点采集或粘贴评论。');
        showToast('请在评论页采集或粘贴');
        return;
      }
      var merged = REV.mergeReviews(state.reviews, dataset);
      state.reviews = merged.reviews;
      saveReviews();
      renderReviewWorkspace();
      showRevNotice('已载入 ' + dataset.length + ' 条演示评论（新增 ' + merged.addedCount + ' 条，去重跳过 ' + merged.duplicateCount + ' 条），覆盖 3 个变体。');
      showToast('已载入演示评论');
    });
    el('clearReviewPoolBtn').addEventListener('click', function () {
      state.reviews = [];
      state.lastReviewAnalysis = null;
      saveReviews();
      renderReviewWorkspace();
      showRevNotice('');
      showToast('已清空评论池');
    });
    el('addManualReviewsBtn').addEventListener('click', function () {
      var txt = el('manualReviewInput').value.trim();
      if (!txt) {
        showToast('请先粘贴评论文本');
        return;
      }
      var asin = (state.lastInput && state.lastInput.asin) || el('inputAsin').value.trim();
      var parsed = REV.parseManualReviewText(txt, asin);
      var merged = REV.mergeReviews(state.reviews, parsed);
      state.reviews = merged.reviews;
      el('manualReviewInput').value = '';
      saveReviews();
      renderReviewWorkspace();
      showRevNotice('已追加粘贴评论：新增 ' + merged.addedCount + ' 条（累计 ' + state.reviews.length + ' 条）。');
      showToast('已追加 ' + merged.addedCount + ' 条评论');
    });
    el('exportRevXlsxBtn').addEventListener('click', function () {
      if (!state.reviews.length) {
        showToast('评论池为空');
        return;
      }
      var myListing = state.lastInput || readFormInput();
      var prefix = state.marketplace.toUpperCase();
      var asin = (state.reviews[0] && state.reviews[0].asin) || myListing.asin || prefix;
      if (isCloudBrainActive()) {
        if (!state.auth.token) {
          showRevNotice('请先登录 Pro 账号再导出云端带水印 4-Sheet Excel 报告。');
          showToast('请先登录 Pro 账号');
          return;
        }
        var rxBtn = el('exportRevXlsxBtn');
        rxBtn.disabled = true;
        rxBtn.textContent = '导出中...';
        showRevNotice('正在云端生成 4-Sheet 精美归因 Excel（内存即算即焚，嵌入账号溯源水印）...');
        BILLING.exportReviewsXlsxCloud(state.prefs.apiBase, state.auth.token, state.reviews, myListing, { asin: asin, marketplace: state.marketplace }, state.marketplace).then(function (res) {
          rxBtn.disabled = false;
          rxBtn.textContent = '📊 导出 Excel';
          if (handleSessionInvalid(res, 'revNotice')) return;
          if (handleTrialOrQuotaError(res, showRevNotice)) return;
          if (!res || !res.ok || !res.xlsxBase64) {
            showRevNotice((res && res.message) || '云端导出失败，请稍后重试。');
            return;
          }
          var rawBytes = BILLING.base64ToUint8Array(res.xlsxBase64);
          downloadLocalXlsx(rawBytes, res.filename || (prefix + '归因决策报告_' + asin + '.xlsx'));
          showRevNotice('✅ 云端 4-Sheet 精美 Excel 已下载（溯源指纹：' + (res.watermarkId || 'CLOUD') + '）。');
        });
        return;
      }
      var bytes = REV.exportReviewAttributionXlsx(state.reviews, state.lastReviewAnalysis, myListing, { asin: asin, marketplace: state.marketplace });
      downloadLocalXlsx(bytes, prefix + '归因决策报告_' + asin + '.xlsx');
    });
    el('translateReviewsBtn').addEventListener('click', function () {
      if (!state.reviews.length) {
        showToast('请先采集或载入评论');
        return;
      }
      var pending = state.reviews.filter(function (r) { return !r.zhBody; }).slice(0, 15);
      if (pending.length === 0) {
        showToast('当前评论已全部完成中文精译');
        return;
      }
      showRevNotice('正在调用 AI 接口精译 ' + pending.length + ' 条评论（每次最多 15 条）...');
      BILLING.translateReviews(state.prefs.apiBase, state.auth.token, pending, state.byok).then(function (res) {
        if (handleSessionInvalid(res, 'revNotice')) return;
        if (res && res.quota && state.auth.user) {
          state.auth.user.translateQuota = res.quota;
          saveAuthSession();
          renderAccountPanel();
        }
        if (!res || !res.ok) {
          if (res && res.error === 'PRO_REQUIRED') {
            showRevNotice(res.message || 'AI 评论全文精译为 Pro 专业版专属功能，请先登录并开通 Pro。');
            showToast('请先开通 Pro 解锁 AI 全文精译');
            return;
          }
          if (res && res.error === 'QUOTA_EXCEEDED') {
            showRevNotice(res.message || '本月 AI 精译额度已用完，离线导出仍可无限使用中文归因速读！');
            showToast('本月 AI 精译额度不足');
            return;
          }
          showRevNotice((res && res.message) || 'AI 翻译未启用：离线导出已自带中文归因速读与改款建议！');
          showToast('离线中文速读已就绪');
          return;
        }
        var map = Object.create(null);
        (res.translations || []).forEach(function (t) {
          if (t && t.id) map[String(t.id)] = t;
        });
        var updatedCount = 0;
        state.reviews.forEach(function (r) {
          if (map[r.id]) {
            r.zhTitle = String(map[r.id].zhTitle || '').trim();
            r.zhBody = String(map[r.id].zhBody || '').trim();
            updatedCount += 1;
          }
        });
        saveReviews();
        renderReviewWorkspace();
        var remNote = (res.quota && res.quota.limit > 0)
          ? ('（本月剩余额度 ' + res.quota.remaining + '/' + res.quota.limit + ' 条）')
          : '';
        showRevNotice('✅ 已完成 ' + updatedCount + ' 条评论中文全文精译' + remNote + '！现在点击「📊 导出 Excel」将自动写入全文中文译文。');
        showToast('精译完成 ' + updatedCount + ' 条');
      });
    });
    el('exportRevCsvBtn').addEventListener('click', function () {
      if (!state.reviews.length) {
        showToast('评论池为空');
        return;
      }
      var myListing = state.lastInput || readFormInput();
      downloadLocalCsv(
        REV.exportReviewsCsv(state.reviews, myListing, { marketplace: state.marketplace }),
        (isUsMarket() ? 'us' : 'jp') + '-reviews-attributed.csv'
      );
    });
    el('copyRevMdBtn').addEventListener('click', function () {
      if (!state.lastReviewAnalysis) return;
      if (isCloudBrainActive()) {
        if (state.cloudReviewReport) copyToClipboard(state.cloudReviewReport, '已复制云端评论洞察报告 (MD)');
        else showToast('请先等待云端归因完成');
        return;
      }
      var asin = (state.reviews[0] && state.reviews[0].asin) || (state.lastInput && state.lastInput.asin) || '';
      copyToClipboard(REV.generateReviewInsightReport(state.lastReviewAnalysis, { asin: asin, marketplace: state.marketplace }), '已复制评论洞察报告 (MD)');
    });
    el('copyRevPromptBtn').addEventListener('click', function () {
      if (!state.lastReviewAnalysis) return;
      if (isCloudBrainActive()) {
        if (state.cloudPrdPrompt) copyToClipboard(state.cloudPrdPrompt, '已复制云端 AI 研发 Prompt');
        else showToast('请先等待云端归因完成');
        return;
      }
      var asin = (state.reviews[0] && state.reviews[0].asin) || (state.lastInput && state.lastInput.asin) || '';
      copyToClipboard(REV.generateProductDevPrompt(state.reviews, state.lastReviewAnalysis, { asin: asin, marketplace: state.marketplace }), '已复制 AI 改良/新品研发 Prompt');
    });
    el('copyRufusQaBtn').addEventListener('click', function () {
      if (!state.lastRufus) renderInsiderWorkspace();
      if (state.lastRufus && state.lastRufus.qaSnippet) {
        copyToClipboard(state.lastRufus.qaSnippet, '已复制 3 条 Rufus Q&A 模板');
      }
    });
    el('copyImageBriefBtn').addEventListener('click', function () {
      if (!state.lastImageBrief) renderInsiderWorkspace();
      copyToClipboard(state.lastImageBrief, '已复制作图视觉沟通思路单 (MD)');
    });
    el('loadCompSamplesBtn').addEventListener('click', function () {
      var activePack = getActiveRules();
      var list = (activePack.SAMPLE_COMPETITORS && activePack.SAMPLE_COMPETITORS.headlight) || [];
      list.forEach(upsertCompetitor);
      state.selectedGapTerms = Object.create(null);
      renderCompetitorWorkspace();
      showToast(isUsMarket() ? '已载入 2 个 US 车灯竞品样本' : '已载入 2 个车灯竞品样本');
    });
    el('clearCompPoolBtn').addEventListener('click', function () {
      state.competitors = [];
      state.selectedGapTerms = Object.create(null);
      state.cloudCompKey = '';
      state.cloudCompIntel = null;
      saveCompetitors();
      renderCompetitorWorkspace();
      showToast('已清空竞品池');
    });
    el('exportCompXlsxBtn').addEventListener('click', function () {
      var myListing = state.lastInput || readFormInput();
      if (!state.competitors.length && !myListing.title) {
        showToast('请先加入竞品或扫描商品');
        return;
      }
      var mPrefix = state.marketplace.toUpperCase();
      if (isCloudBrainActive()) {
        if (!state.auth.token) {
          showToast('请先登录体验或开通 Pro');
          switchTab('account');
          return;
        }
        var cxBtn = el('exportCompXlsxBtn');
        cxBtn.disabled = true;
        cxBtn.textContent = '导出中...';
        BILLING.exportCompetitorsXlsxCloud(state.prefs.apiBase, state.auth.token, myListing, state.competitors, state.reviews, state.marketplace).then(function (res) {
          cxBtn.disabled = false;
          cxBtn.textContent = '📊 全景竞对 Excel';
          if (handleSessionInvalid(res)) return;
          if (handleTrialOrQuotaError(res, function (m) { showToast(m); })) return;
          if (!res || !res.ok || !res.xlsxBase64) {
            showToast((res && res.message) || '云端导出失败');
            return;
          }
          var rawBytes = BILLING.base64ToUint8Array(res.xlsxBase64);
          downloadLocalXlsx(rawBytes, res.filename || (mPrefix + '竞对纵向全景分析报告.xlsx'));
        });
        return;
      }
      var intel = COMP.analyzeCompetitorIntelligence(myListing, state.competitors, state.reviews, getAnalyzerOptions());
      var bytes = COMP.exportCompetitorIntelligenceXlsx(intel);
      downloadLocalXlsx(bytes, mPrefix + '竞对纵向全景分析报告.xlsx');
    });
    el('exportCompWallBtn').addEventListener('click', function () {
      var myListing = state.lastInput || readFormInput();
      if (!state.competitors.length && !myListing.title) {
        showToast('请先加入竞品或扫描商品');
        return;
      }
      var intel = getActiveCompetitorIntel() || (typeof COMP.buildLocalImageWallPayload === 'function'
        ? COMP.buildLocalImageWallPayload(myListing, state.competitors)
        : null);
      if (!intel) {
        showToast('暂无可导出的图片数据');
        return;
      }
      var html = COMP.exportCompetitorImageWallHtml(intel);
      downloadLocalHtml(html, state.marketplace.toUpperCase() + '竞品高清图与视频拆解墙.html');
    });
    el('exportCompCsvBtn').addEventListener('click', function () {
      var myListing = state.lastInput || readFormInput();
      if (!state.competitors.length && !myListing.title) {
        showToast('请先加入竞品或扫描商品');
        return;
      }
      var exported = COMP.exportCompetitorComparison(myListing, state.competitors, getAnalyzerOptions());
      downloadLocalCsv(exported.csv, (isUsMarket() ? 'us' : 'jp') + '-competitor-netprice-compare.csv');
    });
    el('copyCompMdBtn').addEventListener('click', function () {
      var myListing = state.lastInput || readFormInput();
      if (!state.competitors.length && !myListing.title) {
        showToast('请先加入竞品或扫描商品');
        return;
      }
      var exported = COMP.exportCompetitorComparison(myListing, state.competitors, getAnalyzerOptions());
      copyToClipboard(exported.markdown, '已复制老板 1 页纸对标表 (MD)');
    });
    el('rebuildStBtn').addEventListener('click', function () { runBuildSearchTerms(false); });
    el('builtSearchTerms').addEventListener('input', function () {
      var bytes = ANALYZER.utf8ByteLength(el('builtSearchTerms').value.trim());
      var lim = isUsMarket() ? 250 : 500;
      var lbl = el('builtBytesLabel');
      lbl.textContent = bytes + ' / ' + lim + ' B';
      lbl.classList.toggle('over', bytes >= lim);
    });
    el('copyBuiltStBtn').addEventListener('click', function () {
      var txt = el('builtSearchTerms').value.trim();
      if (!txt) return;
      copyToClipboard(txt, isUsMarket() ? '已复制 245B 合规后台词' : '已复制 490B 合规后台词');
    });
    el('applyBuiltStBtn').addEventListener('click', function () {
      var txt = el('builtSearchTerms').value.trim();
      if (!txt) return;
      el('inputSearchTerms').value = txt;
      updateLiveCounters();
      var nextInput = state.lastInput ? Object.assign({}, state.lastInput, { searchTerms: txt }) : readFormInput();
      switchTab('manual');
      runAnalysis(nextInput, '已将组装后台词填入预检栏并重新校验。');
      showToast('已填入并复检');
    });
    el('addCustomRuleBtn').addEventListener('click', function () {
      var kw = el('crKeyword').value.trim();
      if (!kw) {
        showToast('请输入违禁关键词');
        return;
      }
      var next = state.customRules.concat([{
        id: 'custom-' + Date.now(),
        keyword: kw,
        severity: el('crSeverity').value,
        reason: el('crReason').value.trim() || '命中自定义专属违禁词库（请按内部合规标准复核）。',
        replacement: el('crReplacement').value.trim() || '删除该词或替换为客观参数/场景表达。'
      }]);
      state.customRules = STORAGE.normalizeCustomRules(next);
      STORAGE.set(STORAGE.KEYS.CUSTOM_RULES, state.customRules);
      el('crKeyword').value = '';
      el('crReason').value = '';
      el('crReplacement').value = '';
      renderCustomRulesAndWhitelist();
      reanalyzeIfLoaded();
      showToast('已添加自定义违禁词：' + kw);
    });
    el('addWhitelistBtn').addEventListener('click', function () {
      var word = el('wlInput').value.trim();
      if (!word) return;
      state.whitelist = STORAGE.normalizeWhitelist(state.whitelist.concat([word]));
      STORAGE.set(STORAGE.KEYS.WHITELIST, state.whitelist);
      el('wlInput').value = '';
      renderCustomRulesAndWhitelist();
      reanalyzeIfLoaded();
      showToast('已加入白名单：' + word);
    });
    el('exportRulesBtn').addEventListener('click', function () {
      var payload = JSON.stringify({
        version: '1.0.0',
        customRules: state.customRules,
        whitelist: state.whitelist
      }, null, 2);
      copyToClipboard(payload, '已复制规则 JSON 到剪贴板');
    });
    el('importRulesBtn').addEventListener('click', function () {
      el('importRulesFile').click();
    });
    el('importRulesFile').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var parsed = JSON.parse(String(reader.result || '{}'));
          if (Array.isArray(parsed.customRules)) {
            state.customRules = STORAGE.normalizeCustomRules(parsed.customRules);
            STORAGE.set(STORAGE.KEYS.CUSTOM_RULES, state.customRules);
          }
          if (Array.isArray(parsed.whitelist)) {
            state.whitelist = STORAGE.normalizeWhitelist(parsed.whitelist);
            STORAGE.set(STORAGE.KEYS.WHITELIST, state.whitelist);
          }
          renderCustomRulesAndWhitelist();
          reanalyzeIfLoaded();
          showToast('规则导入成功');
        } catch (_err) {
          showToast('JSON 格式无效，导入失败');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });
    el('toggleServiceHook').addEventListener('change', function () {
      state.prefs.showServiceHook = !!el('toggleServiceHook').checked;
      STORAGE.set(STORAGE.KEYS.PREFS, state.prefs);
      applyHookVisibility();
    });
    var filterBtns = document.querySelectorAll('.filter-btn');
    filterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        filterBtns.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        state.activeFilter = btn.getAttribute('data-filter') || 'all';
        renderFindingsList();
      });
    });
    el('copyReportBtn').addEventListener('click', function () {
      if (!state.lastResult) return;
      var md = ANALYZER.generateMarkdownReport(state.lastResult, state.lastInput);
      copyToClipboard(md, '已复制 Markdown 体检报告');
    });
    el('copyPromptBtn').addEventListener('click', function () {
      if (!FEATURES.aiPromptExport) {
        showToast('AI 重构指令为 Pro 专属功能');
        switchTab('account');
        return;
      }
      if (!state.lastResult) return;
      var gap = state.competitors.length > 0
        ? COMP.compareWithCompetitors(state.lastInput, state.competitors)
        : null;
      var prompt = ANALYZER.generateRewritePrompt(state.lastResult, state.lastInput, gap);
      copyToClipboard(prompt, '已复制 AI 精准重构指令');
    });
    el('printReportBtn').addEventListener('click', function () {
      window.print();
    });
    window.addEventListener('message', function (event) {
      if (!event.data) return;
      if (event.data.type === 'JPLG_DEMO_SCAN' && event.data.payload) {
        switchTab('scan');
        populateForm(event.data.payload);
        runAnalysis(
          event.data.payload,
          '模拟扫描完成' + (event.data.payload.asin ? '（ASIN: ' + event.data.payload.asin + '）' : '') + ' · 100% 本地运行。'
        );
      } else if (event.data.type === 'JPLG_DEMO_REVIEWS' && Array.isArray(event.data.payload)) {
        var merged = REV.mergeReviews(state.reviews, event.data.payload);
        state.reviews = merged.reviews;
        saveReviews();
        switchTab('reviews');
        showRevNotice('已从 Demo 页导入 ' + event.data.payload.length + ' 条评论（新增 ' + merged.addedCount + ' / 去重跳过 ' + merged.duplicateCount + '）。');
      }
    });
  }
  function hydrateLocalState() {
    return Promise.all([
      STORAGE.get(STORAGE.KEYS.COMPETITOR_POOL, []),
      STORAGE.get(STORAGE.KEYS.REVIEW_POOL, []),
      STORAGE.get(STORAGE.KEYS.CUSTOM_RULES, []),
      STORAGE.get(STORAGE.KEYS.WHITELIST, []),
      STORAGE.get(STORAGE.KEYS.PREFS, {
        showServiceHook: FEATURES.defaultShowServiceHook,
        commercialPreview: false,
        apiBase: BILLING.DEFAULT_API_BASE
      }),
      STORAGE.get(STORAGE.KEYS.AUTH_SESSION, { token: '', user: null }),
      STORAGE.get(STORAGE.KEYS.BYOK_AI, { enabled: false, provider: 'deepseek', model: 'deepseek-chat', apiKey: '' })
    ]).then(function (values) {
      state.competitors = Array.isArray(values[0]) ? values[0] : [];
      state.reviews = Array.isArray(values[1]) ? values[1] : [];
      state.customRules = STORAGE.normalizeCustomRules(values[2]);
      state.whitelist = STORAGE.normalizeWhitelist(values[3]);
      if (values[4] && typeof values[4] === 'object') {
        var locked = isLockedReleaseEdition();
        state.prefs = {
          marketplace: VALID_MARKETS.indexOf(values[4].marketplace) !== -1 ? values[4].marketplace : 'us',
          showServiceHook: typeof values[4].showServiceHook === 'boolean'
            ? values[4].showServiceHook
            : FEATURES.defaultShowServiceHook,
          commercialPreview: locked ? false : !!values[4].commercialPreview,
          apiBase: locked ? BILLING.DEFAULT_API_BASE : BILLING.normalizeBase(values[4].apiBase || BILLING.DEFAULT_API_BASE),
          dismissedUpdateVersion: String(values[4].dismissedUpdateVersion || '')
        };
        state.marketplace = state.prefs.marketplace;
      }
      if (values[5] && typeof values[5] === 'object') {
        state.auth = {
          token: String(values[5].token || ''),
          user: values[5].user || null
        };
      }
      if (values[6] && typeof values[6] === 'object') {
        state.byok = {
          enabled: !!values[6].enabled,
          provider: String(values[6].provider || 'deepseek'),
          model: String(values[6].model || BYOK_DEFAULT_MODELS[values[6].provider] || 'deepseek-chat'),
          apiKey: String(values[6].apiKey || '')
        };
      }
      recomputeFeatures();
      renderByokSettings();
      applyMarketplaceUi();
      updateCompBadge();
      updateReviewBadge();
      renderCustomRulesAndWhitelist();
      applyHookVisibility();
      if (state.auth.token) {
        syncAuthProfileFromServer(true);
      }
      checkForAppUpdate(false);
    });
  }
  function init() {
    applyEditionMeta();
    initEvents();
    updateLiveCounters();
    if (!isExtensionEnv()) {
      el('scanBtnText').textContent = '切换手动预检 / 载入样本';
    }
    hydrateLocalState();
  }
  init();
})();

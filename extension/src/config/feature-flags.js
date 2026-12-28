(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.JPLG_FEATURES = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var EDITIONS = {
    personal_unlocked: {
      id: 'personal_unlocked',
      label: '自用全解锁版',
      description: '全部进阶能力与大厂盲区六件套已开放，默认隐藏底部引流名片，适合个人与内部运营自用。',
      competitorPool: true,
      searchTermsBuilder: true,
      customRules: true,
      aiPromptExport: true,
      jpHygiene: true,
      regulatoryGates: true,
      rufusAudit: true,
      reviewImmunizer: true,
      reviewInsightEngine: true,
      imageBrief: true,
      netPriceExport: true,
      pdfExport: true,
      cloudBrainMode: false,
      defaultShowServiceHook: false
    },
    free_public: {
      id: 'free_public',
      label: '免费安检版',
      description: '公开引流版：保留离线排雷体检、混字检测与 PDF 导出，进阶能力需升级 Pro 解锁。',
      competitorPool: false,
      searchTermsBuilder: false,
      customRules: false,
      aiPromptExport: false,
      jpHygiene: true,
      regulatoryGates: false,
      rufusAudit: false,
      reviewImmunizer: false,
      reviewInsightEngine: false,
      imageBrief: false,
      netPriceExport: false,
      pdfExport: true,
      cloudBrainMode: false,
      defaultShowServiceHook: true
    },
    pro_license: {
      id: 'pro_license',
      label: 'Pro 专业版',
      description: '付费专业版：开放全部 6 大差异化深度体检、评论洞察、竞品净价横评导出与自定义词库。',
      competitorPool: true,
      searchTermsBuilder: true,
      customRules: true,
      aiPromptExport: true,
      jpHygiene: true,
      regulatoryGates: true,
      rufusAudit: true,
      reviewImmunizer: true,
      reviewInsightEngine: true,
      imageBrief: true,
      netPriceExport: true,
      pdfExport: true,
      cloudBrainMode: false,
      defaultShowServiceHook: false
    },
    commercial_auth: {
      id: 'commercial_auth',
      label: '商业售卖版',
      description: '免费版保留基础合规/混字检查壳；登录并付费/兑换后接入云端核心脑，防 Agent 反推核心词库与算法。',
      requiresAuth: true,
      competitorPool: false,
      searchTermsBuilder: false,
      customRules: false,
      aiPromptExport: false,
      jpHygiene: true,
      regulatoryGates: false,
      rufusAudit: false,
      reviewImmunizer: false,
      reviewInsightEngine: false,
      imageBrief: false,
      netPriceExport: false,
      pdfExport: true,
      cloudBrainMode: true,
      defaultShowServiceHook: true
    }
  };
  var ACTIVE_EDITION = 'free_public';
  var CONTACT_INFO = 'Shokouji525';
  function getFeatures(editionId) {
    var key = editionId || ACTIVE_EDITION;
    var preset = EDITIONS[key] || EDITIONS.personal_unlocked;
    return Object.assign({}, preset);
  }
  function resolveEffectiveFeatures(editionId, authUser, commercialPreview) {
    var useCommercial = Boolean(commercialPreview) || (editionId || ACTIVE_EDITION) === 'commercial_auth';
    if (useCommercial) {
      if (authUser && authUser.isPro) {
        return Object.assign({}, EDITIONS.pro_license, {
          requiresAuth: true,
          isCommercialActive: true,
          cloudBrainMode: true,
          isTrialActive: false
        });
      }
      if (authUser && authUser.trialQuota && authUser.trialQuota.remaining > 0) {
        return Object.assign({}, EDITIONS.pro_license, {
          requiresAuth: true,
          isCommercialActive: true,
          cloudBrainMode: true,
          isTrialActive: true
        });
      }
      return Object.assign({}, EDITIONS.commercial_auth, {
        requiresAuth: true,
        isCommercialActive: true,
        cloudBrainMode: true,
        isTrialActive: false
      });
    }
    return Object.assign({}, getFeatures(editionId), {
      isCommercialActive: false,
      cloudBrainMode: false,
      isTrialActive: false
    });
  }
  return {
    EDITIONS: EDITIONS,
    ACTIVE_EDITION: ACTIVE_EDITION,
    CONTACT_INFO: CONTACT_INFO,
    getFeatures: getFeatures,
    resolveEffectiveFeatures: resolveEffectiveFeatures
  };
});

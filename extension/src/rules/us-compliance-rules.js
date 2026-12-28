(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JPLG_US_RULES = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var CATEGORY_META = {
    fda: { label: 'FDA 医疗・膳食补充剂・化妆品', shortLabel: 'FDA', color: '#b91c1c' },
    epa: { label: 'EPA/FIFRA 农药与杀菌红线', shortLabel: 'EPA/FIFRA', color: '#9333ea' },
    ftc: { label: 'FTC 虚假宣传・绿洗・原产地', shortLabel: 'FTC', color: '#dc2626' },
    tro_trademark: { label: 'TRO 高危商标・兼容写法', shortLabel: 'TRO商标', color: '#d97706' },
    fcc_ul: { label: 'FCC 无线・UL 电池・防水', shortLabel: 'FCC/UL', color: '#2563eb' },
    cpsc: { label: 'CPSC/CPC 儿童与居家安全', shortLabel: 'CPSC/CPC', color: '#0284c7' },
    platform: { label: 'Amazon.com 政策红线', shortLabel: '平台红线', color: '#be123c' },
    chinglish: { label: '中式英语・AI 模板腔', shortLabel: '语感提示', color: '#ca8a04' },
    format: { label: 'Amazon.com 格式与 250B 规范', shortLabel: '格式字节', color: '#475569' },
    custom: { label: '自定义专属词库', shortLabel: '自定义词', color: '#7c3aed' },
    us_hygiene: { label: '混字・电压・美制单位', shortLabel: '混字/电压/单位', color: '#e11d48' }
  };
  return {
    __cloudManaged: true,
    CATEGORY_META: CATEGORY_META,
    COMPLIANCE_RULES: [],
    SAFE_UPPERCASE_ACRONYMS: new Set(['USB', 'LED', 'IPX6', 'ABS', 'FDA', 'FCC', 'UL']),
    IGNORED_TITLE_WORDS: new Set(['for', 'with', 'and', 'the', 'in', 'on', 'to', 'of']),
    SAMPLE_LISTINGS: {
      risky: {
        marketplace: 'us',
        currency: 'USD',
        label: 'US Format/Hygiene Demo',
        asin: 'B0USDEMO1',
        title: '【2026】Portable Lamp 220V EU plug 18cm',
        highlights: 'Demo highlights with 中文 punctuation，and 220V power.',
        bullets: ['🔥 Test bullet with 220V and 18cm only.', '超轻量 demo line.'],
        description: '<b>Bold tag</b>',
        searchTerms: 'lamp light desk portable usb led '.repeat(12)
      },
      clean: {
        marketplace: 'us',
        currency: 'USD',
        label: 'US Clean Demo',
        asin: 'B0USDEMO2',
        title: 'USB-C Rechargeable Desk Lamp, 4.1 in Aluminum Body, IPX6',
        highlights: 'Compact 4.4 oz (125 g) aluminum lamp for daily desk use.',
        bullets: ['Measures 4.1 in and weighs 4.4 oz.', 'USB-C 5V/2A rechargeable.', 'Includes cable and English manual.'],
        description: 'Dimensions: 4.1 in<br>Weight: 4.4 oz',
        searchTerms: 'portable lantern aluminum rechargeable reading camp'
      }
    },
    SAMPLE_COMPETITORS: {},
    SAMPLE_REVIEWS_DATASET: []
  };
});

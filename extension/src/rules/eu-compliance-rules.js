(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JPLG_EU_RULES = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var CATEGORY_META = {
    eu_medical: { label: 'MHRA / HWG / DGCCRF 医疗健康', shortLabel: '医疗健康', color: '#b91c1c' },
    eu_biocide: { label: 'HSE / Biozid / 杀菌抗菌红线', shortLabel: '杀菌生物', color: '#9333ea' },
    eu_claims: { label: 'ASA / UWG / AGEC 夸大与漂绿', shortLabel: '广告/漂绿', color: '#dc2626' },
    eu_trademark: { label: '欧英高频商标・兼容写法', shortLabel: '欧英商标', color: '#d97706' },
    eu_safety: { label: 'UKCA / CE / GPSR / EPR / 电池', shortLabel: '认证/EPR', color: '#2563eb' },
    eu_platform: { label: 'Amazon EU/UK 政策红线', shortLabel: '平台红线', color: '#be123c' },
    format: { label: 'Amazon EU/UK 格式与 250B 规范', shortLabel: '格式字节', color: '#475569' },
    custom: { label: '自定义专属词库', shortLabel: '自定义词', color: '#7c3aed' },
    eu_hygiene: { label: '混字・电压・公制单位', shortLabel: '混字/电压/单位', color: '#e11d48' }
  };
  return {
    __cloudManaged: true,
    CATEGORY_META: CATEGORY_META,
    UK_RULES: [],
    DE_RULES: [],
    FR_RULES: [],
    getRulesForMarket: function () { return []; },
    SAFE_UPPERCASE_ACRONYMS: new Set(['USB', 'LED', 'IPX6', 'ABS', 'CE', 'UKCA', 'GPSR']),
    IGNORED_TITLE_WORDS: new Set(['for', 'with', 'and', 'the', 'für', 'mit', 'pour', 'avec']),
    SAMPLE_LISTINGS: {
      uk_risky: {
        marketplace: 'uk',
        currency: 'GBP',
        label: 'UK Format/Hygiene Demo',
        asin: 'B0UKDEMO1',
        title: '【2026】Portable Lamp 110V EU plug',
        highlights: 'Compact desk light with 中文 punctuation，110V US plug.',
        bullets: ['🔥 Test bullet with 110V and EU plug.', '7.1 inch size demo.'],
        description: '<b>Bold tag</b>',
        searchTerms: 'lamp light desk portable usb led '.repeat(12)
      },
      uk_clean: {
        marketplace: 'uk',
        currency: 'GBP',
        label: 'UK Clean Demo',
        asin: 'B0UKDEMO2',
        title: 'USB-C Rechargeable Desk Lamp, 18 cm Aluminium Body, IPX6',
        highlights: 'Compact 125 g aluminium lamp for everyday desk and bedside lighting.',
        bullets: ['Measures 18 cm and weighs 125 g.', 'USB-C 5V/2A rechargeable.', 'Suitable for UK 3-pin USB adapters.', 'IPX6 splash-resistant casing.', 'Includes cable and English manual.'],
        description: 'Dimensions: 18 cm<br>Weight: 125 g',
        searchTerms: 'portable lantern aluminum reading bedside camp'
      },
      de_risky: {
        marketplace: 'de',
        currency: 'EUR',
        label: 'DE Format/Hygiene Demo',
        asin: 'B0DEDEMO1',
        title: '【2026】Tischlampe 110V UK plug',
        highlights: 'Kompakte Lampe mit 中文 Zeichen，110V US plug.',
        bullets: ['🔥 Testpunkt mit 110V und UK plug.', '7.1 inch nur Demo.'],
        description: '<b>Bold tag</b>',
        searchTerms: 'lampe licht schreibtisch tragbar usb led '.repeat(10)
      },
      de_clean: {
        marketplace: 'de',
        currency: 'EUR',
        label: 'DE Clean Demo',
        asin: 'B0DEDEMO2',
        title: 'USB-C Tischlampe, 18 cm Aluminium, IPX6 spritzwassergeschützt',
        highlights: 'Kompakte 125 g Aluminiumlampe für Schreibtisch und Nachttisch.',
        bullets: ['Maße 18 cm, Gewicht 125 g.', 'USB-C 5V/2A aufladbar.', 'Kompatibel mit EU-Stecker (Schuko Typ F) USB-Netzteilen.', 'IPX6 spritzwassergeschütztes Gehäuse.', 'Inklusive Kabel und deutscher Anleitung.'],
        description: 'Maße: 18 cm<br>Gewicht: 125 g',
        searchTerms: 'akku leuchte nachttisch lesen aluminium tragbar'
      },
      fr_risky: {
        marketplace: 'fr',
        currency: 'EUR',
        label: 'FR Format/Hygiene Demo',
        asin: 'B0FRDEMO1',
        title: '【2026】Lampe de Bureau 110V UK plug',
        highlights: 'Lampe compacte avec 中文 ponctuation，110V US plug.',
        bullets: ['🔥 Point test avec 110V et UK plug.', '7.1 inch demo uniquement.'],
        description: '<b>Bold tag</b>',
        searchTerms: 'lampe bureau portable usb led lumiere '.repeat(10)
      },
      fr_clean: {
        marketplace: 'fr',
        currency: 'EUR',
        label: 'FR Clean Demo',
        asin: 'B0FRDEMO2',
        title: 'Lampe de Bureau Rechargeable USB-C, 18 cm Aluminium, IPX6',
        highlights: 'Lampe compacte 125 g en aluminium pour bureau et chevet.',
        bullets: ['Dimensions 18 cm, poids 125 g.', 'Rechargeable via USB-C 5V/2A.', 'Compatible avec adaptateur prise européenne (Type E/F).', 'Boîtier aluminium IPX6.', 'Câble et notice en français inclus.'],
        description: 'Dimensions : 18 cm<br>Poids : 125 g',
        searchTerms: 'chevet lecture aluminium nomade bureau eclairage'
      }
    },
    SAMPLE_COMPETITORS: {},
    SAMPLE_REVIEWS_DATASET: []
  };
});

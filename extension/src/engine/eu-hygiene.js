(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.JPLG_EU_HYGIENE = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var CJK_LEAK_RE = /[\u4E00-\u9FFF\u3040-\u309F\u30A0-\u30FF\u3001\u3002\u3010\u3011\u300C\u300D\u300E\u300F\uFF0C\uFF01\uFF1F\uFF1A\uFF1B\uFF08\uFF09]+/g;
  var LOW_VOLT_RE = /\b(?:100\s*V|110\s*V|115\s*V|120\s*V|US\s*plug|American\s*plug|JP\s*plug|NEMA\s*1-15)\b/gi;
  var EU_PLUG_RE = /\b(?:EU\s*(?:2[-\s]?pin\s*)?plug|Schuko|Euro[-\s]?Stecker|prise\s+europ[eé]enne)\b/gi;
  var UK_PLUG_RE = /\b(?:UK\s*(?:3[-\s]?pin\s*)?plug|BS\s*1363|GB[-\s]?Stecker|prise\s+britannique)\b/gi;
  var IMPERIAL_NUM_RE = /\b\d+(?:\.\d+)?\s*(?:inch(?:es)?|lbs?|oz|fl\.?\s*oz|°\s*F|feet|ft)\b/gi;
  var METRIC_UNIT_RE = /\b\d+(?:\.\d+)?\s*(?:mm|cm|m\b|kg|g\b|ml|l\b|°\s*C|liter|litre)/i;
  var UNIVERSAL_VOLT_RE = /\b(?:100\s*[-~–/]\s*240\s*V|110\s*[-~–/]\s*240\s*V|dual\s+voltage|230\s*V|220\s*[-~–/]\s*240\s*V|USB|5\s*V)\b/i;
  function formatAggregatedMatched(tokens, totalCount) {
    var shown = tokens.slice(0, 6);
    var text = shown.join('、');
    if (tokens.length > 6 || totalCount > shown.length) {
      return text + (tokens.length > 6 ? ' 等共 ' + totalCount + ' 处' : '（共 ' + totalCount + ' 处）');
    }
    return text;
  }
  function collectAggregated(src, re, ruleId, severity, fieldName, reason, replacement, maxTokLen) {
    re.lastIndex = 0;
    var m;
    var tokens = [];
    var seen = Object.create(null);
    var spans = [];
    var count = 0;
    while ((m = re.exec(src)) !== null) {
      if (m[0].length === 0) { re.lastIndex++; continue; }
      count += 1;
      spans.push({ start: m.index, end: m.index + m[0].length });
      var tok = maxTokLen ? m[0].slice(0, maxTokLen) : m[0];
      var key = tok.toLowerCase();
      if (!seen[key]) {
        seen[key] = true;
        tokens.push(tok);
      }
    }
    if (count === 0) return null;
    return {
      ruleId: ruleId,
      category: 'eu_hygiene',
      categoryLabel: '混字・电压・公制单位',
      severity: severity,
      field: fieldName || 'text',
      matched: formatAggregatedMatched(tokens, count),
      start: spans[0].start,
      end: spans[0].end,
      spans: spans,
      occurrenceCount: count,
      reason: reason,
      replacement: replacement
    };
  }
  function scanField(text, fieldName, marketplace) {
    var src = String(text || '');
    if (!src.trim()) return [];
    var mkt = String(marketplace || 'uk').toLowerCase();
    var mktLabel = mkt === 'de' ? '德国站 (230V/Schuko)' : (mkt === 'fr' ? '法国站 (230V/Type E)' : '英国站 (230V/BS 1363)');
    var issues = [];
    var cjkIssue = collectAggregated(
      src, CJK_LEAK_RE, 'eu-cjk-leak', 'high', fieldName,
      mktLabel + ' 文案中混入中文/日文字符或全角标点，极易被买家识别为跨境铺货。',
      '删除中文/日文字符并改用半角标点与地道当地语言。',
      24
    );
    if (cjkIssue) issues.push(cjkIssue);
    if (!UNIVERSAL_VOLT_RE.test(src)) {
      var voltIssue = collectAggregated(
        src, LOW_VOLT_RE, 'eu-voltage-mismatch', 'high', fieldName,
        mktLabel + ' 居民标准电压为 230V / 50Hz，标注 110V/120V 或 US Plug 会导致插错烧毁与强制下架。',
        '核实宽压后改为 220–240V / 100–240V 或 USB 5V，并匹配当地标准插头。'
      );
      if (voltIssue) issues.push(voltIssue);
    }
    if (mkt === 'uk') {
      var ukPlugIssue = collectAggregated(
        src, EU_PLUG_RE, 'uk-wrong-plug', 'high', fieldName,
        '英国站 (Amazon.co.uk) 依法强制要求 BS 1363 英规三脚带保险丝插头，标 EU/Schuko 两脚插头极易退货与被平台处罚。',
        '改为 UK 3-pin fused plug (BS 1363)，或仅配 USB 线并注明适配英规充电头。'
      );
      if (ukPlugIssue) issues.push(ukPlugIssue);
    } else if (mkt === 'de' || mkt === 'fr') {
      var euPlugIssue = collectAggregated(
        src, UK_PLUG_RE, 'eu-wrong-plug', 'high', fieldName,
        mktLabel + ' 使用欧规插头，直接沿用英国站 UK 3-pin / BS 1363 文案会引发大量退货与差评。',
        mkt === 'de' ? '改为 EU-Stecker (Schuko Typ F)。' : '改为 Prise européenne (Type E/F)。'
      );
      if (euPlugIssue) issues.push(euPlugIssue);
    }
    if (IMPERIAL_NUM_RE.test(src) && !METRIC_UNIT_RE.test(src)) {
      var impIssue = collectAggregated(
        src, IMPERIAL_NUM_RE, 'eu-missing-metric', 'medium', fieldName,
        mktLabel + ' 买家主要习惯公制单位（cm / mm / g / kg / ml / °C），仅写英制（inch/lb/oz/°F）影响转化且易引发尺寸误判。',
        '补充公制换算（如 7.1 in → 18 cm；4.4 oz → 125 g；°F → °C）。'
      );
      if (impIssue) issues.push(impIssue);
    }
    return issues;
  }
  return {
    scanField: scanField
  };
});

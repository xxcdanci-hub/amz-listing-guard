(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.JPLG_US_HYGIENE = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var CN_CHAR_OR_PUNCT_RE = /[\u4E00-\u9FFF\u3400-\u4DBF\u3040-\u309F\u30A0-\u30FF，。！？【】（）「」『』；：、\u3000]+/g;
  var NON_US_VOLTAGE_RE = /\b(?:220|230|240)\s*V(?:olts?)?\b|\b50\s*Hz\b|\b(?:EU|UK|CN|AU)\s+plug\b/gi;
  var DUAL_VOLTAGE_OK_RE = /\b(?:100|110|120)\s*[-–~to/]+\s*240\s*V\b|\bdual\s+voltage\b|\buniversal\s+voltage\b|\b110\s*V\b|\b120\s*V\b/i;
  var METRIC_UNIT_RE = /\b\d+(?:\.\d+)?\s*(?:cm|mm|kg|ml|°C|℃)\b/gi;
  var IMPERIAL_UNIT_RE = /\d\s*(?:in\b|")|\b(?:inch|inches|in\.|ft\.?|feet|foot|lb|lbs|oz|fl\s*oz|°F|℉|yard|yards)\b/i;
  function formatAggregatedMatched(tokens, totalCount) {
    var shown = tokens.slice(0, 6);
    var text = shown.join('、');
    if (tokens.length > 6 || totalCount > shown.length) {
      return text + (tokens.length > 6 ? ' 等共 ' + totalCount + ' 处' : '（共 ' + totalCount + ' 处）');
    }
    return text;
  }
  function scanField(text, fullListingText) {
    if (!text) return [];
    var src = String(text);
    var full = String(fullListingText || src);
    var hits = [];
    CN_CHAR_OR_PUNCT_RE.lastIndex = 0;
    var m;
    var cnTokens = [];
    var cnSeen = Object.create(null);
    var cnSpans = [];
    var cnCount = 0;
    while ((m = CN_CHAR_OR_PUNCT_RE.exec(src)) !== null) {
      cnCount += 1;
      cnSpans.push({ start: m.index, end: m.index + m[0].length });
      if (!cnSeen[m[0]]) {
        cnSeen[m[0]] = true;
        cnTokens.push(m[0]);
      }
    }
    if (cnCount > 0) {
      hits.push({
        ruleId: 'us-hygiene-cn-leak',
        category: 'us_hygiene',
        categoryLabel: '混字・电压・美制单位',
        severity: 'high',
        matched: formatAggregatedMatched(cnTokens, cnCount),
        start: cnSpans[0].start,
        end: cnSpans[0].end,
        spans: cnSpans,
        occurrenceCount: cnCount,
        reason: '美国站英文文案混入中文/日文字符或全角标点（如 ，。！？【】），极大损害本土信任感并可能触发搜索降权。',
        replacement: '全部替换为纯英文半角字符与标点（, . ! ? ( ) " "）。'
      });
    }
    if (!DUAL_VOLTAGE_OK_RE.test(full)) {
      NON_US_VOLTAGE_RE.lastIndex = 0;
      var vTokens = [];
      var vSeen = Object.create(null);
      var vSpans = [];
      var vCount = 0;
      while ((m = NON_US_VOLTAGE_RE.exec(src)) !== null) {
        vCount += 1;
        vSpans.push({ start: m.index, end: m.index + m[0].length });
        var vKey = m[0].toLowerCase();
        if (!vSeen[vKey]) {
          vSeen[vKey] = true;
          vTokens.push(m[0]);
        }
      }
      if (vCount > 0) {
        hits.push({
          ruleId: 'us-hygiene-voltage',
          category: 'us_hygiene',
          categoryLabel: '混字・电压・美制单位',
          severity: 'high',
          matched: formatAggregatedMatched(vTokens, vCount),
          start: vSpans[0].start,
          end: vSpans[0].end,
          spans: vSpans,
          occurrenceCount: vCount,
          reason: '美国标准民用电压为 120V / 60Hz（美规插头 Type A/B）。文案仅标注 220V/230V/240V/50Hz 或欧/英/国标插头，极易引发无法使用与退货投诉。',
          replacement: '如确为宽电压适配器，请明确写出 "100-240V Dual Voltage, US Plug"；若为 USB 供电请标 "USB 5V/2A"。'
        });
      }
    }
    if (!IMPERIAL_UNIT_RE.test(full)) {
      METRIC_UNIT_RE.lastIndex = 0;
      var mTokens = [];
      var seenMetric = Object.create(null);
      var mSpans = [];
      var mCount = 0;
      while ((m = METRIC_UNIT_RE.exec(src)) !== null) {
        mCount += 1;
        mSpans.push({ start: m.index, end: m.index + m[0].length });
        var val = m[0];
        if (!seenMetric[val]) {
          seenMetric[val] = true;
          mTokens.push(val);
        }
      }
      if (mCount > 0) {
        hits.push({
          ruleId: 'us-hygiene-metric-only',
          category: 'us_hygiene',
          categoryLabel: '混字・电压・美制单位',
          severity: 'medium',
          matched: formatAggregatedMatched(mTokens, mCount),
          start: mSpans[0].start,
          end: mSpans[0].end,
          spans: mSpans,
          occurrenceCount: mCount,
          reason: '文案仅使用公制单位（cm / mm / kg / ml / °C），缺乏美国买家习惯的美制单位（in / ft / lb / oz / fl oz / °F），容易导致买错尺寸退货。',
          replacement: '改为「美制在前、公制括注」（如 "4.1 in (105 mm)"、"4.4 oz (125 g)"）。'
        });
      }
    }
    return hits;
  }
  return {
    scanField: scanField
  };
});

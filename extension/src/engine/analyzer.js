(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    var rules = require('../rules/jp-compliance-rules.js');
    var hygiene = require('./jp-hygiene.js');
    var usRules = null;
    var usHygiene = null;
    var euRules = null;
    var euHygiene = null;
    try { usRules = require('../rules/us-compliance-rules.js'); } catch (_e) {}
    try { usHygiene = require('./us-hygiene.js'); } catch (_e) {}
    try { euRules = require('../rules/eu-compliance-rules.js'); } catch (_e) {}
    try { euHygiene = require('./eu-hygiene.js'); } catch (_e) {}
    module.exports = factory(rules, hygiene, usRules, usHygiene, euRules, euHygiene);
  } else {
    root.JPLG_ANALYZER = factory(root.JPLG_RULES, root.JPLG_HYGIENE, root.JPLG_US_RULES, root.JPLG_US_HYGIENE, root.JPLG_EU_RULES, root.JPLG_EU_HYGIENE);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (RULES, HYGIENE, US_RULES, US_HYGIENE, EU_RULES, EU_HYGIENE) {
  'use strict';
  var FIELD_LABELS = {
    title: '商品名 (Title)',
    highlights: '商品ハイライト (Highlights)',
    bullets: '箇条書き (Bullets)',
    description: '商品説明 (Description)',
    searchTerms: '検索キーワード (Backend)'
  };
  var US_FIELD_LABELS = {
    title: 'Product Title',
    highlights: 'Item Highlights',
    bullets: 'Bullet Points',
    description: 'Product Description',
    searchTerms: 'Search Terms (Backend)'
  };
  var EMOJI_REGEX = /\p{Extended_Pictographic}/gu;
  var DECORATIVE_SYMBOL_REGEX = /[!！$?？_{}^★◆■●◎▼▲☆♪※【】]/g;
  var ALL_CAPS_WORD_REGEX = /\b[A-Z][A-Z0-9-]{4,}[A-Z0-9]\b/g;
  var HTML_TAG_REGEX = /<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g;
  function utf8ByteLength(str) {
    if (!str) return 0;
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str).length;
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.byteLength(str, 'utf8');
    }
    var bytes = 0;
    for (var i = 0; i < str.length; i++) {
      var code = str.charCodeAt(i);
      if (code <= 0x7f) bytes += 1;
      else if (code <= 0x7ff) bytes += 2;
      else if (code >= 0xd800 && code <= 0xdbff) {
        bytes += 4;
        i++;
      } else bytes += 3;
    }
    return bytes;
  }
  function normalizeBullets(bullets) {
    if (Array.isArray(bullets)) {
      return bullets.map(function (b) { return String(b || '').trim(); }).filter(Boolean);
    }
    if (typeof bullets === 'string') {
      return bullets
        .split(/\r?\n+/)
        .map(function (b) { return b.trim(); })
        .filter(Boolean);
    }
    return [];
  }
  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  function findDuplicateTitleWords(title, ignoredSet) {
    if (!title) return [];
    var ignore = ignoredSet || RULES.IGNORED_TITLE_WORDS;
    var tokens = title
      .split(/[\s\u3000・、。,/\\|【】\[\]()（）「」『』!！?？★◆-]+/)
      .map(function (t) { return t.trim(); })
      .filter(function (t) {
        return t.length >= 2 && !(ignore && ignore.has(t.toLowerCase())) && !(ignore && ignore.has(t));
      });
    var counts = Object.create(null);
    tokens.forEach(function (tok) {
      var key = tok.toLowerCase();
      counts[key] = counts[key] || { word: tok, count: 0 };
      counts[key].count += 1;
    });
    var dups = [];
    Object.keys(counts).forEach(function (k) {
      if (counts[k].count >= 2) {
        dups.push(counts[k]);
      }
    });
    return dups;
  }
  function findSearchTermsDuplicatesInTitle(searchTerms, title) {
    if (!searchTerms || !title) return [];
    var titleLower = title.toLowerCase();
    var terms = searchTerms
      .split(/[\s\u3000、,，。;；]+/)
      .map(function (t) { return t.trim(); })
      .filter(function (t) { return t.length >= 2; });
    var seen = Object.create(null);
    var dups = [];
    terms.forEach(function (term) {
      var key = term.toLowerCase();
      if (seen[key]) return;
      seen[key] = true;
      if (titleLower.indexOf(key) !== -1) {
        dups.push(term);
      }
    });
    return dups;
  }
  function computeScriptStats(text) {
    var kanji = 0;
    var hiragana = 0;
    var katakana = 0;
    var alnum = 0;
    var other = 0;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (/[\s\u3000]/.test(ch)) continue;
      if (/[\u4E00-\u9FFF\u3400-\u4DBF]/.test(ch)) kanji++;
      else if (/[\u3040-\u309F]/.test(ch)) hiragana++;
      else if (/[\u30A0-\u30FF]/.test(ch)) katakana++;
      else if (/[A-Za-z0-9]/.test(ch)) alnum++;
      else other++;
    }
    var total = kanji + hiragana + katakana + alnum;
    function pct(n) {
      return total > 0 ? Math.round((n / total) * 1000) / 10 : 0;
    }
    return {
      total: total,
      kanji: { count: kanji, pct: pct(kanji) },
      hiragana: { count: hiragana, pct: pct(hiragana) },
      katakana: { count: katakana, pct: pct(katakana) },
      alnum: { count: alnum, pct: pct(alnum) },
      other: { count: other, pct: pct(other) }
    };
  }
  function buildNonOverlappingSpans(spans) {
    var severityRank = { high: 3, medium: 2, low: 1 };
    var sorted = spans.slice().sort(function (a, b) {
      if (a.start !== b.start) return a.start - b.start;
      var sr = (severityRank[b.severity] || 0) - (severityRank[a.severity] || 0);
      if (sr !== 0) return sr;
      return (b.end - b.start) - (a.end - a.start);
    });
    var merged = [];
    sorted.forEach(function (span) {
      if (span.start < 0 || span.end <= span.start) return;
      var last = merged[merged.length - 1];
      if (!last || span.start >= last.end) {
        merged.push({
          start: span.start,
          end: span.end,
          severity: span.severity,
          category: span.category,
          label: span.label
        });
      } else if ((severityRank[span.severity] || 0) > (severityRank[last.severity] || 0)) {
        last.severity = span.severity;
        last.end = Math.max(last.end, span.end);
        last.label = span.label;
      }
    });
    return merged;
  }
  function buildCustomRuleObjects(customRules, catMeta) {
    if (!Array.isArray(customRules)) return [];
    var out = [];
    customRules.forEach(function (item, idx) {
      if (!item || typeof item !== 'object') return;
      var keyword = String(item.keyword || '').trim();
      if (!keyword) return;
      out.push({
        id: String(item.id || ('custom-' + (idx + 1))),
        category: 'custom',
        categoryLabel: (catMeta && catMeta.custom) ? catMeta.custom.label : '自定义专属词库',
        severity: item.severity === 'high' || item.severity === 'low' ? item.severity : 'medium',
        matchType: 'substring',
        patterns: [keyword],
        reason: String(item.reason || '命中自定义专属违禁词库（请按内部合规标准复核）。').trim(),
        replacement: String(item.replacement || '删除该词或替换为客观参数/场景表达。').trim()
      });
    });
    return out;
  }
  function buildWhitelistSet(whitelist) {
    var set = Object.create(null);
    if (!Array.isArray(whitelist)) return set;
    whitelist.forEach(function (w) {
      var s = String(w || '').trim().toLowerCase();
      if (s) set[s] = true;
    });
    return set;
  }
  function stripAggSuffix(str) {
    return String(str || '')
      .replace(/\s*等共\s*\d+\s*处\s*$/, '')
      .replace(/（共\s*\d+\s*处）\s*$/, '')
      .trim();
  }
  function deduplicateFindings(findingsList) {
    if (!Array.isArray(findingsList) || findingsList.length === 0) return [];
    var groups = Object.create(null);
    var order = [];
    findingsList.forEach(function (f) {
      if (!f || typeof f !== 'object') return;
      var key = [
        String(f.severity || ''),
        String(f.category || ''),
        String(f.reason || '').trim(),
        String(f.replacement || '').trim()
      ].join('||');
      if (!groups[key]) {
        groups[key] = [];
        order.push(key);
      }
      groups[key].push(f);
    });
    var out = [];
    order.forEach(function (key) {
      var list = groups[key];
      var first = list[0];
      if (list.length === 1) {
        var single = Object.assign({}, first);
        single.occurrenceCount = Number(first.occurrenceCount) || 1;
        out.push(single);
        return;
      }
      var fieldLabels = [];
      var seenFields = Object.create(null);
      var tokens = [];
      var seenTokens = Object.create(null);
      var totalOcc = 0;
      list.forEach(function (item) {
        totalOcc += Number(item.occurrenceCount) || 1;
        var fl = String(item.fieldLabel || item.field || '').trim();
        if (fl && !seenFields[fl]) {
          seenFields[fl] = true;
          fieldLabels.push(fl);
        }
        var rawMatched = stripAggSuffix(item.matched);
        if (rawMatched) {
          var parts = rawMatched.split('、');
          parts.forEach(function (p) {
            var tok = p.trim();
            if (!tok) return;
            var tk = tok.toLowerCase();
            if (!seenTokens[tk]) {
              seenTokens[tk] = true;
              tokens.push(tok);
            }
          });
        }
      });
      var shownFields = fieldLabels.slice(0, 3).join(' · ');
      if (fieldLabels.length > 3) {
        shownFields += ' 等' + fieldLabels.length + '处字段';
      }
      var shownTokens = tokens.slice(0, 6);
      var matchedStr = shownTokens.join('、');
      if (tokens.length > 6 || totalOcc > shownTokens.length) {
        matchedStr += tokens.length > 6
          ? (' 等共 ' + totalOcc + ' 处')
          : ('（共 ' + totalOcc + ' 处）');
      }
      out.push({
        id: first.id,
        ruleId: first.ruleId,
        category: first.category,
        categoryLabel: first.categoryLabel,
        severity: first.severity,
        field: first.field,
        fieldLabel: shownFields || first.fieldLabel || first.field,
        matched: matchedStr || first.matched,
        start: first.start,
        end: first.end,
        reason: first.reason,
        replacement: first.replacement,
        occurrenceCount: totalOcc
      });
    });
    return out;
  }
  function analyzeListing(rawInput, rawOptions) {
    var input = rawInput || {};
    var opts = rawOptions || {};
    var rawMkt = String(opts.marketplace || input.marketplace || 'jp').toLowerCase();
    var market = (rawMkt === 'us' || rawMkt === 'uk' || rawMkt === 'de' || rawMkt === 'fr') ? rawMkt : 'jp';
    var isEu = market === 'uk' || market === 'de' || market === 'fr';
    var isUs = market === 'us' || isEu;
    var activeRulePack = isEu && EU_RULES ? EU_RULES : ((market === 'us' && US_RULES) ? US_RULES : RULES);
    var activeHygiene = isEu ? EU_HYGIENE : (market === 'us' ? US_HYGIENE : HYGIENE);
    var labels = isUs ? US_FIELD_LABELS : FIELD_LABELS;
    var titleLimit = 75;
    var highlightsLimit = 125;
    var searchTermsLimit = isUs ? 250 : 500;
    var baseRules = isEu && EU_RULES && typeof EU_RULES.getRulesForMarket === 'function'
      ? EU_RULES.getRulesForMarket(market)
      : (activeRulePack.COMPLIANCE_RULES || []);
    var activeRules = baseRules.concat(buildCustomRuleObjects(opts.customRules, activeRulePack.CATEGORY_META));
    var whitelistSet = buildWhitelistSet(opts.whitelist);
    var suppressedWhitelistCount = 0;
    var title = String(input.title || '').trim();
    var highlights = String(input.highlights || '').trim();
    var bullets = normalizeBullets(input.bullets);
    var description = String(input.description || '').trim();
    var searchTerms = String(input.searchTerms || '').trim();
    var fullListingText = [title, highlights, bullets.join('\n'), description, searchTerms].join('\n');
    var findings = [];
    var spanBuckets = {
      title: [],
      highlights: [],
      bullets: bullets.map(function () { return []; }),
      description: [],
      searchTerms: []
    };
    var nextId = 1;
    function pushFinding(f, spanInfo) {
      findings.push({
        id: 'F-' + nextId++,
        ruleId: f.ruleId,
        category: f.category,
        categoryLabel: f.categoryLabel || (activeRulePack.CATEGORY_META[f.category] ? activeRulePack.CATEGORY_META[f.category].label : f.category),
        severity: f.severity,
        field: f.field,
        fieldLabel: f.fieldLabel || labels[f.field] || f.field,
        matched: f.matched,
        start: f.start,
        end: f.end,
        occurrenceCount: Number(f.occurrenceCount) || 1,
        reason: f.reason,
        replacement: f.replacement
      });
      if (spanInfo && typeof spanInfo.start === 'number' && typeof spanInfo.end === 'number') {
        var spanObj = {
          start: spanInfo.start,
          end: spanInfo.end,
          severity: f.severity,
          category: f.category,
          label: f.categoryLabel || ''
        };
        if (f.field === 'bullets' && typeof spanInfo.bulletIndex === 'number') {
          spanBuckets.bullets[spanInfo.bulletIndex].push(spanObj);
        } else if (spanBuckets[f.field]) {
          spanBuckets[f.field].push(spanObj);
        }
      }
    }
    function scanTextWithRules(field, fieldLabel, text, bulletIndex) {
      if (!text) return;
      activeRules.forEach(function (rule) {
        if (rule.excludeIfListingContainsRegex && rule.excludeIfListingContainsRegex.test(fullListingText)) {
          return;
        }
        var seenRuleSpans = Object.create(null);
        rule.patterns.forEach(function (pat) {
          var re;
          if (rule.matchType === 'regex') {
            re = new RegExp(pat, rule.flags || 'gi');
          } else {
            re = new RegExp(escapeRegex(pat), rule.caseSensitive ? 'g' : 'gi');
          }
          var match;
          while ((match = re.exec(text)) !== null) {
            if (match[0].length === 0) {
              re.lastIndex++;
              continue;
            }
            var start = match.index;
            var end = start + match[0].length;
            var spanKey = start + ':' + end;
            if (seenRuleSpans[spanKey]) continue;
            if (rule.excludeIfContextRegex) {
              var padBefore = rule.contextPadding ? rule.contextPadding[0] : 8;
              var padAfter = rule.contextPadding ? rule.contextPadding[1] : 12;
              var ctx = text.slice(Math.max(0, start - padBefore), Math.min(text.length, end + padAfter));
              if (rule.excludeIfContextRegex.test(ctx)) {
                continue;
              }
            }
            seenRuleSpans[spanKey] = true;
            if (whitelistSet[match[0].trim().toLowerCase()]) {
              suppressedWhitelistCount += 1;
              continue;
            }
            pushFinding(
              {
                ruleId: rule.id,
                category: rule.category,
                categoryLabel: rule.categoryLabel,
                severity: rule.severity,
                field: field,
                fieldLabel: fieldLabel,
                matched: match[0],
                start: start,
                end: end,
                reason: rule.reason,
                replacement: rule.replacement
              },
              { start: start, end: end, bulletIndex: bulletIndex }
            );
          }
        });
      });
    }
    scanTextWithRules('title', labels.title, title);
    scanTextWithRules('highlights', labels.highlights, highlights);
    bullets.forEach(function (b, idx) {
      scanTextWithRules('bullets', (isUs ? 'Bullet #' : '箇条書き #') + (idx + 1), b, idx);
    });
    scanTextWithRules('description', labels.description, description);
    scanTextWithRules('searchTerms', labels.searchTerms, searchTerms);
    if (activeHygiene && typeof activeHygiene.scanField === 'function' && opts.enableHygiene !== false) {
      var runHygiene = function (field, fieldLabel, text, bulletIndex) {
        if (!text) return;
        var hits = isEu
          ? activeHygiene.scanField(text, fieldLabel, market)
          : activeHygiene.scanField(text, fullListingText);
        hits.forEach(function (h) {
          if (whitelistSet[String(h.matched || '').trim().toLowerCase()]) {
            suppressedWhitelistCount += 1;
            return;
          }
          pushFinding(
            {
              ruleId: h.ruleId,
              category: h.category,
              categoryLabel: h.categoryLabel,
              severity: h.severity,
              field: field,
              fieldLabel: fieldLabel,
              matched: h.matched,
              start: h.start,
              end: h.end,
              occurrenceCount: h.occurrenceCount,
              reason: h.reason,
              replacement: h.replacement
            },
            null
          );
          if (Array.isArray(h.spans) && h.spans.length > 0) {
            h.spans.forEach(function (sp) {
              if (sp && typeof sp.start === 'number' && typeof sp.end === 'number') {
                var spObj = {
                  start: sp.start,
                  end: sp.end,
                  severity: h.severity,
                  category: h.category,
                  label: h.categoryLabel || ''
                };
                if (field === 'bullets' && typeof bulletIndex === 'number') {
                  spanBuckets.bullets[bulletIndex].push(spObj);
                } else if (spanBuckets[field]) {
                  spanBuckets[field].push(spObj);
                }
              }
            });
          } else if (typeof h.start === 'number' && typeof h.end === 'number') {
            var singleSp = {
              start: h.start,
              end: h.end,
              severity: h.severity,
              category: h.category,
              label: h.categoryLabel || ''
            };
            if (field === 'bullets' && typeof bulletIndex === 'number') {
              spanBuckets.bullets[bulletIndex].push(singleSp);
            } else if (spanBuckets[field]) {
              spanBuckets[field].push(singleSp);
            }
          }
        });
      };
      runHygiene('title', labels.title, title);
      runHygiene('highlights', labels.highlights, highlights);
      bullets.forEach(function (b, idx) {
        runHygiene('bullets', (isUs ? 'Bullet #' : '箇条書き #') + (idx + 1), b, idx);
      });
      runHygiene('description', labels.description, description);
      runHygiene('searchTerms', labels.searchTerms, searchTerms);
    }
    var totalEmojiCount = 0;
    function countAndFlagEmojis(field, fieldLabel, text, severity, bulletIndex) {
      if (!text) return 0;
      var matches = [];
      var re = new RegExp(EMOJI_REGEX.source, 'gu');
      var m;
      while ((m = re.exec(text)) !== null) {
        matches.push({ text: m[0], start: m.index, end: m.index + m[0].length });
      }
      if (matches.length > 0) {
        totalEmojiCount += matches.length;
        pushFinding(
          {
            ruleId: 'format-emoji-' + field,
            category: 'format',
            categoryLabel: activeRulePack.CATEGORY_META.format.label,
            severity: severity,
            field: field,
            fieldLabel: fieldLabel,
            matched: matches.map(function (x) { return x.text; }).join(' '),
            start: matches[0].start,
            end: matches[0].end,
            reason: isUs
              ? 'Amazon.com 政策红线：商品标题与五点描述严禁使用 Emoji 表情符号，可能触发抑制展示。'
              : 'Amazon.co.jp 政策红线：商品标题与五点描述严禁使用 Emoji 表情符号，可能触发抑制展示。',
            replacement: isUs
              ? '删除全部 Emoji，五点统一使用简洁英文短标题开头（Title Case）。'
              : '删除全部 Emoji，五点统一使用「【簡潔な日本語見出し】本文」格式。'
          },
          { start: matches[0].start, end: matches[0].end, bulletIndex: bulletIndex }
        );
      }
      return matches.length;
    }
    var titleChars = title.length;
    if (titleChars > titleLimit) {
      pushFinding({
        ruleId: 'format-title-length',
        category: 'format',
        categoryLabel: activeRulePack.CATEGORY_META.format.label,
        severity: titleChars > 100 ? 'high' : 'medium',
        field: 'title',
        fieldLabel: labels.title,
        matched: titleChars + ' / ' + titleLimit + (isUs ? ' chars' : ' 字符'),
        start: titleLimit,
        end: titleChars,
        reason: 'Amazon 2026.7.27 标题新规：非媒体类目主标题严格上限 75 字符（当前 ' + titleChars + ' 字符）。超限可能触发亚马逊 AI 自动改写，且主标题超过 75 字符时前台将隐藏商品亮点（Item Highlights）！',
        replacement: '精简主标题至 75 字符以内（品牌 + 核心词 + 关键规格），次要卖点移至 125 字符以内的商品亮点（Item Highlights）与五点描述。'
      });
    }
    if (title) {
      countAndFlagEmojis('title', labels.title, title, 'high');
      var symMatches = title.match(DECORATIVE_SYMBOL_REGEX);
      if (symMatches && symMatches.length > 0) {
        var uniqueSyms = Array.from(new Set(symMatches)).join(' ');
        pushFinding({
          ruleId: 'format-title-symbols',
          category: 'format',
          categoryLabel: activeRulePack.CATEGORY_META.format.label,
          severity: isUs ? 'high' : 'medium',
          field: 'title',
          fieldLabel: labels.title,
          matched: uniqueSyms,
          reason: isUs
            ? 'Amazon.com 2025 标题新规：禁止在标题中使用 ! $ ? _ { } ^ 等装饰性符号或特殊括号。'
            : '标题含装饰性特殊符号（如 ! ★ ◆ 【】 等），不符合日本站标题规范并带有明显铺货感。',
          replacement: '仅使用半角空格或短横线/逗号分隔关键词，移除感叹号、星号与方括号。'
        });
      }
    }
    var duplicateTitleWords = findDuplicateTitleWords(title, activeRulePack.IGNORED_TITLE_WORDS);
    var usOverRepeatWords = isUs ? duplicateTitleWords.filter(function (d) { return d.count > 2; }) : [];
    if (isUs && usOverRepeatWords.length > 0) {
      pushFinding({
        ruleId: 'format-title-duplicates',
        category: 'format',
        categoryLabel: activeRulePack.CATEGORY_META.format.label,
        severity: 'high',
        field: 'title',
        fieldLabel: labels.title,
        matched: usOverRepeatWords.map(function (d) { return d.word + '×' + d.count; }).join(', '),
        reason: 'Amazon.com 2025 标题新规：同一个实词在标题中禁止出现超过 2 次（不含介词/冠词/连词），超限可能被平台强制改写标题！',
        replacement: '同一实词最多保留 2 次，删去堆砌词换成同义场景词。'
      });
    } else if (!isUs && duplicateTitleWords.length > 0) {
      pushFinding({
        ruleId: 'format-title-duplicates',
        category: 'format',
        categoryLabel: activeRulePack.CATEGORY_META.format.label,
        severity: 'medium',
        field: 'title',
        fieldLabel: labels.title,
        matched: duplicateTitleWords.map(function (d) { return d.word + '×' + d.count; }).join(', '),
        reason: '标题存在重复实词（原则上同一词汇在标题内不要重复 2 次以上）。',
        replacement: '保留一次即可，把节省下的字符位用于补充核心片假名/平假名变体或关键规格。'
      });
    }
    var highlightsChars = highlights.length;
    if (highlightsChars > highlightsLimit) {
      pushFinding({
        ruleId: 'format-highlights-length',
        category: 'format',
        categoryLabel: activeRulePack.CATEGORY_META.format.label,
        severity: 'medium',
        field: 'highlights',
        fieldLabel: labels.highlights,
        matched: highlightsChars + ' / ' + highlightsLimit,
        reason: 'Amazon 2026 新规：Item Highlights（商品亮点）上限 ' + highlightsLimit + ' 字符（当前 ' + highlightsChars + '），与 75 字符主标题合计 200 字符。',
        replacement: '精简为 ' + highlightsLimit + ' 字符以内的客观材质、参数与主要场景摘要（逗号分隔短语更利索引）。'
      });
    }
    bullets.forEach(function (b, idx) {
      var label = (isUs ? 'Bullet #' : '箇条書き #') + (idx + 1);
      countAndFlagEmojis('bullets', label, b, 'high', idx);
      var capsMatches = [];
      var capsRe = new RegExp(ALL_CAPS_WORD_REGEX.source, 'g');
      var cm;
      while ((cm = capsRe.exec(b)) !== null) {
        if (!activeRulePack.SAFE_UPPERCASE_ACRONYMS.has(cm[0])) {
          capsMatches.push(cm[0]);
        }
      }
      if (capsMatches.length > 0) {
        pushFinding({
          ruleId: 'format-bullet-allcaps',
          category: 'format',
          categoryLabel: activeRulePack.CATEGORY_META.format.label,
          severity: 'low',
          field: 'bullets',
          fieldLabel: label,
          matched: Array.from(new Set(capsMatches)).join(', '),
          reason: '五点中出现较长的全大写英文单词，Amazon 政策禁止整词全大写宣泄式排版。',
          replacement: '改为 Title Case 或自然句子写法（USB、LED、IPX6、FDA、FCC 等专有缩写除外）。'
        });
      }
    });
    if (bullets.length > 0 && bullets.length < 5) {
      pushFinding({
        ruleId: 'format-bullet-count',
        category: 'format',
        categoryLabel: activeRulePack.CATEGORY_META.format.label,
        severity: 'low',
        field: 'bullets',
        fieldLabel: labels.bullets,
        matched: bullets.length + ' / 5',
        reason: '当前仅检测到 ' + bullets.length + ' 条五点描述，建议写满 5 条覆盖核心卖点、场景、硬参数、兼容清单与售后说明。',
        replacement: '补足至 5 条以兼顾买家转化与 Rufus / COSMO 结构化抓取。'
      });
    }
    if (description) {
      var forbiddenTags = [];
      var htmlRe = new RegExp(HTML_TAG_REGEX.source, 'g');
      var hm;
      while ((hm = htmlRe.exec(description)) !== null) {
        var tagName = hm[2].toLowerCase();
        if (tagName !== 'br') {
          forbiddenTags.push(hm[0]);
        }
      }
      if (forbiddenTags.length > 0) {
        pushFinding({
          ruleId: 'format-desc-html',
          category: 'format',
          categoryLabel: activeRulePack.CATEGORY_META.format.label,
          severity: 'high',
          field: 'description',
          fieldLabel: labels.description,
          matched: Array.from(new Set(forbiddenTags)).slice(0, 6).join(' '),
          reason: 'Amazon 商品描述严禁使用除 <br> 以外的任何 HTML 标签（如 <b>、<ul>、<li>、<p>）。',
          replacement: '移除全部 HTML 样式标签，改用纯文本 + <br> 换行排版。'
        });
      }
    }
    var searchTermsBytes = utf8ByteLength(searchTerms);
    if (searchTermsBytes >= searchTermsLimit) {
      pushFinding({
        ruleId: 'format-st-bytes',
        category: 'format',
        categoryLabel: activeRulePack.CATEGORY_META.format.label,
        severity: 'high',
        field: 'searchTerms',
        fieldLabel: labels.searchTerms,
        matched: searchTermsBytes + ' / ' + searchTermsLimit + ' Bytes',
        reason: '后台 Search Terms 严格要求小于 ' + searchTermsLimit + ' UTF-8 字节（当前 ' + searchTermsBytes + ' 字节），超限可能导致整栏检索词不被索引！',
        replacement: isUs
          ? '删去标点与标题重复词，控制在 230〜245 Bytes 以内（纯半角空格分隔）。'
          : '删去标点与标题重复词，控制在 450〜490 字节以内（约 150〜160 个全角日文字符）。'
      });
    }
    if (searchTerms && /[、,，。;；]/.test(searchTerms)) {
      var puncts = Array.from(new Set(searchTerms.match(/[、,，。;；]/g) || [])).join(' ');
      pushFinding({
        ruleId: 'format-st-punctuation',
        category: 'format',
        categoryLabel: activeRulePack.CATEGORY_META.format.label,
        severity: 'medium',
        field: 'searchTerms',
        fieldLabel: labels.searchTerms,
        matched: puncts,
        reason: '后台搜索词包含逗号或句号等无意义分隔符，白白浪费宝贵的 UTF-8 字节预算。',
        replacement: '全部替换为单个半角空格分隔。'
      });
    }
    var stTitleDups = findSearchTermsDuplicatesInTitle(searchTerms, title);
    if (stTitleDups.length > 0) {
      pushFinding({
        ruleId: 'format-st-title-dup',
        category: 'format',
        categoryLabel: activeRulePack.CATEGORY_META.format.label,
        severity: 'low',
        field: 'searchTerms',
        fieldLabel: labels.searchTerms,
        matched: stTitleDups.slice(0, 8).join(', ') + (stTitleDups.length > 8 ? ' 等' + stTitleDups.length + '词' : ''),
        reason: '后台词重复了标题中已包含的词根，无需重复索引，建议腾出字节补全未覆盖的同义词/长尾词。',
        replacement: isUs
          ? '删去与标题重复的词，补充同义词、拼写变体或使用场景词。'
          : '删去与标题完全重复的词汇，补入平假名、片假名、同义词与场景词。'
      });
    }
    var scriptSampleText = [title, bullets.join(' ')].join(' ');
    var scriptStats = computeScriptStats(scriptSampleText);
    if (!isUs && scriptStats.total >= 30) {
      if (scriptStats.kanji.pct > 55) {
        pushFinding({
          ruleId: 'script-kanji-heavy',
          category: 'translationese',
          categoryLabel: RULES.CATEGORY_META.translationese.label,
          severity: 'medium',
          field: 'title',
          fieldLabel: '标题 + 五点文字结构',
          matched: '漢字占比 ' + scriptStats.kanji.pct + '%',
          reason: '汉字占比过高（>' + 55 + '%），在日本人眼中呈现厚重的“中文说明书/中华日语”压迫感，易拉低阅读意愿与转化。',
          replacement: '适当将副词/动词/常用表达转为ひらがな（如「出来る→できる」「様々→さまざま」「非常に→とても」），增强本土亲和力。'
        });
      }
      if (scriptStats.katakana.pct < 5) {
        pushFinding({
          ruleId: 'script-katakana-low',
          category: 'translationese',
          categoryLabel: RULES.CATEGORY_META.translationese.label,
          severity: 'low',
          field: 'title',
          fieldLabel: '标题 + 五点文字结构',
          matched: 'カタカナ占比 ' + scriptStats.katakana.pct + '%',
          reason: '片假名占比偏低（<5%），可能遗漏日本买家高频搜索的外来语/片假名词根。',
          replacement: '检查同类头部竞品常用片假名词（如「コンパクト / シンプル / アウトドア / ケース / ライト」）并自然融入。'
        });
      }
    }
    findings = deduplicateFindings(findings);
    var highCount = 0;
    var mediumCount = 0;
    var lowCount = 0;
    var formatIssues = 0;
    var translationeseIssues = 0;
    var byCategory = Object.create(null);
    var penalizedKeys = Object.create(null);
    var compliancePenalty = 0;
    var nativePenalty = 0;
    findings.forEach(function (f) {
      if (f.severity === 'high') highCount++;
      else if (f.severity === 'medium') mediumCount++;
      else lowCount++;
      if (f.category === 'format') formatIssues++;
      if (f.category === 'translationese') translationeseIssues++;
      byCategory[f.category] = (byCategory[f.category] || 0) + 1;
      var pKey = f.ruleId + '|' + f.field;
      if (penalizedKeys[pKey]) return;
      penalizedKeys[pKey] = true;
      if (f.category === 'translationese') {
        nativePenalty += f.ruleId === 'script-kanji-heavy' ? 14 : 9;
      } else if (f.category === 'format') {
        if (f.severity === 'high') {
          compliancePenalty += 12;
          nativePenalty += 8;
        } else if (f.severity === 'medium') {
          compliancePenalty += 5;
          nativePenalty += 6;
        } else {
          compliancePenalty += 2;
          nativePenalty += 4;
        }
      } else {
        if (f.severity === 'high') compliancePenalty += 15;
        else if (f.severity === 'medium') compliancePenalty += 6;
        else compliancePenalty += 2;
      }
    });
    if (!isUs && scriptStats.total >= 30 && scriptStats.katakana.pct < 5) {
      nativePenalty += 6;
    }
    var complianceScore = Math.max(0, Math.min(100, 100 - compliancePenalty));
    var nativeScore = Math.max(0, Math.min(100, 100 - nativePenalty));
    var riskLevel = 'safe';
    if (highCount > 0 || complianceScore < 60) {
      riskLevel = 'danger';
    } else if (mediumCount > 0 || complianceScore < 85) {
      riskLevel = 'warning';
    }
    var sevOrder = { high: 0, medium: 1, low: 2 };
    findings.sort(function (a, b) {
      return (sevOrder[a.severity] || 9) - (sevOrder[b.severity] || 9);
    });
    return {
      marketplace: market,
      meta: {
        asin: String(input.asin || '').trim(),
        sourceUrl: String(input.sourceUrl || '').trim(),
        marketplace: market,
        scannedAt: new Date().toISOString()
      },
      metrics: {
        marketplace: market,
        titleChars: titleChars,
        titleLimit: titleLimit,
        titleLimitNote: '2026新规≤75字 · 仅计主标题',
        highlightsChars: highlightsChars,
        highlightsLimit: highlightsLimit,
        highlightsLimitNote: '≤125字 · 标题≤75才展示',
        bulletCount: bullets.length,
        searchTermsBytes: searchTermsBytes,
        searchTermsLimit: searchTermsLimit,
        emojiCount: totalEmojiCount,
        duplicateTitleWords: duplicateTitleWords,
        searchTermsTitleDupCount: stTitleDups.length
      },
      scriptStats: scriptStats,
      scores: {
        complianceScore: complianceScore,
        nativeScore: nativeScore,
        riskLevel: riskLevel
      },
      summary: {
        total: findings.length,
        high: highCount,
        medium: mediumCount,
        low: lowCount,
        formatIssues: formatIssues,
        translationeseIssues: translationeseIssues,
        suppressedWhitelistCount: suppressedWhitelistCount,
        byCategory: byCategory
      },
      findings: findings,
      highlightsMap: {
        title: buildNonOverlappingSpans(spanBuckets.title),
        highlights: buildNonOverlappingSpans(spanBuckets.highlights),
        bullets: spanBuckets.bullets.map(buildNonOverlappingSpans),
        description: buildNonOverlappingSpans(spanBuckets.description),
        searchTerms: buildNonOverlappingSpans(spanBuckets.searchTerms)
      }
    };
  }
  function generateMarkdownReport(result, rawInput) {
    var input = rawInput || {};
    var riskBadge =
      result.scores.riskLevel === 'danger'
        ? '🔴 高危红灯（建议整改后再上架/投放）'
        : result.scores.riskLevel === 'warning'
        ? '🟡 预警黄灯（存在待核验或优化项）'
        : '🟢 绿灯通过（未触发内置高危词库）';
    var isUs = result.marketplace === 'us';
    var lines = [];
    lines.push(isUs
      ? '# 亚马逊美国站 (Amazon.com) Listing 合规与本土语感体检报告'
      : '# 亚马逊日本站 (Amazon.co.jp) Listing 合规与本土语感体检报告');
    lines.push('');
    lines.push('> 检测方式：**AMZ Listing Guard 本地离线引擎（0 网络请求 · 不接触卖家后台）**');
    if (result.meta.asin) lines.push('- **ASIN**：`' + result.meta.asin + '`');
    if (result.meta.sourceUrl) lines.push('- **来源链接**：' + result.meta.sourceUrl);
    lines.push('- **综合风险评级**：' + riskBadge);
    lines.push(
      '- **合规安全分**：**' +
        result.scores.complianceScore +
        ' / 100** ｜ **本土语感分**：**' +
        result.scores.nativeScore +
        ' / 100**'
    );
    lines.push(
      '- **问题汇总**：共 **' +
        result.summary.total +
        '** 项（高危 ' +
        result.summary.high +
        ' / 预警 ' +
        result.summary.medium +
        ' / 语感与提示 ' +
        result.summary.low +
        '）'
    );
    lines.push('');
    lines.push('## 一、基础结构与字节校验');
    lines.push('| 检测项 | 当前数值 | 推荐红线 | 状态 |');
    lines.push('| :--- | :---: | :---: | :---: |');
    lines.push(
      '| 标题长度 (Title) | ' +
        result.metrics.titleChars +
        ' 字符 | ≤ ' + result.metrics.titleLimit + ' | ' +
        (result.metrics.titleChars <= result.metrics.titleLimit ? '✅' : '⚠️ 超限') +
        ' |'
    );
    lines.push(
      '| 商品亮点 (Highlights) | ' +
        result.metrics.highlightsChars +
        ' 字符 | ≤ ' + result.metrics.highlightsLimit + ' | ' +
        (result.metrics.highlightsChars <= result.metrics.highlightsLimit ? '✅' : '⚠️ 超限') +
        ' |'
    );
    lines.push(
      '| 后台检索词 (Search Terms) | ' +
        result.metrics.searchTermsBytes +
        ' Bytes | < ' + result.metrics.searchTermsLimit + ' Bytes | ' +
        (result.metrics.searchTermsBytes < result.metrics.searchTermsLimit ? '✅' : '🔴 超限') +
        ' |'
    );
    lines.push(
      '| 标题/五点 Emoji | ' +
        result.metrics.emojiCount +
        ' 个 | 0 个 | ' +
        (result.metrics.emojiCount === 0 ? '✅' : '🔴 禁用') +
        ' |'
    );
    if (!isUs) {
      lines.push('');
      lines.push('## 二、日语四类文字分布（标题 + 五点）');
      lines.push(
        '- 漢字：**' +
          result.scriptStats.kanji.pct +
          '%** ｜ ひらがな：**' +
          result.scriptStats.hiragana.pct +
          '%** ｜ カタカナ：**' +
          result.scriptStats.katakana.pct +
          '%** ｜ 英数字：**' +
          result.scriptStats.alnum.pct +
          '%**'
      );
    }
    lines.push('');
    if (result.findings.length === 0) {
      lines.push('## 三、风险明细');
      lines.push('未检测到内置合规红线词、格式违规或明显机翻腔。');
    } else {
      lines.push('## 三、风险明细与合规改写建议');
      result.findings.forEach(function (f, i) {
        var icon = f.severity === 'high' ? '🔴' : f.severity === 'medium' ? '🟡' : '🔵';
        lines.push(
          (i + 1) +
            '. ' +
            icon +
            ' **[' +
            f.categoryLabel +
            ']** `' +
            f.matched +
            '`（位置：' +
            f.fieldLabel +
            '）'
        );
        lines.push('   - 风险说明：' + f.reason);
        lines.push('   - 建议改写：' + f.replacement);
      });
    }
    if (input.title) {
      lines.push('');
      lines.push('## 四、检测快照（标题）');
      lines.push('> ' + input.title);
    }
    lines.push('');
    lines.push('---');
    lines.push(
      isUs
        ? '*免责声明：本报告基于美国 FDA / EPA-FIFRA / FTC / TRO / FCC / CPSC 及 Amazon.com 公开政策常见风险词库进行前置筛查，不构成正式法律意见。涉及医疗/无线/儿童/电池等强制资质请以官方检测报告为准。*'
        : '*免责声明：本报告基于日本《景品表示法》《薬機法》及 Amazon.co.jp 公开政策常见风险词库进行前置筛查，不构成正式法律意见。涉及医療/電気(技適・PSE)/化粧品等特殊资质请以官方认证为准。*'
    );
    return lines.join('\n');
  }
  function generateRewritePrompt(result, rawInput, gapAnalysis) {
    var input = rawInput || {};
    var bullets = normalizeBullets(input.bullets);
    var lines = [];
    var mkt = result.marketplace || 'jp';
    var isUs = mkt === 'us';
    var isEu = mkt === 'uk' || mkt === 'de' || mkt === 'fr';
    var mktLabelMap = {
      us: 'Amazon.com（美国站）母语文案与美国法规合规（FDA / EPA-FIFRA / FTC / TRO 商标 / FCC / CPSC-CPC / UL 4200A）',
      jp: 'Amazon.co.jp（日本站）本土化文案与日本法规合规（《景品表示法》《薬機法》《電波法/技適》《商標法》）',
      uk: 'Amazon.co.uk（英国站）地道英式文案与英国法规合规（UKCA / BS 1363 / MHRA / HSE / ASA / CMA）',
      de: 'Amazon.de（德国站）地道德语文案与德国法规合规（UWG / HWG / CE / GPSR / VerpackG-LUCID / WEEE / BattG）',
      fr: 'Amazon.fr（法国站）地道法语文案与法国法规合规（Loi AGEC / DGCCRF / Triman / GPSR / EPR）'
    };
    lines.push('你是一名精通 ' + (mktLabelMap[mkt] || mktLabelMap.jp) + ' 的资深运营专家。');
    lines.push(isUs
      ? '请严格基于以下商品事实与离线体检报告，**在不虚构任何参数或认证的前提下**，为我重构一套可直接上架、地道北美英文的高转化 Listing。'
      : (isEu
        ? '请严格基于以下商品事实与离线体检报告，**在不虚构任何参数或认证的前提下**，为我重构一套可直接上架、地道本地语言且零律师函/EPR风险的高转化 Listing。'
        : '请严格基于以下商品事实与离线体检报告，**在不虚构任何参数或认证的前提下**，为我重构一套可直接上架、零机翻中华味的高转化日语 Listing。'));
    lines.push('');
    lines.push('## 一、原商品信息（事实边界）');
    if (input.asin) lines.push('- ASIN: ' + input.asin);
    lines.push(isUs ? '- Original Title: ' + (input.title || '(none)') : '- 原タイトル: ' + (input.title || '（未提供）'));
    if (input.highlights) lines.push((isUs ? '- Original Highlights: ' : '- 原ハイライト: ') + input.highlights);
    lines.push(isUs ? '- Original Bullets:' : '- 原箇条書き:');
    if (bullets.length > 0) {
      bullets.forEach(function (b, idx) {
        lines.push('  ' + (idx + 1) + '. ' + b);
      });
    } else {
      lines.push(isUs ? '  (none)' : '  （未提供）');
    }
    if (input.description) {
      lines.push((isUs ? '- Original Description: ' : '- 原商品説明: ') + input.description.slice(0, 1200));
    }
    if (input.searchTerms) {
      lines.push((isUs ? '- Original Search Terms: ' : '- 原バックエンド検索キーワード: ') + input.searchTerms);
    }
    lines.push('');
    lines.push('## 二、离线安检检出的必须整改项（共 ' + result.summary.total + ' 项）');
    if (result.findings.length === 0) {
      lines.push(isUs
        ? '- 未检出明显合规红线，请重点打磨更自然克制的北美母语表达与 Rufus 硬事实密度。'
        : '- 未检出明显合规红线，请重点打磨更自然克制的日式母语表达与 A9 多文字 SEO 覆盖。');
    } else {
      result.findings.forEach(function (f, idx) {
        var tag = f.severity === 'high' ? '[高危必改]' : f.severity === 'medium' ? '[预警复核]' : '[语感优化]';
        lines.push((idx + 1) + '. ' + tag + ' ' + f.categoryLabel + '｜命中：「' + f.matched + '」（' + f.fieldLabel + '）');
        lines.push('   - 整改方向：' + f.replacement);
      });
    }
    if (gapAnalysis && Array.isArray(gapAnalysis.gapTerms) && gapAnalysis.gapTerms.length > 0) {
      lines.push('');
      lines.push(isUs
        ? '## 三、竞品高频漏埋词根（优先自然融入 Title / Bullets / Search Terms）'
        : '## 三、竞品高频漏埋词根（优先自然融入タイトル / 五点 / 后台词）');
      var topGaps = gapAnalysis.gapTerms.slice(0, 15).map(function (g) {
        return g.term + '(×' + g.competitorCount + '竞品)';
      });
      lines.push('- ' + topGaps.join('、'));
    }
    lines.push('');
    lines.push('## 四、硬性输出格式红线（务必逐条核对）');
    if (result.marketplace === 'us') {
      lines.push('1. **Title**：严格 ≤ 200 字符；同一实词最多出现 2 次；禁用 `! $ ? _ { } ^` 等符号。');
      lines.push('2. **Bullets (5 条)**：简洁英文短标题开头，**严禁 Emoji**，必须含美制单位（in / ft / lb / oz / °F）。');
      lines.push('3. **Description**：仅允许纯文本与 `<br>` 换行，禁用其它 HTML 标签与外链。');
      lines.push('4. **Search Terms**：严格 **< 250 Bytes**（建议 220–245 Bytes），半角空格分隔，不重复标题词。');
      lines.push('5. **合规红线**：严禁 `FDA approved / antibacterial / kills 99.9% germs / Made in USA / Velcro / 220V`。');
    } else {
      lines.push('1. **商品名 (Title)**：严格 ≤ 75 字符（含空格）；无重复实词、无装饰符号（! ★ ◆ 【】）、无促销/第一名宣称。');
      lines.push('2. **商品のハイライト (Item Highlights)**：严格 ≤ 125 字符，承接材质/场景/副参数。');
      lines.push('3. **箇条書き (5 Bullet Points)**：统一「【簡潔な日本語見出し】本文」格式，**严禁任何 Emoji**，涵盖痛点、场景、硬参数、兼容/内容物、售后说明。');
      lines.push('4. **商品説明 (Description)**：仅允许纯文本与 `<br>` 换行，**严禁 `<b>` / `<ul>` / `<li>` / `<p>` 等 HTML 标签**及外链/联系方式。');
      lines.push('5. **検索キーワード (Backend Search Terms)**：严格 **< 500 UTF-8 字节**（建议 450〜485 字节），半角空格分隔，**零标点、不重复 Title 词**，优先补全平假名/片假名/英语变体。');
      lines.push('6. **认证与合规红线**：未提供编号前严禁编造 技適マーク / PSE 认证，未获证实前严禁使用 殺菌/治療/No.1/完全防水。');
    }
    lines.push('');
    var outHint = mkt === 'uk'
      ? '请先输出重构后的英国站 Amazon.co.uk 英文终稿，再附一段简短中文自检说明（含公制单位与 UKCA / BS 1363 核查提醒）。'
      : (mkt === 'de'
        ? '请先输出重构后的德国站 Amazon.de 德语终稿，再附一段简短中文自检说明（含 GPSR / LUCID / WEEE / UWG Abmahnung 提醒）。'
        : (mkt === 'fr'
          ? '请先输出重构后的法国站 Amazon.fr 法语终稿，再附一段简短中文自检说明（含 Loi AGEC / Triman / GPSR 核查提醒）。'
          : (isUs
            ? '请先输出重构后的英文终稿（Amazon.com），再附一段简短中文自检说明（含各栏字符/字节数估算及需我确认的 FCC/CPC/UL/EPA/FDA/Prop 65 资质提醒）。'
            : '请先输出重构后的日语终稿，再附一段简短中文自检说明（含各栏字符/字节数估算及需我确认的资质提醒）。')));
    lines.push(outHint);
    return lines.join('\n');
  }
  return {
    analyzeListing: analyzeListing,
    deduplicateFindings: deduplicateFindings,
    generateMarkdownReport: generateMarkdownReport,
    generateRewritePrompt: generateRewritePrompt,
    utf8ByteLength: utf8ByteLength,
    computeScriptStats: computeScriptStats
  };
});

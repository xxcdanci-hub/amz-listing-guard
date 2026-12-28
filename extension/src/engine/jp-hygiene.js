(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.JPLG_HYGIENE = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var CN_TO_JP_CHAR_MAP = {
    '发': '発', '气': '気', '电': '電', '广': '広', '轻': '軽', '乐': '楽', '实': '実',
    '变': '変', '压': '圧', '关': '関', '线': '線', '运': '運', '动': '動', '质': '質',
    '长': '長', '车': '車', '开': '開', '头': '頭', '风': '風', '药': '薬', '备': '備',
    '设': '設', '计': '計', '证': '証', '认': '認', '说': '説', '语': '語', '请': '請',
    '读': '読', '调': '調', '护': '護', '报': '報', '换': '換', '极': '極', '标': '標',
    '检': '検', '样': '様', '满': '満', '热': '熱', '环': '環', '现': '現', '产': '産',
    '确': '確', '离': '離', '种': '種', '稳': '穏', '简': '簡', '红': '紅', '级': '級',
    '约': '約', '细': '細', '终': '終', '经': '経', '结': '結', '给': '給', '绝': '絶',
    '统': '統', '继': '継', '续': '続', '维': '維', '绿': '緑', '紧': '緊', '网': '網',
    '购': '購', '货': '貨', '费': '費', '赠': '贈', '转': '転', '轮': '輪', '软': '軟',
    '较': '較', '载': '載', '输': '輸', '达': '達', '进': '進', '远': '遠', '适': '適',
    '选': '選', '镜': '鏡', '锁': '鎖', '错': '錯', '强': '強', '别': '別', '户': '戸',
    '无': '無', '专': '専', '业': '業', '东': '東', '两': '両', '严': '厳', '个': '個',
    '书': '書', '买': '買', '价': '価', '优': '優', '单': '単', '卖': '売', '卫': '衛',
    '厅': '庁', '历': '歴', '图': '図', '圆': '円', '场': '場', '坏': '壊', '块': '塊',
    '坚': '堅', '复': '複', '对': '対', '导': '導', '层': '層', '岛': '島', '师': '師',
    '带': '帯', '库': '庫', '应': '応', '废': '廃', '张': '張', '弹': '弾', '归': '帰',
    '录': '録', '态': '態', '总': '総', '恶': '悪', '惊': '驚', '惯': '慣', '战': '戦',
    '扩': '拡', '扫': '掃', '择': '択', '损': '損', '摄': '撮', '收': '収', '时': '時',
    '显': '顕', '杂': '雑', '权': '権', '构': '構', '树': '樹', '梦': '夢', '樱': '桜',
    '欢': '歓', '污': '汚', '泽': '沢', '洁': '潔', '测': '測', '济': '済', '浓': '濃',
    '涂': '塗', '润': '潤', '渐': '漸', '灭': '滅', '灵': '霊', '灾': '災', '烟': '煙',
    '烧': '焼', '监': '監', '盘': '盤', '矿': '鉱', '积': '積', '竞': '競', '笔': '筆',
    '筑': '築', '类': '類', '纯': '純', '纸': '紙', '织': '織', '绘': '絵', '绳': '縄',
    '编': '編', '缘': '縁', '缝': '縫', '缩': '縮', '联': '連', '胜': '勝', '脑': '脳',
    '脸': '顔', '营': '営', '蓝': '藍', '藏': '蔵', '补': '補', '见': '見', '观': '観',
    '规': '規', '视': '視', '览': '覧', '觉': '覚', '议': '議', '记': '記', '讲': '講',
    '许': '許', '论': '論', '访': '訪', '评': '評', '识': '識', '诉': '訴', '译': '訳',
    '诚': '誠', '话': '話', '详': '詳', '误': '誤', '谢': '謝', '财': '財', '责': '責',
    '败': '敗', '贵': '貴', '资': '資', '赏': '賞', '过': '過', '还': '還', '这': 'これ',
    '违': '違', '迟': '遅', '邮': '郵', '邻': '隣', '针': '針', '钢': '鋼', '铁': '鉄',
    '铜': '銅', '铝': 'アルミ', '银': '銀', '锅': '鍋', '键': 'キー', '镀': 'メッキ',
    '间': '間', '闻': '聞', '阅': '閲', '阳': '陽', '阴': '陰', '阶': '階', '际': '際',
    '陆': '陸', '险': '険', '隐': '隠', '难': '難', '顶': '頂', '项': '項', '顺': '順',
    '须': '須', '顾': '顧', '预': '預', '领': '領', '频': '頻', '题': '題', '额': '額',
    '颜': '顔', '愿': '願', '飞': '飛', '饭': '飯', '饮': '飲', '饰': '飾', '馆': '館',
    '马': '馬', '驱': '駆', '驻': '駐', '验': '験', '骑': '乗', '鲜': '鮮', '鸟': '鳥',
    '鸡': '鶏', '盐': '塩', '丽': '麗', '齐': '斉', '齿': '歯', '龄': '齢', '龙': '龍',
    '龟': '亀'
  };
  var CN_PUNCT_RE = /[“”‘’；]/g;
  var FULLWIDTH_ALNUM_RE = /[Ａ-Ｚａ-ｚ０-９]{2,}/g;
  var CHINA_VOLTAGE_RE = /(?<!\d)(?:220|230|240)\s*[VＶ]/gi;
  var UNIVERSAL_100V_RE = /100\s*[-〜～~]?\s*(?:240|120)?\s*[VＶ]/i;
  function toHalfWidthAlnum(str) {
    return String(str || '').replace(/[Ａ-Ｚａ-ｚ０-９]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0);
    });
  }
  function scanField(text, fullListingText) {
    var findings = [];
    if (!text) return findings;
    var src = String(text);
    var contextAll = String(fullListingText || src);
    var seenCn = Object.create(null);
    var firstIdx = -1;
    var cnChars = [];
    var replacements = [];
    for (var i = 0; i < src.length; i++) {
      var ch = src[i];
      if (Object.prototype.hasOwnProperty.call(CN_TO_JP_CHAR_MAP, ch)) {
        if (firstIdx === -1) firstIdx = i;
        if (!seenCn[ch]) {
          seenCn[ch] = true;
          cnChars.push(ch);
          replacements.push(ch + ' → ' + CN_TO_JP_CHAR_MAP[ch]);
        }
      }
    }
    if (cnChars.length > 0) {
      findings.push({
        ruleId: 'hygiene-simplified-cn',
        category: 'jp_hygiene',
        categoryLabel: '中日混字・偽日本語',
        severity: 'high',
        matched: cnChars.join(' '),
        start: firstIdx,
        end: firstIdx + 1,
        reason: '检测到混入中国简体字（共 ' + cnChars.length + ' 种）：日本买家只要在标题或五点里瞥见 1 个简体字，就会立刻判定为山寨铺货并关闭页面。',
        replacement: replacements.join('、')
      });
    }
    var pm;
    CN_PUNCT_RE.lastIndex = 0;
    var foundPuncts = [];
    var firstPIdx = -1;
    while ((pm = CN_PUNCT_RE.exec(src)) !== null) {
      if (firstPIdx === -1) firstPIdx = pm.index;
      if (foundPuncts.indexOf(pm[0]) === -1) foundPuncts.push(pm[0]);
    }
    if (foundPuncts.length > 0) {
      findings.push({
        ruleId: 'hygiene-cn-punct',
        category: 'jp_hygiene',
        categoryLabel: '中日混字・偽日本語',
        severity: 'medium',
        matched: foundPuncts.join(' '),
        start: firstPIdx,
        end: firstPIdx + 1,
        reason: '检测到中式弯引号或全角分号（“ ” ‘ ’ ；），属于典型的中文输入法残留痕迹。',
        replacement: '将引号改为日文「」或『』，分号改为「・」或「。」。'
      });
    }
    var fm;
    FULLWIDTH_ALNUM_RE.lastIndex = 0;
    var fwHits = [];
    var firstFw = null;
    while ((fm = FULLWIDTH_ALNUM_RE.exec(src)) !== null) {
      if (!firstFw) firstFw = { start: fm.index, end: fm.index + fm[0].length };
      if (fwHits.indexOf(fm[0]) === -1) fwHits.push(fm[0]);
    }
    if (fwHits.length > 0) {
      var fwReps = fwHits.slice(0, 5).map(function (w) {
        return w + ' → ' + toHalfWidthAlnum(w);
      });
      findings.push({
        ruleId: 'hygiene-fullwidth-alnum',
        category: 'jp_hygiene',
        categoryLabel: '中日混字・偽日本語',
        severity: 'low',
        matched: fwHits.slice(0, 5).join(' '),
        start: firstFw.start,
        end: firstFw.end,
        reason: '检测到全角英数字符（如 ＵＳＢ / １３００），不符合 Amazon.co.jp 半角检索习惯，可能影响 A9 精准匹配。',
        replacement: '统一转为半角英数：' + fwReps.join('、')
      });
    }
    if (!UNIVERSAL_100V_RE.test(contextAll)) {
      var vm;
      CHINA_VOLTAGE_RE.lastIndex = 0;
      var vHits = [];
      var firstV = null;
      while ((vm = CHINA_VOLTAGE_RE.exec(src)) !== null) {
        if (!firstV) firstV = { start: vm.index, end: vm.index + vm[0].length };
        if (vHits.indexOf(vm[0]) === -1) vHits.push(vm[0]);
      }
      if (vHits.length > 0) {
        findings.push({
          ruleId: 'hygiene-china-voltage',
          category: 'jp_hygiene',
          categoryLabel: '中日混字・偽日本語',
          severity: 'high',
          matched: vHits.join(' '),
          start: firstV.start,
          end: firstV.end,
          reason: '日本家用电压为 100V（50Hz/60Hz），文案出现 220V/230V/240V 且未见 100V 宽电压说明，极易引发退货、烧机客诉与合规下架。',
          replacement: '核实电源规格后改为「AC100V 50/60Hz（日本国内仕様）」或宽电压「AC100-240V対応（※日本国内使用可）」。'
        });
      }
    }
    return findings;
  }
  return {
    CN_TO_JP_CHAR_MAP: CN_TO_JP_CHAR_MAP,
    toHalfWidthAlnum: toHalfWidthAlnum,
    scanField: scanField
  };
});

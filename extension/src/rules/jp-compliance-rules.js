(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JPLG_RULES = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var CATEGORY_META = {
    keihin: { label: '景品表示法・誇大広告', shortLabel: '景品表示法', color: '#dc2626' },
    trademark: { label: '商標・互換表記', shortLabel: '商標・互換', color: '#d97706' },
    electronics: { label: '電波法(技適)・PSE・防水', shortLabel: '電子・認証', color: '#2563eb' },
    yakkihou: { label: '薬機法・医療健康効能', shortLabel: '薬機法', color: '#b91c1c' },
    hygiene: { label: '殺菌・抗菌・衛生表記', shortLabel: '衛生・殺菌', color: '#9333ea' },
    eco: { label: '環境表記・グリーンウォッシュ', shortLabel: '環境表記', color: '#059669' },
    platform: { label: 'Amazon.co.jp 政策紅線', shortLabel: '平台紅線', color: '#be123c' },
    translationese: { label: '中华日语味・机翻腔特征', shortLabel: '机翻语感', color: '#ca8a04' },
    format: { label: 'Amazon.co.jp 格式与字节规范', shortLabel: '格式字节', color: '#475569' },
    custom: { label: '自定义专属词库', shortLabel: '自定义词', color: '#7c3aed' },
    jp_hygiene: { label: '中日混字・偽日本語', shortLabel: '混字/电压', color: '#e11d48' }
  };
  return {
    __cloudManaged: true,
    CATEGORY_META: CATEGORY_META,
    COMPLIANCE_RULES: [],
    SAFE_UPPERCASE_ACRONYMS: new Set(['USB', 'LED', 'IPX', 'IP6', 'ABS', 'PVC', 'TPU', 'PSE', 'Type-C']),
    IGNORED_TITLE_WORDS: new Set(['対応', '用', '付き', 'セット']),
    SAMPLE_LISTINGS: {
      risky: {
        label: '高危格式/混字演示样本',
        asin: 'B0DEMOFREE1',
        sourceUrl: '',
        title: '【2026最新】🔥超轻量 ＵＳＢ 加湿器 “静音” 220V 卓上 オフィス 乾燥対策 寝室 車用',
        highlights: '超轻量コンパクト設計で持ち運び便利！“静音”モード搭載、AC 220V電源対応。🔥',
        bullets: [
          '🔥【超轻量・コンパクト】ＵＳＢ給電式でデスクやベッドサイドに置きやすい設計です。',
          '【“静音”動作】夜間も使いやすい220V仕様（日本100V環境での記載確認テスト用）。',
          '【シンプル操作】ボタン一つでミストの切替が可能です。'
        ],
        description: '<b>ご注意</b><br><ul><li>超轻量設計</li><li>220V仕様</li></ul>',
        searchTerms: '加湿器 卓上 USB 静音 オフィス 寝室 車用 小型 コンパクト 軽量 乾燥対策 ミスト ' + 'か湿器 卓上用 ミストディフューザー '.repeat(20)
      },
      clean: {
        label: '合规参考演示样本',
        asin: 'B0DEMOFREE2',
        sourceUrl: '',
        title: '自転車 ライト フロント USB Type-C 充電式 アルミボディ IPX6 防水 夜間走行 通勤',
        highlights: '最大1000ルーメンの明るいフロントライト。工具不要でハンドル直径22〜35mmに取付可能。',
        bullets: [
          'アルミ合金ボディ採用で約125gの軽量設計。通勤・通学の夜間走行を見やすくサポートします。',
          'USB Type-C充電式（推奨入力5V/2A）。IPX6防水仕様（※ゴムキャップを確実に閉じてご使用ください）。',
          '日本語取扱説明書付き。セット内容：本体、ブラケット、USBケーブル。'
        ],
        description: 'サイズ：約105×32×28mm<br>重量：約125g<br>日本語取扱説明書を同梱しております。',
        searchTerms: 'サイクルライト ロードバイク ヘッドライト じゅうでんしき 防水ライト 通学 防災'
      }
    },
    SAMPLE_COMPETITORS: {},
    SAMPLE_NEGATIVE_REVIEWS: '',
    SAMPLE_REVIEWS_DATASET: []
  };
});

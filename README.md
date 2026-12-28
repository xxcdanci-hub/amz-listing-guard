<div align="center">

# 🛡️ AMZ Listing Guard

**面向亚马逊美 · 日 · 英 · 德 · 法 5 大站点的安全型 Listing 体检与竞品工作台（Chrome / Edge MV3）**

[English](./README_EN.md) · [安装教程](#-30-秒安装免费体验版) · [安全承诺](#-零关联风险承诺) · [Pro 专业版](#-free-开源版-vs-pro-云端专业版)

![Version](https://img.shields.io/badge/version-v1.2.2-10b981)
![Manifest](https://img.shields.io/badge/Chrome-Manifest%20V3-2563eb)
![Network](https://img.shields.io/badge/Free%20Edition-Zero%20Network-059669)
![Marketplaces](https://img.shields.io/badge/Sites-US%20%7C%20JP%20%7C%20UK%20%7C%20DE%20%7C%20FR-f59e0b)
![Title Policy](https://img.shields.io/badge/2026%20Title%20Policy-%E2%89%A475%20%2B%20%E2%89%A4125-7c3aed)
![License](https://img.shields.io/badge/License-MIT-slate)

</div>

---

<p align="center">
  <img src="./assets/01-cover.jpg" width="420" alt="AMZ Listing Guard Cover" />
</p>

## ✨ 为什么做这个工具？

做亚马逊运营最耗时间、也最容易踩坑的 4 件事：**合规排雷、竞品做表、差评归因、视觉对齐**。
**AMZ Listing Guard** 坚持 **「只读公开前台商品页 · 绝不触碰卖家后台 · 0 关联风险」** 的安全底线，让你在日常选品浏览器里即可完成从文案预检到深度竞对汇报的完整闭环。

> 📦 **仓库说明**：本开源仓库提供 **Free 免费体验版（完全离线、`connect-src 'none'` 零联网）** 的 Chrome 扩展源码，方便所有卖家免费安全自查与审计权限。完整的云端 68 组法规库、AI 资深运营总监诊断、34 维竞对与 5 表高颜值 Excel 引擎运行在独立 Pro 云端服务中。

<p align="center">
  <img src="./assets/02-features.jpg" width="46%" alt="Core Features" />
  &nbsp;&nbsp;
  <img src="./assets/03-deliverables.jpg" width="46%" alt="Deliverables" />
</p>

---

## ⚖️ Free 开源版 vs Pro 云端专业版

| 功能模块 | Free 开源版（本仓库） | Pro 云端专业版 |
| :--- | :---: | :---: |
| 覆盖站点（自动识别域名与货币） | US / JP / UK / DE / FR（5站） | US / JP / UK / DE / FR（5站） |
| 联网权限与数据去向 | **`connect-src 'none'` 完全零联网** | 云端内存即算即焚（0 落盘存库） |
| **2026.7.27 标题新规硬校验**（主标题 ≤75 · 亮点 ≤125） | ✅ | ✅ |
| 后台 Search Terms 实时字节表（250B / 500B） | ✅ | ✅ |
| 中日英混字 / 电压插头错配 / 公英制单位猎杀 | ✅ | ✅ |
| Emoji / HTML / 装饰符号 / 重复实词排查 | ✅ | ✅ |
| 自定义专属禁用词库 & 合规白名单豁免 | ✅ | ✅ |
| 本地真实净价计算（标价 − Coupon − S&S / 积分） | ✅ | ✅ |
| 本地一键打印导出 PDF 体检报告 | ✅ | ✅ |
| **68 组 5 站深度合规法规库 + 29 个强制资质安检门** | — | ✅（含 150+ TRO 商标、UWG、Loi AGEC、2025 电池法等） |
| **34 维全景竞品抓取 + 5 表高颜值纵向对比 Excel** | — | ✅（顶部 KPI 条 + 五点与全量规格深拆 + 后台词推荐） |
| **AI 资深运营总监深度诊断** | — | ✅（官方 DeepSeek + Pro 自带 Key 双通道） |
| **36 维双语评论归因 + AI 翻译 + 4 表改款 Excel** | — | ✅ |
| **高清主副图 & Listing 视频拆解墙（离线 HTML）** | — | ✅（MP4 直链 / M3U8 `ffmpeg` 指引） |
| 云端规则热更新 + 固定目录 30 天免重登升级 | — | ✅ |

---

## 🔒 零关联风险承诺（代码 100% 可审计）

你可以直接打开 [`extension/manifest.json`](./extension/manifest.json) 逐行核对：

1. **零联网外发**：Free 开源版严格配置 `connect-src 'none';`，不发起任何外部请求。
2. **绝不触碰卖家后台**：权限仅限于公开前台 `amazon.com / co.jp / co.uk / de / fr`，且抓取函数内主动拦截任何 Seller Central 域名。
3. **极简权限**：仅申请 `activeTab`、`scripting`、`sidePanel`、`storage` 4 项最小权限，**不申请 Cookies、不读取浏览历史**。
4. **安全渲染**：全量扩展代码采用纯 DOM API 构造界面，杜绝不安全的 HTML 注入写法。

---

## 🚀 30 秒安装免费体验版

### 方式一：下载 Release 压缩包（推荐）
1. 在本仓库右侧 **Releases** 下载最新的 `amz-listing-guard-v1.2.2-free-github.zip` 并完整解压到固定目录（Mac 推荐「文稿 / Documents」，Windows 推荐「文档」）。
2. 打开 Chrome 或 Edge 浏览器，地址栏输入 `chrome://extensions/` 回车。
3. 打开右上角 **「开发者模式」** → 点击左上角 **「加载未打包的扩展程序」**。
4. 选中解压后的文件夹（直接能看到 `manifest.json` 的那一层）→ 固定绿盾图标到工具栏。
5. 打开任意亚马逊美/日/英/德/法商品页，点击绿盾即可开始体检！

### 方式二：Git Clone
```bash
git clone https://github.com/xxcdanci-hub/amz-listing-guard.git
```
然后按上面第 2–4 步，选择仓库内的 **`extension/`** 目录加载即可。

---

## 💎 体验 / 开通 Pro 云端专业版

新用户邮箱注册立送 **24 小时 Pro 全功能免费试用**（含全景竞品分析、5 表高颜值 Excel 导出与 AI 深度诊断），先试满意再决定：

- **月卡**：¥49（30 天）
- **季卡**：¥119（90 天）
- **年卡**：¥370（365 天 · 约 ¥1/天，推荐）

联系作者微信：**`Shokouji525`**（备注 `GitHub + 亚马逊` 可领体验指导 / 开通兑换码）。

---

## 📝 仓库目录结构

```text
amz-listing-guard-public/
├── extension/          # Free 开源体验版（Chrome MV3 薄壳，0 联网可审计）
│   ├── manifest.json   # 权限与 CSP（connect-src 'none'）
│   ├── sidepanel.*     # 侧边栏界面与交互
│   └── src/            # 格式/卫生/单位/混字/字节引擎与公开接口桩
├── assets/             # 产品功能与交付预览图
├── README.md           # 中文说明
├── README_EN.md        # English README
└── LICENSE             # MIT 开源协议
```

## ⚠️ 免责声明

本工具仅提供公开前台页面结构解析与合规风险辅助提示，不构成任何法律、认证或财务建议；上架前请以亚马逊官方政策及目的国主管机构（FDA / EPA / CPSC / METI / OPSS / DGCCRF 等）最新要求为准。

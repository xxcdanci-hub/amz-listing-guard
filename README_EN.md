<div align="center">

# 🛡️ AMZ Listing Guard

**Zero-risk Amazon Listing Compliance & Competitor Workbench for US / JP / UK / DE / FR (Chrome / Edge MV3)**

[中文文档](./README.md) · [Install Guide](#-30-second-installation) · [Security Audit](#-zero-risk-security-guarantee) · [Pro Edition](#-free-open-source-vs-pro-cloud-edition)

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

## ✨ Overview

**AMZ Listing Guard** helps Amazon sellers audit listing quality, enforce the **July 27, 2026 Title Policy (`≤75` Title + `≤125` Item Highlights)**, catch language/voltage/plug/unit mismatches, and analyze public competitors across **5 major marketplaces (US / JP / UK / DE / FR)** — without ever touching Seller Central.

> 📦 **About this repository**: This public repository contains the **Free Open-Source Edition** (`connect-src 'none'`, 100% offline, fully auditable). The Pro Cloud Brain (68 compliance rule groups, 29 regulatory gates, 34-dimension competitor Excel workbooks, AI Senior Operator Deep Diagnosis, and 36-dimension review attribution) is offered separately as a managed service.

<p align="center">
  <img src="./assets/02-features.jpg" width="46%" alt="Core Features" />
  &nbsp;&nbsp;
  <img src="./assets/03-deliverables.jpg" width="46%" alt="Deliverables" />
</p>

---

## ⚖️ Free Open-Source vs Pro Cloud Edition

| Feature | Free Open-Source (This Repo) | Pro Cloud Edition |
| :--- | :---: | :---: |
| Marketplaces (auto-detected) | US / JP / UK / DE / FR | US / JP / UK / DE / FR |
| Network Access | **`connect-src 'none'` (Offline)** | Zero-retention in-memory analysis |
| **2026.7.27 Title Policy** (`≤75` Title + `≤125` Highlights) | ✅ | ✅ |
| Real-time Backend Search Terms Byte Meter (`250B` / `500B`) | ✅ | ✅ |
| Cross-script / Voltage / Plug / Metric-Imperial Hygiene Checks | ✅ | ✅ |
| Emoji, HTML & Repeated Word Warnings | ✅ | ✅ |
| Custom Forbidden Terms & Whitelist | ✅ | ✅ |
| Local Net Price Calculator (Price − Coupon − S&S / Points) | ✅ | ✅ |
| Local PDF Report Export | ✅ | ✅ |
| **68 Rule Groups + 29 Regulatory Gates** (150+ TRO, UWG, AGEC, EU Battery Reg 2025) | — | ✅ |
| **34-Dim Competitor Extraction + 5-Sheet Styled Vertical Excel** | — | ✅ |
| **AI Senior Operator Deep Diagnosis** (Official DeepSeek + Pro BYOK) | — | ✅ |
| **36-Dim Review Attribution + AI Translation + 4-Sheet Excel** | — | ✅ |
| **HD Image & Listing Video Breakdown Wall (Offline HTML)** | — | ✅ |

---

## 🔒 Zero-Risk Security Guarantee

Inspect [`extension/manifest.json`](./extension/manifest.json) directly:
- **Zero outbound network** in the Free Edition (`connect-src 'none';`).
- **Public storefronts only** (`amazon.com / co.jp / co.uk / de / fr`) — Seller Central is explicitly blocked inside the injected extractor.
- **Minimal permissions**: `activeTab`, `scripting`, `sidePanel`, `storage` only. No cookie access, no browsing history access.
- **Safe DOM rendering**: built strictly with safe DOM APIs and zero unsafe HTML injection sinks.

---

## 🚀 30-Second Installation

1. Download the latest `amz-listing-guard-v1.2.2-free-github.zip` from **Releases** (or `git clone` this repo and use the `extension/` folder).
2. Open Chrome / Edge and navigate to `chrome://extensions/`.
3. Enable **Developer mode** (top right) and click **Load unpacked**.
4. Select the unzipped folder containing `manifest.json` (or `extension/` when cloned).
5. Open any supported Amazon product detail page (`/dp/ASIN`) and click the shield icon.

---

## 💎 Pro Edition Pricing & Trial

- 24-hour full Pro workflow free trial on new account signup.
- Monthly: ¥49 · Quarterly: ¥119 · Yearly: ¥370 (~¥1/day).
- Contact WeChat: **`Shokouji525`**

---

## License

MIT License for the open-source Free Edition shell in this repository. Compliance hints are for operational reference only and do not constitute legal advice.

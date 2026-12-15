# ooChat

<p align="center">
  <strong>新一代液态玻璃全栈社交、实时通信与 AI 协同平台</strong><br/>
  <strong>A Next-Gen Liquid-Glass Full-Stack Social, Real-Time Communication & AI Collaboration Platform</strong>
</p>

<p align="center">
  <a href="#简体中文">简体中文</a> · <a href="#english">English</a>
</p>

---

## 简体中文

**ooChat** 是一款前后端一体、开箱即用的开源全栈通讯与协同软件。融合现代液态玻璃（Liquid Glass）视觉与全端适配，集成了即时通讯、音视频会议、远程桌面操控、瀑布流社区、个人云盘、邮箱与全局 AI 助理等完整能力，单条命令即可在本机自动分配端口并弹出浏览器运行。

### ✨ 核心功能一览

- **私聊 & 群聊**：实时消息推送、已读回执、消息撤回/引用/转发、语音消息转文字、表情包长按收藏、选图 8 向自由裁剪、拍一拍与互动宠物精灵。
- **视频会议 & 音视频通话**：支持 1v1 与多人高清音视频通话、在线直播间及实时连麦互动。
- **跨设备远程操控**：基于 WebRTC 实现低延迟跨端屏幕查看与远程控制。
- **小红书（发现动态）**：双列瀑布流图文/视频/文档社区、闲置好物交易、点赞评论、多端转发与原生沉浸浏览。
- **集成邮箱（ooMail）**：内置邮箱客户端与消息提醒，支持对接自建邮件服务免密收发信。
- **全局 AI 助理（oo 飞船 Agent）**：全局悬浮入口、上下文感知、长按语音输入与高精度转文字、多步自主工具调用（如总结聊天记录生成 PDF、批量打包文件存入网盘等）。
- **个人云盘 & 在线文档**：目录式个人网盘、分片秒传、全屏双指缩放 PDF/Office 在线预览与高速下载。
- **小程序 & 液态玻璃多端体验**：内置自定义小程序商店、实时 WebGL 液态玻璃折射、浅色/深色主题，深度适配桌面端、iOS 与 Android。

### 🚀 一键本地部署

环境要求：**Node.js >= 18**（可选 Python 3 + `pymupdf` / `reportlab` 用于高性能 PDF 渲染与 AI 报告生成）。

```bash
git clone https://github.com/weihdong/oochat.git
cd oochat
npm start
```

> 也可直接双击根目录的 `start.command`（macOS）或 `start.bat`（Windows）。  
> 启动器将自动安装依赖、构建前端、自动寻找空闲端口（默认 `3000`，被占自动顺延）并**自动弹出浏览器打开**。

### ⚙️ 可选环境变量（`.env`）

零配置即可完整体验核心聊天、群聊、发现动态、网盘与文档预览。如需开启 AI 助理、语音转文字、音视频通话、邮件通知或地图定位，编辑自动生成的 `.env`（模板见 `.env.example`）：

- **AI 助理**：`LLM_API_URL` / `LLM_API_KEY` / `LLM_MODEL_ID`（兼容 OpenAI / 豆包 / DeepSeek 等）
- **语音转文字**：`BAIDU_VOICE_API_KEY` / `BAIDU_VOICE_SECRET`
- **视频会议 / 直播**：`TRTC_SDKAPPID` / `TRTC_SECRETKEY`
- **邮件与后台验证**：`SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` / `ADMIN_SECURE_EMAIL`
- **地图与推送**：`GAODE_JSAPI_KEY` / `WECHAT_APPID`

---

## English

**ooChat** is an open-source, all-in-one real-time communication and collaboration platform featuring a modern Liquid Glass UI. It brings together instant messaging, group chats, video conferencing, remote desktop control, a social discovery feed, integrated email, personal cloud drive, and an autonomous AI assistant—ready to run locally with a single command.

### ✨ Key Features

- **Chat & Group Messaging**: Real-time Socket.IO messaging, voice-to-text, sticker collection, freeform 8-way image cropping, multi-target forwarding, message quotes/recall, and interactive chat companions.
- **Video Conferencing & Calls**: 1-on-1 and multi-party HD audio/video calls plus interactive live rooms.
- **Remote Desktop Control**: Low-latency WebRTC cross-device screen viewing and remote control.
- **Discovery Feed (Xiaohongshu-style Moments)**: Masonry feed for photos, videos, documents, and marketplace listings with likes, comments, and sharing.
- **Integrated Email (ooMail)**: Built-in webmail view and instant message notifications with optional SSO integration.
- **Global AI Assistant (ooShip Agent)**: Floating context-aware AI assistant with press-to-speak voice input and multi-step tool calling (summarize chats into PDF reports, zip files into Cloud Drive, etc.).
- **Personal Cloud Drive & Document Preview**: Directory-based cloud storage, fast chunked/dedup uploads, and instant pinch-to-zoom PDF/Office preview.
- **Mini-Programs & Cross-Platform UI**: Extensible mini-program store, real-time WebGL Liquid Glass rendering, dark/light themes, and full-screen support across Desktop, iOS, and Android.

### 🚀 Quick Start

Prerequisites: **Node.js >= 18** (optional: Python 3 with `pymupdf` & `reportlab` for fast server-side PDF rendering and AI PDF generation).

```bash
git clone https://github.com/weihdong/oochat.git
cd oochat
npm start
```

> Or simply double-click `start.command` (macOS) / `start.bat` (Windows).  
> The launcher automatically installs dependencies, builds the frontend, finds an available port (starting from `3000`), and **opens your browser automatically**.

### ⚙️ Optional Configuration (`.env`)

Core messaging, groups, discovery feed, and cloud drive work out-of-the-box with zero API keys. To enable AI Agent, cloud ASR, TRTC video calls, SMTP email, or maps, fill in the auto-generated `.env` file (see `.env.example`).

---

## 📄 License

[MIT](./LICENSE)

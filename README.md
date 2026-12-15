# ooChat (Open Source Edition v3.2)

一款高颜值液态玻璃风格的全栈即时通讯、社区动态、个人云盘、秒开 PDF 阅读器与多步自主 AI Agent 协同平台。支持一键部署到个人电脑，**单端口前后端一体运行、自动检测空闲端口、自动弹出浏览器**。

## ✨ 核心特性

- **液态玻璃全端交互体验**：实时 WebGL 液态折射材质、浅色/深色主题、多端（桌面 / iOS / Android）全屏适配、动作级全局返回栈。
- **全功能即时通讯**：私聊 / 群聊、实时 Socket.IO 推送、长按表情包收藏、选图即时预览与 8 向自由拖拽裁剪、长按文件多选转发二级页、语音消息、消息撤回/引用/拍一拍。
- **多步自主 AI Agent（oo 飞船）**：支持 OpenAI / 豆包（火山方舟）/ DeepSeek 等任意 OpenAI 兼容模型；内置聊天记录检索、网盘搜索、文档摘要、自动排版生成精美 PDF 报告、批量打包 ZIP 存入网盘、豆包同款长按语音输入与快速转文字。
- **专业秒开 PDF 阅读器**：基于 PyMuPDF 的后端按页毫秒级渲染 + 本地 PDF.js 兜底，支持通透亮色纸感舞台、左侧快捷预览栏（缩略图 / 书签目录 / 全文关键词搜索）、顶栏无框缩放与移动端双指捏合缩放。
- **小红书式瀑布流社区 & 个人网盘**：图文/视频/PDF/Office 笔记发布（支持图片裁剪与文档自动封面）、点赞评论转发、个人目录式网盘与文件秒传。

---

## 🚀 一键快速部署（开箱即用）

### 环境要求
- **Node.js** `>= 18`（推荐 20 / 22 / 24）
- **Python 3**（可选，安装 `pymupdf` 与 `reportlab` 可开启后端毫秒级 PDF 渲染与 AI 生成 PDF 报告）：
  ```bash
  pip3 install pymupdf reportlab
  ```

### 启动方式（任选其一）

#### 方式 1：命令行一键启动（推荐）
```bash
git clone <你的仓库地址>
cd ooChat-opensource
npm start
```

#### 方式 2：双击启动
- **macOS**：双击根目录的 `start.command`
- **Windows**：双击根目录的 `start.bat`

> 启动器将自动完成：生成 `.env` → 安装前后端依赖 → 构建前端 → 自动查找空闲端口（默认 `3000`，若被占用自动顺延至 `3001`、`3002`…）→ 终端打印本机与同 Wi-Fi 手机访问地址 → **自动弹出默认浏览器打开！**

---

## ⚙️ 可选配置（`.env`）

项目**零配置即可完整运行**聊天、群聊、小红书动态、个人网盘、PDF 阅读器与图片裁剪。  
如需解锁 AI Agent、百度语音转文字、邮件通知、音视频通话等扩展能力，请编辑根目录 `.env`（由 `.env.example` 自动复制生成）：

| 环境变量 | 用途说明 | 是否必填 |
| :--- | :--- | :--- |
| `PORT` | 首选服务端口（默认 `3000`，被占自动换空闲端口） | 选填 |
| `LLM_API_URL` / `LLM_API_KEY` / `LLM_MODEL_ID` | oo 飞船 AI Agent 大模型接口（兼容 OpenAI / 火山方舟 / DeepSeek） | 选填 |
| `BAIDU_VOICE_API_KEY` / `BAIDU_VOICE_SECRET` | 百度高精度语音转文字（不填则自动使用浏览器原生语音识别） | 选填 |
| `SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` | 邮件通知与找回密码（不填时管理后台验证码直接打印在终端） | 选填 |
| `TRTC_SDKAPPID` / `TRTC_SECRETKEY` | 腾讯云 TRTC 音视频通话与直播 | 选填 |
| `GAODE_JSAPI_KEY` / `GAODE_JSAPI_SECRET` | 高德地图位置分享 | 选填 |

---

## 📁 目录结构

```text
ooChat-opensource/
├── start.js              # 跨平台一键智能启动器（自动寻端口 + 弹浏览器）
├── start.command         # macOS 双击启动入口
├── start.bat             # Windows 双击启动入口
├── .env.example          # 环境变量配置模板（零密钥）
├── package.json          # 根目录统一脚本
├── backend/              # Node.js + Express + Socket.IO + SQLite 后端
│   ├── server.js         # 主服务（含前后端单端口同源静态托管）
│   ├── v3_engine.js      # CAS 秒传、网盘、PDF 秒开、语音与扩展引擎
│   ├── oo_ship_agent.js  # 多步自主 Function-Calling AI Agent
│   ├── pdf_engine.py     # PyMuPDF 毫秒级 PDF 分页/缩略图/搜索渲染器
│   ├── agent_tools.py    # AI Agent 中文 PDF 报告生成与 ZIP 打包器
│   └── admin_panel/      # 后台运维管理页面（/admin）
└── frontend/             # Vue 3 + Vite 前端工程
    └── src/
```

---

## 🔒 开源安全说明
- 本仓库已彻底移除所有生产环境 API 密钥、SMTP 授权码、私人域名、用户数据库与上传附件；
- `.gitignore` 默认忽略 `.env`、`*.db`、`backend/uploads/*` 与签名密钥，二次开发推送时请勿提交敏感文件。

## 📄 License
[MIT](./LICENSE)

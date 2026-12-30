<p align="center">
  <img src="docs/media/hero.svg" alt="Claude Prism · Claude 棱镜" width="100%">
</p>

<p align="center">
  <a href="https://github.com/neil-wang-global/claude-prism/releases/latest/download/claude-prism.zip">
    <img src="https://img.shields.io/badge/⬇️_一键下载最新安装包-claude--prism.zip-047857?style=for-the-badge" alt="一键下载最新安装包">
  </a>
</p>

<p align="center">
  <a href="https://github.com/neil-wang-global/claude-prism/releases/latest"><img src="https://img.shields.io/github/v/release/neil-wang-global/claude-prism?style=flat-square&color=18181b&label=Release" alt="Latest Release"></a>
  <img src="https://img.shields.io/badge/Chrome-Manifest_V3-18181b?style=flat-square" alt="Chrome Manifest V3">
  <img src="https://img.shields.io/badge/License-MIT-047857?style=flat-square" alt="MIT License">
  <img src="https://img.shields.io/badge/Zero_CJK_Gate-100%25_Pure_EN-0284c7?style=flat-square" alt="Zero CJK Gate">
</p>

<p align="center">
  <a href="#30-秒安装使用">30 秒安装</a> · <a href="#日常怎么用">日常怎么用</a> · <a href="#多引擎配置">多引擎配置</a> · <a href="#常见问题-faq">常见问题</a> · <a href="#核心架构优势">技术架构</a> · <a href="README.en.md">English</a>
</p>

**Claude Prism（Claude 棱镜）** 是一款专为 `claude.ai` 打造的开源 Chrome Manifest V3 扩展。

核心原则只有一句话：**底层交互 100% 原生纯英文，视觉阅读 100% 中文 / 双语即时可控。**

你用熟悉的中文思考、打字、阅读回复，而 Claude 接收到的提示词、划词引用回复（Reply / Quote）、代码块复制、Artifacts 卡片与历史消息编辑提交，全都无缝保持原生纯英文交互。**默认内置 Google 免费翻译，免填 API Key 开箱即用。**

---

## 30 秒安装使用

### 方式一：普通用户极速安装（推荐 · 无需命令行 / 无需配置 Key）

1. **点击一键下载**：[claude-prism.zip](https://github.com/neil-wang-global/claude-prism/releases/latest/download/claude-prism.zip)（也可前往 [Releases 页面](https://github.com/neil-wang-global/claude-prism/releases/latest) 查看更新说明）。
2. **解压到固定目录**：将压缩包解压到一个**长期保留、不会误删的文件夹**（例如 `文稿/ClaudePrism`）。
   > 提示：Chrome 加载未打包扩展后直接引用该文件夹，日常使用期间请勿移动或删除它。
3. **打开 Chrome 扩展页**：地址栏输入 `chrome://extensions` 并回车，开启右上角 **开发者模式**。
4. **加载扩展**：点击左上角 **加载已解压的扩展程序**，**直接选择刚才解压出来的文件夹**（即打开后能直接看到 `manifest.json` 的那一层文件夹）。
5. **开始使用**：打开或刷新 `https://claude.ai` 即可立即体验！（建议点浏览器右上角拼图图标 🧩 将 **Claude Prism** 置顶，方便随时切换引擎和默认视图。）

### 方式二：开发者源码安装

```bash
git clone https://github.com/neil-wang-global/claude-prism.git
```

打开 `chrome://extensions` 开启 **开发者模式** → **加载已解压的扩展程序** → 选择仓库内的 **`extension`** 子目录。

---

## 日常怎么用？

| 高频场景 | 怎么操作 | 实际效果 |
| --- | --- | --- |
| **中文打字直接发** | 正常输入中文（含中文标点）按 `Enter` | 输入框右上角转圈，自动译为纯英文并发送；气泡正下方显示 `✓ 纯英文` |
| **看英文原文 / 双语** | 点任意消息旁的 `[ 中 \| EN \| 双语 ]` 或右下角 `Prism` 悬浮胶囊 | 0ms 纯 CSS 即时切换；点 `↻` 可单独重译该条消息 |
| **划词引用回复（Reply）** | 直接在中文译文上划词，点 Claude 原生 `Reply` | 底层自动把选区切回对应纯英文原文，输入框引用块旁附带中文对照 |
| **修改已发历史消息** | 点历史消息编辑图标 → 点上方 **`填入原中文修改`** | 改完中文点保存/回车，同样受零中文门禁保护并译为纯英文提交 |
| **切换 DeepSeek / Gemini 等** | 点工具栏 **Claude Prism** 图标 → 选择渠道填入 Key | 本机独立持久化保存，点 `👁` 可查看明文，点「保存并测试连通性」实测耗时与门禁 |

---

## 多引擎配置

点击扩展图标即可打开配置面板，支持以下 **7 种渠道**（切换渠道绝不丢失各自已保存的密钥）：

- **Google 免费极速翻译**（默认，免 Key 开箱即用，也可作为其他引擎异常时的自动兜底）
- **DeepSeek**（默认 `deepseek-chat`）
- **OpenAI**（默认 `gpt-4.1-mini`）
- **Google Gemini**（原生 `v1beta` `generateContent`，默认 `gemini-2.5-flash`，自动关闭思考预算提速）
- **SiliconFlow（硅基流动）**（默认 `Qwen/Qwen2.5-7B-Instruct`）
- **OpenRouter**（默认 `google/gemini-2.5-flash`）
- **自定义 OpenAI 兼容网关**（支持任意 `/v1/chat/completions` 接口，保存测试时自动申请对应域名权限）

---

## 常见问题（FAQ）

**1. 不填 API Key 能直接用吗？**
可以。插件默认启用 Google 免费极速引擎，安装好打开 `claude.ai` 就能直接用；如果你有 DeepSeek / OpenAI / Gemini API Key，随时填入即可切换到更高质量的大模型翻译，且失败时可自动用 Google 兜底。

**2. API Key 保存在哪里？下次打开还能看到吗？**
所有 Key 和译文缓存均保存在你本机浏览器的 `chrome.storage.local`（仅本扩展可读），不会上传到任何第三方中转服务器。各厂商独立保存互不覆盖，下次打开面板会清晰展示已保存状态，点击 `👁` 可随时查看明文或编辑。

**3. 如何更新到新版本？**
重新下载最新的 [claude-prism.zip](https://github.com/neil-wang-global/claude-prism/releases/latest/download/claude-prism.zip)，覆盖解压到原来的固定目录，然后去 `chrome://extensions` 点击 **Claude Prism** 卡片上的刷新图标 `↻` 即可。已保存的 API Key 与译文缓存全部保留。

**4. 下载解压后找不到 `extension` 文件夹怎么办？**
不需要找！从 Release 下载的 `claude-prism.zip` 已经直接打包了运行时文件，解压后选**能直接看到 `manifest.json` 的那一层文件夹**就行（只有 `git clone` 源码安装时才需要选 `extension` 子目录）。

---

## 核心架构优势

对比同类方案（如早期中文桥扩展）的常见痛点：

| 维度 | 常见痛点 | Claude Prism 的解法 |
| --- | --- | --- |
| **中英切换** | 切换按钮隐藏在 `height: 0; opacity: 0` 悬停层里，经常找不到 | 助手正文左上方、用户气泡正下方常驻轻量 **`[ 中 \| EN \| 双语 ]`** 分段控件 + `↻` 重译，右下角悬浮胶囊一键切整页 |
| **引用回复与原生交互** | 克隆 DOM 并删除 `<button>`/`<img>`，破坏代码复制、Artifact 与引用功能 | **非破坏性散文块孪生架构**：保留原英文 DOM 与所有交互控件；中文划词点 **Reply** 同步重映射选区至原生英文节点，引用 **100% 纯英文** |
| **翻译速度与报错** | 长防抖（1800ms+）、失败状态写入持久缓存导致刷新后永久锁死 | 仅持久化成功译文（零失败毒化），输入直通快车道 + 流式结束 `120ms` 极速翻译 + `60ms` 微批合并 + 可选 Google 自动兜底 |
| **漏译中文标点** | 把含内联代码的句子拆碎后，孤立的 `。`、`、`、`（）` 因不含汉字被跳过 | `⟦CP0⟧` 占位符保持整句完整语境送译 + 确定性 `sanitizeEnglishOutput()` 标点净化器，彻底消除全角字符与中文标点 |
| **担心漏发中文** | 仅监听有限路由、配置异步加载前抢先回车漏发 | 覆盖 `https://claude.ai/*` 全路径 + `document_start` Fail-Closed 四重拦截（`keydown`/`beforeinput`/`pointerdown+click`/`submit`）+ 点击发送前实时复验 DOM |
| **API Key 管理** | 仅支持单一厂商且存 `session` 存储，下次打开不展示 | `chrome.storage.local` 按渠道独立持久化保存 **7 大引擎**，回显掩码状态 + **👁 一键明文查看** + 实测耗时与零中文标点门禁报告 |

---

## 本地开发与验证

```bash
npm install
npm test                         # 运行 5 套单元与 JSDOM 全链路集成测试（25/25）
python3 scripts/audit_public.py  # 开源隐私与 API Key 零泄漏审计
npm run package                  # 校验 manifest 并打包 dist/claude-prism-vX.Y.Z.zip 与 dist/claude-prism.zip
```

## 开源协议

基于 [MIT License](LICENSE) 开源。本项目为独立社区开源项目，与 Anthropic、Google、DeepSeek、OpenAI 等厂商无隶属关系。详情参见 [SECURITY.md](SECURITY.md) 与 [CONTRIBUTING.md](CONTRIBUTING.md)。

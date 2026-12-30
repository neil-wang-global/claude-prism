<p align="center">
  <img src="docs/media/hero.svg" alt="Claude Prism · Claude 棱镜" width="100%">
</p>

<p align="center">
  <a href="README.en.md">English</a> · <a href="#安装使用">安装使用</a> · <a href="#核心架构优势">核心优势</a> · <a href="#多引擎配置">多引擎配置</a> · <a href="SECURITY.md">隐私与安全</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Chrome-Manifest_V3-18181b?style=flat-square" alt="Chrome Manifest V3">
  <img src="https://img.shields.io/badge/License-MIT-047857?style=flat-square" alt="MIT License">
  <img src="https://img.shields.io/badge/Zero_CJK_Gate-100%25_Pure_EN-0284c7?style=flat-square" alt="Zero CJK Gate">
</p>

**Claude Prism（Claude 棱镜）** 是一款专为 `claude.ai` 打造的开源 Chrome Manifest V3 扩展。

核心原则只有一句话：**底层交互 100% 原生纯英文，视觉阅读 100% 中文 / 双语即时可控。**

你用熟悉的中文思考、打字、阅读回复，而 Claude 接收到的提示词、划词引用回复（Reply / Quote）、代码块复制、Artifacts 卡片与历史消息编辑提交，全都无缝保持原生纯英文交互。

## 为什么重构做 Claude Prism？

对比同类方案（如早期中文桥扩展）的常见痛点：

| 维度 | 常见痛点 | Claude Prism 的解法 |
| --- | --- | --- |
| **中英切换** | 切换按钮隐藏在 `height: 0; opacity: 0` 悬停层里，经常找不到 | 每条消息顶部常驻 **`[ 中 \| EN \| 双语 ]`** 分段胶囊 + `↻` 重译按钮，右下角悬浮胶囊一键切换整页模式 |
| **引用回复与原生交互** | 克隆 DOM 并删除 `<button>`/`<img>`，破坏代码复制、Artifact 与引用功能 | **非破坏性散文块孪生架构**：保留原英文 DOM 与所有交互控件；在中文译文上划词点击 **Reply** 时，同步将浏览器选区重映射至原生英文节点，引用结果 **100% 纯英文** |
| **翻译速度与报错** | 长防抖（1800ms+）、失败状态写入持久缓存导致刷新后永久锁死 | 仅持久化成功译文（零失败毒化），输入直通快车道 + 流式结束 `300ms` 极速翻译 + `60ms` 微批合并 + 可选 Google 免费引擎自动兜底 |
| **漏译中文标点** | 把含内联代码的句子拆碎后，孤立的 `。`、`、`、`（）` 因不含汉字被跳过 | `⟦CP0⟧` 占位符保持整句完整语境送译 + 确定性 `sanitizeEnglishOutput()` 标点净化器，彻底消除全角字符与中文标点 |
| **担心漏发中文** | 仅监听有限路由、配置异步加载前抢先回车漏发 | 覆盖 `https://claude.ai/*` 全路径 + `document_start` Fail-Closed 四重拦截（`keydown`/`beforeinput`/`pointerdown+click`/`submit`）+ 点击发送前实时复验 DOM，残留任何汉字或中文标点立即物理阻断发送 |
| **API Key 管理** | 仅支持单一厂商且存 `session` 存储，下次打开不展示 | `chrome.storage.local` 按渠道独立持久化保存 **7 大引擎**，再次打开完整回显掩码状态 + **👁 一键明文查看** + 实测耗时与零中文标点门禁报告 |

## 核心架构优势

1. **划词引用回复（Reply / Quote）纯英文重映射**
   - 当你在 `[中]` 或 `[双语]` 模式下选中中文译文并点击 Claude 原生 `Reply` 按钮时，插件在 `pointerdown` / `mousedown` 捕获阶段同步定位对应的原生英文 DOM 节点与子句偏移，临时透明显现并切换 `window.getSelection()`，使 Claude 的 `click` 事件直接读取到 **100% 原生纯英文选区**。
   - 输入框上方出现英文引用卡片时，插件在旁附加轻量中文译文对照，不触碰原生引用节点。
2. **历史消息二次编辑（Edit）双向兼容**
   - 点击历史用户消息 `Edit` 后，若本地缓存存在中文原稿，编辑框上方自动出现 **`填入原中文修改`** 按钮。
   - 点击 `Save & submit` 或按 Enter 时同样受零中文硬门禁保护，自动将修改后的中文译为纯英文提交。
3. **非破坏性渲染，保护所有原生控件**
   - `<pre>` 代码块（含 React Copy 按钮）、Artifacts 卡片、Tool Calls、公式、图片与底部操作栏 100% 留在原位原 DOM 中，切换 `中 / EN / 双语` 纯 CSS 零开销即时完成。
4. **双层零中文 / 零中文标点硬门禁**
   - `protectForTranslation()` 仅用占位符保护纯英文代码/URL/公式，含中文的代码注释会留在句中一并翻译。
   - `sanitizeEnglishOutput()` 自动将 `，。！？；：（）【】《》、…—～·￥` 及全角字母数字转换为规范英文 ASCII 标点。
   - `verifyPureEnglish()` 最终硬校验，若仍含任意汉字或 CJK 全角标点，先发起严格消中重试，仍未通过则直接阻断发送并保留原稿。

## 多引擎配置

点击扩展图标即可打开配置面板，支持以下 **7 种渠道**（切换渠道绝不丢失各自已保存的密钥）：

- **Google 免费极速翻译**（免 Key 开箱即用，也可作为其他引擎异常时的自动兜底）
- **DeepSeek**（默认 `deepseek-chat`）
- **OpenAI**（默认 `gpt-4.1-mini`）
- **Google Gemini**（原生 `v1beta` `generateContent`，默认 `gemini-2.5-flash`，自动关闭思考预算提速）
- **SiliconFlow（硅基流动）**（默认 `Qwen/Qwen2.5-7B-Instruct`）
- **OpenRouter**（默认 `google/gemini-2.5-flash`）
- **自定义 OpenAI 兼容网关**（支持任意 `/v1/chat/completions` 接口，保存测试时自动申请对应域名权限）

## 安装使用

1. 从 [Releases](https://github.com/neil-wang-global/claude-prism/releases) 下载 `claude-prism-v0.1.0.zip` 并解压，或直接克隆本仓库：
   ```bash
   git clone https://github.com/neil-wang-global/claude-prism.git
   ```
2. 打开 Chrome 访问 `chrome://extensions`，开启右上角 **开发者模式**。
3. 点击 **加载已解压的扩展程序**，选择项目中的 **`extension`** 目录。
4. 打开或刷新 `https://claude.ai`，即可直接使用（默认免 Key 使用 Google 免费引擎；也可点击工具栏图标配置 DeepSeek / OpenAI / Gemini 等自有 API Key）。

## 本地开发与验证

```bash
npm install
npm test                         # 运行 5 套单元与 JSDOM 全链路集成测试
python3 scripts/audit_public.py  # 开源隐私与 API Key 零泄漏审计
npm run package                  # 校验 manifest 并打包 dist/claude-prism-v0.1.0.zip
```

## 开源协议

基于 [MIT License](LICENSE) 开源。本项目为独立社区开源项目，与 Anthropic、Google、DeepSeek、OpenAI 等厂商无隶属关系。

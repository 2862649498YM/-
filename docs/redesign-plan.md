# 信核 Trust Cote 官网重构方案（v2 · Ledger）

> **状态：历史方案。** 当前实现以 `docs/design-system.md`（v3 · Signal）为准；
> 本文保留 v2 的问题盘点、安全加固与验收记录，供追溯，不再描述现行视觉与组件规范。

> 范围：单页静态官网 `E:/信核Trust Cote`，保持信息架构与核心功能不变。
> 覆盖四件事：模块与数据流、视觉对齐、基础安全防护、厂商 Agent 跑马灯。
> 设计流程按 `website-ui-designer` 的 Triage → Brief → Wireframe → Tokens → Build → Self-check 执行，本文是其中的 Brief + 实施记录。

---

## 0. 结论摘要

1. 视觉方向由「近黑 + 青色光晕 + 圆角卡」改为 **Ledger（纸墨 + 琥珀 + 衬线点缀 + 直角细线）**，只动样式层，HTML 结构未变。
2. 新增 **生态跑马灯**：18 家厂商智能体产品，两段等宽列表首尾相接，`translate3d(-50%)` 循环，接缝零漂移。
3. 安全做了三处实质收紧：**CSP 去掉 `style-src 'unsafe-inline'`**、**i18n 文案走白名单转义**、**theme-color 与配色同步**；并修掉语言切换后 aria-label 不更新的无障碍缺陷。
4. 明确一条边界：**当前「登录」只是本机演示账号，不是访问控制**。任何真实权限必须落到服务端，方案里给了落地路径。
5. 反复制模块（`protect.service.js`）保留但建议降级——它挡不住脚本，只会挡住正常用户。

---

## 1. 现状盘点

### 1.1 规模与职责

| 文件 | 行数 | 职责 | 评价 |
| --- | --- | --- | --- |
| `index.html` | 640 | 单页结构 + CSP + 资源清单 | 结构清晰，区块注释规范 |
| `css/tokens.css` | 116 | 设计变量（色/字号/间距/圆角/动效） | 单一来源，改一处全站生效 |
| `css/base.css` | 283 | 重置、排版、版心、区块头、进场 | 中文排版补偿集中在此 |
| `css/layout.css` | 393 | 头部、导航、语言切换、抽屉、页脚 | 偏长，可拆 `header/footer` |
| `css/components.css` | 299 | 按钮、标签页、代码窗、链接、芯片 | 边界清楚 |
| `css/hero.css` | 287 | 首屏底纹、标题、模型条 | — |
| `css/trace.css` | 183 | 运行凭据卡（首屏右侧） | 与 hero 强耦合 |
| `css/sections.css` | 395 | 平台/方案/指标/开发者/信任/CTA | 偏长，建议按区块再切 |
| `css/vendors.css` | 209 | **新增**：生态跑马灯 | 独立成文件，不污染 sections |
| `css/auth.css` / `protect.css` | 358 / 159 | 登录弹层 / 反复制提示 | 只依赖 tokens，改配色无需动 |
| `js/boot.js` | 22 | 唯一初始化入口 + 反嵌入兜底 | 顺序依赖集中，好维护 |
| `js/i18n/*` | 104 + 217 + 208 | 双语字典、替换、`t()` | **本次改造点**：innerHTML → 白名单 |
| `js/auth/auth.service.js` | 387 | 注册/登录/会话（PBKDF2） | 逻辑扎实，但仅本地 |
| `js/auth/auth.ui.js` | 327 | 弹层状态机、焦点锁、错误映射 | innerHTML 拼壳（静态模板，可接受） |
| `js/vendors.service.js` | 138 | **新增**：跑马灯渲染与暂停 | 只用 `textContent` |
| 其余 service | 55–203 | theme / nav / reveal / tabs / trace / copy / protect | 各自独立，无相互依赖 |

### 1.2 运行时数据流

```
dictionary.en.js / dictionary.zh.js      (静态文案，window.I18N_*)
        │
        ▼
   i18n.service.js ──apply(lang)──►  [data-i18n] 节点 / <title> / meta description
        │                                   │
        │  dispatch('langchange')           │
        ▼                                   ▼
  theme / nav / auth.ui / vendors    视觉与 aria 文案同步
        │
        ▼
   boot.js (DOMContentLoaded) ──► I18n.init → Theme.init → Reveal.init → Tabs.init
                                    （nav / trace / copy / auth / vendors 自初始化）
```

### 1.3 关键组件关系

```
<section> ── .wrap（版心）── 内容
   ├─ hero ── .trace（运行凭据，独立动画服务）
   ├─ .steps / .solutions（tabs.service） / .facts / .dev（code + copy.service）
   ├─ .vendors（vendors.service）
   ├─ .trust
   └─ .cta
头部：nav.service（stuck / drawer / spy） + theme.service + auth.ui（trigger）
浮层：auth-overlay（auth.ui） / guard（protect.service，与内容无关）
```

### 1.4 问题清单

| 级别 | 问题 | 影响 |
| --- | --- | --- |
| P0 | `style-src 'unsafe-inline'` 仅为 4 处 `style="--d:90ms"` 而放开 | CSP 对样式注入基本失效 |
| P0 | i18n 用 `node.innerHTML = value` 写字典 | 字典一旦改为接口/翻译平台即为 XSS 入口 |
| P1 | `theme-color` 仍写旧色 `#060708 / #f7f7f5` | 移动端地址栏与页面脱节 |
| P1 | 切语言后菜单按钮 `aria-label` 不更新 | 读屏念错语言 |
| P1 | `sections.css` 395 行、`layout.css` 393 行 | 超出项目 300 行建议，改动成本上升 |
| P2 | `protect.service.js` 拦选中/右键/复制 + 800ms 轮询 | 挡不住脚本，只影响正常用户；白耗 CPU |
| P2 | 本地账号库在 `localStorage` | 任何 XSS 可读；且无法跨设备、无法吊销 |

---

## 2. 目标架构

### 2.1 分层（保持现有 5 层，不引入构建工具）

| 层 | 文件 | 允许依赖 | 禁止 |
| --- | --- | --- | --- |
| 令牌层 | `tokens.css` | 无 | 引用组件类名 |
| 基础层 | `base.css` | tokens | 写组件样式 |
| 骨架层 | `layout.css` | tokens / base | 写区块内容样式 |
| 组件层 | `components.css` | tokens / base | 直接写页面布局 |
| 区块层 | `hero/trace/sections/vendors/auth/protect.css` | 以上全部 | 反向覆盖组件内部结构 |
| 服务层 | `js/*.service.js` | `window.I18n` / `window.Theme` | 服务之间互相调用（除 boot 编排） |

### 2.2 模块改动清单

| 模块 | 动作 | 说明 |
| --- | --- | --- |
| `tokens.css` | 重写 | 颜色/圆角/字号换 Ledger 体系，新增 `--font-display` |
| `base.css` | 改 | 区块改 1px 实线；进场延迟改 `data-d`；新增 `.sec__label--gap` |
| `layout.css` | 改 | 头部不透明实底、导航等宽大写、中文单独字号补偿 |
| `components.css` | 改 | 按钮/标签/代码窗/芯片直角化；中文文案回落正文族 |
| `hero.css` | 改 | 账线底纹替换光晕；`em` 用 Instrument Serif 斜体 |
| `trace.css` | 改 | 凭据化：直角、顶部 2px 琥珀线；删掉横穿文字的扫描线 |
| `sections.css` | 改 | 三步改三列表格；信任四格加计数器编号 |
| `vendors.css` | 新增 | 跑马灯轨道、字母砖、暂停按钮、静态档 |
| `vendors.service.js` | 新增 | 18 条数据、双列表渲染、暂停与 aria |
| `i18n.service.js` | 改 | 新增 `richText()` 白名单转义并对外暴露 |
| `auth.ui.js` | 改 | 静态文案改用 `I18n.richText` |
| `theme.service.js` | 改 | `theme-color` 与新配色同步 |
| `nav.service.js` | 改 | 语言切换时更新菜单按钮 aria-label |
| `index.html` | 改 | 加 vendors 区块、字体、CSP 收紧、去 4 处内联 style |
| 字典 en/zh | 改 | 新增 `vendors.*` 6 个键 |

### 2.3 数据流约定（写进规范，避免下次再乱）

1. **只有一个初始化入口**：`boot.js`。新增服务要么自带初始化（像 vendors），要么在这里按依赖顺序注册。
2. **文案只走 `data-i18n`**：脚本生成的节点在插入后由 `I18n.apply` 统一翻译；动态内容用 `I18n.t()`。
3. **渲染只用 `textContent`**：任何来自数据文件/接口的字符串，禁止拼进 innerHTML。需要内联标签时用 `I18n.richText()`。
4. **事件只有两个**：`langchange`（语言）、`Auth.onChange`（账号）。不新增全局事件总线。
5. **状态只存三处**：`localStorage`（theme/lang/session）、DOM class（交互态）、CSS 变量（视觉态）。禁止在 JS 里缓存颜色尺寸。

---

## 3. 视觉对齐规范

### 3.1 令牌（`tokens.css`，唯一来源）

| 类别 | 值 |
| --- | --- |
| 底色（深/浅） | `#0b0b0c` / `#f6f4ef` |
| 表面 3 级 | `--surface` `--surface-2` `--surface-3` |
| 描边 3 级 | `--line` 14% `--line-soft` 7.5% `--line-strong` 30% |
| 文字 3 级 | `--text` 18:1 / `--text-2` 8:1 / `--text-3` 4.6:1（对深底） |
| 强调色 | `#ffb13c`（深）/ `#8a4e08`（浅，AA 以上） |
| 圆角 | `2 / 3 / 4 / 6px`，只有语言切换与芯片用 `2px` |
| 字号 | `11 / 13 / 16 / 17 / 20–24 / 24–32 / 32–54 / 44–88px`（clamp） |
| 间距 | 4 基准：`4 8 12 16 24 32 48 64 96 128` |
| 动效 | `140 / 240 / 480 / 800ms`，两条贝塞尔曲线，不另造 |

### 3.2 栅格与节奏

- 版心 `1280px`，左右 `clamp(20px, 4vw, 56px)`；**所有区块共用 `.wrap`**，不出现第二套边距。
- 区块纵向 `clamp(64px, 8vw, 120px)`，区块间用 `1px solid var(--line)` 分隔，**不用阴影做层次**。
- 三列（平台）、两列（信任）、四列（指标）统一 `gap: 1px` + 背景线，形成表格观感。
- 断点：`1080`（导航收进抽屉）、`1000`（首屏单列）、`960`（三步/方案单列）、`720`（指标两列）、`640`、`480`（头部只留图标）。

### 3.3 字体分工

| 用途 | 字体 | 规则 |
| --- | --- | --- |
| 标题/正文 | Inter Tight | 标题 `-0.04em` 字距、`1.02` 行高 |
| 数字与斜体强调 | Instrument Serif | 仅用于 `01/02/03`、指标、首屏 `em`，全页不超过 4 处 |
| 标签/代码/编号 | JetBrains Mono | 一律大写 + `0.12–0.2em` 字距 |
| 中文补偿 | 回落 `PingFang SC / 微软雅黑` | 中文标签改正文族、字号 +1.5px、取消大写与宽字距 |

> 规则：**等宽大写只用于拉丁字符**。凡是可能出现中文的元素（导航、按钮、meta、chips、产品名），都要有 `[data-lang="zh"]` 覆盖。

### 3.4 一致性检查表（提交前逐条过）

- [ ] 新增颜色是否来自 `tokens.css`（没有裸 `#hex`）
- [ ] 新增间距是否 4 的倍数
- [ ] 是否复用 `.wrap` 与 `.sec__label`，没有另造版心
- [ ] 中文下是否仍用 10px 等宽大写（禁止）
- [ ] 深/浅两套主题是否都看过一遍
- [ ] 1600 / 1280 / 960 / 720 / 360 五档是否无横向滚动

---

## 4. 安全加固

### 4.1 先划边界

这是一个**纯静态站点**，没有后端。因此：

- 有意义的防护 = **减少注入面 + 收紧策略 + 不把敏感数据放前端**。
- 没意义的防护 = 前端「登录才能看」、右键禁用、DevTools 检测。这些只能提高门槛，不能构成访问控制。

### 4.2 本次已落地

| 项 | 做法 | 验证 |
| --- | --- | --- |
| 样式注入面 | 4 处 `style="--d"` → `data-d` + CSS 规则，`style-src` 去掉 `'unsafe-inline'` | 控制台无 CSP 报错；进场延迟仍生效 |
| XSS（文案） | `I18n.richText()`：先全量转义，只还原 `<br><em><b>` | 标题换行与斜体仍在；注入 `<img onerror>` 被转义 |
| XSS（数据） | 跑马灯 18 条数据全部 `textContent` 写入 | DOM 中无 `on*` 属性、无脚本节点 |
| 策略收紧 | 新增 `frame-src 'none'`、`manifest-src 'self'`；`object-src 'none'`、`base-uri 'self'` 保留 | `document.querySelector('iframe')` 为空 |
| 点击劫持 | `boot.js` 顶层跳转兜底（meta 不支持 `frame-ancestors`） | 嵌套 iframe 时整页跳出 |
| 信息泄露 | `referrer-policy: strict-origin-when-cross-origin`；无密钥、无第三方脚本 | 网络面板仅 Google Fonts |
| 凭据存储 | PBKDF2-SHA256 31 万轮 + 16B 随机盐 + 定长比较；只存派生值 | `localStorage` 中无明文密码 |
| 暴力破解 | 单账号 5 次锁 60s；全局 20 次/10min 熔断 2min | 连续错误后返回 `LOCKED` 与倒计时 |
| 会话 | 7 天 TTL，过期自动清；`logout` 清 session 不清账号 | 改系统时间/手动过期后回到未登录 |
| 输入校验 | 邮箱长度 ≤254 + 正则；密码 8–128 且需字母数字、弱口令表、禁用邮箱前缀；姓名去控制字符 ≤40 | 逐条错误码可复现 |
| 时序侧信道 | 账号不存在也跑一次 PBKDF2 | 两种失败响应时间同量级 |

### 4.3 待落地（按优先级）

| 优先级 | 项 | 做法 |
| --- | --- | --- |
| P0 | 真正的访问控制 | 接后端（或云服务身份模块）：服务端会话 + HttpOnly/SameSite Cookie + 权限校验；前端只做 UI 门 |
| P0 | CSRF | 有 Cookie 后必须做：`SameSite=Lax` + 双提交 token；当前无 Cookie，暂无攻击面 |
| P1 | CSP 上报 | `report-to`/`report-uri` 需响应头，GitHub Pages 发不了 → 换 Cloudflare/自建 Nginx |
| P1 | 字体自托管 | 去掉 `fonts.googleapis.com` 依赖，`style-src/font-src` 收回 `'self'`，也解决离线字体缺失 |
| P1 | 安全响应头 | `X-Content-Type-Options`、`X-Frame-Options`、`Permissions-Policy` 只能走响应头 |
| P2 | 反复制降级 | 改 `lite`（只提示不拦）或删除；去掉 800ms 轮询 |
| P2 | 账号库迁移 | 账号若真要上线，`localStorage` 必须换成服务端库 |

### 4.4 常见风险结论

| 风险 | 现状 | 结论 |
| --- | --- | --- |
| XSS | 无外部输入；两处 innerHTML 已白名单化 | 残余风险低；新增数据源必须走 `textContent` |
| CSRF | 无 Cookie、无跨站写操作 | 当前不适用；接后端后必须补 |
| SQL/命令注入 | 无数据库、无 shell、无 `eval` | 不适用 |
| 越权 | 前端「登录」可见性控制 | **不能当权限**；敏感内容不要放进静态页 |
| 敏感信息泄露 | 无密钥；邮箱为公开联系方式 | 可接受；`.gitignore` 已排除部署脚本 |
| 依赖投毒 | 仅 Google Fonts CSS | 中低；建议自托管 |

---

## 5. 生态跑马灯（18 家）

### 5.1 结构

```html
<section class="vendors" id="ecosystem">
  <div class="wrap vendors__head">标签 / 标题 / 导语 + 暂停按钮</div>
  <div class="wrap"><div class="vendors__viewport"><div class="vendors__track">
      <ul class="vendors__list"></ul>          <!-- 可见段 -->
      <ul class="vendors__list" aria-hidden="true"></ul> <!-- 克隆段，只为接缝 -->
  </div></div></div>
</section>
```

数据在 `js/vendors.service.js` 顶部 `DATA`：OpenAI / Anthropic / Google / Microsoft / AWS / Salesforce / IBM / UiPath / Mistral AI / SAP / 阿里云 / 字节跳动 / 月之暗面 / DeepSeek / 百度 / 腾讯 / MiniMax / 华为（只保留有真实图标的厂商）。

### 5.2 为什么接缝不跳

| 措施 | 说明 |
| --- | --- |
| 两段完全等宽 | 实测 3856px × 2 = 7712px，`-50%` 正好落在第二段起点 |
| 轨道无 `gap` | 间距全部由 `.vendor` 的 `padding-inline` 提供，`gap` 会破坏 50% 的整除关系 |
| 只动 `transform` | 不触发布局，滚动过程零重排 |
| 时长按条目数换算 | `max(48, n × 2.8)` 秒，增删条目不手调 |
| 两侧遮罩 | `mask-image` 渐隐，进出画面不硬切 |
| 单行不换行 | `width: max-content` + `flex-shrink: 0`，避免被挤成两行（第一版踩过：`:only-child` 误命中导致轨道换行） |

### 5.3 视觉统一

- 字母砖固定 `30×30`，`1px` 描边 + `2px` 圆角，等宽 9px 字母；**不使用各厂商品牌色**，避免花。
- 名称 12.5px / 500，产品名 9.5px 等宽（中文回落正文 11px）。
- 分隔线 `1px var(--line-soft)`，行高 60px（移动 52px）。
- 18 条同一套模板，无一条特例。

### 5.4 可访问性

| 要求 | 实现 |
| --- | --- |
| 移动内容可暂停（WCAG 2.2.2） | 右上「暂停/播放」按钮，`aria-pressed` 同步 |
| 悬停/聚焦暂停 | `:hover` + `:focus-within` |
| 减少动效 | `prefers-reduced-motion` 与 JS 双保险：静态换行、隐藏暂停按钮 |
| 读屏 | 克隆段 `aria-hidden="true"`；视口 `aria-label` 随语言切换 |
| 键盘 | 暂停按钮可 Tab 聚焦，聚焦即暂停 |

### 5.5 换成真实 Logo

1. 把 SVG 放到 `assets/vendors/<mark>.svg`（`img-src 'self'` 已允许）。
2. `DATA` 每条加 `logo: "assets/vendors/oai.svg"`。
3. `buildItem()` 里若有 `logo` 则创建 `<img alt="" width="20" height="20" loading="lazy">` 替换字母砖，其余不变。
4. 注意：商用前确认各商标使用规范，建议只做「兼容/生态」表述。

---

## 6. 改动清单

| 文件 | 动作 | 关键改动 | 风险 |
| --- | --- | --- | --- |
| `index.html` | 改 | vendors 区块、字体、CSP、去内联样式 | 中：CSP 若漏项会静默失效，已逐屏核对 |
| `css/tokens.css` | 重写 | Ledger 配色与圆角 | 低：auth/protect 只用变量 |
| `css/base.css` | 改 | 线框化、`data-d` 延迟、`.sec__label--gap` | 低 |
| `css/layout.css` | 改 | 头部/导航/页脚 | 低 |
| `css/components.css` | 改 | 按钮/标签/代码窗 | 低 |
| `css/hero.css` `trace.css` `sections.css` | 改 | 区块视觉 | 低 |
| `css/vendors.css` | 新增 | 跑马灯 | 低：独立文件 |
| `js/vendors.service.js` | 新增 | 渲染/暂停/aria | 低：只读 DOM，无写操作 |
| `js/i18n/i18n.service.js` | 改 | `richText()` 白名单 | **中**：转义写错会破坏 `<br>/<em>`，已目视验证 |
| `js/auth/auth.ui.js` | 改 | 复用 `richText` | 低 |
| `js/theme.service.js` `js/nav.service.js` | 改 | 配色同步、aria 同步 | 低 |
| 字典 en/zh | 改 | +6 键 | 低 |

---

## 7. 验证要点

### 7.1 结构与视觉

| 检查 | 期望 |
| --- | --- |
| 区块顺序 | hero → 01 平台 → 02 方案 → 指标 → **生态** → 03 开发者 → 04 信任 → CTA → 页脚 |
| 断点 | 1600 / 1280 / 960 / 720 / 360 无横向滚动、无重叠 |
| 主题 | 深/浅两套下文字对比 ≥ 4.5:1，强调色 ≥ 3:1 |
| 中文 | 无 10px 等宽汉字；导航/按钮/meta 字号正常 |
| 跑马灯 | 单行、接缝无跳、18 条不重不漏、悬停暂停 |

### 7.2 安全

| 检查 | 方法 | 期望 |
| --- | --- | --- |
| CSP 无违规 | DevTools Console | 无 `Refused to apply inline style` |
| 样式未被拦 | 首屏三列进场延迟 | 依次出现而非同时 |
| XSS 转义 | 临时把某条字典值改为 `<img src=x onerror=alert(1)>` | 原样显示为文本，不弹窗 |
| 跑马灯注入 | 在 `DATA.name` 塞 `<script>` | 文本显示，DOM 无脚本 |
| 登录限流 | 连续 6 次错误密码 | 第 6 次返回锁定倒计时 |
| 会话过期 | 手动改 `tc.auth.session.expiresAt` 为过去 | 刷新后回到未登录 |
| 敏感信息 | 搜 `localStorage` 与仓库 | 无明文密码、无密钥 |

### 7.3 性能与可访问性

- Lighthouse：Performance ≥ 90、Accessibility ≥ 95（桌面）。
- 键盘：Tab 顺序 = 视觉顺序；弹层焦点锁；Esc 关闭；抽屉 Esc 关闭。
- `prefers-reduced-motion: reduce` 下：无跑马灯、无进场位移、指标直接显示终值。
- 字体：断网时回落系统字体，不出现空白。

### 7.4 命令

```bash
cd "E:/信核Trust Cote"
python -m http.server 8765        # 本地预览
# 打开 http://127.0.0.1:8765
```

无头验证（任意宽度，检查是否横向溢出）：

```bash
msedge --headless=new --window-size=1440,900 \
  --virtual-time-budget=3000 --dump-dom http://127.0.0.1:8765/index.html \
  | grep -o "<title>[^<]*</title>"
```

---

## 8. 取舍与未做

| 项 | 决定 | 原因 |
| --- | --- | --- |
| 拆 `sections.css` / `layout.css` | 暂不拆 | 会动 HTML 的 link 列表，收益低于回归成本；先控制新增代码不落进这两个文件 |
| 删反复制模块 | 不删 | 属产品决策；方案里给降级路径 |
| 自托管字体 | 未做 | 需要下载 woff2 并改 CSP，建议单独一次提交 |
| 真实厂商 Logo | 未做 | 商标合规待确认，先字母砖 |
| 服务端登录 | 未做 | 需后端；静态站只能给 UI 门 |
| 跑马灯改 JS 驱动 | 不用 | CSS 动画更省 CPU，且 reduced-motion 可纯 CSS 兜底 |

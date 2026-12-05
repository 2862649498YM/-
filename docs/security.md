# 信核 Trust Cote · 本地数据与安全说明

> 适用版本：`v3 · Signal` + 安全加固 `2026-12`
> 相关文件：`js/security-cleanup.js`、`js/security.js`、`js/auth/auth.service.js`、`js/auth/auth.ui.js`

## 1. 范围与结论

本项目的官网是**纯静态单页站点**：

- 没有服务器端代码，没有数据库，没有 SQL 查询，也没有任何 `fetch` / XHR 业务请求。
- 账号体系是**本机演示账号**：账号记录只保存在当前浏览器的 localStorage 中，不具备跨设备、服务端吊销或真实身份认证能力。
- 因此，**SQL 注入在本项目中不适用**；项目里不存在可被参数化的 SQL 语句。强行加入一段“预编译查询”代码只会是死代码，反而误导维护者。
- 通用安全防护（清理、加密、输入校验、输出转义、XSS 防护、CSP）已按静态站能覆盖的范围实现。

如果未来接入后端或数据库，必须遵守第 4 节的强制规则。

---

## 2. 本地数据清理

### 2.1 一次性自动清理

`js/security-cleanup.js` 在 `<head>` 中、主题与账号脚本之前同步执行：

1. 检查标记 `tc.cleanup.v4`。
2. 若无标记，清除当前 origin 的：
   - `localStorage` 全部键
   - `sessionStorage` 全部键
   - `tc_` / `tc.` 前缀的 Cookie
   - IndexedDB 中可枚举的数据库（`indexedDB.databases()`）
   - CacheStorage 全部缓存（`caches.keys()`）
   - 已注册的 Service Worker
3. 写入标记 `tc.cleanup.v4=1`，之后不再重复清理。
4. 手动清除时同时调用 `Auth.resetMemory()`，并刷新页面，清空运行时内存状态。

清理后应只剩：

- `localStorage`：`tc.cleanup.v4`（非敏感的清理标记）
- `sessionStorage`：`tc.splash.seen`（会话级开屏标记，关闭标签页即消失）

语言、主题、旧账号、旧登录态都会被重置。**升级到本版本后，旧账号已被清除，需要重新注册。**

### 2.2 手动清理

登录弹层底部新增“清除本地数据 / Clear local data”：

- 第一次点击进入确认态，5 秒内第二次点击才执行。
- 执行后清除上述全部存储并刷新页面。
- 也可访问 `?cleanup=force` 强制执行一次清理；脚本执行后会从地址栏移除该参数，避免刷新时循环清理。

### 2.3 运行时内存

- 登录态只存在于 `auth.service.js` 的内存变量中，最长 12 小时；刷新页面即退出登录。
- 手动清理会重置内存状态并刷新；自动清理发生在任何业务脚本初始化之前。
- 不存在其他业务级内存缓存。

---

## 3. 账号数据的加密存储

### 3.1 存储内容

`localStorage["tc.auth.users"]` 中每条记录：

| 字段 | 说明 |
| --- | --- |
| `v` | 存储结构版本（当前 2） |
| `id` | 随机账号 ID |
| `emailHash` | `SHA-256(规范化邮箱)`，用于查找与去重，不保存明文邮箱 |
| `salt` | 每账号随机 16 字节 PBKDF2 盐 |
| `verifier` | PBKDF2-SHA256 310,000 轮输出前 256 位，用于校验密码 |
| `iterations` | 310,000，读取时校验在 100,000–1,000,000 之间 |
| `profile` | `{ iv, data }`：AES-256-GCM 加密后的 `{ name, email }` |
| `createdAt` | 创建时间 |

**不存储**：明文密码、明文邮箱、明文姓名、登录令牌、会话密钥。

### 3.2 密钥派生

- PBKDF2-SHA256 一次派生 **512 位**。
- 前 256 位作为密码校验器 `verifier` 存入 localStorage。
- 后 256 位只存在于登录/注册当次的内存中，作为 AES-GCM 密钥加密姓名与邮箱。
- 校验器与加密密钥相互独立：拿到 `verifier` 不能解密 `profile`。
- 登录时用输入的密码重新派生：先恒定时间比较 `verifier`，再用后 256 位解密 profile。

### 3.3 会话

- 会话只写内存，不写 localStorage/sessionStorage。
- 刷新页面后显示未登录；账号记录仍在，可重新登录。
- 这样即使浏览器被他人打开，也不会自动恢复登录态。

### 3.4 登录限流

- 连续失败 5 次锁定 60 秒；10 分钟内全局失败 20 次熔断 2 分钟。
- 失败计数存储在 sessionStorage，键为 `emailHash`，不含明文邮箱。
- 登录使用恒定时间比较，并在账号不存在时也执行一次 PBKDF2，降低邮箱枚举的时序差异。

---

## 4. SQL 注入防护说明（本项目不适用）

### 4.1 现状

项目内不存在：

- 数据库驱动或 ORM
- SQL 字符串
- 服务端 API
- 任何把用户输入拼进查询的路径

因此没有可添加“预编译语句”的位置。当前所有用户输入只经过浏览器端校验、PBKDF2 哈希与 AES-GCM 加密，不进入查询。

### 4.2 未来接入后端时的强制规则

1. 所有查询使用**参数化查询 / 预编译语句**（如 `?`、`$1`、命名参数）。
2. 禁止字符串拼接 SQL；禁止把用户输入直接放进 `ORDER BY`、表名、列名。
3. 排序字段、表名、列名使用**白名单映射**，不做自由输入。
4. 数据库账号遵循最小权限；应用账号不得拥有 DDL 权限。
5. 错误响应不返回 SQL、堆栈或数据库结构。
6. 输入校验（类型、长度、格式、枚举）在服务端再做一次，不能只依赖前端。
7. 密码继续使用带盐的慢哈希（Argon2id / scrypt / PBKDF2），不要自行发明加密方案。

参考写法（仅示意，不是本项目代码）：

```js
// 错误：用户输入直接拼进 SQL
db.query("SELECT id FROM users WHERE email = '" + email + "'");

// 正确：参数化查询，值由驱动绑定
db.query("SELECT id FROM users WHERE email = ?", [email]);

// 正确：标识符（排序字段）只能走白名单
const sortMap = { created: "created_at", name: "display_name" };
const column = sortMap[req.query.sort] || "created_at";
db.query(`SELECT id FROM users ORDER BY ${column} LIMIT ?`, [limit]);
```

```python
# 正确：sqlite3 参数化
cur.execute("SELECT id FROM users WHERE email = ?", (email,))
```

标识符无法用参数占位符绑定时，必须使用固定映射，不能把用户字符串直接插入 SQL。

---

## 5. XSS 防护

- **CSP**：`script-src 'self'`、`object-src 'none'`、`frame-src 'none'`、`img-src 'self' data:`、`connect-src 'self'`。
- **无内联脚本、无 eval、无 new Function**；GSAP 与 ScrollTrigger 使用本地 vendor 文件。
- **用户数据只用 `textContent` 写入**：账号姓名、邮箱、ID、触发按钮标签、头像首字母均如此。
- **i18n 文案**：`I18n.richText()` 先转义 `& < > " '`，只还原 `<br>`、`<em>`、`<b>` 三个白名单标签。
- **模板注入**：`auth.ui.js` 的弹层 `innerHTML` 是静态字符串；任何用户值都不进入 HTML 字符串。
- **输出工具**：`js/security.js` 提供 `escapeHTML()`，供未来必须使用 HTML 字符串时使用；默认仍应使用 `textContent`。
- **无外部脚本 CDN**：所有脚本同源，减少供应链面。

---

## 6. 输入校验与输出过滤

`js/security.js`：

- `stripControl()`：移除控制字符。
- `sanitizeText(value, max)`：控制字符转空格、压缩空白、trim、限长（姓名 40）。
- `normalizeEmail()`：去控制字符、trim、小写、限长 254。
- `isEmail()`：规范化后做邮箱格式校验。
- `hasLetterAndDigit()`：密码基础字符要求。
- `escapeHTML()`：输出侧转义。

账号规则：

- 邮箱：合法格式、≤254 字符；SQL/XSS 载荷无法通过格式校验。
- 姓名：≤40 字符，去控制字符；可能包含 `<`、`>` 等字符，但始终以 `textContent` 渲染，不产生 HTML。
- 密码：8–128 字符，必须同时包含字母与数字，拒绝常见弱口令，拒绝与邮箱前缀相同。
- 登录：密码超长直接拒绝，避免无意义的派生开销。

请求参数：

- 全站没有业务 API 请求。
- 仅有两个 URL 参数：`guard=on|off`、`cleanup=force`，均按精确值校验；其他值忽略。
- 若未来增加接口，必须做类型、长度、枚举、范围校验，并在服务端重复校验。

---

## 7. 已知限制

1. **这是静态站，不是生产身份系统**。本机账号不能替代服务端认证、审计与吊销。
2. **客户端加密不能防御已控制浏览器的攻击者**：XSS、恶意扩展、已入侵的操作系统仍可能在解密后读取数据。加密的目标是避免 localStorage 中直接出现明文 PII 与密码。
3. **GitHub Pages 无法设置自定义响应头**。CSP 使用 meta 形式，无法覆盖 `frame-ancestors` 等仅限响应头的指令；`boot.js` 保留了点击劫持的 best-effort 防护。
4. **Cookie 清理只处理 `tc_` / `tc.` 前缀**，避免误删同一 origin 下其他项目的数据。
5. 如果同一浏览器标签页长期不关闭，内存会话最长保留 12 小时；刷新或关闭标签页即清除。
6. `?cleanup=force` 会清除当前 origin 的全部 localStorage/sessionStorage/IndexedDB/CacheStorage；请确认该 origin 只承载本站数据。
7. 页面 JavaScript 无法清除浏览器自身的 HTTP 磁盘缓存、DNS 缓存、下载记录与历史记录；这些只能在浏览器“清除浏览数据 / Clear site data”中处理。本项目的 CacheStorage 与 Service Worker 清理已覆盖站点可控的离线缓存。

---

## 8. 验证记录

已在 Chromium（Edge）中完成自动化验证：

| 项目 | 结果 |
| --- | --- |
| 预置旧账号、旧 session、主题、语言、失败计数后首次加载 | 旧账号/旧 session 清除；仅保留清理标记；主题与语言回默认；未登录 |
| localStorage 账号记录内容 | 无明文邮箱、姓名、密码；仅 emailHash / salt / verifier / AES-GCM profile |
| 刷新页面 | 账号记录保留；登录态清除（内存会话） |
| 重新登录 | 成功；姓名与邮箱从密文解密后正确显示 |
| 手动“清除本地数据” | 二次确认后清除并刷新；账号、登录态、缓存均消失 |
| 跨标签页清理 | 其他标签页收到 storage 事件后立即清空内存登录态 |
| 旧版明文账号记录 | 即使清理标记已存在，读取时也会被丢弃并回写空数组 |
| IndexedDB + CacheStorage 清理 | 预置测试库与缓存均被删除 |
| XSS 姓名载荷 `<img onerror=...>` | 不生成 img 节点、不执行脚本、按纯文本显示；localStorage 无明文 |
| SQL 注入邮箱载荷 | 邮箱格式校验拒绝，账号数量不变 |
| SQL 注入密码载荷 | 仅作为密码参与 PBKDF2，不进入任何查询，存储无明文 |
| 控制台 | 无 CSP 报错、无 JS 异常、无 404 |
| 原有功能 | 主题、语言、导航、标签页、复制、跑马灯、开屏、减少动效、无 JS 均回归通过 |

---

## 9. 如何再次清理

- UI：打开登录弹层 → 底部“清除本地数据” → 再点一次确认。
- URL：在站点地址后追加 `?cleanup=force`，加载后会自动清理并移除参数。
- 浏览器：开发者工具 → Application → Clear site data，作为最后兜底。

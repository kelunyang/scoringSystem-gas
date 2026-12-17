# 疑難雜症與待決事項（Issues）

> 收「還沒解決的問題」與「已裁決、但值得封存免得重想的設計疑問」。
> 新項目往上加。
>
> **與 [pitfalls.md](pitfalls.md) 的分工**：
> - 本檔 = 未解決 / 已裁決但需留存結論
> - pitfalls.md = 已踩過並解決的事故（症狀 → 根因 → 教訓與防護）
>
> **流轉**：A 區項目修好後移出；若過程有教訓價值，轉寫成 pitfalls.md 條目。
>
> `issues_backlog.md.bak` 是 GAS 時代退役遺物（iframe 沙盒等），勿參考勿復活。

---

## A. 未解決 Issues

### #018 ｜ 作業 markdown：網址後面直接接中文，中文會被吃進連結（2026-12-16）｜ 低

**現象**：作業／評論的 markdown 由 `md-editor-v3` 的 `MdPreview` 顯示
（`frontend/src/components/MdPreviewWrapper.vue:3`），套件內部的 markdown-it 14.1.0 開了
`linkify: true`。linkify 會把網址後面緊接的中文、全形括號一起當成網址：
`https://a.github.io/x.html東亞` → href 變成 `…x.html%E6%9D%B1%E4%BA%9E`，點了 404。
只有半形空白或全形空白（`　`）會把它切斷。
另外 markdown-it 會拒絕 `file:///` 連結，`[](file:///C:/…)` 會原樣以文字顯示。

**實例**：`115-1 209學期報告` 4-1 分組 0670bc7d 的 `….html3D`（2026-12-16 已手動改資料修掉）。
2026-12-16 掃 `115-1 212學期報告` 65 份未撤回作業，畫面上的 91 個連結沒有中文黏住的情況；
`file:///` 有 4 份（e56f9faf 1-2、2-2、2-1；6a40fe39 2-1），連結指向學生自己的電腦，系統修不了。
同日掃 209（50 份）：ca2db235 4-2 的 `…?utm_source=chatgpt.com十大職業` 是中文被吃進連結的實例
（但網址本身是 127.0.0.1，修了也打不開）；dea74a1c 3-1 有 3 個 `file:///` 未成連結。214（57 份）無。

**可能的修法（未決）**：送出前在前端提示「網址後面請空一格」，或對 linkify 設定
`fuzzyLink` 以外的規則，讓網址遇到 CJK 字元就結束（linkify-it 的 `re.src_pseudo_letter`）。

### #017 ｜ 「報告參與者」頭像：組外的人看到的是整組名單，不是實際參與者（2026-11-03）｜ 中

**實例**（遠端 D1，專案 `115-1 209學期報告`，階段 `1-2： 政府知道你的什麼秘密`）：
分組 ca2db235 原本交的是 3 人版（張芷涵、吳芯羽、王子瑜），11/1 17:56 吳芯羽撤回，
18:01 重交成「只有吳芯羽、100%」，18:02 她自己一票就通過（`totalMembers:1`）。
資料庫裡生效的版本 `sube0eec76d-…` 只有 1 人；但管理員和其他組的學生畫面上看到 3 個頭像。

**根因**：
- 後端 `backend/src/handlers/projects/list.ts:509-516`：不是本組、也不是 projectviewers
  裡的 teacher/observer，就把百分比全遮成 0（email 保留）。管理員／專案建立者若沒登記為
  teacher，也算「組外」（`utils/permissions.ts:400-437` 只看 projectviewers 和 usergroups）。
- 前端 `frontend/src/components/StageGroupSubmissions.vue:419-428`：百分比全是 0 就當作
  「沒權限」，改顯示 usergroups 的整組名單 → 3 人。實際的參與者 email 明明有傳下來，被丟掉了。

**結果**：只有本組組員（和 teacher/observer）看得到真實的 1 人；組外的人看到 3 人。
同一份報告，兩邊看到的參與者不一樣。

**可能修法**：前端遮罩情況下仍用 participationProposal 的 email 清單畫頭像（只是不顯示百分比），
不要退回整組名單。另外要決定：管理員看專案時要不要當作 teacher（目前不算）。

**相關的設計疑問（未裁決）**：組員可以撤回後把其他人剔除、只列自己，然後自己一票通過，
被剔除的組員不需要同意。這次的 ca2db235 就是這樣。要不要擋，是規則問題，待決。

---

### #016 ｜ 讀 KV 設定一出錯，Turnstile 就安靜地關掉（2026-10-24）｜ 低

**問題**：`getConfigValue`（`backend/src/utils/config.ts:213-216`）讀 KV 時只要拋例外，
就直接回 `DEFAULT_VALUES`，而 `TURNSTILE_ENABLED` 的預設值是 `'false'`（同檔 `:96`）。
`verifyTurnstileMiddleware`（`utils/turnstile.ts:160-166`）看到不是 `'true'` 就放行。
也就是說 KV 暫時讀不到的那段時間，6 個端點（登入、重設密碼等）的防機器人驗證全部失效，
而且只會在 console 留一行 log。

**影響**：攻擊者無法主動讓 KV 出錯，要碰上 Cloudflare KV 本身故障才會發生；
登入仍有密碼錯誤鎖定和 2FA，寄信端點仍有頻率限制。所以列「低」。

**可能修法**：讓安全相關的開關在讀取失敗時「寧可擋下」，例如 `TURNSTILE_ENABLED`
讀取例外時視為 `true`；或把 `wrangler.toml` 的 `TURNSTILE_ENABLED` 改成 `"true"`，
讓第二層後備值也是開啟（但要注意：這樣 KV 被刪掉時，本地開發也會要求驗證碼）。

---

### #015 ｜ 使用者管理的「停用」開關送 disabled，後端只收 active / inactive（2026-09-10）｜ 中

**問題**：`UserManagement.vue` 的狀態開關（`toggleUserStatus`）與批次停用都送 `status: 'disabled'`，
但後端兩支都不收：

| 端點 | 擋在哪 | 結果 |
|------|--------|------|
| `POST /admin/users/update-status` | `handlers/admin/users.ts` 白名單 `['active','inactive']` | `INVALID_INPUT` |
| `POST /admin/users/batch-update-status` | `BatchUpdateUserStatusRequestSchema` 的 `z.enum(['active','inactive'])` | zod 400 |

**這不只是名字對不上，是語意沒定案**：擋登入的只有 `disabled`
（`handlers/auth/account-guard.ts:68`、`middleware/auth.ts` 都只認這個值），
`inactive` 對登入完全沒作用——只有 `handlers/admin/system.ts:21` 拿它算統計。
所以「管理員按停用」目前是：送 `disabled` 被拒（沒作用），
改送 `inactive` 會成功但**帳號照樣能登入**（假的停用，更糟）。

**要先決定的是哪一邊**：

1. 後端放行 `disabled`（schema + handler 白名單），停用＝真的擋登入。
   代價：使用者管理的「解鎖帳戶」按鈕會對所有 `disabled` 帳號亮起來
   （`isUserLocked()` 認 `status === 'disabled'`），管理員手動停用與系統鎖定被混為一談。
2. 或讓 `inactive` 也擋登入，前端改送 `inactive`，把「停用」與「鎖定」分成兩個狀態。

**2026-10-18 補充**：開關改綁布林、被鎖帳號的開關停用（見 pitfalls 2026-10-18），
「啟用」方向已正常；「停用」方向仍送 `'disabled'`、仍會被拒，等本項裁決。
若選 1，記得 `isUserLocked()` 會讓管理員手動停用的帳號開關也跟著停用、只能用解鎖 drawer 解開。

**相關**：2026-09-10 修解鎖時，`unlockUser` 已改成只把 `disabled` 放回 `active`，
`inactive` 的帳號解鎖後維持 `inactive`（見 pitfalls 2026-09-10）。
選 1 之前要先想清楚這一條要怎麼改。

---

### #012 ｜ shared 的 `Stage['status']` 含兩個後端不會產生的值（2026-09-06）

**已修的部分**：`utils/stageStatus.ts` 的 `getStageStatusText()` 與
`getStageStatusType()` 漏了 `paused`，導致管理端的階段清單把已暫停的
階段顯示成「尚未開始」＋灰色，旁邊卻同時有「恢復階段」按鈕。
已補上（「已暫停」＋ warning），並加了守門測試
`utils/__tests__/stageStatus.test.ts`。

**仍然開放的**：`@repo/shared` 的 `Stage['status']` 宣告了九個值，
但 `stages_with_status` VIEW（`0007_add_stage_pause.sql:22-29`）
只會產出七個：

```
archived / settling / completed / paused / voting / active / pending
```

`draft` 與 `closed` **後端沒有任何路徑會產生**，前端也沒有一處判斷它們
（`stages.status` 欄位本身在 0001 就標了 DEPRECATED，所有讀取都走 VIEW）。

**為什麼沒有順手刪掉**：收窄聯集是契約變更。雖然目前查不到任何使用者，
但 `stages.status` 這個廢棄欄位若有歷史殘值，收窄後型別會宣稱一件
資料庫不保證的事。**要刪之前先確認遠端 `stages.status` 的實際值分布**：

```sql
SELECT status, COUNT(*) FROM stages GROUP BY status;
```

確認只有 VIEW 那七個值（或該欄位確定不再被讀）之後再收窄，
順便把 shared 的註解寫清楚它的唯一來源是 VIEW。

### #010 ｜ 底層系統檢查（2026-09-05）：認證流程、sudo、migrations、佇列 ｜ 大部分已修

> **2026-09-05 修復完成。** 甲、乙、丁全部修掉，戊修掉兩項。
> 教訓已轉寫成 pitfalls.md 兩條（單一因子登入、`c.env` 不可 mutate）。
> **丙（migrations）只做了本地能安全做的部分，仍需你確認遠端狀態**——見下方丙節。
> 驗證：`pnpm type-check` 過、`pnpm test` 258 passed / 55 skipped、
> backend `pnpm lint` 0 error。
>
> **注意**：本次修復改了登入 API 的請求格式（新增必填 `preAuthToken`），
> 前後端必須一起部署，不能只部署一邊。


**背景**：開發後期都在衝前端，越底層越沒 review。這次由下往上掃一遍
backend：migrations／認證／權限／帳本／佇列／中介層。

**掃法**：`packages/backend/src` 141 檔 58,309 行全域 grep + 逐檔閱讀關鍵路徑；
另跑 `pnpm type-check`（過）與 `pnpm test`（4 個 suite 失敗，見丁-1、丁-2）。

#### 修復摘要（2026-09-05）

**新增檔案**

| 檔案 | 作用 |
|------|------|
| `handlers/auth/pre-auth.ts` | 簽發／驗證 5 分鐘短效的密碼證明（`typ: 'pre_auth'`） |
| `handlers/auth/account-guard.ts` | `assertAccountUsable`——唯一決定「這個帳號現在能不能登入」的地方 |
| `migrations/0008_2fa_binding.sql` | `two_factor_codes` 加 `context` + `passwordVerified` |
| `migrations/README.md` | migrations 實際狀態、以及還原遠端前必跑的查詢 |

**修掉的洞**

- **甲-1（含 review 中追加發現的 OTP context confusion）**：
  step 1 簽 `preAuthToken`，step 2／`/resend-2fa`／passkey 的
  `auth-init`＋`auth-verify` 全部強制驗證。
  `two_factor_codes` 真的存 `context` 了，`verifyTwoFactorCode`
  改成依 context 查詢，登入路徑額外要求 `passwordVerified = 1`。
  fail-open 那行加上 `ENVIRONMENT === 'development'` 閘，production 回 503。
- **甲-2**：刪掉死掉的 `authenticateUser`（連同它的
  `recordFailedAttempt`／`shouldDisableAccount`）。
  `assertAccountUsable` 掛在 `/login-verify-password`、`/login-verify-2fa`、
  `/resend-2fa`、`passkey/auth-verify` 和 **`authMiddleware`**——
  最後這個讓暫時鎖定也能終止既有 session。
  原本只對 2FA 生效的三振鎖定泛化成 `checkFailureAndLock(kind)`，
  密碼失敗現在也會走 15 分鐘 → 1 小時 → 永久停用。
- **甲-3**：`DUMMY_PASSWORD_HASH` 改成真正的 PBKDF2 格式字串，
  新增 `burnPasswordTiming()`，`/login-verify-password` 在使用者不存在時呼叫它。
  測試會實測「假雜湊耗時不得低於真雜湊的 1/10」。
- **甲-4**：`/check-email` 加每 IP 每小時 60 次的預算；
  `/resend-2fa` 因為改成需要 preAuthToken，回應不再洩漏帳號存在與否。
- **甲-5**：`verifyToken` 明寫 `algorithms: ['HS256']`；
  `getSessionId` 移除 `?sessionId=` query 來源（WebSocket 的 `?token=` 保留，
  瀏覽器 API 不給帶 header）。
- **乙**：`(c.env as any).DB = ...` → `(c as any).env = { ...c.env, DB: ... }`。
  sudo proxy 從只擋 `.run()` 擴大到 `.run()/.first()/.all()/.raw()`
  並改為 SQL 唯讀白名單判定。
- **丁-1**：`wrangler.toml` 移除 `settlement-queue` 的 producer binding 與 consumer
  （程式端本來就沒有生產者也沒有 router case）。
- **丁-2**：`tests/mocks/d1-sqlite.ts` 改成惰性載入 `node:sqlite`
  並導出 `hasNodeSqlite`，三個 suite 改用 `describe.skipIf`——
  在 Node 20 顯示為 skipped 而不是整個載入失敗。加了 `.nvmrc`（22）。
- **戊**：`lastActivityTime` 改成 5 分鐘節流（原本每個請求寫一次 D1）；
  `clearFailedAttempts` 不再 `DELETE FROM sys_logs`，
  改由 `countRecentFailures` 以「最近一次 `login_success` 之後」界定計數範圍。

**同時結掉 A 區的 #001**（「2FA 帳號鎖定實際上沒生效」）。那條的診斷完全正確——
`lockUntil` 只在死掉的 `authenticateUser()` 裡被檢查——本次甲-2 即是它的修復，
已依規則移出 A 區。教訓見 pitfalls.md 2026-09-05「登入其實是單一因子」條目末段。

**#002（改密碼無法撤銷既有 JWT）已於同日稍後修掉**，見下方己-2。

**review 過程中額外發現、一併修掉**

- `passkey/auth-verify` 撈了 `status` 卻從不檢查，也不看 `lockUntil`——
  被停用或鎖定的帳號只要有 passkey 就能登入。已接上 `assertAccountUsable`。
- `queues/notification-producer.ts` 的 `validateUserEmails` 是死碼，
  且查詢用了 `users.isActive`——**這個欄位不存在**（實際是 `status`），
  真接上去會直接拋錯。已刪除。
- `middleware/sudo.ts` 的 `MiddlewareHandler`、
  `handlers/admin/system.ts` 的 `parseJSON`：未使用的 import，
  是 backend lint 僅有的 2 個 error。已清掉，backend lint 現在 0 error。

**測試**：`tests/handlers/auth/login.test.ts` 原本整檔在測
`authenticateUser`——也就是在測死碼。改寫成針對這次修的三件事的回歸測試：
`assertAccountUsable` 的鎖定語意、pre-auth token 的綁定與不可替換性
（含「session token 不能當 pre-auth 用」）、以及假雜湊的實際耗時。

**當時列為未做、後來在同一輪補上的**：前端 77 個 lint error（已清為 0）、
54 處除錯日誌（已移除）、兩處失效的測試跳過（已解除）。詳見丁、戊兩節。

**確定不在本輪範圍的**：權限查詢的 KV 快取（`authMiddleware` 每個請求
仍查兩次 D1）。牽涉快取失效策略——改群組權限要能即時生效——值得單獨一輪。

---

**沒問題的部分**（查證過，不用再想）：
- **SQL 注入**：全域只有兩處字串拼進 `prepare()`
  （`admin/users.ts:1268`、`projects/scoring-config.ts:187`），
  拼的都是硬編碼白名單的表名／欄名，值一律走 `bind()`。動態 `IN (...)`
  一律 `map(() => '?')`。乾淨。
- **結算原子性**：`scoring/settlement.ts` 用 `settlingTime IS NULL` 的 CAS 鎖
  搶佔（`:245` 起），全部寫入收進單一 `DB.batch()`（`:621`），
  失敗由 D1 整批 rollback。這塊寫得比周邊都好。
- **帳本**：無餘額欄位，一律 `SUM(amount)` 聚合；沒有找到「先查餘額再寫入」
  的 TOCTOU 樣式。
- **改 Email 的引用重寫**：`EMAIL_REFERENCES`（`admin/users.ts:1005`）
  涵蓋 30 個欄位，且刻意排除的項目在 `:994` 有寫明理由。查證過沒有漏網的身分欄位。

---

#### 甲：認證流程（最嚴重）

**甲-1｜`/auth/login-verify-2fa` 在 SMTP 讀不到時直接發 JWT，等於免密碼登入**

`router/auth.ts:801-805`：

```ts
} else {
  // Dev mode: SMTP not configured, skip verification
  verified = true;
}
```

這條路徑的進入條件是 `getSmtpConfig(c.env) === null`。

**（更正）**：初判寫「KV 或 D1 任何一次讀取拋錯就回 null」是錯的。
`utils/config.ts` 的 `getConfigValue` 自己有 try/catch，出錯回 `DEFAULT_VALUES`，
不會往上拋。所以 null 的真正條件是 **SMTP 真的沒設定**（KV 沒值、
無環境變數、預設值是空字串），不是暫時性故障。
且 Cloudflare Email Service 那條路徑在 `utils/email.ts` 是整段註解掉的，
SMTP 是唯一出口——只要系統寄得出信，devMode 就是關的。

所以這條的實際風險是：**管理員在後台清空 SMTP 設定的那個空窗期，
全站變成免密碼登入**。信也會同時寄不出去，所以不是無聲的洞，但仍必須修。

更關鍵的是 `/login-verify-2fa` **完全不驗密碼**——它的 body 只有
`{ userEmail, code }`，沒有 authMiddleware，也沒有任何綁定 step 1 的憑證。
兩件事疊起來：只要 `getSmtpConfig` 回 null，任何人 POST
`{userEmail: "<管理員信箱>", code: "000000"}` 就能拿到該帳號的 JWT。

即使 SMTP 正常，這個端點的設計本身也有洞：**step 1（驗密碼）和 step 2（發 token）
之間沒有任何伺服器端狀態**。對已啟用 TOTP 的使用者，攻擊者只要有 TOTP 碼就能登入，
密碼完全不需要——「兩階段」實際上退化成單一因子。

**修法**：step 1 驗密碼成功後簽一枚短效的一次性 `preAuthToken`（含 userEmail、
5 分鐘到期），step 2 強制帶上並驗證；`verified = true` 的 dev 分支改成
只在 `env.ENVIRONMENT === 'development'` 成立，其餘一律回 500。

**甲-2｜`lockUntil` 有人寫、沒人讀——暫時鎖定完全無效**

- **寫入**：`queues/login-events-consumer.ts:408`（Layer 2 非同步風控）、
  `utils/security.ts:187`、`handlers/auth/users.ts` 的管理員操作。
- **讀取／強制**：全域 grep `lockUntil`，唯一會擋下登入的檢查在
  `handlers/auth/login.ts:113-135` 的 `authenticateUser()`。
- 而 **`authenticateUser()` 是死碼**——全域只有它自己的定義和 JSDoc 提到它，
  沒有任何呼叫端。實際登入走的是 `/login-verify-password` + `/login-verify-2fa`，
  這兩條路徑**從頭到尾沒有出現 `lockUntil` 這個字**。

也就是說：風控判定「暫時鎖定 30 分鐘」→ 寫進 DB → 寄信通知管理員「已鎖定至 XX:XX」
→ **被鎖的人照樣可以登入**。只有 `status = 'disabled'`（永久停用）那條有效，
因為 `router/auth.ts:386` 和 `:818` 有檢查 status。

同樣連帶失效的還有 `shouldDisableAccount()`（3 次失敗即鎖，
`config/security.ts:11`）——它只被死掉的 `authenticateUser` 呼叫。
**現行登入路徑沒有任何失敗次數鎖定**，只有記 log 和丟進佇列。

**修法**：把 `lockUntil` 檢查搬進 `/login-verify-password` 和
`/login-verify-2fa` 兩處（2FA 那處必須也檢查，否則已通過 step 1 的人不受影響），
然後刪掉整支 `authenticateUser`。

**甲-3｜防時序攻擊的 dummy hash 是空包彈，使用者列舉照樣可行**

`handlers/auth/login.ts:80`（死碼，但同樣的問題在 `/login-verify-password`
是「根本沒做」）：

```ts
const dummyHash = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';
await verifyPassword(password, dummyHash);  // 宣稱防時序攻擊
```

追進 `shared/src/utils/password.ts`：這個字串不以 `pbkdf2-sha256$` 開頭但含 `$`
→ 走 `verifyLegacyMD5Password` → `split('$')` 得到 5 段，`!== 2` → **立刻回 false**。
一次雜湊都沒算。真實使用者要跑 PBKDF2 100,000 輪（約 20-30ms），
不存在的使用者是微秒級。**時間差兩個數量級，帳號列舉完全暢通。**

而現行的 `/login-verify-password`（`router/auth.ts:311`）連這個假動作都沒有：
使用者不存在就直接 401 返回。

**修法**：dummy hash 改成真的 `pbkdf2-sha256$100000$<隨機 salt>$<隨機 hash>`
格式，讓它真的跑滿 100,000 輪。

**甲-4｜以 email 列舉帳號的 oracle 還有兩個**

- `GET /auth/check-email`（`router/auth.ts:175`）：無認證、無 rate limit，
  直接回 `available: true/false`。
- `POST /auth/resend-2fa`（`router/auth.ts:940`）：使用者不存在回
  **401 `用戶不存在`**，存在則回 200。程式碼註解自己承認了
  （`:944` 「The 401 below is a pre-existing one」）。

**甲-5｜JWT 沒有撤銷機制，且可從 query string 傳入**

- `middleware/auth.ts:38` 的 `getSessionId` 依序找 **body → query `?sessionId=`
  → Authorization header → `x-session-id`**。query string 會進 CF 存取記錄、
  瀏覽器歷史、Referer。WebSocket 路由（`router/websocket.ts:31`）同樣吃
  `?token=`（WS 這個較難避免，但至少要意識到 log 會留）。
- 登出（`router/auth.ts:113`）只寫 log，token 到期前一直有效。管理員停用帳號後
  舊 token 也還能用到下一次 `authMiddleware` 查 DB 為止——這點還好，因為
  `middleware/auth.ts:80` 每次都會查 status。但**改密碼不會使既有 session 失效**。
- `verifyToken`（`handlers/auth/jwt.ts:74`）沒有指定 `algorithms: ['HS256']`
  也沒有 `iss`/`aud`。用對稱金鑰時 jose 不會接受非 HMAC 演算法，所以不是洞，
  但明寫比較穩。

---

#### 乙：sudo ｜ **原判有一半是錯的**（2026-09-05 實測更正）

**原判**：`middleware/auth.ts:229` 的 `(c.env as any).DB = createSudoSafeDB(c.env.DB)`
會汙染整個 isolate，因為 Workers 的 `env` 是跨請求共用物件。

**實測結果：這部分是錯的。** `env` 是每次 invocation 的新物件。
證據見 pitfalls.md 2026-09-05「我以為 `c.env` 跨請求共用」條目
（功能測試 + `/__env-probe` 探針，`envIsShared` 恆為 false）。
原本的 in-place 寫法沒有洩漏。

**真正成立的部分**：`createSudoSafeStatement` 只擋 `.run()`，
但 D1 的 `.first()` / `.all()` / `.raw()` 一樣能執行寫入。這是真的洞。

**已做的修復**：
- proxy 改為攔截四個執行方法，並在 `prepare(sql)` 時就捕獲 SQL、
  由 `bind()` 傳遞下去——**不再探測 runtime 內部屬性**。
  第一版用 `stmt.statement ?? stmt.sql` 探測、讀不到就放行，
  那是我自己在 guard 裡種的 fail-open，已移除。
- 判定改為「開頭是讀取關鍵字」**且**「全文不含變更關鍵字」，
  擋掉 SQLite 允許的 `WITH ... DELETE`。
- `(c as any).env = { ...c.env, DB: ... }` 的寫法保留，
  理由改為「不依賴 runtime 細節」，而非原本錯誤的「防洩漏」。

**測試覆蓋**（本次補上，先前完全沒有）：
- `tests/utils/sudo-db-proxy.test.ts`：13 條，對真實 SQLite 驗證
  阻擋後「資料真的沒被改動」，含 `WITH ... DELETE`、
  連續 `bind()`、以及「proxy 不會污染原始 binding」。
- 整合測試（本地 wrangler dev + 虛構教師／學生／路人 fixture）：
  正常讀取、sudo 讀取、sudo 寫入被擋、路人不能 sudo、
  不能 sudo 成另一個教師、以及 sudo 後正常寫入仍成功（連跑 5 輪）。

#### 己：評論計分與 AI 排名（2026-09-05 追加驗證）

先前 #010 只說這兩塊「確認不會爆，沒有逐行驗正確性」。已補驗。

**評論 mention 計分：無漂移，通過。**
`calculateReactionUsers` / `calculateReplyUsers` 各有一個為了避開 N+1 而寫的
批次版。兩份實作同一規則正是最容易漂移的形狀。已寫差異測試
（`tests/utils/comment-voting.test.ts`）：11 種情境同時餵給單筆版與批次版，
斷言結果完全相同——**全部一致**。規則本身也都成立：作者不能對自己的留言反應、
教師被排除（即使在被 mention 的群組裡）、停用的成員資格被排除、
群組會展開成活躍學生、JSON 壞掉回空陣列而不是拋錯。

**一個記下來的耦合**：`calculateReplyUsers` 收了 `projectId`，
但查 `mentionedUsers` 那段沒有用到——直接查全站 `users` 表。
mention 一個完全不在專案裡的人，會回傳他的顯示名稱與頭像。
**目前無法觸發**：`createComment` 有呼叫 `validateMentionedUsers`
（`handlers/comments/manage.ts:335`）要求被 mention 者在專案內有活躍群組資格，
且留言沒有編輯功能，`mentionedUsers` 只在建立時寫入。
測試已把這個「讀取路徑依賴寫入路徑把關」的耦合釘住，
寫入端的驗證若被拿掉或放寬，讀取端不會擋，測試註解會指出該看哪裡。
（群組那條有正確用 projectId 過濾，跨專案群組回空。）

**AI 排名：找到一個真的計分污染，已修。**
詳見 pitfalls.md 同日「AI 排名裡一個重複項，讓那個項目的 Borda 分數翻倍」。
摘要：consumer 有三處複製貼上的排名清理邏輯，濾掉了幻覺 ID、補回了漏掉的項目，
但都沒去重；而共識演算法按列表位置計 Borda 分，重複項因此被計分兩次。
已抽出 `normalizeAIRanking` 三處共用，測試直接斷言 Borda 分數數值。

**BT 兩兩比較模式（追加，已修）**：`callBTComparison` 把任何讀不懂的模型回應
一律判成 `'A'` 獲勝——截斷、限流、回 `"C"`、回純文字都算 A 贏。
而 `utils/bradley-terry.ts` 本來就支援「沒有 winner」（`:172` 的 `continue`），
是上游自己捏造了結果。已抽出 `parseBTVerdict` 只認明確的 A/B、其餘回 null，
消費端跳過該場並計數，可用比較數不足一半時直接拋錯而非產出任意排名。
測試 8 條（`tests/utils/bt-verdict.test.ts`）。

**提示詞注入面（未修，屬設計取捨）**：`buildUserPrompt` 把學生自己寫的
`item.content` 原封不動插進 prompt。無法完全防堵，但**輸出端有對照合法 ID 集合驗證**
（現在含去重），且 AI 結果只是存成建議記錄廣播給教師，不會自動寫進分數。
真正的防線是「教師最後決定」——這點要維持，不要之後加上自動套用。

#### 己-2：改密碼撤銷既有 JWT（原 #002，已修）

**問題**：JWT 是 bearer token，簽發後在 `exp` 前恆有效。改密碼、重設密碼、
管理員重設都不會讓既有 token 失效。更糟的是 `middleware/auth.ts` 的 sliding
expiration（壽命過半即重簽）會讓被竊 token **無限續期**——只要每 12 小時
用一次就永不過期。`password-reset.ts` 自己的 TODO 就寫著這個解法。

**修法**：migration `0009` 為 users 加 `passwordChangedAt`，
三處寫密碼的地方（`changePassword`、`handlePasswordReset`、
`resetUserPassword`）都寫入，`authMiddleware` 比對 token 的 `iat`。
middleware 本來每個請求就會載入 users 那一列，所以**增量成本是零**。

**最容易寫錯的地方（已用測試釘住）**：JWT 的 `iat` 只有**秒**解析度，
而這個 schema 的時間戳全是毫秒。天真的 `iat * 1000 < Date.now()` 會把
「為了取代舊 session 而剛簽發的那枚 token」也判為過期——使用者會被自己的
改密碼動作登出。因此 `passwordChangeCutoff()` 把時間**截斷到整秒**，
同一秒內簽發的替代 token 才不會低於門檻。

**`changePassword` 現在回傳新 token**，前端經 `apiClient.saveToken()` 換上
（不是直接寫 sessionStorage，那樣不會發 `token-renewal` 事件）。
效果是「當前裝置留著，其他裝置全部登出」——這才是使用者對「改密碼」的預期。

**`iat` 缺失或非有限數時 fail closed**：無法證明晚於門檻的 token 一律拒絕。

**驗證**：單元測試 7 條（含同一秒邊界）。端對端實測：同一帳號在兩台「裝置」
登入 → 在裝置 A 改密碼 → **兩台的舊 token 都失效、裝置 A 的新 token 仍有效**；
另模擬管理員重設，同一枚 token 由有效轉為失效。

#### 己-3：邀請碼 targetEmail 未比對（原 #007，已修）

**原本的待決**：這是刻意的「持有即有效」設計，還是漏檢？

**用生產資料回答了**：187 個邀請碼、147 個已使用，
其中 **146 個的 targetEmail 有對應帳號**；唯一的例外查得到 email 變更記錄。
換句話說 **147/147 的實際使用都與指定信箱相符，零轉寄**。
加上生成端 `targetEmail` 必填、驗證為 email、正規化小寫、
還有每信箱唯一性檢查——設計意圖是「一碼一人」，這是漏檢。

**為什麼一直沒被發現**：`/invitations/verify`（註冊表單的預檢端點）
**本來就有比對 targetEmail**（`handlers/invitations/validate.ts`）。
瀏覽器流程因此永遠相符，而真正的安全邊界 `/auth/register` 是開的——
直接打它就繞過。**守衛裝在錯的那道門上。**

**修法**：`register.ts` 的 `validateInvitationCode` 加上 `userEmail` 參數並比對
（大小寫不敏感、去除前後空白）。同時刪掉 `validateInvitationCodeForEmail`——
那支現成卻無人呼叫的比對函式，回傳形狀不同又直查資料表而非狀態 VIEW，
留著只會變成第三份分歧的同規則實作。

**`targetEmail` 為 NULL 時不施加限制**：舊資料可能早於「必填」的年代，
一律拒絕會鎖住還持有舊碼的人。只有**不相符**才拒絕。

**測試**（`tests/handlers/auth/invitation-target-email.test.ts`，5 條）：
走真正的 `registerUser` 邊界而非私有函式——被邀請者可註冊、
他人持同一碼被拒、大小寫與空白容忍、NULL target 不限制。

#### 己-4：長期跳過的測試（原 #004，已修）

兩件不同的事被混在一起了。

**(1) `security-tests/test_websocket.py` 連錯路徑。**
它連 `/ws/notifications`，而路由是 `app.route('/ws', websocketRouter)`
搭配 `router.get('/')`——正確路徑是 `/ws`。8 處已修正。

**但修路徑不會帶來覆蓋**：這些測試每一次連線失敗都
`pytest.skip(f"WebSocket connection failed: {e}")`，
**永遠不會變紅**，而且多數函式體只有「這個測試需要…」的註解。
所以另外寫了 `tests/router/websocket.test.ts`（10 條，in-process、不需伺服器、
真的會失敗）涵蓋認證邊界：非 upgrade 請求回 426、無 token 回 401、
他人金鑰簽的 token、畸形 token、過期 token 全部 401、
query 與 Authorization 兩種帶法都可通過，
以及**連線只會被導到 token 擁有者自己的 Durable Object**——
加上 `?userId=別人` 也無效。

**(2) 前端 `useSystemStats.spec.ts` 的 `describe.skip`（4 條）。**
它的註解說「`@/` 別名在 Vitest 解析不了」。**那個問題早就修好了**——
根目錄 `vitest.config.ts` 的註解就記載著改掉
`defineWorkspace(file-reference)` 的經過，別名設定在 `vitest.config.ts:30`。
skip 只是沒人拿掉。解除後 4 條全過。

**教訓**：跳過的測試會在報告裡顯示為綠色。這輪之前
`pnpm test` 的「4 skipped」看起來像是刻意保留，實際是兩個早已失效的理由。

#### 己-5：前端權限實作分歧（原 #006，核心已修）

**原判的分歧比記錄的更嚴重——是雙向的**：

| 持有者 | 後端 `checkProjectPermission` | 前端（五處） |
|--------|------------------------------|-------------|
| `system_admin` | ✅ Level 0 | ✅ |
| **專案建立者** | ✅ Level 0 | ❌ 沒判 |
| **`create_project`** | ❌ 不算 | ✅ 當成 Level 0 |

過寬那邊：有 `create_project` 的人在**所有**專案看到管理介面，按下去全 403。
過嚴那邊：建立者若失去 `create_project` 就看不到自己專案的管理介面。
兩者目前都沒爆，是因為唯一那個帳號兩個條件都滿足——正是 issue 預測的情況。

**還有一個文件與實作分歧**：`useDetailedProjectPermissions.ts` 的檔頭 JSDoc
寫的是「Level 0: Admin (system_admin or **project creator**)」——
**文件跟後端一致，程式碼不一致**。

**修法**：新增 `composables/useProjectAdminRole.ts`，用一個
`hasProjectAdminRole(globalPermissions, userId, project)` 表達後端的規則。
五處全部改用它（實際比 issue 記的四處多一處，`useRoleSwitch.ts` 也有）。

**與 sudo 的交互作用（差點漏掉）**：`useProjectPermissions` 在 sudo 模式會
清空全域權限並強制 `viewerRole = 'member'`。若建立者判定直接比對
`project.createdBy === userId`，教師 sudo 成學生看**自己建立的專案**時
會變回管理員，把 sudo 整個破壞掉。因此 sudo 模式下
`createdBy` 與 `currentUserId` 一併傳 null——建立者身分和全域權限一樣要被剝除。

**還沒做**：四套 composable 本身沒有合併（`useProjectPermissions`、
`useDetailedProjectPermissions`、`useProjectRole`、`useRoleSwitch` 仍各自存在，
各有各的旗標集合），以及「後端回傳算好的 permissions、前端不要自己算」
那個方向。本次只統一了**會產生錯誤結果的那個判定**。
issue 原本的評估仍成立：前端算錯最多是按鈕多顯示或少顯示，後端會擋。

**測試**：`useProjectAdminRole.spec.ts` 7 條——system_admin 通過、
建立者通過、`create_project` 在他人專案被拒、
建立者在失去 `create_project` 後仍通過、載入中的 null 安全。

#### 丙：Migrations ｜ 已可從零建置（2026-09-05 第二輪）

**第一輪修的**：納入版控、刪除重複的 passkey migration、遠端補登 4 筆記錄。
但當時留了一句「不要在乾淨環境重建資料庫，順序仍是錯的」。第二輪把它修掉了。

**真正的根因有三層**：

1. **兩套編號並行**（`.gitignore` 吃掉一半檔案造成），撞號在
   0001／0003／0004／0005／0006。wrangler 依檔名排序執行，
   於是 `0001_add_aiservicecalls` 和 `0003_add_totp_support`
   （都 `ALTER TABLE users`）排在建 users 表的 `0003_init_schema` 之前。
2. **`db:sync-schema` 會把 migration 覆蓋成更舊的版本**：
   `cp ../../../database/schema.sql ./migrations/0003_init_schema.sql`，
   而那個檔案**比生產環境少三張表**（passkey_credentials、
   rate_limit_counters、totp_recovery_codes）。`db:reset:*` 和 `db:nuke`
   都會先跑它——「重設資料庫」會順手把 schema 退回舊版。
3. **`/auth/init-system` 這個端點根本不存在**。只有 `index.ts` 三行訊息
   指向它。我第一輪寫「平行的建庫路徑」是從那些訊息推論的，**推論錯了**——
   真正的平行路徑是 `init:schema` 直接 `d1 execute --file` 那一份 SQL，
   繞過記帳。

**修法**：
- 重新編號成正確的相依順序（12 個檔案），對照表見 `migrations/README.md`。
- 同步更新 `d1_migrations` 記錄的檔名。**本地已改，遠端待執行**（見下）。
- 移除 `db:sync-schema`；`init:schema` 改為 `migrations apply`；
  `db:rebuild` 補上 `db:migrate`（原本 reset 之後直接 seed，根本沒建表）。
- 刪除 `0001_initial.sql`（只建一張沒人用的 `_migrations` 佔位表）。
- 修正 `index.ts` 指向不存在端點的訊息。

**驗證**：新順序在全新的 in-memory SQLite 上跑完 12 個檔案成功，
建出 37 表 5 view，與生產環境**完全一致**（差的 3 張是
`_cf_KV`、`d1_migrations`、`_migrations` 系統表）。

**守門測試** `tests/migrations-build-clean.test.ts`：編號不重複不跳號、
依序套用到全新 SQLite 成功、關鍵表／view／欄位齊全。
新增 migration 若破壞順序或相依，這條會紅。

**遠端記帳已同步**（2026-09-05）：12 筆 UPDATE + 1 筆 DELETE 全部成功，
`wrangler d1 migrations list --remote` 回報 `No migrations to apply!`。
本地與遠端現在都與目錄內容一致。

#### 丁：測試與設定

**丁-1｜`settlement-queue` 有 consumer 設定但沒有 router case**

`wrangler.toml:108-112` 註冊了 `settlement-queue` 的 consumer，
但 `index.ts:333` 的 switch 沒有這個 case → 落到 `default` 丟
`Unknown queue`。同時全域 grep `SETTLEMENT_QUEUE` **沒有任何生產者**
（`wrangler.toml:70` 有 binding，程式沒用）。

所以目前是「死設定」不是「壞功能」，但它讓 `pnpm test` 是紅的
（`tests/worker-entrypoint.test.ts` 就是為了防這個而寫的守衛測試）。
**修法**：把 producer binding 和 consumer 兩段一起從 wrangler.toml 刪掉。

**丁-2｜三個測試 suite 在 Node 20 下根本不會執行**

`tests/utils/rate-limiter.test.ts`、`tests/utils/email-budget.test.ts`、
`tests/handlers/admin/change-email.test.ts` 都因
`Error: No such built-in module: node:sqlite` 整個 suite 載入失敗。
`node:sqlite` 需要 Node 22（package.json 的 engines 也寫 `>=22`），
但實際跑的是 v20.19.5，pnpm 只發 WARN 不擋。

**這三個 suite 涵蓋的正好是速率限制和改 email 這兩塊底層邏輯**——
等於這部分目前完全沒有測試保護。
**修法**：升到 Node 22，或在 package.json 加
`"engine-strict": true` 讓版本不符直接失敗而不是靜默略過。

---

#### 庚：`pnpm lint` 一直沒有檢查到全部檔案（2026-09-05）

**症狀**：backend lint 長期回報 118 個 problem、0 error。實際是 460 個。

**根因**：`packages/backend/package.json` 的
`"lint": "eslint src/**/*.ts"` **沒有加引號**。glob 由 shell 先展開，
而 zsh 預設不啟用 globstar，`**` 等同 `*`，所以只掃到
`src/<單層目錄>/*.ts`——`src/*.ts` 和更深的巢狀目錄全部漏掉。

加引號讓 eslint 自己處理 glob 之後，數字從 118 跳到 460。

**這也是我本輪多次誤報「backend lint 0 error」的原因**——我用的是同一個
未加引號的指令。移除除錯日誌時留下的 5 個 error
（`sampleLogs`、`uniqueUserEmails`、`viewerRole` 成為孤兒變數，
兩個 `else {}` 成為空區塊）就是這樣被漏掉的，已修。

**順帶**：`packages/frontend` 的 lint 是 `eslint . --fix`。
**檢查指令不該有副作用**——跑一次 lint 會自動改碼，
在 CI 或 pre-commit 裡尤其危險。已改為 `eslint .`，
另存 `lint:fix` 給想要自動修的時候用。

**教訓**：跟本輪其他發現同一個形狀——**檢查存在、但沒有真的在檢查**。
「0 error」看起來跟「檢查過且乾淨」完全一樣。

#### 戊：效能與設計觀察

**已修**：
- **`lastActivityTime` 每個請求寫一次 D1** → 改為 5 分鐘節流。
  該欄位只餵「最後上線」顯示，per-request 精度買不到任何東西，
  卻讓它成為全系統最忙的寫入。
- **`clearFailedAttempts` 會 `DELETE FROM sys_logs`** → 已移除。
  稽核紀錄不該被業務邏輯刪掉。失敗計數改以
  「最近一次 `login_success` 之後」界定範圍，串流重置的語意不變，
  歷史保留。

**未修**：
- **每個請求查兩次 D1 取權限**：`authMiddleware` 先查 users，
  再 `getUserGlobalPermissions` 查 globalusergroups JOIN globalgroups。
  CLAUDE.md 寫「Cache JWT validation results in KV」，實際沒做。
  牽涉快取失效策略（改群組權限要能即時生效），值得單獨一輪。
- **身分以 email 而非 userId 當外鍵**：schema 沒有任何指向 `users`
  的 foreign key，22 處欄位直接存 email 字串。這就是改一個 email
  需要 `admin/users.ts` 裡 30 個欄位重寫清單的原因。
  **不建議現在動**，但新增任何「指向人」的欄位都必須同步加進
  `EMAIL_REFERENCES`，否則會靜默漏改。
- **~~396 處 `console.log`，54 處是除錯標記~~ → 已清除 54 處，剩 344**。
  `DEBUG-` / 🔍 標記全數移除（`eventlogs/query.ts` 25 處最多）。
  其中一處 `submissions/versions.ts` 把 `results: result.results`
  整批繳交紀錄印進 Workers log，含學生資料——一併移除。
  剩下的 344 處多是流程標記（`[Generate] Starting...`）而非資料傾印，
  優先度低，但長期仍該收進受 `ENVIRONMENT` 控制的 logger。
- **`any` 收斂（1348 處）→ 有獨立計畫**：見
  [typing-cleanup.md](typing-cleanup.md)。分四批按價值排序，
  第一批是 `types/api.ts`（API 契約，修好會往下游傳播）。
  該文件同時記錄了「動手前必讀」的三個陷阱。
- **~~前端 77 個 lint error~~ → 已清為 0**。全部是 `no-unused-vars`：
  64 個未使用的 import，13 個未使用的區域宣告。清理過程中連鎖浮現
  （刪掉一個 interface 就讓它用到的 import 變成未使用），用迴圈跑到收斂。
  順帶刪掉三個**完全沒有 export、零引用**的殘骸檔案：
  `utils/logger.ts`（25 行，功能由 `utils/debug.ts` 承擔）、
  `utils/tagColor.ts`（7 行，只剩一行 import，tags 系統已停用）、
  `composables/useAIRankingHistory.ts`（103 行，localStorage 持久化寫好沒接上）。
  仍有 965 個 warning（多為 `no-explicit-any`），屬另一輪工作。

### #009 ｜ 死模組普查：重構殘骸清單 ｜ 已完成清理

> **2026-09-03 完成**：前後端皆已清理。合計 110 個檔案異動、
> **刪除 15 個整檔、淨減約 11,150 行**。四道驗證全過。
> 刻意保留未刪的兩項與理由見本條目末段。

**背景**：2026-09-03 修 email 速率限制時發現 508 行中介層從未被 import。
既然踩過一次，就把整個 codebase 掃一遍。

**結論先講**：**沒有找到新的破洞。** 初判列了四項「防線沒接上」，
逐項查證後三項是誤判——它們都有**另一支實作接手**，只是我只看了 handler 沒看路由層。
剩下的全部是**重構殘骸**：功能還在、由新版服務，舊版沒清掉。
本條目因此從「破洞普查」改為「清理清單」，嚴重性由高降為中。

**掃法**：對每個 `export function/const/class`，分別數「其他檔案的參照」「同檔案內的參照」
「只有測試用到」，三者皆無即為死碼。腳本邏輯見本條目下方註記。

---

#### 甲級：原判「防線沒接上」——**四項有三項是誤判，已全部撤回**

**2026-09-03 當日更正。** 初判把「沒被 import」直接當成「防線缺口」，
沒有先確認**是不是另一支實作接手了**。這個 codebase 的既有病症正是
「同一件事有三、四份實作」（見 #005、#006、pitfalls 2026-08-31），
所以「這支死了」的正常解讀是**「另一支贏了」**，不是「沒人做這件事」。

**甲-1（撤回）｜ 學生階段投票其實有守衛，而且比死掉那支更嚴格**

原判：`requireActiveOrVotingStage` 沒人用，且 `stage-vote.ts:46` 撈了 `status` 沒讀
→ 推論「階段狀態沒檢查」。

**錯。** 守衛在**路由層**，我只看了 handler：
`utils/stage-validation.ts:15` 的 `checkStageAcceptsRankings` 做的正是同一件事
（`:48` `status !== 'active' && status !== 'voting'` → 拒絕），
而且多擋了 `settling`（`:31`）和 `completed`（`:39`）兩種狀態。

它掛在 **5 條路由**上：

| 位置 | 路由 |
|------|------|
| `router/rankings.ts:358` | `/rankings/stage-vote` |
| `router/rankings.ts:296` | `/rankings/vote`（先查提案的 stageId 再驗） |
| `router/rankings.ts:262` | `/rankings/teacher-comprehensive-vote` |
| `router/rankings.ts:222` | `/rankings/proposals` |
| `router/comments.ts:411` | 留言相關 |

所以 `stage-vote.ts` 內不讀 `status` 是**正確的**（路由層已擋）。
`requireActiveOrVotingStage` 是**被取代的第三套實作** → 移至丙級（重構孤兒，可刪）。

**甲-2（保留，但不是新發現）｜ 邀請碼比對函式沒接上**

`handlers/invitations/validate.ts:140` 的 `validateInvitationCodeForEmail` 無人呼叫，
其 JSDoc（`:138`）宣稱「This is called during user registration」——這句是假的。

**洞是真的，但它就是既有的 #007**，普查之前已知且已記錄。
本條的價值只在於：它證明 #007 **偏向漏檢而非刻意設計**——
沒有人會刻意寫一支比對函式再刻意不用它。修法所需的程式碼早就寫好了。

**甲-3（撤回）｜ 前端 UI 是有擋的，只是沒用那個元件**

原判：`PermissionGate.vue` 沒人 import → 推論「權限閘門是死的」。

**錯。** 全前端有 **43 個 .vue 檔**用 `v-if` + 權限旗標直接控制顯示。
`PermissionGate.vue` 是一個**沒被採用的宣告式抽象**，不是缺口
→ 移至丙級（可刪，或反過來推廣它以收斂 #006 的四套實作）。

**另註**：前端權限控制本來就只是 UX，真正的閘門在後端。
就算某個 UI 沒擋，也是體驗問題不是安全問題。

**甲-4（保留，但不是「壞掉」）｜ Turnstile 輔助函式死掉**

`getTurnstileConfig`、`checkTurnstileConfiguration` 無人呼叫。
但 Turnstile 整套本來就是關的（`TURNSTILE_ENABLED = "false"`），
所以這是「第二道防線沒開」，不是「防線壞了」。已記錄於 #008。

---

**甲級結論：這次普查沒有找到任何新的破洞。**
唯一的真洞（#007）在普查之前就已知。其餘全是重構殘骸。

---

#### 乙級：整條管線空轉（Cloudflare 資源配了沒用）

**乙-1 ｜ 排程機器人從來沒有自動跑過，而且解開也會爆**

- `wrangler.toml:184-185`：`[triggers]` / `crons` **整組被註解掉**
- `index.ts:387`：`scheduled` handler **也是註解**
- 註解中的程式碼 import `./handlers/robots/security-patrol`，
  但 **`src/handlers/robots/` 底下只有 `notification-patrol.ts`，那個檔案不存在**

**後果**：通知彙整信「每 12 小時自動寄」是文件上的幻覺，實際只有管理員手動打
`POST /admin/robots/notification-patrol`（`router/admin.ts:1593`）才會跑。
安全巡邏機器人完全不存在（`EmailTrigger.SECURITY_PATROL`、
`queueSecurityReportEmail` 都是死的）。

**2026-09-03 補充（使用者指出）**：這兩隻機器人的工作實際上已被取代——
即時 WebSocket 通知（NotificationHub DO）＋前端通知面板，讓「彙整信」失去存在意義。
所以這不是「壞掉沒修」，是「功能被淘汰但殘骸沒清」。

**✅ 2026-09-03 已清理**：

| 清掉的東西 | 位置 |
|-----------|------|
| 註解掉的 cron 設定區塊 | `wrangler.toml`，換成一段說明「為何刻意沒有 cron」 |
| 註解掉的 `scheduled` handler（102 行） | `index.ts`——它 import 的 `handlers/robots/security-patrol` 根本不存在，解開必爆 |
| `security-patrol-ws` 的註解 import 與 route | `index.ts` |
| 整條安全巡邏報告信路徑 | consumer case、`buildSecurityReportEmailContent`、zod schema、`EmailTrigger.SECURITY_PATROL`、優先級對應 |

**保留**：`handlers/robots/notification-patrol.ts` 與 `/admin/robots/notification-patrol/*`
路由——前端 `api/admin.ts:502-520` 有在用，是**手動觸發**的活功能。

**順帶更正一則過時註解**：`wrangler.toml` 的 `[limits]` 區塊原本寫
「CPU limits require paid plan - commenting out for free plan」。
本專案用了 Queues 和 Durable Objects，**本來就是付費方案**，這句是錯的。
已改寫並指向乙-2 的同步結算 CPU 議題。

**過程中的一個發現**：刪掉 `EmailTrigger.SECURITY_PATROL` 後 `tsc` 沒有報錯，
是**單元測試**抓到的（測試裡引用了該列舉成員）。原因是
`packages/backend/tsconfig.json` 沒有把 `tests/` 納入編譯範圍，
所以型別檢查涵蓋不到測試檔。這本身是個小坑。

**副作用**：這讓每日 email 用量比原先估的低——2026-09-03 的預算估算
把「彙整信每天自動跑 2 次、每次最多 400 封」算進去了，實際不會發生。
預設值偏保守，不需要改，但心裡要有底。

**乙-2 ｜（已解決，2026-09-03 刪除）settlement-queue 從來不可能運作**

原判：`queueSettleStage` 沒人呼叫，整條非同步結算管線空轉。

**再查證後發現比「沒人用」更徹底——它依賴的 `settlementtasks` 表在任何 migration 裡都不存在。**
就算真的送訊息進去，consumer 第一步 `SELECT ... FROM settlementtasks`（`settlement-consumer.ts:36`）
就會炸 `no such table`。所以這不是「寫好沒接」，是**從未完成、也從未能運作**的半成品。

這也讓「接回去」不成為選項：要啟用得先補一支 migration 建表，
等於重做，而不是接線。**已全部刪除。**

**刪除範圍**：

| 刪掉 | 說明 |
|------|------|
| `queues/settlement-producer.ts`、`queues/settlement-consumer.ts` | 整檔 |
| `notifySettlementFailed` | 連鎖孤兒——它是唯一「活著」的 notify 包裝，但唯一的呼叫點就在死掉的 consumer 裡 |
| `SettlementQueueMessageSchema` / `SettlementQueueMessage` | `queues/types.ts` |
| `SETTLEMENT_QUEUE` binding | `types.ts` |
| queue router 的 `case 'settlement-queue'` 與 import | `index.ts` |
| producer binding、consumer 設定、`settlement-dlq` | `wrangler.toml` |

**保留**：`settlement_failed` **通知類型**——`handlers/wallets/transactions.ts:316,449`
有在發，前端 `NotificationManagement.vue` 也有對應 UI。死的只是那個型別化包裝。

**待辦（不是程式碼）**：Cloudflare 帳號上的 `settlement-queue` 與 `settlement-dlq`
兩條佇列現在沒有任何 Worker 綁定，成了孤兒資源。空佇列不計費，
但建議到 dashboard 手動刪除以免日後困惑。

#### 現行結算管線（釐清用）

結算**一直都是同步的**，DO 只是進度條的通道：

1. 教師按下結算 → `POST /api/scoring/settle`（`router/scoring.ts:94`）
2. 權限檢查 `checkProjectPermission(..., 'manage')`
3. **同步** `await settleStage(...)`（`handlers/scoring/settlement.ts:310`，774 行單一函式）
4. 過程中透過 `NOTIFICATION_HUB` Durable Object 用 WebSocket 推
   `settlement_progress` 給該教師（`settlement.ts:106-111`）
5. 前端 `MainLayout.vue:782` 收到事件更新進度條
6. 算完，結果直接由 HTTP response 回傳

所以是「**同步計算 ＋ DO 推進度 ＋ response 回結果**」。
教師按下去看得到進度條、也馬上拿得到結果，設計是連貫的。

**唯一殘留風險**：774 行同步跑在 request 裡，而 `wrangler.toml` 的
`[limits] cpu_ms` 仍是註解狀態（用預設值）。建議實測真實專案規模下的耗時；
若逼近上限，把 `cpu_ms = 30000` 解開即可，不需要改架構。

---

**乙-3 ｜（已撤回，降為丁級）通知系統是活的，死的只是 16 個便利包裝**

**初判錯誤，2026-09-03 當日更正。** 原本寫成「一整套站內通知寫好了沒接」，是錯的。

實際情況：`queueSingleNotification` 被呼叫 **37 次**、`queueBatchNotifications` **11 次**，
遍布 `handlers/` 底下十幾支（admin/users、auth/login、comments/manage、groups/members、
projects/viewers…）。通知面板與 WebSocket 廣播都正常運作。

死的是 16 個**型別化便利包裝**（`notifySubmissionCreated` 之類），
它們只是把資料組好再呼叫泛用版；呼叫端選擇直接用泛用版、自己組資料。

比對「實際產生的 type」與「包裝覆蓋的 type」，只有四個 type 沒有任何地方產生：

| 未產生的 type | 是否真的缺 |
|---------------|-----------|
| `ranking_proposal_submitted` | 可能真的缺 |
| `ranking_proposal_withdrawn` | 可能真的缺 |
| `stage_status_changed` | 否，已被更細的 `stage_paused` / `stage_resumed` / `stage_settled` 取代 |
| `submission_withdrawn` | 否，已被 `submission_force_withdrawn` 取代 |

**結論**：16 個包裝是純死重量（丁級可刪）。唯一值得追的是排名提案送出／撤回
要不要通知組員——那是產品問題，不是死碼問題。

---

#### 丙級：功能寫了但路由不到（後端 handler 無人呼叫）

| 模組 | 死掉的 handler |
|------|----------------|
| comments | `deleteComment`、`updateComment`、`getTargetComments`、`getBatchCommentReactions`、`calculateCommentRankings` |
| submissions | `compareSubmissionVersions`、`getGroupVersionHistory` |
| stages | `deleteStage` |
| wallets | `getWalletLeaderboard`、`getGroupWealthStats`、`getAllProjectTransactions`、`getUserWallet` |
| scoring / settlement | `previewStageScores`、`getSettledStageResults`、`getSettlementTransactions` |
| projects | `exportProject` |
| invitations | `getAllInvitations`、`deleteInvitation`、`cleanupExpiredInvitations` |
| admin / system | `getSystemEventLogs`、`getSystemHealth`、`getNotificationStatistics`、`getSecretsChecklist` |
| ai-service | `getAIServiceCallsByProject`、`updateBTProgress`、`createMultiAgentSubCall`、`updateMultiAgentSubCall` |

前端另有 **10 個 .vue 元件無人 import**（`PermissionGate`、`PlaceholderPage`、
`BatchSelectionBar`、`UserListFilters`、`UserTableVirtual`、`AvatarCustomizer`、
`GlobalGroupBatchActions`、`ProjectGroupBatchActions`、`GroupFilters`、`GroupStatsBar`）
與約 20 個死 composable（`useAvatarManagement`、`useInvitations`、`useProjectCRUD`、
`useStageManagement`、`useBatchOperations` 全套等）。

**2026-09-03 抽驗結果：丙級大多是「重構後的孤兒」，不是「功能沒做完」。**

使用者質疑「前端明明有這些功能」——查證後**使用者是對的**，
但這反而確認了處置方向是刪除：功能還在，只是**由另一支實作在服務**，死的是被取代的舊版。

| 功能 | 前端有？ | 實際服務它的路由與函式 | 死掉的舊版 |
|------|---------|------------------------|-----------|
| 錢包排行榜 | 有（`Wallet.vue`、`ProjectDetail.vue`） | `/wallets/project-ladder` → `getProjectWalletLadder` | `getWalletLeaderboard` |
| 成果版本歷史 | 有 | `/submissions/versions` → `getSubmissionVersions` | `getGroupVersionHistory`、`compareSubmissionVersions` |
| 錢包匯出 | 有 | `/wallets/export` | — |

**例外（確認是真的沒有的功能）**：

- **刪除留言／編輯留言**：後端 `router/comments.ts` **沒有 `/delete` 或 `/update` 路由**；
  前端 `types/composables.ts:116` 的 `deleteComment` 只是**沒人實作的介面型別宣告**；
  `UserActivityDetail.vue:177` 的 `delete_comment` 是活動日誌的**標籤字典**，不是功能。
- **刪除階段**：`router/stages.ts` 只有 create/get/update/list/clone/pause/resume 等，
  沒有 `/delete`；`types/composables.ts:152` 同樣只是型別宣告。
- **`/wallets/group-stats`**：`router/wallets.ts:15` 的**檔頭註解宣稱有這個路由，實際不存在**，
  對應的 `getGroupWealthStats` 也是死的。文件與實作不符。

**判斷方法（要重驗時）**：對每個死 handler，先在 `router/` 找有沒有同語意的路由，
再看那條路由呼叫的是誰。呼叫別人 = 重構孤兒（刪）；查無路由 = 功能沒做完（產品決定）。

---

#### 丁級：純殘留，可直接刪

- `db/operations.ts` 整支（`executeQuery`、`executeBatch`、`readGlobalData`、
  `readProjectData`、`insertRow`、`updateRow`、`deleteRow`）——GAS 時代的資料層殘留
- `utils/id-generator.ts` 12 個沒用的產生器（`generateProjectId`、`generateGroupId`…）
- `utils/array.ts`、`utils/json.ts`、`utils/random.ts`、`utils/validation.ts` 大半
- `utils/email.ts` 的 `sendPasswordResetEmail`、`sendPasswordReset2FAEmail`、`sendBatchEmails`
  （已被 queue + email-service 取代）

---

#### 2026-09-03 刪除執行結果

**已刪除**：105 個匯出符號 + 2 個整檔（`db/operations.ts`、`handlers/users/projects.ts`），
42 個檔案異動，淨減約 3900 行。

**驗證方式（四道）**：`tsc --build` 全 monorepo 通過 → 262 個測試通過 →
`wrangler deploy --dry-run` 打包成功（2593 KiB）→ 前端 `vite build` 成功。

**過程中抓到的三類錯誤，是靠這幾道關卡擋下的**：

1. **跨 package 同名碰撞**：初版掃描把前端的 `groupBy`、`exportProject`、
   `calculateCommentRankings` 當成對後端符號的參照。實際上**全 repo 沒有任何一處
   `import ... from '@repo/backend'`**（package.json 有宣告但原始碼沒用），
   所以後端符號只可能被 `packages/backend/` 內部參照。修正掃描範圍後偽陽性歸零。
2. **註解中的提及被當成使用**：例如
   `CommentVotingAnalysisModal.vue:654` 的註解「與後端 calculateCommentRankings 一致」。
   剝除註解後才正確。
3. **同名定義互指**：`utils/email.ts` 和 `services/email-service.ts` **各自**定義了
   `sendBatchEmails`，互相被判定為「對方的參照」。兩支其實都沒被呼叫
   （真正在用的是 `resendBatchEmails`）。

**兩類刪除後才浮現的問題**：

- **多行函式簽章**害自動刪除的邊界判斷提早收尾（掃描找 `^}` 時撞到簽章的收尾括號），
  在 `utils/turnstile.ts`、`utils/email.ts`、`middleware/rate-limit.ts` 留下孤兒函式體。
  **`tsc` 立刻報 TS1128 抓到**，手動修掉。
- **連鎖孤兒**：`handlers/users/projects.ts` 的 `getUserProjects` 原本只被
  `getUserStats` 使用；刪掉後者之後整檔歸零。**刪除後重掃**才發現。
  → 教訓：批次刪除後**必須重跑掃描**，一次不夠。

#### 前端清理（2026-09-03）

前端比後端難驗，因為 Vue 元件有四種被引用的方式：`<script setup>` 的 PascalCase import、
模板裡的 kebab-case 標籤、router 的路徑動態載入（`() => import('@/components/X.vue')`）、
以及 `<component :is>`。掃描三種都比對（PascalCase / kebab-case / 檔名路徑），
並先確認**專案沒有元件自動註冊**（無 `unplugin-vue-components`、無 `app.component`），
名稱比對才成立。

**成果**：刪除 13 個無法觸及的 .vue 元件、105 + 9 個零參照匯出符號，前端淨減約 7,460 行。
建置時間從 1 分 20 秒降到 26 秒。

**抽驗過、確認是重構孤兒而非功能缺口的三項**：

| 死掉的東西 | 功能其實走哪裡 |
|-----------|---------------|
| `GlobalAuthModal.vue` | 已拆成 LoginForm / ForgotPasswordForm 等。只剩 `useTurnstile.ts:22` 一句註解「in the monolithic GlobalAuthModal.vue」還記得它 |
| `useAuth.ts` 的 `useChangePassword` | `UserSettings.vue:851` 直接呼叫 `rpcClient.api.auth['change-password']`，繞過 composable |
| `rpc-client.ts` 的 `clearSessionToken` | 登出走 `utils/api.ts:80` 的 `clearToken()`。**這項有特別查證**——如果登出真的沒清 token 就是安全問題，結果是重複實作敗下陣 |

**演算法改良**：後端刪除時「多行函式簽章」害邊界判斷提早收尾，手動修了三次。
前端改成**「刪到下一個頂層宣告為止」**（比對行首的 `export` / `/**` / `function` / `const` …），
不再去找配對的 `}`。前端 105 個符號一次過，vue-tsc 零錯誤。

**連鎖孤兒要迭代到收斂**：刪掉 `UserTableVirtual.vue` 之後，
只被它使用的 `UserRow.vue`、`UserActivityExpansion.vue` 才浮現，
連同另外 9 個符號。**跑到掃描回報 0 為止**，一輪不夠。

---

#### 刻意保留未刪的兩項

| 項目 | 理由 |
|------|------|
| `handlers/invitations/validate.ts` 的 `validateInvitationCodeForEmail` | 這是 #007 的修法本體，刪掉等於把答案丟了 |
| `queues/settlement-producer.ts`（`queueSettleStage`、`getSettlementTaskStatus`）＋ consumer ＋ wrangler 佇列設定 | 等「同步結算 vs 非同步結算」的架構決定（見乙-2）。刪掉等於替使用者做了決定 |


**順帶補上的一個缺口**：速率限制（2026-09-03 新增）原本沒有任何解鎖手段——
被鎖的使用者只能等一小時。已把既有的 `getRateLimitStatus` / `resetRateLimit`
接到 `POST /admin/rate-limit/status` 與 `POST /admin/rate-limit/reset`
（`router/admin.ts:1521` 前）。只清 actor 桶，per-recipient 與 per-IP 是防濫用控制，
刻意不清。

---

**掃描腳本邏輯**（要重跑時）：對每個 `export function|const|let|class|enum`，
用 word-boundary regex 分別在「其他 src 檔」「同檔案（>1 次出現）」「tests/」搜尋，
三者皆無 = 完全死碼；只有同檔 = 不該 export；只有測試 = 測試專用。
純 type/interface 匯出已排除（雜訊太多）。
**已知誤判**：字串式呼叫、動態 `await import()` 後解構、
Vue template 內只出現在字串裡的元件名，可能被誤判為死碼——逐項確認過再刪。



### #005 ｜ 權限 SQL 收斂 ｜ **已稽核並修掉錯誤，機械式收斂未做**

原本的擔憂是「沒有逐一讀過全部 153 段，剩下的錯誤比例不明」。已逐一稽核。

**找到並修掉 4 個真的錯誤**（全部關於 `isActive`）：

| 位置 | 問題 |
|------|------|
| `projects/list.ts` `checkSystemAdmin` | 查 `globalPermissions` 決定「能否看見所有專案」，**兩個 isActive 都沒有** |
| `users/search.ts` 權限徽章 | 同樣兩個都沒有——已停用的群組仍顯示管理員徽章 |
| `submissions/manage.ts:1012` | 有 `gug.isActive` 缺 `gg.isActive`，且**用 `.first()` 只看第一個群組** |
| `submissions/versions.ts:58` | 同上 |

後兩者除了 `isActive` 還有第二個 bug：使用者可能屬於多個全域群組，
`.first()` 只取第一列，權限若在第二個群組就會被漏判（拒絕本該通過的人）。
已改為 `.all()` + `some()`。

**確認不是錯誤的**：`admin/global-groups.ts` 那四處只查單表沒有 JOIN，
一個 `isActive` 就正確；`admin/users.ts:700` 是管理員查看用的**顯示**清單，
列出停用的群組其實合理——改為多回一個 `groupIsActive` 旗標標示，而非過濾掉。

**守門測試**（`tests/permission-sql-audit.test.ts`）：
掃描全部原始碼，任何「JOIN 兩張表且讀取 `globalPermissions`」的查詢
都必須同時過濾兩個 `isActive`。用「別名綁定到哪張表」判定而非別名拼法——
這個 codebase 至少有三種寫法（`gug`/`gg`、`gu`/`g`、`ug`/`gg`），
我第一版寫死別名就誤報了 12 處**寫得比較嚴格**的查詢。

**未做**：把 153 段收斂進單一模組的機械式重構，以及
「`handlers/`、`router/` 底下禁止出現 `FROM globalusergroups`」那條 grep 守門。
稽核之後判斷收益不如預期——**錯誤集中在「讀 globalPermissions 做授權」這一類**，
守門測試已經涵蓋；其餘多數是群組成員的增刪查，收斂它們是純粹的整潔工作。

---



以下三項皆已讀原始碼確認，非推測。均為 2026-07-17 討論 JWT 認證機制時順帶挖出。


## B. 已裁決的疑問（封存，勿重啟）

### 2026-10-24 ｜ 部署輸出寫 `TURNSTILE_ENABLED ("false")`，為什麼正式環境還要驗證碼？→ KV 設定優先，toml 只是後備

**結論**：正式環境的 Turnstile 是開的，運作正常。

- `getConfigValue` 的查找順序是 **KV（`CONFIG` namespace）→ `wrangler.toml` 的 `[vars]` → 程式內預設值**
  （`backend/src/utils/config.ts` 函式說明「Priority: KV > Environment Variable > Default Value」）
- 2026-10-24 讀正式 KV：`config:turnstile_enabled = true`、`config:turnstile_site_key` 有值、
  `config:turnstile_secret_key` 有值（35 字元）。KV 有值，toml 的 `"false"` 就不會被讀到
- 前端拿到的開關和 site key 也是同一個來源（`backend/src/router/system.ts:93-94` `/system/turnstile-config`），
  所以前後端不會一邊開一邊關
- 這三個值是從管理後台「系統設定 → 安全驗證配置」寫進 KV 的（`frontend/src/config/admin-settings-config.ts:135`）
- 實測：不帶 token 打 `POST /api/auth/reset-password` 回 403 `MISSING_TURNSTILE_TOKEN`

**`wrangler deploy` 顯示的是 toml 的值，不是實際生效的值。** 要知道實際狀態請看管理後台或 KV。
toml 留 `"false"` 是讓本地開發不用設 Turnstile 金鑰。讀取出錯時會退回 `"false"`，這個風險另見 A 區 #016。

---

### 2026-10-23 ｜ 忘記密碼為什麼不直接把密碼換掉？→ 新密碼先「掛著」，第一次用它登入才生效

**背景**：原本的忘記密碼要走三步（email → 收驗證碼回填 → 從 6 個專案裡勾出沒參加過的），
第三步的專案題目最難用。改成一步：輸入 email，新密碼直接寄到信箱，身分驗證交給信箱本身。

**問題**：如果一送出就覆寫 `users.password`，任何知道某位學生 email 的人都能在登入頁
輸入它，讓對方的密碼當場失效。偷不到帳號（登入還要過 2FA），但能拿來惡作劇，
例如上課前把全班密碼都重設掉。

**結論（使用者裁決）**：新舊並存。

- 新密碼的 hash 寫進 `users.pendingPassword`，24 小時後過期
  （`migrations/0013_pending_password.sql`，`handlers/auth/password-reset.ts:50` `requestPasswordReset`）
- 登入時（`router/auth.ts:448`）正式密碼和掛著的新密碼都收：
  - 用新密碼登入 → 它變成正式密碼，`passwordChangedAt` 蓋章、舊 session 全部失效
  - 用舊密碼登入 → 掛著的新密碼作廢（`password-reset.ts:152` `resolvePendingPassword`）
- 自己改密碼（`handlers/auth/login.ts:293`）和管理員重設（`handlers/admin/users.ts:474`）都會清掉掛著的新密碼，
  避免一封舊信事後蓋掉刻意設的新密碼
- 帳號存不存在都回同一句話；PBKDF2 對不存在的帳號也照算，回應時間不洩漏帳號存在

**沒選的做法**：「立刻換掉」最簡單，但只能靠 Turnstile 和寄信頻率限制擋惡作劇。

**遺留**：`password_reset_2fa` 這種信件類型（`queues/types.ts`、`email-consumer.ts`、
`email-templates.ts` 的 `buildPasswordReset2FAEmailContent`）已經沒有程式會送出，
但部署當下佇列裡可能還有舊訊息，所以 consumer 端暫時留著。可在下一輪死碼清理時移除。

---

### 2026-09-07 ｜ 前端的 `rpcClient` 為什麼是 `any`？→ backend router 用了敘述式註冊（原 #011，已修）

**結論**：`rpcClient` 之所以被降級成 `any`，根因不是原註解宣稱的
「`.d.ts` 產出時掉了路由 schema」，而是 **router 用敘述式註冊**。
Hono 的 RPC 型別靠串接時累積在回傳值上，寫成獨立述句
（`app.route('/api/auth', authRouter)`）時 `typeof app` 永遠是
`Hono<Env, BlankSchema, "/">`。22 個 router 共 267 個註冊改成串接式之後，
`hc<AppType>()` 的推導就正常了。

**另外兩層也一併處理**：

1. **回應信封**：`successResponse()` 原本回裸 `Response`，型別在這層被
   吃掉。改成 Hono 官方的
   `interface JsonResponse<T, S> extends Response, TypedResponse<T, S, 'json'>`，
   並移除 192 處會抹掉型別的 `: Promise<Response>` 標註。
2. **handler 資料**：`.first()` / `.all()` 沒帶泛型時每一列都是
   `Record<string, unknown>`。前端真的會讀到的端點都補上了 row 型別。

frontend 的 `any` 從 820 降到 66（backend／shared 早先已是 0），
細節與剩餘清單見 [typing-cleanup.md](typing-cleanup.md)。
過程中照出來的契約落差已修完（原 #013 / #014）。`utils/rpc-client.ts` 的 `ensureApiPrefix` runtime
補丁也隨之刪除——178 個呼叫點都補上 `.api.` 之後，缺前綴會變成編譯錯誤。

**維持這個狀態的前提**：backend 的 router 必須維持串接式註冊。
改回述句式會讓前端整片失去型別，而且**不會有任何編譯錯誤**——
只會安靜地退回 `any`。這一點已寫進 `utils/rpc-client.ts` 的註解。

---

### 2026-09-05 ｜ 進度條為什麼要用 `@property` 註冊 CSS 變數？→ 不註冊就不可能平滑，`transition: all` 是假的

**結論**：`_countdown-button.scss` 開頭那段 `@property --countdown-progress { syntax: '<percentage>' }`
不是裝飾，拿掉填充就會退回「每秒跳一格」。

**理由**：
1. CountdownButton 的填充是 `linear-gradient` 的色停位置。**背景漸層本身不可內插**——
   規格上 gradient 之間可以動畫，但 Chrome 等瀏覽器實際上不支援 `background-image` 的
   漸層過渡。舊版寫的 `transition: all 0.3s`（重構前 `CountdownButton.vue` 的 `.countdown-btn`）
   從來沒有生效過，視覺上一直是跟著 1 秒 tick 跳格。
2. 未註冊的 custom property 在 CSS 眼中只是字串，型別不明 → 不可內插 → 放進
   `transition` 清單會被忽略。
3. 用 `@property` 宣告成 `<percentage>` 之後，變數本身變成可動畫的型別，
   `transition: --countdown-progress 1s linear` 才吃得到；瀏覽器會逐格重算所有
   引用它的宣告（漸層色停、`color-mix` 的比例），填充就連續了。
4. 時長取 1s linear 是為了對齊 1 秒一次的倒數 tick——動畫剛好在下一個 tick 抵達，
   看起來像秒針連續走，而不是走走停停。

**副作用（已知且接受）**：倒數歸零時進度由 100% 退回 0%，同樣吃這條 transition，
會有 1 秒的「排空」動畫。`ProjectDetail` 因為 complete 後立刻重啟倒數所以看不到；
`SystemAdmin`／`TwoFactorStep` 看得到，視覺上像歸位，不修。

**降級**：不支援 `@property` 的舊瀏覽器，變數仍會以字串代入，填充照畫、只是不平滑；
`transition` 清單裡那項被忽略，不會壞版面。

**相關**：同一個檔案用 `color-mix()` 做「進度越高越接近 `--countdown-progress-color`」
的漸變填充，靠的也是同一個變數；專案其他地方（`Dashboard`、`useCoordinatedDrawer`）
早就在用 `color-mix`，相容性不是新引入的顧慮。

---

### 2026-09-04 ｜ 管理員改帳號 Email 時，哪些表要跟著改、哪些不能改？→ 「現在的身分」全改，「當時發生的事」全留

**疑問**：後台加了「變更 Email」功能。schema 對 `users` 沒有任何 foreign key，
email 是**散落在各表的字串**（`sqlite_master` 查無一條 `REFERENCES users`），
所以「改 email」不是改一個欄位，而是要決定 **49 個含 email 的欄位**裡哪些要跟著動。

**結論**：分界線是「這一列在回答**你現在是誰、你現在有什麼**」還是
「這一列在記錄**當時發生過什麼**」。前者全改，後者一律不動。

**要改（24 個一般欄位 + 5 個 JSON 欄位 + 留言內文）**，
清單見 `handlers/admin/users.ts` 的 `EMAIL_REFERENCE_COLUMNS` / `EMAIL_JSON_COLUMNS`。
關鍵幾個與不改就會出事的後果：

| 欄位 | 不改的後果 |
|------|-----------|
| `transactions.userEmail` | 錢包餘額是 `SUM(amount)` 現算的（沒有餘額欄位），不改 = 餘額歸零 |
| `globalusergroups.userEmail` | 全域權限（含 system_admin）整個消失 |
| `usergroups` / `projectviewers` | 專案存取權與分組成員資格消失 |
| `submissions.participationProposal` | JSON 物件的 **key 就是 email**，貢獻度分配對不上人 |
| `stagesettlements.memberPointsDistribution` | 同上，結算分潤查無此人 |
| `notifications.targetUserEmail` | 之後的通知永遠收不到 |

**不改（稽核軌跡）**：`sys_logs`、`eventlogs`（這兩個本來就存 userId，不受影響）、
`globalemaillogs`、`email_idempotency`、`notification_idempotency`、
`notifications.content`／`.metadata`、`transactions.source`／`.metadata`。
它們記的是「當時寄給誰／當時誰做的」，改掉等於竄改稽核記錄。

**額外裁決三則**：

1. **`invitation_codes.targetEmail` 不改。** 邀請碼是註冊「之前」的東西，帳號都存在了，
   那張碼跟這個人已經沒有關係。（另見 A 區 #007：`targetEmail` 目前根本沒被比對。）
2. **留言內文 `comments.content` 要改。** `@mention` 是從內文字串解析的
   （`utils/mention-processor.ts:30` 的 regex），不是從 `mentionedUsers` 渲染。
   不改的話舊 mention 會退化成顯示 email 的 local part。
   改寫用**同一條 regex 比對整個 token 再判等**，不能用字串 replace——
   `@a@b.com` 是 `@a@b.com.tw` 的前綴，直接 replace 會把後者切爛。
3. **JSON 欄位用 SQL `REPLACE()` 是安全的**（不必 read-modify-write）。
   email 在 JSON 裡永遠帶雙引號（陣列元素 `"a@b.c"`、物件 key `"a@b.c":`），
   而 email 不可能含雙引號，所以比對 `"old@x"` 這串**前後引號各擋一邊**：
   前引號擋掉更長的 local part，後引號擋掉更長的網域。已在 116 個帳號的實際
   D1 副本上驗過 55 筆改寫後 JSON 仍可 parse。

**不需要處理的一項**：**既有登入狀態不會斷**。JWT payload 帶的是 `userId`
（`handlers/auth/jwt.ts:13`），auth middleware 每次請求都用 userId 回查
現在的 email（`middleware/auth.ts:76`）。改完不必強制登出，但下次登入要用新 email。

**做法**：全部塞進**一個 `env.DB.batch()`**（D1 的 batch 是一個交易），
`users.userEmail` 排在最後——這樣任何一張表撞到 UNIQUE 約束時整批回滾，
不會出現「login email 改了、關聯資料沒改」的半殘狀態。

**掃描與改寫共用同一份清單**：`EMAIL_REFERENCES` 這個陣列同時餵給
`getUserEmailImpact`（管理員在抽屜裡看到的筆數）與 `changeUserEmail`（實際改寫），
所以**預覽不可能跟實際結果不一致**。測試 `tests/handlers/admin/change-email.test.ts`
第一條就是釘這件事：逐項比對掃描筆數 vs 改寫筆數。

**測試為什麼用真的 SQLite**：`REPLACE()`、`instr()`、UNIQUE 違反、batch 回滾，
regex 驅動的假 D1 一個都表達不出來。改用 `tests/mocks/d1-sqlite.ts`（`node:sqlite`），
schema 從實際的 D1 dump 成 `tests/fixtures/email-cascade-schema.sql`
（base schema 不在 migrations 裡，只存在於資料庫），
用 `pnpm --filter @repo/backend dump:email-cascade-schema` 重新產生。

> 順帶修掉一個地雷：`.gitignore` 的 `*.sql` / `*.sh` 會把這個 fixture 和 dump 腳本
> 一起吃掉——跟當初「migrations 被 `*.sql` 靜靜排除掉」是同一個坑（見 21a57f6）。
> 已加上 `!packages/backend/tests/fixtures/*.sql` 與 `!packages/*/scripts/*.sh`。


### 2026-08-31 ｜ `utils/permissions.ts` 和 `middleware/permissions.ts` 該留哪一套？→ 兩套都留，它們是不同層

**疑問**：兩個檔案對每個角色的定義都不一樣，看起來是同一件事的兩份實作，該合併成一套。

**結論**：不是競爭關係，是**分層**。合併會出事。

**證據**：

`utils/permissions.ts` 的 `PROJECT_PERMISSIONS` 共 24 個權限，
**沒有 `submit`、沒有 `vote`、沒有「發表留言」**。跟 comment 有關的只有兩個：

```
MODERATE_COMMENTS: 'moderate_comments'   ← 管別人的留言
DELETE_ANY_COMMENT: 'delete_any_comment' ← 刪別人的留言
```

全部 24 個都是「你能對別人的東西做什麼」——它是**角色能力表**，
從來不打算回答「學生能不能交作業」。

而交作業／投票實際上怎麼擋？`router/submissions.ts:70` 的註解寫得很清楚：

```
// Check basic project access - handler will verify group membership
checkProjectPermission(..., 'view')
```

router 只擋「進不進得來」，真正的資格（有沒有在分組裡、階段開了沒）由 handler
自己查 `usergroups` 和 stage 狀態。

實際用到的權限字串統計：`'view'` 36 次、`'manage'` 22 次、`'comment'` 2 次，
**`'submit'` 和 `'vote'` 各 0 次**——middleware 白名單裡那兩個是死字彙。

**所以正確的理解是**：

| | 在回答什麼 |
|---|---|
| `middleware/permissions.ts` | 門口的粗略關卡：進不進得來、大概哪一級 |
| `utils/permissions.ts` | 門內的角色能力表：這個身分能行使哪些權力 |
| 交作業／投票資格 | 不歸權限系統管，靠分組成員資格 + 階段狀態 |

**推論**：早先「utils 認為學生連交作業都不行，所以 utils 是壞的」這個判斷是誤讀，
已撤回。utils 的 member 只給 `view_project` 是正確的——在它的字彙裡，交作業不是一種
「權力」。

**但 utils 確實沒寫完**：它宣告的 24 個權限中有 13 個從未發給任何角色，包括
`manage_groups`、`manage_members`、`invite_members`、`delete_project`、
`edit_project_settings`、`create_stages`/`edit_stages`/`delete_stages`、
`reverse_transactions` 等。老師的白名單只有 9 個，`manage_groups` 不在裡面——
所以就算當初改成傳 `'manage_groups'` 給 utils，老師一樣建不了分組。

**待辦（未決）**：那 13 個要一個一個決定發給誰，還是先用一條「老師 = 專案內全部管理權」
的粗規則？目前傾向後者，細分等真有需求再拆。

---

### 2026-08-31 ｜ 五個角色的能力邊界（依使用者裁決）

**背景**：合併權限實作前必須先確定角色語意，否則會在大 diff 裡順手替使用者做產品決策。
以下為 2026-08-31 逐題確認的結果。

| 問題 | 裁決 |
|------|------|
| 系統管理員該有全部權限嗎？ | **純行政**。可開關階段、改設定、看全部、管錢包、刪別人留言；**不能**自己發言、交作業、投票。使用者每次進專案都會切換身分，需要留言時是以老師身分 |
| 建立者跟老師是同一件事嗎？ | 老師可以建立自己的專案，建立者視同該專案的完整權限持有者 |
| 老師能改錢包／發點數嗎？ | 可以，限自己的專案 |
| 觀察者看得到什麼？ | 專案內**全部資訊**，跟老師的差別只在**不能操作** |
| 組長比組員多什麼？ | 依 `utils/permissions.ts` 現有定義（`view_all_submissions`、`invite_members`） |

**實作對照結果**：

- 管理員純行政 → `middleware/permissions.ts:247` 維持 `['manage', 'view']`。
  曾一度依「管理員什麼都有」改為全部通過，確認裁決後**已退回**，行為與原本完全一致，
  只補上說明註解與裁決日期
- 觀察者看全部但不能操作 → 已符合。錢包**寫入**擋 `'manage'`（觀察者被擋），
  **讀取**走 `checkIsTeacherOrAbove`（觀察者通過）
- 老師改錢包 → 已符合，錢包寫入擋 `'manage'`，老師通過
- 前端有三處 `canComment: false, // Admins don't comment` 與此裁決一致，不需更動

**注意**：`utils/permissions.ts:186` 的 `hasProjectPermission` 對 system_admin 是無條件
`return true`。這與「純行政」看似矛盾，但不衝突——utils 的字彙裡沒有 comment/submit/vote，
它回答不了那個問題（見上一條）。

---

### 2026-08-31 ｜ 該不該重構權限層？→ 該，但順序是「先修洞、再補測試、最後才合併」

**疑問**：發現八份實作各自為政後，是否應直接重構成一套。

**結論**：不要直接跳到合併。理由是**失敗方向會反轉**。

現在那些壞掉的路徑是 fail-closed：SQL 對著不存在的欄位查 → 拋錯 → 被 `catch` 吞掉
→ `return false` → 拒絕。壞掉 = 擋住。

合併成一支能跑的實作之後，這些路徑會**開始真的放行**。也就是重構的淨效果是
「一次放寬十幾個授權點」，而當時沒有任何測試能分辨「這是修好了」還是「這開太大了」。

**實證**：2026-08-31 補上多角色測試後，第一次跑就抓到
`projects/manage.ts` 的 `checkProjectAccess` 漏查 `projectviewers`；
而**修正的第一版開太大**（放行了任何 `projectviewers` 列，連沒分組的成員都能讀專案），
也是測試立刻擋下來的。沒有測試的話這兩件事都會靜默上線。

**已完成的順序**：
1. 修安全洞（撤銷失效、壞掉的 SQL、子字串比對）
2. 換 import 修老師的分組權限
3. 刪死碼（5 支查不存在欄位／表的函式）
4. 補多角色測試 fixture ← **合併的前置條件**

**剩下**：第 5 步（71 段 SQL 收斂）見 A 區 #005。

---
### 2026-08-30 ｜ Email 2FA 恢復自動寄信（撤回 2026-07-06 的 SMTP 防禦性調整）

**背景**：commit `0648802`（2026-07-06）把「密碼驗證通過即自動寄出第一封驗證信」
改成使用者手動按鈕觸發，理由是當時 SMTP 會退信、信件常寄不出去，
自動寄信會讓倒數計時在信根本沒送出時就開跑。

**現況**：SMTP 已修好，不再退信。

**裁決**（`packages/backend/src/router/auth.ts` `login-verify-password`）：
**只有「沒有 passkey／TOTP」的使用者**在密碼驗證通過後自動收到驗證信
（產碼、存檔、寄出，回傳 `emailSent: true` 與 `expiresAt`，前端直接進入倒數）。
寄送失敗對這類使用者是致命的（email 是他唯一的第二因素），維持回 500 `EMAIL_ERROR`。

**已啟用 passkey／TOTP 的使用者不寄信**，`preferredMethod` 維持 passkey > totp > email。
理由：他們登入時根本不會用到那封信，每次登入都寄等於製造垃圾信與無謂的 SMTP 負載。
email 仍留在 `availableMethods` 當備援分頁，但那條路徑的第一封信只在使用者
主動按「寄發密碼驗證信」時才寄（走 `resend-2fa`）。

**曾經考慮過並否決**：把 email 設成所有人的預設分頁。預設分頁要能直接輸入，
信就得先寄出去 —— 代價是 TOTP／passkey 使用者每次登入都收信，不划算。

**順帶修正**：忘記密碼流程的 step 1 本來就會寄碼，但 `ForgotPasswordForm.vue`
沒有把寄送時間傳給 `TwoFactorStep`，導致畫面顯示「請點擊下方按鈕寄信」的手動按鈕，
與實際狀態不符。已補上 `lastEmailSentAt`。

### 2026-08-30 ｜ Email 2FA 驗證碼改為 6 位純數字後，後端如何分辨 email OTP 與 TOTP？→ 由前端明示 `method` 欄位

**背景**：Email 2FA 原本是 12 碼（A-Z 去除 I/O，加 @#!，格式 XXXX-XXXX-XXXX），
與驗證器的 6 位數字明顯不同，因此
`packages/backend/src/router/auth.ts` 的 `login-verify-2fa` **靠碼的長相分流**：
6 位數字 → TOTP、8 碼 → 備用碼、其餘（12 碼）→ email OTP。

**問題**：把 email 碼改成 6 位數字後，兩者長相完全一樣，格式分流失效。
對「已啟用 TOTP 但選擇改收 email 驗證信」的使用者（email 是全域 fallback），
6 位數字會被誤判成 TOTP，走錯驗證路徑而必定失敗。

**裁決**：請求體新增 `method: 'email' | 'totp'`（`packages/shared/src/schemas/auth.ts`
`LoginVerify2FARequestSchema`），前端 `TwoFactorStep.vue` 依當前分頁送出；
後端優先依 `method` 分流，`method` 缺席時才退回舊的格式判斷（相容尚未更新的前端）。
8 碼備用碼不受影響，一律走 TOTP 路徑。

**為何不用「先試 TOTP、失敗再試 email」**：兩條路徑各自有嘗試次數與漸進式鎖定
（`check2FAFailureAndLock`），互試會讓一次輸入吃掉兩邊的失敗額度，鎖定行為變得不可預期。

**熵的取捨**：6 位數字約 19.9 bits，遠低於原本的約 57 bits。安全性改由周邊控制承擔——
10 分鐘有效期、單碼 3 次嘗試上限、漸進式帳號鎖定。此為與驗證器體驗一致的刻意取捨。
（注意：A 區 #001 指出漸進式鎖定目前並未真正生效，該項修好前這裡的防護是打折的。）

### 2026-07-17 ｜「用 KV 快取取代 D1 查詢會不會更快？」→ 會，但代價打在要害上。目前無必要

**背景**：`middleware/auth.ts` 每個請求查 D1 兩次（`users.status` + 全域權限），
直覺上像是可以用 KV（edge-cached，個位數毫秒）取代。

**KV 確實比較快**：KV 熱資料是 edge-cached；D1 非邊緣複製，有單一 primary location，
遠端 region 讀取需跨洲 round-trip。**效能差距是真實的。**

**但 KV 是最終一致的**（寫入最多 60 秒才全球傳播），而那行 D1 查詢的存在意義，
`middleware/auth.ts:78` 註解寫得很清楚：`// 3. Check user status in database (real-time disabling)`。
把 status 搬進 KV = 管理員停用帳號後對方仍可用最多 60 秒 —— **為了省幾十毫秒，
把「即時停權」換成「大概一分鐘內」，而那正是這行程式碼唯一的功能。**

這與 CacheService 的困境**是同一個形狀**：快取層贏效能、輸撤銷能力，而撤銷正是我們要的。

**裁決**：目前無必要，且**沒有任何實測數據支撐「D1 太慢」這個前提** ——
D1 的 primary 位置、實際 p50/p99、使用者地理分布都未知。
為了未證實的效能問題去換掉正在運作的安全機制，順序是反的。

**若日後真的量到慢**：正解不是 KV，而是 **D1 Read Replication（Sessions API）** ——
Cloudflare 官方機制，讀取走就近複本且保有一致性保證，不必犧牲即時停權。

---

### 2026-07-17 ｜「GAS CacheService（server-side session）是否比 JWT 安全？」→ 否

**技術上不可行**：CacheService 是 Google Apps Script runtime 專屬 API，CF Worker 呼叫不到。
目前開發版本是 `scoringSystem-cf/`。

**這不是新方案，是我們已經遷移離開的舊方案**：舊 GAS 版本本來就用 CacheService 做 session
（`GAS/scripts/auth.js`，token 是 `sess-` 前綴的隨機 UUID，PropertiesService 僅 fallback）。

> **易誤讀，特此澄清**：GAS 版**有**用 CacheService，而且它是 session 的**主要儲存**
> （`auth.js` 的 83、175、278、306 行），這部分實作正常。
> 形同虛設的是**記憶體 Map** —— `auth.js:7` 的 `sessionCache` 與 `database.js:377` 的 `dataCache`。
> GAS 每個請求都是全新 instance，module-level 變數不跨請求存活，這兩層永遠是空的。
> 所以 GAS 的問題不是「沒用 CacheService」，而是「在 CacheService 前面疊了一層永不命中的假快取」。
> （同一個原因也導致登入速率限制被移除，見 `plan/GAS/propertiesService.md`。）

**GAS 為何非用 CacheService 不可 —— 是效能，不是安全**：GAS 的「查庫」是讀 Google Sheets。
`GAS/scripts/database.js:376` 的 `readGlobalData()` 為了驗一個 session，
會 `readFullSheet()` **整整五張表**（Projects / Users / SystemConfigs / InvitationCodes / GlobalGroups），
無 WHERE、無索引、純全表掃描。Sheets 單次讀取動輒數百毫秒到數秒 ——
每請求這樣搞不可能。**CacheService 是救命稻草，不是安全設計。**

**它拿不到 server-side session 唯一值錢的優勢**：server-side session 勝過 JWT 的地方只有
**可撤銷性**，而 CacheService **不支援 key 列舉**，做不到「撤銷某使用者的所有 session」——
`GAS/scripts/password_reset.js:337-347` 的註解就是當初想做卻放棄的現場證據。
等於付了 server-side session 的成本，卻沒拿到它唯一的好處。

**其他面向是平手——此處最容易誤判**：
- opaque session ID 存 sessionStorage，跟 JWT 存 sessionStorage，**XSS 竊取難度完全相同**。
  攻擊者不需要看懂 token，拿去用就行；session ID 不會因為是隨機字串就比較難偷。
- 真正決定防竊的是 **token 存在哪裡**（httpOnly cookie），這與 session/JWT 的選擇**正交**。
  可以把 JWT 放進 httpOnly cookie，也可以把 session ID 丟在 localStorage 裸奔（GAS 版就是後者）。
- GAS 版反而更差：session ID 是 `Math.random()` 產的 UUID，**無簽章**；JWT 至少有 HMAC，偽造不了。

**CF 版在架構上確實已比 GAS 版安全**：
| 面向 | GAS 版 | CF 版 |
|------|--------|-------|
| 密碼雜湊 | SHA-256 迭代 10 輪 | PBKDF2-SHA256 100,000 輪 |
| Token | 無簽章隨機 UUID | HS256 簽章 JWT |
| 前端儲存 | localStorage | sessionStorage |
| Rate limit | **不可能**（每請求新實例，`auth.js:7` 的 `Map` 形同虛設） | 可跨請求共享 |
| 威脅偵測 | 無 | Queue 非同步分析（分散式攻擊、地理／裝置異常） |
| Turnstile | 無 | 有（目前 `TURNSTILE_ENABLED = "false"`） |

**關鍵架構差異：D1 不是 JWT 的驗證機制**（此點易誤解，且是 #002 成本估算的基礎）：

JWT 是**自我驗證**的 —— HMAC 簽章 + exp，純運算，`verifyToken()` 不碰資料庫。
D1 是在驗證**通過之後**才登場，做兩件**補充**的事：即時停權檢查、權限查詢。
GAS 剛好相反：`sess-xxxx` 那個 UUID **本身沒有任何意義**，純粹是一把查表的鑰匙。

| | GAS | CF |
|---|---|---|
| Token 效力來源 | 查得到 CacheService 才有效 | **簽章本身即有效** |
| 儲存層掛掉 | token 全部失效 | token 仍有效，只是暫時無法服務 |
| 儲存層角色 | **唯一真相**（必需） | **補充檢查**（可選） |

正因為 D1 這層是「可選的補充」而非「必需的真相」，才能用極低成本加強它。

**結論**：要補撤銷能力，做 #002 的 token version 即可 —— 只是在那個**本來就在跑**的 `SELECT`
上多帶一個欄位比對，不多一次 round-trip。既保留 JWT 自我驗證的韌性，又補上撤銷能力，
這是 GAS 架構下拿不到的組合。不需要放棄 JWT，更不需要繞回 GAS。

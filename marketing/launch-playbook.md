# MarginSeed — 0 成本冷启动与首月出单推广剧本

> 严格执行 **“真工具 + 90/10 干货社区渗透 + 中小跨境博主 30% 持续分佣”**，零广告费验证美金付费意愿。

---

## 一、Chrome Web Store ASO 提审文案（一次过审版）

- **标题（Title）**：`MarginSeed: Profit Calculator & Sample CRM for TikTok Shop`
- **短描述（Short Description，≤132 字符）**：`Calculate true TikTok Shop US/UK net profit, GMV Max break-even ROI, Settlement XLSX X-Ray & 14-day Creator Sample CRM (Zero-Ban).`
- **单用途声明（Single Purpose Statement）**：
  > MarginSeed helps TikTok Shop US & UK sellers calculate true per-SKU net profit from local Settlement spreadsheets and track free creator sample deadlines inside the Chrome Side Panel.
- **权限说明（Permission Justifications）**：
  - `sidePanel`: Renders the persistent profit guard and creator sample tracker beside TikTok Seller Center without closing when clicking the page.
  - `storage`: Persists the seller's SKU COGS library, creator sample pipeline, and settings locally in the browser.
  - `activeTab`: Reads visible product price or creator metrics strictly when the user clicks "Scan Tab".
  - `host_permissions` (`seller-us/uk`, `affiliate-us`): Enables read-only scanning on TikTok Seller Center & Affiliate Center pages only. Zero automated clicking or messaging.

---

## 二、Reddit 90/10 首波验证贴（`r/TikTokShop` / `r/TikTokShopForBrands`）

### 帖子标题（高共鸣痛点型）
> **I dissected 30 days of TikTok Shop settlement sheets + free sample losses and found why 3x GMV Max ROAS was still losing money (free local calculator inside)**

### 帖子正文框架（英文直接可用）
> Sharing a painful lesson from auditing TikTok Shop US/UK unit economics this month:
>
> 1. **The Referral Fee Base Trap:** TikTok charges 6% (US) / 9% (UK) on *item price + buyer shipping + platform subsidy*, not just your net product price.
> 2. **GMV Max Double-Dipping:** When GMV Max claims credit for affiliate orders, you pay BOTH ad spend AND 15–25% creator commission. Your real target needs to be based on *Affiliate-Inclusive ROI* = `GMV / (Ad Spend + Affiliate Cost)`, not front-end Ad ROAS.
> 3. **Unallocated Free Sample Write-Offs:** If 65% of creators ghost your free sample ($10–$18 COGS + shipping each), and your finance sheet never deducts sample spend per SKU, a "profitable" product can quietly bleed hundreds per month.
> 4. **The 14-Day SPR Lever:** Instead of spamming 1,000 automated DMs (and risking shop flags), simply nudging delivered creators at Day 7 (with 3 hook ideas) and Day 12 (gentle reminder that missing 14 days hurts their TikTok Sample Post Rate / SPR) lifted our posting rate dramatically.
>
> Because I got tired of paying $199/mo for bloated outreach bots or wrangling multi-sheet settlement Excel files by hand, I built a **100% browser-local free web calculator + Settlement XLSX X-Ray** (nothing uploads to any server, zero OAuth required):
>
> 👉 `[Your Cloudflare Pages URL]`
>
> Happy to run the break-even GMV Max math on anyone's SKU if you drop your price / COGS / commission % in the comments!

---

## 三、中小 TikTok Shop 教学 YouTuber 联盟合作私信模板（5k–50k 粉丝）

> **Subject:** 30% recurring affiliate + free Pro tool for your TikTok Shop audience (Zero-Ban Sample CRM)
>
> Hey [Creator Name],
>
> Loved your recent breakdown on [specific video topic — e.g. GMV Max margins / handling free sample ghosting].
>
> Most of your viewers are smaller US/UK sellers who can't justify $199–$599/mo for Cruva or Euka, and hate risking bans with auto-DM spam bots.
>
> I built **MarginSeed** — a $29/mo Chrome Side Panel that sits right inside TikTok Seller Center:
> - Reverse-engineers **GMV Max Break-Even ROI** & max safe affiliate commission %
> - X-Rays official **Settlement XLSX reports** locally in 3 seconds to spot bleeding SKUs
> - Tracks **14-day creator sample deadlines** & true Sample-Adjusted Creator Net Profit (100% zero-ban)
>
> Would love to send you a **free lifetime Pro account** + a **30% recurring affiliate link** via Creem/Paddle if you ever feature it in a "Must-Have TikTok Shop Seller Tools" video.
>
> Want me to send over a 45-second Loom demo?
>
> Best,
> [Your Name]

---

## 四、5 天 0 成本卖前验证执行表（先验需求，再写支付）

| 天数 | 执行动作 | 产出/检查点 |
| :--- | :--- | :--- |
| **Day 1（上线）** | 推 GitHub → 绑定 **Cloudflare Pages**（Root 留空、Build `npm run build:web`、Output `apps/web/dist`）→ 绑定 1 个免费 **`WAITLIST_KV`**（+ 可选 Webhook 实时提醒），测通自己提交 1 个邮箱能在 KV 看到记录。 | 拿到公开 HTTPS 链接（如 `https://marginseed.pages.dev`），确认计算器、Demo 结算表和留资框全绿。 |
| **Day 2（Reddit 第 1 枪）** | 在 `r/TikTokShop` 发上方“GMV Max 3x ROAS 为何仍亏钱”实操拆解帖，评论区主动帮 3–5 位留言卖家手算他们的 SKU 盈亏平衡点。 | 观察点赞、评论互动、以及是否有人追问插件/留资。 |
| **Day 3（Reddit 第 2 枪 + 社区渗透）** | 在 `r/TikTokShopForBrands` 或 `r/TiktokShopGrowthTips` 换“**65% 达人白嫖免费样品 + 官方 14 天 SPR 追稿法**”角度发干货帖；同时去近 7 天吐槽“losing money / creators ghosting / Cruva too expensive”的旧帖下写 90/10 干货回复。 | 收集真实卖家原话与高频痛点（自动沉淀在 `WAITLIST_KV` 的 `top_pain` 字段里）。 |
| **Day 4（30 秒强反差录屏）** | 录 2 条 30 秒无废话对比屏发 TikTok / X / YouTube Shorts：<br>• Hook 1: *"Why a 3x GMV Max ROAS on TikTok Shop can still lose -$1.99/order (watch this 10-sec math)"*<br>• Hook 2: *"Stop paying $199/mo for spammy TikTok outreach bots — track 14-day sample ghosting inside Seller Center"* | 把免费网页链接挂在简介或首条评论。 |
| **Day 5（冷酷复盘 & Go/No-Go 决策）** | 打开 Cloudflare KV 统计 5 天真实留资人数与评论区意向，按下方红线拍板： | 决定是否投入开发 `apps/api` 收费版！ |

### Go / No-Go 判停红线（防闭门造车）
- **🟢 GO（立刻开发支付 + 云同步，开卖 $29/月 & $99 早鸟）**：5 天内拿到 **≥15 个真实卖家留资邮箱**，或有 **≥3 位卖家主动私信/评论问怎么买或想要插件测试包**。
- **🟡 PIVOT（微调定位再测 3 天）**：帖子浏览高、点赞多但留资 <5 个 → 看评论区大家最在意哪个单点（比如只要“结算表利润透视”或只要“14 天防白嫖”），把网页 Hero 改成单点痛点重测一次。
- **🔴 STOP / SWITCH（零沉没成本止损）**：3 篇深度帖 + 2 条短视频均无自然互动与留资 → 说明该切入点获客摩擦过大，立刻停止投入，把精力切到验证信号更强的项目。

---

## 五、Day 3–4 可直接复制使用的英文实战文案

### 1. Day 3 Reddit 第 2 枪（`r/TikTokShopForBrands` — 免费样品防白嫖角度）
- **Title**：`How we stopped wasting 65% of our TikTok Shop free sample budget without paying $199/mo for spammy outreach bots`
- **Body**：
  > A few months ago we shipped 80+ free samples and barely 30% of creators posted. Paying $199–$599/mo for mass-DM automation bots wasn't worth it (and creators ignore generic bot spam anyway).
  >
  > Three dead-simple rules fixed our Sample Post Rate (SPR):
  > 1. **Calculate Break-Even Units BEFORE approving**: If your sample COGS + shipping is $14.50 and your post-commission margin is $4.80/unit, a creator has to sell **4 units** just to break even on the sample. Never auto-approve low-SPR (<35%) or repeat-request accounts on expensive bundles.
  > 2. **Run a strict 3-touch 14-day clock (no spam)**:
  >    - *Day 1 after delivery*: 2-line friendly check-in making sure it arrived intact.
  >    - *Day 7*: Send 3 proven 3-second TikTok hooks (removes creator writer's block — biggest posting lift).
  >    - *Day 12*: Gentle heads-up that TikTok's 14-day sample window affects their official **Sample Post Rate (SPR)** and future sample eligibility (plus remind them they can tap "Request 7-day extension").
  > 3. **Rank creators by True Net Profit, not GMV**: Deduct sample COGS + shipping + flat retainer + returns + commission. Half of our "top GMV" creators on low-ticket items were actually break-even or negative.
  >
  > I turned this workflow + a local GMV Max / Settlement XLSX profit X-Ray into a free browser-local tool (no OAuth, zero auto-DM ban risk): `[Your Cloudflare Pages URL]`
  >
  > Curious how everyone else here tracks delivered samples past 30+ creators without losing their mind in Google Sheets?

### 2. Reddit 评论区 90/10 精准回复模板（专门回复喊亏钱 / 吐槽结算表 / 吐槽达人失联的帖）
> Quick math check that helped us stop bleeding on GMV Max: TikTok's 6% US (9% UK) referral fee is calculated on `item price + buyer shipping + platform subsidy`, and when GMV Max attributes affiliate orders you're effectively paying BOTH ad spend + 15–25% commission. Reverse-engineer your minimum target using `GMV / (Ad Spend + Affiliate Cost)` instead of front-end ROAS — and make sure you're checking the raw Settlement Excel (`Finances > Statements`), not the main dashboard.
>
> *(I threw together a free browser-local calculator + Settlement XLSX X-Ray for my own shop if you want to test your SKU numbers without sharing data/OAuth: `[Your URL]`)*

### 3. Day 4 两条 30 秒对比录屏脚本（TikTok / Shorts / X）
- **视频 A（打爆 GMV Max 亏损痛点）**：
  - `0–3s Hook`（展示 Demo 红色亏损卡片 `-$1.99/unit`）：*"If your TikTok Shop GMV Max shows 3x ROAS, you might STILL be losing $1.99 on every single order."*
  - `3–15s 拆账`（切到网页计算器 + 结算表瀑布图）：*"Add 6% referral fee, 25% creator commission, $4.28 FBT, returns, and ghosted free samples — watch $5,180 GMV drop down to -$68 on this best-selling SKU."*
  - `15–30s CTA`（展示免费工具地址）：*"I made this 100% local Settlement X-Ray & GMV Max break-even calculator free — no login, nothing leaves your browser. Link in bio."*
- **视频 B（打爆 $199/月 达人软件太贵 + 怕封店）**：
  - `0–3s Hook`（展示 `Samples` 14 天倒计时雷达 + `$40.75 At Risk`）：*"Stop paying $199/mo for TikTok outreach bots that risk getting your shop flagged."*
  - `3–20s 演示`（点 `Draft Follow-Up DM` → Day 12 SPR 话术 → `Copy DM`）：*"Track every creator's 14-day TikTok SPR clock right inside your Chrome Side Panel, see how many units they need to break even before you approve a sample, and copy human-sounding Day-12 nudges in 1 click."*
  - `20–30s CTA`：*"Try the free web profit guard & grab Founding Seller access at the link in bio."*

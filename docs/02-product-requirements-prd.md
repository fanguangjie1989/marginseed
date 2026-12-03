# 产品需求规格说明书（PRD）与 MVP 范围规划

> **项目暂定名**：**MarginSeed**（备选：`SeedLedger`、`NetSeed`；严格避开“TikTok”商标前缀）  
> **副标题 / ASO 定位**：*MarginSeed: Real Profit Calculator & Creator Sample CRM for TikTok Shop*  
> **关联文档**：竞品与市场深度调研见 [01-competitor-market-analysis.md](./01-competitor-market-analysis.md)  
> **版本规划**：`v0.1 MVP`（10–14 天单人上线验证） → `v1.0 商业闭环` → `v1.5 Web SaaS 协同扩展`

---

## 一、产品核心价值主张（一句话说透）

> **让欧美 TikTok Shop 中小卖家在“发样前防亏、发样后防白嫖、结算后看清真实净利”——无需冒封号风险、无需付 $199/月重软件、无需在 5 张混乱 Excel 间来回复制粘贴。**

### 三个不可替代的产品支柱
1. **利润防亏仪（Profit & GMV Max Margin Guard）**：把平台佣金、达人抽成、FBT/物流、退货损益、GMV Max 广告重叠和免费寄样损耗全部算透，一键反推 **最高安全达人佣金** 与 **GMV Max 最低保本 ROI**。
2. **官方结算表一键透视（Settlement X-Ray）**：直接拖入 TikTok Seller Center 导出的官方多 Sheet 结算报表（`.xlsx`/`.csv`），自动叠加持久化的 SKU 采购成本（COGS）与 CRM 寄样成本，3 秒生成 **真实净利瀑布图** 与 **亏损 SKU 警报**。
3. **达人样品防白嫖轻 CRM（Sample Pipeline & 14-Day Ghosting Radar）**：常驻 Seller Center / Affiliate Center 右侧边栏，审批样品前即时提示“需带货几单回本 + 白嫖风险评级”；签收后自动启动 **官方 14 天出片倒计时**，配合 **人工一键确认制 AI 催稿草稿（0 封号风险）**，最终按 **真实净利（而非虚假 GMV）** 评估每个达人的 ROI 并沉淀黑名单。

---

## 二、目标用户画像（ICP）与核心使用场景（JTBD）

| 用户画像 | 典型特征 | 当前痛苦工作流 | 核心诉求（Jobs-to-be-Done） | 付费能力 |
| :--- | :--- | :--- | :--- | :--- |
| **ICP-1：单人/小团队 TikTok Shop 卖家**（核心起步人群） | 美区/英区月销 $5k–$50k；1–2 人兼管运营、发样与算账；月寄样 20–100 个 | 用免费网页算大概毛利；用 Google Sheet 记样品，忙起来忘催稿；月底看银行入账才发现白忙一场 | “在我点 Approve 给达人发样前告诉我划不划算；自动提醒我今天该催哪几个快满 14 天的达人；月底拖一下结算表告诉我到底赚没赚钱。” | **$29/月**（或 $99 早鸟买断） |
| **ICP-2：精益 DTC 品牌电商负责人** | Shopify + TikTok Shop 双渠道，月销 $50k–$200k；开着 GMV Max 广告 + 100–300 个活跃达人 | 嫌 Cruva/Euka ($199–$599/月) 贵且怕群发封店；Kixmon 能看账但管不了达人样品和催稿 | “识别 GMV Max 到底是在赚钱还是在给自然单/达人单重复花钱；找出只薅样品不产出的黑名单达人，把高佣金留给真正带来净利的头部达人。” | **$59/月** |
| **ICP-3：TikTok Shop 兼职 VA / 精品代运营（TAP/TSP）** | 1 名运营或 VA 同时帮 3–10 家中小店铺管理样品审批、催稿和周报 | 每天在不同店铺后台与多份表格间切屏，向老板汇报时只能报 GMV 没法证明真实 ROI | “一个插件切换多店铺看板，一键导出干净的达人样品 ROI 与周净利报表发给客户。” | **$59–$99/月** |

---

## 三、端到端核心业务闭环（User Journey）

```mermaid
flowchart TD
    S0["1. 初始化店铺成本底座\n选择站点 (US 6% / UK 9%)\n导入或录入 SKU 列表 (售价 / COGS / 履约方式)"]
    S1["2. 选品与定价防亏试算\n计算单单净利、最高安全达人佣金上限\n反推 GMV Max 最低保本 ROI (含达人重叠)"]
    S2["3. 审批样品前 Go/No-Go 体检\n在 Seller Center 样品页打开侧边栏\n抓取或导入样品申请表 (SPR / L30D GMV / 重复申领)\n自动计算: 发此样品需卖出 N 单才回本 + 风险等级"]
    S3["4. 达人样品看板与 14 天倒计时\n流转: 待审 → 已发样 → 已签收(启动14天倒计时) → 已出片 / 逾期白嫖\n自动标红: 距14天截止<=72h & 已逾期未出片"]
    S4["5. 合规 AI 催稿副驾驶 (0 封号)\n按阶段一键生成个性化英文跟进/催稿话术\n(Day 1 开箱确认 / Day 7 给拍摄Hook / Day 12 SPR警告)\n人工一键复制并手动发送"]
    S5["6. 官方结算表一键透视 & 真实 ROI 归因\n拖入 TikTok 官方 Settlement XLSX/CSV\n自动扣减平台费/佣金/FBT/退货费 + SKU COGS + 寄样损耗\n输出: 店铺真实净利瀑布图 + SKU盈亏榜 + 达人净利ROI榜(拉黑水军)"]

    S0 --> S1 --> S2 --> S3 --> S4 --> S5
    S5 -- "反哺审批阈值与达人黑名单" --> S2
```

---

## 四、功能需求详细规格（按模块与优先级拆分）

采用 **MoSCoW 优先级** 严格控制 MVP 范围，确保单人 **10–14 天** 交付可上线、可收费的高完成度 `v0.1`：
- **P0（v0.1 MVP 必做）**：构成完整“算利润 + 透视结算表 + 管样品 14 天防白嫖 + 合规话术”闭环，100% 本地可用且免费体验丝滑。
- **P1（v1.0 商业化上线）**：Supabase 云端同步、Creem/Paddle 订阅付费墙、Cloudflare Workers AI 代理、免费 SEO 网页计算器。
- **P2（v1.5 Web SaaS 扩规模）**：配套 Web 控制台、多店铺 + VA 团队席位、TikTok Shop Partner API 可选自动同步。

---

### 模块 1：利润防亏仪 & GMV Max 盈亏平衡反推（Tab 1: `Profit Guard`）

| 编号 | 功能点 | 优先级 | 详细需求与业务规则 |
| :--- | :--- | :---: | :--- |
| **F1.1** | **US / UK 站点与费率预设** | **P0** | 一键切换 `US`（默认 6% 平台佣金、支持 5% 特定类目 / 3% 新店首月）、`UK`（默认 9% 佣金 + VAT 开关），支持手动覆写自定义费率。 |
| **F1.2** | **全链路单品利润计算器** | **P0** | 输入项：零售价 $P$、卖家优惠券 $D_s$、买家实付运费 $S_b$、采购成本 $\text{COGS}$、头程/包材 $C_{pkg}$、履约运费 $C_{ship}$（支持预设 FBT $4.28+ 或自定义 3PL）、达人佣金率 $r_{aff}$、预估退货率 $r_{ret}$、预估样品损耗摊销（自动读取 CRM 或手动填每 N 单摊 1 个样品）。<br>**核心公式**：<br>• 平台佣金基数 $B = \max(0, P - D_s + S_b)$（若含平台券可按实收勾选）<br>• 平台佣金 $F_{ref} = B \times r_{ref}$<br>• 达人佣金 $F_{aff} = (P - D_s) \times r_{aff}$<br>• 单单退货损耗 $L_{ret} = r_{ret} \times (C_{ship} + C_{ret\_ship} + \min(5.00, 0.2 \times F_{ref}) + \text{COGS} \times r_{unsellable})$<br>• **单单贡献净利（广告前）** $M_{pre} = (P - D_s + S_b) - \text{COGS} - C_{pkg} - C_{ship} - F_{ref} - F_{aff} - L_{ret} - C_{sample\_unit}$ |
| **F1.3** | **安全佣金红线反推（Max Safe Commission）** | **P0** | 根据卖家设定的“目标最低净利率”（默认 15%），实时输出 **最大安全达人佣金上限**；当前输入佣金超过盈亏平衡线时，卡片直接变红预警。 |
| **F1.4** | **GMV Max 防双杀 ROI 反推器** | **P0** | 针对 2026 年最大痛点 **GMV Max 广告归因重叠**，输入预计达人单占比与广告花费占比，输出两项关键指标：<br>• **纯广告保本 ROAS**：$\text{BE\_ROAS} = \frac{P - D_s}{M_{pre}}$<br>• **达人+广告综合保本 ROI（对齐官方 Affiliate Cost Optimization 口径）**：$\text{BE\_Blended\_ROI} = \frac{P - D_s}{M_{before\_aff\_ad}}$，并给出“建议填入 GMV Max 后台的安全 Target ROI 区间”（附防算法跑不动提示）。 |
| **F1.5** | **SKU 成本库（持久化管理）** | **P0** | 支持保存店铺所有 SKU（`sku_id`、`product_name`、`retail_price`、`cogs`、`packaging_cost`、`shipping_cost`、`default_commission_pct`），支持 CSV 批量导入导出；被“结算表透视”与“样品审批计算”自动复用。 |
| **F1.6** | **Seller Center 页面自动读数** | **P0** | 在商品管理页/联盟计划页点击“Scan Page”，自动识别当前页面商品名称、价格、默认佣金率并填入计算器，免手动敲字。 |

---

### 模块 2：官方结算表一键透视（Tab 2: `Settlement X-Ray`）

| 编号 | 功能点 | 优先级 | 详细需求与业务规则 |
| :--- | :--- | :---: | :--- |
| **F2.1** | **官方 Settlement XLSX / CSV 本地解析器** | **P0** | 前端集成 SheetJS (`xlsx`) + `papaparse`，支持拖拽上传 TikTok Seller Center（`Finances > Statements / Payouts`）导出的 `.xlsx`（多 Sheet 自动定位 *Order Details* / *Adjustments*）或 `.csv` 文件；**100% 本地解析，隐私不出浏览器**。 |
| **F2.2** | **智能字段模糊匹配 + 手动列映射兜底** | **P0** | TikTok 不同地区/版本导出列名略有差异（如 `Referral fee` / `Platform commission`、`Affiliate commission` / `Creator commission`、`Shipping fee`、`Shipping subsidy`、`Refund administration fee`、`Order/adjustment ID`、`SKU ID`）。内置 US/UK 常用列名映射字典，若遇未识别列则弹出极简可视化列映射确认框并记住用户偏好。 |
| **F2.3** | **真实净利瀑布图（Profit Waterfall）** | **P0** | 严格尊重报表正负号规则，自动串联 **CRM 同期已发样品总成本** 与 **手动/导入 GMV Max 广告总花费**，一屏展示：<br>`总营收 (GMV) → 退款/取消 → 平台佣金 → 达人佣金 → 物流与补贴净额 → 退货管理费与调整项 → 银行实收 (Net Settlement) → 减去 SKU COGS → 减去 GMV Max 广告费 → 减去 CRM 样品损耗 = 真实净利润 & 真实净利率`。 |
| **F2.4** | **SKU 真实盈亏排行榜（抓出“爆单亏钱货”）** | **P0** | 按 SKU 汇总销量、GMV、平台+达人总扣点、退货率、关联样品损耗、净利额与净利率；高亮标红 **“高 GMV 但负净利（Bleeding SKU）”**，缺 COGS 的 SKU 支持在表格内行内补填并实时重算。 |
| **F2.5** | **内置一键 Demo 体验数据** | **P0** | 像我们此前做插件验证过的最佳实践，内置 1 套逼真的美区 30 天店铺模拟结算数据 + 18 个达人样品样本，新用户零上传 1 秒看懂全套价值。 |
| **F2.6** | **财务报表导出（CSV / Markdown / 会计简报）** | **P0** | 一键导出清洗后的 P&L 汇总 CSV、SKU 盈亏明细 CSV 及适合发给老板/会计的 Markdown/PDF 利润简报。 |
| **F2.7** | **多周期历史账期对比（月度/周度趋势）** | **P1** | 将多份历史结算表解析汇总结果存入云端，展示净利率、广告占比、样品损耗率随时间的变化曲线。 |

---

### 模块 3：达人样品防白嫖轻 CRM（Tab 3: `Sample CRM`）

| 编号 | 功能点 | 优先级 | 详细需求与业务规则 |
| :--- | :--- | :---: | :--- |
| **F3.1** | **双通道零阻力录入（页面一键抓取 + 官方 CSV 导入）** | **P0** | 1. **页面一键入库**：在 `Affiliate Center > Sample Requests` 或达人详情页，侧边栏一键捕获当前达人（`@handle`、粉丝数、L30D GMV、SPR 出片率、申请 SKU、重复申领标记）。<br>2. **官方 CSV 批量导入**：直接拖入 TikTok 后台 `Affiliate CRM > Sample Requests > Export CSV`，自动去重合并并更新物流/审批状态（支持解析标准字段：`Request ID`, `Creator Username`, `Follower Count`, `L30D GMV`, `Sample Post Rate`, `Product/SKU`, `Status`, `Repeat Request`）。 |
| **F3.2** | **审批前“Go / No-Go”防白嫖评分卡** | **P0** | 选中任意待审达人或批量导入列表后，自动计算两项审批决策指标：<br>• **样品回本所需单量（Break-even Units）**：$\lceil (\text{Sample COGS} + \text{Sample Ship}) / \text{单单广告前净利} \rceil$<br>• **防白嫖综合评级（A 建议秒批 / B 谨慎试样 / C 高风险拒批）**：综合判定 `SPR 出片率`（<30% 红牌警告）、`L30D GMV`、`是否重复申领（Repeat Request）`、`是否在店铺黑名单中`。 |
| **F3.3** | **6 阶段样品全生命周期看板** | **P0** | 轻量状态机：`Pending（待审核）` → `Approved（待发货）` → `Shipped（运输中）` → `Delivered（已签收·倒计时中）` → `Posted（已出片·归因中）` / `Ghosted（逾期失联）`（另含 `Rejected`）。支持按状态、SKU、风险等级快速筛选。 |
| **F3.4** | **官方 14 天出片倒计时雷达（Accountability Clock）** | **P0** | 记录 `delivered_at` 后自动生成 **14 天履约截止日**（支持一键勾选“达人已申请 +7 天官方延期”顺延至 21 天），顶部固定 3 张警报计数卡：<br>• 🔴 **Overdue / Ghosted（已超 14 天未发片）**<br>• 🟠 **Urgent（距 14 天截止 ≤ 72 小时）**<br>• 🟡 **Day 1–7 Warmup（刚签收待破冰/给脚本）**<br>并展示当前处于风险中的 **在途/逾期样品总现金金额（$ At Risk）**！ |
| **F3.5** | **达人真实净利 ROI 排行与黑名单（Sample-Adjusted ROI）** | **P0** | 为已出片达人记录视频链接、出单数/GMV（或通过联盟订单 CSV 一键匹配），自动算出：<br>• **达人总投入** = 样品 COGS + 寄样运费 + 固定坑位费（Flat Fee，默认 $0）<br>• **达人真实净利** = 归因订单贡献净利（扣平台费+该达人佣金+COGS+物流+退货） - 达人总投入<br>• 自动打标：`🏆 Cash Cow（高净利复投）`、`⚖️ Break-Even`、`🚫 Sample Leech（白嫖/亏损，一键加入黑名单）`。 |
| **F3.6** | **合规化人工确认制 AI 催稿 & 建联副驾驶** | **P0** | **绝对不做自动群发/自动点击！**针对每个达人当前阶段，1 键生成自然、无营销味的英文私信草稿并一键复制（`Copy DM`）：<br>• `Day 1 签收关怀`（确认收货完好，提供产品核心卖点）<br>• `Day 7 温柔推一把 + 3 个爆款前 3 秒 Hook 建议`（降低达人写脚本门槛，实测最有效）<br>• `Day 12 临期提醒`（友善提醒 TikTok 官方 14 天规则对达人 SPR 领样权限的影响）<br>• `爆单达人升级邀约`（邀请进入定向高佣 Target Collab 或要 Spark Ad 投流码）<br>技术栈沿用零成本三层方案：**内置高转化英文模板变量替换（$0，立即可用）+ Chrome 内置 Gemini Nano（$0）+ Cloudflare Workers 转发 Gemini Flash-Lite（P1 Pro 云端增强）+ 一键复制 Prompt（$0）**。 |

---

### 模块 4：设置、授权与增长闭环（Tab 4: `Settings & Sync`）

| 编号 | 功能点 | 优先级 | 详细需求与业务规则 |
| :--- | :--- | :---: | :--- |
| **F4.1** | **本地数据备份与一键 JSON 导出/恢复** | **P0** | 免费用户所有 SKU、样品 CRM、黑名单数据存在 `chrome.storage.local` / IndexedDB，支持一键导出 JSON 备份与跨设备恢复。 |
| **F4.2** | **AI 引擎三层路由设置（Auto / Nano / Cloud / BYOK）** | **P0** | 支持自动优先免费本地模板/Chrome Gemini Nano，支持用户填写自带 Gemini/OpenAI Key（BYOK），以及 P1 阶段接入官方 Cloud Pro。 |
| **F4.3** | **非侵入式 5 星好评引导钩子** | **P0** | 仅在用户**成功完成第 2 次结算表透视**或**标记第 5 个样品跟进**后，底部温和弹出好评引导（提升 Chrome Web Store ASO 排名）。 |
| **F4.4** | **Supabase 账号登录 + 多端云同步 + Creem/Paddle 订阅** | **P1** | Google OAuth 一键登录，自动同步店铺 SKU、样品 CRM 与黑名单；通过 Creem/Paddle Checkout + Webhook 实时解锁 Pro/Growth 额度。 |
| **F4.5** | **免费引流网页小工具（Landing Page + SEO 工具页）** | **P1** | 在 Cloudflare Pages 上线英文官网，附带完全免费、免注册的 **“2026 TikTok Shop Profit & GMV Max Break-even Calculator”** 网页版，承接 Google 长尾搜索流量导入 Chrome 插件安装。 |

---

## 五、核心数据模型设计（本地存储 & Supabase 一致 Schema）

为保证 `v0.1` 纯本地运行可无缝升级到 `v1.0` Supabase 云端同步与 `v1.5` Web SaaS，前端 IndexedDB / `chrome.storage.local` 与后端 PostgreSQL 共用同一套核心实体模型：

```ts
// 1. 店铺与全局配置
interface ShopProfile {
  id: string;
  name: string;
  region: 'US' | 'UK';
  currency: 'USD' | 'GBP';
  defaultReferralFeePct: number;      // US: 6.0, UK: 9.0
  defaultReturnRatePct: number;       // 默认 5.0
  defaultReturnShipCost: number;      // 退货物流成本
  defaultSampleShipCost: number;      // 寄样平均运费
  targetNetMarginPct: number;         // 默认 15.0 (用于反推最高安全佣金)
}

// 2. SKU 成本库（供利润计算器、结算透视、样品回本共用）
interface SkuCostItem {
  skuId: string;                      // 对应 TikTok SKU ID / Seller SKU
  productName: string;
  retailPrice: number;
  cogs: number;                       // 采购成本
  packagingCost: number;              // 包材/贴标
  fulfillmentMode: 'FBT' | 'SELF_3PL';
  fulfillmentCost: number;            // 默认 FBT 4.28 或自填
  referralFeePctOverride?: number;    // 特殊类目覆盖费率
  defaultAffiliatePct: number;        // 默认达人佣金率
  updatedAt: string;
}

// 3. 达人与样品追踪记录（轻 CRM 核心表）
type SampleStage =
  | 'pending'
  | 'approved'
  | 'shipped'
  | 'delivered'
  | 'posted'
  | 'ghosted'
  | 'rejected';

interface SampleRecord {
  id: string;
  requestId?: string;                 // TikTok 官方 Sample Request ID (去重键)
  creatorHandle: string;              // @username
  creatorProfileUrl?: string;
  followers: number | null;
  l30dGmv: number | null;             // 达人近30天带货额
  samplePostRatePct: number | null;   // SPR 出片率 (0-100)
  isRepeatRequest: boolean;           // 是否重复申领
  isBlacklisted: boolean;             // 是否黑名单
  skuId: string;
  skuName: string;
  quantity: number;
  sampleUnitCogs: number;             // 发样时锁定的单件成本
  sampleShippingCost: number;         // 寄样运费
  flatFeePaid: number;                // 固定坑位费 (若有)
  commissionRatePct: number;          // 约定佣金率
  stage: SampleStage;
  trackingNumber?: string;
  requestedAt: string;
  shippedAt?: string;
  deliveredAt?: string;               // 触发 14 天倒计时的锚点
  extensionGranted: boolean;          // 是否已批准 +7 天延期
  postedAt?: string;
  videoUrl?: string;
  lastFollowUpAt?: string;
  followUpCount: number;
  attributedUnits: number;            // 归因出单数
  attributedGmv: number;              // 归因 GMV
  attributedNetProfit?: number;       // 扣减平台费/佣金/COGS/物流/样品后的真实净利
  notes: string;
}

// 4. 官方结算表解析快照（Settlement X-Ray）
interface SettlementBatchSummary {
  id: string;
  fileName: string;
  periodStart: string;
  periodEnd: string;
  uploadedAt: string;
  orderCount: number;
  refundOrderCount: number;
  grossSales: number;
  refundsTotal: number;
  platformReferralFees: number;       // 负值或绝对值统一口径
  affiliateCommissions: number;
  shippingNet: number;                // 运费支出 + 平台补贴 + 买家运费净额
  refundAdminFees: number;
  otherAdjustments: number;
  netSettlementPayout: number;        // 官方银行实收
  totalCogs: number;                  // 匹配 SKU 成本库算出
  gmvMaxAdSpend: number;              // 用户录入或广告 CSV 导入
  sampleWriteOffCost: number;         // 自动关联同期 CRM 已发样品总成本
  trueNetProfit: number;
  trueNetMarginPct: number;
  skuBreakdown: Array<{
    skuId: string;
    productName: string;
    unitsSold: number;
    unitsRefunded: number;
    grossSales: number;
    totalFees: number;
    cogsTotal: number;
    sampleCostAllocated: number;
    netProfit: number;
    netMarginPct: number;
    missingCogs: boolean;
  }>;
}
```

---

## 六、技术架构与 0 成本全栈选型

严格沿用已验证跑通的 **2026 零成本独立开发技术栈**：

| 层级 | 技术选型 | 理由与工程要点 |
| :--- | :--- | :--- |
| **浏览器插件框架** | **WXT + React 19 + TypeScript + Tailwind CSS v4 + Lucide Icons** | Manifest V3 原生 `sidePanel`；构建体积极小、HMR 极快、完全本地打包满足 Chrome Web Store 审核要求。 |
| **表格解析引擎** | **SheetJS (`xlsx` 社区版) + `papaparse`** | 纯浏览器端毫秒级解析 TikTok 官方多 Sheet `.xlsx` 结算表与 `.csv` 样品表，**无需上传服务器**，零后端算力成本且隐私合规。 |
| **本地持久化** | **`chrome.storage.local`（配置/轻量数据）+ IndexedDB（`idb`，存结算历史与大量达人记录）** | 突破 `chrome.storage` 10MB 限制，支撑千级达人记录与多月结算表本地高速查询。 |
| **云端 API & 同步（P1）** | **Cloudflare Workers + Supabase (Postgres + Google OAuth)** | Free Tier 支撑前数千用户（$0/月）；配 3 天定时 Cron 保活防 Supabase 休眠。 |
| **AI 话术引擎** | **内置模板（$0）+ Chrome `LanguageModel` Gemini Nano（$0）+ Workers 代理 Gemini Flash-Lite（<$0.002/次）+ BYOK** | 免费用户零模型账单风险；付费用户单月成本极低，毛利率 >90%。 |
| **出海收款（P1）** | **Creem / Paddle（MoR）** | 中国大陆个人即可收美金且自动代缴 VAT/销售税；沙盒测单严禁自刷生产卡。 |
| **官网与 SEO 免费工具** | **Cloudflare Pages** | 无限免费带宽且允许商用；部署英文官网 + 免费“TikTok Shop 利润 & GMV Max 计算器”长尾引流页。 |

---

## 七、建议的 14 天开发与卖前验证排期

| 阶段 | 时间 | 核心产出与里程碑 |
| :--- | :--- | :--- |
| **Phase 0：定调与极速验证** | Day 1–2 | 确认品牌名（如 `MarginSeed`）与 MVP 功能裁剪；去 `r/TikTokShop` / `r/TikTokShopForBrands` 收集 10 条真实痛点原话；上线 Cloudflare Pages 免费网页版“TikTok Shop 利润 + GMV Max 盈亏计算器”和英文 Landing Page 测预约意愿。 |
| **Phase 1：插件 MVP 核心开发** | Day 3–8 | 在 `d:\work\crm` 初始化 WXT + React + Tailwind 项目：<br>• 完成 4 大 Side Panel Tab（`Profit Guard` / `Settlement X-Ray` / `Sample CRM` / `Settings`）<br>• 完成 US/UK 利润防亏 & GMV Max 逆推引擎 + SKU COGS 持久化<br>• 完成官方结算表 `.xlsx`/`.csv` 智能解析器 + 真实净利瀑布图 + Demo 数据<br>• 完成 Seller Center DOM 辅助抓取 + 样品 CSV 导入 + 14 天倒计时雷达 + 达人真实 ROI + 人工确认制催稿副驾驶 |
| **Phase 2：真机端到端验证与打包** | Day 9–10 | 用 Chrome DevTools MCP 在真实 Chrome 加载打包扩展，构造 1:1 模拟 TikTok Seller Center 页面 DOM 与真实格式 Settlement `.xlsx` / Sample `.csv` 跑通全链路回归测试（0 Console Errors）。 |
| **Phase 3：云端闭环、提审与首批获客** | Day 11–14 | 接入 Cloudflare Workers + Supabase 登录同步与 Creem/Paddle 收款；制作 5 张高转化 Chrome 商店宣传图与 45 秒对比录屏提交审核；在 Reddit 发干货复盘帖（*“我拆解了 100 份 TikTok Shop 结算表和寄样记录，发现吞噬中小卖家利润的 4 个隐形黑洞”*）并联系 20 位中小 TikTok Shop 教学 YouTuber 推 30% 分佣。 |

---

## 八、开工前需你拍板的 4 个关键产品决策

在进入代码脚手架搭建之前，请确认以下 4 个方向性选择：

1. **产品英文品牌名**：优先定哪一个？（推荐 **MarginSeed**，兼顾“真实利润 Margin”与“达人寄样 Seeding”，商标零风险；备选 `SeedLedger`、`NetSeed`）
2. **第一阶段先建什么形态？**
   - **方案 A（推荐）**：以 **Chrome Side Panel 插件** 为核心 MVP + 附带一个 **免费网页版计算器/Landing Page**（复用同一套利润计算引擎，双端引流）。
   - **方案 B**：先做纯 **Web SaaS 应用**（无需装插件，通过上传 CSV/XLSX 运行），后续再补 Chrome 采集插件。
3. **目标站点优先级**：MVP 是否默认同时预置 **US 美区（6% 佣金 / USD）+ UK 英区（9% 佣金 / GBP）**？（两者结构高度一致，几乎零额外开发成本，可多覆盖英区高客单价卖家）
4. **当前开工节奏**：你是想**先做 2 天市场验证素材（英文 Landing Page + 免费网页版利润防亏计算器 + Reddit 测试帖）**，还是**直接同步搭建 Chrome 插件 + 免费网页计算器 Monorepo MVP**？

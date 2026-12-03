export type ShopRegion = 'US' | 'UK';
export type ShopCurrency = 'USD' | 'GBP';
export type FulfillmentMode = 'FBT' | 'SELF_3PL';

export interface ShopProfile {
  id: string;
  name: string;
  region: ShopRegion;
  currency: ShopCurrency;
  defaultReferralFeePct: number; // US: 6.0, UK: 9.0
  defaultReturnRatePct: number; // e.g., 6.0
  defaultReturnShipCost: number; // Return logistics loss per returned unit
  defaultUnsellablePct: number; // % of returned units that cannot be resold (0-100)
  defaultSampleShipCost: number; // Average shipping cost to send 1 free sample
  targetNetMarginPct: number; // Target minimum net margin %, default 15
  includeVatOnUkFees: boolean; // UK VAT nuance helper
}

export interface SkuCostItem {
  skuId: string;
  productName: string;
  retailPrice: number;
  cogs: number;
  packagingCost: number;
  fulfillmentMode: FulfillmentMode;
  fulfillmentCost: number; // e.g. FBT $4.28+ or 3PL custom
  referralFeePctOverride?: number;
  defaultAffiliatePct: number;
  updatedAt: string;
}

export interface ProfitCalcInput {
  region: ShopRegion;
  currency: ShopCurrency;
  retailPrice: number;
  sellerDiscount: number; // Seller-funded coupon/voucher ($)
  platformSubsidy: number; // Platform-funded coupon (counts toward referral fee base)
  buyerPaidShipping: number; // Buyer shipping fee (counts toward referral fee base)
  cogs: number;
  packagingCost: number;
  fulfillmentCost: number; // FBT or 3PL outbound shipping
  referralFeePct: number; // US 6%, UK 9%, etc.
  transactionFeePct: number; // Optional payment/extra fee %, default 0
  affiliateCommissionPct: number; // Creator affiliate commission %
  affiliateOrderSharePct: number; // % of total orders coming from affiliates (for blended GMV Max view, 0-100)
  returnRatePct: number; // Expected refund/return rate %
  returnShippingLoss: number; // Logistics cost lost per return
  unsellableReturnPct: number; // % of returned units written off as unsellable
  sampleCostPerUnit: number; // Amortized free sample cost per sold unit
  gmvMaxAdSpendPct: number; // Ad spend as % of GMV (e.g., 15% = 6.67x Ad ROAS)
  targetNetMarginPct: number; // Desired minimum net margin %
}

export interface ProfitCalcResult {
  grossCustomerPrice: number;
  netSalesPrice: number; // retailPrice - sellerDiscount
  referralFeeBase: number; // netSalesPrice + buyerPaidShipping + platformSubsidy
  referralFee: number;
  transactionFee: number;
  affiliateCommission: number; // Full commission if order is affiliate-driven
  blendedAffiliateCommission: number; // Weighted by affiliateOrderSharePct
  refundAdminFeePerReturn: number; // 20% of referral fee capped at $5.00
  expectedReturnLossPerUnit: number;
  totalLogisticsCost: number; // fulfillmentCost - buyerPaidShipping
  adSpendPerUnit: number;
  sampleAmortizationPerUnit: number;

  // Core unit economics (assuming affiliate order — worst-case protective view)
  preAdNetProfitAffiliate: number;
  preAdMarginAffiliatePct: number;
  finalNetProfitAffiliate: number;
  finalNetMarginAffiliatePct: number;

  // Blended shop view (weighted by affiliateOrderSharePct)
  preAdNetProfitBlended: number;
  finalNetProfitBlended: number;
  finalNetMarginBlendedPct: number;

  // Guardrails & Reverse Engineering
  maxSafeAffiliatePctForTarget: number; // Max affiliate % to still hit targetNetMarginPct (pre-ad)
  breakEvenAffiliatePct: number; // Affiliate % where profit hits $0 (pre-ad)
  breakEvenAdRoas: number | null; // Pure Ad ROAS needed to break even (GMV / Max Ad Spend)
  targetAdRoas: number | null; // Ad ROAS needed to hit targetNetMarginPct
  breakEvenBlendedRoi: number | null; // TikTok Affiliate-Inclusive ROI = GMV / (Ad + Affiliate)
  recommendedGmvMaxRoiRange: { min: number; max: number } | null;

  // Risk flags
  status: 'healthy' | 'thin' | 'bleeding';
  warnings: string[];
}

export type SampleStage =
  | 'pending'
  | 'approved'
  | 'shipped'
  | 'delivered'
  | 'posted'
  | 'ghosted'
  | 'rejected';

export interface SampleRecord {
  id: string;
  requestId?: string;
  creatorHandle: string;
  creatorProfileUrl?: string;
  followers: number | null;
  l30dGmv: number | null;
  samplePostRatePct: number | null; // SPR (0-100)
  isRepeatRequest: boolean;
  isBlacklisted: boolean;
  skuId: string;
  skuName: string;
  quantity: number;
  sampleUnitCogs: number;
  sampleShippingCost: number;
  flatFeePaid: number;
  commissionRatePct: number;
  stage: SampleStage;
  trackingNumber?: string;
  requestedAt: string;
  shippedAt?: string;
  deliveredAt?: string;
  extensionGranted: boolean; // +7 days official extension -> 21 days total
  postedAt?: string;
  videoUrl?: string;
  lastFollowUpAt?: string;
  followUpCount: number;
  attributedUnits: number;
  attributedGmv: number;
  notes: string;
}

export interface SampleApprovalEvaluation {
  totalSampleOutlay: number; // quantity * sampleUnitCogs + sampleShippingCost + flatFeePaid
  unitNetProfitAfterAffiliate: number;
  breakEvenUnits: number | null; // null if unit margin <= 0
  grade: 'A' | 'B' | 'C';
  verdict: 'Approve' | 'Review Carefully' | 'Reject / High Ghost Risk';
  reasons: string[];
}

export interface SampleCountdownInfo {
  isActiveClock: boolean;
  deadlineDate: string | null;
  daysSinceDelivery: number | null;
  daysRemaining: number | null;
  urgency: 'none' | 'warmup' | 'due_soon' | 'overdue' | 'completed';
  recommendedAction: string;
}

export interface CreatorRoiMetrics {
  sampleId: string;
  creatorHandle: string;
  totalInvestment: number; // Sample COGS + Sample Ship + Flat Fee
  attributedGmv: number;
  attributedUnits: number;
  estimatedOrderContributionProfit: number; // Before sample investment
  trueNetProfit: number; // After subtracting sample investment
  roiMultiple: number | null; // trueNetProfit / totalInvestment
  tier: 'cash_cow' | 'break_even' | 'sample_leech' | 'in_progress';
}

export interface SampleRadarSummary {
  totalSamples: number;
  pendingCount: number;
  inTransitCount: number;
  activeCountdownCount: number;
  warmupCount: number; // Day 1-7
  dueSoonCount: number; // <= 72h remaining (Day 11-14)
  overdueCount: number; // > 14d (or >21d with extension)
  postedCount: number;
  ghostedCount: number;
  postRatePct: number; // Posted / (Delivered + Posted + Ghosted)
  totalSampleSpend: number;
  atRiskSampleCash: number; // Cash tied up in due_soon + overdue + ghosted
  totalAttributedGmv: number;
  totalTrueCreatorNetProfit: number;
}

export interface SettlementColumnMapping {
  orderId?: string;
  skuId?: string;
  productName?: string;
  quantity?: string;
  type?: string; // Order / Refund / Adjustment
  grossSales?: string;
  refunds?: string;
  referralFee?: string;
  affiliateCommission?: string;
  shippingFee?: string;
  shippingSubsidy?: string;
  buyerShipping?: string;
  refundAdminFee?: string;
  otherAdjustments?: string;
  netSettlement?: string;
  orderDate?: string;
}

export interface SettlementSkuBreakdown {
  skuId: string;
  productName: string;
  unitsSold: number;
  unitsRefunded: number;
  returnRatePct: number;
  grossSales: number;
  refundsTotal: number;
  platformReferralFees: number;
  affiliateCommissions: number;
  shippingNet: number;
  refundAdminFees: number;
  otherAdjustments: number;
  netSettlement: number;
  cogsTotal: number;
  sampleCostAllocated: number;
  adSpendAllocated: number;
  trueNetProfit: number;
  trueNetMarginPct: number;
  missingCogs: boolean;
  isBleeding: boolean;
}

export interface SettlementBatchSummary {
  id: string;
  fileName: string;
  sheetName: string;
  periodStart: string;
  periodEnd: string;
  uploadedAt: string;
  rowCount: number;
  skippedSummaryRowsCount: number;
  needsMappingReview: boolean;
  orderCount: number;
  refundOrderCount: number;
  grossSales: number;
  refundsTotal: number; // Stored as positive magnitude of refunds deducted
  platformReferralFees: number; // Positive magnitude
  affiliateCommissions: number; // Positive magnitude
  shippingNet: number; // Signed: negative = net shipping cost to seller, positive = net shipping income
  refundAdminFees: number; // Positive magnitude
  otherAdjustments: number; // Signed
  netSettlementPayout: number;
  totalCogs: number;
  gmvMaxAdSpend: number;
  sampleWriteOffCost: number;
  trueNetProfit: number;
  trueNetMarginPct: number;
  missingCogsSkuCount: number;
  bleedingSkuCount: number;
  detectedHeaders: string[];
  mappingUsed: SettlementColumnMapping;
  skuBreakdown: SettlementSkuBreakdown[];
}

export type FollowUpStageKey =
  | 'day1_unboxing'
  | 'day7_hook_nudge'
  | 'day12_spr_warning'
  | 'post_video_scale';

export interface OutreachDraft {
  stageKey: FollowUpStageKey;
  title: string;
  subjectHint: string;
  message: string;
  engineUsed: 'template' | 'chrome-nano' | 'byok-gemini' | 'byok-openai';
}

export interface DetectedSellerPageData {
  pageType: 'sample_requests' | 'creator_profile' | 'product_manage' | 'finance' | 'unknown';
  url: string;
  region: ShopRegion;
  productName?: string;
  retailPrice?: number;
  commissionPct?: number;
  detectedCreators: Array<{
    creatorHandle: string;
    followers: number | null;
    l30dGmv: number | null;
    samplePostRatePct: number | null;
    skuName?: string;
    isRepeatRequest?: boolean;
    stageHint?: SampleStage;
  }>;
  extractedAt: string;
}

export type AIEngineMode = 'auto' | 'template-only' | 'chrome-nano' | 'byok-gemini' | 'byok-openai';

export interface MarginSeedSettings {
  aiMode: AIEngineMode;
  geminiApiKey: string;
  openaiApiKey: string;
  brandVoice: 'friendly_founder' | 'concise_ops' | 'high_energy';
  brandName: string;
  reviewPromptDismissed: boolean;
  settlementRunsCount: number;
  followUpsCopiedCount: number;
  savedSettlementMapping?: SettlementColumnMapping;
}

export interface AffiliateOrdersImportResult {
  merged: SampleRecord[];
  matchedOrders: number;
  skippedCancelledOrders: number;
  matchedCreators: number;
  promotedToPostedCount: number;
  unmatchedHandles: string[];
}

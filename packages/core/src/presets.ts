import type {
  MarginSeedSettings,
  ProfitCalcInput,
  SampleRecord,
  ShopProfile,
  ShopRegion,
  SkuCostItem,
} from './types.ts';

export const REGION_PRESETS: Record<
  ShopRegion,
  {
    region: ShopRegion;
    currency: 'USD' | 'GBP';
    currencySymbol: '$' | '£';
    referralFeePct: number;
    newSellerPromoFeePct: number;
    jewelryFeePct: number;
    fbtBaseFulfillment: number;
    defaultReturnShipLoss: number;
    defaultSampleShipCost: number;
    refundAdminFeeCap: number;
    label: string;
  }
> = {
  US: {
    region: 'US',
    currency: 'USD',
    currencySymbol: '$',
    referralFeePct: 6.0,
    newSellerPromoFeePct: 3.0,
    jewelryFeePct: 5.0,
    fbtBaseFulfillment: 4.28,
    defaultReturnShipLoss: 4.5,
    defaultSampleShipCost: 4.85,
    refundAdminFeeCap: 5.0,
    label: 'United States (US · 6% Referral)',
  },
  UK: {
    region: 'UK',
    currency: 'GBP',
    currencySymbol: '£',
    referralFeePct: 9.0,
    newSellerPromoFeePct: 5.0,
    jewelryFeePct: 5.0,
    fbtBaseFulfillment: 3.45,
    defaultReturnShipLoss: 3.8,
    defaultSampleShipCost: 3.9,
    refundAdminFeeCap: 4.0,
    label: 'United Kingdom (UK · 9% Referral incl. VAT)',
  },
};

export function createDefaultShopProfile(region: ShopRegion = 'US'): ShopProfile {
  const preset = REGION_PRESETS[region];
  return {
    id: `shop-${region.toLowerCase()}`,
    name: region === 'US' ? 'My US TikTok Shop' : 'My UK TikTok Shop',
    region,
    currency: preset.currency,
    defaultReferralFeePct: preset.referralFeePct,
    defaultReturnRatePct: 6.0,
    defaultReturnShipCost: preset.defaultReturnShipLoss,
    defaultUnsellablePct: 35,
    defaultSampleShipCost: preset.defaultSampleShipCost,
    targetNetMarginPct: 15,
    includeVatOnUkFees: region === 'UK',
  };
}

export function createDefaultProfitInput(region: ShopRegion = 'US'): ProfitCalcInput {
  const preset = REGION_PRESETS[region];
  return {
    region,
    currency: preset.currency,
    retailPrice: region === 'US' ? 29.99 : 24.99,
    sellerDiscount: 2.0,
    platformSubsidy: 0,
    buyerPaidShipping: 0,
    cogs: region === 'US' ? 6.8 : 5.5,
    packagingCost: 0.75,
    fulfillmentCost: preset.fbtBaseFulfillment,
    referralFeePct: preset.referralFeePct,
    transactionFeePct: 0,
    affiliateCommissionPct: 18,
    affiliateOrderSharePct: 70,
    returnRatePct: 6,
    returnShippingLoss: preset.defaultReturnShipLoss,
    unsellableReturnPct: 35,
    sampleCostPerUnit: 0.85,
    gmvMaxAdSpendPct: 12,
    targetNetMarginPct: 15,
  };
}

export const DEFAULT_SETTINGS: MarginSeedSettings = {
  aiMode: 'auto',
  geminiApiKey: '',
  openaiApiKey: '',
  brandVoice: 'friendly_founder',
  brandName: 'GlowLab Beauty',
  reviewPromptDismissed: false,
  settlementRunsCount: 0,
  followUpsCopiedCount: 0,
};

export function createDemoSkus(): SkuCostItem[] {
  const now = new Date().toISOString();
  return [
    {
      skuId: 'GLW-SERUM-30ML',
      productName: 'Peptide Glass-Skin Serum 30ml',
      retailPrice: 28.99,
      cogs: 5.4,
      packagingCost: 0.7,
      fulfillmentMode: 'FBT',
      fulfillmentCost: 4.28,
      defaultAffiliatePct: 18,
      updatedAt: now,
    },
    {
      skuId: 'GLW-MASK-DUO',
      productName: 'Overnight Collagen Lip Mask Duo',
      retailPrice: 19.99,
      cogs: 6.2,
      packagingCost: 0.8,
      fulfillmentMode: 'FBT',
      fulfillmentCost: 4.28,
      defaultAffiliatePct: 25,
      updatedAt: now,
    },
    {
      skuId: 'GLW-BRUSH-PRO',
      productName: 'Heated Lash Curler USB-C Pro',
      retailPrice: 34.99,
      cogs: 7.9,
      packagingCost: 0.9,
      fulfillmentMode: 'FBT',
      fulfillmentCost: 4.65,
      defaultAffiliatePct: 15,
      updatedAt: now,
    },
    {
      skuId: 'GLW-BUNDLE-VIP',
      productName: 'Complete Glass-Skin Starter Kit (3pc)',
      retailPrice: 49.99,
      cogs: 11.8,
      packagingCost: 1.4,
      fulfillmentMode: 'FBT',
      fulfillmentCost: 5.4,
      defaultAffiliatePct: 20,
      updatedAt: now,
    },
  ];
}

function isoDaysAgo(days: number): string {
  const d = new Date(Date.now() - days * 86400 * 1000);
  return d.toISOString();
}

export function createDemoSamples(): SampleRecord[] {
  return [
    {
      id: 'smp-101',
      requestId: 'TTS-REQ-88412',
      creatorHandle: '@maya.skincare',
      creatorProfileUrl: 'https://www.tiktok.com/@maya.skincare',
      followers: 84200,
      l30dGmv: 19400,
      samplePostRatePct: 86,
      isRepeatRequest: false,
      isBlacklisted: false,
      skuId: 'GLW-SERUM-30ML',
      skuName: 'Peptide Glass-Skin Serum 30ml',
      quantity: 1,
      sampleUnitCogs: 5.4,
      sampleShippingCost: 4.85,
      flatFeePaid: 0,
      commissionRatePct: 18,
      stage: 'posted',
      trackingNumber: '9400111899223841001',
      requestedAt: isoDaysAgo(24),
      shippedAt: isoDaysAgo(22),
      deliveredAt: isoDaysAgo(19),
      extensionGranted: false,
      postedAt: isoDaysAgo(12),
      videoUrl: 'https://www.tiktok.com/@maya.skincare/video/7410029182',
      lastFollowUpAt: isoDaysAgo(16),
      followUpCount: 1,
      attributedUnits: 64,
      attributedGmv: 1855.36,
      notes: 'Super fast turnaround. Ask for Spark Ad code + Target Collab 20%.',
    },
    {
      id: 'smp-102',
      requestId: 'TTS-REQ-88459',
      creatorHandle: '@chloe.dailyfinds',
      creatorProfileUrl: 'https://www.tiktok.com/@chloe.dailyfinds',
      followers: 31500,
      l30dGmv: 6200,
      samplePostRatePct: 68,
      isRepeatRequest: false,
      isBlacklisted: false,
      skuId: 'GLW-BRUSH-PRO',
      skuName: 'Heated Lash Curler USB-C Pro',
      quantity: 1,
      sampleUnitCogs: 7.9,
      sampleShippingCost: 4.85,
      flatFeePaid: 0,
      commissionRatePct: 15,
      stage: 'delivered',
      trackingNumber: '9400111899223841002',
      requestedAt: isoDaysAgo(16),
      shippedAt: isoDaysAgo(14),
      deliveredAt: isoDaysAgo(12), // 2 days left -> Due Soon!
      extensionGranted: false,
      lastFollowUpAt: isoDaysAgo(6),
      followUpCount: 1,
      attributedUnits: 0,
      attributedGmv: 0,
      notes: 'Delivered 12 days ago. Send Day-12 SPR reminder today!',
    },
    {
      id: 'smp-103',
      requestId: 'TTS-REQ-88301',
      creatorHandle: '@freebie.unboxings',
      creatorProfileUrl: 'https://www.tiktok.com/@freebie.unboxings',
      followers: 12400,
      l30dGmv: 140,
      samplePostRatePct: 18,
      isRepeatRequest: true,
      isBlacklisted: true,
      skuId: 'GLW-BUNDLE-VIP',
      skuName: 'Complete Glass-Skin Starter Kit (3pc)',
      quantity: 1,
      sampleUnitCogs: 11.8,
      sampleShippingCost: 5.95,
      flatFeePaid: 0,
      commissionRatePct: 20,
      stage: 'ghosted',
      trackingNumber: '9400111899223841003',
      requestedAt: isoDaysAgo(28),
      shippedAt: isoDaysAgo(26),
      deliveredAt: isoDaysAgo(21), // Overdue 7 days!
      extensionGranted: false,
      lastFollowUpAt: isoDaysAgo(10),
      followUpCount: 3,
      attributedUnits: 0,
      attributedGmv: 0,
      notes: 'Requested bundle twice, never posted after 3 DMs. Blacklisted.',
    },
    {
      id: 'smp-104',
      requestId: 'TTS-REQ-88510',
      creatorHandle: '@devon.glowup',
      creatorProfileUrl: 'https://www.tiktok.com/@devon.glowup',
      followers: 47800,
      l30dGmv: 8900,
      samplePostRatePct: 74,
      isRepeatRequest: false,
      isBlacklisted: false,
      skuId: 'GLW-SERUM-30ML',
      skuName: 'Peptide Glass-Skin Serum 30ml',
      quantity: 1,
      sampleUnitCogs: 5.4,
      sampleShippingCost: 4.85,
      flatFeePaid: 0,
      commissionRatePct: 18,
      stage: 'delivered',
      trackingNumber: '9400111899223841004',
      requestedAt: isoDaysAgo(20),
      shippedAt: isoDaysAgo(18),
      deliveredAt: isoDaysAgo(15), // 1 day overdue!
      extensionGranted: false,
      lastFollowUpAt: isoDaysAgo(8),
      followUpCount: 1,
      attributedUnits: 0,
      attributedGmv: 0,
      notes: 'Just crossed 14-day mark. High historical SPR — send polite final check-in.',
    },
    {
      id: 'smp-105',
      requestId: 'TTS-REQ-88622',
      creatorHandle: '@sarah.momhacks',
      creatorProfileUrl: 'https://www.tiktok.com/@sarah.momhacks',
      followers: 22100,
      l30dGmv: 4100,
      samplePostRatePct: 81,
      isRepeatRequest: false,
      isBlacklisted: false,
      skuId: 'GLW-BRUSH-PRO',
      skuName: 'Heated Lash Curler USB-C Pro',
      quantity: 1,
      sampleUnitCogs: 7.9,
      sampleShippingCost: 4.85,
      flatFeePaid: 0,
      commissionRatePct: 15,
      stage: 'delivered',
      trackingNumber: '9400111899223841005',
      requestedAt: isoDaysAgo(9),
      shippedAt: isoDaysAgo(7),
      deliveredAt: isoDaysAgo(5), // Warmup Day 5
      extensionGranted: false,
      followUpCount: 0,
      attributedUnits: 0,
      attributedGmv: 0,
      notes: 'Send Day-5/7 hook ideas to help her film quickly.',
    },
    {
      id: 'smp-106',
      requestId: 'TTS-REQ-88705',
      creatorHandle: '@tessa.makeupbar',
      creatorProfileUrl: 'https://www.tiktok.com/@tessa.makeupbar',
      followers: 152000,
      l30dGmv: 38500,
      samplePostRatePct: 91,
      isRepeatRequest: false,
      isBlacklisted: false,
      skuId: 'GLW-BUNDLE-VIP',
      skuName: 'Complete Glass-Skin Starter Kit (3pc)',
      quantity: 1,
      sampleUnitCogs: 11.8,
      sampleShippingCost: 5.95,
      flatFeePaid: 150,
      commissionRatePct: 20,
      stage: 'posted',
      trackingNumber: '9400111899223841006',
      requestedAt: isoDaysAgo(21),
      shippedAt: isoDaysAgo(19),
      deliveredAt: isoDaysAgo(16),
      extensionGranted: false,
      postedAt: isoDaysAgo(9),
      videoUrl: 'https://www.tiktok.com/@tessa.makeupbar/video/7412994410',
      followUpCount: 1,
      attributedUnits: 42,
      attributedGmv: 2099.58,
      notes: 'Paid $150 retainer + 20% comm — still solidly net profitable!',
    },
    {
      id: 'smp-107',
      requestId: 'TTS-REQ-88788',
      creatorHandle: '@jade.lipgloss',
      creatorProfileUrl: 'https://www.tiktok.com/@jade.lipgloss',
      followers: 19400,
      l30dGmv: 2900,
      samplePostRatePct: 62,
      isRepeatRequest: false,
      isBlacklisted: false,
      skuId: 'GLW-MASK-DUO',
      skuName: 'Overnight Collagen Lip Mask Duo',
      quantity: 1,
      sampleUnitCogs: 6.2,
      sampleShippingCost: 4.85,
      flatFeePaid: 0,
      commissionRatePct: 25,
      stage: 'posted',
      requestedAt: isoDaysAgo(18),
      shippedAt: isoDaysAgo(16),
      deliveredAt: isoDaysAgo(13),
      extensionGranted: false,
      postedAt: isoDaysAgo(7),
      videoUrl: 'https://www.tiktok.com/@jade.lipgloss/video/7413881122',
      followUpCount: 1,
      attributedUnits: 9,
      attributedGmv: 179.91,
      notes: 'Lip Mask Duo at 25% commission barely makes margin — check true net profit!',
    },
    {
      id: 'smp-108',
      requestId: 'TTS-REQ-88901',
      creatorHandle: '@viral.hauls99',
      creatorProfileUrl: 'https://www.tiktok.com/@viral.hauls99',
      followers: 9600,
      l30dGmv: 95,
      samplePostRatePct: 21,
      isRepeatRequest: true,
      isBlacklisted: false,
      skuId: 'GLW-BUNDLE-VIP',
      skuName: 'Complete Glass-Skin Starter Kit (3pc)',
      quantity: 1,
      sampleUnitCogs: 11.8,
      sampleShippingCost: 5.95,
      flatFeePaid: 0,
      commissionRatePct: 20,
      stage: 'pending',
      requestedAt: isoDaysAgo(1),
      extensionGranted: false,
      followUpCount: 0,
      attributedUnits: 0,
      attributedGmv: 0,
      notes: 'Pending review — check Go/No-Go score before approving.',
    },
    {
      id: 'smp-109',
      requestId: 'TTS-REQ-88914',
      creatorHandle: '@dr.hannah.derm',
      creatorProfileUrl: 'https://www.tiktok.com/@dr.hannah.derm',
      followers: 112000,
      l30dGmv: 27800,
      samplePostRatePct: 88,
      isRepeatRequest: false,
      isBlacklisted: false,
      skuId: 'GLW-SERUM-30ML',
      skuName: 'Peptide Glass-Skin Serum 30ml',
      quantity: 1,
      sampleUnitCogs: 5.4,
      sampleShippingCost: 4.85,
      flatFeePaid: 0,
      commissionRatePct: 18,
      stage: 'pending',
      requestedAt: isoDaysAgo(0),
      extensionGranted: false,
      followUpCount: 0,
      attributedUnits: 0,
      attributedGmv: 0,
      notes: 'High-authority skincare creator requesting Serum sample.',
    },
  ];
}

export function createDemoSettlementCsv(): string {
  const rows: string[][] = [
    [
      'Order/adjustment ID',
      'Type',
      'Order created time',
      'Seller SKU',
      'Product name',
      'Quantity',
      'Subtotal after seller discounts',
      'Refund subtotal after seller discounts',
      'Referral fee',
      'Affiliate commission',
      'TikTok Shop shipping fee',
      'TikTok Shop shipping incentive',
      'Customer shipping fee',
      'Refund administration fee',
      'Other adjustments',
      'Total settlement amount',
    ],
  ];

  // Realistic 30-day mix showing healthy winners (Serum, Lash Curler, Bundle) + 1 bleeding high-GMV SKU (Lip Mask Duo with 25% affiliate + high refunds)
  const spec = [
    // Winning SKU 1: Peptide Serum (18% comm, low refunds)
    { sku: 'GLW-SERUM-30ML', name: 'Peptide Glass-Skin Serum 30ml', orders: 58, refunds: 2, price: 28.99, commPct: 0.18, shipFee: -4.28, sub: 1.0 },
    // BLEEDING SKU 2: Lip Mask Duo (low price $19.99 + 25% comm + $4.28 FBT + high refund rate -> Negative true profit!)
    { sku: 'GLW-MASK-DUO', name: 'Overnight Collagen Lip Mask Duo', orders: 52, refunds: 8, price: 19.99, commPct: 0.25, shipFee: -4.28, sub: 0.0 },
    // Winning SKU 3: Heated Lash Curler (15% comm, strong unit margin)
    { sku: 'GLW-BRUSH-PRO', name: 'Heated Lash Curler USB-C Pro', orders: 36, refunds: 2, price: 34.99, commPct: 0.15, shipFee: -4.65, sub: 1.0 },
    // High-AOV SKU 4: Starter Kit Bundle (20% comm)
    { sku: 'GLW-BUNDLE-VIP', name: 'Complete Glass-Skin Starter Kit (3pc)', orders: 24, refunds: 1, price: 49.99, commPct: 0.2, shipFee: -5.4, sub: 1.5 },
  ];

  let idx = 10001;
  for (const s of spec) {
    for (let i = 0; i < s.orders; i++) {
      const day = String(1 + (i % 28)).padStart(2, '0');
      const refFee = -(s.price * 0.06);
      const affFee = -(s.price * s.commPct);
      const net = s.price + refFee + affFee + s.shipFee + s.sub;
      rows.push([
        `5764920${idx++}`,
        'Order',
        `2026-11-${day}`,
        s.sku,
        s.name,
        '1',
        s.price.toFixed(2),
        '0.00',
        refFee.toFixed(2),
        affFee.toFixed(2),
        s.shipFee.toFixed(2),
        s.sub.toFixed(2),
        '0.00',
        '0.00',
        '0.00',
        net.toFixed(2),
      ]);
    }
    for (let r = 0; r < s.refunds; r++) {
      const day = String(5 + (r % 22)).padStart(2, '0');
      const refFeeBack = s.price * 0.06;
      const refundAdmin = -Math.min(5.0, refFeeBack * 0.2);
      const affClawback = s.price * s.commPct;
      const net = -s.price + refFeeBack + affClawback + refundAdmin - 3.5; // return shipping adjustment
      rows.push([
        `5764920${idx++}`,
        'Refund',
        `2026-11-${day}`,
        s.sku,
        s.name,
        '1',
        '0.00',
        (-s.price).toFixed(2),
        refFeeBack.toFixed(2),
        affClawback.toFixed(2),
        '0.00',
        '0.00',
        '0.00',
        refundAdmin.toFixed(2),
        '-3.50',
        net.toFixed(2),
      ]);
    }
  }

  return rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
}

export function createDemoAffiliateOrdersCsv(): string {
  const rows = [
    ['Order ID', 'Creator Username', 'Seller SKU', 'Product Name', 'Order Status', 'Quantity', 'Est. GMV'],
    ['AFF-9001', '@chloe.dailyfinds', 'GLW-BRUSH-PRO', 'Heated Lash Curler USB-C Pro', 'Completed', '12', '419.88'],
    ['AFF-9002', '@chloe.dailyfinds', 'GLW-BRUSH-PRO', 'Heated Lash Curler USB-C Pro', 'Cancelled', '2', '69.98'],
    ['AFF-9003', '@maya.skincare', 'GLW-SERUM-30ML', 'Peptide Glass-Skin Serum 30ml', 'Completed', '71', '2058.29'],
    ['AFF-9004', '@tessa.makeupbar', 'GLW-BUNDLE-VIP', 'Complete Glass-Skin Starter Kit (3pc)', 'Completed', '48', '2399.52'],
    ['AFF-9005', '@jade.lipgloss', 'GLW-MASK-DUO', 'Overnight Collagen Lip Mask Duo', 'Completed', '11', '219.89'],
    ['AFF-9006', '@jade.lipgloss', 'GLW-MASK-DUO', 'Overnight Collagen Lip Mask Duo', 'Refunded', '3', '59.97'],
    ['AFF-9007', '@new.organic.creator', 'GLW-SERUM-30ML', 'Peptide Glass-Skin Serum 30ml', 'Completed', '4', '115.96'],
  ];
  return rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
}

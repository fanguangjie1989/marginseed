import {
  computeCreatorRoi,
  getSampleCountdown,
  type SampleRecord,
  type SettlementBatchSummary,
  type ShopProfile,
  type SkuCostItem,
} from '@marginseed/core';

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(val: string | number | boolean | null | undefined): string {
  const s = val == null ? '' : String(val);
  return `"${s.replace(/"/g, '""')}"`;
}

export function buildSettlementMarkdownReport(
  s: SettlementBatchSummary,
  currencySymbol: string,
): string {
  const fmt = (n: number) => `${n < 0 ? '-' : ''}${currencySymbol}${Math.abs(n).toFixed(2)}`;
  const lines = [
    `# MarginSeed — TikTok Shop True Net Profit P&L Report`,
    ``,
    `- **Source File:** ${s.fileName} (Sheet: ${s.sheetName})`,
    `- **Period:** ${s.periodStart} → ${s.periodEnd}`,
    `- **Orders:** ${s.orderCount} completed · ${s.refundOrderCount} refunds`,
    ``,
    `## Profit Waterfall`,
    `| Line Item | Amount |`,
    `| :--- | ---: |`,
    `| Gross Sales (GMV) | ${fmt(s.grossSales)} |`,
    `| Refunds & Cancellations | ${fmt(-s.refundsTotal)} |`,
    `| Platform Referral Fees | ${fmt(-s.platformReferralFees)} |`,
    `| Creator Affiliate Commissions | ${fmt(-s.affiliateCommissions)} |`,
    `| Net Shipping & Subsidies | ${fmt(s.shippingNet)} |`,
    `| Refund Admin Fees (20% cap) | ${fmt(-s.refundAdminFees)} |`,
    `| Other Adjustments | ${fmt(s.otherAdjustments)} |`,
    `| **Net Settlement Payout (Bank)** | **${fmt(s.netSettlementPayout)}** |`,
    `| SKU Product COGS + Packaging | ${fmt(-s.totalCogs)} |`,
    `| GMV Max Ad Spend | ${fmt(-s.gmvMaxAdSpend)} |`,
    `| Free Sample Write-Offs (CRM) | ${fmt(-s.sampleWriteOffCost)} |`,
    `| **TRUE NET PROFIT** | **${fmt(s.trueNetProfit)} (${s.trueNetMarginPct.toFixed(1)}%)** |`,
    ``,
    `## SKU Profitability Leaderboard`,
    `| SKU | Units | Return % | GMV | Net Settlement | COGS | Samples | True Net Profit | Margin |`,
    `| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |`,
    ...s.skuBreakdown.map(
      (r) =>
        `| ${r.skuId} (${r.productName}) | ${r.unitsSold} | ${r.returnRatePct}% | ${fmt(r.grossSales)} | ${fmt(r.netSettlement)} | ${fmt(-r.cogsTotal)} | ${fmt(-r.sampleCostAllocated)} | ${r.isBleeding ? '🔴 ' : '🟢 '}${fmt(r.trueNetProfit)} | ${r.trueNetMarginPct.toFixed(1)}% |`,
    ),
  ];
  return lines.join('\n');
}

export function buildSettlementSkuCsv(s: SettlementBatchSummary): string {
  const header = [
    'SKU ID',
    'Product Name',
    'Units Sold',
    'Units Refunded',
    'Return Rate %',
    'Gross Sales',
    'Platform Referral Fee',
    'Affiliate Commission',
    'Shipping Net',
    'Net Settlement',
    'COGS Total',
    'Sample Cost Allocated',
    'Ad Spend Allocated',
    'True Net Profit',
    'True Net Margin %',
    'Status',
  ];
  const rows = s.skuBreakdown.map((r) => [
    r.skuId,
    r.productName,
    r.unitsSold,
    r.unitsRefunded,
    r.returnRatePct,
    r.grossSales,
    r.platformReferralFees,
    r.affiliateCommissions,
    r.shippingNet,
    r.netSettlement,
    r.cogsTotal,
    r.sampleCostAllocated,
    r.adSpendAllocated,
    r.trueNetProfit,
    r.trueNetMarginPct,
    r.isBleeding ? 'BLEEDING' : r.missingCogs ? 'MISSING_COGS' : 'PROFITABLE',
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
}

export function buildSampleCrmCsv(
  samples: SampleRecord[],
  shop: ShopProfile,
  skus: SkuCostItem[],
): string {
  const skuMap = new Map(skus.map((s) => [s.skuId.toLowerCase(), s]));
  const header = [
    'Creator Handle',
    'SKU ID',
    'Product Name',
    'Stage',
    'Delivered At',
    'Days Remaining (14d Window)',
    'SPR %',
    'L30D GMV',
    'Sample Investment',
    'Attributed Units',
    'Attributed GMV',
    'True Sample-Adjusted Net Profit',
    'ROI Tier',
    'Blacklisted',
    'Notes',
  ];
  const rows = samples.map((s) => {
    const clock = getSampleCountdown(s);
    const roi = computeCreatorRoi(s, shop, skuMap.get(s.skuId.toLowerCase()));
    return [
      s.creatorHandle,
      s.skuId,
      s.skuName,
      s.stage,
      s.deliveredAt?.slice(0, 10) ?? '',
      clock.daysRemaining ?? '',
      s.samplePostRatePct ?? '',
      s.l30dGmv ?? '',
      roi.totalInvestment,
      roi.attributedUnits,
      roi.attributedGmv,
      roi.trueNetProfit,
      roi.tier,
      s.isBlacklisted ? 'YES' : 'NO',
      s.notes,
    ];
  });
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
}

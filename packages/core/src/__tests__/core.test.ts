import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';
import {
  analyzeSettlementWorkbook,
  buildLocalOutreachDraft,
  calculateUnitProfit,
  computeCreatorRoi,
  createDefaultProfitInput,
  createDefaultShopProfile,
  createDemoAffiliateOrdersCsv,
  createDemoSamples,
  createDemoSettlementCsv,
  createDemoSkus,
  evaluateSampleApproval,
  getSampleCountdown,
  importAffiliateOrdersFile,
  importSampleRequestsFile,
  summarizeSampleRadar,
} from '../index.ts';

test('US Profit Guard calculates referral base, refund admin fee cap, and GMV Max break-even ROI', () => {
  const input = createDefaultProfitInput('US');
  input.retailPrice = 30.0;
  input.sellerDiscount = 0;
  input.buyerPaidShipping = 4.0;
  input.platformSubsidy = 0;
  input.cogs = 6.0;
  input.packagingCost = 0.5;
  input.fulfillmentCost = 4.5;
  input.referralFeePct = 6.0;
  input.affiliateCommissionPct = 15.0;
  input.returnRatePct = 5.0;
  input.returnShippingLoss = 4.5;
  input.unsellableReturnPct = 40;
  input.sampleCostPerUnit = 0.5;
  input.gmvMaxAdSpendPct = 10;
  input.targetNetMarginPct = 15;

  const res = calculateUnitProfit(input);
  // Referral fee base = 30 + 4 = 34 => 6% = 2.04
  assert.equal(res.referralFeeBase, 34);
  assert.equal(res.referralFee, 2.04);
  // Refund admin fee = 20% of 2.04 = 0.41
  assert.equal(res.refundAdminFeePerReturn, 0.41);
  // Affiliate commission = 15% of 30 = 4.50
  assert.equal(res.affiliateCommission, 4.5);
  assert.equal(res.status, 'healthy');
  assert.ok(res.maxSafeAffiliatePctForTarget > 15);
  assert.ok(res.breakEvenBlendedRoi !== null && res.breakEvenBlendedRoi > 1);
  assert.ok(res.recommendedGmvMaxRoiRange !== null);
});

test('UK Profit Guard applies 9% referral and flags bleeding GMV Max double-dipping', () => {
  const input = createDefaultProfitInput('UK');
  input.retailPrice = 18.0;
  input.sellerDiscount = 1.0;
  input.cogs = 6.5;
  input.fulfillmentCost = 3.8;
  input.referralFeePct = 9.0;
  input.affiliateCommissionPct = 25.0;
  input.gmvMaxAdSpendPct = 15.0;

  const res = calculateUnitProfit(input);
  assert.equal(res.status, 'bleeding');
  assert.ok(res.finalNetProfitAffiliate < 0);
  assert.ok(res.warnings.length >= 2);
});

test('Settlement X-Ray parses demo CSV and real multi-sheet XLSX and catches bleeding Lip Mask SKU', () => {
  const skus = createDemoSkus();
  const samples = createDemoSamples();
  const csv = createDemoSettlementCsv();

  const summary = analyzeSettlementWorkbook(csv, {
    fileName: 'november-2026-settlement.csv',
    skus,
    samples,
    gmvMaxAdSpend: 420,
  });

  assert.equal(summary.orderCount, 170);
  assert.equal(summary.refundOrderCount, 13);
  assert.equal(summary.periodStart, '2026-11-01');
  assert.equal(summary.periodEnd, '2026-11-28');
  assert.equal(summary.missingCogsSkuCount, 0);
  assert.ok(summary.grossSales > 4500);
  assert.ok(summary.sampleWriteOffCost > 200); // Includes flat fee + shipped samples
  assert.ok(summary.bleedingSkuCount >= 1);

  const lipMask = summary.skuBreakdown.find((s) => s.skuId === 'GLW-MASK-DUO');
  assert.ok(lipMask, 'Expected GLW-MASK-DUO in breakdown');
  assert.equal(lipMask.isBleeding, true);
  assert.ok(lipMask.trueNetProfit < 0);

  // Also verify multi-sheet XLSX workbook with a dummy 'Summary' sheet before 'Order details'
  const wb = XLSX.utils.book_new();
  const summarySheet = XLSX.utils.aoa_to_sheet([['TikTok Shop Statement Summary'], ['Total', 1234]]);
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');

  const csvWb = XLSX.read(csv, { type: 'string' });
  const orderSheet = csvWb.Sheets[csvWb.SheetNames[0]];
  XLSX.utils.book_append_sheet(wb, orderSheet, 'Order details');
  const xlsxBytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

  const xlsxSummary = analyzeSettlementWorkbook(xlsxBytes, {
    fileName: 'official-tiktok-statement.xlsx',
    skus,
    samples,
    gmvMaxAdSpend: 420,
  });
  assert.equal(xlsxSummary.sheetName, 'Order details');
  assert.equal(xlsxSummary.orderCount, 170);
  assert.equal(xlsxSummary.trueNetProfit, summary.trueNetProfit);
});

test('Sample CRM evaluates Go/No-Go approval, 14-day countdown urgency, and Sample-Adjusted Creator ROI', () => {
  const shop = createDefaultShopProfile('US');
  const skus = createDemoSkus();
  const samples = createDemoSamples();
  const skuMap = new Map(skus.map((s) => [s.skuId, s]));

  // High-authority skincare derm pending sample -> Grade A Approve
  const drHannah = samples.find((s) => s.creatorHandle === '@dr.hannah.derm')!;
  const evalA = evaluateSampleApproval(drHannah, shop, skuMap.get(drHannah.skuId));
  assert.equal(evalA.grade, 'A');
  assert.equal(evalA.verdict, 'Approve');
  assert.ok(evalA.breakEvenUnits !== null && evalA.breakEvenUnits <= 3);

  // Repeat-request low-SPR creator -> Grade C Reject
  const leech = samples.find((s) => s.creatorHandle === '@viral.hauls99')!;
  const evalC = evaluateSampleApproval(leech, shop, skuMap.get(leech.skuId));
  assert.equal(evalC.grade, 'C');
  assert.equal(evalC.verdict, 'Reject / High Ghost Risk');

  // Day-12 delivered sample -> due_soon
  const chloe = samples.find((s) => s.creatorHandle === '@chloe.dailyfinds')!;
  const clockSoon = getSampleCountdown(chloe);
  assert.equal(clockSoon.urgency, 'due_soon');
  assert.ok(clockSoon.daysRemaining !== null && clockSoon.daysRemaining <= 3);

  // Day-15 delivered sample -> overdue
  const devon = samples.find((s) => s.creatorHandle === '@devon.glowup')!;
  const clockOverdue = getSampleCountdown(devon);
  assert.equal(clockOverdue.urgency, 'overdue');

  // Cash cow creator -> positive Sample-Adjusted Net Profit
  const maya = samples.find((s) => s.creatorHandle === '@maya.skincare')!;
  const mayaRoi = computeCreatorRoi(maya, shop, skuMap.get(maya.skuId));
  assert.equal(mayaRoi.tier, 'cash_cow');
  assert.ok(mayaRoi.trueNetProfit > 500);

  // Radar summary totals
  const radar = summarizeSampleRadar(samples, shop, skus);
  assert.equal(radar.pendingCount, 2);
  assert.equal(radar.dueSoonCount, 1);
  assert.equal(radar.overdueCount, 1);
  assert.equal(radar.ghostedCount, 1);
  assert.ok(radar.atRiskSampleCash > 30);

  // Outreach template includes handle & SPR warning
  const draft = buildLocalOutreachDraft(chloe, 'day12_spr_warning', 'GlowLab', clockSoon.daysRemaining);
  assert.match(draft.message, /Sample Post Rate/i);
  assert.match(draft.message, /Chloe/);
});

test('Sample CSV importer deduplicates by Request ID and parses SPR percentages', () => {
  const shop = createDefaultShopProfile('US');
  const skus = createDemoSkus();
  const existing = createDemoSamples();

  const csv = [
    'Request ID,Creator Username,Follower Count,L30D GMV,Sample Post Rate,Seller SKU,Product Name,Status,Repeat Request',
    'TTS-REQ-88914,dr.hannah.derm,115000,$31000,90%,GLW-SERUM-30ML,Peptide Glass-Skin Serum 30ml,Approved,No',
    'TTS-REQ-99001,nina.beautybox,42000,$5400,0.78,GLW-BRUSH-PRO,Heated Lash Curler USB-C Pro,Delivered,No',
  ].join('\n');

  const { merged, addedCount, updatedCount } = importSampleRequestsFile(csv, existing, skus, shop);
  assert.equal(addedCount, 1);
  assert.equal(updatedCount, 1);
  const nina = merged.find((m) => m.creatorHandle === '@nina.beautybox');
  assert.ok(nina);
  assert.equal(nina.samplePostRatePct, 78);
  assert.equal(nina.stage, 'delivered');
  assert.ok(nina.deliveredAt);
});

test('Settlement X-Ray filters Excel/CSV Total footer rows and supports custom column mappings', () => {
  const skus = createDemoSkus();
  const csvWithTotals = [
    'Order ID,Type,Date,Seller SKU,Product name,Quantity,Subtotal after seller discounts,Referral fee,Affiliate commission,Total settlement amount',
    'ORD-1,Order,2026-11-10,GLW-SERUM-30ML,Peptide Glass-Skin Serum 30ml,1,28.99,-1.74,-5.22,22.03',
    'ORD-2,Order,2026-11-11,GLW-SERUM-30ML,Peptide Glass-Skin Serum 30ml,1,28.99,-1.74,-5.22,22.03',
    'Total,,2026-11-30,,,2,57.98,-3.48,-10.44,44.06',
    'Grand Total,,,,,2,57.98,-3.48,-10.44,44.06',
  ].join('\n');

  const res = analyzeSettlementWorkbook(csvWithTotals, {
    fileName: 'with-totals.csv',
    skus,
  });
  assert.equal(res.orderCount, 2);
  assert.equal(res.skippedSummaryRowsCount, 2);
  assert.equal(res.grossSales, 57.98);
  assert.equal(res.needsMappingReview, false);

  // Non-standard headers should flag needsMappingReview until customMapping is supplied
  const weirdCsv = [
    'RefCode,ItemCode,Rev_Amt,TT_Cut,Creator_Cut,Payout_Net',
    'X-1,GLW-SERUM-30ML,28.99,-1.74,-5.22,22.03',
  ].join('\n');
  const unmapped = analyzeSettlementWorkbook(weirdCsv, { fileName: 'weird.csv', skus });
  assert.equal(unmapped.needsMappingReview, true);

  const mapped = analyzeSettlementWorkbook(weirdCsv, {
    fileName: 'weird.csv',
    skus,
    customMapping: {
      orderId: 'RefCode',
      skuId: 'ItemCode',
      grossSales: 'Rev_Amt',
      referralFee: 'TT_Cut',
      affiliateCommission: 'Creator_Cut',
      netSettlement: 'Payout_Net',
    },
  });
  assert.equal(mapped.needsMappingReview, false);
  assert.equal(mapped.grossSales, 28.99);
  assert.equal(mapped.netSettlementPayout, 22.03);
});

test('Affiliate Orders CSV importer attributes orders, skips Cancelled/Refunded, and promotes delivered samples to posted', () => {
  const skus = createDemoSkus();
  const samples = createDemoSamples();
  const ordersCsv = createDemoAffiliateOrdersCsv();

  const res = importAffiliateOrdersFile(ordersCsv, samples, skus);
  assert.equal(res.skippedCancelledOrders, 2); // Cancelled + Refunded skipped
  assert.equal(res.matchedCreators, 4);
  assert.equal(res.promotedToPostedCount, 1); // @chloe.dailyfinds moved from delivered -> posted
  assert.deepEqual(res.unmatchedHandles, ['@new.organic.creator']);

  const chloe = res.merged.find((s) => s.creatorHandle === '@chloe.dailyfinds')!;
  assert.equal(chloe.stage, 'posted');
  assert.equal(chloe.attributedUnits, 12);
  assert.equal(chloe.attributedGmv, 419.88);
});

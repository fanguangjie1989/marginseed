import { REGION_PRESETS } from './presets.ts';
import type { ProfitCalcInput, ProfitCalcResult } from './types.ts';

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/**
 * Computes full TikTok Shop US/UK unit economics, including:
 * - Referral fee on (Net Sales + Buyer Shipping + Platform Subsidy)
 * - Refund Administration Fee (20% of referral fee, capped at $5 US / £4 UK)
 * - Return rate logistics & unsellable inventory write-off
 * - Amortized free-sample write-off
 * - GMV Max "Double-Dip" Break-Even Ad ROAS & Affiliate-Inclusive ROI
 */
export function calculateUnitProfit(input: ProfitCalcInput): ProfitCalcResult {
  const preset = REGION_PRESETS[input.region];
  const retailPrice = Math.max(0, input.retailPrice);
  const sellerDiscount = clamp(input.sellerDiscount, 0, retailPrice);
  const platformSubsidy = Math.max(0, input.platformSubsidy);
  const buyerPaidShipping = Math.max(0, input.buyerPaidShipping);
  const netSalesPrice = Math.max(0, retailPrice - sellerDiscount);

  // TikTok Shop calculates referral fees on item price after seller discount + buyer-paid shipping + platform-funded discounts
  const referralFeeBase = Math.max(0, netSalesPrice + buyerPaidShipping + platformSubsidy);
  const referralRate = Math.max(0, input.referralFeePct) / 100;
  const transactionRate = Math.max(0, input.transactionFeePct) / 100;
  const affiliateRate = clamp(input.affiliateCommissionPct, 0, 100) / 100;
  const affiliateShare = clamp(input.affiliateOrderSharePct, 0, 100) / 100;
  const returnRate = clamp(input.returnRatePct, 0, 100) / 100;
  const unsellableRate = clamp(input.unsellableReturnPct, 0, 100) / 100;
  const adSpendRate = Math.max(0, input.gmvMaxAdSpendPct) / 100;
  const targetMarginRate = clamp(input.targetNetMarginPct, 0, 95) / 100;

  const referralFee = referralFeeBase * referralRate;
  const transactionFee = referralFeeBase * transactionRate;
  const affiliateCommission = netSalesPrice * affiliateRate;
  const blendedAffiliateCommission = affiliateCommission * affiliateShare;

  // TikTok Shop Refund Admin Fee = 20% of original referral fee, capped at $5 (US) / £4 (UK)
  const refundAdminFeePerReturn = Math.min(preset.refundAdminFeeCap, referralFee * 0.2);

  // Per-unit expected return drag: outbound shipping already spent + return shipping loss + refund admin fee + unsellable COGS
  const perReturnDirectLoss =
    Math.max(0, input.fulfillmentCost) +
    Math.max(0, input.returnShippingLoss) +
    refundAdminFeePerReturn +
    Math.max(0, input.cogs + input.packagingCost) * unsellableRate;

  const expectedReturnLossPerUnit = returnRate * perReturnDirectLoss;

  // Net outbound logistics paid by seller (fulfillment minus buyer shipping paid to seller)
  const totalLogisticsCost = Math.max(0, input.fulfillmentCost) - buyerPaidShipping;

  const adSpendPerUnit = netSalesPrice * adSpendRate;
  const sampleAmortizationPerUnit = Math.max(0, input.sampleCostPerUnit);

  const baseNonMarketingCosts =
    Math.max(0, input.cogs) +
    Math.max(0, input.packagingCost) +
    totalLogisticsCost +
    referralFee +
    transactionFee +
    expectedReturnLossPerUnit +
    sampleAmortizationPerUnit;

  // Revenue received by seller (item net price + platform subsidy; buyer shipping already netted against logistics above)
  const sellerItemRevenue = netSalesPrice + platformSubsidy;

  const marginBeforeMarketing = sellerItemRevenue - baseNonMarketingCosts;

  // Worst-case protective view: order driven by an affiliate creator
  const preAdNetProfitAffiliate = marginBeforeMarketing - affiliateCommission;
  const finalNetProfitAffiliate = preAdNetProfitAffiliate - adSpendPerUnit;

  // Blended shop view: weighted by affiliate order share
  const preAdNetProfitBlended = marginBeforeMarketing - blendedAffiliateCommission;
  const finalNetProfitBlended = preAdNetProfitBlended - adSpendPerUnit;

  const revenueDenominator = Math.max(0.01, netSalesPrice);
  const preAdMarginAffiliatePct = (preAdNetProfitAffiliate / revenueDenominator) * 100;
  const finalNetMarginAffiliatePct = (finalNetProfitAffiliate / revenueDenominator) * 100;
  const finalNetMarginBlendedPct = (finalNetProfitBlended / revenueDenominator) * 100;

  // Reverse-engineered guardrails:
  // 1) Break-even affiliate commission % (before ad spend)
  const breakEvenAffiliatePct =
    netSalesPrice > 0 ? Math.max(0, (marginBeforeMarketing / netSalesPrice) * 100) : 0;

  // 2) Max safe affiliate commission % while keeping targetNetMarginPct (before ad spend)
  const maxSafeAffiliatePctForTarget =
    netSalesPrice > 0
      ? Math.max(0, ((marginBeforeMarketing - netSalesPrice * targetMarginRate) / netSalesPrice) * 100)
      : 0;

  // 3) Pure Ad Break-Even ROAS (GMV / max allowable ad spend) on blended shop view
  const breakEvenAdRoas =
    preAdNetProfitBlended > 0.01 ? netSalesPrice / preAdNetProfitBlended : null;

  const allowableAdForTarget = preAdNetProfitBlended - netSalesPrice * targetMarginRate;
  const targetAdRoas =
    allowableAdForTarget > 0.01 ? netSalesPrice / allowableAdForTarget : null;

  // 4) Affiliate-Inclusive GMV Max ROI = GMV / (Ad Cost + Affiliate Cost)
  // Break-even occurs when (Ad Cost + Affiliate Cost) = marginBeforeMarketing
  const breakEvenBlendedRoi =
    marginBeforeMarketing > 0.01 ? netSalesPrice / marginBeforeMarketing : null;

  // Safe GMV Max Target ROI range (protecting target margin without starving the GMV Max delivery algo)
  const recommendedGmvMaxRoiRange =
    breakEvenBlendedRoi !== null
      ? {
          min: round2(Math.max(1.2, breakEvenBlendedRoi * 1.12)),
          max: round2(Math.max(1.5, breakEvenBlendedRoi * 1.32)),
        }
      : null;

  const warnings: string[] = [];
  const combinedTakeRatePct = input.referralFeePct + input.affiliateCommissionPct;

  if (finalNetProfitAffiliate < 0) {
    warnings.push(
      `Bleeding margin on affiliate + ad orders: losing ${preset.currencySymbol}${Math.abs(round2(finalNetProfitAffiliate)).toFixed(2)} per unit (${round2(finalNetMarginAffiliatePct)}%).`,
    );
  }
  if (input.affiliateCommissionPct > breakEvenAffiliatePct) {
    warnings.push(
      `Affiliate commission (${input.affiliateCommissionPct}%) exceeds break-even ceiling (${round2(breakEvenAffiliatePct)}%). Even $0 ad spend loses money!`,
    );
  } else if (input.affiliateCommissionPct > maxSafeAffiliatePctForTarget) {
    warnings.push(
      `Commission (${input.affiliateCommissionPct}%) leaves less than your ${input.targetNetMarginPct}% target margin. Safe ceiling is ${round2(maxSafeAffiliatePctForTarget)}%.`,
    );
  }
  if (combinedTakeRatePct >= 28) {
    warnings.push(
      `High combined platform + creator take rate (${round2(combinedTakeRatePct)}%). Watch GMV Max double-dipping closely.`,
    );
  }
  if (input.gmvMaxAdSpendPct > 0 && input.affiliateCommissionPct > 0 && finalNetProfitAffiliate < 0 && finalNetProfitBlended > 0) {
    warnings.push(
      `GMV Max Double-Dip Alert: Blended store profit looks positive, but orders hit by BOTH affiliate commission and GMV Max ad spend lose money.`,
    );
  }
  if (input.returnRatePct >= 10) {
    warnings.push(
      `High return rate (${input.returnRatePct}%) adds ${preset.currencySymbol}${round2(expectedReturnLossPerUnit).toFixed(2)} hidden drag per order.`,
    );
  }

  let status: ProfitCalcResult['status'] = 'healthy';
  if (finalNetProfitAffiliate < 0 || finalNetProfitBlended < 0) {
    status = 'bleeding';
  } else if (finalNetMarginAffiliatePct < input.targetNetMarginPct) {
    status = 'thin';
  }

  return {
    grossCustomerPrice: round2(retailPrice + buyerPaidShipping),
    netSalesPrice: round2(netSalesPrice),
    referralFeeBase: round2(referralFeeBase),
    referralFee: round2(referralFee),
    transactionFee: round2(transactionFee),
    affiliateCommission: round2(affiliateCommission),
    blendedAffiliateCommission: round2(blendedAffiliateCommission),
    refundAdminFeePerReturn: round2(refundAdminFeePerReturn),
    expectedReturnLossPerUnit: round2(expectedReturnLossPerUnit),
    totalLogisticsCost: round2(totalLogisticsCost),
    adSpendPerUnit: round2(adSpendPerUnit),
    sampleAmortizationPerUnit: round2(sampleAmortizationPerUnit),
    preAdNetProfitAffiliate: round2(preAdNetProfitAffiliate),
    preAdMarginAffiliatePct: round2(preAdMarginAffiliatePct),
    finalNetProfitAffiliate: round2(finalNetProfitAffiliate),
    finalNetMarginAffiliatePct: round2(finalNetMarginAffiliatePct),
    preAdNetProfitBlended: round2(preAdNetProfitBlended),
    finalNetProfitBlended: round2(finalNetProfitBlended),
    finalNetMarginBlendedPct: round2(finalNetMarginBlendedPct),
    maxSafeAffiliatePctForTarget: round2(maxSafeAffiliatePctForTarget),
    breakEvenAffiliatePct: round2(breakEvenAffiliatePct),
    breakEvenAdRoas: breakEvenAdRoas !== null ? round2(breakEvenAdRoas) : null,
    targetAdRoas: targetAdRoas !== null ? round2(targetAdRoas) : null,
    breakEvenBlendedRoi: breakEvenBlendedRoi !== null ? round2(breakEvenBlendedRoi) : null,
    recommendedGmvMaxRoiRange,
    status,
    warnings,
  };
}

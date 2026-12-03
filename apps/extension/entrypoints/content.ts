import type { DetectedSellerPageData, SampleStage, ShopRegion } from '@marginseed/core';

function cleanText(raw: string | null | undefined): string {
  return (raw ?? '').replace(/\s+/g, ' ').trim();
}

function parseCompactNumber(raw: string): number | null {
  const match = raw.replace(/,/g, '').match(/([0-9]+(?:\.[0-9]+)?)\s*([kmb])?/i);
  if (!match) return null;
  const base = Number.parseFloat(match[1]);
  if (!Number.isFinite(base)) return null;
  const suffix = (match[2] ?? '').toLowerCase();
  if (suffix === 'k') return Math.round(base * 1000);
  if (suffix === 'm') return Math.round(base * 1_000_000);
  if (suffix === 'b') return Math.round(base * 1_000_000_000);
  return Math.round(base * 100) / 100;
}

function detectRegion(url: string, bodyText: string): ShopRegion {
  if (/seller-uk|shop_region=GB|region=UK/i.test(url)) return 'UK';
  if (bodyText.includes('£') && !bodyText.includes('$')) return 'UK';
  return 'US';
}

function detectPageType(url: string, bodyText: string): DetectedSellerPageData['pageType'] {
  const lowerUrl = url.toLowerCase();
  const lowerText = bodyText.slice(0, 2000).toLowerCase();
  if (lowerUrl.includes('sample') || lowerText.includes('sample request')) {
    return 'sample_requests';
  }
  if (lowerUrl.includes('creator') || lowerUrl.includes('affiliate')) {
    return 'creator_profile';
  }
  if (lowerUrl.includes('finance') || lowerUrl.includes('statement') || lowerUrl.includes('settlement')) {
    return 'finance';
  }
  if (lowerUrl.includes('product') || lowerUrl.includes('manage')) {
    return 'product_manage';
  }
  return 'unknown';
}

function inferStageFromRowText(text: string): SampleStage | undefined {
  const t = text.toLowerCase();
  if (t.includes('completed') || t.includes('posted')) return 'posted';
  if (t.includes('delivered')) return 'delivered';
  if (t.includes('shipped') || t.includes('in transit')) return 'shipped';
  if (t.includes('ready to ship') || t.includes('approved')) return 'approved';
  if (t.includes('pending') || t.includes('to review')) return 'pending';
  return undefined;
}

/**
 * 100% READ-ONLY DOM scanner for TikTok Seller Center & Affiliate Center.
 * Never automates clicks, invites, approvals, or DMs.
 */
function scanSellerCenterDocument(doc: Document, url: string): DetectedSellerPageData {
  const bodyText = cleanText(doc.body?.innerText ?? '');
  const region = detectRegion(url, bodyText);
  const pageType = detectPageType(url, bodyText);

  // Try to detect focused product price / commission when seller is viewing a product or collab plan
  const priceMatch = bodyText.match(/(?:\$|£)\s*([0-9]+(?:\.[0-9]{2}))/);
  const commMatch = bodyText.match(/commission(?:\s*rate)?\s*[:\-]?\s*([0-9]+(?:\.[0-9]+)?)\s*%/i);
  const titleEl =
    doc.querySelector('[data-e2e*="product-title"], [data-testid*="product-name"], h1, h2') ?? null;
  const candidateTitle = cleanText(titleEl?.textContent);

  const detectedCreators: DetectedSellerPageData['detectedCreators'] = [];
  const seenHandles = new Set<string>();

  // Scan table rows & card containers that mention @handles or creator attributes
  const containers = Array.from(
    doc.querySelectorAll('tr, [role="row"], [data-e2e*="creator"], [data-testid*="sample"], [class*="creator-card"], [class*="sample-row"]'),
  );

  for (const el of containers) {
    if (detectedCreators.length >= 30) break;
    const text = cleanText(el.textContent);
    if (text.length < 4 || text.length > 1500) continue;

    const handleMatch =
      text.match(/@([a-zA-Z0-9._]{2,30})/) ??
      el.querySelector('[data-creator-handle]')?.getAttribute('data-creator-handle')?.match(/^@?([a-zA-Z0-9._]{2,30})$/);

    if (!handleMatch?.[1]) continue;
    const handle = `@${handleMatch[1]}`;
    const key = handle.toLowerCase();
    if (seenHandles.has(key)) continue;
    seenHandles.add(key);

    const followerMatch = text.match(/([0-9]+(?:\.[0-9]+)?\s*[kmb]?)\s*(?:followers|fans)/i);
    const gmvMatch =
      text.match(/(?:gmv|sales)\s*[:\-]?\s*(?:\$|£)\s*([0-9,.]+\s*[kmb]?)/i) ??
      text.match(/(?:\$|£)\s*([0-9,.]+\s*[kmb]?)\s*(?:gmv|l30d)/i);
    const sprMatch = text.match(/(?:spr|post\s*rate|fulfillment)\s*[:\-]?\s*([0-9]+(?:\.[0-9]+)?)\s*%/i);

    const skuNode = el.querySelector('[data-sku-name], [data-e2e*="product-name"], [class*="product-name"]');
    const skuName = cleanText(skuNode?.textContent) || undefined;
    const isRepeatRequest = /repeat\s*request|requested\s*before|duplicate/i.test(text);

    detectedCreators.push({
      creatorHandle: handle,
      followers: followerMatch ? parseCompactNumber(followerMatch[1]) : null,
      l30dGmv: gmvMatch ? parseCompactNumber(gmvMatch[1]) : null,
      samplePostRatePct: sprMatch ? Number.parseFloat(sprMatch[1]) : null,
      skuName,
      isRepeatRequest,
      stageHint: inferStageFromRowText(text),
    });
  }

  // Fallback for single creator profile page if no table rows matched
  if (detectedCreators.length === 0) {
    const profileHandle = bodyText.match(/@([a-zA-Z0-9._]{2,30})/);
    if (profileHandle?.[1]) {
      const followerMatch = bodyText.match(/([0-9]+(?:\.[0-9]+)?\s*[kmb]?)\s*(?:followers|fans)/i);
      const gmvMatch = bodyText.match(/(?:gmv|30d\s*sales)\s*[:\-]?\s*(?:\$|£)\s*([0-9,.]+\s*[kmb]?)/i);
      const sprMatch = bodyText.match(/(?:spr|post\s*rate|fulfillment)\s*[:\-]?\s*([0-9]+(?:\.[0-9]+)?)\s*%/i);
      detectedCreators.push({
        creatorHandle: `@${profileHandle[1]}`,
        followers: followerMatch ? parseCompactNumber(followerMatch[1]) : null,
        l30dGmv: gmvMatch ? parseCompactNumber(gmvMatch[1]) : null,
        samplePostRatePct: sprMatch ? Number.parseFloat(sprMatch[1]) : null,
        stageHint: 'pending',
      });
    }
  }

  return {
    pageType,
    url,
    region,
    productName: candidateTitle.length > 3 && candidateTitle.length < 140 ? candidateTitle : undefined,
    retailPrice: priceMatch ? Number.parseFloat(priceMatch[1]) : undefined,
    commissionPct: commMatch ? Number.parseFloat(commMatch[1]) : undefined,
    detectedCreators,
    extractedAt: new Date().toISOString(),
  };
}

export default defineContentScript({
  matches: [
    'https://seller-us.tiktok.com/*',
    'https://seller-uk.tiktok.com/*',
    'https://seller.tiktok.com/*',
    'https://affiliate-us.tiktok.com/*',
    'https://affiliate.tiktok.com/*',
  ],
  main() {
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message?.type === 'SCAN_TIKTOK_SELLER_PAGE') {
        try {
          const data = scanSellerCenterDocument(document, window.location.href);
          sendResponse({ ok: true, data });
        } catch (err) {
          sendResponse({
            ok: false,
            error: err instanceof Error ? err.message : 'Failed to read Seller Center page',
          });
        }
        return true;
      }
      return false;
    });
  },
});

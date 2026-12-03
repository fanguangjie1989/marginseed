/**
 * Cloudflare Pages Function: POST /api/waitlist
 * Zero-cost edge email capture for MarginSeed Early Access / Founding Seller Pass.
 *
 * Supports 3 plug-and-play persistence backends via Cloudflare Pages Environment Variables:
 *   1. Supabase (Recommended): SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (table: waitlist_signups)
 *   2. Cloudflare KV: bind KV namespace as WAITLIST_KV
 *   3. Webhook / Slack / Discord / Zapier: WAITLIST_WEBHOOK_URL
 */

interface WaitlistPayload {
  email?: string;
  gmvTier?: string;
  topPain?: string;
  source?: string;
}

interface Env {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  WAITLIST_WEBHOOK_URL?: string;
  WAITLIST_KV?: {
    put(key: string, value: string): Promise<void>;
  };
}

interface PagesContext {
  request: Request;
  env: Env;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export const onRequestPost = async (context: PagesContext): Promise<Response> => {
  try {
    const body = (await context.request.json()) as WaitlistPayload;
    const email = String(body.email ?? '').trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      return jsonResponse({ ok: false, error: 'Please enter a valid work email address.' }, 400);
    }

    const record = {
      email,
      gmv_tier: String(body.gmvTier ?? 'unknown').slice(0, 40),
      top_pain: String(body.topPain ?? 'unknown').slice(0, 60),
      source: String(body.source ?? 'web_landing').slice(0, 60),
      country: context.request.headers.get('CF-IPCountry') ?? 'unknown',
      created_at: new Date().toISOString(),
    };

    const storedTargets: string[] = [];

    // Target 1: Supabase Postgres (Free tier, 500MB)
    if (context.env.SUPABASE_URL && context.env.SUPABASE_SERVICE_ROLE_KEY) {
      const sbRes = await fetch(
        `${context.env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/waitlist_signups`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: context.env.SUPABASE_SERVICE_ROLE_KEY,
            Authorization: `Bearer ${context.env.SUPABASE_SERVICE_ROLE_KEY}`,
            Prefer: 'resolution=merge-duplicates,return=minimal',
          },
          body: JSON.stringify(record),
        },
      );
      if (sbRes.ok) {
        storedTargets.push('supabase');
      } else {
        console.error('Supabase waitlist insert failed:', sbRes.status, await sbRes.text());
      }
    }

    // Target 2: Cloudflare KV namespace (Free tier, 100k reads / 1k writes per day)
    if (context.env.WAITLIST_KV) {
      await context.env.WAITLIST_KV.put(`lead:${email}`, JSON.stringify(record));
      storedTargets.push('kv');
    }

    // Target 3: Optional real-time notification webhook (Discord / Slack / Zapier / n8n)
    if (context.env.WAITLIST_WEBHOOK_URL) {
      const whRes = await fetch(context.env.WAITLIST_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: `🌱 New MarginSeed Lead: **${record.email}** | GMV: ${record.gmv_tier} | Pain: ${record.top_pain} | Country: ${record.country}`,
          ...record,
        }),
      });
      if (whRes.ok) {
        storedTargets.push('webhook');
      }
    }

    if (storedTargets.length === 0) {
      return jsonResponse(
        {
          ok: false,
          code: 'NO_STORAGE_CONFIGURED',
          error:
            'Waitlist backend is deployed, but no storage env var (SUPABASE_URL, WAITLIST_KV, or WAITLIST_WEBHOOK_URL) is configured yet.',
        },
        503,
      );
    }

    return jsonResponse({
      ok: true,
      message: "You're on the Founding Seller list!",
      targets: storedTargets,
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to process request.',
      },
      500,
    );
  }
};

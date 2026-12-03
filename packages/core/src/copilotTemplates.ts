import type { FollowUpStageKey, OutreachDraft, SampleRecord } from './types.ts';

function cleanCreatorFirstName(handle: string): string {
  const bare = handle.replace(/^@/, '').split(/[._\d]/)[0] || handle.replace(/^@/, '');
  if (!bare) return 'there';
  return bare.charAt(0).toUpperCase() + bare.slice(1);
}

/**
 * Generates high-converting, non-spammy Human-in-the-Loop English DM drafts ($0 local engine).
 * Strictly copy-to-clipboard — ZERO automated mass clicking or spam bots.
 */
export function buildLocalOutreachDraft(
  sample: SampleRecord,
  stageKey: FollowUpStageKey,
  brandName: string,
  daysRemaining?: number | null,
): OutreachDraft {
  const firstName = cleanCreatorFirstName(sample.creatorHandle);
  const product = sample.skuName;
  const comm = sample.commissionRatePct;
  const brand = brandName.trim() || 'our team';

  switch (stageKey) {
    case 'day1_unboxing':
      return {
        stageKey,
        title: 'Day 1 · Friendly Unboxing Check-In',
        subjectHint: 'Zero pressure — verify safe delivery & prime filming ideas',
        engineUsed: 'template',
        message: `Hey ${firstName}! Quick note from ${brand} — looks like your ${product} sample just landed. Hope it arrived safely! No rush at all, just wanted to make sure everything came intact and let you know we're happy to bump you into a higher Target Collab tier once your video goes live. Let me know if you have any questions about the product!`,
      };

    case 'day7_hook_nudge':
      return {
        stageKey,
        title: 'Day 7 · Soft Nudge + 3 Proven Video Hooks',
        subjectHint: 'Reduces creator writer’s block — highest reply-to-post lift',
        engineUsed: 'template',
        message: `Hey ${firstName}! Hope you've been loving the ${product} so far. To save you brainstorming time, here are 3 quick hooks converting crazy well for our affiliates right now (you earn ${comm}% on every order):\n\n1. "I tested this viral ${product} for 7 days so you don't waste your money..."\n2. "Stop scrolling if you've been struggling with [main pain point] — watch this quick test."\n3. "Honest 15-second demo of why everyone is switching to ${product}."\n\nNo scripted vibe needed — authentic 20–30s clips are converting best for us! Let me know if you want us to put Spark Ad spend behind your post once it's live.`,
      };

    case 'day12_spr_warning': {
      const leftText =
        daysRemaining != null && daysRemaining > 0
          ? `about ${daysRemaining} day(s) left`
          : 'just passed the 14-day window';
      return {
        stageKey,
        title: 'Day 12+ · Polite 14-Day TikTok SPR Policy Reminder',
        subjectHint: 'Protects creator’s TikTok Sample Post Rate (SPR) without sounding pushy',
        engineUsed: 'template',
        message: `Hey ${firstName}, friendly heads-up from ${brand} — TikTok Shop's 14-day sample window for your ${product} has ${leftText}. Even a quick 15-second honest showcase or unboxing clip counts so your creator Sample Post Rate (SPR) and future free sample eligibility stay protected!\n\nIf you need a few extra days, you can tap "Request 7-day extension" inside your TikTok sample order details — totally fine with us. Just wanted to look out for your account!`,
      };
    }

    case 'post_video_scale':
      return {
        stageKey,
        title: 'Post-Video · Scale Winner (Higher Comm + Spark Ad Code)',
        subjectHint: 'Turn proven cash-cow creators into repeatable Target Collabs',
        engineUsed: 'template',
        message: `Hey ${firstName}! Huge thank you for the awesome video on ${product} — your audience is clearly loving it (${sample.attributedUnits} orders already!).\n\nWe'd love to scale this together:\n1. Can you share the 30-day Spark Ad authorization code so we can put paid ad budget behind your clip (you still earn full affiliate commission on boosted sales)?\n2. We'd like to move you onto a private Target Collaboration at ${Math.min(30, comm + 3)}% commission + priority samples for our next launch.\n\nLet me know if you're in! — ${brand}`,
      };
  }
}

/**
 * Builds a structured prompt for Chrome Built-in Gemini Nano / BYOK LLM / Copy-to-ChatGPT ($0).
 */
export function buildAICopilotPrompt(
  sample: SampleRecord,
  stageKey: FollowUpStageKey,
  brandName: string,
  voice: 'friendly_founder' | 'concise_ops' | 'high_energy',
  daysRemaining?: number | null,
): string {
  return [
    `You are a TikTok Shop affiliate manager for "${brandName || 'our brand'}".`,
    `Write ONE short, natural, human-sounding TikTok DM (under 95 words) that does NOT sound like a mass spam bot.`,
    `Tone: ${voice.replace('_', ' ')}.`,
    `Stage goal: ${stageKey}.`,
    `Creator handle: ${sample.creatorHandle}`,
    `Product sent: ${sample.skuName}`,
    `Affiliate commission: ${sample.commissionRatePct}%`,
    `Days remaining in TikTok's 14-day posting window: ${daysRemaining ?? 'N/A'}`,
    `Creator orders so far: ${sample.attributedUnits}`,
    `Extra seller notes: ${sample.notes || 'None'}`,
    `Rules:`,
    `- Never use corporate buzzwords ("synergy", "thrilled to partner", "reach out").`,
    `- Keep it warm, peer-to-peer, and easy to reply to.`,
    `- If stage is day7_hook_nudge, include 2 short punchy 3-second TikTok hook ideas.`,
    `- If stage is day12_spr_warning, gently remind them about TikTok's 14-day Sample Post Rate (SPR) rule and the 7-day extension option.`,
    `- Return ONLY the plain DM text, ready to copy-paste.`,
  ].join('\n');
}

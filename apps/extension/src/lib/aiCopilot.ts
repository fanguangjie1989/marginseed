import {
  buildAICopilotPrompt,
  buildLocalOutreachDraft,
  type FollowUpStageKey,
  type MarginSeedSettings,
  type OutreachDraft,
  type SampleRecord,
} from '@marginseed/core';

interface ChromeLanguageModelSession {
  prompt: (input: string) => Promise<string>;
  destroy?: () => void;
}

interface ChromeLanguageModelGlobal {
  availability?: (opts?: Record<string, unknown>) => Promise<string>;
  create?: (opts?: Record<string, unknown>) => Promise<ChromeLanguageModelSession>;
}

function getChromeLanguageModel(): ChromeLanguageModelGlobal | null {
  const lm = (globalThis as unknown as { LanguageModel?: ChromeLanguageModelGlobal }).LanguageModel;
  return lm && typeof lm.create === 'function' ? lm : null;
}

export async function detectChromeNanoStatus(): Promise<'available' | 'downloadable' | 'unavailable'> {
  try {
    const lm = getChromeLanguageModel();
    if (!lm?.availability) return 'unavailable';
    // Explicitly declare English output language to satisfy Chrome 148+/158 safety attestation without console warnings
    const status = await lm.availability({
      expectedOutputs: [{ type: 'text', languages: ['en'] }],
    });
    if (status === 'available' || status === 'readily') return 'available';
    if (status === 'downloadable' || status === 'after-download') return 'downloadable';
    return 'unavailable';
  } catch {
    return 'unavailable';
  }
}

async function runChromeNano(prompt: string): Promise<string> {
  const lm = getChromeLanguageModel();
  if (!lm?.create) throw new Error('Chrome Built-in Gemini Nano is unavailable on this browser.');
  const session = await lm.create({
    expectedOutputs: [{ type: 'text', languages: ['en'] }],
  });
  try {
    return (await session.prompt(prompt)).trim();
  } finally {
    session.destroy?.();
  }
}

async function runByokGemini(apiKey: string, prompt: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.65, maxOutputTokens: 260 },
    }),
  });
  if (!res.ok) {
    throw new Error(`Gemini API error (${res.status}). Check your BYOK API key.`);
  }
  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!text) throw new Error('Gemini returned empty draft.');
  return text;
}

async function runByokOpenAI(apiKey: string, prompt: string): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      temperature: 0.65,
      max_tokens: 240,
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!res.ok) {
    throw new Error(`OpenAI API error (${res.status}). Check your BYOK API key.`);
  }
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = json.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('OpenAI returned empty draft.');
  return text;
}

/**
 * Generates a Zero-Ban Human-in-the-Loop outreach/follow-up DM draft using the configured engine tier.
 * Always falls back safely to $0 local proven templates if AI is unavailable.
 */
export async function generateSmartOutreachDraft(
  sample: SampleRecord,
  stageKey: FollowUpStageKey,
  settings: MarginSeedSettings,
  daysRemaining?: number | null,
): Promise<OutreachDraft> {
  const baseTemplate = buildLocalOutreachDraft(sample, stageKey, settings.brandName, daysRemaining);
  if (settings.aiMode === 'template-only') {
    return baseTemplate;
  }

  const prompt = buildAICopilotPrompt(
    sample,
    stageKey,
    settings.brandName,
    settings.brandVoice,
    daysRemaining,
  );

  if (settings.aiMode === 'byok-gemini' && settings.geminiApiKey.trim()) {
    const text = await runByokGemini(settings.geminiApiKey, prompt);
    return { ...baseTemplate, message: text, engineUsed: 'byok-gemini' };
  }

  if (settings.aiMode === 'byok-openai' && settings.openaiApiKey.trim()) {
    const text = await runByokOpenAI(settings.openaiApiKey, prompt);
    return { ...baseTemplate, message: text, engineUsed: 'byok-openai' };
  }

  if (settings.aiMode === 'chrome-nano' || settings.aiMode === 'auto') {
    const nanoStatus = await detectChromeNanoStatus();
    if (nanoStatus === 'available') {
      try {
        const text = await runChromeNano(prompt);
        return { ...baseTemplate, message: text, engineUsed: 'chrome-nano' };
      } catch {
        // Fallback smoothly below
      }
    }
    if (settings.aiMode === 'auto') {
      if (settings.geminiApiKey.trim()) {
        try {
          const text = await runByokGemini(settings.geminiApiKey, prompt);
          return { ...baseTemplate, message: text, engineUsed: 'byok-gemini' };
        } catch {
          return baseTemplate;
        }
      }
      if (settings.openaiApiKey.trim()) {
        try {
          const text = await runByokOpenAI(settings.openaiApiKey, prompt);
          return { ...baseTemplate, message: text, engineUsed: 'byok-openai' };
        } catch {
          return baseTemplate;
        }
      }
    }
  }

  return baseTemplate;
}

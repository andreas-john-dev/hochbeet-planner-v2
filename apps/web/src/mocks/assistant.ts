import {
  type AssistantAccountDeletedResponse,
  AssistantAccountRequestSchema,
  ASSISTANT_BLOCKED_MESSAGES,
  ASSISTANT_GROUPS,
  type AssistantEvent,
  type AssistantForgetResponse,
  type AssistantMemoriesResponse,
  AssistantMemoryRequestSchema,
  AssistantRequestSchema,
  type Locale,
  type Suggestion,
} from '@hochbeet/contracts';
import { errorText, json, parseJson, route, type Route } from '@/lib/local-api/router';
import { ASSISTANT_PATH } from '@/lib/assistant';
import type { MockUser } from './handlers';
import type { MockStore } from './store';

/** Questions per day, like the agent's default quota. */
export const MOCK_ASSISTANT_DAILY_LIMIT = 20;

/** Pause between two chunks, so the answer visibly streams in and can be cancelled. */
const CHUNK_DELAY_MS = 150;

/**
 * The fixed answer of the mock in the request's language, in chunks and with a bold word;
 * mentions the bed when the question has one.
 */
export function mockAnswer(bedId: string | undefined, language: Locale = 'de'): string[] {
  if (language === 'en') {
    return [
      'Happy to help! ',
      ...(bedId ? ['I have looked at your bed. '] : []),
      'Tomatoes get on well with **Ba',
      'sil**, ',
      'but keep 50 cm between the plants.',
    ];
  }
  return [
    'Gern! ',
    ...(bedId ? ['Ich habe mir dein Beet angesehen. '] : []),
    // Markdown like the real assistant; the closing stars come in the next chunk.
    'Tomaten vertragen sich gut mit **Basili',
    'kum**, ',
    'halte aber 50 cm Abstand zwischen den Pflanzen.',
  ];
}

const REASONS: Record<Locale, [string, string]> = {
  de: [
    'Kopfsalat wächst schnell und füllt die Lücke zwischen den Reihen.',
    'Radieschen sind nach wenigen Wochen erntereif.',
  ],
  en: [
    'Lettuce grows quickly and fills the gap between the rows.',
    'Radishes are ready to harvest after a few weeks.',
  ],
};

/**
 * Fixed suggestions of the mock (free spots of the e2e example bed, week of 5 October 2026):
 * a lettuce and a row of radishes, with reasons in the request's language.
 */
export function mockSuggestions(language: Locale = 'de'): Suggestion[] {
  const [lettuce, radishes] = REASONS[language];
  return [
    {
      plantId: '01M49THV00RK9E9PC83NEE87CJ',
      kind: 'SINGLE',
      x: 130,
      y: 50,
      startDate: '2026-10-05',
      reason: lettuce,
    },
    {
      plantId: '01M49THV00NAC3VGAMQF7XGNWF',
      kind: 'ROW',
      x: 145,
      y: 35,
      orientation: 'V',
      lengthCm: 30,
      startDate: '2026-10-05',
      reason: radishes,
    },
  ];
}

export const MOCK_SUGGESTION_SUMMARY: Record<Locale, string> = {
  de: 'Zwei Vorschläge für die freie Fläche in der Mitte.',
  en: 'Two suggestions for the free space in the middle.',
};

/** The agent's own refusals (agents/bed-assistant/…/messages.py), in both languages. */
const REFUSALS: Record<Locale, { notEnabled: string; bedRequired: string; quota: string }> = {
  de: {
    notEnabled: 'Der Assistent ist noch nicht für dein Konto freigeschaltet.',
    bedRequired: 'Für Pflanzvorschläge brauche ich ein Beet.',
    quota: `Du hast heute schon ${String(MOCK_ASSISTANT_DAILY_LIMIT)} Fragen gestellt. Morgen geht es weiter.`,
  },
  en: {
    notEnabled: 'The assistant has not been enabled for your account yet.',
    bedRequired: 'I need a bed for planting suggestions.',
    quota: `You have already asked ${String(MOCK_ASSISTANT_DAILY_LIMIT)} questions today. You can continue tomorrow.`,
  },
};

/** The request's language, also before it is valid, like the agent; German without one. */
const languageOf = (raw: unknown): Locale =>
  raw && typeof raw === 'object' && 'language' in raw && raw.language === 'en' ? 'en' : 'de';

/**
 * Questions with this word stand for what the real guardrail blocks (an off-topic question or
 * a prompt attack): the mock answers with the guardrail's message, as the agent does.
 */
export const MOCK_BLOCKED_WORD = 'Fußball';

const isBlocked = (message: string) =>
  message.toLowerCase().includes(MOCK_BLOCKED_WORD.toLowerCase());

const sse = (event: AssistantEvent) => `data: ${JSON.stringify(event)}\n\n`;

/**
 * Statements about the user ("Ich mag keinen Fenchel.") are what the real memory extracts
 * preferences from; the mock simply remembers them as they are.
 */
export const isPreference = (message: string) => /^ich\b/i.test(message.trim());

/**
 * The Beet-Assistent without AWS for the dev server and Playwright: same checks and statuses
 * as the agent (403 without group, 400, 429 over the daily limit), then a fixed answer as
 * server-sent events, chunk by chunk; a question with `MOCK_BLOCKED_WORD` gets the guardrail's
 * message instead (still counted, like in the agent). Lists and forgets remembered preferences
 * like the agent (without counting questions). Answers, suggestions and refusals come in the
 * request's `language`; `view` is checked like the other fields but answered the same in both
 * views (the app makes suggestions fit the simple view when it takes them over).
 */
export function assistantRoutes(store: MockStore, user: MockUser): Route[] {
  return [
    route('POST', ASSISTANT_PATH, async ({ request }) => {
      const raw: unknown = await request
        .clone()
        .json()
        .catch(() => undefined);
      const language = languageOf(raw);
      const refusals = REFUSALS[language];
      if (!user.groups.some((g) => (ASSISTANT_GROUPS as readonly string[]).includes(g))) {
        return errorText(refusals.notEnabled, 403);
      }
      // Account deletion (T-84): memory and quota of the caller, like the agent.
      if (raw && typeof raw === 'object' && 'account' in raw) {
        const account = await parseJson(request, AssistantAccountRequestSchema);
        if (account.response) return account.response;
        return json<AssistantAccountDeletedResponse>({
          memories: store.forget(user.id),
          events: 0,
          quotaDays: store.clearAssistantQuota(user.id),
        });
      }
      if (raw && typeof raw === 'object' && 'memory' in raw) {
        const memory = await parseJson(request, AssistantMemoryRequestSchema);
        if (memory.response) return memory.response;
        if (memory.data.memory === 'list') {
          return json<AssistantMemoriesResponse>({ memories: store.readMemories(user.id) });
        }
        return json<AssistantForgetResponse>({ memories: store.forget(user.id), events: 0 });
      }
      const parsed = await parseJson(request, AssistantRequestSchema);
      if (parsed.response) return parsed.response;
      if (parsed.data.suggest && !parsed.data.bedId) {
        return errorText(refusals.bedRequired, 400);
      }
      const remaining = store.takeAssistantQuestion(
        user.id,
        new Date().toISOString().slice(0, 10),
        MOCK_ASSISTANT_DAILY_LIMIT,
      );
      if (remaining === undefined) return errorText(refusals.quota, 429);
      const suggest = parsed.data.suggest === true && parsed.data.bedId !== undefined;
      const blocked = isBlocked(parsed.data.message);
      if (!suggest && !blocked && isPreference(parsed.data.message)) {
        store.remember(user.id, {
          id: crypto.randomUUID(),
          text: parsed.data.message,
          createdAt: new Date().toISOString(),
        });
      }
      const chunks = blocked
        ? [ASSISTANT_BLOCKED_MESSAGES[language].input]
        : suggest
          ? [MOCK_SUGGESTION_SUMMARY[language]]
          : mockAnswer(parsed.data.bedId, language);
      const encoder = new TextEncoder();
      let cancelled = false;
      const body = new ReadableStream<Uint8Array>({
        async start(controller) {
          for (const text of chunks) {
            await new Promise((resolve) => setTimeout(resolve, CHUNK_DELAY_MS));
            if (cancelled) return;
            controller.enqueue(encoder.encode(sse({ text })));
          }
          if (suggest) {
            controller.enqueue(
              encoder.encode(
                sse({ suggestions: blocked ? [] : mockSuggestions(language), warnings: [] }),
              ),
            );
          }
          controller.enqueue(encoder.encode(sse({ done: true, remaining })));
          controller.close();
        },
        cancel() {
          cancelled = true;
        },
      });
      return new Response(body, {
        headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' },
      });
    }),
  ];
}

import Anthropic from '@anthropic-ai/sdk';
import { brief, tools } from '@hkp/guide';

/**
 * The way from the page to the model. It adds what the page may not choose: which model it is, what that is told and which
 * tools it has. The tools themselves run in the page, because that is where the universe is.
 */
const MODEL = 'anthropic/claude-opus-5.6';
const DOOR = 'https://ai-gateway.vercel.sh';
/** One conversation is no longer than this, in letters and in messages. */
const [LETTERS, MESSAGES] = [600_000, 120];

// only previews answer. They are behind the sign-in of the owner, and the live site is open to everybody.
const on = (): boolean => process.env.VERCEL_ENV === 'preview';
const json = (body: unknown, status = 200): Response =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export function GET(): Response {
  return json({ on: on() });
}

const BLOCKS = new Set(['text', 'tool_use', 'tool_result', 'thinking', 'redacted_thinking']);
/** Whether something can be a conversation between a reader and the guide, and nothing else. */
export function isTalk(v: unknown): v is Anthropic.MessageParam[] {
  return (
    Array.isArray(v) &&
    v.length > 0 &&
    v.length <= MESSAGES &&
    v.every(
      (m, i) =>
        m?.role === (i % 2 ? 'assistant' : 'user') &&
        Array.isArray(m.content) &&
        m.content.every((b: { type?: string } | null) => !!b?.type && BLOCKS.has(b.type)),
    ) &&
    v.at(-1).role === 'user'
  );
}

export async function POST(request: Request): Promise<Response> {
  if (!on()) return json({ error: 'The guide only answers on previews.' }, 403);
  // a page somewhere else must not be able to ask in the name of whoever is signed in here
  const from = request.headers.get('sec-fetch-site');
  if (from && from !== 'same-origin') return json({ error: 'Ask from the page itself.' }, 403);
  const token = request.headers.get('x-vercel-oidc-token');
  if (!token) return json({ error: 'There is no way to the model from here.' }, 503);
  const text = await request.text();
  if (text.length > LETTERS) return json({ error: 'That conversation is too long.' }, 413);
  let messages: unknown;
  try {
    messages = JSON.parse(text)?.messages;
  } catch {}
  if (!isTalk(messages)) return json({ error: 'That is not a conversation.' }, 400);

  const client = new Anthropic({ apiKey: token, baseURL: DOOR });
  const talk = client.messages.stream(
    {
      ...{ model: MODEL, max_tokens: 16_000 },
      thinking: { type: 'adaptive' },
      output_config: { effort: 'medium' },
      cache_control: { type: 'ephemeral' },
      system: brief,
      tools: tools as unknown as Anthropic.Tool[],
      messages,
    },
    { signal: request.signal },
  );
  const write = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(to) {
      // nothing is said for a while when it thinks, and a line now and then keeps the way open
      const beat = setInterval(() => to.enqueue(write.encode('\n')), 5000);
      try {
        const { content, stop_reason } = await talk.finalMessage();
        to.enqueue(write.encode(JSON.stringify({ content, stop_reason })));
      } catch (e) {
        const unpaid = e instanceof Anthropic.APIError && e.status === 402;
        // the reader is told that it failed, and why stays in the log
        console.error(e instanceof Anthropic.APIError ? `The model answered ${e.status}: ${e.message}` : e);
        to.enqueue(write.encode(JSON.stringify({ error: 'The model could not be reached.', unpaid })));
      } finally {
        clearInterval(beat);
        to.close();
      }
    },
    cancel: () => talk.abort(),
  });
  return new Response(body, {
    headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' },
  });
}

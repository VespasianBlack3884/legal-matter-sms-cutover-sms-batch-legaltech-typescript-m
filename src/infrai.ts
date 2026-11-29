const BASE_URL = process.env.INFRAI_BASE_URL ?? "https://api.infrai.cc";

type InfraiEnvelope<T> = {
  ok: boolean;
  data?: T;
  error?: { code?: string; message?: string; hint?: string };
  metadata?: Record<string, unknown>;
};

export class InfraiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: InfraiEnvelope<never>["error"];

  constructor(
    code: string,
    status: number,
    details?: InfraiEnvelope<never>["error"],
  ) {
    super(details?.message ?? details?.hint ?? code);
    this.name = "InfraiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

function retryDelay(response: Response, attempt: number): number {
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return seconds * 1000;
    const dateDelay = Date.parse(retryAfter) - Date.now();
    if (dateDelay > 0) return dateDelay;
  }
  return 250 * 2 ** attempt;
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  const key = process.env.INFRAI_API_KEY;
  if (!key) throw new Error("INFRAI_API_KEY is required");

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        ...init.headers,
      },
    });

    let envelope: InfraiEnvelope<T>;
    try {
      envelope = (await response.json()) as InfraiEnvelope<T>;
    } catch {
      throw new Error(`Infrai returned a non-JSON response (${response.status})`);
    }

    if (!envelope.ok) {
      if (response.status === 429 && attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, retryDelay(response, attempt)));
        continue;
      }
      throw new InfraiError(envelope.error?.code ?? "INFRAI_REQUEST_REJECTED", response.status, envelope.error);
    }
    if (response.status >= 500) throw new Error(`Infrai transport error (${response.status})`);
    if (envelope.data === undefined) throw new Error("Infrai response did not include data");
    return envelope.data;
  }
  throw new Error("Retry budget exhausted");
}

type QueueMessage = { payload: Record<string, unknown> };
type SmsMessage = { to: string; text: string };
type BatchSmsResult = { messages: Array<{ message_id: string; status?: string }> };

export const infrai = {
  queue: {
    publish_batch: (queue: string, messages: QueueMessage[], idempotencyKey: string) =>
      request<{ message_ids: string[] }>("/v1/queue/publish_batch", {
        method: "POST",
        body: JSON.stringify({ queue, messages, idempotency_key: idempotencyKey }),
      }),
  },
  sms: {
    batch: {
      send: (messages: SmsMessage[], idempotencyKey: string) =>
        request<BatchSmsResult>("/v1/sms/batch/send", {
          method: "POST",
          body: JSON.stringify({ messages, idempotency_key: idempotencyKey }),
        }),
    },
    events: (messageId: string) =>
      request<{ events: Array<{ status: string; timestamp: string }> }>(
        `/v1/sms/events/${encodeURIComponent(messageId)}`,
        { method: "GET" },
      ),
  },
};

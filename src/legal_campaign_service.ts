import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { z } from "zod";
import { planNotices, matterCampaignSchema } from "./campaign_planner.js";
import { infrai, InfraiError } from "./infrai.js";

const dispatchSchema = z.object({
  campaignId: z.string().min(1),
  notices: z.array(z.object({
    noticeId: z.string().min(1),
    kind: z.enum(["matter_intake", "signed_document", "deadline_follow_up"]),
    to: z.string().min(8),
    text: z.string().min(1),
  })).min(1),
});

async function jsonBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk));
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function reply(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

export async function route(request: IncomingMessage, response: ServerResponse): Promise<void> {
  try {
    if (request.method === "POST" && request.url === "/campaigns") {
      const campaign = matterCampaignSchema.parse(await jsonBody(request));
      const notices = planNotices(campaign);
      const queued = await infrai.queue.publish_batch(
        "legal-matter-campaigns",
        notices.map((notice) => ({ payload: notice })),
        `${campaign.campaignId}:queue`,
      );
      reply(response, 202, { campaignId: campaign.campaignId, queued: notices.length, queueMessageIds: queued.message_ids });
      return;
    }

    if (request.method === "POST" && request.url === "/dispatch") {
      const batch = dispatchSchema.parse(await jsonBody(request));
      const sent = await infrai.sms.batch.send(
        batch.notices.map(({ to, text }) => ({ to, text })),
        `${batch.campaignId}:sms`,
      );
      reply(response, 202, {
        campaignId: batch.campaignId,
        messages: batch.notices.map((notice, index) => ({
          noticeId: notice.noticeId,
          messageId: sent.messages[index]?.message_id,
          status: sent.messages[index]?.status ?? "accepted",
        })),
      });
      return;
    }

    const eventMatch = request.method === "GET" && request.url?.match(/^\/messages\/([^/]+)\/events$/);
    if (eventMatch) {
      reply(response, 200, await infrai.sms.events(decodeURIComponent(eventMatch[1])));
      return;
    }

    reply(response, 404, { error: "route not found" });
  } catch (error) {
    if (error instanceof z.ZodError) {
      reply(response, 400, { error: "invalid request", issues: error.issues });
      return;
    }
    if (error instanceof InfraiError) {
      reply(response, error.status >= 400 && error.status < 500 ? error.status : 502, {
        error: error.code,
        message: error.message,
      });
      return;
    }
    reply(response, 500, { error: error instanceof Error ? error.message : "unexpected error" });
  }
}

if (process.env.NODE_ENV !== "test") {
  const port = Number(process.env.PORT ?? 3000);
  createServer((request, response) => void route(request, response)).listen(port, () => {
    console.log(`Legal campaign service listening on http://localhost:${port}`);
  });
}

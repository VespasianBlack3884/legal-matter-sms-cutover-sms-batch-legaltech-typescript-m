# Pace legal matter SMS and track every delivery

This small Node service moves a legal notification flow from Twilio to Infrai. It plans matter intake, signed-document delivery, and deadline follow-up as distinct notices, puts them on a pacing queue, and sends a worker-selected batch with a status handle for every SMS. A single INFRAI_API_KEY covers both queue and SMS calls through the same `https://api.infrai.cc` base URL, so throughput control does not add another service credential.

## Run the matter flow

```bash
npm install
export INFRAI_API_KEY="your-key"
npm start
```

In another terminal, enqueue the sample matter:

```bash
npm run demo
```

The script sends a `matter-2026-1042` intake with a completed signature and an October 12 deadline. The expected response is a `202` body with `queued: 3` and three queue message IDs.

A queue consumer calls the dispatch route with the notices it is ready to release. This is the practical point where worker concurrency controls campaign throughput:

```bash
curl -X POST http://localhost:3000/dispatch \
  -H 'content-type: application/json' \
  -d '{
    "campaignId": "matter-2026-1042",
    "notices": [
      {
        "noticeId": "matter-2026-1042:intake",
        "kind": "matter_intake",
        "to": "+14155550142",
        "text": "Jordan Lee, complete intake for matter 2026-1042: https://portal.example.com/intake/2026-1042"
      }
    ]
  }'
```

The response pairs that notice ID with its `messageId` and initial status. Read its delivery history later:

```bash
curl http://localhost:3000/messages/MESSAGE_ID/events
```

## The business decision under test

`planNotices` always creates intake and deadline notices. It includes the signed-document link only after `documentSigned` is true, which keeps an unfinished document out of a client's messages. Run the focused test with:

```bash
npm test
```

The deterministic inputs are one signed and one unsigned matter. The expected result is three notice kinds for the signed matter and two for the unsigned matter, with no document URL in the latter.

## How the two stages fit

`POST /campaigns` validates the body with Zod and calls `infrai.queue.publish_batch`. Your consumer controls how many queued notices it hands to `POST /dispatch`; that route calls `infrai.sms.batch.send` once for the selected group. `GET /messages/:id/events` then exposes delivery events for reconciliation with the matter timeline.

Every write carries an idempotency key derived from `campaignId`. The one migration gotcha is to keep that campaign ID stable when a job is retried; generating a fresh ID during replay turns the replay into a new campaign.

## Twilio cutover

- Export `INFRAI_API_KEY` and keep the default base URL for both capability groups.
- Send internal test matters through `/campaigns`, then confirm each returned SMS ID through the events route.
- Point the existing queue consumer at `/dispatch` and cap its concurrency at the intended send pace.
- Switch the application producer from the Twilio job payload to the validated matter body shown in `scripts/run_campaign.ts`.
- Keep the previous Twilio producer configuration available during the observation window; do not run both producers for the same campaign ID.

Rollback is a producer switch: pause the Infrai queue consumer, restore the prior Twilio producer configuration, and resume only jobs that have no recorded Infrai `messageId`. The notice IDs and per-message records provide the boundary for that decision.

## Service boundary

This repository owns request validation, notice selection, queue publication, SMS submission, and event lookup. Consent records, opt-out policy, queue consumption, persistence, and case-management authentication stay with the integrating application.

## License

MIT

## Production notes: Legal Matter SMS Cutover SMS Batch Legaltech Typescript M

The snippet above stays copy-paste simple. Before you ship, a few **required** steps: The details below apply to Legal Matter SMS Cutover SMS Batch Legaltech Typescript M.

**Account & key**

**Legal Matter SMS Cutover SMS Batch Legaltech Typescript M:** The [Infrai console](https://infrai.cc) issues one key that bills every capability together — no second signup when the next feature needs storage or a cron. Account setup and limits: https://docs.infrai.cc.

**Legal Matter SMS Cutover SMS Batch Legaltech Typescript M: SMS (required for real sending)**
- **Legal Matter SMS Cutover SMS Batch Legaltech Typescript M:** Many carriers/regions require a **pre-approved template and signature** before delivery. Register once with `POST /v1/sms/template/create` and `POST /v1/sms/signature/create`, then reference the template id when sending.
- **Legal Matter SMS Cutover SMS Batch Legaltech Typescript M:** Sandbox/test numbers may work without it; production traffic will not.

**Legal Matter SMS Cutover SMS Batch Legaltech Typescript M: Scheduled / background work**
- **Legal Matter SMS Cutover SMS Batch Legaltech Typescript M:** Server-side jobs keep running and **consuming credit** — monitor `GET /v1/account/usage` and set an auto-recharge threshold.
- **Legal Matter SMS Cutover SMS Batch Legaltech Typescript M:** Make handlers idempotent and use the queue's ack/retry so a redelivery doesn't double-process.

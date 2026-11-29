import assert from "node:assert/strict";
import test from "node:test";
import { planNotices } from "../src/campaign_planner.js";

test("a signed matter receives its document link between intake and deadline", () => {
  const notices = planNotices({
    campaignId: "matter-42",
    matter: {
      reference: "42-A",
      clientName: "Jordan Lee",
      mobile: "+14155550142",
      intakeUrl: "https://portal.example.com/intake/42-A",
      signedDocumentUrl: "https://portal.example.com/documents/42-A",
      documentSigned: true,
      deadline: "2026-10-12T17:00:00.000Z",
    },
  });

  assert.deepEqual(notices.map((notice) => notice.kind), [
    "matter_intake",
    "signed_document",
    "deadline_follow_up",
  ]);
  assert.match(notices[1].text, /documents\/42-A/);
});

test("an unsigned matter does not expose the signed document link", () => {
  const notices = planNotices({
    campaignId: "matter-43",
    matter: {
      reference: "43-B",
      clientName: "Sam Rivera",
      mobile: "+14155550143",
      intakeUrl: "https://portal.example.com/intake/43-B",
      signedDocumentUrl: "https://portal.example.com/documents/43-B",
      documentSigned: false,
      deadline: "2026-10-14T17:00:00.000Z",
    },
  });

  assert.deepEqual(notices.map((notice) => notice.kind), ["matter_intake", "deadline_follow_up"]);
  assert.equal(notices.some((notice) => notice.text.includes("documents/43-B")), false);
});

export {};

const baseUrl = process.env.SERVICE_URL ?? "http://localhost:3000";

const response = await fetch(`${baseUrl}/campaigns`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    campaignId: "matter-2026-1042",
    matter: {
      reference: "2026-1042",
      clientName: "Jordan Lee",
      mobile: "+14155550142",
      intakeUrl: "https://portal.example.com/intake/2026-1042",
      signedDocumentUrl: "https://portal.example.com/documents/2026-1042",
      documentSigned: true,
      deadline: "2026-10-12T17:00:00.000Z"
    }
  })
});

console.log(JSON.stringify(await response.json(), null, 2));

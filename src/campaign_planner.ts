import { z } from "zod";

export const matterCampaignSchema = z.object({
  campaignId: z.string().min(1),
  matter: z.object({
    reference: z.string().min(1),
    clientName: z.string().min(1),
    mobile: z.string().min(8),
    intakeUrl: z.string().url(),
    signedDocumentUrl: z.string().url(),
    documentSigned: z.boolean(),
    deadline: z.string().datetime(),
  }),
});

export type MatterCampaign = z.infer<typeof matterCampaignSchema>;

export type LegalNotice = {
  noticeId: string;
  kind: "matter_intake" | "signed_document" | "deadline_follow_up";
  to: string;
  text: string;
};

export function planNotices(input: MatterCampaign): LegalNotice[] {
  const { campaignId, matter } = input;
  const notices: LegalNotice[] = [
    {
      noticeId: `${campaignId}:intake`,
      kind: "matter_intake",
      to: matter.mobile,
      text: `${matter.clientName}, complete intake for matter ${matter.reference}: ${matter.intakeUrl}`,
    },
  ];

  if (matter.documentSigned) {
    notices.push({
      noticeId: `${campaignId}:document`,
      kind: "signed_document",
      to: matter.mobile,
      text: `Your signed document for matter ${matter.reference} is ready: ${matter.signedDocumentUrl}`,
    });
  }

  notices.push({
    noticeId: `${campaignId}:deadline`,
    kind: "deadline_follow_up",
    to: matter.mobile,
    text: `Deadline reminder for matter ${matter.reference}: ${matter.deadline}`,
  });
  return notices;
}

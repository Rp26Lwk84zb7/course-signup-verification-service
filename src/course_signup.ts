import { createHash } from "node:crypto";
import { z } from "zod";
import { sendVerificationEmail, type SentEmail } from "./infrai_email.js";

export const signupRequest = z.object({
  learnerEmail: z.string().email(),
  learnerName: z.string().trim().min(1).max(80),
  courseId: z.string().trim().min(1).max(64),
  courseTitle: z.string().trim().min(1).max(120),
  cohortStartsAt: z.string().datetime(),
  assignmentDueAt: z.string().datetime(),
  verificationUrl: z.string().url(),
});

export type SignupRequest = z.infer<typeof signupRequest>;

export type SignupDecision = {
  state: "verification_pending";
  courseAccess: "held";
  deadline: string;
  educatorReport: {
    courseId: string;
    pendingVerificationsDelta: 1;
  };
  messageId: string;
};

export function evaluateSignup(input: SignupRequest): Omit<SignupDecision, "messageId"> {
  const cohortStart = Date.parse(input.cohortStartsAt);
  const dueAt = Date.parse(input.assignmentDueAt);
  if (dueAt <= cohortStart) {
    throw new RangeError("assignmentDueAt must be after cohortStartsAt");
  }
  return {
    state: "verification_pending",
    courseAccess: "held",
    deadline: input.assignmentDueAt,
    educatorReport: {
      courseId: input.courseId,
      pendingVerificationsDelta: 1,
    },
  };
}

export function verificationId(input: SignupRequest): string {
  return createHash("sha256")
    .update(`${input.courseId}:${input.learnerEmail.toLowerCase()}:${input.verificationUrl}`)
    .digest("hex");
}

export async function registerLearner(
  input: SignupRequest,
  send: (email: { to: string; subject: string; html: string }, key: string) => Promise<SentEmail> =
    sendVerificationEmail,
): Promise<SignupDecision> {
  const decision = evaluateSignup(input);
  const sent = await send(
    {
      to: input.learnerEmail,
      subject: `Verify your email for ${input.courseTitle}`,
      html: `<p>Hi ${input.learnerName},</p><p>Confirm your email to open ${input.courseTitle}:</p><p><a href="${input.verificationUrl}">Verify email</a></p><p>Your first assignment is due ${input.assignmentDueAt}.</p>`,
    },
    verificationId(input),
  );
  return { ...decision, messageId: sent.message_id };
}

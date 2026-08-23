import assert from "node:assert/strict";
import test from "node:test";
import { registerLearner, signupRequest } from "../src/course_signup.js";

test("holds delivery and reports a pending learner until email verification", async () => {
  const input = signupRequest.parse({
    learnerEmail: "learner@example.edu",
    learnerName: "Lin",
    courseId: "infra-101",
    courseTitle: "Service Operations",
    cohortStartsAt: "2026-09-01T09:00:00.000Z",
    assignmentDueAt: "2026-09-05T17:00:00.000Z",
    verificationUrl: "https://learn.example.edu/verify/token-123",
  });
  const sent: Array<{ to: string; key: string }> = [];
  const result = await registerLearner(input, async (email, key) => {
    sent.push({ to: email.to, key });
    return { message_id: "msg_123" };
  });

  assert.equal(result.state, "verification_pending");
  assert.equal(result.courseAccess, "held");
  assert.equal(result.deadline, "2026-09-05T17:00:00.000Z");
  assert.deepEqual(result.educatorReport, {
    courseId: "infra-101",
    pendingVerificationsDelta: 1,
  });
  assert.equal(result.messageId, "msg_123");
  assert.equal(sent[0]?.to, "learner@example.edu");
  assert.match(sent[0]?.key ?? "", /^[a-f0-9]{64}$/);
});

test("rejects a learner deadline before the cohort begins", async () => {
  const input = signupRequest.parse({
    learnerEmail: "learner@example.edu",
    learnerName: "Lin",
    courseId: "infra-101",
    courseTitle: "Service Operations",
    cohortStartsAt: "2026-09-05T09:00:00.000Z",
    assignmentDueAt: "2026-09-04T17:00:00.000Z",
    verificationUrl: "https://learn.example.edu/verify/token-123",
  });
  await assert.rejects(() => registerLearner(input, async () => ({ message_id: "unused" })), {
    name: "RangeError",
  });
});

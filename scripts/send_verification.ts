import { signupRequest, registerLearner } from "../src/course_signup.js";

const learnerEmail = process.env.DEMO_LEARNER_EMAIL;
if (!learnerEmail) throw new Error("DEMO_LEARNER_EMAIL is required");

const input = signupRequest.parse({
  learnerEmail,
  learnerName: "Ada",
  courseId: "ts-201",
  courseTitle: "Practical TypeScript",
  cohortStartsAt: "2026-09-01T09:00:00.000Z",
  assignmentDueAt: "2026-09-08T17:00:00.000Z",
  verificationUrl: "https://learn.example.com/verify/demo-token",
});

console.log(await registerLearner(input));

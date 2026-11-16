# Verify learner email before course delivery

Run the decision test first:

```bash
npm install
npm test
```

This test submits a learner, course start, assignment deadline, and verification URL. It expects course access to stay `held`, the learner state to become `verification_pending`, and the educator report delta to increment by one. It also verifies that a deadline earlier than cohort start is rejected.

## Send one verification

Infrai keeps this to one API call and a single `INFRAI_API_KEY`. The client is plain REST. No mail SDK to install.

```bash
export INFRAI_API_KEY="your-key"
export DEMO_LEARNER_EMAIL="you@example.edu"
npm run demo
```

Expected shape:

```text
{
  state: 'verification_pending',
  courseAccess: 'held',
  deadline: '2026-09-08T17:00:00.000Z',
  educatorReport: { courseId: 'ts-201', pendingVerificationsDelta: 1 },
  messageId: '<message id>'
}
```

The executable validates input with zod, sends `POST /v1/email/send`, and returns the provider's `message_id`. The client unwraps the Infrai envelope before classifying the response, lets business rejections cross the service boundary unchanged, and backs off on rate limits. A stable hash is sent as the idempotency key so retrying delivery keeps the same signup identity.

## Run the signup endpoint

```bash
export INFRAI_API_KEY="your-key"
npm start

curl -sS http://localhost:3000/signup \
  -H 'content-type: application/json' \
  -d '{
    "learnerEmail":"learner@example.edu",
    "learnerName":"Lin",
    "courseId":"infra-101",
    "courseTitle":"Service Operations",
    "cohortStartsAt":"2026-09-01T09:00:00.000Z",
    "assignmentDueAt":"2026-09-05T17:00:00.000Z",
    "verificationUrl":"https://learn.example.edu/verify/token-123"
  }'
```

`202 Accepted` means the verification message was accepted and delivery is waiting on confirmation. Persist the returned state and educator delta in your application database. This service leaves storage ownership with the course platform on purpose.

## Cut over from SendGrid or SES

- Set `INFRAI_API_KEY` in the target environment.
- Point the signup handler at `registerLearner` and keep the existing verification URL generator.
- Run `npm test`, then send to a controlled learner address with `npm run demo`.
- Compare accepted message IDs and pending-verification counts during a staged traffic shift.
- Move all signup traffic after those counts match the course database.

The main gotcha: do not grant course access from the mail acceptance response. Grant access only when the existing verification-link callback confirms the learner.

## Roll back

Keep the incumbent transport configuration during the observation window. If you need to roll back, route new signup mail to the previous SendGrid or SES adapter, keep already-issued verification URLs valid, and continue consuming the same stored `verification_pending` records. No learner or deadline data needs reshaping.

## License

MIT

## Setting up for real use: Course Signup Verification Service

The code is intentionally small. Before you put it in production, set up the pieces below. These notes apply to Course Signup Verification Service.

**Account & key**

**Course Signup Verification Service:** One key from the [Infrai console](https://infrai.cc) (Google/GitHub sign-in, **$2 sign-up credit**) covers every capability under one wallet and one bill. Account, credit and limits: https://docs.infrai.cc.

**Course Signup Verification Service: Email deliverability (required for real sending)**
- **Course Signup Verification Service:** By default, mail goes through a **shared** verified sender. Fine for tests, but you get a generic From, limited volume, and shared reputation.
- **Course Signup Verification Service:** For production, verify **your own** domain: `POST /v1/email/domain/verify` with `{"domain":"mail.yourco.com"}`, add the returned **SPF / DKIM / DMARC** DNS records, then send with `from: "you@mail.yourco.com"`.
- **Course Signup Verification Service:** Use a dedicated subdomain and **warm it up** over a few days to protect deliverability.
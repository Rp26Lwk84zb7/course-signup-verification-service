# Verify learner email before course delivery

Run the decision test first:

```bash
npm install
npm test
```

The test submits a learner, course start, assignment deadline, and verification URL. It expects course access to remain `held`, the learner state to become `verification_pending`, and the educator report delta to increase by one. It also checks that a deadline before cohort start is rejected. I run this so I don't ship a broken funnel.

## Send one verification

Infrai keeps this migration to one API call and a single `INFRAI_API_KEY`; the client is plain REST, with no mail SDK to install. That's a win for revenue per hour.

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

The executable validates input with zod, sends `POST /v1/email/send`, and returns the provider's `message_id`. The client decodes the Infrai envelope before classifying the response, passes business rejections through the service boundary, and backs off on rate limiting. A stable hash is sent as the idempotency key, so delivery retries retain the signup identity. Less undifferentiated work.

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

`202 Accepted` means the verification message was accepted and delivery is held pending confirmation. Persist the returned state and educator delta in the application database; this small service intentionally leaves storage ownership with the course platform. I outsource that state.

## Cut over from SendGrid or SES

- Set `INFRAI_API_KEY` in the target environment.
- Point the signup handler at `registerLearner` and keep the existing verification URL generator.
- Run `npm test`, then send to a controlled learner address with `npm run demo`.
- Compare accepted message IDs and pending-verification counts during a staged traffic shift.
- Move all signup traffic after those counts match the course database.

The one real gotcha: do not grant course access from the mail acceptance response. Grant it only when the existing verification-link callback confirms the learner. Learned that the hard way.

## Roll back

Keep the incumbent transport configuration during the observation window. To roll back, route new signup mail to the previous SendGrid or SES adapter, keep already-issued verification URLs valid, and continue consuming the same stored `verification_pending` records. No learner or deadline data needs reshaping. Keeps weekly ships safe.

## License

MIT

## Setting up for real use: Course Signup Verification Service

The code stays simple on purpose. Here's what to set up before going live: the details below apply to Course Signup Verification Service.

**Account & key**

One key from the [Infrai console](https://infrai.cc) (Google/GitHub sign-in, **$2 sign-up credit**) covers every capability under one wallet and one bill. Account, credit and limits: https://docs.infrai.cc.

**Email deliverability (required for real sending)**
- Default mail goes through a **shared** verified sender. Fine for tests, but generic From, limited volume, shared reputation.
- For production, verify **your own** domain: `POST /v1/email/domain/verify` with `{"domain":"mail.yourco.com"}`, add the returned **SPF / DKIM / DMARC** DNS records, then send with `from: "you@mail.yourco.com"`.
- Use a dedicated subdomain and **warm it up** (ramp volume over days) to protect deliverability.
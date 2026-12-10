# Build or buy Notifications: Knock vs Novu vs our own on Postmark + SQLite

Research for [issue #2](https://github.com/sudeep04/cohort-005-project-fork-sudeep/issues/2) (map: [#1](https://github.com/sudeep04/cohort-005-project-fork-sudeep/issues/1)).
All facts were checked against primary sources on **2026-12-10**. Pricing changes often, so re-check before signing anything.

Scope: **Notifications** (see `GLOSSARY.md`) for every role, in two channels: in-app inbox and email. Slack and push are out of scope.
Scale assumed by the ticket: about **10k recipients** and **100k Notifications a month**.

Cadence facts this relies on:
- One server process and one SQLite file through Drizzle, with one writer at a time (ADR 0006).
- `app/lib/mailer.server.ts` exposes a `MailTransport` seam: Postmark when `POSTMARK_SERVER_TOKEN` is set, otherwise JSON files in `.outbox/`. It sends `TextBody` on the `outbound` stream and passes no custom headers today.
- `users.id` is an auto-increment **integer** (`app/db/schema.ts`). Any vendor that keys on it needs signed client auth, because sequential ids are easy to guess.

---

## TL;DR

| | Knock (cloud) | Novu Cloud | Novu self-hosted (Community) | DIY: Postmark + SQLite |
|---|---|---|---|---|
| In-app inbox UI | `@knocklabs/react`, React 17 to 19, client-only | `@novu/react` `<Inbox />`, React 18 to 19, Remix quickstart | Same `<Inbox />`, but Novu branding can't be removed | We build it with shadcn/ui |
| Email through our Postmark | Yes, our server token | Yes, our server token | Yes | Yes (already does) |
| Est. platform cost / month at 100k | **$500 to $1,000** (Starter, billed per channel delivery) | **$114** (Pro) or **$250** (Team) | $0 licence, plus VM + MongoDB + Redis + S3 | $0 |
| Preferences | Workflow, category, channel type, channel; hosted page | Workflow × channel, global, "critical" workflows; inside `<Inbox />` | Same as cloud | We build it |
| Unsubscribe link | Built in for **commercial** workflows only | **None found** in docs or source | None | We build it (signed link + `List-Unsubscribe`) |
| Batching / digest | Batch step, max window 90 days | Digest step; window capped by plan (7d Pro) | Digest | We build it (scheduled job) |
| Live inbox | Managed websocket | Managed websocket | We run the WS service | Polling via `useRevalidator`, or SSE |
| Identity | Our id as Knock user id; RS256 JWT | Our id as `subscriberId`; HMAC | Same | Native foreign key |
| Local dev / tests fake | Dev environment + channel sandbox mode (not in-app); no offline fake | Dev environment, keyless Inbox demo; no offline fake | Docker stack locally | Rows in the test DB + existing `.outbox/` |
| Data location | US (Ohio) or EU (Frankfurt), picked at signup | US or EU (Frankfurt) on every plan | Ours | Ours (`data.db`) |

**Recommendation: build it ourselves on Postmark + SQLite.** Details and the trade-off are at the [end](#recommendation).

---

## 1. Channels

### Knock
- **In-app.** `@knocklabs/react` provides `KnockProvider`, `KnockFeedProvider`, `NotificationIconButton`, `NotificationFeedPopover` and a full-page `NotificationFeed` ([feed docs](https://docs.knock.app/in-app-ui/react/feed), [inbox docs](https://docs.knock.app/in-app-ui/react/inbox)). Latest npm version is 0.15.1 (published 2026-11-06). Peer deps: `react ^17 || ^18 || ^19`, plus optional `next` and `@tanstack/react-router` integrations. There is **no React Router integration** (`npm view @knocklabs/react peerDependencies`).
- **SSR.** The package entry starts with `"use client"` ([source](https://github.com/knocklabs/javascript/blob/main/packages/react/src/index.ts)). The feed loads over the client SDK and a websocket. The docs say nothing about SSR or React Router ([SDK overview](https://docs.knock.app/in-app-ui/react/sdk/overview)). In practice the bell renders empty on the server and fills in after hydration. That works under React Router 8 SSR, but the unread count is not in the first HTML. *Inference, not documented.*
- **Email.** Knock calls Postmark with **our** Postmark server API key, configured per environment. Knock sets no `MessageStream`, so mail goes to Postmark's default `outbound` stream unless you override it. A Postmark webhook can send Delivery, Bounce and Spam events back to Knock ([Knock Postmark docs](https://docs.knock.app/integrations/email/postmark)). Postmark bills separately ([pricing](https://knock.app/pricing)).

### Novu (cloud and self-hosted)
- **In-app.** `@novu/react` ships `<Inbox />` with a bell, feed, read and archive actions, a preferences view, and real-time websocket updates ([React SDK](https://docs.novu.co/platform/sdks/react), [setup](https://docs.novu.co/platform/inbox/setup-inbox)). Latest npm version is 3.21.1 (published 2026-12-02). Peer deps: `react ^18 || ^19`. Novu has a [React quickstart that uses React Router](https://docs.novu.co/platform/quickstart/react) and a [Remix quickstart](https://docs.novu.co/platform/quickstart/remix) that renders `<Inbox />` in `root.tsx`. Remix is the ancestor of React Router framework mode, so SSR rendering is a documented path. React Router 8 itself is not named.
- A headless mode exists for a fully custom UI ([headless](https://docs.novu.co/platform/inbox/headless-mode)).
- **Email.** You add **our** Postmark server API token and a verified From address as a Novu integration ([Novu Postmark docs](https://docs.novu.co/platform/integrations/email/postmark)). The docs don't cover message streams or delivery webhooks. Provider overrides can pass extra Postmark body fields through `_passthrough.body`.
- **Self-hosted Community** has the same Inbox and email channels, with these gaps ([self-hosted vs cloud](https://docs.novu.co/community/self-hosted-and-novu-cloud)):
  - **No Inbox or email branding removal.**
  - **No email activity tracking.**
  - **Max one team member.**
  - No custom environments.

### DIY on Postmark + SQLite
- **In-app.** A `notifications` table in `data.db` and a bell plus inbox page built with our shadcn/ui components. React Router loaders render it server-side, so the unread count is in the first HTML.
- **Email.** The existing `sendEmail` / `MailTransport`. It needs two small extensions: a `Headers` field (for `List-Unsubscribe`) and optionally `HtmlBody`.

---

## 2. Pricing at 10k recipients and 100k Notifications a month

Postmark costs the same under every option, because all three send through our Postmark account. It is left out of the comparison below.
For reference, Postmark's pricing page (2026-12-10) shows these overage rates per 1,000 emails above the 10k tier ([pricing](https://postmarkapp.com/pricing)):

| Plan | 10k tier | Overage per 1,000 |
|---|---|---|
| Basic | $15 | $1.80 |
| Pro | $16.50 | $1.30 |
| Platform | $18 | $1.20 |

### Knock ([pricing](https://knock.app/pricing), [how usage is metered](https://docs.knock.app/manage-your-account/knock-plans), checked 2026-12-10)

The billing unit is a **message**: "a notification successfully delivered to a single user on a single channel." One Notification sent to both in-app and email counts as **2**. Skipped steps (preferences, conditions) aren't billed. Usage counts in **every environment**, including development.

| Plan | Price | Included messages | Overage |
|---|---|---|---|
| Free | $0 | 10,000 | No hard cap; Knock will "contact you" |
| Starter | $250/mo | 50,000 | $0.005 per message |
| Enterprise | Custom | Volume pricing | Custom |

Estimated cost at our volume (our arithmetic):

| Scenario | Messages | Starter cost |
|---|---|---|
| Every Notification goes in-app, 30% also email | 130k | $250 + 80k × $0.005 = **$650/mo** |
| Every Notification goes in-app and email | 200k | **$1,000/mo** |
| In-app only | 100k | **$500/mo** |

Batching reduces billed messages, because billing is per delivered message. Starter is also the cheapest plan that removes Knock branding.

### Novu Cloud ([pricing](https://novu.co/pricing), [billing docs](https://docs.novu.co/platform/account/billing), checked 2026-12-10)

The billing unit is a **workflow run**: "one execution of a workflow for one subscriber, regardless of how many steps … or how many channels." Runs count in every environment. Subscribers are unlimited.

| Plan | Price | Included runs | Overage | Limits that matter |
|---|---|---|---|---|
| Free | $0 | 10k | **Hard stop**: HTTP 402 at the limit | 5 workflows, 24h digest, Novu branding |
| Pro | $30/mo | 30k | $1.20 per 1k runs | 20 workflows, 7-day digest, 90-day Inbox retention, 7-day activity log, 3 team members, 2 environments |
| Team | $250/mo | 250k | $1.20 per 1k runs | 100 workflows, 90-day digest, RBAC, up to 10 environments |

Estimated cost at 100k Notifications = 100k runs:
- **Pro: $30 + 70 × $1.20 = $114/mo.**
- **Team: $250/mo**, with headroom up to 250k runs.

Unverified: whether each trigger that lands in a digest is billed as its own run. The billing docs imply yes, because a run is created per trigger per subscriber.

### Novu self-hosted Community
- No licence fee. The core is MIT; the `enterprise/` folder is under a commercial licence ([README, "License" section](https://github.com/novuhq/novu/blob/next/README.md)).
- Minimum footprint ([self-hosting overview](https://docs.novu.co/community/self-hosting-novu/overview)):
  - One 4 vCPU / 8 GB VM running API, Worker, WebSocket and Dashboard.
  - MongoDB.
  - Redis with AOF.
  - 10 GB or more of S3-compatible storage.
- The recommended production layout is 3 VMs per service, a MongoDB Atlas M20 or larger, and two 8 GB Redis clusters.
- The cost is hosting plus operations time, not licence.

### DIY
- No platform fee. The cost is engineering time to build and maintain the system.

---

## 3. Preferences and unsubscribe

### Knock ([preferences overview](https://docs.knock.app/preferences/overview))
- **Opt-out levels.** A `PreferenceSet` holds opt-outs at four levels:
  - per **workflow** (our "event"),
  - per **category**,
  - per **channel type** (`email`, `in_app_feed`),
  - per **channel**.
- **Defaults and evaluation.** Unset values default to true. A message sends only if every applicable preference is true. The merge order is recipient, then tenant, then environment default. A workflow can be set to override preferences, for mandatory messages.
- **Unsubscribe link.** Built in only for workflows marked **Commercial**. Knock "adds required unsubscribe headers" and an unsubscribe URL variable, and a click sets `commercial_subscribed = false` ([commercial unsubscribe](https://docs.knock.app/preferences/commercial-unsubscribe)). The docs don't name the headers or say whether they are RFC 8058 one-click.
- **Hosted preference center.** Each user gets a signed, non-expiring link at `p.knock.app` (or `p.eu.knock.app`). It covers the user's `default` set only ([hosted preference center](https://docs.knock.app/preferences/hosted-preference-center)).
- **Custom UI.** React `usePreferences` hooks are available for building our own preferences page.

### Novu ([preferences](https://docs.novu.co/platform/concepts/preferences))
- **Opt-out levels**, from least to most specific:
  1. Workflow-level channel defaults.
  2. Subscriber **global** channel preferences.
  3. Subscriber **per-workflow, per-channel** preferences.

  The most specific layer wins.
- **Critical workflows.** A workflow marked "critical" ignores subscriber preferences, which suits mandatory messages.
- **UI.** Subscribers edit preferences in the `<Inbox />` Preferences view, or a separate `<Subscription />` component.
- **Unsubscribe link.** **No email unsubscribe link, `List-Unsubscribe` header or hosted unsubscribe page was found** in Novu's docs index ([notify index](https://docs.novu.co/_llms/notify.txt)). A GitHub code search of `novuhq/novu` for `List-Unsubscribe` returned only an inbound-mail DKIM file. We would build the unsubscribe endpoint ourselves, calling Novu's update-preferences API, and inject headers via the Postmark provider override.

### DIY
- Preferences live in a `notification_preferences` table: (user, event kind, channel) → enabled.
- Unsubscribe is a signed-token route that flips one row. Email headers come from Postmark.
- **Transactional stream.** `List-Unsubscribe` headers are optional, and Postmark "will include them in your send" if we pass them in the API `Headers` array ([Postmark article](https://postmarkapp.com/support/article/1299-how-to-include-a-list-unsubscribe-header), modified 2026-12-02).
- **Broadcast stream.** Postmark manages unsubscribes itself and adds RFC 8058 one-click headers automatically. Gmail and Yahoo have required one-click headers on **marketing** mail since June 2024 (same article).
- Today's mailer doesn't pass `Headers`. Adding it is a few lines.

---

## 4. Batching, digests, and live inbox updates

| | Batching / digest | Live inbox |
|---|---|---|
| **Knock** | `batch` step ([docs](https://docs.knock.app/designing-workflows/batch-function)): fixed, dynamic or sliding window up to **90 days**; optional batch key; max items 2 to 1,000. Templates get only the first or last **10** activities, plus `total_activities` / `total_actors`. Raising that render limit to 100 is Enterprise-only. Not plan-gated otherwise. | Managed websocket pushed by Knock; the SDK handles reconnects. You must allow Knock's WS hosts in the CSP ([socket behavior](https://docs.knock.app/in-app-ui/feeds/socket-behavior), [in-app API](https://docs.knock.app/in-app-ui/api-overview)). No polling fallback documented. |
| **Novu** | Digest step ([docs](https://docs.novu.co/platform/workflow/add-and-configure-steps/configure-action-steps/digest)): regular window, "when events repeat" lookback, or scheduled (daily, weekly) in the subscriber's time zone; groups by subscriber plus one payload key. **Window capped by plan: 24h Free, 7d Pro, 90d Team** ([limits](https://docs.novu.co/platform/developer/limits)). Also a throttle step. | Managed websocket (`wss://socket.novu.co`, `wss://eu.socket.novu.co`) ([security / regions](https://docs.novu.co/platform/additional-resources/security)). Self-hosted means running the WS service yourself. |
| **DIY** | We write it. With one process (ADR 0006), a `setInterval` job or a run-on-request sweep can group `pending_email` rows per recipient and send one digest. There is **no job runner in Cadence today**, so this is new infrastructure, though small. | Polling: React Router's `useRevalidator()` is documented for "polling on an interval" ([docs](https://api.reactrouter.com/v8/functions/react-router.useRevalidator.html)). SSE: a resource route can return a streaming `Response` ([resource routes](https://github.com/remix-run/react-router/blob/react-router@8.3.1/docs/how-to/resource-routes.md)). One process means an in-memory emitter is enough; no pub/sub needed. |

---

## 5. Recipient identity

- **Knock** ([users](https://docs.knock.app/concepts/users), [security](https://docs.knock.app/in-app-ui/security-and-authentication))
  - Users must be **identified** (upserted) before they're notified. This can be done with the identify API or inline in the trigger call.
  - **User id is ours.** Knock recommends the internal primary key. It is immutable, at most 256 characters, and can't contain `/` or `#`.
  - `email` is required for the email channel.
  - Users are isolated **per environment**.
  - Production should use **enhanced security mode**: our server signs an **RS256 JWT** (`sub` = user id, default expiry 1 hour) with a Knock signing key, and passes it as `userToken`.
- **Novu** ([subscribers](https://docs.novu.co/platform/concepts/subscribers), [prepare for production](https://docs.novu.co/platform/inbox/prepare-for-production))
  - **`subscriberId` is ours.** Novu recommends the app's internal user id.
  - Subscribers can be created ahead of time, or just-in-time on trigger (upsert from the trigger payload). `<Inbox />` also auto-creates unknown subscribers.
  - **HMAC** `subscriberHash` must be enabled. Without it, "a malicious actor could potentially guess another subscriber's `subscriberId`".
- **Cadence implication.** `users.id` is an integer auto-increment, so signed auth is **mandatory** for either vendor. We would also need a sync step for name and email changes. Role changes matter if routing depends on role.
- **DIY.** `notifications.recipient_user_id` is a foreign key to `users.id`. There is nothing to sync, and the session cookie authorises inbox reads.

---

## 6. Local dev and tests

- **Knock** ([plans: testing](https://docs.knock.app/manage-your-account/knock-plans), [environments](https://docs.knock.app/concepts/environments), [testing workflows](https://docs.knock.app/send-notifications/testing-workflows))
  - Development environment with its own API keys.
  - **Sandbox mode** on a channel stops delivery to the provider, and sandboxed messages don't count toward usage.
  - The **in-app channel doesn't support sandbox mode**, so in-app test messages are real and billed. Use channel conditions instead.
  - There is no offline or local server. Tests need our own fake behind an interface.
- **Novu Cloud** ([environments](https://docs.novu.co/platform/developer/environments), [setup: keyless](https://docs.novu.co/platform/inbox/setup-inbox))
  - Development and Production environments. Development runs **count toward billing**.
  - "Keyless mode" renders a demo Inbox with no account. It is useful for UI work, not for tests.
  - There is no offline fake.
- **Novu self-hosted.** The full Docker stack can run locally (MongoDB, Redis, API, worker, WS). That is heavy for `npm run test`.
- **DIY.**
  - Notifications are rows in the test SQLite DB, so tests assert on rows.
  - Email already goes to `.outbox/` when there is no Postmark token.
  - The DevUI panel can trigger events and read the inbox like any other route.
  - This matches the existing mailer pattern exactly.
- **For either vendor**, we would wrap the client in a `NotificationTransport`-style seam with an outbox fake, mirroring `MailTransport`. The vendor's in-app UI still can't show faked data unless we use headless hooks with our own store.

---

## 7. Lock-in and data residency

- **Knock** ([data residency](https://docs.knock.app/manage-your-account/data-residency), [API overview](https://docs.knock.app/api-reference/overview), [retention](https://docs.knock.app/manage-your-account/data-retention), [subprocessors](https://knock.app/legal/subprocessors))
  - **What lives with Knock:** workflows, templates, preferences, users, messages and in-app feed items.
  - **Region.** US (Ohio) or **EU (Frankfurt, `api.eu.knock.app`)**, chosen at signup and **not movable later**. Every region is on every plan. Some account metadata (billing, AI logs) always stays in the US.
  - **Retention.** In-app feed items are kept indefinitely. Message logs are kept 30 days (90 on Enterprise), with no custom retention.
  - **Exit cost.** Workflows and preferences are Knock-specific, so leaving means rebuilding them.
- **Novu Cloud** ([security and residency](https://docs.novu.co/platform/additional-resources/security))
  - **Region.** US or **EU (Frankfurt, `eu.api.novu.co`)** on every plan. UK, Singapore, Australia, Japan and South Korea are Enterprise-only.
  - **Region binding.** API keys are bound to the region. "We cannot copy or move data between … regions."
  - **Retention.** Inbox items are kept 30 days on Free and 90 days on Pro and Team ([limits](https://docs.novu.co/platform/developer/limits)). Older Notifications disappear from the inbox unless we also store them.
  - **Exit path.** The open-source core gives an exit path to self-hosting, though cloud-only features don't come with it.
- **Novu self-hosted.** Data is ours, but in MongoDB, Redis and S3 beside our SQLite. This contradicts ADR 0006's "no database server to run" stance.
- **DIY.**
  - Everything is in `data.db`, backed up with the rest of Cadence. Postmark is the only third party, and it is already one.
  - Retention is whatever we decide.
  - **Lock-in risk:** none beyond Postmark.

---

## Recommendation

**Build Notifications ourselves on SQLite + the existing Postmark mailer.**

Why:
1. **Scope is small.** We need two channels (in-app and email) and no Slack, push, SMS or multi-tenant preference inheritance. Those are the features vendors are best at, and we need none of them.
2. **The architecture fits.** ADR 0006 gives us one process and one SQLite file:
   - Polling or SSE live updates need no pub/sub.
   - A digest sweep needs no queue.
   - Notifications sit beside the Enrollments and Courses they refer to, so the inbox renders server-side in the first HTML.
3. **Testing stays the same.** The `.outbox/` fake and DevUI keep working, with no vendor environment, signed tokens or CSP changes in dev.
4. **Cost and lock-in are zero.** Knock would be about $500 to $1,000/mo at our volume, because it bills per channel delivery. Novu Cloud would be $114 to $250/mo. Both put Notification history in a second system that needs user sync and signed auth (our ids are guessable integers).
5. **Vendors don't remove the compliance work.** Neither gives us a complete transactional unsubscribe story. Knock's link is commercial-only, and Novu has none. We would build that part anyway.

**Trade-off we accept:**
- We own the code for preferences UI, batching and digests, retries when Postmark fails, and unsubscribe compliance.
- We get no live inbox unless we build it. Polling with `useRevalidator` is the cheap first step; SSE comes later.
- We give up vendor dashboards: delivery logs, template editors that non-engineers can use, and an activity feed.
- If Cadence later needs push, Slack, SMS, or runs on more than one machine (which ADR 0006 already says would mean leaving SQLite), we would revisit, and a vendor becomes more attractive.

**If we buy instead, pick Novu Cloud (Pro, EU region if needed).**
- It is the cheapest hosted option at this scale ($114/mo), because one run covers both channels.
- It has a documented Remix/React Router path, an MIT core as an exit route, and EU residency on every plan.
- Watch the **7-day digest cap** and **90-day inbox retention** on Pro.
- Prefer Knock only if non-engineers will edit workflows heavily and the per-channel price is acceptable.

---

## Not verified / open

- Whether Knock's commercial-unsubscribe headers are RFC 8058 one-click (`List-Unsubscribe-Post`). The docs say only "required unsubscribe headers".
- Whether Novu bills each digested trigger as a separate workflow run. The billing docs imply yes, but the digest docs don't say.
- Actual SSR behaviour of `@knocklabs/react` and `@novu/react` under React Router 8. Neither vendor documents RR8. Our assessment is inference from the `"use client"` entry point, the websocket-driven SDKs, and Novu's Remix quickstart.
- Postmark tier totals at 100k emails. The pricing page shows tiers on a slider; our figures use the published overage rates. This cost is the same for every option.
- Knock Free plan's behaviour past 10k messages. The page says Knock "will contact you", with no hard cap. Novu Free hard-stops with HTTP 402.

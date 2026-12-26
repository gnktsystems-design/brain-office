---
status: in progress
path: /Users/dev/projects/payments-api
protected: yes
---
# Payments API

**What it is:** charges, refunds and webhooks for the shop.

## Goal
- [x] Create a charge
- [x] Receive webhooks
- [x] Ignore repeated webhooks
- [ ] Refund route
- [ ] Partial refunds
- [ ] Rate limit on public routes
- [ ] Alerts when a refund fails

## Where I stopped
Repeated webhooks are ignored by their id. The migration for refunds is written, not applied.

## Next step
Apply the migration and write `POST /refunds`.

## Decisions
- Every write takes an idempotency key.

Links: [[web-shop]]

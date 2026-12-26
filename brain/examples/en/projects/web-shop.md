---
status: in progress
path: /Users/dev/projects/web-shop
protected: no
---
# Web shop

**What it is:** online store for a small coffee roaster.

## Goal
- [x] Product page
- [x] Cart that survives a refresh
- [x] Checkout with order summary
- [x] Discount coupons
- [ ] Shipping price by region
- [ ] Mobile layout of the shop window
- [ ] Order confirmation email
- [ ] Load test before launch

## Where I stopped
Coupons work and have tests. Shipping still uses a fixed price in `src/api/orders.ts`.

## Next step
Read the shipping table and replace the fixed price.

## Decisions
- Prices are stored in cents, never in decimals.
- One coupon per order.

## Problems and solutions
- The total did not change when an item was removed: the cart was reading an old copy of the state.

Links: [[payments-api]], [[mobile-app]]

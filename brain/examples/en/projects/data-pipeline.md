---
status: in progress
path: /Users/dev/projects/data-pipeline
protected: no
---
# Data pipeline

**What it is:** daily sales report, built every night.

## Goal
- [x] Read the orders
- [x] Remove duplicates
- [x] Fix the dates of the report
- [x] Speed up the slow step
- [ ] Regression tests
- [ ] Send the report by email

## Where I stopped
Dates are right: the server was in UTC and the shop is not.

## Next step
Write a test with an order made at midnight.

## Decisions
- Dates are stored in UTC and converted only when shown.

Links: [[payments-api]]

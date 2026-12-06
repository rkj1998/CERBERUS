---
name: AR Collections & Credit Exposure Guard
slug: ar-collections-guard
version: 1.0.0
category: Enterprise ERP
governanceTier: stage_draft
systems: [NetSuite, QuickBooks, Odoo, SAP]
requires: [cabinet, dish, mcp]
---

# AR Collections & Credit Exposure Guard

## Purpose
Scans Accounts Receivable aging buckets (30/60/90+ days overdue), compares total open balance against customer credit limits, and drafts escalation reminders into `erp-outbox/` for review.

## Governance Contract
- **Tier:** `stage_draft`
- Stages collection notices and credit-hold recommendations strictly into `OUTBOX` without sending unsolicited customer emails automatically.

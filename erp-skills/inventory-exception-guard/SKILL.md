---
name: Inventory & Fulfillment Exception Handler
slug: inventory-exception-guard
version: 1.0.0
category: Enterprise ERP
governanceTier: stage_draft
systems: [Odoo, NetSuite, SAP, PostgreSQL]
requires: [cabinet, dish, mcp]
---

# Inventory & Fulfillment Exception Handler

## Purpose
Designed for unattended Night Shift cron schedules: detects low-stock SKUs below safety reorder points and stalled customer fulfillment orders exceeding SLA thresholds.

## Governance Contract
- **Tier:** `stage_draft`
- Performs read-only stock and fulfillment queries.
- Drafts supplier restock purchase orders strictly into `OUTBOX` (`erp-outbox/`) and emits structured channel/webhook alerts—never auto-transmits binding supplier POs without review.

## Steps
1. Query stock-on-hand vs `reorderPoint` across active warehouses.
2. Identify stalled sales orders past SLA hold window (> 48 hours).
3. Draft consolidated supplier restock POs into `erp-outbox/` and emit `workitem.delivered` (`finalQueueId: 'outbox'`).
4. Broadcast structured exception alert summary to configured channel/webhook sinks.

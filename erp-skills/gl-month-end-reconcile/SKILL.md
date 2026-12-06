---
name: GL Month-End Bank Reconciliation
slug: gl-month-end-reconcile
version: 1.0.0
category: Enterprise ERP
governanceTier: commit_write_requires_approval
systems: [NetSuite, SAP, QuickBooks, Odoo, PostgreSQL]
requires: [cabinet, mcp]
---

# GL Month-End Bank Reconciliation

## Purpose
Matches bank statement CSV transactions against ERP General Ledger cash account entries, identifies unrecorded wire fees or timing discrepancies, and stages balancing journal entries for controller sign-off.

## Governance Contract
- **Tier:** `commit_write_requires_approval`
- Never posts adjusting journal entries without explicit human approval when outside variance policy limits.

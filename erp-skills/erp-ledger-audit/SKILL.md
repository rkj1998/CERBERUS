---
name: ERP Read-Only Ledger Audit
slug: erp-ledger-audit
version: 1.0.0
category: Enterprise ERP
governanceTier: read_only
systems: [Odoo, NetSuite, SAP, QuickBooks, PostgreSQL]
requires: [mcp]
---

# ERP Read-Only Ledger Audit

## Purpose
Executes read-only SQL and ERP API checks to surface duplicate vendor invoices, unposted journal drafts, and GL account imbalances across Odoo, NetSuite, SAP, QuickBooks, and PostgreSQL ledgers.

## Governance Contract
- **Tier:** `read_only`
- Strictly non-mutating: zero write tools or commit permissions requested.

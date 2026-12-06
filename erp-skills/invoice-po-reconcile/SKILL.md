---
name: Invoice-to-PO Reconciliation
slug: invoice-po-reconcile
version: 1.0.0
category: Enterprise ERP
governanceTier: commit_write_requires_approval
systems: [Odoo, NetSuite, SAP, QuickBooks, PostgreSQL]
requires: [cabinet, mcp]
---

# Invoice-to-PO Reconciliation

## Purpose
Automate 3-way vendor invoice verification against corporate Purchase Order ledgers without ever permitting unapproved financial writes.

## Governance Contract
- **Tier:** `commit_write_requires_approval`
- Read-only SQL / MCP queries (`erp.sql.query`) inspect purchase orders and line-item tolerances.
- Any variance commit (`erp.ledger.commit`) MUST pause and emit a `permission.prompt` card in the Cerberus 3D Command Center for explicit human sign-off (`once` / `session` / `always` / `deny`).

## Steps
1. Read pending vendor invoices (`.csv` / `.txt` / extracted `.pdf`) from `erp-inbox/`.
2. Parse vendor ID, PO number, SKU, invoiced quantity, and unit price.
3. Query the PO ledger (`po-ledger.json` / PostgreSQL / Odoo / NetSuite) for matching PO line items.
4. Flag unit-price variances (> 2%) or quantity overages (> 0).
5. Stage a `permission.prompt` approval card with the exact variance breakdown before writing to `ledger-commits.jsonl` or the target ERP AP table.

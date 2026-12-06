---
name: 3-Way AP Match (Invoice + PO + Receipt)
slug: three-way-match-ap
version: 1.0.0
category: Enterprise ERP
governanceTier: commit_write_requires_approval
systems: [SAP, NetSuite, Odoo, PostgreSQL]
requires: [cabinet, mcp]
---

# 3-Way AP Match (Invoice + PO + Receiving Slip)

## Purpose
Cross-verifies Vendor Invoice quantities and prices against both the original Purchase Order and the Warehouse Receiving Slip before authorizing Accounts Payable settlement.

## Governance Contract
- **Tier:** `commit_write_requires_approval`
- Flags short-shipments (invoiced qty > received qty) and unit-price variances exceeding workspace policy tolerances.
- Always stages a `permission.prompt` approval card in the 3D HUD when variance exceeds auto-approval thresholds.

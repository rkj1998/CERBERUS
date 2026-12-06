---
name: Vendor Contract Clause Auditor
slug: contract-clause-auditor
version: 1.0.0
category: Enterprise ERP
governanceTier: read_only
systems: [Odoo, NetSuite, SAP, PostgreSQL]
requires: [cabinet]
---

# Vendor Contract Clause Auditor

## Purpose
Parses supplier MSAs and order forms to extract auto-renewal notice windows, Net payment terms, annual uplift caps, and aggregate liability ceilings into a structured risk matrix.

## Governance Contract
- **Tier:** `read_only`
- Strictly read-only extraction; zero ledger or outbox mutations.

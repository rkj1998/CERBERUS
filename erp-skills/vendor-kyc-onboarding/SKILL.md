---
name: Vendor KYC & Tax Compliance Onboarding
slug: vendor-kyc-onboarding
version: 1.0.0
category: Enterprise ERP
governanceTier: stage_draft
systems: [SAP, NetSuite, Odoo, QuickBooks]
requires: [cabinet, mcp]
---

# Vendor KYC & Tax Compliance Onboarding

## Purpose
Validates prospective supplier tax identifiers (US EIN, EU VAT, GST), banking routing/IBAN checksums, and required compliance certificates (W-9, COI) before staging a new vendor master record in `erp-outbox/`.

## Governance Contract
- **Tier:** `stage_draft`
- Flags missing or invalid KYC fields and stages only validated draft vendor packets into `OUTBOX`.

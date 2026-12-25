# Security Specification — Undangan Digital

## 1. Data Invariants
1. A `guests/{guestId}` document must always use a validated alphanumeric/hyphen ID (`^[a-zA-Z0-9_\-]+$`, max 64 chars) matching its `id` field.
2. Personal contact details (phone, email) are strictly isolated in `guests_private/{guestId}` and readable only by verified Admin or active Panitia staff.
3. Single-use QR invariant: once `checkedIn == true`, a Panitia officer cannot reset `checkedIn` back to `false` or erase `checkedInAt` / `checkedInBy`. Only an Admin can override.
4. Benefit claim invariant: once `mealClaimed`, `merchClaimed`, or `vipClaimed` is `true`, a Panitia officer cannot unclaim it back to `false`.
5. `auditLogs/{logId}` is strictly append-only (`update` and `delete` denied to everyone). `officerUid` must equal `request.auth.uid`.
6. Self-assigned privilege prevention: a signed-in user cannot create or modify their own `staff/{uid}` record to grant `admin` or `panitia` privileges. Bootstrapped admin is strictly `aluncell@gmail.com` with `email_verified == true`.
7. `events/{eventId}` updates and `guests/{guestId}` deletions are restricted to Admin only.
8. Every `list` query on `guests`, `guests_private`, `auditLogs`, and `staff` is gated by role checks (`isStaff()` / `isAdmin()`); zero blanket reads exist for unauthenticated callers.

## 2. Dirty Dozen Malicious Payloads
1. **Unverified Admin Email Spoof**: Caller token has `email: "aluncell@gmail.com"` and `email_verified: false`, tries to write `events/main-event`. Must return `PERMISSION_DENIED`.
2. **Self-Privilege Escalation**: Regular user writes `/staff/{ownUid}` with `role: "admin", active: true`. Must return `PERMISSION_DENIED`.
3. **Shadow Field Injection on Guest Create**: Panitia creates a walk-in guest with extra field `bypassQuota: true`. Must return `PERMISSION_DENIED`.
4. **ID Poisoning**: Creating `/guests/` with a 200-char ID or invalid characters (`../hack$`). Must return `PERMISSION_DENIED`.
5. **Single-Use QR Reset Attack**: Panitia updates an already checked-in guest setting `checkedIn: false`. Must return `PERMISSION_DENIED`.
6. **Benefit Double-Claim Reset**: Panitia updates a guest with `mealClaimed: true` back to `mealClaimed: false`. Must return `PERMISSION_DENIED`.
7. **Audit Log Tampering**: Staff tries to `update` or `delete` an existing `auditLogs/{logId}` entry to hide a duplicate rejection. Must return `PERMISSION_DENIED`.
8. **Spoofed Officer UID in Audit Log**: Staff creates an audit log with `officerUid: "another-uid"`. Must return `PERMISSION_DENIED`.
9. **Value Poisoning on Guest Name**: Updating `guests/UND-8K2M` with a 500-char `name` or numeric `name`. Must return `PERMISSION_DENIED`.
10. **PII Leak Attempt**: Non-staff authenticated user calls `get` or `list` on `/guests_private/UND-8K2M`. Must return `PERMISSION_DENIED`.
11. **Guest List Scraping**: Non-staff authenticated user calls `list` on `/guests`. Must return `PERMISSION_DENIED`.
12. **Client-Forged Timestamp**: Creating an `auditLogs` entry with `createdAt` not equal to `request.time`. Must return `PERMISSION_DENIED`.

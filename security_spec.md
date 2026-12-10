# EduYield Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: `/users/{userId}` contains operator email and profile fields; readable and writable only by `request.auth.uid == userId` (with verified email) or verified admin (`kmcorthoaid@gmail.com`).
2. **Tenant Isolation**: Every `/institutes/{instituteId}`, `/leads/{leadId}`, `/feeAccounts/{accountId}`, `/tasks/{taskId}`, and `/interactions/{interactionId}` document carries `ownerId == request.auth.uid`. List and get queries enforce `resource.data.ownerId == request.auth.uid`.
3. **Referential Integrity**: Creating a lead, fee account, task, or interaction requires `exists(/databases/$(database)/documents/institutes/$(incoming().instituteId))` and verifying that institute's `ownerId == request.auth.uid`.
4. **Immutable Audit Trail**: `/interactions/{interactionId}` is append-only; updates and deletes are strictly denied for regular users so parent outreach audit trails cannot be tampered with.
5. **Terminal State Protection**: Completed operator tasks (`status == 'Completed'`) and finalized leads (`stage == 'Admitted'` or `stage == 'Lost'`) cannot be silently mutated without verified admin override.
6. **Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on update; `createdAt` and `ownerId` and `instituteId` are immutable after creation.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Institute Create**: `{ "id": "inst_1", "ownerId": "victim_uid", ... }` by `attacker_uid`.
2. **Shadow / Ghost Field Injection on Lead Create**: Valid lead payload plus `"isAdminOverride": true`.
3. **Orphan Lead Create**: Valid lead payload referencing non-existent `instituteId: "inst_missing"`.
4. **Cross-Tenant Lead Injection**: Valid lead payload referencing another user's existing `instituteId`.
5. **ID Poisoning**: Creating `/leads/bad$id!with*1500_chars...` failing `isValidId()`.
6. **Client Timestamp Forgery**: Creating a lead with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
7. **Unverified Email Write**: Authenticated user with `email_verified: false` attempting to create an institute.
8. **PII Cross-User Read**: User B attempting `get` on `/users/userA`.
9. **Value Poisoning on Lead Update**: Updating allowed key `stage` to a 500-char string or non-enum value `"HACKED"`.
10. **Immutable Field Tampering**: Attempting to change `ownerId` or `createdAt` during a fee account update.
11. **Terminal State Violation**: Non-admin attempting to update a task whose `existing().status == 'Completed'`.
12. **Audit Log Tampering**: Non-admin attempting `update` or `delete` on `/interactions/{interactionId}`.

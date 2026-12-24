# Magic Moment — Firestore Security Spec

## Data Invariants
1. Every document ID matches `^[a-zA-Z0-9_\-]+$` and is at most 128 characters.
2. Only authenticated users with verified emails (`email_verified == true`) can create or update documents.
3. Non-admin users can only create `memories`, `notes`, and `friends` with `approvalStatus == 'pending'`. Only verified admins can create `'approved'` entries or change `approvalStatus`.
4. `ownerUid` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. Phone numbers are isolated inside `/friends/{friendId}/private/contact` so hidden numbers (`hideMyPhone == true`) and unapproved entries cannot be read by other members at the database layer.
6. All `allow list` queries strictly check `resource.data.approvalStatus == 'approved' || resource.data.ownerUid == request.auth.uid || isAdmin()`.

## Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read of `/memories/mem-1`.
2. Non-admin creating `/memories/mem-2` with `approvalStatus: 'approved'`.
3. Spoofed admin email with `email_verified: false` approving a pending memory.
4. Creating `/memories/mem-3` with a ghost field `shadowFlag: true`.
5. Creating `/memories/mem-4` with `ownerUid` set to another user's UID.
6. Member modifying `approvalStatus` from `'pending'` to `'approved'` on their own memory.
7. Creating `/memories/` with a 500-character invalid document ID containing spaces.
8. Member reading `/friends/fr-hidden/private/contact` when parent friend has `hideMyPhone: true`.
9. Member listing `/friends` without filtering approved/owned docs.
10. Creating `/notes/note-1` with a client-forged past `createdAt` timestamp instead of `request.time`.
11. Non-admin updating `/settings/app` to disable `requireApproval`.
12. Non-admin creating `/admins/{theirUid}` to escalate privileges.

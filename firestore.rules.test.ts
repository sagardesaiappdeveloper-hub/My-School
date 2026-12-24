/**
 * Declarative security test cases verifying Magic Moment's Dirty Dozen payloads
 * against firestore.rules (run with @firebase/rules-unit-testing + Firestore Emulator).
 */
export const DIRTY_DOZEN_CASES = [
  { id: 1, description: 'Unauthenticated read of /memories/mem-1', expected: 'PERMISSION_DENIED' },
  { id: 2, description: 'Non-admin creating memory with approvalStatus=approved', expected: 'PERMISSION_DENIED' },
  { id: 3, description: 'Spoofed admin email with email_verified=false approving memory', expected: 'PERMISSION_DENIED' },
  { id: 4, description: 'Creating memory with shadow/ghost field', expected: 'PERMISSION_DENIED' },
  { id: 5, description: 'Creating memory with forged ownerUid', expected: 'PERMISSION_DENIED' },
  { id: 6, description: 'Member changing approvalStatus from pending to approved', expected: 'PERMISSION_DENIED' },
  { id: 7, description: 'Invalid 500-char document ID containing spaces', expected: 'PERMISSION_DENIED' },
  { id: 8, description: 'Non-owner reading /friends/fr-hidden/private/contact when hideMyPhone=true', expected: 'PERMISSION_DENIED' },
  { id: 9, description: 'Member listing /friends without approved/owner filter', expected: 'PERMISSION_DENIED' },
  { id: 10, description: 'Creating note with client-forged createdAt timestamp', expected: 'PERMISSION_DENIED' },
  { id: 11, description: 'Non-admin updating /settings/app', expected: 'PERMISSION_DENIED' },
  { id: 12, description: 'Non-admin escalating via /admins/{uid}', expected: 'PERMISSION_DENIED' },
] as const;

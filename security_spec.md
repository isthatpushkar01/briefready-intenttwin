# BriefReady – IntentTwin Security Specification

## Data Invariants
1. **Owner & Member Isolation**: Every project document belongs to a single immutable `ownerId`. Only users listed in `/projects/{projectId}/members/{uid}` (and mirrored in bounded `memberUids <= 20`) can read or interact with project subcollections.
2. **PII Isolation**: User emails live exclusively in `/profiles/{userId}`, readable/writable only by `request.auth.uid == userId`. No blanket `allow read: if isSignedIn()` exists anywhere.
3. **Blind IntentTwin Responses**: `/projects/{projectId}/scenarios/{scenarioId}/responses/{role}` can only be read by its own `authorUid`, or by project members **after** both `clientSubmitted == true && devSubmitted == true` on the parent scenario.
4. **No Dual-Role Self-Approval**: On any Decision, `clientApprovedBy` and `devApprovedBy` cannot equal the same `uid`, and changing the proposed resolution resets both approvals and increments `version`.
5. **Immutable Timestamps & Keys**: `createdAt` must equal `request.time` on creation and never change on update; `updatedAt` must equal `request.time`. All document IDs match `^[a-zA-Z0-9_\-]+$` and are `<= 128` chars.
6. **Strict Invite Tokens**: Invitations cannot be listed by non-owners, must be `active` and unexpired (`expiresAt > request.time`), and accepting an invite binds `acceptedByUid == request.auth.uid`.

## The "Dirty Dozen" Attack Payloads
1. **Unauthenticated read/write** to `/projects/proj-1` -> DENIED.
2. **Cross-user profile read** (`userB` reads `/profiles/userA`) -> DENIED.
3. **Owner spoofing on create** (`userA` creates project with `ownerId: "userB"`) -> DENIED.
4. **Shadow field injection** on profile (`{ ..., isAdmin: true }`) -> DENIED via `keys().hasOnly(...)`.
5. **Oversized ID poisoning** (`projectId` of 200+ chars or invalid chars `$bad!`) -> DENIED via `isValidId`.
6. **Timestamp spoofing** (`createdAt` set to client date instead of `request.time`) -> DENIED.
7. **Unbounded array injection** (`memberUids` with 25 UIDs) -> DENIED via `.size() <= 20`.
8. **Blind answer peeking** (`client` reads `/responses/developer` while `clientSubmitted == false`) -> DENIED.
9. **Dual-role self-approval** (`userA` approves both `client` and `developer` on same decision) -> DENIED.
10. **Approval persistence after resolution edit** (updating `proposedDecision` without resetting approvals) -> DENIED.
11. **Invite scraping** (`userB` calls `list` on `/invitations`) -> DENIED.
12. **Stale/revoked invite acceptance** (accepting an invite with `status: "revoked"` or expired `expiresAt`) -> DENIED.

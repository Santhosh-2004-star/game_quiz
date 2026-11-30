# Lorebound Firestore Security Specification

## 1. Data Invariants
1. **Identity Ownership**: Every `/users/{userId}` document must have `uid == userId == request.auth.uid`. No user may create or edit another user's profile.
2. **No PII Exposure**: User profiles contain zero email addresses, phone numbers, or addresses.
3. **Leaderboard Integrity**: Leaderboard entries must reference `uid == request.auth.uid`, bounded score (`0 <= score <= 50000`), valid category enum, and server timestamp `request.time`. Entries are immutable once created (no update tampering).
4. **Guild Master Gate**: A user can only exist as a member in `/guilds/{guildId}/members/{memberUid}` if the parent `/guilds/{guildId}` exists. Updating a guild's `memberCount` or `totalPoints` is strictly constrained to valid incremental deltas (`+1`/`-1` on join/leave, or positive point contribution up to `50000` per match when the user is an authenticated member of that guild).
5. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time` on creation/update and `createdAt` is immutable after creation.
6. **Path & Size Hardening**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), strings are size-bounded, and arrays (`unlockedSkins`, `unlockedBadges`) are strictly bounded (`<= 20` / `<= 30`).

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Write**: Creating `/users/attacker` with `request.auth == null`.
2. **Identity Spoofing**: User `alice` writing `/users/bob` or setting `uid: "bob"` inside `/users/alice`.
3. **Ghost Shadow Field**: Creating `/users/alice` with an extra undeclared field `isAdmin: true` or `role: "superadmin"`.
4. **Timestamp Forgery**: Submitting `createdAt` set to a client-chosen past date instead of `request.time`.
5. **Score Overflow / Negative Score**: Submitting a `/leaderboard/{id}` document with `score: 99999999` or `score: -500`.
6. **Leaderboard Tampering**: Attempting to `update` an existing `/leaderboard/{id}` score after submission.
7. **Unbounded Array Bomb**: Writing `/users/alice` with 500 strings in `unlockedSkins`.
8. **ID Poisoning**: Creating `/guilds/bad$id!!` or a 500-character document ID.
9. **Non-Member Guild Hijack**: User `eve` (not in `guilds/g1/members/eve`) attempting to mutate `guilds/g1` `name` or `motto` or `totalPoints`.
10. **Guild Leader Spoofing on Create**: Creating `/guilds/g2` with `leaderUid: "someone_else"`.
11. **Member Role Escalation**: A guild member updating their `/guilds/g1/members/alice` document `role` from `"member"` to `"leader"`.
12. **Blanket Unverified Email Write**: A user with `email_verified == false` attempting a write mutation.

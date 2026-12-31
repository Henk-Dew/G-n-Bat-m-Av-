# Security Specification — Günbatımı Avı

## 1. Data Invariants
- Every document in `/leaderboard/{entryId}` is publicly readable because it contains no PII (only nickname, score, match stats, weapon id, mode, duration, timestamp).
- Writes (`create`) to `/leaderboard/{entryId}` require a signed-in Google user with `request.auth.token.email_verified == true`.
- `playerUid` must exactly match `request.auth.uid`.
- No shadow/extra fields are allowed (`hasAll` + `hasOnly`).
- `createdAt` must equal `request.time`.
- Numeric bounds prevent score/accuracy poisoning (`score` in `[-50000, 500000]`, `accuracy` in `[0, 100]`, `birdsHit` in `[0, 5000]`, `penalties` in `[0, 1000]`).
- Entries are immutable (`allow update: if false;`) to prevent score tampering after submission.
- Only the owning player (`existing().playerUid == request.auth.uid`) can delete their own entry.

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated `create` to `/leaderboard/e1`.
2. Signed-in with `email_verified: false` attempting `create`.
3. Identity spoofing: `playerUid: "other-user"` != `request.auth.uid`.
4. Shadow field injection: adding `"isAdmin": true` or `"verified": true`.
5. Score poisoning: `score: 999999999`.
6. Wrong type: `score: "1000"` (string).
7. Oversized `playerName` (200 chars).
8. Fake client timestamp: `createdAt: "2020-01-01T00:00:00Z"`.
9. Invalid `mode`: `"hacked"`.
10. Invalid `durationSec`: `999`.
11. `update` attempt on an existing leaderboard score (score tampering).
12. `delete` attempt by a different authenticated user.

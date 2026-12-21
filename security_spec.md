# Instant Cuts — Firestore Security Specification

## 1. Data Invariants
- `/projects/{projectId}` contains only public, non-PII portfolio items (`isPublic == true`).
- Only a verified admin (`request.auth.token.email_verified == true` and either matching bootstrapped owner email `heychaitanya.1@gmail.com` or possessing a document at `/admins/{uid}`) may create, update, or delete projects or update `/meta/projectsState`.
- Project IDs match `^[a-zA-Z0-9_-]+$` and stay `<= 128` chars.
- Immutable fields on update: `id`, `ownerUid`, `createdAt`, `isPublic`.
- Temporal integrity: `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
- Preview images in `thumbnailUrl` and `mediaUrls[0]` allow only empty strings, `https://` / `http://`, safe app-relative paths (`/assets/`, `/src/assets/`, `/api/uploads/`), or strictly validated raster base64 data URLs (`jpeg`/`jpg`/`png`/`webp`/`gif`, never `svg`).
- Public `list` queries MUST filter `where('isPublic', '==', true)` and are bounded by `limit(50)`.
- `/admins/{uid}` is strictly read-only for the matching user (`request.auth.uid == uid`) and unwritable from any client.

## 2. "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated project creation** — `POST /projects/p1` with `request.auth == null` -> DENIED.
2. **Unverified email spoofing** — `email == 'heychaitanya.1@gmail.com'` with `email_verified == false` -> DENIED.
3. **Non-admin verified user write** — `email == 'attacker@example.com'`, `email_verified == true` -> DENIED.
4. **Shadow/ghost field injection** — valid project payload plus `"isVerified": true` -> DENIED (`hasOnly`).
5. **Identity spoofing** — create with `ownerUid: "other-uid"` != `request.auth.uid` -> DENIED.
6. **Immutable field mutation** — update changing `ownerUid` or `createdAt` or `id` -> DENIED.
7. **Client-forged timestamp** — create/update with `updatedAt: "2020-01-01"` instead of `request.time` -> DENIED.
8. **ID poisoning** — document ID `../../bad` or `> 128` chars -> DENIED (`isValidId`).
9. **SVG XSS payload** — `thumbnailUrl: "data:image/svg+xml;base64,PHN2Zz4="` -> DENIED.
10. **Oversized field / Denial of Wallet** — `thumbnailUrl` length `> 450000` or `description` length `> 800` -> DENIED.
11. **Unbounded array** — `mediaUrls` with 5 items or non-string first element -> DENIED.
12. **Self-assigned admin escalation** — client write to `/admins/{request.auth.uid}` with `{ role: "admin" }` -> DENIED.

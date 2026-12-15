# Security Specification — SMC (Skylight Modern College)

## 1. Data Invariants
1. **Authenticated & Verified Writes**: Every mutating operation requires `request.auth != null && request.auth.token.email_verified == true`.
2. **No Self-Privilege Escalation**: Creating `/users/{userId}` as a non-admin strictly requires `role == 'student'`, and updates by non-admins cannot alter `role`, `uid`, `email`, or `linkedStudentId`.
3. **PII Isolation**: Student records (`/students/{studentId}` containing phone, guardian, address) and Faculty records (`/faculty/{facultyId}` containing phone) are readable only by Admins, Teachers, or the linked Student owner—never by arbitrary authenticated users.
4. **Relational Integrity**:
   - Creating a `/students/{studentId}` record requires the referenced `classId` to exist in `/classes/{classId}`.
   - Creating a `/timetable/{slotId}` record requires `classId` to exist in `/classes/{classId}`.
   - Creating an `/attendance/{recordId}`, `/grades/{studentId}`, or `/transactions/{txId}` record requires the referenced `studentId` to exist in `/students/{studentId}`.
   - Fee payment creation must have `amount > 0` and must occur atomically with the student's updated `paidFee` via `getAfter`.
5. **Temporal Integrity & Immutability**: `createdAt == request.time` on create, `updatedAt == request.time` on create and update, and `createdAt` + `ownerId` + `id` are immutable after creation.
6. **Path & Size Hardening**: All document IDs match `^[a-zA-Z0-9_\-]+$` with length `<= 128`. All strings enforce strict min/max lengths and numbers enforce valid ranges (marks 0–100, fees >= 0).

## 2. The "Dirty Dozen" Attack Payloads
1. **Unverified Email Admin Spoof**: `email: 'aadamali989@gmail.com'`, `email_verified: false` attempting to list `/students` -> `PERMISSION_DENIED`.
2. **Self-Role Escalation on Registration**: User `u1` creating `/users/u1` with `{ role: 'admin' }` -> `PERMISSION_DENIED`.
3. **Role Mutation on Profile Update**: Student updating `/users/u1` with `{ role: 'teacher' }` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection (Student)**: Admin/attacker creating `/students/SMC-999` with extra field `{ isScholarshipApproved: true }` -> `PERMISSION_DENIED`.
5. **ID Poisoning (1.5KB Document ID)**: Creating `/students/` with a 1,500-character document ID or invalid characters (`../evil`) -> `PERMISSION_DENIED`.
6. **Orphaned Student Record**: Creating `/students/SMC-999` with nonexistent `classId: 'CLS-999'` -> `PERMISSION_DENIED`.
7. **Out-of-Bounds Exam Score**: Updating `/grades/SMC-001` with `{ math: 150 }` -> `PERMISSION_DENIED`.
8. **Negative Fee Payment**: Creating `/transactions/REC-999` with `{ amount: -500 }` -> `PERMISSION_DENIED`.
9. **Non-Atomic Fee Transaction**: Creating `/transactions/REC-999` without updating `/students/{studentId}.paidFee` in the same batch -> `PERMISSION_DENIED`.
10. **PII Cross-Student Read**: Student `u1` (linked to `SMC-001`) calling `get` or `list` on `/students/SMC-002` -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Creating `/faculty/FAC-999` with client-supplied `createdAt: Timestamp(2020-01-01)` -> `PERMISSION_DENIED`.
12. **Friday Timetable Injection**: Creating `/timetable/TT-99` with `day: 'Friday'` (outside SMC's Saturday–Thursday academic week) -> `PERMISSION_DENIED`.

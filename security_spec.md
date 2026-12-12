# Security Specification — Human Capital Exchange

## 1. Data Invariants
1. **Authenticated & Verified Only**: Every Firestore read and write requires a signed-in user with `request.auth.token.email_verified == true`.
2. **Role & Ownership Enforcement**:
   - Users can read and manage only their own `/users/{uid}` profile (including choosing their demo `'Lead'` or `'Employee'` role and `linkedEmployeeId`).
   - Only a user whose `/users/{uid}` has `role == 'Lead'` can create/edit/delete `/projects/{projectId}` or approve/decline `/projects/{projectId}/assignments/{employeeId}`.
   - An Employee can only submit corrections (`/corrections/{correctionId}`) and update profile evidence (`/employees/{employeeId}`) for the single `linkedEmployeeId` attached to their `/users/{uid}` document.
3. **Referential Integrity**:
   - Every `/projects/{projectId}/assignments/{employeeId}` requires both parent `/projects/{projectId}` and `/employees/{employeeId}` to exist.
   - Every `/corrections/{correctionId}` requires `/employees/{employeeId}` to exist.
4. **No Shadow Fields, Bounded Arrays, Server Timestamps**:
   - Every collection uses `keys().hasAll(...)` and `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, strict string `.size()` limits, `isValidId()` regex guards, and `request.time` timestamp equality.
5. **Ethical & Privacy Isolation**:
   - Zero demographic or protected attributes (`age`, `gender`, `religion`, `caste`, `disability`, or proxies) exist anywhere in schemas.
   - `/users/{uid}` contains no `allow list` and strictly enforces `request.auth.uid == uid`.

## 2. The "Dirty Dozen" Payloads (Adversarial Rejection Matrix)
1. **Unauthenticated read on `/employees/emp_001`**: `auth = null` -> `PERMISSION_DENIED`.
2. **Unverified email write on `/users/u1`**: `auth.token.email_verified = false` -> `PERMISSION_DENIED`.
3. **Shadow field on `/projects/proj_1` create**: Includes `{ isAdminOverride: true }` -> `PERMISSION_DENIED` (`hasOnly` rejects).
4. **Employee attempting to approve an assignment**: User with `role == 'Employee'` writes to `/projects/proj_1/assignments/emp_001` -> `PERMISSION_DENIED` (`isLead()` false).
5. **Employee attempting to create a project**: User with `role == 'Employee'` writes to `/projects/proj_2` -> `PERMISSION_DENIED` (`isLead()` false).
6. **Employee correcting another employee's profile**: User linked to `emp_001` updates `/employees/emp_002` -> `PERMISSION_DENIED` (`isLinkedEmployee('emp_002')` false).
7. **Employee submitting correction for another employee**: User linked to `emp_001` creates `/corrections/corr_1` with `employeeId: 'emp_002'` -> `PERMISSION_DENIED`.
8. **Spoofed `submittedByUid` in correction**: User `u1` creates `/corrections/corr_1` with `submittedByUid: 'u2'` -> `PERMISSION_DENIED`.
9. **Client-forged timestamp**: Create `/projects/proj_1` with `createdAt` != `request.time` -> `PERMISSION_DENIED`.
10. **Oversized ID poisoning**: Create `/projects/` with 200-char ID or invalid characters (`proj$1`) -> `PERMISSION_DENIED` (`isValidId` rejects).
11. **Oversized string DoS**: Update `/employees/emp_001` with `projectText` of 5,000 characters -> `PERMISSION_DENIED` (`<= 2500`).
12. **Unbounded list or re-seeding overwrite**: Overwrite `/meta/seedStatus` after seeding -> `PERMISSION_DENIED` (`allow update: if false`).

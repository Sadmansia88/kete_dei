# API

Base path `/api/v1`. Send the web session cookie (same origin only) or `Authorization: Bearer <access token>`.

Success: `{ "ok": true, "data": … }`. Failure: `{ "ok": false, "error": { "code": "invalid_input", "fields": { "phone": "phone" } } }`.

| Status | Meaning |
|---|---|
| 401 | Not signed in |
| 403 | Signed in without permission, or a foreign origin |
| 404 | Missing, or hidden from this user |
| 409 | Conflicts with the current state |
| 422 | Invalid fields |
| 429 | Rate limited |

| Method and path | Who | Does |
|---|---|---|
| POST /auth/sign-up | anyone | Creates an account; `confirmed: false` means an email was sent |
| POST /auth/sign-in, /auth/sign-out | anyone | Starts or ends a web session |
| POST /auth/forgot-password | anyone | Sends a reset link; the answer never reveals whether the account exists |
| POST /auth/update-password | signed in | Changes the password and signs out other devices |
| GET, PATCH /me | signed in | Profile and salon roles |
| POST /invitations/:id/accept | invited email | Joins a salon |
| GET /salons | anyone | Verified salons |
| POST /salons | signed in | Registers a salon |
| PATCH /salons/:id | owner, manager | Edits the public profile |
| PATCH, POST /salons/:id/verification | owner | Edits verification details; sends a rejected salon back |
| PUT /salons/:id/hours | owner, manager | Saves all seven days |
| POST /salons/:id/services | owner, manager | Adds a service |
| PUT, PATCH, DELETE /salons/:id/services/:id | owner, manager | Edits, shows or hides, archives |
| POST, DELETE /salons/:id/invitations | owner | Invites staff, withdraws an invitation (`/:id`) |
| PATCH, DELETE /salons/:id/members/:id | owner | Changes a role, removes a person |
| POST /admin/salons/:id/review | super admin | `approved`, `rejected` or `suspended`; the last two need a reason |

Limits: sign-in 30 per IP and 10 per email in 15 minutes; sign-up 10 per IP per hour; other writes 60 per minute per user.

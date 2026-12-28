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
| GET /salons?q=&district=&audience=&open=1&lat=&lng=&offset= | anyone | Search, 20 at a time |
| POST /bookings | signed in | Takes a live serial or an appointment; send a new `key` (UUID) per booking and reuse it on retry |
| POST /bookings/:id/cancel, /reschedule | the customer, or the salon's desk | Cancels with an optional reason; moves an appointment |
| POST /bookings/:id/status | desk, or the barber for their own | `confirmed`, `in_service`, `completed`, `no_show` |
| POST /barbers/:id/queue | desk, or that barber | Pauses or reopens today's serials |
| POST /barbers/:id/call | desk, or that barber | Calls the next serial, or the same customer again |
| POST /salons/:id/walk-ins | desk, or a barber for their own chair | Adds a walk-in; send a `key` as for bookings |
| GET, PATCH /notifications | signed in | Latest notices; marks as read up to a time |
| GET /auth/realtime-token | signed in | A token for live updates, valid under an hour |
| GET, PUT, DELETE /push/subscription | signed in | The site's public push key; saves or removes this browser |
| POST /push/deliver | the database's clock | Sends waiting push alerts; safe for anyone to call |
| PUT, DELETE /favourites/:salonId | signed in | Saves or removes a salon |
| POST /salons | signed in | Registers a salon |
| PATCH /salons/:id | owner, manager | Edits the public profile |
| PATCH, POST /salons/:id/verification | owner | Edits verification details; sends a rejected salon back |
| PUT /salons/:id/hours | owner, manager | Saves all seven days |
| POST /salons/:id/barbers; PUT, PATCH, DELETE /salons/:id/barbers/:id | owner, manager | Adds, edits, shows or hides, archives a barber |
| POST, DELETE /salons/:id/barbers/:id/time-off | owner, manager | A barber's day off |
| POST, DELETE /salons/:id/closures | owner, manager | Holidays (`/:id` to remove) |
| PATCH /salons/:id/settings; PUT /salons/:id/location | owner, manager | Automatic confirmation; map position |
| PUT, DELETE /salons/:id/photo | owner, manager | Cover photo: raw JPEG or WebP body, up to 4 MB |
| POST /salons/:id/services | owner, manager | Adds a service |
| PUT, PATCH, DELETE /salons/:id/services/:id | owner, manager | Edits, shows or hides, archives |
| POST, DELETE /salons/:id/invitations | owner | Invites staff, withdraws an invitation (`/:id`) |
| PATCH, DELETE /salons/:id/members/:id | owner | Changes a role, removes a person |
| POST /bookings/:id/payment; POST /payments/:id/void | desk; owner, manager | Records money received by hand; cancels a wrong record |
| PUT /bookings/:id/review; POST /bookings/:id/complaint | the customer | Reviews a finished visit; reports a problem to the platform |
| PATCH /admin/reviews/:id; PATCH /admin/complaints/:id | super admin | Hides or shows a review; answers a complaint |
| POST /admin/plans, PATCH /admin/plans/:id | super admin | Subscription plans |
| POST /admin/subscriptions, DELETE /admin/subscriptions/:salonId | super admin | Records a fee (send a new `key` per fee); ends a subscription |
| PUT /admin/settings | super admin | Support contact, site notice, new salon registration |
| POST /admin/salons/:id/review | super admin | `approved`, `rejected` or `suspended`; the last two need a reason |

Limits: sign-in 30 per IP and 10 per email in 15 minutes; sign-up 10 per IP per hour; bookings 20 per hour per user; other writes 60 per minute per user.

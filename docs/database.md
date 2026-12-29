# Database

Eleven migrations in `supabase/migrations`, run in order. 32 public tables, all with Row Level Security.

## Rules the database itself enforces

| Rule | How |
|---|---|
| A barber cannot have overlapping appointments | Exclusion constraint on `appointment_slots` (barber, time range) |
| A serial number is unique in its queue | Unique (`queue_id`, `serial_number`) |
| One customer in the chair per queue | Partial unique index where status is `serving` |
| A double tap books once | Unique (`customer_id`, `idempotency_key`) on `bookings` |
| At most five active bookings per customer, salon and day | Checked inside `create_booking` under the salon-day lock |
| One customer in the chair per barber | Partial unique index where status is `in_service` |
| A holiday, day off or removed barber cannot strand booked customers | `protect_bookings` triggers |
| One salon's barber, service or booking cannot be linked to another's | Composite foreign keys that include `salon_id` |
| A gateway payment cannot be `paid` without a reference and a verification time | Check constraint on `payments` |
| A salon always has an owner | Trigger on `salon_members` |
| Roles, salon status, bookings and payments cannot be written directly | No column or table grants; only functions change them |

## The booking engine

- **Business date.** A closing time earlier than the opening time means the next day. A booking at 12:30 AM belongs to the date the shop opened on. `private.business_date(salon)` answers "which day is it for this shop now?".
- **One lock per salon day.** Every change to a salon's day (book, cancel, move, start, finish, pause, holiday) takes the same advisory lock, so two requests never decide from the same stale picture.
- **Serials.** `create_booking` updates `queues.last_serial` in the same transaction that inserts the ticket. The row lock makes numbers unique and gap-free. A cancelled ticket keeps its number.
- **Appointments.** Free times are calculated from salon hours, holidays, shifts, breaks, days off, existing appointments and, for today, the live queue. The exclusion constraint is the last guard.
- **Waiting time.** `private.queue_plan` walks the barber's day: the time left on the current customer, then each waiting customer in order, stepping over breaks and reserved appointments that do not leave enough room. If a service overruns, it assumes five more minutes.
- **Defaults.** A barber with no saved services does all of them. A barber with no saved shifts works whenever the salon is open.

## Sign-in history

A trigger on `auth.sessions` adds a row to `sign_ins` for every sign-in, on the website and in the app: who, when, and the browser's description of itself. No IP address and no password is stored. If recording fails, the sign-in still succeeds. Nobody can read the table directly; `admin_sign_ins` and `admin_accounts` answer super admins only. Rows are kept until the account is deleted. The sign-in and sign-up pages tell people that this is recorded.

## The live queue

- **Calling.** `call_next` calls the lowest waiting serial. If someone is already called, it calls that person again, so ten taps never skip ten people. A customer who missed their turn can be put back with the same number.
- **Walk-ins.** `add_walk_in` gives the next serial in the same queue. Staff may use it while online serials are paused.
- **Live messages.** Triggers send an empty "changed" message to `salon:<id>` or `user:<id>`, once per transaction. The policy on `realtime.messages` decides who may listen. Nobody can send from a browser. Each screen then reads again with its own rights.
- **Notices.** Triggers write rows in `notifications`. "Your turn is near" goes out once per ticket, when two or fewer people are ahead.
- **The clock.** `pg_cron` runs every minute for reminders and push delivery, and every half hour to close past days. Unfinished bookings become `unrecorded`; staff can still mark them finished or missed. Nothing is guessed.
- **Changing hours.** Saving hours or shifts that would leave appointments outside working time raises `would_strand` until the person confirms.

## Service categories

`services.category` is one of 13 fixed kinds (`haircut`, `shave`, `beard` and so on). `search_salons` takes one as a filter. The names shown to people are in `packages/i18n` under `cat.*`, and the order is in `packages/business-logic/src/categories.ts`. A new category needs a migration that adds the enum value, a name in both languages and a drawing in `category-icon.tsx`; the type checker reports whichever is missing.

## Money, reviews and complaints

- **Payments** are what staff say they received: `cash`, or `mobile` for bKash or Nagad sent to the salon's own number. `record_payment` allows one per booking, from the start of the service. A mistake is cancelled by a manager, not deleted. Staff cannot record a gateway payment; the check constraint still demands a reference and a verification time for those.
- **Reports** count money on the day of the visit. `salon_report` and `admin_report` read the booking and payment rows each time, so there are no stored totals to go stale.
- **Reviews** come from the customer of a completed booking, once per visit, within 60 days, never from the salon's own team. The writer is shown as "Tanvir A."; nobody can read who wrote a review or for which booking except the writer. Hidden reviews do not count in the rating.
- **Complaints** go to the platform admin. The salon does not see them.
- **Subscriptions.** The admin records fees collected outside the site. Paying early adds to the time left. A late salon is shown as late; nothing is hidden or blocked automatically.

## Who can read what

| Data | Visitor | Customer | Barber | Receptionist | Manager | Owner | Admin |
|---|---|---|---|---|---|---|---|
| Verified salons, services, hours | yes | yes | yes | yes | yes | yes | yes |
| Bookings | no | own | assigned to them | salon | salon | salon | all |
| Payments | no | own | no | salon | salon | salon | all |
| Revenue and customer list | no | no | no | no | salon | salon | per salon |
| Reviews | public ones | and own | public ones | public ones | public ones | public ones | all |
| Complaints | no | own | no | no | no | no | all |
| Subscription and fees | no | no | no | no | no | own salon | all |
| Verification details | no | no | no | no | no | own salon | all |
| Audit log | no | no | no | no | no | own salon | all |

Managers and owners edit services, hours and the salon profile. Only owners manage the team.

## Full ERD

Generated from the migrated database. A foreign key to `auth.users` (from `profiles.id`) is not drawn.

```mermaid
erDiagram
  barbers ||--o{ appointment_slots : "barber_id, salon_id"
  barbers ||--o{ barber_services : "barber_id, salon_id"
  barbers ||--o{ barber_shifts : "barber_id, salon_id"
  barbers ||--o{ barber_time_off : "barber_id, salon_id"
  barbers ||--o{ bookings : "barber_id, salon_id"
  barbers ||--o{ queues : "barber_id, salon_id"
  bookings ||--o| appointment_slots : "booking_id, salon_id"
  bookings ||--o{ booking_items : "booking_id, salon_id"
  bookings ||--o{ complaints : "booking_id"
  bookings ||--o{ payments : "booking_id, salon_id"
  bookings ||--o| queue_tickets : "booking_id, salon_id"
  bookings ||--o| reviews : "booking_id, salon_id"
  districts ||--o{ salons : "district_id"
  divisions ||--o{ districts : "division_id"
  profiles ||--o{ barbers : "profile_id"
  profiles ||--o{ bookings : "customer_id"
  profiles ||--o{ complaints : "customer_id"
  profiles ||--o{ favorites : "profile_id"
  profiles ||--o{ notifications : "profile_id"
  profiles ||--o{ payments : "recorded_by"
  profiles ||--o{ push_subscriptions : "profile_id"
  profiles ||--o{ queue_events : "actor_id"
  profiles ||--o{ reviews : "customer_id"
  profiles ||--o{ salon_invitations : "invited_by"
  profiles ||--o{ salon_members : "profile_id"
  profiles ||--o{ salon_verifications : "reviewed_by"
  profiles ||--o{ sign_ins : "profile_id"
  profiles ||--o{ subscription_payments : "recorded_by"
  queue_tickets ||--o{ queue_events : "ticket_id"
  queues ||--o{ queue_events : "queue_id"
  queues ||--o{ queue_tickets : "queue_id, salon_id"
  salons ||--o{ barbers : "salon_id"
  salons ||--o{ bookings : "salon_id"
  salons ||--o{ business_hours : "salon_id"
  salons ||--o{ complaints : "salon_id"
  salons ||--o{ favorites : "salon_id"
  salons ||--o{ notifications : "salon_id"
  salons ||--o{ queue_events : "salon_id"
  salons ||--o{ reviews : "salon_id"
  salons ||--o{ salon_closures : "salon_id"
  salons ||--o{ salon_invitations : "salon_id"
  salons ||--o{ salon_members : "salon_id"
  salons ||--o{ salon_subscriptions : "salon_id"
  salons ||--o| salon_verifications : "salon_id"
  salons ||--o{ services : "salon_id"
  salons ||--o{ subscription_payments : "salon_id"
  services ||--o{ barber_services : "salon_id, service_id"
  services ||--o{ booking_items : "salon_id, service_id"
  subscription_plans ||--o{ salon_subscriptions : "plan_id"
  subscription_plans ||--o{ subscription_payments : "plan_id"
  appointment_slots {
    uuid id PK
    uuid salon_id FK
    uuid barber_id FK
    uuid booking_id FK
    timestamptz starts_at
    timestamptz ends_at
    boolean is_active
    timestamptz created_at
  }
  audit_logs {
    bigint id PK
    uuid salon_id
    uuid actor_id
    text action
    text entity
    text entity_id
    jsonb changes
    timestamptz created_at
  }
  barber_services {
    uuid salon_id FK
    uuid barber_id PK, FK
    uuid service_id PK, FK
  }
  barber_shifts {
    uuid id PK
    uuid salon_id FK
    uuid barber_id FK
    smallint weekday
    time starts_at
    time ends_at
    time break_start
    time break_end
  }
  barber_time_off {
    uuid id PK
    uuid salon_id FK
    uuid barber_id FK
    date off_on
  }
  barbers {
    uuid id PK
    uuid salon_id FK
    uuid profile_id FK
    text display_name
    text bio
    boolean is_active
    timestamptz archived_at
    timestamptz created_at
    timestamptz updated_at
  }
  booking_items {
    uuid id PK
    uuid salon_id FK
    uuid booking_id FK
    uuid service_id FK
    text service_name
    numeric price_bdt
    smallint duration_minutes
  }
  bookings {
    uuid id PK
    uuid salon_id FK
    uuid customer_id FK
    uuid barber_id FK
    booking_mode mode
    booking_source source
    booking_status status
    date business_date
    text customer_name
    text customer_phone
    numeric total_bdt
    smallint duration_minutes
    text cancel_reason
    timestamptz created_at
    timestamptz updated_at
    uuid idempotency_key
    timestamptz started_at
    timestamptz finished_at
    timestamptz reminded_at
  }
  business_hours {
    uuid salon_id PK, FK
    smallint weekday PK
    boolean is_closed
    time opens_at
    time closes_at
  }
  complaints {
    uuid id PK
    uuid salon_id FK
    uuid booking_id FK
    uuid customer_id FK
    text body
    complaint_status status
    text resolution
    timestamptz created_at
    timestamptz updated_at
  }
  districts {
    smallint id PK
    smallint division_id FK
    text name
    text name_bn
  }
  divisions {
    smallint id PK
    text name
    text name_bn
  }
  favorites {
    uuid profile_id PK, FK
    uuid salon_id PK, FK
    timestamptz created_at
  }
  notifications {
    uuid id PK
    uuid profile_id FK
    uuid salon_id FK
    text kind
    jsonb data
    timestamptz read_at
    timestamptz created_at
    timestamptz pushed_at
  }
  payments {
    uuid id PK
    uuid salon_id FK
    uuid booking_id FK
    payment_method method
    payment_status status
    numeric amount_bdt
    text gateway_ref
    jsonb gateway_payload
    timestamptz verified_at
    uuid recorded_by FK
    timestamptz created_at
    timestamptz updated_at
    text note
  }
  platform_settings {
    boolean id PK
    boolean registrations_open
    text support_phone
    text support_email
    text notice
    text notice_bn
    timestamptz updated_at
  }
  profiles {
    uuid id PK, FK
    text full_name
    text phone
    app_locale locale
    platform_role platform_role
    timestamptz created_at
    timestamptz updated_at
  }
  push_subscriptions {
    uuid id PK
    uuid profile_id FK
    text endpoint
    text p256dh
    text auth
    timestamptz created_at
  }
  queue_events {
    bigint id PK
    uuid salon_id FK
    uuid queue_id FK
    uuid ticket_id FK
    text event
    uuid actor_id FK
    timestamptz created_at
  }
  queue_tickets {
    uuid id PK
    uuid salon_id FK
    uuid queue_id FK
    uuid booking_id FK
    integer serial_number
    ticket_status status
    timestamptz called_at
    timestamptz started_at
    timestamptz finished_at
    timestamptz created_at
    timestamptz updated_at
    timestamptz near_notified_at
  }
  queues {
    uuid id PK
    uuid salon_id FK
    uuid barber_id FK
    date business_date
    queue_status status
    integer last_serial
    timestamptz created_at
    timestamptz updated_at
  }
  reviews {
    uuid id PK
    uuid salon_id FK
    uuid booking_id FK
    uuid customer_id FK
    text author_name
    smallint rating
    text comment
    review_status status
    timestamptz created_at
    timestamptz updated_at
  }
  salon_closures {
    uuid id PK
    uuid salon_id FK
    date closed_on
    text reason
  }
  salon_invitations {
    uuid id PK
    uuid salon_id FK
    text email
    salon_role role
    uuid invited_by FK
    timestamptz expires_at
    timestamptz accepted_at
    timestamptz created_at
  }
  salon_members {
    uuid id PK
    uuid salon_id FK
    uuid profile_id FK
    salon_role role
    timestamptz created_at
    timestamptz updated_at
  }
  salon_subscriptions {
    uuid id PK
    uuid salon_id FK
    uuid plan_id FK
    subscription_status status
    timestamptz current_period_end
    timestamptz created_at
    timestamptz updated_at
  }
  salon_verifications {
    uuid salon_id PK, FK
    text contact_name
    text trade_license_no
    text decision_reason
    timestamptz submitted_at
    timestamptz reviewed_at
    uuid reviewed_by FK
  }
  salons {
    uuid id PK
    text slug
    text name
    text name_bn
    text description
    salon_audience audience
    text phone
    smallint district_id FK
    text area
    text address_line
    float8 latitude
    float8 longitude
    text timezone
    salon_status status
    boolean auto_confirm_appointments
    timestamptz created_at
    timestamptz updated_at
    text cover_path
  }
  services {
    uuid id PK
    uuid salon_id FK
    text name
    text name_bn
    text description
    numeric price_bdt
    smallint duration_minutes
    boolean is_active
    timestamptz archived_at
    timestamptz created_at
    timestamptz updated_at
    service_category category
  }
  sign_ins {
    bigint id PK
    uuid profile_id FK
    timestamptz signed_in_at
    text user_agent
  }
  subscription_payments {
    uuid id PK
    uuid salon_id FK
    uuid plan_id FK
    smallint months
    numeric amount_bdt
    text note
    timestamptz paid_until
    uuid recorded_by FK
    uuid idempotency_key
    timestamptz created_at
  }
  subscription_plans {
    uuid id PK
    text code
    text name
    numeric monthly_price_bdt
    boolean is_active
  }
```

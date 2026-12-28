# Database

Six migrations in `supabase/migrations`, run in order. 27 public tables, all with Row Level Security.

## Rules the database itself enforces

| Rule | How |
|---|---|
| A barber cannot have overlapping appointments | Exclusion constraint on `appointment_slots` (barber, time range) |
| A serial number is unique in its queue | Unique (`queue_id`, `serial_number`) |
| One customer in the chair per queue | Partial unique index where status is `serving` |
| One active booking per customer, salon and day | Partial unique index on `bookings` |
| One salon's barber, service or booking cannot be linked to another's | Composite foreign keys that include `salon_id` |
| A gateway payment cannot be `paid` without a reference and a verification time | Check constraint on `payments` |
| A salon always has an owner | Trigger on `salon_members` |
| Roles, salon status, bookings and payments cannot be written directly | No column or table grants; only functions change them |

`queues.last_serial` is the counter. Phase 2 allocates a serial by locking that row, adding one and inserting the ticket in the same transaction. Cancelled tickets keep their number.

## Who can read what

| Data | Visitor | Customer | Barber | Receptionist | Manager | Owner | Admin |
|---|---|---|---|---|---|---|---|
| Verified salons, services, hours | yes | yes | yes | yes | yes | yes | yes |
| Bookings | no | own | assigned to them | salon | salon | salon | all |
| Payments | no | own | no | no | salon | salon | all |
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
  profiles ||--o{ queue_events : "actor_id"
  profiles ||--o{ reviews : "customer_id"
  profiles ||--o{ salon_invitations : "invited_by"
  profiles ||--o{ salon_members : "profile_id"
  profiles ||--o{ salon_verifications : "reviewed_by"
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
  salons ||--o{ salon_closures : "salon_id"
  salons ||--o{ salon_invitations : "salon_id"
  salons ||--o{ salon_members : "salon_id"
  salons ||--o{ salon_subscriptions : "salon_id"
  salons ||--o| salon_verifications : "salon_id"
  salons ||--o{ services : "salon_id"
  services ||--o{ barber_services : "salon_id, service_id"
  services ||--o{ booking_items : "salon_id, service_id"
  subscription_plans ||--o{ salon_subscriptions : "plan_id"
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
  }
  subscription_plans {
    uuid id PK
    text code
    text name
    numeric monthly_price_bdt
    boolean is_active
  }
```

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      appointment_slots: {
        Row: {
          barber_id: string
          booking_id: string
          created_at: string
          ends_at: string
          id: string
          is_active: boolean
          salon_id: string
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          barber_id: string
          booking_id: string
          created_at?: string
          ends_at: string
          id?: string
          is_active?: boolean
          salon_id: string
          starts_at: string
        }
        Update: {
          barber_id?: string
          booking_id?: string
          created_at?: string
          ends_at?: string
          id?: string
          is_active?: boolean
          salon_id?: string
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointment_slots_salon_id_barber_id_fkey"
            columns: ["salon_id", "barber_id"]
            isOneToOne: false
            referencedRelation: "barbers"
            referencedColumns: ["salon_id", "id"]
          },
          {
            foreignKeyName: "appointment_slots_salon_id_booking_id_fkey"
            columns: ["salon_id", "booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["salon_id", "id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          changes: Json | null
          created_at: string
          entity: string
          entity_id: string
          id: number
          salon_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          changes?: Json | null
          created_at?: string
          entity: string
          entity_id: string
          id?: never
          salon_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          changes?: Json | null
          created_at?: string
          entity?: string
          entity_id?: string
          id?: never
          salon_id?: string | null
        }
        Relationships: []
      }
      barber_services: {
        Row: {
          barber_id: string
          salon_id: string
          service_id: string
        }
        ComputedFields: never
        Insert: {
          barber_id: string
          salon_id: string
          service_id: string
        }
        Update: {
          barber_id?: string
          salon_id?: string
          service_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "barber_services_salon_id_barber_id_fkey"
            columns: ["salon_id", "barber_id"]
            isOneToOne: false
            referencedRelation: "barbers"
            referencedColumns: ["salon_id", "id"]
          },
          {
            foreignKeyName: "barber_services_salon_id_service_id_fkey"
            columns: ["salon_id", "service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["salon_id", "id"]
          },
        ]
      }
      barber_shifts: {
        Row: {
          barber_id: string
          break_end: string | null
          break_start: string | null
          ends_at: string
          id: string
          salon_id: string
          starts_at: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          barber_id: string
          break_end?: string | null
          break_start?: string | null
          ends_at: string
          id?: string
          salon_id: string
          starts_at: string
          weekday: number
        }
        Update: {
          barber_id?: string
          break_end?: string | null
          break_start?: string | null
          ends_at?: string
          id?: string
          salon_id?: string
          starts_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "barber_shifts_salon_id_barber_id_fkey"
            columns: ["salon_id", "barber_id"]
            isOneToOne: false
            referencedRelation: "barbers"
            referencedColumns: ["salon_id", "id"]
          },
        ]
      }
      barber_time_off: {
        Row: {
          barber_id: string
          id: string
          off_on: string
          salon_id: string
        }
        ComputedFields: never
        Insert: {
          barber_id: string
          id?: string
          off_on: string
          salon_id: string
        }
        Update: {
          barber_id?: string
          id?: string
          off_on?: string
          salon_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "barber_time_off_salon_id_barber_id_fkey"
            columns: ["salon_id", "barber_id"]
            isOneToOne: false
            referencedRelation: "barbers"
            referencedColumns: ["salon_id", "id"]
          },
        ]
      }
      barbers: {
        Row: {
          archived_at: string | null
          bio: string | null
          created_at: string
          display_name: string
          id: string
          is_active: boolean
          profile_id: string | null
          salon_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          bio?: string | null
          created_at?: string
          display_name: string
          id?: string
          is_active?: boolean
          profile_id?: string | null
          salon_id: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string
          id?: string
          is_active?: boolean
          profile_id?: string | null
          salon_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "barbers_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "barbers_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salon_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "barbers_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_items: {
        Row: {
          booking_id: string
          duration_minutes: number
          id: string
          price_bdt: number
          salon_id: string
          service_id: string
          service_name: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          duration_minutes: number
          id?: string
          price_bdt: number
          salon_id: string
          service_id: string
          service_name: string
        }
        Update: {
          booking_id?: string
          duration_minutes?: number
          id?: string
          price_bdt?: number
          salon_id?: string
          service_id?: string
          service_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_items_salon_id_booking_id_fkey"
            columns: ["salon_id", "booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["salon_id", "id"]
          },
          {
            foreignKeyName: "booking_items_salon_id_service_id_fkey"
            columns: ["salon_id", "service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["salon_id", "id"]
          },
        ]
      }
      bookings: {
        Row: {
          barber_id: string | null
          business_date: string
          cancel_reason: string | null
          created_at: string
          customer_id: string | null
          customer_name: string
          customer_phone: string | null
          duration_minutes: number
          finished_at: string | null
          id: string
          idempotency_key: string | null
          mode: Database["public"]["Enums"]["booking_mode"]
          reminded_at: string | null
          salon_id: string
          source: Database["public"]["Enums"]["booking_source"]
          started_at: string | null
          status: Database["public"]["Enums"]["booking_status"]
          total_bdt: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barber_id?: string | null
          business_date: string
          cancel_reason?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name: string
          customer_phone?: string | null
          duration_minutes: number
          finished_at?: string | null
          id?: string
          idempotency_key?: string | null
          mode: Database["public"]["Enums"]["booking_mode"]
          reminded_at?: string | null
          salon_id: string
          source?: Database["public"]["Enums"]["booking_source"]
          started_at?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          total_bdt: number
          updated_at?: string
        }
        Update: {
          barber_id?: string | null
          business_date?: string
          cancel_reason?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string
          customer_phone?: string | null
          duration_minutes?: number
          finished_at?: string | null
          id?: string
          idempotency_key?: string | null
          mode?: Database["public"]["Enums"]["booking_mode"]
          reminded_at?: string | null
          salon_id?: string
          source?: Database["public"]["Enums"]["booking_source"]
          started_at?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          total_bdt?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_salon_id_barber_id_fkey"
            columns: ["salon_id", "barber_id"]
            isOneToOne: false
            referencedRelation: "barbers"
            referencedColumns: ["salon_id", "id"]
          },
          {
            foreignKeyName: "bookings_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salon_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      business_hours: {
        Row: {
          closes_at: string | null
          is_closed: boolean
          opens_at: string | null
          salon_id: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          closes_at?: string | null
          is_closed?: boolean
          opens_at?: string | null
          salon_id: string
          weekday: number
        }
        Update: {
          closes_at?: string | null
          is_closed?: boolean
          opens_at?: string | null
          salon_id?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "business_hours_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salon_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_hours_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      complaints: {
        Row: {
          body: string
          booking_id: string | null
          created_at: string
          customer_id: string | null
          id: string
          resolution: string | null
          salon_id: string | null
          status: Database["public"]["Enums"]["complaint_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          booking_id?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          resolution?: string | null
          salon_id?: string | null
          status?: Database["public"]["Enums"]["complaint_status"]
          updated_at?: string
        }
        Update: {
          body?: string
          booking_id?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          resolution?: string | null
          salon_id?: string | null
          status?: Database["public"]["Enums"]["complaint_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "complaints_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "complaints_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "complaints_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salon_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "complaints_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      districts: {
        Row: {
          division_id: number
          id: number
          name: string
          name_bn: string
        }
        ComputedFields: never
        Insert: {
          division_id: number
          id: number
          name: string
          name_bn: string
        }
        Update: {
          division_id?: number
          id?: number
          name?: string
          name_bn?: string
        }
        Relationships: [
          {
            foreignKeyName: "districts_division_id_fkey"
            columns: ["division_id"]
            isOneToOne: false
            referencedRelation: "divisions"
            referencedColumns: ["id"]
          },
        ]
      }
      divisions: {
        Row: {
          id: number
          name: string
          name_bn: string
        }
        ComputedFields: never
        Insert: {
          id: number
          name: string
          name_bn: string
        }
        Update: {
          id?: number
          name?: string
          name_bn?: string
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string
          profile_id: string
          salon_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          profile_id: string
          salon_id: string
        }
        Update: {
          created_at?: string
          profile_id?: string
          salon_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salon_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          id: string
          kind: string
          profile_id: string
          pushed_at: string | null
          read_at: string | null
          salon_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          kind: string
          profile_id: string
          pushed_at?: string | null
          read_at?: string | null
          salon_id?: string | null
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          kind?: string
          profile_id?: string
          pushed_at?: string | null
          read_at?: string | null
          salon_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salon_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_bdt: number
          booking_id: string
          created_at: string
          gateway_payload: Json | null
          gateway_ref: string | null
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          note: string | null
          recorded_by: string | null
          salon_id: string
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_bdt: number
          booking_id: string
          created_at?: string
          gateway_payload?: Json | null
          gateway_ref?: string | null
          id?: string
          method: Database["public"]["Enums"]["payment_method"]
          note?: string | null
          recorded_by?: string | null
          salon_id: string
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          amount_bdt?: number
          booking_id?: string
          created_at?: string
          gateway_payload?: Json | null
          gateway_ref?: string | null
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          note?: string | null
          recorded_by?: string | null
          salon_id?: string
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_salon_id_booking_id_fkey"
            columns: ["salon_id", "booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["salon_id", "id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          id: boolean
          notice: string | null
          notice_bn: string | null
          registrations_open: boolean
          support_email: string | null
          support_phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          notice?: string | null
          notice_bn?: string | null
          registrations_open?: boolean
          support_email?: string | null
          support_phone?: string | null
          updated_at?: string
        }
        Update: {
          id?: boolean
          notice?: string | null
          notice_bn?: string | null
          registrations_open?: boolean
          support_email?: string | null
          support_phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          locale: Database["public"]["Enums"]["app_locale"]
          phone: string | null
          platform_role: Database["public"]["Enums"]["platform_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          id: string
          locale?: Database["public"]["Enums"]["app_locale"]
          phone?: string | null
          platform_role?: Database["public"]["Enums"]["platform_role"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          locale?: Database["public"]["Enums"]["app_locale"]
          phone?: string | null
          platform_role?: Database["public"]["Enums"]["platform_role"]
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          profile_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      queue_events: {
        Row: {
          actor_id: string | null
          created_at: string
          event: string
          id: number
          queue_id: string
          salon_id: string
          ticket_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          event: string
          id?: never
          queue_id: string
          salon_id: string
          ticket_id?: string | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event?: string
          id?: never
          queue_id?: string
          salon_id?: string
          ticket_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "queue_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "queue_events_queue_id_fkey"
            columns: ["queue_id"]
            isOneToOne: false
            referencedRelation: "queues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "queue_events_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salon_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "queue_events_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "queue_events_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "queue_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      queue_tickets: {
        Row: {
          booking_id: string
          called_at: string | null
          created_at: string
          finished_at: string | null
          id: string
          near_notified_at: string | null
          queue_id: string
          salon_id: string
          serial_number: number
          started_at: string | null
          status: Database["public"]["Enums"]["ticket_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          called_at?: string | null
          created_at?: string
          finished_at?: string | null
          id?: string
          near_notified_at?: string | null
          queue_id: string
          salon_id: string
          serial_number: number
          started_at?: string | null
          status?: Database["public"]["Enums"]["ticket_status"]
          updated_at?: string
        }
        Update: {
          booking_id?: string
          called_at?: string | null
          created_at?: string
          finished_at?: string | null
          id?: string
          near_notified_at?: string | null
          queue_id?: string
          salon_id?: string
          serial_number?: number
          started_at?: string | null
          status?: Database["public"]["Enums"]["ticket_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "queue_tickets_salon_id_booking_id_fkey"
            columns: ["salon_id", "booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["salon_id", "id"]
          },
          {
            foreignKeyName: "queue_tickets_salon_id_queue_id_fkey"
            columns: ["salon_id", "queue_id"]
            isOneToOne: false
            referencedRelation: "queues"
            referencedColumns: ["salon_id", "id"]
          },
        ]
      }
      queues: {
        Row: {
          barber_id: string
          business_date: string
          created_at: string
          id: string
          last_serial: number
          salon_id: string
          status: Database["public"]["Enums"]["queue_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          barber_id: string
          business_date: string
          created_at?: string
          id?: string
          last_serial?: number
          salon_id: string
          status?: Database["public"]["Enums"]["queue_status"]
          updated_at?: string
        }
        Update: {
          barber_id?: string
          business_date?: string
          created_at?: string
          id?: string
          last_serial?: number
          salon_id?: string
          status?: Database["public"]["Enums"]["queue_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "queues_salon_id_barber_id_fkey"
            columns: ["salon_id", "barber_id"]
            isOneToOne: false
            referencedRelation: "barbers"
            referencedColumns: ["salon_id", "id"]
          },
        ]
      }
      reviews: {
        Row: {
          author_name: string
          booking_id: string
          comment: string | null
          created_at: string
          customer_id: string | null
          id: string
          rating: number
          salon_id: string
          status: Database["public"]["Enums"]["review_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_name: string
          booking_id: string
          comment?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          rating: number
          salon_id: string
          status?: Database["public"]["Enums"]["review_status"]
          updated_at?: string
        }
        Update: {
          author_name?: string
          booking_id?: string
          comment?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          rating?: number
          salon_id?: string
          status?: Database["public"]["Enums"]["review_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_salon_id_booking_id_fkey"
            columns: ["salon_id", "booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["salon_id", "id"]
          },
          {
            foreignKeyName: "reviews_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salon_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      salon_closures: {
        Row: {
          closed_on: string
          id: string
          reason: string | null
          salon_id: string
        }
        ComputedFields: never
        Insert: {
          closed_on: string
          id?: string
          reason?: string | null
          salon_id: string
        }
        Update: {
          closed_on?: string
          id?: string
          reason?: string | null
          salon_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "salon_closures_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salon_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salon_closures_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      salon_invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          role: Database["public"]["Enums"]["salon_role"]
          salon_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          role: Database["public"]["Enums"]["salon_role"]
          salon_id: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["salon_role"]
          salon_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "salon_invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salon_invitations_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salon_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salon_invitations_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      salon_members: {
        Row: {
          created_at: string
          id: string
          profile_id: string
          role: Database["public"]["Enums"]["salon_role"]
          salon_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          profile_id: string
          role: Database["public"]["Enums"]["salon_role"]
          salon_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          profile_id?: string
          role?: Database["public"]["Enums"]["salon_role"]
          salon_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "salon_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salon_members_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salon_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salon_members_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      salon_subscriptions: {
        Row: {
          created_at: string
          current_period_end: string
          id: string
          plan_id: string
          salon_id: string
          status: Database["public"]["Enums"]["subscription_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_period_end: string
          id?: string
          plan_id: string
          salon_id: string
          status: Database["public"]["Enums"]["subscription_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_period_end?: string
          id?: string
          plan_id?: string
          salon_id?: string
          status?: Database["public"]["Enums"]["subscription_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "salon_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salon_subscriptions_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salon_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salon_subscriptions_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      salon_verifications: {
        Row: {
          contact_name: string
          decision_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          salon_id: string
          submitted_at: string
          trade_license_no: string | null
        }
        ComputedFields: never
        Insert: {
          contact_name: string
          decision_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          salon_id: string
          submitted_at?: string
          trade_license_no?: string | null
        }
        Update: {
          contact_name?: string
          decision_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          salon_id?: string
          submitted_at?: string
          trade_license_no?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "salon_verifications_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salon_verifications_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: true
            referencedRelation: "salon_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salon_verifications_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: true
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      salons: {
        Row: {
          address_line: string
          area: string
          audience: Database["public"]["Enums"]["salon_audience"]
          auto_confirm_appointments: boolean
          cover_path: string | null
          created_at: string
          description: string | null
          district_id: number
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          name_bn: string | null
          phone: string
          slug: string
          status: Database["public"]["Enums"]["salon_status"]
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_line: string
          area: string
          audience?: Database["public"]["Enums"]["salon_audience"]
          auto_confirm_appointments?: boolean
          cover_path?: string | null
          created_at?: string
          description?: string | null
          district_id: number
          id?: string
          latitude?: number | null
          longitude?: number | null
          name: string
          name_bn?: string | null
          phone: string
          slug: string
          status?: Database["public"]["Enums"]["salon_status"]
          timezone?: string
          updated_at?: string
        }
        Update: {
          address_line?: string
          area?: string
          audience?: Database["public"]["Enums"]["salon_audience"]
          auto_confirm_appointments?: boolean
          cover_path?: string | null
          created_at?: string
          description?: string | null
          district_id?: number
          id?: string
          latitude?: number | null
          longitude?: number | null
          name?: string
          name_bn?: string | null
          phone?: string
          slug?: string
          status?: Database["public"]["Enums"]["salon_status"]
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "salons_district_id_fkey"
            columns: ["district_id"]
            isOneToOne: false
            referencedRelation: "districts"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          archived_at: string | null
          category: Database["public"]["Enums"]["service_category"]
          created_at: string
          description: string | null
          duration_minutes: number
          id: string
          is_active: boolean
          name: string
          name_bn: string | null
          price_bdt: number
          salon_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          category?: Database["public"]["Enums"]["service_category"]
          created_at?: string
          description?: string | null
          duration_minutes: number
          id?: string
          is_active?: boolean
          name: string
          name_bn?: string | null
          price_bdt: number
          salon_id: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          category?: Database["public"]["Enums"]["service_category"]
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          is_active?: boolean
          name?: string
          name_bn?: string | null
          price_bdt?: number
          salon_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "services_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salon_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "services_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      sign_ins: {
        Row: {
          id: number
          profile_id: string
          signed_in_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          id?: never
          profile_id: string
          signed_in_at?: string
          user_agent?: string | null
        }
        Update: {
          id?: never
          profile_id?: string
          signed_in_at?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sign_ins_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_payments: {
        Row: {
          amount_bdt: number
          created_at: string
          id: string
          idempotency_key: string
          months: number
          note: string | null
          paid_until: string
          plan_id: string
          recorded_by: string | null
          salon_id: string
        }
        ComputedFields: never
        Insert: {
          amount_bdt: number
          created_at?: string
          id?: string
          idempotency_key: string
          months: number
          note?: string | null
          paid_until: string
          plan_id: string
          recorded_by?: string | null
          salon_id: string
        }
        Update: {
          amount_bdt?: number
          created_at?: string
          id?: string
          idempotency_key?: string
          months?: number
          note?: string | null
          paid_until?: string
          plan_id?: string
          recorded_by?: string | null
          salon_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_payments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_payments_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_payments_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salon_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_payments_salon_id_fkey"
            columns: ["salon_id"]
            isOneToOne: false
            referencedRelation: "salons"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          code: string
          id: string
          is_active: boolean
          monthly_price_bdt: number
          name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          id?: string
          is_active?: boolean
          monthly_price_bdt: number
          name: string
        }
        Update: {
          code?: string
          id?: string
          is_active?: boolean
          monthly_price_bdt?: number
          name?: string
        }
        Relationships: []
      }
    }
    Views: {
      salon_cards: {
        Row: {
          area: string | null
          audience: Database["public"]["Enums"]["salon_audience"] | null
          cover_path: string | null
          created_at: string | null
          description: string | null
          district_id: number | null
          district_name: string | null
          district_name_bn: string | null
          id: string | null
          is_open: boolean | null
          latitude: number | null
          longitude: number | null
          min_price: number | null
          name: string | null
          name_bn: string | null
          rating: number | null
          review_count: number | null
          slug: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "salons_district_id_fkey"
            columns: ["district_id"]
            isOneToOne: false
            referencedRelation: "districts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_invitation: { Args: { p_invitation_id: string }; Returns: string }
      add_walk_in: {
        Args: {
          p_barber_id?: string
          p_key: string
          p_name: string
          p_phone?: string
          p_salon_id: string
          p_service_ids: string[]
        }
        Returns: string
      }
      admin_accounts: {
        Args: { p_offset?: number; p_query?: string }
        Returns: {
          confirmed: boolean
          email: string
          full_name: string
          id: string
          joined_at: string
          last_sign_in_at: string
          phone: string
          platform_role: Database["public"]["Enums"]["platform_role"]
          salons: Json
          sign_in_count: number
        }[]
      }
      admin_audit: {
        Args: { p_entity?: string; p_offset?: number }
        Returns: {
          action: string
          actor: string
          changes: Json
          created_at: string
          entity: string
          id: number
          salon_name: string
          salon_name_bn: string
        }[]
      }
      admin_bookings: {
        Args: {
          p_offset?: number
          p_query?: string
          p_status?: Database["public"]["Enums"]["booking_status"]
        }
        Returns: {
          barber: string
          business_date: string
          created_at: string
          customer_name: string
          customer_phone: string
          id: string
          mode: Database["public"]["Enums"]["booking_mode"]
          salon_name: string
          salon_name_bn: string
          salon_slug: string
          serial: number
          source: Database["public"]["Enums"]["booking_source"]
          starts_at: string
          status: Database["public"]["Enums"]["booking_status"]
          taken: number
          total: number
        }[]
      }
      admin_report: { Args: { p_from: string; p_to: string }; Returns: Json }
      admin_salon_report: {
        Args: { p_from: string; p_to: string }
        Returns: {
          area: string
          bookings: number
          cancelled: number
          completed: number
          fees: number
          name: string
          name_bn: string
          no_shows: number
          paid_until: string
          plan: string
          rating: number
          review_count: number
          salon_id: string
          slug: string
          status: Database["public"]["Enums"]["salon_status"]
          taken: number
        }[]
      }
      admin_sign_ins: {
        Args: { p_offset?: number; p_query?: string }
        Returns: {
          email: string
          full_name: string
          id: number
          phone: string
          platform_role: Database["public"]["Enums"]["platform_role"]
          salons: Json
          signed_in_at: string
          user_agent: string
        }[]
      }
      call_next: { Args: { p_barber_id: string }; Returns: string }
      cancel_booking: {
        Args: { p_booking_id: string; p_reason?: string }
        Returns: undefined
      }
      cancel_subscription: { Args: { p_salon_id: string }; Returns: undefined }
      claim_pushes: {
        Args: Record<PropertyKey, never>
        Returns: {
          auth: string
          data: Json
          endpoint: string
          kind: string
          locale: Database["public"]["Enums"]["app_locale"]
          notification_id: string
          p256dh: string
          salon_id: string
        }[]
      }
      consume_rate_limit: {
        Args: { p_key: string; p_max: number; p_window_seconds: number }
        Returns: boolean
      }
      create_booking: {
        Args: {
          p_barber_id?: string
          p_date?: string
          p_guest_name?: string
          p_key: string
          p_mode: Database["public"]["Enums"]["booking_mode"]
          p_salon_id: string
          p_service_ids: string[]
          p_starts_at?: string
        }
        Returns: string
      }
      delete_push_subscription: {
        Args: { p_endpoint: string }
        Returns: undefined
      }
      get_available_slots: {
        Args: {
          p_barber_id?: string
          p_date: string
          p_salon_id: string
          p_service_ids: string[]
        }
        Returns: {
          starts_at: string
        }[]
      }
      get_barber_options: {
        Args: { p_salon_id: string; p_service_ids: string[] }
        Returns: {
          barber_id: string
          bio: string
          display_name: string
          serial_starts_at: string
          serial_state: string
          waiting: number
        }[]
      }
      get_ticket: {
        Args: { p_booking_id: string }
        Returns: {
          ahead: number
          expected_at: string
          now_serving: number
          serial_number: number
          status: Database["public"]["Enums"]["ticket_status"]
        }[]
      }
      moderate_review: {
        Args: {
          p_review_id: string
          p_status: Database["public"]["Enums"]["review_status"]
        }
        Returns: undefined
      }
      my_invitations: {
        Args: Record<PropertyKey, never>
        Returns: {
          expires_at: string
          id: string
          role: Database["public"]["Enums"]["salon_role"]
          salon_name: string
        }[]
      }
      push_keys: {
        Args: { p_private?: string; p_public?: string }
        Returns: {
          private_key: string
          public_key: string
        }[]
      }
      record_payment: {
        Args: {
          p_amount: number
          p_booking_id: string
          p_method: Database["public"]["Enums"]["payment_method"]
          p_note?: string
        }
        Returns: string
      }
      record_subscription_payment: {
        Args: {
          p_amount: number
          p_key: string
          p_months: number
          p_note?: string
          p_plan_id: string
          p_salon_id: string
        }
        Returns: string
      }
      register_salon: {
        Args: {
          p_address_line: string
          p_area: string
          p_audience: Database["public"]["Enums"]["salon_audience"]
          p_contact_name: string
          p_description: string
          p_district_id: number
          p_name: string
          p_name_bn: string
          p_phone: string
          p_trade_license_no: string
        }
        Returns: {
          address_line: string
          area: string
          audience: Database["public"]["Enums"]["salon_audience"]
          auto_confirm_appointments: boolean
          cover_path: string | null
          created_at: string
          description: string | null
          district_id: number
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          name_bn: string | null
          phone: string
          slug: string
          status: Database["public"]["Enums"]["salon_status"]
          timezone: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "salons"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reschedule_booking: {
        Args: { p_booking_id: string; p_date: string; p_starts_at: string }
        Returns: undefined
      }
      resubmit_salon: {
        Args: { p_salon_id: string }
        Returns: {
          address_line: string
          area: string
          audience: Database["public"]["Enums"]["salon_audience"]
          auto_confirm_appointments: boolean
          cover_path: string | null
          created_at: string
          description: string | null
          district_id: number
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          name_bn: string | null
          phone: string
          slug: string
          status: Database["public"]["Enums"]["salon_status"]
          timezone: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "salons"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      review_salon: {
        Args: {
          p_decision: Database["public"]["Enums"]["salon_status"]
          p_reason?: string
          p_salon_id: string
        }
        Returns: {
          address_line: string
          area: string
          audience: Database["public"]["Enums"]["salon_audience"]
          auto_confirm_appointments: boolean
          cover_path: string | null
          created_at: string
          description: string | null
          district_id: number
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          name_bn: string | null
          phone: string
          slug: string
          status: Database["public"]["Enums"]["salon_status"]
          timezone: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "salons"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      salon_business_date: { Args: { p_salon_id: string }; Returns: string }
      salon_customers: {
        Args: { p_offset?: number; p_query?: string; p_salon_id: string }
        Returns: {
          key: string
          last_visit: string
          name: string
          no_shows: number
          phone: string
          registered: boolean
          spent: number
          visits: number
        }[]
      }
      salon_report: {
        Args: { p_from: string; p_salon_id: string; p_to: string }
        Returns: Json
      }
      salons_by_id: {
        Args: { p_ids: string[] }
        Returns: Database["public"]["CompositeTypes"]["salon_card"][]
        SetofOptions: {
          from: "*"
          to: "salon_card"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      save_barber: {
        Args: {
          p_barber_id: string
          p_bio: string
          p_display_name: string
          p_force?: boolean
          p_profile_id: string
          p_salon_id: string
          p_service_ids: string[]
          p_shifts: Json
        }
        Returns: string
      }
      save_plan: {
        Args: {
          p_id: string
          p_is_active: boolean
          p_name: string
          p_price: number
        }
        Returns: string
      }
      save_platform_settings: {
        Args: {
          p_notice: string
          p_notice_bn: string
          p_registrations_open: boolean
          p_support_email: string
          p_support_phone: string
        }
        Returns: undefined
      }
      save_push_subscription: {
        Args: { p_auth: string; p_endpoint: string; p_p256dh: string }
        Returns: undefined
      }
      search_salons: {
        Args: {
          p_audience?: Database["public"]["Enums"]["salon_audience"]
          p_category?: Database["public"]["Enums"]["service_category"]
          p_district_id?: number
          p_lat?: number
          p_lng?: number
          p_offset?: number
          p_open_now?: boolean
          p_query?: string
        }
        Returns: Database["public"]["CompositeTypes"]["salon_card"][]
        SetofOptions: {
          from: "*"
          to: "salon_card"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      set_booking_status: {
        Args: {
          p_booking_id: string
          p_status: Database["public"]["Enums"]["booking_status"]
        }
        Returns: undefined
      }
      set_business_hours: {
        Args: { p_force?: boolean; p_hours: Json; p_salon_id: string }
        Returns: undefined
      }
      set_queue_paused: {
        Args: { p_barber_id: string; p_paused: boolean }
        Returns: undefined
      }
      submit_complaint: {
        Args: { p_body: string; p_booking_id: string }
        Returns: string
      }
      submit_review: {
        Args: { p_booking_id: string; p_comment?: string; p_rating: number }
        Returns: string
      }
      update_complaint: {
        Args: {
          p_complaint_id: string
          p_resolution?: string
          p_status: Database["public"]["Enums"]["complaint_status"]
        }
        Returns: undefined
      }
      void_payment: { Args: { p_payment_id: string }; Returns: undefined }
    }
    Enums: {
      app_locale: "en" | "bn"
      booking_mode: "live_serial" | "appointment"
      booking_source: "online" | "walk_in"
      booking_status:
        | "pending"
        | "confirmed"
        | "in_service"
        | "completed"
        | "cancelled"
        | "no_show"
        | "unrecorded"
      complaint_status: "open" | "in_progress" | "resolved" | "dismissed"
      payment_method: "cash" | "bkash" | "nagad" | "sslcommerz" | "mobile"
      payment_status: "pending" | "paid" | "failed" | "refunded" | "cancelled"
      platform_role: "customer" | "super_admin"
      queue_status: "open" | "paused" | "closed"
      review_status: "published" | "hidden"
      salon_audience: "men" | "women" | "unisex"
      salon_role: "owner" | "manager" | "receptionist" | "barber"
      salon_status: "pending" | "approved" | "rejected" | "suspended"
      service_category:
        | "haircut"
        | "shave"
        | "beard"
        | "kids"
        | "styling"
        | "hair_color"
        | "hair_treatment"
        | "massage"
        | "facial"
        | "threading"
        | "nails"
        | "makeup"
        | "other"
      subscription_status: "trialing" | "active" | "past_due" | "cancelled"
      ticket_status:
        | "waiting"
        | "called"
        | "serving"
        | "completed"
        | "skipped"
        | "cancelled"
    }
    CompositeTypes: {
      salon_card: {
        id: string | null
        slug: string | null
        name: string | null
        name_bn: string | null
        description: string | null
        audience: Database["public"]["Enums"]["salon_audience"] | null
        area: string | null
        cover_path: string | null
        district_name: string | null
        district_name_bn: string | null
        min_price: number | null
        is_open: boolean | null
        distance_km: number | null
        rating: number | null
        review_count: number | null
      }
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_locale: ["en", "bn"],
      booking_mode: ["live_serial", "appointment"],
      booking_source: ["online", "walk_in"],
      booking_status: [
        "pending",
        "confirmed",
        "in_service",
        "completed",
        "cancelled",
        "no_show",
        "unrecorded",
      ],
      complaint_status: ["open", "in_progress", "resolved", "dismissed"],
      payment_method: ["cash", "bkash", "nagad", "sslcommerz", "mobile"],
      payment_status: ["pending", "paid", "failed", "refunded", "cancelled"],
      platform_role: ["customer", "super_admin"],
      queue_status: ["open", "paused", "closed"],
      review_status: ["published", "hidden"],
      salon_audience: ["men", "women", "unisex"],
      salon_role: ["owner", "manager", "receptionist", "barber"],
      salon_status: ["pending", "approved", "rejected", "suspended"],
      service_category: [
        "haircut",
        "shave",
        "beard",
        "kids",
        "styling",
        "hair_color",
        "hair_treatment",
        "massage",
        "facial",
        "threading",
        "nails",
        "makeup",
        "other",
      ],
      subscription_status: ["trialing", "active", "past_due", "cancelled"],
      ticket_status: [
        "waiting",
        "called",
        "serving",
        "completed",
        "skipped",
        "cancelled",
      ],
    },
  },
} as const

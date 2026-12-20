export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      agency_clients: {
        Row: {
          archived_at: string | null
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agency_clients_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage: {
        Row: {
          cached: boolean
          cost_usd: number | null
          created_at: string
          id: string
          kind: string
          model: string | null
          tokens_in: number | null
          tokens_out: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          cached?: boolean
          cost_usd?: number | null
          created_at?: string
          id?: string
          kind: string
          model?: string | null
          tokens_in?: number | null
          tokens_out?: number | null
          user_id?: string | null
        }
        Update: {
          cached?: boolean
          cost_usd?: number | null
          created_at?: string
          id?: string
          kind?: string
          model?: string | null
          tokens_in?: number | null
          tokens_out?: number | null
          user_id?: string | null
        }
        Relationships: []
      }
      application_feedback: {
        Row: {
          application_id: string
          created_at: string
          created_by: string | null
          note: string | null
          reason: string
          shared: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          created_at?: string
          created_by?: string | null
          note?: string | null
          reason: string
          shared?: boolean
          updated_at?: string
        }
        Update: {
          application_id?: string
          created_at?: string
          created_by?: string | null
          note?: string | null
          reason?: string
          shared?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "application_feedback_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      application_status_log: {
        Row: {
          application_id: string
          changed_at: string
          changed_by: string | null
          from_status: Database["public"]["Enums"]["application_status"] | null
          id: number
          reason: string | null
          to_status: Database["public"]["Enums"]["application_status"]
        }
        ComputedFields: never
        Insert: {
          application_id: string
          changed_at?: string
          changed_by?: string | null
          from_status?: Database["public"]["Enums"]["application_status"] | null
          id?: never
          reason?: string | null
          to_status: Database["public"]["Enums"]["application_status"]
        }
        Update: {
          application_id?: string
          changed_at?: string
          changed_by?: string | null
          from_status?: Database["public"]["Enums"]["application_status"] | null
          id?: never
          reason?: string | null
          to_status?: Database["public"]["Enums"]["application_status"]
        }
        Relationships: [
          {
            foreignKeyName: "application_status_log_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      application_views: {
        Row: {
          application_id: string
          viewed_at: string
          viewed_by: string | null
        }
        ComputedFields: never
        Insert: {
          application_id: string
          viewed_at?: string
          viewed_by?: string | null
        }
        Update: {
          application_id?: string
          viewed_at?: string
          viewed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "application_views_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      applications: {
        Row: {
          candidate_id: string
          created_at: string
          id: string
          job_id: string
          note: string | null
          referral_bonus: number | null
          referral_charged_at: string | null
          referral_code: string | null
          referral_due_at: string | null
          referral_flagged_at: string | null
          referral_hold_until: string | null
          referral_link_id: string | null
          referral_paid_on: string | null
          referral_payment_id: string | null
          referral_refunded_at: string | null
          referral_state: string | null
          referral_voided_at: string | null
          referrer_id: string | null
          status: Database["public"]["Enums"]["application_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          created_at?: string
          id?: string
          job_id: string
          note?: string | null
          referral_bonus?: number | null
          referral_charged_at?: string | null
          referral_code?: string | null
          referral_due_at?: string | null
          referral_flagged_at?: string | null
          referral_hold_until?: string | null
          referral_link_id?: string | null
          referral_paid_on?: string | null
          referral_payment_id?: string | null
          referral_refunded_at?: string | null
          referral_state?: string | null
          referral_voided_at?: string | null
          referrer_id?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          updated_at?: string
        }
        Update: {
          candidate_id?: string
          created_at?: string
          id?: string
          job_id?: string
          note?: string | null
          referral_bonus?: number | null
          referral_charged_at?: string | null
          referral_code?: string | null
          referral_due_at?: string | null
          referral_flagged_at?: string | null
          referral_hold_until?: string | null
          referral_link_id?: string | null
          referral_paid_on?: string | null
          referral_payment_id?: string | null
          referral_refunded_at?: string | null
          referral_state?: string | null
          referral_voided_at?: string | null
          referrer_id?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_referral_link_id_fkey"
            columns: ["referral_link_id"]
            isOneToOne: false
            referencedRelation: "referral_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_referral_payment_id_fkey"
            columns: ["referral_payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      assistant_usage: {
        Row: {
          created_at: string
          id: number
          user_id: string | null
          visitor_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          user_id?: string | null
          visitor_hash: string
        }
        Update: {
          created_at?: string
          id?: never
          user_id?: string | null
          visitor_hash?: string
        }
        Relationships: []
      }
      ats_connections: {
        Row: {
          account_label: string | null
          auto_send: boolean
          checked_at: string | null
          company_id: string
          connected_by: string | null
          created_at: string
          key_hint: string
          provider: string
          secret_id: string
          status: string
          status_message: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_label?: string | null
          auto_send?: boolean
          checked_at?: string | null
          company_id: string
          connected_by?: string | null
          created_at?: string
          key_hint: string
          provider: string
          secret_id: string
          status?: string
          status_message?: string | null
          updated_at?: string
        }
        Update: {
          account_label?: string | null
          auto_send?: boolean
          checked_at?: string | null
          company_id?: string
          connected_by?: string | null
          created_at?: string
          key_hint?: string
          provider?: string
          secret_id?: string
          status?: string
          status_message?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ats_connections_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      ats_job_links: {
        Row: {
          company_id: string
          external_job_id: string
          external_job_name: string | null
          job_id: string
          provider: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          external_job_id: string
          external_job_name?: string | null
          job_id: string
          provider: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          external_job_id?: string
          external_job_name?: string | null
          job_id?: string
          provider?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ats_job_links_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ats_job_links_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: true
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      ats_syncs: {
        Row: {
          application_id: string | null
          attempts: number
          candidate_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          external_candidate_id: string | null
          id: string
          job_id: string | null
          last_error: string | null
          next_try_at: string
          provider: string
          sent_at: string | null
          source: string
          status: string
          updated_at: string
          warning: string | null
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          attempts?: number
          candidate_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          external_candidate_id?: string | null
          id?: string
          job_id?: string | null
          last_error?: string | null
          next_try_at?: string
          provider: string
          sent_at?: string | null
          source: string
          status?: string
          updated_at?: string
          warning?: string | null
        }
        Update: {
          application_id?: string | null
          attempts?: number
          candidate_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          external_candidate_id?: string | null
          id?: string
          job_id?: string | null
          last_error?: string | null
          next_try_at?: string
          provider?: string
          sent_at?: string | null
          source?: string
          status?: string
          updated_at?: string
          warning?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ats_syncs_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ats_syncs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ats_syncs_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          target_id: string | null
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id?: string | null
          target_type: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id?: string | null
          target_type?: string
        }
        Relationships: []
      }
      candidate_profiles: {
        Row: {
          avatar_path: string | null
          certifications: string[]
          city: string | null
          created_at: string
          education: NonNullable<Json>
          experience: NonNullable<Json>
          headline: string | null
          job_titles: string[]
          languages: string[]
          market_slug: string | null
          preferred_categories: string[]
          resume_file_name: string | null
          resume_parse_status: string
          resume_parsed_at: string | null
          resume_path: string | null
          share_contact: boolean
          skills: string[]
          state: string | null
          summary: string | null
          updated_at: string
          user_id: string
          visible_to_employers: boolean
          years_experience: number | null
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          certifications?: string[]
          city?: string | null
          created_at?: string
          education?: NonNullable<Json>
          experience?: NonNullable<Json>
          headline?: string | null
          job_titles?: string[]
          languages?: string[]
          market_slug?: string | null
          preferred_categories?: string[]
          resume_file_name?: string | null
          resume_parse_status?: string
          resume_parsed_at?: string | null
          resume_path?: string | null
          share_contact?: boolean
          skills?: string[]
          state?: string | null
          summary?: string | null
          updated_at?: string
          user_id: string
          visible_to_employers?: boolean
          years_experience?: number | null
        }
        Update: {
          avatar_path?: string | null
          certifications?: string[]
          city?: string | null
          created_at?: string
          education?: NonNullable<Json>
          experience?: NonNullable<Json>
          headline?: string | null
          job_titles?: string[]
          languages?: string[]
          market_slug?: string | null
          preferred_categories?: string[]
          resume_file_name?: string | null
          resume_parse_status?: string
          resume_parsed_at?: string | null
          resume_path?: string | null
          share_contact?: boolean
          skills?: string[]
          state?: string | null
          summary?: string | null
          updated_at?: string
          user_id?: string
          visible_to_employers?: boolean
          years_experience?: number | null
        }
        Relationships: []
      }
      candidate_resumes: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          pdf_at: string | null
          pdf_path: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          created_at?: string
          pdf_at?: string | null
          pdf_path?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          pdf_at?: string | null
          pdf_path?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      companies: {
        Row: {
          about: string | null
          account_type: Database["public"]["Enums"]["account_type"]
          city: string | null
          created_at: string
          hiring_headcount: number | null
          hiring_headcount_at: string | null
          id: string
          is_demo: boolean
          logo_url: string | null
          name: string
          owner_id: string | null
          slug: string
          state: string | null
          trial_ends_at: string | null
          trial_positions: string | null
          trial_started_at: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          account_type?: Database["public"]["Enums"]["account_type"]
          city?: string | null
          created_at?: string
          hiring_headcount?: number | null
          hiring_headcount_at?: string | null
          id?: string
          is_demo?: boolean
          logo_url?: string | null
          name: string
          owner_id?: string | null
          slug: string
          state?: string | null
          trial_ends_at?: string | null
          trial_positions?: string | null
          trial_started_at?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          about?: string | null
          account_type?: Database["public"]["Enums"]["account_type"]
          city?: string | null
          created_at?: string
          hiring_headcount?: number | null
          hiring_headcount_at?: string | null
          id?: string
          is_demo?: boolean
          logo_url?: string | null
          name?: string
          owner_id?: string | null
          slug?: string
          state?: string | null
          trial_ends_at?: string | null
          trial_positions?: string | null
          trial_started_at?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      company_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          company_id: string
          created_at: string
          email: string
          id: string
          invited_by: string | null
          revoked_at: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          company_id: string
          created_at?: string
          email: string
          id?: string
          invited_by?: string | null
          revoked_at?: string | null
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          company_id?: string
          created_at?: string
          email?: string
          id?: string
          invited_by?: string | null
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_invites_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_members: {
        Row: {
          company_id: string
          created_at: string
          member_role: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          member_role?: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          member_role?: Database["public"]["Enums"]["member_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_members_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_price_overrides: {
        Row: {
          cents: number
          company_id: string
          key: string
          note: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          cents: number
          company_id: string
          key: string
          note?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cents?: number
          company_id?: string
          key?: string
          note?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_price_overrides_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_price_overrides_key_fkey"
            columns: ["key"]
            isOneToOne: false
            referencedRelation: "price_settings"
            referencedColumns: ["key"]
          },
        ]
      }
      company_subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          canceled_at: string | null
          company_id: string
          created_at: string
          created_by: string | null
          current_period_end: string | null
          current_period_start: string | null
          ended_at: string | null
          id: string
          livemode: boolean
          plan_key: string
          price_cents: number | null
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          ended_at?: string | null
          id?: string
          livemode?: boolean
          plan_key: string
          price_cents?: number | null
          status: string
          stripe_customer_id?: string | null
          stripe_subscription_id: string
          updated_at?: string
        }
        Update: {
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          ended_at?: string | null
          id?: string
          livemode?: boolean
          plan_key?: string
          price_cents?: number | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_subscriptions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_subscriptions_plan_key_fkey"
            columns: ["plan_key"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["key"]
          },
        ]
      }
      conversations: {
        Row: {
          blocked_by_candidate: boolean
          candidate_id: string
          candidate_read_at: string | null
          closed_at: string | null
          closed_by_employer: boolean
          company_id: string
          created_at: string
          employer_read_at: string | null
          id: string
          job_id: string | null
          last_message_at: string
          last_message_preview: string | null
          last_sender_side: string | null
          started_by: string | null
        }
        ComputedFields: never
        Insert: {
          blocked_by_candidate?: boolean
          candidate_id: string
          candidate_read_at?: string | null
          closed_at?: string | null
          closed_by_employer?: boolean
          company_id: string
          created_at?: string
          employer_read_at?: string | null
          id?: string
          job_id?: string | null
          last_message_at?: string
          last_message_preview?: string | null
          last_sender_side?: string | null
          started_by?: string | null
        }
        Update: {
          blocked_by_candidate?: boolean
          candidate_id?: string
          candidate_read_at?: string | null
          closed_at?: string | null
          closed_by_employer?: boolean
          company_id?: string
          created_at?: string
          employer_read_at?: string | null
          id?: string
          job_id?: string | null
          last_message_at?: string
          last_message_preview?: string | null
          last_sender_side?: string | null
          started_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      employer_seen: {
        Row: {
          company_id: string
          kind: string
          ref_id: string
          seen_at: string
          seen_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          kind: string
          ref_id: string
          seen_at?: string
          seen_by?: string | null
        }
        Update: {
          company_id?: string
          kind?: string
          ref_id?: string
          seen_at?: string
          seen_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employer_seen_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_switches: {
        Row: {
          description: string
          enabled: boolean
          key: string
          label: string
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          description?: string
          enabled?: boolean
          key: string
          label: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          description?: string
          enabled?: boolean
          key?: string
          label?: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      help_articles: {
        Row: {
          audience: string
          body: string
          id: string
          keywords: string[]
          published: boolean
          search: unknown
          slug: string
          sort_order: number
          summary: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          audience?: string
          body?: string
          id?: string
          keywords?: string[]
          published?: boolean
          search?: never
          slug: string
          sort_order?: number
          summary?: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          audience?: string
          body?: string
          id?: string
          keywords?: string[]
          published?: boolean
          search?: never
          slug?: string
          sort_order?: number
          summary?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      interview_credit_ledger: {
        Row: {
          amount_cents: number
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          job_id: string | null
          kind: string
          note: string | null
          payment_id: string | null
          session_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          job_id?: string | null
          kind: string
          note?: string | null
          payment_id?: string | null
          session_id?: string | null
        }
        Update: {
          amount_cents?: number
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          job_id?: string | null
          kind?: string
          note?: string | null
          payment_id?: string | null
          session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "interview_credit_ledger_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_credit_ledger_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_credit_ledger_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interview_credit_ledger_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "prescreen_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      job_alert_deliveries: {
        Row: {
          alert_id: string
          job_id: string
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          alert_id: string
          job_id: string
          sent_at?: string
        }
        Update: {
          alert_id?: string
          job_id?: string
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_alert_deliveries_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "job_alerts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_alert_deliveries_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_alerts: {
        Row: {
          category_slug: string | null
          channels: string[]
          confirm_token: string
          confirmed_at: string | null
          created_at: string
          email: string
          employment_types: string[] | null
          frequency: string
          id: string
          label: string | null
          last_sent_at: string | null
          market_slug: string | null
          min_pay: number | null
          min_pay_period: string | null
          status: string
          subcategory_slug: string | null
          unsubscribe_token: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category_slug?: string | null
          channels?: string[]
          confirm_token?: string
          confirmed_at?: string | null
          created_at?: string
          email: string
          employment_types?: string[] | null
          frequency?: string
          id?: string
          label?: string | null
          last_sent_at?: string | null
          market_slug?: string | null
          min_pay?: number | null
          min_pay_period?: string | null
          status?: string
          subcategory_slug?: string | null
          unsubscribe_token?: string
          user_id?: string | null
        }
        Update: {
          category_slug?: string | null
          channels?: string[]
          confirm_token?: string
          confirmed_at?: string | null
          created_at?: string
          email?: string
          employment_types?: string[] | null
          frequency?: string
          id?: string
          label?: string | null
          last_sent_at?: string | null
          market_slug?: string | null
          min_pay?: number | null
          min_pay_period?: string | null
          status?: string
          subcategory_slug?: string | null
          unsubscribe_token?: string
          user_id?: string | null
        }
        Relationships: []
      }
      job_categories: {
        Row: {
          active: boolean
          created_at: string
          icon: string
          keywords: string[]
          name: string
          popular: boolean
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          icon?: string
          keywords?: string[]
          name: string
          popular?: boolean
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          icon?: string
          keywords?: string[]
          name?: string
          popular?: boolean
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      job_invites: {
        Row: {
          candidate_id: string
          company_id: string
          created_at: string
          id: string
          invited_by: string | null
          job_id: string
          message: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          company_id: string
          created_at?: string
          id?: string
          invited_by?: string | null
          job_id: string
          message?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          candidate_id?: string
          company_id?: string
          created_at?: string
          id?: string
          invited_by?: string | null
          job_id?: string
          message?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_invites_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_invites_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_prescreens: {
        Row: {
          created_at: string
          created_by: string | null
          extra_limit_cents: number | null
          follow_ups: boolean
          job_id: string
          media: string
          mode: string
          required: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          extra_limit_cents?: number | null
          follow_ups?: boolean
          job_id: string
          media?: string
          mode: string
          required?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          extra_limit_cents?: number | null
          follow_ups?: boolean
          job_id?: string
          media?: string
          mode?: string
          required?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_prescreens_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: true
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_subcategories: {
        Row: {
          active: boolean
          category_slug: string
          created_at: string
          keywords: string[]
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category_slug: string
          created_at?: string
          keywords?: string[]
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          category_slug?: string
          created_at?: string
          keywords?: string[]
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_subcategories_category_slug_fkey"
            columns: ["category_slug"]
            isOneToOne: false
            referencedRelation: "job_categories"
            referencedColumns: ["slug"]
          },
        ]
      }
      jobs: {
        Row: {
          address: string | null
          ai_written: boolean
          approved_at: string | null
          category_slug: string
          city: string
          client_id: string | null
          commission_only: boolean
          company_id: string
          created_at: string
          created_by: string | null
          description: string
          employer_label: string | null
          employment_type: Database["public"]["Enums"]["employment_type"]
          experience_level: string
          expires_at: string | null
          hide_salary: boolean
          id: string
          is_demo: boolean
          market_slug: string | null
          paid_at: string | null
          post_type: Database["public"]["Enums"]["post_type"]
          published_at: string | null
          referral_bonus: number | null
          rejection_reason: string | null
          require_resume: boolean
          salary_max: number | null
          salary_min: number | null
          salary_period: Database["public"]["Enums"]["salary_period"] | null
          search: unknown
          slug: string
          state: string
          status: Database["public"]["Enums"]["job_status"]
          subcategory_slug: string | null
          title: string
          updated_at: string
          work_arrangement: Database["public"]["Enums"]["work_arrangement"]
          zip: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          ai_written?: boolean
          approved_at?: string | null
          category_slug: string
          city: string
          client_id?: string | null
          commission_only?: boolean
          company_id: string
          created_at?: string
          created_by?: string | null
          description: string
          employer_label?: string | null
          employment_type: Database["public"]["Enums"]["employment_type"]
          experience_level?: string
          expires_at?: string | null
          hide_salary?: boolean
          id?: string
          is_demo?: boolean
          market_slug?: string | null
          paid_at?: string | null
          post_type?: Database["public"]["Enums"]["post_type"]
          published_at?: string | null
          referral_bonus?: number | null
          rejection_reason?: string | null
          require_resume?: boolean
          salary_max?: number | null
          salary_min?: number | null
          salary_period?: Database["public"]["Enums"]["salary_period"] | null
          search?: never
          slug: string
          state: string
          status?: Database["public"]["Enums"]["job_status"]
          subcategory_slug?: string | null
          title: string
          updated_at?: string
          work_arrangement?: Database["public"]["Enums"]["work_arrangement"]
          zip?: string | null
        }
        Update: {
          address?: string | null
          ai_written?: boolean
          approved_at?: string | null
          category_slug?: string
          city?: string
          client_id?: string | null
          commission_only?: boolean
          company_id?: string
          created_at?: string
          created_by?: string | null
          description?: string
          employer_label?: string | null
          employment_type?: Database["public"]["Enums"]["employment_type"]
          experience_level?: string
          expires_at?: string | null
          hide_salary?: boolean
          id?: string
          is_demo?: boolean
          market_slug?: string | null
          paid_at?: string | null
          post_type?: Database["public"]["Enums"]["post_type"]
          published_at?: string | null
          referral_bonus?: number | null
          rejection_reason?: string | null
          require_resume?: boolean
          salary_max?: number | null
          salary_min?: number | null
          salary_period?: Database["public"]["Enums"]["salary_period"] | null
          search?: never
          slug?: string
          state?: string
          status?: Database["public"]["Enums"]["job_status"]
          subcategory_slug?: string | null
          title?: string
          updated_at?: string
          work_arrangement?: Database["public"]["Enums"]["work_arrangement"]
          zip?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "jobs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "agency_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          flag_reason: string | null
          flagged: boolean
          id: string
          sender_id: string | null
          sender_side: string
        }
        ComputedFields: never
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          flag_reason?: string | null
          flagged?: boolean
          id?: string
          sender_id?: string | null
          sender_side: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          flag_reason?: string | null
          flagged?: boolean
          id?: string
          sender_id?: string | null
          sender_side?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      messaging_contacts: {
        Row: {
          channel: string
          consent_at: string | null
          consent_source: string | null
          consent_text: string | null
          created_at: string
          opted_out_at: string | null
          phone_e164: string
          status: string
          updated_at: string
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          channel: string
          consent_at?: string | null
          consent_source?: string | null
          consent_text?: string | null
          created_at?: string
          opted_out_at?: string | null
          phone_e164: string
          status?: string
          updated_at?: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          channel?: string
          consent_at?: string | null
          consent_source?: string | null
          consent_text?: string | null
          created_at?: string
          opted_out_at?: string | null
          phone_e164?: string
          status?: string
          updated_at?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      notification_queue: {
        Row: {
          attempts: number
          created_at: string
          data: NonNullable<Json>
          error: string | null
          id: string
          kind: string
          ref_id: string | null
          sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          data?: NonNullable<Json>
          error?: string | null
          id?: string
          kind: string
          ref_id?: string | null
          sent_at?: string | null
        }
        Update: {
          attempts?: number
          created_at?: string
          data?: NonNullable<Json>
          error?: string | null
          id?: string
          kind?: string
          ref_id?: string | null
          sent_at?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          kind: string
          link: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          kind: string
          link?: string | null
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          link?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount_cents: number
          company_id: string
          created_at: string
          currency: string
          discount_cents: number
          id: string
          job_id: string | null
          list_cents: number | null
          livemode: boolean
          paid_at: string | null
          product: string
          promo_code: string | null
          status: string
          stripe_invoice_id: string | null
          stripe_payment_intent: string | null
          stripe_session_id: string | null
          subscription_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          company_id: string
          created_at?: string
          currency?: string
          discount_cents?: number
          id?: string
          job_id?: string | null
          list_cents?: number | null
          livemode?: boolean
          paid_at?: string | null
          product: string
          promo_code?: string | null
          status?: string
          stripe_invoice_id?: string | null
          stripe_payment_intent?: string | null
          stripe_session_id?: string | null
          subscription_id?: string | null
          user_id?: string | null
        }
        Update: {
          amount_cents?: number
          company_id?: string
          created_at?: string
          currency?: string
          discount_cents?: number
          id?: string
          job_id?: string | null
          list_cents?: number | null
          livemode?: boolean
          paid_at?: string | null
          product?: string
          promo_code?: string | null
          status?: string
          stripe_invoice_id?: string | null
          stripe_payment_intent?: string | null
          stripe_session_id?: string | null
          subscription_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "company_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_featured_posts: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          job_id: string
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          job_id: string
          subscription_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          job_id?: string
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_featured_posts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plan_featured_posts_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: true
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plan_featured_posts_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "company_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      plans: {
        Row: {
          candidate_search: boolean
          featured_per_period: number
          features: string[]
          interviews_included: number
          key: string
          label: string
          max_active_posts: number | null
          resume_early_access: boolean
          sort_order: number
          trial_days: number
          updated_at: string
          updated_by: string | null
          verified_only: boolean
          voice_free: boolean
          whatsapp_jobs_per_day: number | null
        }
        ComputedFields: never
        Insert: {
          candidate_search?: boolean
          featured_per_period?: number
          features?: string[]
          interviews_included?: number
          key: string
          label: string
          max_active_posts?: number | null
          resume_early_access?: boolean
          sort_order?: number
          trial_days?: number
          updated_at?: string
          updated_by?: string | null
          verified_only?: boolean
          voice_free?: boolean
          whatsapp_jobs_per_day?: number | null
        }
        Update: {
          candidate_search?: boolean
          featured_per_period?: number
          features?: string[]
          interviews_included?: number
          key?: string
          label?: string
          max_active_posts?: number | null
          resume_early_access?: boolean
          sort_order?: number
          trial_days?: number
          updated_at?: string
          updated_by?: string | null
          verified_only?: boolean
          voice_free?: boolean
          whatsapp_jobs_per_day?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "plans_key_fkey"
            columns: ["key"]
            isOneToOne: true
            referencedRelation: "price_settings"
            referencedColumns: ["key"]
          },
        ]
      }
      post_credit_ledger: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          delta: number
          id: string
          job_id: string | null
          kind: string
          note: string | null
          payment_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          delta: number
          id?: string
          job_id?: string | null
          kind: string
          note?: string | null
          payment_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          delta?: number
          id?: string
          job_id?: string | null
          kind?: string
          note?: string | null
          payment_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "post_credit_ledger_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_credit_ledger_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_credit_ledger_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      prescreen_answers: {
        Row: {
          created_at: string
          duration_sec: number | null
          follow_up_of: string | null
          follow_up_prompt: string | null
          id: string
          media_deleted_at: string | null
          media_path: string | null
          prompt: string
          question_id: string | null
          retakes: number
          session_id: string
          transcript: string | null
          updated_at: string
          written_text: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_sec?: number | null
          follow_up_of?: string | null
          follow_up_prompt?: string | null
          id?: string
          media_deleted_at?: string | null
          media_path?: string | null
          prompt: string
          question_id?: string | null
          retakes?: number
          session_id: string
          transcript?: string | null
          updated_at?: string
          written_text?: string | null
        }
        Update: {
          created_at?: string
          duration_sec?: number | null
          follow_up_of?: string | null
          follow_up_prompt?: string | null
          id?: string
          media_deleted_at?: string | null
          media_path?: string | null
          prompt?: string
          question_id?: string | null
          retakes?: number
          session_id?: string
          transcript?: string | null
          updated_at?: string
          written_text?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prescreen_answers_follow_up_of_fkey"
            columns: ["follow_up_of"]
            isOneToOne: false
            referencedRelation: "prescreen_answers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescreen_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "prescreen_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescreen_answers_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "prescreen_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      prescreen_questions: {
        Row: {
          body: string
          id: string
          job_id: string
          position: number
          required: boolean
        }
        ComputedFields: never
        Insert: {
          body: string
          id?: string
          job_id: string
          position: number
          required?: boolean
        }
        Update: {
          body?: string
          id?: string
          job_id?: string
          position?: number
          required?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "prescreen_questions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      prescreen_sessions: {
        Row: {
          ai_error: string | null
          application_id: string
          candidate_id: string
          consent_at: string | null
          created_at: string
          debrief: Json | null
          id: string
          job_id: string
          media: string | null
          mode: string
          processed_at: string | null
          scorecard: Json | null
          started_at: string | null
          status: string
          submitted_at: string | null
          summary: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_error?: string | null
          application_id: string
          candidate_id: string
          consent_at?: string | null
          created_at?: string
          debrief?: Json | null
          id?: string
          job_id: string
          media?: string | null
          mode: string
          processed_at?: string | null
          scorecard?: Json | null
          started_at?: string | null
          status?: string
          submitted_at?: string | null
          summary?: string | null
          updated_at?: string
        }
        Update: {
          ai_error?: string | null
          application_id?: string
          candidate_id?: string
          consent_at?: string | null
          created_at?: string
          debrief?: Json | null
          id?: string
          job_id?: string
          media?: string | null
          mode?: string
          processed_at?: string | null
          scorecard?: Json | null
          started_at?: string | null
          status?: string
          submitted_at?: string | null
          summary?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prescreen_sessions_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescreen_sessions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      price_settings: {
        Row: {
          cents: number
          charged_at_checkout: boolean
          includes: string[]
          interviews_included: number | null
          key: string
          kind: string
          label: string
          note: string | null
          quantity: number | null
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          cents: number
          charged_at_checkout?: boolean
          includes?: string[]
          interviews_included?: number | null
          key: string
          kind: string
          label: string
          note?: string | null
          quantity?: number | null
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cents?: number
          charged_at_checkout?: boolean
          includes?: string[]
          interviews_included?: number | null
          key?: string
          kind?: string
          label?: string
          note?: string | null
          quantity?: number | null
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string | null
          id: string
          phone: string | null
          removed_at: string | null
          removed_by: string | null
          suspended: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string
          full_name?: string | null
          id: string
          phone?: string | null
          removed_at?: string | null
          removed_by?: string | null
          suspended?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          removed_at?: string | null
          removed_by?: string | null
          suspended?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      recruit_campaigns: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          criteria: NonNullable<Json>
          id: string
          job_id: string
          message: string
          request: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          criteria?: NonNullable<Json>
          id?: string
          job_id: string
          message: string
          request?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          criteria?: NonNullable<Json>
          id?: string
          job_id?: string
          message?: string
          request?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recruit_campaigns_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruit_campaigns_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      recruit_contacts: {
        Row: {
          campaign_id: string
          candidate_id: string
          company_id: string
          conversation_id: string | null
          created_at: string
          id: string
          invite_id: string | null
          job_id: string
          tier: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          candidate_id: string
          company_id: string
          conversation_id?: string | null
          created_at?: string
          id?: string
          invite_id?: string | null
          job_id: string
          tier?: string | null
        }
        Update: {
          campaign_id?: string
          candidate_id?: string
          company_id?: string
          conversation_id?: string | null
          created_at?: string
          id?: string
          invite_id?: string | null
          job_id?: string
          tier?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recruit_contacts_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "recruit_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruit_contacts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruit_contacts_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruit_contacts_invite_id_fkey"
            columns: ["invite_id"]
            isOneToOne: false
            referencedRelation: "job_invites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruit_contacts_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_links: {
        Row: {
          clicks: number
          code: string
          created_at: string
          id: string
          job_id: string
          referrer_id: string
        }
        ComputedFields: never
        Insert: {
          clicks?: number
          code: string
          created_at?: string
          id?: string
          job_id: string
          referrer_id: string
        }
        Update: {
          clicks?: number
          code?: string
          created_at?: string
          id?: string
          job_id?: string
          referrer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_links_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      resume_holds: {
        Row: {
          held_from: string
          held_until: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          held_from?: string
          held_until?: string
          user_id: string
        }
        Update: {
          held_from?: string
          held_until?: string
          user_id?: string
        }
        Relationships: []
      }
      saved_jobs: {
        Row: {
          created_at: string
          job_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          job_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          job_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_jobs_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      seo_pages: {
        Row: {
          description: string | null
          key: string
          title: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          key: string
          title?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          description?: string | null
          key?: string
          title?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_alert_queue: {
        Row: {
          alert_id: string
          created_at: string
          id: number
          job_id: string
          phone: string
          sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          alert_id: string
          created_at?: string
          id?: number
          job_id: string
          phone: string
          sent_at?: string | null
        }
        Update: {
          alert_id?: string
          created_at?: string
          id?: number
          job_id?: string
          phone?: string
          sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_alert_queue_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "job_alerts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_alert_queue_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_adjust_credits: {
        Args: { _cents: number; _company_id: string; _note: string }
        Returns: Json
      }
      admin_adjust_post_credits: {
        Args: { _company_id: string; _delta: number; _note: string }
        Returns: Json
      }
      admin_agency_verifications: {
        Args: { _status?: string }
        Returns: {
          account_type: string
          admin_note: string
          city: string
          company_id: string
          company_name: string
          decided_at: string
          note: string
          requested_at: string
          state: string
          status: string
          website: string
        }[]
      }
      admin_ai_content: {
        Args: { _limit?: number; _type?: string }
        Returns: {
          company_name: string
          created_at: string
          excerpt: string
          item_type: string
          job_id: string
          problem: string
          ref_id: string
          status: string
          title: string
        }[]
      }
      admin_ai_usage: {
        Args: { _days?: number }
        Returns: {
          calls: number
          cost_usd: number
          kind: string
          last_at: string
          tokens_in: number
          tokens_out: number
          users: number
        }[]
      }
      admin_alerts_overview: { Args: { _limit?: number }; Returns: Json }
      admin_approve_job: { Args: { _job_id: string }; Returns: undefined }
      admin_attention: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_category_tree: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_clear_referral_flag: {
        Args: { _application_id: string }
        Returns: Json
      }
      admin_close_job: {
        Args: { _job_id: string; _reason?: string }
        Returns: undefined
      }
      admin_company_prices: { Args: { _company: string }; Returns: Json }
      admin_dashboard_stats: {
        Args: { _days?: number; _include_demo?: boolean }
        Returns: Json
      }
      admin_delete_category: {
        Args: { _slug: string; _sub_slug?: string }
        Returns: undefined
      }
      admin_delete_demo_data: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_delete_employer_domain: { Args: { _domain: string }; Returns: Json }
      admin_demo_data_counts: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_dismiss: {
        Args: { _kind: string; _ref_id: string }
        Returns: undefined
      }
      admin_employer_domains: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_failed_emails: {
        Args: { _limit?: number }
        Returns: {
          attempts: number
          created_at: string
          error: string
          id: string
          kind: string
        }[]
      }
      admin_failed_reviews: {
        Args: { _limit?: number }
        Returns: {
          candidate_name: string
          company_name: string
          error: string
          job_id: string
          job_title: string
          session_id: string
          status: string
          submitted_at: string
        }[]
      }
      admin_featured_jobs: {
        Args: { _include_ended?: boolean }
        Returns: {
          applications: number
          applications_7d: number
          company: string
          expires_at: string
          job_id: string
          paid_at: string
          published_at: string
          slug: string
          status: string
          title: string
        }[]
      }
      admin_flagged_messages: {
        Args: { _limit?: number; _status?: string }
        Returns: {
          body: string
          candidate_email: string
          company_name: string
          conversation_id: string
          created_at: string
          flag_reason: string
          message_id: string
          reviewed_at: string
          sender_email: string
          sender_side: string
        }[]
      }
      admin_payments: {
        Args: {
          _days?: number
          _limit?: number
          _offset?: number
          _product_kind?: string
          _promo_only?: boolean
          _search?: string
          _status?: string
        }
        Returns: Json
      }
      admin_plans: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_prescreen_overview: { Args: { _limit?: number }; Returns: Json }
      admin_price_history: {
        Args: { _limit?: number }
        Returns: {
          changed_by: string
          created_at: string
          from_cents: number
          key: string
          label: string
          to_cents: number
        }[]
      }
      admin_prices: {
        Args: Record<PropertyKey, never>
        Returns: {
          cents: number
          charged_at_checkout: boolean
          key: string
          kind: string
          label: string
          note: string
          quantity: number
          sort_order: number
          updated_at: string
          updated_by_name: string
        }[]
      }
      admin_referral_payouts: {
        Args: { _flagged_only?: boolean; _state?: string }
        Returns: {
          application_id: string
          applied_at: string
          bonus: number
          candidate_name: string
          company_id: string
          company_name: string
          due_at: string
          flag_reason: string
          flagged: boolean
          job_id: string
          job_title: string
          paid_on: string
          payout_state: string
          referrer_email: string
          referrer_id: string
          referrer_name: string
          status: string
          voided_at: string
        }[]
      }
      admin_reject_job: {
        Args: { _job_id: string; _reason: string }
        Returns: undefined
      }
      admin_remove_user: {
        Args: { _reason: string; _user_id: string }
        Returns: Json
      }
      admin_reorder_categories: {
        Args: { _slugs: string[] }
        Returns: undefined
      }
      admin_reorder_subcategories: {
        Args: { _category_slug: string; _slugs: string[] }
        Returns: undefined
      }
      admin_retry_email: { Args: { _queue_id: string }; Returns: Json }
      admin_retry_review: { Args: { _session_id: string }; Returns: Json }
      admin_save_category: {
        Args: {
          _active?: boolean
          _icon?: string
          _keywords?: string[]
          _name?: string
          _popular?: boolean
          _slug: string
        }
        Returns: Json
      }
      admin_save_employer_domain: {
        Args: { _domain: string; _label: string; _old_domain?: string }
        Returns: Json
      }
      admin_save_help_article: {
        Args: {
          _audience: string
          _body: string
          _id: string
          _keywords: string[]
          _published: boolean
          _slug: string
          _sort_order: number
          _summary: string
          _title: string
        }
        Returns: Json
      }
      admin_save_subcategory: {
        Args: {
          _active?: boolean
          _category_slug: string
          _keywords?: string[]
          _name?: string
          _slug: string
        }
        Returns: Json
      }
      admin_set_agency_verification: {
        Args: { _admin_note?: string; _company: string; _status: string }
        Returns: Json
      }
      admin_set_company_price: {
        Args: { _cents: number; _company: string; _key: string; _note?: string }
        Returns: Json
      }
      admin_set_feature_switch: {
        Args: { _enabled: boolean; _key: string }
        Returns: Json
      }
      admin_set_plan: {
        Args: {
          _candidate_search: boolean
          _features?: string[]
          _interviews_included: number
          _key: string
          _max_active_posts: number
          _voice_free: boolean
          _whatsapp_jobs_per_day: number
        }
        Returns: Json
      }
      admin_set_plan_access: {
        Args: { _key: string; _trial_days: number; _verified_only: boolean }
        Returns: Json
      }
      admin_set_price: { Args: { _cents: number; _key: string }; Returns: Json }
      admin_set_referral_settings: {
        Args: { _enabled: boolean; _min_bonus: number }
        Returns: Json
      }
      admin_set_search_access: { Args: { _paid_posts: boolean }; Returns: Json }
      admin_set_seo: {
        Args: { _description: string; _key: string; _title: string }
        Returns: Json
      }
      admin_set_suspended: {
        Args: { _suspended: boolean; _user_id: string }
        Returns: undefined
      }
      admin_site_analytics: { Args: { _days?: number }; Returns: Json }
      admin_stuck_payments: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_cents: number
          company: string
          job_id: string
          job_title: string
          paid_at: string
          payment_id: string
          product: string
          reference: string
        }[]
      }
      admin_subscriptions: { Args: { _status?: string }; Returns: Json }
      admin_void_referral: {
        Args: { _application_id: string; _reason: string }
        Returns: Json
      }
      admin_whatsapp_broadcasts: {
        Args: Record<PropertyKey, never>
        Returns: {
          company: string
          created_at: string
          delivered: boolean
          due_at: string
          job_slug: string
          job_title: string
          round: number
          sent_at: string
          skipped: string
        }[]
      }
      admin_whatsapp_plan_posts: {
        Args: Record<PropertyKey, never>
        Returns: {
          company: string
          delivered: boolean
          job_slug: string
          job_title: string
          sent_at: string
        }[]
      }
      agency_clients_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          applicants: number
          archived: boolean
          client_id: string
          created_at: string
          hired: number
          jobs_live: number
          jobs_total: number
          name: string
          new_applicants: number
          notes: string
        }[]
      }
      ai_guest_allow: {
        Args: { _ip_hash: string; _kind: string }
        Returns: boolean
      }
      ai_model_chain: { Args: { _task?: string }; Returns: string[] }
      ai_models_setting: { Args: Record<PropertyKey, never>; Returns: Json }
      application_feedback_authors: {
        Args: { _ids: string[] }
        Returns: {
          application_id: string
          by_me: boolean
          by_name: string
        }[]
      }
      application_timeline: {
        Args: { _application_id: string }
        Returns: {
          changed_at: string
          changed_by_name: string
          from_status: Database["public"]["Enums"]["application_status"]
          reason: string
          to_status: Database["public"]["Enums"]["application_status"]
        }[]
      }
      assistant_job_search: {
        Args: { _limit?: number; _q: string }
        Returns: {
          city: string
          featured: boolean
          slug: string
          state: string
          title: string
        }[]
      }
      ats_claim: { Args: { _sync_id: string }; Returns: Json }
      ats_finish: {
        Args: {
          _error: string
          _external_candidate_id: string
          _ok: boolean
          _sync_id: string
          _warning: string
        }
        Returns: undefined
      }
      ats_secret: { Args: { _company_id: string }; Returns: Json }
      ats_set_status: {
        Args: {
          _company_id: string
          _label: string
          _message: string
          _ok: boolean
        }
        Returns: undefined
      }
      brevo_check_save: { Args: { _data: Json }; Returns: undefined }
      can_contact_candidates: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_search_candidates: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      candidate_avatar_paths: {
        Args: { _ids: string[] }
        Returns: {
          avatar_path: string
          user_id: string
        }[]
      }
      candidate_card_extras: {
        Args: { _ids: string[] }
        Returns: {
          candidate_id: string
          education_level: string
          recently_active: boolean
        }[]
      }
      category_tree: { Args: Record<PropertyKey, never>; Returns: Json }
      confirm_job_alert: { Args: { _token: string }; Returns: Json }
      consume_ops_key: {
        Args: { _key: string; _purpose: string }
        Returns: boolean
      }
      create_job_alert: {
        Args: {
          _category_slug?: string
          _email: string
          _employment_types?: string[]
          _frequency?: string
          _label?: string
          _market_slug?: string
          _min_pay?: number
          _min_pay_period?: string
          _subcategory_slug?: string
        }
        Returns: Json
      }
      decline_job_invite: { Args: { _invite_id: string }; Returns: undefined }
      email_restored_recipients: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          full_name: string
        }[]
      }
      embedding_job_source: {
        Args: { _queue_id: string }
        Returns: {
          body: string
          kind: string
          ref_id: string
          source_hash: string
        }[]
      }
      embedding_mark: {
        Args: { _error: string; _queue_id: string }
        Returns: undefined
      }
      employer_applicant_names: {
        Args: { _ids: string[] }
        Returns: {
          full_name: string
          id: string
        }[]
      }
      employer_applicants: {
        Args: {
          _job_id?: string
          _status?: Database["public"]["Enums"]["application_status"]
        }
        Returns: {
          application_id: string
          applied_at: string
          candidate_email: string
          candidate_id: string
          candidate_name: string
          candidate_phone: string
          city: string
          headline: string
          job_id: string
          job_slug: string
          job_status: Database["public"]["Enums"]["job_status"]
          job_title: string
          note: string
          referral_bonus: number
          referral_flagged: boolean
          referral_state: string
          referred_by_name: string
          resume_path: string
          state: string
          status: Database["public"]["Enums"]["application_status"]
          updated_at: string
        }[]
      }
      employer_ats_connect: {
        Args: { _api_key: string; _provider: string }
        Returns: Json
      }
      employer_ats_disconnect: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      employer_ats_job_links: {
        Args: Record<PropertyKey, never>
        Returns: {
          external_job_id: string
          external_job_name: string
          job_id: string
          status: string
          title: string
        }[]
      }
      employer_ats_link_job: {
        Args: {
          _external_job_id: string
          _external_job_name?: string
          _job_id: string
        }
        Returns: undefined
      }
      employer_ats_log: {
        Args: { _limit?: number; _status?: string }
        Returns: {
          applicant_name: string
          application_id: string
          attempts: number
          created_at: string
          id: string
          job_id: string
          job_title: string
          last_error: string
          sent_at: string
          source: string
          status: string
          warning: string
        }[]
      }
      employer_ats_send: {
        Args: { _application_ids: string[] }
        Returns: number
      }
      employer_ats_set_auto: { Args: { _on: boolean }; Returns: undefined }
      employer_ats_status: { Args: Record<PropertyKey, never>; Returns: Json }
      employer_attention: { Args: Record<PropertyKey, never>; Returns: Json }
      employer_credits: { Args: { _company_id?: string }; Returns: Json }
      employer_dashboard: { Args: Record<PropertyKey, never>; Returns: Json }
      employer_get_prescreen: { Args: { _job_id: string }; Returns: Json }
      employer_job_matches: {
        Args: { _job_id: string; _limit?: number }
        Returns: {
          applied: boolean
          can_see_full: boolean
          candidate_id: string
          city: string
          display_name: string
          experience: Json
          headline: string
          invited: boolean
          reasons: string[]
          recent_titles: string[]
          skills: string[]
          state: string
          tier: string
          years_experience: number
        }[]
      }
      employer_jobs_page: {
        Args: {
          _limit?: number
          _offset?: number
          _q?: string
          _sort?: string
          _tab?: string
        }
        Returns: Json
      }
      employer_mark_not_fit: {
        Args: {
          _application_id: string
          _note?: string
          _reason: string
          _share?: boolean
        }
        Returns: undefined
      }
      employer_mark_seen: {
        Args: { _ids: string[]; _kind: string }
        Returns: number
      }
      employer_mark_viewed: {
        Args: { _application_id: string }
        Returns: boolean
      }
      employer_match_summary: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      employer_move_application_back: {
        Args: { _application_id: string; _reason?: string }
        Returns: Json
      }
      employer_plan: { Args: { _company_id?: string }; Returns: Json }
      employer_posting_options: { Args: { _job_id?: string }; Returns: Json }
      employer_prescreen_results: {
        Args: { _job_id: string }
        Returns: {
          answers: Json
          application_id: string
          candidate_id: string
          candidate_name: string
          media: string
          mode: string
          scorecard: Json
          session_id: string
          status: string
          submitted_at: string
          summary: string
        }[]
      }
      employer_referral_payouts: {
        Args: { _job_id?: string }
        Returns: {
          application_id: string
          applied_at: string
          bonus: number
          candidate_name: string
          due_at: string
          flagged: boolean
          job_id: string
          job_title: string
          paid_on: string
          payout_state: string
          referrer_email: string
          referrer_name: string
          status: string
        }[]
      }
      employer_reopen_application: {
        Args: { _application_id: string }
        Returns: Json
      }
      employer_save_prescreen: {
        Args: {
          _follow_ups?: boolean
          _job_id: string
          _media?: string
          _mode: string
          _questions?: Json
          _required?: boolean
        }
        Returns: Json
      }
      employer_search_candidates: {
        Args: {
          _category_slug?: string
          _limit?: number
          _market_slug?: string
          _min_years?: number
          _offset?: number
          _q?: string
        }
        Returns: {
          can_see_full: boolean
          candidate_id: string
          city: string
          display_name: string
          experience: Json
          headline: string
          rank: number
          recent_titles: string[]
          skills: string[]
          state: string
          total: number
          years_experience: number
        }[]
      }
      employer_search_candidates_ai: {
        Args: {
          _category_slug?: string
          _limit?: number
          _market_slug?: string
          _min_years?: number
          _offset?: number
          _q?: string
          _qvec: string
        }
        Returns: {
          can_see_full: boolean
          candidate_id: string
          city: string
          display_name: string
          experience: Json
          headline: string
          reasons: string[]
          recent_titles: string[]
          skills: string[]
          state: string
          total: number
          years_experience: number
        }[]
      }
      employer_set_credit_alert: {
        Args: { _cents: number; _company_id?: string }
        Returns: Json
      }
      employer_set_prescreen_limit: {
        Args: { _job_id: string; _limit_cents: number }
        Returns: Json
      }
      employer_submit_with_pack: { Args: { _job_id: string }; Returns: Json }
      employer_submit_with_plan: { Args: { _job_id: string }; Returns: Json }
      employer_submit_with_plan_featured: {
        Args: { _job_id: string }
        Returns: Json
      }
      employer_submit_with_trial: { Args: { _job_id: string }; Returns: Json }
      expire_jobs: { Args: Record<PropertyKey, never>; Returns: number }
      flag_referral: {
        Args: { _application_id: string; _reason: string }
        Returns: Json
      }
      fulfill_job_payment: {
        Args: {
          _amount_cents: number
          _discount_cents?: number
          _livemode: boolean
          _payment_intent: string
          _promo_code?: string
          _session_id: string
        }
        Returns: Json
      }
      get_job_applications_email: { Args: { _job_id: string }; Returns: string }
      get_referral_link: {
        Args: { _job_id: string }
        Returns: {
          code: string
          job_id: string
          job_slug: string
          referral_bonus: number
        }[]
      }
      ingest_audit_mark: {
        Args: {
          _expected: number
          _message_id: string
          _problem: string
          _saved: number
        }
        Returns: undefined
      }
      ingest_audit_todo: {
        Args: { _limit?: number }
        Returns: {
          body: string
          group_id: string
          message_id: string
          saved: number
          saved_titles: string[]
        }[]
      }
      ingest_failures_mark: { Args: { _ids: number[] }; Returns: undefined }
      ingest_failures_open: {
        Args: Record<PropertyKey, never>
        Returns: {
          at: string
          body: string
          error: string
          id: number
          idx: number
          message_id: string
          title: string
        }[]
      }
      ingest_note_failure: {
        Args: {
          _error: string
          _idx: number
          _message_id: string
          _payload: Json
          _title: string
        }
        Returns: undefined
      }
      ingest_note_message: {
        Args: { _body: string; _group_id: string; _message_id: string }
        Returns: undefined
      }
      invite_candidate: {
        Args: { _candidate_id: string; _job_id: string; _message?: string }
        Returns: string
      }
      job_alert_label_for: { Args: { _id: string }; Returns: string }
      job_applications_email_for_notify: {
        Args: { _job_id: string }
        Returns: string
      }
      job_hidden_salary: {
        Args: { _job_id: string }
        Returns: {
          salary_max: number
          salary_min: number
        }[]
      }
      job_ingest_apply: { Args: { _map: Json; _src: Json }; Returns: Json }
      job_search_suggest: { Args: { _q: string }; Returns: Json }
      mark_conversation_read: {
        Args: { _conversation_id: string }
        Returns: undefined
      }
      mark_notifications_read: { Args: { _ids?: string[] }; Returns: number }
      mark_notifications_unread: { Args: { _ids: string[] }; Returns: number }
      mark_referral_paid: {
        Args: { _application_id: string; _paid_on?: string }
        Returns: Json
      }
      model_watch_record: { Args: { _problem: string }; Returns: string }
      my_agency_verification: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      my_alert_whatsapp: { Args: Record<PropertyKey, never>; Returns: Json }
      my_application_timelines: {
        Args: Record<PropertyKey, never>
        Returns: {
          application_id: string
          first_at: string
          to_status: Database["public"]["Enums"]["application_status"]
        }[]
      }
      my_application_views: {
        Args: Record<PropertyKey, never>
        Returns: {
          application_id: string
          viewed_at: string
        }[]
      }
      my_contact_allowance: { Args: Record<PropertyKey, never>; Returns: Json }
      my_context: { Args: Record<PropertyKey, never>; Returns: Json }
      my_conversations: {
        Args: Record<PropertyKey, never>
        Returns: {
          application_id: string
          application_status: string
          blocked: boolean
          can_reply: boolean
          can_see_full: boolean
          closed: boolean
          id: string
          job_id: string
          job_title: string
          last_from_me: boolean
          last_message_at: string
          last_message_preview: string
          other_name: string
          other_subtitle: string
          side: string
          unread: boolean
        }[]
      }
      my_job_alerts: {
        Args: Record<PropertyKey, never>
        Returns: {
          category_slug: string
          created_at: string
          employment_types: string[]
          frequency: string
          id: string
          label: string
          last_sent_at: string
          market_slug: string
          min_pay: number
          min_pay_period: string
          status: string
          subcategory_slug: string
        }[]
      }
      my_job_invites: {
        Args: Record<PropertyKey, never>
        Returns: {
          city: string
          company_name: string
          created_at: string
          id: string
          job_id: string
          job_slug: string
          job_status: string
          job_title: string
          message: string
          state: string
          status: string
        }[]
      }
      my_notifications: {
        Args: { _before?: string; _limit?: number }
        Returns: {
          body: string
          created_at: string
          id: string
          kind: string
          link: string
          read: boolean
          title: string
        }[]
      }
      my_prescreen: { Args: { _application_id: string }; Returns: Json }
      my_prescreen_debrief: { Args: { _application_id: string }; Returns: Json }
      my_referral_links: {
        Args: Record<PropertyKey, never>
        Returns: {
          clicks: number
          code: string
          created_at: string
          hires: number
          job_id: string
          job_open: boolean
          job_slug: string
          job_title: string
          referral_bonus: number
          referrals: number
        }[]
      }
      my_referrals: { Args: Record<PropertyKey, never>; Returns: Json }
      my_resume_builder: { Args: Record<PropertyKey, never>; Returns: Json }
      my_trial: { Args: Record<PropertyKey, never>; Returns: Json }
      my_unread_messages: { Args: Record<PropertyKey, never>; Returns: number }
      my_weekly_email: { Args: Record<PropertyKey, never>; Returns: Json }
      ops_watch_record: {
        Args: { _ok: boolean; _problem: string; _source: string }
        Returns: string
      }
      ops_watch_stale: { Args: { _minutes?: number }; Returns: string[] }
      plan_checkout_check: {
        Args: { _company: string; _plan: string }
        Returns: Json
      }
      prescreen_finalized: { Args: { _session_id: string }; Returns: undefined }
      public_job_counts: { Args: Record<PropertyKey, never>; Returns: Json }
      public_job_prescreen: { Args: { _job_id: string }; Returns: Json }
      qa_can_start: {
        Args: { _email: string; _ip_hash: string; _job: string }
        Returns: string
      }
      qa_cleanup: { Args: { _limit?: number }; Returns: string[] }
      qa_complete: {
        Args: { _pending: string; _resume_path: string; _user: string }
        Returns: Json
      }
      qa_insert_pending: {
        Args: {
          _claim_hash: string
          _email: string
          _file_name: string
          _id: string
          _ip_hash: string
          _job: string
          _name: string
          _note: string
          _phone: string
          _resume_path: string
          _share: boolean
        }
        Returns: string
      }
      qa_pending_for_claim: {
        Args: { _claim_hash: string; _id: string }
        Returns: Json
      }
      record_plan_invoice: {
        Args: {
          _amount_cents: number
          _billing_reason: string
          _invoice_id: string
          _livemode: boolean
          _paid_at: number
          _stripe_subscription_id: string
        }
        Returns: Json
      }
      record_referral_click: { Args: { _code: string }; Returns: undefined }
      recruit_campaign_contacts: {
        Args: { _campaign_id: string }
        Returns: {
          application_id: string
          candidate_id: string
          city: string
          contact_id: string
          contacted_at: string
          conversation_id: string
          display_name: string
          headline: string
          last_reply_at: string
          stage: string
          state: string
          tier: string
        }[]
      }
      recruit_campaigns_list: {
        Args: { _job_id?: string }
        Returns: {
          applied: number
          campaign_id: string
          contacted: number
          created_at: string
          criteria: Json
          hired: number
          interview: number
          job_id: string
          job_status: Database["public"]["Enums"]["job_status"]
          job_title: string
          message: string
          not_interested: number
          replied: number
          request: string
        }[]
      }
      recruit_candidates: {
        Args: { _job_id: string; _min_years?: number; _skills?: string[] }
        Returns: {
          applied: boolean
          can_contact: boolean
          can_see_full: boolean
          candidate_id: string
          city: string
          contacted: boolean
          display_name: string
          headline: string
          invited: boolean
          reasons: string[]
          recent_titles: string[]
          skill_hits: string[]
          skills: string[]
          state: string
          tier: string
          years_experience: number
        }[]
      }
      recruit_send: {
        Args: {
          _candidate_ids: string[]
          _criteria?: Json
          _job_id: string
          _message: string
          _request?: string
        }
        Returns: Json
      }
      referral_hold_info: {
        Args: { _ids: string[] }
        Returns: {
          application_id: string
          charged_at: string
          fee: number
          hold_until: string
          referrer_share: number
          refunded_at: string
        }[]
      }
      referral_settings: { Args: Record<PropertyKey, never>; Returns: Json }
      request_agency_verification: { Args: { _note?: string }; Returns: Json }
      resume_ai_cache_get: {
        Args: { _key: string; _user_id: string }
        Returns: Json
      }
      resume_ai_cache_put: {
        Args: { _key: string; _result: Json; _user_id: string }
        Returns: undefined
      }
      resume_builder_mark_pdf: {
        Args: {
          _p: Json
          _path: string
          _text: string
          _use_as_profile: boolean
          _user_id: string
        }
        Returns: undefined
      }
      retention_due_recordings: {
        Args: { _limit?: number }
        Returns: {
          path: string
        }[]
      }
      retention_mark_deleted: { Args: { _paths: string[] }; Returns: number }
      save_embedding: {
        Args: {
          _hash: string
          _kind: string
          _queue_id: string
          _ref: string
          _vec: string
        }
        Returns: undefined
      }
      save_parsed_resume: {
        Args: { _p: Json; _path: string; _text: string; _user_id: string }
        Returns: undefined
      }
      save_prescreen_answer: {
        Args: {
          _duration_sec?: number
          _follow_up_of?: string
          _media_path?: string
          _question_id: string
          _session_id: string
          _written_text?: string
        }
        Returns: string
      }
      save_resume_builder: { Args: { _content: Json }; Returns: Json }
      search_help_articles: {
        Args: { _limit?: number; _q: string }
        Returns: {
          audience: string
          slug: string
          summary: string
          title: string
        }[]
      }
      seeker_dashboard: { Args: Record<PropertyKey, never>; Returns: Json }
      seeker_job_matches: {
        Args: { _limit?: number }
        Returns: {
          city: string
          company: string
          employment_type: string
          hide_salary: boolean
          id: string
          post_type: string
          published_at: string
          reasons: string[]
          salary_max: number
          salary_min: number
          salary_period: string
          saved: boolean
          slug: string
          state: string
          tier: string
          title: string
          work_arrangement: string
        }[]
      }
      seeker_start_conversation: { Args: { _job_id: string }; Returns: string }
      send_daily_job_alerts: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      send_message: {
        Args: { _body: string; _conversation_id: string }
        Returns: string
      }
      set_conversation_blocked: {
        Args: { _blocked: boolean; _conversation_id: string }
        Returns: undefined
      }
      set_conversation_closed: {
        Args: { _closed: boolean; _conversation_id: string }
        Returns: undefined
      }
      set_hiring_headcount: { Args: { _n: number }; Returns: Json }
      set_job_applications_email: {
        Args: { _email: string; _job_id: string }
        Returns: undefined
      }
      set_my_alert_whatsapp: {
        Args: { _id: string; _on: boolean; _phone?: string }
        Returns: Json
      }
      set_my_role: {
        Args: { _role: Database["public"]["Enums"]["app_role"] }
        Returns: undefined
      }
      set_my_weekly_email: { Args: { _on: boolean }; Returns: Json }
      site_watch_record: {
        Args: { _ok: boolean; _problem: string }
        Returns: string
      }
      slugify: { Args: { _text: string }; Returns: string }
      start_conversation: {
        Args: { _candidate_id: string; _job_id?: string }
        Returns: string
      }
      start_prescreen: {
        Args: { _consent: boolean; _media: string; _session_id: string }
        Returns: Json
      }
      start_recruiter_trial: { Args: { _positions: string }; Returns: Json }
      submit_prescreen: { Args: { _session_id: string }; Returns: Json }
      sync_company_subscription: { Args: { _s: Json }; Returns: Json }
      team_accept_invites: { Args: Record<PropertyKey, never>; Returns: Json }
      team_invite: {
        Args: { _company_id?: string; _email: string }
        Returns: Json
      }
      team_overview: { Args: { _company_id?: string }; Returns: Json }
      team_remove_member: {
        Args: { _company_id?: string; _user_id: string }
        Returns: Json
      }
      team_revoke_invite: { Args: { _invite_id: string }; Returns: Json }
      track_page_view: {
        Args: {
          _device?: string
          _path: string
          _referrer?: string
          _session: string
          _utm?: string
          _visitor: string
        }
        Returns: undefined
      }
      unread_notification_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      unsubscribe_job_alert: { Args: { _token: string }; Returns: Json }
      update_my_job_alert: {
        Args: { _frequency?: string; _id: string; _unsubscribe?: boolean }
        Returns: undefined
      }
      weekly_email_finish: {
        Args: {
          _error?: string
          _id: number
          _job_ids: string[]
          _recipients: number
          _sent: number
        }
        Returns: undefined
      }
      weekly_email_jobs: {
        Args: { _limit?: number; _since?: string }
        Returns: Json
      }
      weekly_email_recipients: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          token: string
        }[]
      }
      weekly_email_seeker_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: number
          applied_7d: number
          email: string
          interviews: number
          viewed_7d: number
        }[]
      }
      weekly_email_start: { Args: { _test?: boolean }; Returns: number }
      weekly_unsubscribe: { Args: { _token: string }; Returns: Json }
      whatsapp_alert_batch: {
        Args: { _limit?: number }
        Returns: {
          company: string
          job_slug: string
          job_title: string
          location: string
          pay: string
          phone: string
          queue_id: number
        }[]
      }
      whatsapp_alert_stop: { Args: { _phone: string }; Returns: Json }
      whatsapp_alert_unsend: { Args: { _ids: number[] }; Returns: number }
      whatsapp_alerts_config: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      whatsapp_send_open: { Args: Record<PropertyKey, never>; Returns: boolean }
      wp_import_stage: { Args: { _key: string; _rows: Json }; Returns: number }
      wp_sync_apply: { Args: { _rows: Json }; Returns: Json }
      wp_sync_known: { Args: { _ids: number[] }; Returns: number[] }
      wp_sync_log: {
        Args: { _error: string; _found: number; _id: number; _result: Json }
        Returns: number
      }
      wp_sync_may_run: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      account_type: "company" | "agency"
      app_role: "candidate" | "employer" | "admin"
      application_status:
        | "applied"
        | "reviewed"
        | "interview"
        | "hired"
        | "not_a_fit"
      employment_type:
        | "full_time"
        | "part_time"
        | "temporary"
        | "contract"
        | "internship"
      job_status:
        | "draft"
        | "pending_approval"
        | "active"
        | "paused"
        | "closed"
        | "expired"
        | "rejected"
      member_role: "owner" | "member"
      post_type: "free" | "standard" | "featured" | "plan" | "trial"
      salary_period: "hour" | "day" | "week" | "month" | "year"
      work_arrangement: "on_site" | "hybrid" | "remote"
    }
    CompositeTypes: {
      [_ in never]: never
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
      account_type: ["company", "agency"],
      app_role: ["candidate", "employer", "admin"],
      application_status: [
        "applied",
        "reviewed",
        "interview",
        "hired",
        "not_a_fit",
      ],
      employment_type: [
        "full_time",
        "part_time",
        "temporary",
        "contract",
        "internship",
      ],
      job_status: [
        "draft",
        "pending_approval",
        "active",
        "paused",
        "closed",
        "expired",
        "rejected",
      ],
      member_role: ["owner", "member"],
      post_type: ["free", "standard", "featured", "plan", "trial"],
      salary_period: ["hour", "day", "week", "month", "year"],
      work_arrangement: ["on_site", "hybrid", "remote"],
    },
  },
} as const

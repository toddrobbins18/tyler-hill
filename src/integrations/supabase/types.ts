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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      activities_field_trips: {
        Row: {
          activity_type: string
          capacity: number | null
          chaperone: string | null
          company_id: string | null
          created_at: string | null
          created_by: string | null
          depart_from_activity: string | null
          depart_from_camp: string | null
          description: string | null
          division_id: string | null
          emoji: string | null
          end_date: string | null
          event_date: string
          file_name: string | null
          file_url: string | null
          home_away: string | null
          id: string
          is_multi_day: boolean | null
          location: string | null
          meal_notes: string | null
          meal_options: string[] | null
          season: string | null
          sub_category: string | null
          time: string | null
          title: string
        }
        Insert: {
          activity_type: string
          capacity?: number | null
          chaperone?: string | null
          company_id?: string | null
          created_at?: string | null
          created_by?: string | null
          depart_from_activity?: string | null
          depart_from_camp?: string | null
          description?: string | null
          division_id?: string | null
          emoji?: string | null
          end_date?: string | null
          event_date: string
          file_name?: string | null
          file_url?: string | null
          home_away?: string | null
          id?: string
          is_multi_day?: boolean | null
          location?: string | null
          meal_notes?: string | null
          meal_options?: string[] | null
          season?: string | null
          sub_category?: string | null
          time?: string | null
          title: string
        }
        Update: {
          activity_type?: string
          capacity?: number | null
          chaperone?: string | null
          company_id?: string | null
          created_at?: string | null
          created_by?: string | null
          depart_from_activity?: string | null
          depart_from_camp?: string | null
          description?: string | null
          division_id?: string | null
          emoji?: string | null
          end_date?: string | null
          event_date?: string
          file_name?: string | null
          file_url?: string | null
          home_away?: string | null
          id?: string
          is_multi_day?: boolean | null
          location?: string | null
          meal_notes?: string | null
          meal_options?: string[] | null
          season?: string | null
          sub_category?: string | null
          time?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "activities_field_trips_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_field_trips_division_id_fkey"
            columns: ["division_id"]
            isOneToOne: false
            referencedRelation: "divisions"
            referencedColumns: ["id"]
          },
        ]
      }
      activities_field_trips_divisions: {
        Row: {
          activity_id: string
          company_id: string
          created_at: string | null
          division_id: string
          id: string
        }
        Insert: {
          activity_id: string
          company_id: string
          created_at?: string | null
          division_id: string
          id?: string
        }
        Update: {
          activity_id?: string
          company_id?: string
          created_at?: string | null
          division_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activities_field_trips_divisions_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities_field_trips"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_field_trips_divisions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_field_trips_divisions_division_id_fkey"
            columns: ["division_id"]
            isOneToOne: false
            referencedRelation: "divisions"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          appointment_date: string
          appointment_time: string | null
          appointment_type: string
          child_id: string | null
          company_id: string
          created_at: string | null
          created_by: string | null
          follow_up_date: string | null
          follow_up_required: boolean | null
          id: string
          location: string | null
          notes: string | null
          outcome: string | null
          provider_name: string | null
          season: string | null
          staff_id: string | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          appointment_date: string
          appointment_time?: string | null
          appointment_type: string
          child_id?: string | null
          company_id: string
          created_at?: string | null
          created_by?: string | null
          follow_up_date?: string | null
          follow_up_required?: boolean | null
          id?: string
          location?: string | null
          notes?: string | null
          outcome?: string | null
          provider_name?: string | null
          season?: string | null
          staff_id?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          appointment_date?: string
          appointment_time?: string | null
          appointment_type?: string
          child_id?: string | null
          company_id?: string
          created_at?: string | null
          created_by?: string | null
          follow_up_date?: string | null
          follow_up_required?: boolean | null
          id?: string
          location?: string | null
          notes?: string | null
          outcome?: string | null
          provider_name?: string | null
          season?: string | null
          staff_id?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appointments_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          changed_at: string
          company_id: string | null
          created_at: string | null
          id: string
          new_data: Json | null
          old_data: Json | null
          record_id: string
          table_name: string
          user_id: string | null
        }
        Insert: {
          action: string
          changed_at?: string
          company_id?: string | null
          created_at?: string | null
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id: string
          table_name: string
          user_id?: string | null
        }
        Update: {
          action?: string
          changed_at?: string
          company_id?: string | null
          created_at?: string | null
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string
          table_name?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      automated_email_config: {
        Row: {
          company_id: string
          created_at: string | null
          email_type: string
          enabled: boolean | null
          id: string
          recipient_tags: string[]
          send_timing: string[] | null
          specific_recipient_id: string | null
          updated_at: string | null
        }
        Insert: {
          company_id: string
          created_at?: string | null
          email_type: string
          enabled?: boolean | null
          id?: string
          recipient_tags?: string[]
          send_timing?: string[] | null
          specific_recipient_id?: string | null
          updated_at?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string | null
          email_type?: string
          enabled?: boolean | null
          id?: string
          recipient_tags?: string[]
          send_timing?: string[] | null
          specific_recipient_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "automated_email_config_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      awards: {
        Row: {
          category: string | null
          child_id: string | null
          company_id: string | null
          created_at: string | null
          date: string
          description: string | null
          id: string
          season: string | null
          staff_id: string | null
          title: string
        }
        Insert: {
          category?: string | null
          child_id?: string | null
          company_id?: string | null
          created_at?: string | null
          date: string
          description?: string | null
          id?: string
          season?: string | null
          staff_id?: string | null
          title: string
        }
        Update: {
          category?: string | null
          child_id?: string | null
          company_id?: string | null
          created_at?: string | null
          date?: string
          description?: string | null
          id?: string
          season?: string | null
          staff_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "awards_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "awards_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "awards_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      bunk_staff: {
        Row: {
          bunk_id: string
          company_id: string
          created_at: string | null
          id: string
          is_primary: boolean | null
          season: string | null
          staff_id: string
        }
        Insert: {
          bunk_id: string
          company_id: string
          created_at?: string | null
          id?: string
          is_primary?: boolean | null
          season?: string | null
          staff_id: string
        }
        Update: {
          bunk_id?: string
          company_id?: string
          created_at?: string | null
          id?: string
          is_primary?: boolean | null
          season?: string | null
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bunk_staff_bunk_id_fkey"
            columns: ["bunk_id"]
            isOneToOne: false
            referencedRelation: "bunks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bunk_staff_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bunk_staff_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      bunks: {
        Row: {
          bunk_name: string | null
          bunk_number: string
          cm_bunk_id: number | null
          company_id: string
          created_at: string | null
          division_id: string | null
          id: string
          is_active: boolean | null
          season: string | null
          updated_at: string | null
        }
        Insert: {
          bunk_name?: string | null
          bunk_number: string
          cm_bunk_id?: number | null
          company_id: string
          created_at?: string | null
          division_id?: string | null
          id?: string
          is_active?: boolean | null
          season?: string | null
          updated_at?: string | null
        }
        Update: {
          bunk_name?: string | null
          bunk_number?: string
          cm_bunk_id?: number | null
          company_id?: string
          created_at?: string | null
          division_id?: string | null
          id?: string
          is_active?: boolean | null
          season?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bunks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bunks_division_id_fkey"
            columns: ["division_id"]
            isOneToOne: false
            referencedRelation: "divisions"
            referencedColumns: ["id"]
          },
        ]
      }
      camper_evaluation_questions: {
        Row: {
          company_id: string
          created_at: string | null
          id: string
          is_active: boolean | null
          max_rating: number | null
          options: Json | null
          question_text: string
          question_type: string
          report_type: string
          sort_order: number
        }
        Insert: {
          company_id: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          max_rating?: number | null
          options?: Json | null
          question_text: string
          question_type: string
          report_type: string
          sort_order: number
        }
        Update: {
          company_id?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          max_rating?: number | null
          options?: Json | null
          question_text?: string
          question_type?: string
          report_type?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "camper_evaluation_questions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      camper_reports: {
        Row: {
          child_id: string
          company_id: string
          created_at: string | null
          created_by: string | null
          id: string
          report_data: Json | null
          report_date: string
          report_type: string
          season: string | null
          updated_at: string | null
        }
        Insert: {
          child_id: string
          company_id: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          report_data?: Json | null
          report_date: string
          report_type: string
          season?: string | null
          updated_at?: string | null
        }
        Update: {
          child_id?: string
          company_id?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          report_data?: Json | null
          report_date?: string
          report_type?: string
          season?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "camper_reports_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "camper_reports_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "camper_reports_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      camper_parent_communications: {
        Row: {
          child_id: string
          company_id: string
          contact_date: string
          contact_type: string
          created_at: string
          id: string
          logged_by: string | null
          logged_by_name: string | null
          notes: string
          season: string
          updated_at: string
        }
        Insert: {
          child_id: string
          company_id: string
          contact_date?: string
          contact_type: string
          created_at?: string
          id?: string
          logged_by?: string | null
          logged_by_name?: string | null
          notes: string
          season: string
          updated_at?: string
        }
        Update: {
          child_id?: string
          company_id?: string
          contact_date?: string
          contact_type?: string
          created_at?: string
          id?: string
          logged_by?: string | null
          logged_by_name?: string | null
          notes?: string
          season?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "camper_parent_communications_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "camper_parent_communications_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      campminder_transactions: {
        Row: {
          amount: number
          cm_transaction_id: string
          company_id: string
          id: string
          person_id: string
          synced_at: string | null
          transaction_type: string
        }
        Insert: {
          amount: number
          cm_transaction_id: string
          company_id: string
          id?: string
          person_id: string
          synced_at?: string | null
          transaction_type?: string
        }
        Update: {
          amount?: number
          cm_transaction_id?: string
          company_id?: string
          id?: string
          person_id?: string
          synced_at?: string | null
          transaction_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "campminder_transactions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      children: {
        Row: {
          age: number | null
          allergies: string | null
          birthday_cake_allergies: string[] | null
          birthday_cake_meal: string | null
          birthday_cake_message: string | null
          birthday_cake_type: string | null
          birthday_frosting_colors: string[] | null
          birthday_group: string | null
          birthday_party_comments: string | null
          birthday_party_type: string | null
          birthday_toppings: string[] | null
          bunk_id: string | null
          category: string | null
          company_id: string | null
          created_at: string | null
          date_of_birth: string | null
          division_id: string | null
          emergency_contact: string | null
          enrolled_weeks: number[] | null
          gender: string | null
          grade: string | null
          group_name: string | null
          home_address: string | null
          guardian_email: string | null
          guardian_name: string | null
          guardian_name_p2: string | null
          guardian_phone: string | null
          id: string
          leader_id: string | null
          medical_notes: string | null
          name: string
          owl_pay_balance: number
          person_id: string
          photo_url: string | null
          rfid: string | null
          season: string | null
          session: string | null
          status: string | null
          tshirt_size: string | null
          updated_at: string | null
        }
        Insert: {
          age?: number | null
          allergies?: string | null
          birthday_cake_allergies?: string[] | null
          birthday_cake_meal?: string | null
          birthday_cake_message?: string | null
          birthday_cake_type?: string | null
          birthday_frosting_colors?: string[] | null
          birthday_group?: string | null
          birthday_party_comments?: string | null
          birthday_party_type?: string | null
          birthday_toppings?: string[] | null
          bunk_id?: string | null
          category?: string | null
          company_id?: string | null
          created_at?: string | null
          date_of_birth?: string | null
          division_id?: string | null
          emergency_contact?: string | null
          enrolled_weeks?: number[] | null
          gender?: string | null
          grade?: string | null
          group_name?: string | null
          home_address?: string | null
          guardian_email?: string | null
          guardian_name?: string | null
          guardian_name_p2?: string | null
          guardian_phone?: string | null
          id?: string
          leader_id?: string | null
          medical_notes?: string | null
          name: string
          owl_pay_balance?: number
          person_id: string
          photo_url?: string | null
          rfid?: string | null
          season?: string | null
          session?: string | null
          status?: string | null
          tshirt_size?: string | null
          updated_at?: string | null
        }
        Update: {
          age?: number | null
          allergies?: string | null
          birthday_cake_allergies?: string[] | null
          birthday_cake_meal?: string | null
          birthday_cake_message?: string | null
          birthday_cake_type?: string | null
          birthday_frosting_colors?: string[] | null
          birthday_group?: string | null
          birthday_party_comments?: string | null
          birthday_party_type?: string | null
          birthday_toppings?: string[] | null
          bunk_id?: string | null
          category?: string | null
          company_id?: string | null
          created_at?: string | null
          date_of_birth?: string | null
          division_id?: string | null
          emergency_contact?: string | null
          enrolled_weeks?: number[] | null
          gender?: string | null
          grade?: string | null
          group_name?: string | null
          home_address?: string | null
          guardian_email?: string | null
          guardian_name?: string | null
          guardian_name_p2?: string | null
          guardian_phone?: string | null
          id?: string
          leader_id?: string | null
          medical_notes?: string | null
          name?: string
          owl_pay_balance?: number
          person_id?: string
          photo_url?: string | null
          rfid?: string | null
          season?: string | null
          session?: string | null
          status?: string | null
          tshirt_size?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "children_bunk_id_fkey"
            columns: ["bunk_id"]
            isOneToOne: false
            referencedRelation: "bunks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "children_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "children_division_id_fkey"
            columns: ["division_id"]
            isOneToOne: false
            referencedRelation: "divisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "children_leader_id_fkey"
            columns: ["leader_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          campminder_api_key_encrypted: string | null
          campminder_last_sync_at: string | null
          campminder_subscription_key_encrypted: string | null
          campminder_sync_enabled: boolean | null
          camp_type: string
          created_at: string | null
          id: string
          is_active: boolean
          logo_url: string | null
          name: string
          owl_pay_enabled: boolean
          slug: string
          theme_color: string
          updated_at: string | null
          zip_code: string | null
        }
        Insert: {
          camp_type?: string
          campminder_api_key_encrypted?: string | null
          campminder_last_sync_at?: string | null
          campminder_subscription_key_encrypted?: string | null
          campminder_sync_enabled?: boolean | null
          created_at?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name: string
          owl_pay_enabled?: boolean
          slug: string
          theme_color?: string
          updated_at?: string | null
          zip_code?: string | null
        }
        Update: {
          camp_type?: string
          campminder_api_key_encrypted?: string | null
          campminder_last_sync_at?: string | null
          campminder_subscription_key_encrypted?: string | null
          campminder_sync_enabled?: boolean | null
          created_at?: string | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name?: string
          owl_pay_enabled?: boolean
          slug?: string
          theme_color?: string
          updated_at?: string | null
          zip_code?: string | null
        }
        Relationships: []
      }
      company_email_config: {
        Row: {
          company_id: string
          configured_at: string | null
          configured_by: string | null
          created_at: string | null
          id: string
          is_active: boolean | null
          is_configured: boolean | null
          last_test_status: string | null
          last_tested_at: string | null
          m365_client_id: string | null
          m365_client_secret_encrypted: string | null
          m365_sender_email: string | null
          m365_sender_name: string | null
          m365_tenant_id: string | null
          updated_at: string | null
        }
        Insert: {
          company_id: string
          configured_at?: string | null
          configured_by?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          is_configured?: boolean | null
          last_test_status?: string | null
          last_tested_at?: string | null
          m365_client_id?: string | null
          m365_client_secret_encrypted?: string | null
          m365_sender_email?: string | null
          m365_sender_name?: string | null
          m365_tenant_id?: string | null
          updated_at?: string | null
        }
        Update: {
          company_id?: string
          configured_at?: string | null
          configured_by?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          is_configured?: boolean | null
          last_test_status?: string | null
          last_tested_at?: string | null
          m365_client_id?: string | null
          m365_client_secret_encrypted?: string | null
          m365_sender_email?: string | null
          m365_sender_name?: string | null
          m365_tenant_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_email_config_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_notes: {
        Row: {
          activities: string | null
          child_id: string | null
          company_id: string | null
          created_at: string | null
          created_by: string | null
          date: string
          id: string
          meals: string | null
          mood: string | null
          nap: string | null
          notes: string | null
          season: string | null
        }
        Insert: {
          activities?: string | null
          child_id?: string | null
          company_id?: string | null
          created_at?: string | null
          created_by?: string | null
          date: string
          id?: string
          meals?: string | null
          mood?: string | null
          nap?: string | null
          notes?: string | null
          season?: string | null
        }
        Update: {
          activities?: string | null
          child_id?: string | null
          company_id?: string | null
          created_at?: string | null
          created_by?: string | null
          date?: string
          id?: string
          meals?: string | null
          mood?: string | null
          nap?: string | null
          notes?: string | null
          season?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "daily_notes_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_notes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_notes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_wolf_content: {
        Row: {
          company_id: string
          created_at: string | null
          date: string
          id: string
          laundry_info: string | null
          notes: string | null
          od_notes: string | null
          officer_of_day: string | null
          outside_event: string | null
          phone_calls_info: string | null
          picture_day: string | null
          quote_of_the_day: string | null
          season: string
          staff_days_off: string | null
          updated_at: string | null
        }
        Insert: {
          company_id: string
          created_at?: string | null
          date: string
          id?: string
          laundry_info?: string | null
          notes?: string | null
          od_notes?: string | null
          officer_of_day?: string | null
          outside_event?: string | null
          phone_calls_info?: string | null
          picture_day?: string | null
          quote_of_the_day?: string | null
          season?: string
          staff_days_off?: string | null
          updated_at?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string | null
          date?: string
          id?: string
          laundry_info?: string | null
          notes?: string | null
          od_notes?: string | null
          officer_of_day?: string | null
          outside_event?: string | null
          phone_calls_info?: string | null
          picture_day?: string | null
          quote_of_the_day?: string | null
          season?: string
          staff_days_off?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "daily_wolf_content_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_wolf_documents: {
        Row: {
          company_id: string
          created_at: string | null
          date: string
          file_name: string
          file_url: string
          id: string
          season: string
          updated_at: string | null
          uploaded_by: string | null
        }
        Insert: {
          company_id: string
          created_at?: string | null
          date: string
          file_name: string
          file_url: string
          id?: string
          season?: string
          updated_at?: string | null
          uploaded_by?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string | null
          date?: string
          file_name?: string
          file_url?: string
          id?: string
          season?: string
          updated_at?: string | null
          uploaded_by?: string | null
        }
        Relationships: []
      }
      division_permissions: {
        Row: {
          can_access: boolean | null
          company_id: string
          created_at: string | null
          division_id: string
          id: string
          user_id: string
        }
        Insert: {
          can_access?: boolean | null
          company_id: string
          created_at?: string | null
          division_id: string
          id?: string
          user_id: string
        }
        Update: {
          can_access?: boolean | null
          company_id?: string
          created_at?: string | null
          division_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "division_permissions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "division_permissions_division_id_fkey"
            columns: ["division_id"]
            isOneToOne: false
            referencedRelation: "divisions"
            referencedColumns: ["id"]
          },
        ]
      }
      division_schedules: {
        Row: {
          company_id: string
          created_at: string | null
          description: string | null
          division_id: string
          file_name: string
          file_url: string
          id: string
          schedule_date: string
          season: string
          updated_at: string | null
          uploaded_by: string | null
        }
        Insert: {
          company_id: string
          created_at?: string | null
          description?: string | null
          division_id: string
          file_name: string
          file_url: string
          id?: string
          schedule_date: string
          season?: string
          updated_at?: string | null
          uploaded_by?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string | null
          description?: string | null
          division_id?: string
          file_name?: string
          file_url?: string
          id?: string
          schedule_date?: string
          season?: string
          updated_at?: string | null
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "division_schedules_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "division_schedules_division_id_fkey"
            columns: ["division_id"]
            isOneToOne: false
            referencedRelation: "divisions"
            referencedColumns: ["id"]
          },
        ]
      }
      divisions: {
        Row: {
          company_id: string
          created_at: string | null
          gender: string
          id: string
          is_active: boolean
          name: string
          sort_order: number
        }
        Insert: {
          company_id: string
          created_at?: string | null
          gender: string
          id?: string
          is_active?: boolean
          name: string
          sort_order: number
        }
        Update: {
          company_id?: string
          created_at?: string | null
          gender?: string
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "divisions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      elective_signups: {
        Row: {
          child_id: string
          company_id: string
          created_at: string | null
          day_of_week: string
          elective_id: string
          id: string
          period: string
          season: string | null
          updated_at: string | null
          week_start_date: string
        }
        Insert: {
          child_id: string
          company_id: string
          created_at?: string | null
          day_of_week: string
          elective_id: string
          id?: string
          period: string
          season?: string | null
          updated_at?: string | null
          week_start_date: string
        }
        Update: {
          child_id?: string
          company_id?: string
          created_at?: string | null
          day_of_week?: string
          elective_id?: string
          id?: string
          period?: string
          season?: string | null
          updated_at?: string | null
          week_start_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "elective_signups_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "elective_signups_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "elective_signups_elective_id_fkey"
            columns: ["elective_id"]
            isOneToOne: false
            referencedRelation: "electives"
            referencedColumns: ["id"]
          },
        ]
      }
      electives: {
        Row: {
          capacity: number | null
          company_id: string
          created_at: string | null
          id: string
          is_active: boolean
          name: string
          updated_at: string | null
        }
        Insert: {
          capacity?: number | null
          company_id: string
          created_at?: string | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string | null
        }
        Update: {
          capacity?: number | null
          company_id?: string
          created_at?: string | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "electives_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      email_logs: {
        Row: {
          created_at: string | null
          delivery_methods: Json | null
          error_details: Json | null
          id: string
          recipient_count: number
          recipient_ids: string[] | null
          recipient_tags: string[] | null
          sent_at: string | null
          sent_by: string | null
          status: string | null
          subject: string
        }
        Insert: {
          created_at?: string | null
          delivery_methods?: Json | null
          error_details?: Json | null
          id?: string
          recipient_count: number
          recipient_ids?: string[] | null
          recipient_tags?: string[] | null
          sent_at?: string | null
          sent_by?: string | null
          status?: string | null
          subject: string
        }
        Update: {
          created_at?: string | null
          delivery_methods?: Json | null
          error_details?: Json | null
          id?: string
          recipient_count?: number
          recipient_ids?: string[] | null
          recipient_tags?: string[] | null
          sent_at?: string | null
          sent_by?: string | null
          status?: string | null
          subject?: string
        }
        Relationships: []
      }
      evaluation_questions: {
        Row: {
          category: string | null
          company_id: string | null
          created_at: string | null
          display_order: number | null
          evaluated_by: string | null
          guidance_text: string | null
          id: string
          is_active: boolean | null
          options: string[] | null
          question_text: string
          question_type: string
          staff_type: string | null
          updated_at: string | null
        }
        Insert: {
          category?: string | null
          company_id?: string | null
          created_at?: string | null
          display_order?: number | null
          evaluated_by?: string | null
          guidance_text?: string | null
          id?: string
          is_active?: boolean | null
          options?: string[] | null
          question_text: string
          question_type: string
          staff_type?: string | null
          updated_at?: string | null
        }
        Update: {
          category?: string | null
          company_id?: string | null
          created_at?: string | null
          display_order?: number | null
          evaluated_by?: string | null
          guidance_text?: string | null
          id?: string
          is_active?: boolean | null
          options?: string[] | null
          question_text?: string
          question_type?: string
          staff_type?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "evaluation_questions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      evaluation_responses: {
        Row: {
          created_at: string | null
          evaluation_id: string | null
          id: string
          question_id: string | null
          response_text: string | null
          response_value: number | null
        }
        Insert: {
          created_at?: string | null
          evaluation_id?: string | null
          id?: string
          question_id?: string | null
          response_text?: string | null
          response_value?: number | null
        }
        Update: {
          created_at?: string | null
          evaluation_id?: string | null
          id?: string
          question_id?: string | null
          response_text?: string | null
          response_value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "evaluation_responses_evaluation_id_fkey"
            columns: ["evaluation_id"]
            isOneToOne: false
            referencedRelation: "staff_evaluations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluation_responses_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "evaluation_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          company_id: string | null
          created_at: string | null
          date: string
          description: string | null
          id: string
          location: string | null
          time: string | null
          title: string
          type: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string | null
          date: string
          description?: string | null
          id?: string
          location?: string | null
          time?: string | null
          title: string
          type: string
        }
        Update: {
          company_id?: string | null
          created_at?: string | null
          date?: string
          description?: string | null
          id?: string
          location?: string | null
          time?: string | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      group_schedule_slots: {
        Row: {
          activity: string
          applies_on: string | null
          company_id: string
          day_of_week: number | null
          end_time: string
          group_name: string
          id: string
          location: string
          season: string
          start_time: string
          upload_id: string
        }
        Insert: {
          activity: string
          applies_on?: string | null
          company_id: string
          day_of_week?: number | null
          end_time: string
          group_name: string
          id?: string
          location?: string
          season: string
          start_time: string
          upload_id: string
        }
        Update: {
          activity?: string
          applies_on?: string | null
          company_id?: string
          day_of_week?: number | null
          end_time?: string
          group_name?: string
          id?: string
          location?: string
          season?: string
          start_time?: string
          upload_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_schedule_slots_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_schedule_slots_upload_id_fkey"
            columns: ["upload_id"]
            isOneToOne: false
            referencedRelation: "group_schedule_uploads"
            referencedColumns: ["id"]
          },
        ]
      }
      group_schedule_uploads: {
        Row: {
          applies_on: string | null
          company_id: string
          created_at: string
          created_by: string | null
          file_name: string
          id: string
          season: string
        }
        Insert: {
          applies_on?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          file_name: string
          id?: string
          season: string
        }
        Update: {
          applies_on?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          file_name?: string
          id?: string
          season?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_schedule_uploads_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      group_messages: {
        Row: {
          content: string
          created_at: string
          group_id: string
          id: string
          media_file_name: string | null
          media_mime: string | null
          media_storage_path: string | null
          message_kind: string
          parent_message_id: string | null
          sender_id: string
        }
        Insert: {
          content: string
          created_at?: string
          group_id: string
          id?: string
          media_file_name?: string | null
          media_mime?: string | null
          media_storage_path?: string | null
          message_kind?: string
          parent_message_id?: string | null
          sender_id: string
        }
        Update: {
          content?: string
          created_at?: string
          group_id?: string
          id?: string
          media_file_name?: string | null
          media_mime?: string | null
          media_storage_path?: string | null
          message_kind?: string
          parent_message_id?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "message_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_messages_parent_message_id_fkey"
            columns: ["parent_message_id"]
            isOneToOne: false
            referencedRelation: "group_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      health_center_admissions: {
        Row: {
          admitted_at: string
          admitted_by: string | null
          checked_out_at: string | null
          checked_out_by: string | null
          child_id: string | null
          company_id: string | null
          created_at: string
          id: string
          notes: string | null
          reason: string | null
          season: string
          staff_id: string | null
          updated_at: string
          visit_type: string
        }
        Insert: {
          admitted_at?: string
          admitted_by?: string | null
          checked_out_at?: string | null
          checked_out_by?: string | null
          child_id?: string | null
          company_id?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          reason?: string | null
          season?: string
          staff_id?: string | null
          updated_at?: string
          visit_type?: string
        }
        Update: {
          admitted_at?: string
          admitted_by?: string | null
          checked_out_at?: string | null
          checked_out_by?: string | null
          child_id?: string | null
          company_id?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          reason?: string | null
          season?: string
          staff_id?: string | null
          updated_at?: string
          visit_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_health_center_admissions_child_id"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "health_center_admissions_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "health_center_admissions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "health_center_admissions_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      health_center_admission_notes: {
        Row: {
          admission_id: string
          company_id: string | null
          created_at: string
          created_by: string | null
          id: string
          note: string
          updated_at: string | null
        }
        Insert: {
          admission_id: string
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          note: string
          updated_at?: string | null
        }
        Update: {
          admission_id?: string
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "health_center_admission_notes_admission_id_fkey"
            columns: ["admission_id"]
            isOneToOne: false
            referencedRelation: "health_center_admissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "health_center_admission_notes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      incident_children: {
        Row: {
          child_id: string
          created_at: string | null
          id: string
          incident_id: string
        }
        Insert: {
          child_id: string
          created_at?: string | null
          id?: string
          incident_id: string
        }
        Update: {
          child_id?: string
          created_at?: string | null
          id?: string
          incident_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "incident_children_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incident_children_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incident_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      incident_reports: {
        Row: {
          child_id: string | null
          company_id: string | null
          created_at: string | null
          date: string
          description: string
          id: string
          location: string | null
          reported_by: string | null
          reporter_id: string | null
          season: string | null
          severity: string | null
          status: string | null
          tags: string[] | null
          type: string
        }
        Insert: {
          child_id?: string | null
          company_id?: string | null
          created_at?: string | null
          date: string
          description: string
          id?: string
          location?: string | null
          reported_by?: string | null
          reporter_id?: string | null
          season?: string | null
          severity?: string | null
          status?: string | null
          tags?: string[] | null
          type: string
        }
        Update: {
          child_id?: string | null
          company_id?: string | null
          created_at?: string | null
          date?: string
          description?: string
          id?: string
          location?: string | null
          reported_by?: string | null
          reporter_id?: string | null
          season?: string | null
          severity?: string | null
          status?: string | null
          tags?: string[] | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "incident_reports_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incident_reports_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incident_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      kanban_notes: {
        Row: {
          column_status: string
          company_id: string
          content: string | null
          created_at: string
          created_by: string | null
          id: string
          season: string
          sort_order: number
          title: string
          updated_at: string
        }
        Insert: {
          column_status?: string
          company_id: string
          content?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          season?: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          column_status?: string
          company_id?: string
          content?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          season?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "kanban_notes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      master_calendar: {
        Row: {
          company_id: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          division_id: string | null
          event_date: string
          id: string
          location: string | null
          season: string | null
          time: string | null
          title: string
          type: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          division_id?: string | null
          event_date: string
          id?: string
          location?: string | null
          season?: string | null
          time?: string | null
          title: string
          type: string
        }
        Update: {
          company_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          division_id?: string | null
          event_date?: string
          id?: string
          location?: string | null
          season?: string | null
          time?: string | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "master_calendar_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "master_calendar_division_id_fkey"
            columns: ["division_id"]
            isOneToOne: false
            referencedRelation: "divisions"
            referencedColumns: ["id"]
          },
        ]
      }
      medication_logs: {
        Row: {
          administered: boolean | null
          administered_at: string | null
          administered_by: string | null
          alert_sent: boolean | null
          child_id: string | null
          company_id: string | null
          created_at: string | null
          date: string
          days_of_week: string[] | null
          dosage: string | null
          end_date: string | null
          frequency: string | null
          id: string
          is_recurring: boolean | null
          late_notes: string | null
          late_notes_timestamp: string | null
          meal_time: string[] | null
          medication_name: string
          notes: string | null
          refused: boolean
          refused_at: string | null
          refused_by: string | null
          scheduled_time: string | null
          season: string | null
          updated_at: string | null
        }
        Insert: {
          administered?: boolean | null
          administered_at?: string | null
          administered_by?: string | null
          alert_sent?: boolean | null
          child_id?: string | null
          company_id?: string | null
          created_at?: string | null
          date: string
          days_of_week?: string[] | null
          dosage?: string | null
          end_date?: string | null
          frequency?: string | null
          id?: string
          is_recurring?: boolean | null
          late_notes?: string | null
          late_notes_timestamp?: string | null
          meal_time?: string[] | null
          medication_name: string
          notes?: string | null
          refused?: boolean
          refused_at?: string | null
          refused_by?: string | null
          scheduled_time?: string | null
          season?: string | null
          updated_at?: string | null
        }
        Update: {
          administered?: boolean | null
          administered_at?: string | null
          administered_by?: string | null
          alert_sent?: boolean | null
          child_id?: string | null
          company_id?: string | null
          created_at?: string | null
          date?: string
          days_of_week?: string[] | null
          dosage?: string | null
          end_date?: string | null
          frequency?: string | null
          id?: string
          is_recurring?: boolean | null
          late_notes?: string | null
          late_notes_timestamp?: string | null
          meal_time?: string[] | null
          medication_name?: string
          notes?: string | null
          refused?: boolean
          refused_at?: string | null
          refused_by?: string | null
          scheduled_time?: string | null
          season?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "medication_logs_administered_by_fkey"
            columns: ["administered_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medication_logs_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medication_logs_refused_by_fkey"
            columns: ["refused_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medication_logs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_items: {
        Row: {
          allergens: string | null
          company_id: string | null
          created_at: string | null
          date: string
          id: string
          items: string
          meal_type: string
          season: string | null
          division_ids: string[] | null
        }
        Insert: {
          allergens?: string | null
          company_id?: string | null
          created_at?: string | null
          date: string
          id?: string
          items: string
          meal_type: string
          season?: string | null
          division_ids?: string[] | null
        }
        Update: {
          allergens?: string | null
          company_id?: string | null
          created_at?: string | null
          date?: string
          id?: string
          items?: string
          meal_type?: string
          season?: string | null
          division_ids?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "menu_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      message_group_members: {
        Row: {
          group_id: string
          id: string
          joined_at: string
          user_id: string
        }
        Insert: {
          group_id: string
          id?: string
          joined_at?: string
          user_id: string
        }
        Update: {
          group_id?: string
          id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "message_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      message_groups: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_groups_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          audience_key: string | null
          child_id: string | null
          company_id: string | null
          content: string
          created_at: string | null
          division_id: string | null
          family_id: string | null
          group_id: string | null
          id: string
          media_file_name: string | null
          media_mime: string | null
          media_storage_path: string | null
          message_kind: string
          notification_type: string | null
          parent_message_id: string | null
          read: boolean | null
          read_at: string | null
          recipient_id: string | null
          sender_display_name: string | null
          sender_id: string | null
          subject: string
          thread_kind: string | null
        }
        Insert: {
          audience_key?: string | null
          child_id?: string | null
          company_id?: string | null
          content: string
          created_at?: string | null
          division_id?: string | null
          family_id?: string | null
          group_id?: string | null
          id?: string
          media_file_name?: string | null
          media_mime?: string | null
          media_storage_path?: string | null
          message_kind?: string
          notification_type?: string | null
          parent_message_id?: string | null
          read?: boolean | null
          read_at?: string | null
          recipient_id?: string | null
          sender_display_name?: string | null
          sender_id?: string | null
          subject: string
          thread_kind?: string | null
        }
        Update: {
          audience_key?: string | null
          child_id?: string | null
          company_id?: string | null
          content?: string
          created_at?: string | null
          division_id?: string | null
          family_id?: string | null
          group_id?: string | null
          id?: string
          media_file_name?: string | null
          media_mime?: string | null
          media_storage_path?: string | null
          message_kind?: string
          notification_type?: string | null
          parent_message_id?: string | null
          read?: boolean | null
          read_at?: string | null
          recipient_id?: string | null
          sender_display_name?: string | null
          sender_id?: string | null
          subject?: string
          thread_kind?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "message_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_parent_message_id_fkey"
            columns: ["parent_message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_logs: {
        Row: {
          created_at: string | null
          event_id: string | null
          event_type: string
          id: string
          notification_version: number | null
          recipient_count: number
          sent_at: string | null
          trip_id: string | null
        }
        Insert: {
          created_at?: string | null
          event_id?: string | null
          event_type: string
          id?: string
          notification_version?: number | null
          recipient_count: number
          sent_at?: string | null
          trip_id?: string | null
        }
        Update: {
          created_at?: string | null
          event_id?: string | null
          event_type?: string
          id?: string
          notification_version?: number | null
          recipient_count?: number
          sent_at?: string | null
          trip_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notification_logs_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "sports_calendar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_logs_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      owl_pay_daily_scans: {
        Row: {
          child_id: string
          company_id: string
          created_at: string | null
          id: string
          scan_date: string
        }
        Insert: {
          child_id: string
          company_id: string
          created_at?: string | null
          id?: string
          scan_date?: string
        }
        Update: {
          child_id?: string
          company_id?: string
          created_at?: string | null
          id?: string
          scan_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "owl_pay_daily_scans_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "owl_pay_daily_scans_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      owl_pay_email_config: {
        Row: {
          company_id: string
          created_at: string | null
          id: string
          low_balance_alerts_enabled: boolean
          low_balance_recipient_email: string | null
          low_balance_threshold: number
          staff_purchase_reports_enabled: boolean
          staff_report_frequency: string
          staff_report_recipient_email: string | null
          updated_at: string | null
        }
        Insert: {
          company_id: string
          created_at?: string | null
          id?: string
          low_balance_alerts_enabled?: boolean
          low_balance_recipient_email?: string | null
          low_balance_threshold?: number
          staff_purchase_reports_enabled?: boolean
          staff_report_frequency?: string
          staff_report_recipient_email?: string | null
          updated_at?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string | null
          id?: string
          low_balance_alerts_enabled?: boolean
          low_balance_recipient_email?: string | null
          low_balance_threshold?: number
          staff_purchase_reports_enabled?: boolean
          staff_report_frequency?: string
          staff_report_recipient_email?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "owl_pay_email_config_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      owl_pay_items: {
        Row: {
          active: boolean
          category: string
          company_id: string
          created_at: string | null
          id: string
          name: string
          price: number
          updated_at: string | null
        }
        Insert: {
          active?: boolean
          category?: string
          company_id: string
          created_at?: string | null
          id?: string
          name: string
          price?: number
          updated_at?: string | null
        }
        Update: {
          active?: boolean
          category?: string
          company_id?: string
          created_at?: string | null
          id?: string
          name?: string
          price?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "owl_pay_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      owl_pay_transactions: {
        Row: {
          amount: number
          child_id: string | null
          company_id: string
          created_at: string | null
          created_by: string | null
          id: string
          is_free: boolean
          item_id: string | null
          notes: string | null
          transaction_type: string
        }
        Insert: {
          amount?: number
          child_id?: string | null
          company_id: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_free?: boolean
          item_id?: string | null
          notes?: string | null
          transaction_type?: string
        }
        Update: {
          amount?: number
          child_id?: string | null
          company_id?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_free?: boolean
          item_id?: string | null
          notes?: string | null
          transaction_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "owl_pay_transactions_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "owl_pay_transactions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "owl_pay_transactions_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "owl_pay_items"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          approval_requested_at: string | null
          approved: boolean | null
          company_id: string | null
          created_at: string | null
          email: string | null
          full_name: string | null
          id: string
          role: string | null
          updated_at: string | null
        }
        Insert: {
          approval_requested_at?: string | null
          approved?: boolean | null
          company_id?: string | null
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          role?: string | null
          updated_at?: string | null
        }
        Update: {
          approval_requested_at?: string | null
          approved?: boolean | null
          company_id?: string | null
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          role?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      rainy_day_documents: {
        Row: {
          company_id: string
          created_at: string | null
          date: string
          file_name: string
          file_url: string
          id: string
          season: string
          updated_at: string | null
          uploaded_by: string | null
        }
        Insert: {
          company_id: string
          created_at?: string | null
          date: string
          file_name: string
          file_url: string
          id?: string
          season?: string
          updated_at?: string | null
          uploaded_by?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string | null
          date?: string
          file_name?: string
          file_url?: string
          id?: string
          season?: string
          updated_at?: string | null
          uploaded_by?: string | null
        }
        Relationships: []
      }
      rainy_day_schedule: {
        Row: {
          activity_type: string
          capacity: number | null
          company_id: string | null
          created_at: string | null
          date: string
          id: string
          location: string | null
          name: string
          notes: string | null
          season: string | null
          status: string | null
          supervisor: string | null
          time: string | null
        }
        Insert: {
          activity_type: string
          capacity?: number | null
          company_id?: string | null
          created_at?: string | null
          date: string
          id?: string
          location?: string | null
          name: string
          notes?: string | null
          season?: string | null
          status?: string | null
          supervisor?: string | null
          time?: string | null
        }
        Update: {
          activity_type?: string
          capacity?: number | null
          company_id?: string | null
          created_at?: string | null
          date?: string
          id?: string
          location?: string | null
          name?: string
          notes?: string | null
          season?: string | null
          status?: string | null
          supervisor?: string | null
          time?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rainy_day_schedule_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          can_access: boolean | null
          company_id: string
          created_at: string | null
          id: string
          menu_item: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Insert: {
          can_access?: boolean | null
          company_id: string
          created_at?: string | null
          id?: string
          menu_item: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          can_access?: boolean | null
          company_id?: string
          created_at?: string | null
          id?: string
          menu_item?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      roster_template_children: {
        Row: {
          child_id: string | null
          company_id: string | null
          created_at: string | null
          id: string
          template_id: string | null
        }
        Insert: {
          child_id?: string | null
          company_id?: string | null
          created_at?: string | null
          id?: string
          template_id?: string | null
        }
        Update: {
          child_id?: string | null
          company_id?: string | null
          created_at?: string | null
          id?: string
          template_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "roster_template_children_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roster_template_children_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roster_template_children_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "roster_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      roster_templates: {
        Row: {
          company_id: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          name: string
          updated_at: string | null
        }
        Insert: {
          company_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          name: string
          updated_at?: string | null
        }
        Update: {
          company_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          name?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "roster_templates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_conflicts: {
        Row: {
          company_id: string
          conflict_type: string
          created_at: string | null
          detected_at: string | null
          entity_id: string
          entity_name: string
          entity_type: string
          event1_date: string
          event1_id: string
          event1_name: string
          event1_time: string | null
          event1_type: string
          event2_date: string
          event2_id: string
          event2_name: string
          event2_time: string | null
          event2_type: string
          id: string
          override_reason: string | null
          resolved: boolean | null
          resolved_at: string | null
          resolved_by: string | null
          season: string | null
        }
        Insert: {
          company_id: string
          conflict_type: string
          created_at?: string | null
          detected_at?: string | null
          entity_id: string
          entity_name: string
          entity_type: string
          event1_date: string
          event1_id: string
          event1_name: string
          event1_time?: string | null
          event1_type: string
          event2_date: string
          event2_id: string
          event2_name: string
          event2_time?: string | null
          event2_type: string
          id?: string
          override_reason?: string | null
          resolved?: boolean | null
          resolved_at?: string | null
          resolved_by?: string | null
          season?: string | null
        }
        Update: {
          company_id?: string
          conflict_type?: string
          created_at?: string | null
          detected_at?: string | null
          entity_id?: string
          entity_name?: string
          entity_type?: string
          event1_date?: string
          event1_id?: string
          event1_name?: string
          event1_time?: string | null
          event1_type?: string
          event2_date?: string
          event2_id?: string
          event2_name?: string
          event2_time?: string | null
          event2_type?: string
          id?: string
          override_reason?: string | null
          resolved?: boolean | null
          resolved_at?: string | null
          resolved_by?: string | null
          season?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "schedule_conflicts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_conflicts_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_notifications: {
        Row: {
          company_id: string
          created_at: string | null
          email_type: string
          error_message: string | null
          event_data: Json | null
          event_date: string
          event_id: string | null
          event_time: string | null
          id: string
          recipient_count: number | null
          send_at: string
          sent: boolean | null
          sent_at: string | null
          timing_type: string
        }
        Insert: {
          company_id: string
          created_at?: string | null
          email_type: string
          error_message?: string | null
          event_data?: Json | null
          event_date: string
          event_id?: string | null
          event_time?: string | null
          id?: string
          recipient_count?: number | null
          send_at: string
          sent?: boolean | null
          sent_at?: string | null
          timing_type: string
        }
        Update: {
          company_id?: string
          created_at?: string | null
          email_type?: string
          error_message?: string | null
          event_data?: Json | null
          event_date?: string
          event_id?: string | null
          event_time?: string | null
          id?: string
          recipient_count?: number | null
          send_at?: string
          sent?: boolean | null
          sent_at?: string | null
          timing_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_notifications_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      special_events_activities: {
        Row: {
          chaperone: string | null
          company_id: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          division_id: string | null
          emoji: string | null
          end_time: string | null
          event_date: string
          event_type: string
          file_name: string | null
          file_url: string | null
          id: string
          location: string | null
          season: string | null
          start_time: string | null
          sub_category: string | null
          time_slot: string
          title: string
        }
        Insert: {
          chaperone?: string | null
          company_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          division_id?: string | null
          emoji?: string | null
          end_time?: string | null
          event_date: string
          event_type: string
          file_name?: string | null
          file_url?: string | null
          id?: string
          location?: string | null
          season?: string | null
          start_time?: string | null
          sub_category?: string | null
          time_slot: string
          title: string
        }
        Update: {
          chaperone?: string | null
          company_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          division_id?: string | null
          emoji?: string | null
          end_time?: string | null
          event_date?: string
          event_type?: string
          file_name?: string | null
          file_url?: string | null
          id?: string
          location?: string | null
          season?: string | null
          start_time?: string | null
          sub_category?: string | null
          time_slot?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_schedule_division_id_fkey"
            columns: ["division_id"]
            isOneToOne: false
            referencedRelation: "divisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "special_events_activities_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      special_events_divisions: {
        Row: {
          company_id: string
          created_at: string | null
          division_id: string
          event_id: string
          id: string
        }
        Insert: {
          company_id: string
          created_at?: string | null
          division_id: string
          event_id: string
          id?: string
        }
        Update: {
          company_id?: string
          created_at?: string | null
          division_id?: string
          event_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "special_events_divisions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "special_events_divisions_division_id_fkey"
            columns: ["division_id"]
            isOneToOne: false
            referencedRelation: "divisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "special_events_divisions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "special_events_activities"
            referencedColumns: ["id"]
          },
        ]
      }
      special_meals: {
        Row: {
          allergens: string | null
          company_id: string | null
          created_at: string | null
          date: string
          id: string
          items: string
          meal_type: string
          season: string | null
        }
        Insert: {
          allergens?: string | null
          company_id?: string | null
          created_at?: string | null
          date: string
          id?: string
          items: string
          meal_type: string
          season?: string | null
        }
        Update: {
          allergens?: string | null
          company_id?: string | null
          created_at?: string | null
          date?: string
          id?: string
          items?: string
          meal_type?: string
          season?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "special_meals_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      specialist_sport_assignments: {
        Row: {
          company_id: string
          created_at: string | null
          id: string
          sport: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          company_id: string
          created_at?: string | null
          id?: string
          sport: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string | null
          id?: string
          sport?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "specialist_sport_assignments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      sports_academy: {
        Row: {
          child_id: string
          company_id: string | null
          created_at: string | null
          end_date: string | null
          id: string
          instructor: string | null
          notes: string | null
          schedule_periods: string[] | null
          season: string | null
          sport_name: string
          start_date: string | null
          updated_at: string | null
          weekdays: string[] | null
        }
        Insert: {
          child_id: string
          company_id?: string | null
          created_at?: string | null
          end_date?: string | null
          id?: string
          instructor?: string | null
          notes?: string | null
          schedule_periods?: string[] | null
          season?: string | null
          sport_name: string
          start_date?: string | null
          updated_at?: string | null
          weekdays?: string[] | null
        }
        Update: {
          child_id?: string
          company_id?: string | null
          created_at?: string | null
          end_date?: string | null
          id?: string
          instructor?: string | null
          notes?: string | null
          schedule_periods?: string[] | null
          season?: string | null
          sport_name?: string
          start_date?: string | null
          updated_at?: string | null
          weekdays?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "sports_academy_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sports_academy_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      sports_calendar: {
        Row: {
          company_id: string | null
          created_at: string | null
          created_by: string | null
          custom_sport_type: string | null
          depart_time: string | null
          description: string | null
          division_id: string | null
          division_provides_coach: boolean | null
          division_provides_ref: boolean | null
          emoji: string | null
          event_date: string
          event_type: string | null
          home_away: string | null
          id: string
          location: string | null
          meal_notes: string | null
          meal_options: string[] | null
          opponent: string | null
          season: string | null
          sport_type: string
          start_time_field: string | null
          team: string | null
          time: string | null
          title: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string | null
          created_by?: string | null
          custom_sport_type?: string | null
          depart_time?: string | null
          description?: string | null
          division_id?: string | null
          division_provides_coach?: boolean | null
          division_provides_ref?: boolean | null
          emoji?: string | null
          event_date: string
          event_type?: string | null
          home_away?: string | null
          id?: string
          location?: string | null
          meal_notes?: string | null
          meal_options?: string[] | null
          opponent?: string | null
          season?: string | null
          sport_type: string
          start_time_field?: string | null
          team?: string | null
          time?: string | null
          title: string
        }
        Update: {
          company_id?: string | null
          created_at?: string | null
          created_by?: string | null
          custom_sport_type?: string | null
          depart_time?: string | null
          description?: string | null
          division_id?: string | null
          division_provides_coach?: boolean | null
          division_provides_ref?: boolean | null
          emoji?: string | null
          event_date?: string
          event_type?: string | null
          home_away?: string | null
          id?: string
          location?: string | null
          meal_notes?: string | null
          meal_options?: string[] | null
          opponent?: string | null
          season?: string | null
          sport_type?: string
          start_time_field?: string | null
          team?: string | null
          time?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "sports_calendar_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sports_calendar_division_id_fkey"
            columns: ["division_id"]
            isOneToOne: false
            referencedRelation: "divisions"
            referencedColumns: ["id"]
          },
        ]
      }
      sports_calendar_divisions: {
        Row: {
          company_id: string | null
          created_at: string | null
          division_id: string
          id: string
          sports_event_id: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string | null
          division_id: string
          id?: string
          sports_event_id: string
        }
        Update: {
          company_id?: string | null
          created_at?: string | null
          division_id?: string
          id?: string
          sports_event_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sports_calendar_divisions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sports_calendar_divisions_division_id_fkey"
            columns: ["division_id"]
            isOneToOne: false
            referencedRelation: "divisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sports_calendar_divisions_sports_event_id_fkey"
            columns: ["sports_event_id"]
            isOneToOne: false
            referencedRelation: "sports_calendar"
            referencedColumns: ["id"]
          },
        ]
      }
      sports_event_roster: {
        Row: {
          child_id: string
          company_id: string | null
          confirmed: boolean | null
          created_at: string | null
          event_id: string
          id: string
        }
        Insert: {
          child_id: string
          company_id?: string | null
          confirmed?: boolean | null
          created_at?: string | null
          event_id: string
          id?: string
        }
        Update: {
          child_id?: string
          company_id?: string | null
          confirmed?: boolean | null
          created_at?: string | null
          event_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sports_event_roster_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sports_event_roster_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sports_event_roster_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "sports_calendar"
            referencedColumns: ["id"]
          },
        ]
      }
      sports_event_staff: {
        Row: {
          company_id: string | null
          created_at: string | null
          event_id: string | null
          id: string
          role: string
          staff_id: string | null
        }
        Insert: {
          company_id?: string | null
          created_at?: string | null
          event_id?: string | null
          id?: string
          role: string
          staff_id?: string | null
        }
        Update: {
          company_id?: string | null
          created_at?: string | null
          event_id?: string | null
          id?: string
          role?: string
          staff_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sports_event_staff_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sports_event_staff_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "sports_calendar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sports_event_staff_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      staff: {
        Row: {
          allergies: string | null
          company_id: string | null
          created_at: string | null
          date_of_birth: string | null
          department: string | null
          division_id: string | null
          email: string | null
          gender: string | null
          hire_date: string | null
          id: string
          leader_id: string | null
          name: string
          person_id: string | null
          phone: string | null
          photo_url: string | null
          rfid: string | null
          role: string
          season: string | null
          session: string | null
          sort_order: number | null
          specialty_sports: string[] | null
          staff_type: string | null
          status: string | null
          tshirt_size: string | null
          updated_at: string | null
        }
        Insert: {
          allergies?: string | null
          company_id?: string | null
          created_at?: string | null
          date_of_birth?: string | null
          department?: string | null
          division_id?: string | null
          email?: string | null
          gender?: string | null
          hire_date?: string | null
          id?: string
          leader_id?: string | null
          name: string
          person_id?: string | null
          phone?: string | null
          photo_url?: string | null
          rfid?: string | null
          role: string
          season?: string | null
          session?: string | null
          sort_order?: number | null
          specialty_sports?: string[] | null
          staff_type?: string | null
          status?: string | null
          tshirt_size?: string | null
          updated_at?: string | null
        }
        Update: {
          allergies?: string | null
          company_id?: string | null
          created_at?: string | null
          date_of_birth?: string | null
          department?: string | null
          division_id?: string | null
          email?: string | null
          gender?: string | null
          hire_date?: string | null
          id?: string
          leader_id?: string | null
          name?: string
          person_id?: string | null
          phone?: string | null
          photo_url?: string | null
          rfid?: string | null
          role?: string
          season?: string | null
          session?: string | null
          sort_order?: number | null
          specialty_sports?: string[] | null
          staff_type?: string | null
          status?: string | null
          tshirt_size?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_division_id_fkey"
            columns: ["division_id"]
            isOneToOne: false
            referencedRelation: "divisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_leader_id_fkey"
            columns: ["leader_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_days_off: {
        Row: {
          checked_in: boolean | null
          checked_in_at: string | null
          checked_in_by: string | null
          checked_out: boolean | null
          checked_out_at: string | null
          checked_out_by: string | null
          company_id: string
          created_at: string | null
          created_by: string | null
          date: string
          id: string
          is_day_off: boolean | null
          is_night_off: boolean | null
          is_sleeping_out: boolean | null
          late_override: boolean | null
          late_override_approved_at: string | null
          late_override_approved_by: string | null
          late_override_reason: string | null
          notes: string | null
          season: string | null
          staff_id: string
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          checked_in?: boolean | null
          checked_in_at?: string | null
          checked_in_by?: string | null
          checked_out?: boolean | null
          checked_out_at?: string | null
          checked_out_by?: string | null
          company_id: string
          created_at?: string | null
          created_by?: string | null
          date: string
          id?: string
          is_day_off?: boolean | null
          is_night_off?: boolean | null
          is_sleeping_out?: boolean | null
          late_override?: boolean | null
          late_override_approved_at?: string | null
          late_override_approved_by?: string | null
          late_override_reason?: string | null
          notes?: string | null
          season?: string | null
          staff_id: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          checked_in?: boolean | null
          checked_in_at?: string | null
          checked_in_by?: string | null
          checked_out?: boolean | null
          checked_out_at?: string | null
          checked_out_by?: string | null
          company_id?: string
          created_at?: string | null
          created_by?: string | null
          date?: string
          id?: string
          is_day_off?: boolean | null
          is_night_off?: boolean | null
          is_sleeping_out?: boolean | null
          late_override?: boolean | null
          late_override_approved_at?: string | null
          late_override_approved_by?: string | null
          late_override_reason?: string | null
          notes?: string | null
          season?: string | null
          staff_id?: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_days_off_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_days_off_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_evaluations: {
        Row: {
          category: string | null
          comments: string | null
          company_id: string | null
          created_at: string | null
          date: string
          evaluation_round: number | null
          evaluator: string | null
          id: string
          rating: number | null
          season: string | null
          staff_id: string | null
          supervisor_id: string | null
        }
        Insert: {
          category?: string | null
          comments?: string | null
          company_id?: string | null
          created_at?: string | null
          date: string
          evaluation_round?: number | null
          evaluator?: string | null
          id?: string
          rating?: number | null
          season?: string | null
          staff_id?: string | null
          supervisor_id?: string | null
        }
        Update: {
          category?: string | null
          comments?: string | null
          company_id?: string | null
          created_at?: string | null
          date?: string
          evaluation_round?: number | null
          evaluator?: string | null
          id?: string
          rating?: number | null
          season?: string | null
          staff_id?: string | null
          supervisor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_evaluations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_evaluations_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_evaluations_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_leader_assignments: {
        Row: {
          company_id: string
          created_at: string
          id: string
          leader_id: string
          season: string
          staff_id: string
        }
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          leader_id: string
          season: string
          staff_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          leader_id?: string
          season?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_leader_assignments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_leader_assignments_leader_id_fkey"
            columns: ["leader_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_leader_assignments_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_notes: {
        Row: {
          company_id: string
          created_at: string | null
          created_by: string | null
          id: string
          note: string
          season: string | null
          staff_id: string
        }
        Insert: {
          company_id: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          note: string
          season?: string | null
          staff_id: string
        }
        Update: {
          company_id?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          note?: string
          season?: string | null
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_staff"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_jobs: {
        Row: {
          company_id: string | null
          completed_at: string | null
          created_at: string | null
          entity_type: string
          error_message: string | null
          id: string
          progress: Json | null
          started_at: string | null
          status: string
          total_counts: Json | null
          updated_at: string | null
        }
        Insert: {
          company_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          entity_type?: string
          error_message?: string | null
          id?: string
          progress?: Json | null
          started_at?: string | null
          status?: string
          total_counts?: Json | null
          updated_at?: string | null
        }
        Update: {
          company_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          entity_type?: string
          error_message?: string | null
          id?: string
          progress?: Json | null
          started_at?: string | null
          status?: string
          total_counts?: Json | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sync_jobs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_attachments: {
        Row: {
          company_id: string
          created_at: string
          file_name: string
          file_type: string | null
          file_url: string
          id: string
          trip_id: string
          uploaded_by: string | null
        }
        Insert: {
          company_id: string
          created_at?: string
          file_name: string
          file_type?: string | null
          file_url: string
          id?: string
          trip_id: string
          uploaded_by?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          file_name?: string
          file_type?: string | null
          file_url?: string
          id?: string
          trip_id?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trip_attachments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_attachments_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_attendees: {
        Row: {
          child_id: string
          company_id: string | null
          confirmed: boolean | null
          created_at: string | null
          id: string
          trip_id: string
        }
        Insert: {
          child_id: string
          company_id?: string | null
          confirmed?: boolean | null
          created_at?: string | null
          id?: string
          trip_id: string
        }
        Update: {
          child_id?: string
          company_id?: string | null
          confirmed?: boolean | null
          created_at?: string | null
          id?: string
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_attendees_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_attendees_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trip_attendees_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trips: {
        Row: {
          capacity: number | null
          chaperone: string | null
          company_id: string | null
          created_at: string | null
          date: string
          departure_time: string | null
          destination: string | null
          driver: string | null
          end_date: string | null
          event_length: string | null
          event_type: string | null
          id: string
          is_multi_day: boolean | null
          meal: string | null
          name: string
          return_time: string | null
          season: string | null
          sports_event_id: string | null
          status: string | null
          transportation_type: string | null
          type: string
        }
        Insert: {
          capacity?: number | null
          chaperone?: string | null
          company_id?: string | null
          created_at?: string | null
          date: string
          departure_time?: string | null
          destination?: string | null
          driver?: string | null
          end_date?: string | null
          event_length?: string | null
          event_type?: string | null
          id?: string
          is_multi_day?: boolean | null
          meal?: string | null
          name: string
          return_time?: string | null
          season?: string | null
          sports_event_id?: string | null
          status?: string | null
          transportation_type?: string | null
          type: string
        }
        Update: {
          capacity?: number | null
          chaperone?: string | null
          company_id?: string | null
          created_at?: string | null
          date?: string
          departure_time?: string | null
          destination?: string | null
          driver?: string | null
          end_date?: string | null
          event_length?: string | null
          event_type?: string | null
          id?: string
          is_multi_day?: boolean | null
          meal?: string | null
          name?: string
          return_time?: string | null
          season?: string | null
          sports_event_id?: string | null
          status?: string | null
          transportation_type?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "trips_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trips_sports_event_id_fkey"
            columns: ["sports_event_id"]
            isOneToOne: false
            referencedRelation: "sports_calendar"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_boards: {
        Row: {
          company_id: string
          season: string
          data: Json
          updated_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          company_id: string
          season?: string
          data?: Json
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          season?: string
          data?: Json
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "transport_boards_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      tutoring_therapy: {
        Row: {
          child_id: string
          company_id: string | null
          created_at: string | null
          end_date: string | null
          id: string
          instructor: string | null
          notes: string | null
          schedule_periods: string[] | null
          season: string | null
          service_type: string
          start_date: string | null
          updated_at: string | null
          weekdays: string[] | null
        }
        Insert: {
          child_id: string
          company_id?: string | null
          created_at?: string | null
          end_date?: string | null
          id?: string
          instructor?: string | null
          notes?: string | null
          schedule_periods?: string[] | null
          season?: string | null
          service_type: string
          start_date?: string | null
          updated_at?: string | null
          weekdays?: string[] | null
        }
        Update: {
          child_id?: string
          company_id?: string | null
          created_at?: string | null
          end_date?: string | null
          id?: string
          instructor?: string | null
          notes?: string | null
          schedule_periods?: string[] | null
          season?: string | null
          service_type?: string
          start_date?: string | null
          updated_at?: string | null
          weekdays?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "tutoring_therapy_child_id_fkey"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tutoring_therapy_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notification_preferences: {
        Row: {
          company_id: string
          created_at: string | null
          delivery_methods: Json | null
          enabled: boolean | null
          id: string
          notification_type: string
          timing_options: Json | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          company_id: string
          created_at?: string | null
          delivery_methods?: Json | null
          enabled?: boolean | null
          id?: string
          notification_type: string
          timing_options?: Json | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string | null
          delivery_methods?: Json | null
          enabled?: boolean | null
          id?: string
          notification_type?: string
          timing_options?: Json | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_notification_preferences_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          company_id: string
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          company_id: string
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_tags: {
        Row: {
          company_id: string
          created_at: string | null
          created_by: string | null
          id: string
          tag: Database["public"]["Enums"]["tag_type"]
          user_id: string
        }
        Insert: {
          company_id: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          tag: Database["public"]["Enums"]["tag_type"]
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          tag?: Database["public"]["Enums"]["tag_type"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_tags_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      link_family_children_by_guardian_email: {
        Args: { _family_id: string }
        Returns: number
      }
      register_parent_account: {
        Args: {
          _company_id: string
          _family_name: string
          _primary_contact_name?: string | null
          _phone?: string | null
        }
        Returns: string
      }
      lookup_parent_camp_by_email: {
        Args: { _email: string }
        Returns: {
          company_id: string
          slug: string
          name: string
          theme_color: string | null
        }[]
      }
      parent_camp_for_my_email: {
        Args: Record<PropertyKey, never>
        Returns: { company_id: string; slug: string }[]
      }
      can_access_child: { Args: { _child_id: string }; Returns: boolean }
      can_access_page: {
        Args: { _page_name: string; _user_id: string }
        Returns: boolean
      }
      decrypt_secret: { Args: { encrypted: string }; Returns: string }
      encrypt_secret: { Args: { secret: string }; Returns: string }
      get_user_company: { Args: { _user_id: string }; Returns: string }
      get_user_divisions: { Args: { _user_id: string }; Returns: string[] }
      get_user_group_ids: { Args: { _user_id: string }; Returns: string[] }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_camper_balance: {
        Args: { _amount: number; _child_id: string }
        Returns: number
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_division_leader: {
        Args: { _division_id: string; _user_id: string }
        Returns: boolean
      }
      is_group_creator: {
        Args: { _group_id: string; _user_id: string }
        Returns: boolean
      }
      is_specialist: { Args: { _user_id: string }; Returns: boolean }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      list_health_center_admission_notes: {
        Args: {
          _admission_ids?: string[] | null
          _company_id: string
          _season?: string | null
        }
        Returns: {
          id: string
          admission_id: string
          child_id: string | null
          staff_id: string | null
          season: string | null
          note: string
          created_at: string
          updated_at: string | null
        }[]
      }
      set_current_company: { Args: { company_id: string }; Returns: undefined }
      trigger_campminder_sync: { Args: never; Returns: undefined }
    }
    Enums: {
      app_role:
        | "admin"
        | "staff"
        | "viewer"
        | "division_leader"
        | "specialist"
        | "super_admin"
        | "health_center"
      tag_type:
        | "nurse"
        | "transportation"
        | "food_service"
        | "specialist"
        | "division_leader"
        | "director"
        | "general_staff"
        | "admin_staff"
        | "head_of_girls_side"
        | "head_of_boys_side"
        | "wsi"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: [
        "admin",
        "staff",
        "viewer",
        "division_leader",
        "specialist",
        "super_admin",
        "health_center",
      ],
      tag_type: [
        "nurse",
        "transportation",
        "food_service",
        "specialist",
        "division_leader",
        "director",
        "general_staff",
        "admin_staff",
        "head_of_girls_side",
        "head_of_boys_side",
        "wsi",
      ],
    },
  },
} as const

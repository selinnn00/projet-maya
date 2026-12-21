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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      cat: {
        Row: {
          allergies: string | null
          birth_date: string | null
          breed: string | null
          created_at: string
          id: string
          illustration_url: string | null
          microchipped: boolean | null
          name: string
          neutered: boolean | null
          owner_id: string
          vet_address: string | null
          vet_name: string | null
          vet_phone: string | null
        }
        ComputedFields: never
        Insert: {
          allergies?: string | null
          birth_date?: string | null
          breed?: string | null
          created_at?: string
          id?: string
          illustration_url?: string | null
          microchipped?: boolean | null
          name: string
          neutered?: boolean | null
          owner_id: string
          vet_address?: string | null
          vet_name?: string | null
          vet_phone?: string | null
        }
        Update: {
          allergies?: string | null
          birth_date?: string | null
          breed?: string | null
          created_at?: string
          id?: string
          illustration_url?: string | null
          microchipped?: boolean | null
          name?: string
          neutered?: boolean | null
          owner_id?: string
          vet_address?: string | null
          vet_name?: string | null
          vet_phone?: string | null
        }
        Relationships: []
      }
      event: {
        Row: {
          author_id: string | null
          cat_id: string
          id: string
          meal_schedule_id: string | null
          next_date: string | null
          note: string | null
          occurred_at: string
          purpose: string | null
          title: string | null
          type: string
          value: number | null
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          cat_id: string
          id?: string
          meal_schedule_id?: string | null
          next_date?: string | null
          note?: string | null
          occurred_at?: string
          purpose?: string | null
          title?: string | null
          type: string
          value?: number | null
        }
        Update: {
          author_id?: string | null
          cat_id?: string
          id?: string
          meal_schedule_id?: string | null
          next_date?: string | null
          note?: string | null
          occurred_at?: string
          purpose?: string | null
          title?: string | null
          type?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "event_cat_id_fkey"
            columns: ["cat_id"]
            isOneToOne: false
            referencedRelation: "cat"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_meal_schedule_id_fkey"
            columns: ["meal_schedule_id"]
            isOneToOne: false
            referencedRelation: "meal_schedule"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_schedule: {
        Row: {
          active: boolean
          id: string
          product_id: string
          quantity: number
          time_of_day: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          id?: string
          product_id: string
          quantity: number
          time_of_day: string
        }
        Update: {
          active?: boolean
          id?: string
          product_id?: string
          quantity?: number
          time_of_day?: string
        }
        Relationships: [
          {
            foreignKeyName: "meal_schedule_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product"
            referencedColumns: ["id"]
          },
        ]
      }
      member: {
        Row: {
          added_at: string
          cat_id: string
          first_name: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          cat_id: string
          first_name?: string | null
          user_id: string
        }
        Update: {
          added_at?: string
          cat_id?: string
          first_name?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_cat_id_fkey"
            columns: ["cat_id"]
            isOneToOne: false
            referencedRelation: "cat"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_log: {
        Row: {
          cat_id: string
          for_date: string
          id: string
          kind: string
          ref_id: string
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          cat_id: string
          for_date: string
          id?: string
          kind: string
          ref_id: string
          sent_at?: string
        }
        Update: {
          cat_id?: string
          for_date?: string
          id?: string
          kind?: string
          ref_id?: string
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_log_cat_id_fkey"
            columns: ["cat_id"]
            isOneToOne: false
            referencedRelation: "cat"
            referencedColumns: ["id"]
          },
        ]
      }
      product: {
        Row: {
          cat_id: string
          category: string
          id: string
          name: string
          package_size: number
          unit: string
        }
        ComputedFields: never
        Insert: {
          cat_id: string
          category: string
          id?: string
          name: string
          package_size: number
          unit: string
        }
        Update: {
          cat_id?: string
          category?: string
          id?: string
          name?: string
          package_size?: number
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_cat_id_fkey"
            columns: ["cat_id"]
            isOneToOne: false
            referencedRelation: "cat"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscription: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id?: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      shopping_item: {
        Row: {
          auto_added: boolean
          cat_id: string
          created_at: string
          id: string
          label: string
          product_id: string | null
          purchased: boolean
          purchased_at: string | null
          purchased_by: string | null
        }
        ComputedFields: never
        Insert: {
          auto_added?: boolean
          cat_id: string
          created_at?: string
          id?: string
          label: string
          product_id?: string | null
          purchased?: boolean
          purchased_at?: string | null
          purchased_by?: string | null
        }
        Update: {
          auto_added?: boolean
          cat_id?: string
          created_at?: string
          id?: string
          label?: string
          product_id?: string | null
          purchased?: boolean
          purchased_at?: string | null
          purchased_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shopping_item_cat_id_fkey"
            columns: ["cat_id"]
            isOneToOne: false
            referencedRelation: "cat"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_item_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movement: {
        Row: {
          author_id: string | null
          created_at: string
          id: string
          occurred_on: string
          opened_on: string | null
          product_id: string
          quantity: number
          type: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          created_at?: string
          id?: string
          occurred_on?: string
          opened_on?: string | null
          product_id: string
          quantity: number
          type: string
        }
        Update: {
          author_id?: string | null
          created_at?: string
          id?: string
          occurred_on?: string
          opened_on?: string | null
          product_id?: string
          quantity?: number
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movement_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "product"
            referencedColumns: ["id"]
          },
        ]
      }
      treatment: {
        Row: {
          cat_id: string
          dose: string
          end_date: string
          id: string
          medication: string
          note: string | null
          schedule: string
          start_date: string
        }
        ComputedFields: never
        Insert: {
          cat_id: string
          dose: string
          end_date: string
          id?: string
          medication: string
          note?: string | null
          schedule: string
          start_date: string
        }
        Update: {
          cat_id?: string
          dose?: string
          end_date?: string
          id?: string
          medication?: string
          note?: string | null
          schedule?: string
          start_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "treatment_cat_id_fkey"
            columns: ["cat_id"]
            isOneToOne: false
            referencedRelation: "cat"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const

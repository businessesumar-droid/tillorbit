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
    PostgrestVersion: "17.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string
          after: Json | null
          before: Json | null
          created_at: string
          entity: string
          entity_id: string | null
          id: string
          store_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity: string
          entity_id?: string | null
          id?: string
          store_id: string
          user_id?: string | null
        }
        Update: {
          action?: string
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity?: string
          entity_id?: string | null
          id?: string
          store_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_movements: {
        Row: {
          amount: number
          approved_by: string | null
          created_at: string
          created_by: string | null
          id: string
          reason: string
          session_id: string
          store_id: string
          type: Database["public"]["Enums"]["cash_movement_type"]
        }
        ComputedFields: never
        Insert: {
          amount: number
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          reason: string
          session_id: string
          store_id: string
          type: Database["public"]["Enums"]["cash_movement_type"]
        }
        Update: {
          amount?: number
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          reason?: string
          session_id?: string
          store_id?: string
          type?: Database["public"]["Enums"]["cash_movement_type"]
        }
        Relationships: [
          {
            foreignKeyName: "cash_movements_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "register_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_movements_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          id: string
          name: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string
          blacklist_reason: string | null
          blacklisted: boolean
          city: string
          created_at: string
          delivered_count: number
          id: string
          name: string
          notes: string
          orders_count: number
          phone_normalized: string
          phone_raw: string
          refused_count: number
          returned_count: number
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          blacklist_reason?: string | null
          blacklisted?: boolean
          city?: string
          created_at?: string
          delivered_count?: number
          id?: string
          name?: string
          notes?: string
          orders_count?: number
          phone_normalized: string
          phone_raw?: string
          refused_count?: number
          returned_count?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          address?: string
          blacklist_reason?: string | null
          blacklisted?: boolean
          city?: string
          created_at?: string
          delivered_count?: number
          id?: string
          name?: string
          notes?: string
          orders_count?: number
          phone_normalized?: string
          phone_raw?: string
          refused_count?: number
          returned_count?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      held_bills: {
        Row: {
          cart_json: NonNullable<Json>
          created_at: string
          created_by: string | null
          id: string
          label: string | null
          store_id: string
        }
        ComputedFields: never
        Insert: {
          cart_json: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string | null
          store_id: string
        }
        Update: {
          cart_json?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string | null
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "held_bills_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          business_name: string
          contact_name: string
          created_at: string
          email: string
          id: string
          message: string | null
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          business_name: string
          contact_name: string
          created_at?: string
          email: string
          id?: string
          message?: string | null
          phone?: string | null
        }
        Update: {
          business_name?: string
          contact_name?: string
          created_at?: string
          email?: string
          id?: string
          message?: string | null
          phone?: string | null
        }
        Relationships: []
      }
      locations: {
        Row: {
          created_at: string
          id: string
          is_default: boolean
          name: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_default?: boolean
          name: string
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "locations_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      online_order_lines: {
        Row: {
          id: string
          order_id: string
          qty: number
          shopify_line_item_id: string
          sku: string
          store_id: string
          title: string
          unit_price: number
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          order_id: string
          qty: number
          shopify_line_item_id: string
          sku?: string
          store_id: string
          title?: string
          unit_price?: number
          variant_id?: string | null
        }
        Update: {
          id?: string
          order_id?: string
          qty?: number
          shopify_line_item_id?: string
          sku?: string
          store_id?: string
          title?: string
          unit_price?: number
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "online_order_lines_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "online_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "online_order_lines_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "online_order_lines_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variants"
            referencedColumns: ["id"]
          },
        ]
      }
      online_orders: {
        Row: {
          address: string
          city: string
          courier: string | null
          created_at: string
          customer_id: string | null
          customer_name: string
          discount: number
          duplicate_of: string | null
          fake_reasons: NonNullable<Json>
          fake_score: number
          id: string
          notes: string
          order_number: string
          payment_type: Database["public"]["Enums"]["online_order_payment_type"]
          phone_normalized: string | null
          phone_raw: string
          return_condition:
            | Database["public"]["Enums"]["return_line_condition"]
            | null
          return_received: boolean | null
          shipping: number
          shopify_created_at: string | null
          shopify_order_id: string
          source: string
          status: Database["public"]["Enums"]["online_order_status"]
          status_changed_at: string
          stock_problem: boolean
          store_id: string
          subtotal: number
          total: number
          tracking_no: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          city?: string
          courier?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string
          discount?: number
          duplicate_of?: string | null
          fake_reasons?: NonNullable<Json>
          fake_score?: number
          id?: string
          notes?: string
          order_number?: string
          payment_type?: Database["public"]["Enums"]["online_order_payment_type"]
          phone_normalized?: string | null
          phone_raw?: string
          return_condition?:
            | Database["public"]["Enums"]["return_line_condition"]
            | null
          return_received?: boolean | null
          shipping?: number
          shopify_created_at?: string | null
          shopify_order_id: string
          source?: string
          status?: Database["public"]["Enums"]["online_order_status"]
          status_changed_at?: string
          stock_problem?: boolean
          store_id: string
          subtotal?: number
          total?: number
          tracking_no?: string | null
          updated_at?: string
        }
        Update: {
          address?: string
          city?: string
          courier?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string
          discount?: number
          duplicate_of?: string | null
          fake_reasons?: NonNullable<Json>
          fake_score?: number
          id?: string
          notes?: string
          order_number?: string
          payment_type?: Database["public"]["Enums"]["online_order_payment_type"]
          phone_normalized?: string | null
          phone_raw?: string
          return_condition?:
            | Database["public"]["Enums"]["return_line_condition"]
            | null
          return_received?: boolean | null
          shipping?: number
          shopify_created_at?: string | null
          shopify_order_id?: string
          source?: string
          status?: Database["public"]["Enums"]["online_order_status"]
          status_changed_at?: string
          stock_problem?: boolean
          store_id?: string
          subtotal?: number
          total?: number
          tracking_no?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "online_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "online_orders_duplicate_of_fkey"
            columns: ["duplicate_of"]
            isOneToOne: false
            referencedRelation: "online_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "online_orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          changed_by: string | null
          created_at: string
          from_status: Database["public"]["Enums"]["online_order_status"] | null
          id: string
          note: string
          order_id: string
          store_id: string
          to_status: Database["public"]["Enums"]["online_order_status"]
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          from_status?:
            | Database["public"]["Enums"]["online_order_status"]
            | null
          id?: string
          note?: string
          order_id: string
          store_id: string
          to_status: Database["public"]["Enums"]["online_order_status"]
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          from_status?:
            | Database["public"]["Enums"]["online_order_status"]
            | null
          id?: string
          note?: string
          order_id?: string
          store_id?: string
          to_status?: Database["public"]["Enums"]["online_order_status"]
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "online_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_status_history_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      postex_connections: {
        Row: {
          connected_at: string | null
          created_at: string
          id: string
          last_error: string | null
          merchant_token_ref: string
          status: string
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          connected_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          merchant_token_ref: string
          status?: string
          store_id: string
          updated_at?: string
        }
        Update: {
          connected_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          merchant_token_ref?: string
          status?: string
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "postex_connections_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category_id: string | null
          created_at: string
          default_cost: number
          default_price: number
          description: string | null
          id: string
          image_url: string | null
          is_pinned: boolean
          name: string
          shopify_product_id: string | null
          status: Database["public"]["Enums"]["catalog_status"]
          store_id: string
          unit_of_measure: Database["public"]["Enums"]["unit_of_measure"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string
          default_cost?: number
          default_price?: number
          description?: string | null
          id?: string
          image_url?: string | null
          is_pinned?: boolean
          name: string
          shopify_product_id?: string | null
          status?: Database["public"]["Enums"]["catalog_status"]
          store_id: string
          unit_of_measure?: Database["public"]["Enums"]["unit_of_measure"]
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          default_cost?: number
          default_price?: number
          description?: string | null
          id?: string
          image_url?: string | null
          is_pinned?: boolean
          name?: string
          shopify_product_id?: string | null
          status?: Database["public"]["Enums"]["catalog_status"]
          store_id?: string
          unit_of_measure?: Database["public"]["Enums"]["unit_of_measure"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          is_bbp_admin: boolean
          phone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          is_bbp_admin?: boolean
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          is_bbp_admin?: boolean
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      register_sessions: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          counted_cash: number | null
          difference: number | null
          expected_cash: number | null
          id: string
          location_id: string
          note: string | null
          opened_at: string
          opened_by: string
          opening_cash: number
          status: Database["public"]["Enums"]["register_session_status"]
          store_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          counted_cash?: number | null
          difference?: number | null
          expected_cash?: number | null
          id?: string
          location_id: string
          note?: string | null
          opened_at?: string
          opened_by: string
          opening_cash?: number
          status?: Database["public"]["Enums"]["register_session_status"]
          store_id: string
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          counted_cash?: number | null
          difference?: number | null
          expected_cash?: number | null
          id?: string
          location_id?: string
          note?: string | null
          opened_at?: string
          opened_by?: string
          opening_cash?: number
          status?: Database["public"]["Enums"]["register_session_status"]
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "register_sessions_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "register_sessions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      return_lines: {
        Row: {
          condition: Database["public"]["Enums"]["return_line_condition"]
          id: string
          qty: number
          refund_amount: number
          return_id: string
          sale_line_id: string
          store_id: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          condition: Database["public"]["Enums"]["return_line_condition"]
          id?: string
          qty: number
          refund_amount?: number
          return_id: string
          sale_line_id: string
          store_id: string
          variant_id: string
        }
        Update: {
          condition?: Database["public"]["Enums"]["return_line_condition"]
          id?: string
          qty?: number
          refund_amount?: number
          return_id?: string
          sale_line_id?: string
          store_id?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "return_lines_return_id_fkey"
            columns: ["return_id"]
            isOneToOne: false
            referencedRelation: "returns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "return_lines_sale_line_id_fkey"
            columns: ["sale_line_id"]
            isOneToOne: false
            referencedRelation: "sale_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "return_lines_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "return_lines_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variants"
            referencedColumns: ["id"]
          },
        ]
      }
      return_payments: {
        Row: {
          amount: number
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          return_id: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          id?: string
          method: Database["public"]["Enums"]["payment_method"]
          return_id: string
          store_id: string
        }
        Update: {
          amount?: number
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          return_id?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "return_payments_return_id_fkey"
            columns: ["return_id"]
            isOneToOne: false
            referencedRelation: "returns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "return_payments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      returns: {
        Row: {
          approved_by: string | null
          created_at: string
          created_by: string | null
          exchange_sale_id: string | null
          id: string
          original_sale_id: string
          reason: string
          refund_total: number
          return_no: string
          session_id: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          exchange_sale_id?: string | null
          id?: string
          original_sale_id: string
          reason: string
          refund_total?: number
          return_no: string
          session_id: string
          store_id: string
        }
        Update: {
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          exchange_sale_id?: string | null
          id?: string
          original_sale_id?: string
          reason?: string
          refund_total?: number
          return_no?: string
          session_id?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "returns_exchange_sale_id_fkey"
            columns: ["exchange_sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "returns_original_sale_id_fkey"
            columns: ["original_sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "returns_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "register_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "returns_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_lines: {
        Row: {
          id: string
          line_discount: number
          line_total: number
          qty: number
          sale_id: string
          store_id: string
          unit_cost_snapshot: number
          unit_price: number
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          line_discount?: number
          line_total: number
          qty: number
          sale_id: string
          store_id: string
          unit_cost_snapshot?: number
          unit_price: number
          variant_id: string
        }
        Update: {
          id?: string
          line_discount?: number
          line_total?: number
          qty?: number
          sale_id?: string
          store_id?: string
          unit_cost_snapshot?: number
          unit_price?: number
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sale_lines_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_lines_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_lines_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variants"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_payments: {
        Row: {
          amount: number
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          reference: string | null
          sale_id: string
          store_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          id?: string
          method: Database["public"]["Enums"]["payment_method"]
          reference?: string | null
          sale_id: string
          store_id: string
        }
        Update: {
          amount?: number
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          reference?: string | null
          sale_id?: string
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sale_payments_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_payments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      sales: {
        Row: {
          approved_by: string | null
          cashier_id: string
          change_due: number
          counter_staff_name: string | null
          created_at: string
          customer_id: string | null
          discount_total: number
          fbr_invoice_no: string | null
          id: string
          idempotency_key: string
          location_id: string
          paid_total: number
          receipt_no: string
          session_id: string
          status: string
          store_id: string
          subtotal: number
          total: number
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          cashier_id: string
          change_due?: number
          counter_staff_name?: string | null
          created_at?: string
          customer_id?: string | null
          discount_total?: number
          fbr_invoice_no?: string | null
          id?: string
          idempotency_key: string
          location_id: string
          paid_total: number
          receipt_no: string
          session_id: string
          status?: string
          store_id: string
          subtotal: number
          total: number
        }
        Update: {
          approved_by?: string | null
          cashier_id?: string
          change_due?: number
          counter_staff_name?: string | null
          created_at?: string
          customer_id?: string | null
          discount_total?: number
          fbr_invoice_no?: string | null
          id?: string
          idempotency_key?: string
          location_id?: string
          paid_total?: number
          receipt_no?: string
          session_id?: string
          status?: string
          store_id?: string
          subtotal?: number
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "register_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      shopify_connections: {
        Row: {
          api_version: string
          client_id: string
          client_secret_ref: string
          connected_at: string | null
          created_at: string
          id: string
          last_error: string | null
          last_full_sync_at: string | null
          shop_domain: string
          shopify_location_id: string | null
          status: Database["public"]["Enums"]["shopify_connection_status"]
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_version?: string
          client_id: string
          client_secret_ref: string
          connected_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          last_full_sync_at?: string | null
          shop_domain: string
          shopify_location_id?: string | null
          status?: Database["public"]["Enums"]["shopify_connection_status"]
          store_id: string
          updated_at?: string
        }
        Update: {
          api_version?: string
          client_id?: string
          client_secret_ref?: string
          connected_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          last_full_sync_at?: string | null
          shop_domain?: string
          shopify_location_id?: string | null
          status?: Database["public"]["Enums"]["shopify_connection_status"]
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shopify_connections_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_in_batches: {
        Row: {
          batch_no: string
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          store_id: string
          supplier_name: string | null
        }
        ComputedFields: never
        Insert: {
          batch_no: string
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          store_id: string
          supplier_name?: string | null
        }
        Update: {
          batch_no?: string
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          store_id?: string
          supplier_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_in_batches_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_in_lines: {
        Row: {
          batch_id: string
          cost_price: number
          created_at: string
          id: string
          qty: number
          store_id: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          cost_price: number
          created_at?: string
          id?: string
          qty: number
          store_id: string
          variant_id: string
        }
        Update: {
          batch_id?: string
          cost_price?: number
          created_at?: string
          id?: string
          qty?: number
          store_id?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_in_lines_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "stock_in_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_in_lines_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_in_lines_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variants"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_levels: {
        Row: {
          location_id: string
          on_hand: number
          store_id: string
          updated_at: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          location_id: string
          on_hand?: number
          store_id: string
          updated_at?: string
          variant_id: string
        }
        Update: {
          location_id?: string
          on_hand?: number
          store_id?: string
          updated_at?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_levels_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_levels_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_levels_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variants"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          approved_by: string | null
          created_at: string
          created_by: string | null
          id: string
          location_id: string
          note: string | null
          qty_change: number
          reason: Database["public"]["Enums"]["stock_movement_reason"]
          ref_id: string | null
          ref_type: Database["public"]["Enums"]["stock_ref_type"]
          store_id: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          location_id: string
          note?: string | null
          qty_change: number
          reason: Database["public"]["Enums"]["stock_movement_reason"]
          ref_id?: string | null
          ref_type: Database["public"]["Enums"]["stock_ref_type"]
          store_id: string
          variant_id: string
        }
        Update: {
          approved_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          location_id?: string
          note?: string | null
          qty_change?: number
          reason?: Database["public"]["Enums"]["stock_movement_reason"]
          ref_id?: string | null
          ref_type?: Database["public"]["Enums"]["stock_ref_type"]
          store_id?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variants"
            referencedColumns: ["id"]
          },
        ]
      }
      store_members: {
        Row: {
          active: boolean
          created_at: string
          id: string
          pin_hash: string | null
          role: Database["public"]["Enums"]["store_role"]
          store_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          pin_hash?: string | null
          role: Database["public"]["Enums"]["store_role"]
          store_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          pin_hash?: string | null
          role?: Database["public"]["Enums"]["store_role"]
          store_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_members_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      store_pin_lockouts: {
        Row: {
          failed_count: number
          first_failed_at: string | null
          locked_until: string | null
          store_id: string
        }
        ComputedFields: never
        Insert: {
          failed_count?: number
          first_failed_at?: string | null
          locked_until?: string | null
          store_id: string
        }
        Update: {
          failed_count?: number
          first_failed_at?: string | null
          locked_until?: string | null
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_pin_lockouts_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: true
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          address: string | null
          cashier_max_discount_pct: number
          created_at: string
          currency: string
          default_stock_in_product_id: string | null
          fake_score_threshold: number
          fbr_enabled: boolean
          high_cod_amount: number
          id: string
          label_height_mm: number
          label_width_mm: number
          location_url: string | null
          low_stock_threshold: number
          name: string
          ntn: string | null
          onboarding_completed: boolean
          phone: string | null
          plan: string
          receipt_footer: string | null
          receipt_next_seq: number
          return_next_seq: number
          return_window_days: number
          short_code: string
          sku_next_seq: number
          status: Database["public"]["Enums"]["store_status"]
          stock_in_next_seq: number
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          cashier_max_discount_pct?: number
          created_at?: string
          currency?: string
          default_stock_in_product_id?: string | null
          fake_score_threshold?: number
          fbr_enabled?: boolean
          high_cod_amount?: number
          id?: string
          label_height_mm?: number
          label_width_mm?: number
          location_url?: string | null
          low_stock_threshold?: number
          name: string
          ntn?: string | null
          onboarding_completed?: boolean
          phone?: string | null
          plan?: string
          receipt_footer?: string | null
          receipt_next_seq?: number
          return_next_seq?: number
          return_window_days?: number
          short_code: string
          sku_next_seq?: number
          status?: Database["public"]["Enums"]["store_status"]
          stock_in_next_seq?: number
          timezone?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          cashier_max_discount_pct?: number
          created_at?: string
          currency?: string
          default_stock_in_product_id?: string | null
          fake_score_threshold?: number
          fbr_enabled?: boolean
          high_cod_amount?: number
          id?: string
          label_height_mm?: number
          label_width_mm?: number
          location_url?: string | null
          low_stock_threshold?: number
          name?: string
          ntn?: string | null
          onboarding_completed?: boolean
          phone?: string | null
          plan?: string
          receipt_footer?: string | null
          receipt_next_seq?: number
          return_next_seq?: number
          return_window_days?: number
          short_code?: string
          sku_next_seq?: number
          status?: Database["public"]["Enums"]["store_status"]
          stock_in_next_seq?: number
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stores_default_stock_in_product_id_fkey"
            columns: ["default_stock_in_product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_problems: {
        Row: {
          found_at: string
          id: string
          our_qty: number | null
          reason: string
          resolution: string | null
          resolved_at: string | null
          shopify_qty: number | null
          store_id: string
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          found_at?: string
          id?: string
          our_qty?: number | null
          reason: string
          resolution?: string | null
          resolved_at?: string | null
          shopify_qty?: number | null
          store_id: string
          variant_id?: string | null
        }
        Update: {
          found_at?: string
          id?: string
          our_qty?: number | null
          reason?: string
          resolution?: string | null
          resolved_at?: string | null
          shopify_qty?: number | null
          store_id?: string
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sync_problems_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sync_problems_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variants"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_queue: {
        Row: {
          attempts: number
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["sync_queue_kind"]
          last_error: string | null
          run_after: string
          status: Database["public"]["Enums"]["sync_queue_status"]
          store_id: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["sync_queue_kind"]
          last_error?: string | null
          run_after?: string
          status?: Database["public"]["Enums"]["sync_queue_status"]
          store_id: string
          variant_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["sync_queue_kind"]
          last_error?: string | null
          run_after?: string
          status?: Database["public"]["Enums"]["sync_queue_status"]
          store_id?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sync_queue_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sync_queue_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variants"
            referencedColumns: ["id"]
          },
        ]
      }
      variant_barcodes: {
        Row: {
          code: string
          created_at: string
          id: string
          store_id: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          store_id: string
          variant_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          store_id?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "variant_barcodes_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "variant_barcodes_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variants"
            referencedColumns: ["id"]
          },
        ]
      }
      variants: {
        Row: {
          color: string
          cost_price: number
          created_at: string
          id: string
          product_id: string
          sale_price: number
          shopify_inventory_item_id: string | null
          shopify_variant_id: string | null
          size: string
          sku: string
          status: Database["public"]["Enums"]["catalog_status"]
          store_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          cost_price?: number
          created_at?: string
          id?: string
          product_id: string
          sale_price?: number
          shopify_inventory_item_id?: string | null
          shopify_variant_id?: string | null
          size?: string
          sku: string
          status?: Database["public"]["Enums"]["catalog_status"]
          store_id: string
          updated_at?: string
        }
        Update: {
          color?: string
          cost_price?: number
          created_at?: string
          id?: string
          product_id?: string
          sale_price?: number
          shopify_inventory_item_id?: string | null
          shopify_variant_id?: string | null
          size?: string
          sku?: string
          status?: Database["public"]["Enums"]["catalog_status"]
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "variants_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_events: {
        Row: {
          error: string | null
          external_id: string | null
          id: string
          payload: NonNullable<Json>
          processed_at: string | null
          received_at: string
          store_id: string
          topic: string
          webhook_id: string
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          external_id?: string | null
          id?: string
          payload: NonNullable<Json>
          processed_at?: string | null
          received_at?: string
          store_id: string
          topic: string
          webhook_id: string
        }
        Update: {
          error?: string | null
          external_id?: string | null
          id?: string
          payload?: NonNullable<Json>
          processed_at?: string | null
          received_at?: string
          store_id?: string
          topic?: string
          webhook_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_events_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_stock_movement: {
        Args: {
          p_approved_by?: string
          p_created_by: string
          p_location_id: string
          p_note: string
          p_qty_change: number
          p_reason: Database["public"]["Enums"]["stock_movement_reason"]
          p_ref_id: string
          p_ref_type: Database["public"]["Enums"]["stock_ref_type"]
          p_store_id: string
          p_variant_id: string
        }
        Returns: {
          approved_by: string | null
          created_at: string
          created_by: string | null
          id: string
          location_id: string
          note: string | null
          qty_change: number
          reason: Database["public"]["Enums"]["stock_movement_reason"]
          ref_id: string | null
          ref_type: Database["public"]["Enums"]["stock_ref_type"]
          store_id: string
          variant_id: string
        }
        SetofOptions: {
          from: "*"
          to: "stock_movements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      audit_rls_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          policy_count: number
          rls_enabled: boolean
          table_name: string
        }[]
      }
      check_ledger_integrity: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      check_manager_pin: {
        Args: { p_pin: string; p_store_id: string }
        Returns: {
          approved: boolean
          approver_member_id: string
          error: string
        }[]
      }
      complete_exchange_sale: {
        Args: {
          p_approved_by?: string
          p_cashier_id: string
          p_counter_staff_name?: string
          p_discount_total: number
          p_idempotency_key: string
          p_lines: Json
          p_location_id: string
          p_payments: Json
          p_return_id: string
          p_session_id: string
          p_store_id: string
        }
        Returns: {
          approved_by: string | null
          cashier_id: string
          change_due: number
          counter_staff_name: string | null
          created_at: string
          customer_id: string | null
          discount_total: number
          fbr_invoice_no: string | null
          id: string
          idempotency_key: string
          location_id: string
          paid_total: number
          receipt_no: string
          session_id: string
          status: string
          store_id: string
          subtotal: number
          total: number
        }
        SetofOptions: {
          from: "*"
          to: "sales"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      complete_return: {
        Args: {
          p_approved_by?: string
          p_created_by: string
          p_lines: Json
          p_location_id: string
          p_original_sale_id: string
          p_payments: Json
          p_reason: string
          p_session_id: string
          p_store_id: string
        }
        Returns: {
          approved_by: string | null
          created_at: string
          created_by: string | null
          exchange_sale_id: string | null
          id: string
          original_sale_id: string
          reason: string
          refund_total: number
          return_no: string
          session_id: string
          store_id: string
        }
        SetofOptions: {
          from: "*"
          to: "returns"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      complete_sale: {
        Args: {
          p_approved_by?: string
          p_cashier_id: string
          p_counter_staff_name?: string
          p_customer_id: string
          p_discount_total: number
          p_idempotency_key: string
          p_lines: Json
          p_location_id: string
          p_payments: Json
          p_session_id: string
          p_store_id: string
        }
        Returns: {
          approved_by: string | null
          cashier_id: string
          change_due: number
          counter_staff_name: string | null
          created_at: string
          customer_id: string | null
          discount_total: number
          fbr_invoice_no: string | null
          id: string
          idempotency_key: string
          location_id: string
          paid_total: number
          receipt_no: string
          session_id: string
          status: string
          store_id: string
          subtotal: number
          total: number
        }
        SetofOptions: {
          from: "*"
          to: "sales"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_app_secret: {
        Args: { p_description: string; p_name: string; p_secret: string }
        Returns: string
      }
      create_postex_vault_secret: {
        Args: { p_description: string; p_secret: string }
        Returns: string
      }
      create_product_with_variants: {
        Args: {
          p_category_id: string
          p_default_cost: number
          p_default_price: number
          p_description: string
          p_name: string
          p_store_id: string
          p_variants: Json
        }
        Returns: {
          category_id: string | null
          created_at: string
          default_cost: number
          default_price: number
          description: string | null
          id: string
          image_url: string | null
          is_pinned: boolean
          name: string
          shopify_product_id: string | null
          status: Database["public"]["Enums"]["catalog_status"]
          store_id: string
          unit_of_measure: Database["public"]["Enums"]["unit_of_measure"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "products"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_shopify_vault_secret: {
        Args: { p_description: string; p_secret: string }
        Returns: string
      }
      create_stock_in_batch: {
        Args: {
          p_created_by: string
          p_lines: Json
          p_location_id: string
          p_note: string
          p_store_id: string
          p_supplier_name: string
        }
        Returns: {
          batch_no: string
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          store_id: string
          supplier_name: string | null
        }
        SetofOptions: {
          from: "*"
          to: "stock_in_batches"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_store_with_owner: {
        Args: { p_name: string; p_owner_user_id: string; p_short_code: string }
        Returns: {
          address: string | null
          cashier_max_discount_pct: number
          created_at: string
          currency: string
          default_stock_in_product_id: string | null
          fake_score_threshold: number
          fbr_enabled: boolean
          high_cod_amount: number
          id: string
          label_height_mm: number
          label_width_mm: number
          location_url: string | null
          low_stock_threshold: number
          name: string
          ntn: string | null
          onboarding_completed: boolean
          phone: string | null
          plan: string
          receipt_footer: string | null
          receipt_next_seq: number
          return_next_seq: number
          return_window_days: number
          short_code: string
          sku_next_seq: number
          status: Database["public"]["Enums"]["store_status"]
          stock_in_next_seq: number
          timezone: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "stores"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      generate_receipt_no: { Args: { p_store_id: string }; Returns: string }
      generate_return_no: { Args: { p_store_id: string }; Returns: string }
      generate_sku: { Args: { p_store_id: string }; Returns: string }
      generate_stock_in_batch_no: {
        Args: { p_store_id: string }
        Returns: string
      }
      get_app_secret: { Args: { p_name: string }; Returns: string }
      get_postex_merchant_token: {
        Args: { p_store_id: string }
        Returns: string
      }
      get_shopify_client_secret: {
        Args: { p_store_id: string }
        Returns: string
      }
      has_role: {
        Args: {
          p_roles: Database["public"]["Enums"]["store_role"][]
          p_store_id: string
        }
        Returns: boolean
      }
      hash_pin: { Args: { p_pin: string }; Returns: string }
      identify_staff_by_pin: {
        Args: { p_pin: string; p_store_id: string }
        Returns: {
          approved: boolean
          error: string
          full_name: string
          member_id: string
        }[]
      }
      inspect_net_responses: {
        Args: { p_limit?: number }
        Returns: {
          content: string
          created: string
          error_msg: string
          id: number
          status_code: number
        }[]
      }
      is_bbp_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_member: { Args: { p_store_id: string }; Returns: boolean }
      set_online_order_status: {
        Args: {
          p_changed_by: string
          p_note?: string
          p_order_id: string
          p_override?: boolean
          p_return_condition?: Database["public"]["Enums"]["return_line_condition"]
          p_return_received?: boolean
          p_to_status: Database["public"]["Enums"]["online_order_status"]
        }
        Returns: {
          address: string
          city: string
          courier: string | null
          created_at: string
          customer_id: string | null
          customer_name: string
          discount: number
          duplicate_of: string | null
          fake_reasons: NonNullable<Json>
          fake_score: number
          id: string
          notes: string
          order_number: string
          payment_type: Database["public"]["Enums"]["online_order_payment_type"]
          phone_normalized: string | null
          phone_raw: string
          return_condition:
            | Database["public"]["Enums"]["return_line_condition"]
            | null
          return_received: boolean | null
          shipping: number
          shopify_created_at: string | null
          shopify_order_id: string
          source: string
          status: Database["public"]["Enums"]["online_order_status"]
          status_changed_at: string
          stock_problem: boolean
          store_id: string
          subtotal: number
          total: number
          tracking_no: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "online_orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      trigger_nightly_backup: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      update_postex_vault_secret: {
        Args: { p_new_secret: string; p_secret_id: string }
        Returns: undefined
      }
      update_shopify_vault_secret: {
        Args: { p_new_secret: string; p_secret_id: string }
        Returns: undefined
      }
    }
    Enums: {
      cash_movement_type: "in" | "out"
      catalog_status: "active" | "archived"
      online_order_payment_type: "cod" | "prepaid"
      online_order_status:
        | "pending"
        | "confirmed"
        | "ready_for_pickup"
        | "with_courier"
        | "delivered"
        | "returned"
        | "return_received"
        | "duplicate"
        | "fake"
        | "cancelled"
      payment_method:
        | "cash"
        | "card"
        | "bank_transfer"
        | "jazzcash"
        | "easypaisa"
        | "other"
        | "store_credit"
      register_session_status: "open" | "closed"
      return_line_condition: "resellable" | "damaged"
      shopify_connection_status: "connected" | "error"
      stock_movement_reason:
        | "stock_in"
        | "pos_sale"
        | "pos_return_resellable"
        | "online_sale"
        | "online_cancel_restock"
        | "online_return_restock"
        | "adjust_damage"
        | "adjust_lost"
        | "adjust_count"
        | "adjust_other"
        | "initial_import"
      stock_ref_type:
        | "sale"
        | "return"
        | "online_order"
        | "stock_in"
        | "adjustment"
        | "import"
      store_role: "owner" | "manager" | "cashier" | "warehouse" | "order_agent"
      store_status: "active" | "suspended"
      sync_queue_kind: "push_stock"
      sync_queue_status: "pending" | "done" | "failed"
      unit_of_measure: "piece" | "meter"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      cash_movement_type: ["in", "out"],
      catalog_status: ["active", "archived"],
      online_order_payment_type: ["cod", "prepaid"],
      online_order_status: [
        "pending",
        "confirmed",
        "ready_for_pickup",
        "with_courier",
        "delivered",
        "returned",
        "return_received",
        "duplicate",
        "fake",
        "cancelled",
      ],
      payment_method: [
        "cash",
        "card",
        "bank_transfer",
        "jazzcash",
        "easypaisa",
        "other",
        "store_credit",
      ],
      register_session_status: ["open", "closed"],
      return_line_condition: ["resellable", "damaged"],
      shopify_connection_status: ["connected", "error"],
      stock_movement_reason: [
        "stock_in",
        "pos_sale",
        "pos_return_resellable",
        "online_sale",
        "online_cancel_restock",
        "online_return_restock",
        "adjust_damage",
        "adjust_lost",
        "adjust_count",
        "adjust_other",
        "initial_import",
      ],
      stock_ref_type: [
        "sale",
        "return",
        "online_order",
        "stock_in",
        "adjustment",
        "import",
      ],
      store_role: ["owner", "manager", "cashier", "warehouse", "order_agent"],
      store_status: ["active", "suspended"],
      sync_queue_kind: ["push_stock"],
      sync_queue_status: ["pending", "done", "failed"],
      unit_of_measure: ["piece", "meter"],
    },
  },
} as const

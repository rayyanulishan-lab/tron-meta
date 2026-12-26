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
      admin_security: {
        Row: {
          id: boolean
          password_1: string | null
          password_2: string | null
          row_id: number
          security_password: string | null
          slug: string
          updated_at: string
        }
        Insert: {
          id?: boolean
          password_1?: string | null
          password_2?: string | null
          row_id?: number
          security_password?: string | null
          slug?: string
          updated_at?: string
        }
        Update: {
          id?: boolean
          password_1?: string | null
          password_2?: string | null
          row_id?: number
          security_password?: string | null
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_settings: {
        Row: {
          created_at: string
          id: string
          key: string
          min_withdrawal: number | null
          referral_rate: number
          updated_at: string
          value: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          key: string
          min_withdrawal?: number | null
          referral_rate?: number
          updated_at?: string
          value?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          min_withdrawal?: number | null
          referral_rate?: number
          updated_at?: string
          value?: string | null
        }
        Relationships: []
      }
      admin_wallet: {
        Row: {
          address: string
          created_at: string
          id: string
          method: string
          updated_at: string
        }
        Insert: {
          address: string
          created_at?: string
          id?: string
          method: string
          updated_at?: string
        }
        Update: {
          address?: string
          created_at?: string
          id?: string
          method?: string
          updated_at?: string
        }
        Relationships: []
      }
      binance_direct_options: {
        Row: {
          active: boolean
          amount: number
          created_at: string
          currency: string
          id: string
          link_url: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          amount: number
          created_at?: string
          currency?: string
          id?: string
          link_url: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          link_url?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      binary_demo_accounts: {
        Row: {
          balance: number
          created_at: string
          id: string
          topups: number
          updated_at: string
          user_id: string
        }
        Insert: {
          balance?: number
          created_at?: string
          id?: string
          topups?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          id?: string
          topups?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      binary_trades: {
        Row: {
          amount: number
          close_bias: number
          coin_name: string
          coin_symbol: string
          created_at: string
          direction: string
          duration_seconds: number
          entry_price: number
          exit_price: number | null
          expire_at: string
          id: string
          is_demo: boolean
          payout_amount: number
          payout_rate: number
          placed_at: string
          settled_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          amount: number
          close_bias?: number
          coin_name: string
          coin_symbol: string
          created_at?: string
          direction: string
          duration_seconds: number
          entry_price: number
          exit_price?: number | null
          expire_at: string
          id?: string
          is_demo?: boolean
          payout_amount?: number
          payout_rate?: number
          placed_at?: string
          settled_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          close_bias?: number
          coin_name?: string
          coin_symbol?: string
          created_at?: string
          direction?: string
          duration_seconds?: number
          entry_price?: number
          exit_price?: number | null
          expire_at?: string
          id?: string
          is_demo?: boolean
          payout_amount?: number
          payout_rate?: number
          placed_at?: string
          settled_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bot_trades: {
        Row: {
          amount: number | null
          approved_at: string | null
          approved_by: string | null
          balance_settled: boolean | null
          coin_name: string | null
          coin_symbol: string | null
          created_at: string
          direction: string | null
          entry_price: number | null
          exit_price: number | null
          fee_amount: number | null
          fee_rate: number | null
          id: string
          net_profit: number | null
          profit_amount: number | null
          profit_percentage: number | null
          resolved_at: string | null
          status: string
          trade_amount: number | null
          trade_time: string
          trade_type: string | null
          user_id: string
        }
        Insert: {
          amount?: number | null
          approved_at?: string | null
          approved_by?: string | null
          balance_settled?: boolean | null
          coin_name?: string | null
          coin_symbol?: string | null
          created_at?: string
          direction?: string | null
          entry_price?: number | null
          exit_price?: number | null
          fee_amount?: number | null
          fee_rate?: number | null
          id?: string
          net_profit?: number | null
          profit_amount?: number | null
          profit_percentage?: number | null
          resolved_at?: string | null
          status?: string
          trade_amount?: number | null
          trade_time?: string
          trade_type?: string | null
          user_id: string
        }
        Update: {
          amount?: number | null
          approved_at?: string | null
          approved_by?: string | null
          balance_settled?: boolean | null
          coin_name?: string | null
          coin_symbol?: string | null
          created_at?: string
          direction?: string | null
          entry_price?: number | null
          exit_price?: number | null
          fee_amount?: number | null
          fee_rate?: number | null
          id?: string
          net_profit?: number | null
          profit_amount?: number | null
          profit_percentage?: number | null
          resolved_at?: string | null
          status?: string
          trade_amount?: number | null
          trade_time?: string
          trade_type?: string | null
          user_id?: string
        }
        Relationships: []
      }
      bot_trades_pending: {
        Row: {
          coin_symbol: string
          created_at: string
          expire_at: string
          id: string
          placed_at: string
          status: string
          trade_amount: number
          user_id: string
        }
        Insert: {
          coin_symbol: string
          created_at?: string
          expire_at?: string
          id?: string
          placed_at?: string
          status?: string
          trade_amount: number
          user_id: string
        }
        Update: {
          coin_symbol?: string
          created_at?: string
          expire_at?: string
          id?: string
          placed_at?: string
          status?: string
          trade_amount?: number
          user_id?: string
        }
        Relationships: []
      }
      coins: {
        Row: {
          created_at: string
          fake_price: number
          id: string
          name: string
          price_change_24h: number | null
          symbol: string
        }
        Insert: {
          created_at?: string
          fake_price?: number
          id?: string
          name: string
          price_change_24h?: number | null
          symbol: string
        }
        Update: {
          created_at?: string
          fake_price?: number
          id?: string
          name?: string
          price_change_24h?: number | null
          symbol?: string
        }
        Relationships: []
      }
      contact_info: {
        Row: {
          created_at: string
          email: string
          id: number
          updated_at: string
          whatsapp_number: string
        }
        Insert: {
          created_at?: string
          email?: string
          id?: number
          updated_at?: string
          whatsapp_number?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: number
          updated_at?: string
          whatsapp_number?: string
        }
        Relationships: []
      }
      daily_profits: {
        Row: {
          amount: number
          created_at: string
          date: string
          id: string
          investment_id: string | null
          source: string
          user_id: string
        }
        Insert: {
          amount?: number
          created_at?: string
          date?: string
          id?: string
          investment_id?: string | null
          source?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          date?: string
          id?: string
          investment_id?: string | null
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      dashboard_overrides: {
        Row: {
          created_at: string
          id: string
          today_profit_override: number
          total_earnings_override: number
          updated_at: string
          use_today_override: boolean
          use_total_override: boolean
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          today_profit_override?: number
          total_earnings_override?: number
          updated_at?: string
          use_today_override?: boolean
          use_total_override?: boolean
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          today_profit_override?: number
          total_earnings_override?: number
          updated_at?: string
          use_today_override?: boolean
          use_total_override?: boolean
          user_id?: string
        }
        Relationships: []
      }
      deposits: {
        Row: {
          amount: number
          approved_at: string | null
          approved_by: string | null
          balance_credited: boolean
          created_at: string
          id: string
          platform: string | null
          status: string
          transaction_hash: string | null
          user_id: string
          wallet_method: string | null
        }
        Insert: {
          amount: number
          approved_at?: string | null
          approved_by?: string | null
          balance_credited?: boolean
          created_at?: string
          id?: string
          platform?: string | null
          status?: string
          transaction_hash?: string | null
          user_id: string
          wallet_method?: string | null
        }
        Update: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          balance_credited?: boolean
          created_at?: string
          id?: string
          platform?: string | null
          status?: string
          transaction_hash?: string | null
          user_id?: string
          wallet_method?: string | null
        }
        Relationships: []
      }
      events: {
        Row: {
          banner_url: string | null
          created_at: string
          description: string
          expires_at: string | null
          goal_amount: number
          id: string
          is_active: boolean
          reward_amount: number
          secondary_goal_amount: number | null
          slug: string | null
          theme: string | null
          title: string
          type: Database["public"]["Enums"]["event_type"]
          updated_at: string
        }
        Insert: {
          banner_url?: string | null
          created_at?: string
          description: string
          expires_at?: string | null
          goal_amount?: number
          id?: string
          is_active?: boolean
          reward_amount?: number
          secondary_goal_amount?: number | null
          slug?: string | null
          theme?: string | null
          title: string
          type?: Database["public"]["Enums"]["event_type"]
          updated_at?: string
        }
        Update: {
          banner_url?: string | null
          created_at?: string
          description?: string
          expires_at?: string | null
          goal_amount?: number
          id?: string
          is_active?: boolean
          reward_amount?: number
          secondary_goal_amount?: number | null
          slug?: string | null
          theme?: string | null
          title?: string
          type?: Database["public"]["Enums"]["event_type"]
          updated_at?: string
        }
        Relationships: []
      }
      investment_plans: {
        Row: {
          amount: number
          created_at: string
          daily_profit: number
          id: string
          last_profit_date: string | null
          start_time: string
          status: string
          tier_name: string | null
          total_earned: number | null
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          daily_profit: number
          id?: string
          last_profit_date?: string | null
          start_time?: string
          status?: string
          tier_name?: string | null
          total_earned?: number | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          daily_profit?: number
          id?: string
          last_profit_date?: string | null
          start_time?: string
          status?: string
          tier_name?: string | null
          total_earned?: number | null
          user_id?: string
        }
        Relationships: []
      }
      investments: {
        Row: {
          admin_notes: string | null
          amount: number
          approved_at: string | null
          approved_by: string | null
          created_at: string
          daily_profit: number | null
          final_profit_amount: number | null
          id: string
          last_profit_date: string | null
          start_time: string
          status: string
          tier_name: string | null
          total_earned: number | null
          user_id: string
        }
        Insert: {
          admin_notes?: string | null
          amount: number
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          daily_profit?: number | null
          final_profit_amount?: number | null
          id?: string
          last_profit_date?: string | null
          start_time?: string
          status?: string
          tier_name?: string | null
          total_earned?: number | null
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          daily_profit?: number | null
          final_profit_amount?: number | null
          id?: string
          last_profit_date?: string | null
          start_time?: string
          status?: string
          tier_name?: string | null
          total_earned?: number | null
          user_id?: string
        }
        Relationships: []
      }
      kyc_submissions: {
        Row: {
          ai_checked_at: string | null
          ai_model: string | null
          ai_quality_report: Json | null
          back_path: string | null
          country: string | null
          created_at: string
          date_of_birth: string | null
          document_number: string
          document_type: Database["public"]["Enums"]["kyc_document_type"]
          front_path: string
          full_name: string
          id: string
          info_request_note: string | null
          info_requested_at: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          selfie_path: string
          status: Database["public"]["Enums"]["kyc_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          ai_checked_at?: string | null
          ai_model?: string | null
          ai_quality_report?: Json | null
          back_path?: string | null
          country?: string | null
          created_at?: string
          date_of_birth?: string | null
          document_number: string
          document_type: Database["public"]["Enums"]["kyc_document_type"]
          front_path: string
          full_name: string
          id?: string
          info_request_note?: string | null
          info_requested_at?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          selfie_path: string
          status?: Database["public"]["Enums"]["kyc_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_checked_at?: string | null
          ai_model?: string | null
          ai_quality_report?: Json | null
          back_path?: string | null
          country?: string | null
          created_at?: string
          date_of_birth?: string | null
          document_number?: string
          document_type?: Database["public"]["Enums"]["kyc_document_type"]
          front_path?: string
          full_name?: string
          id?: string
          info_request_note?: string | null
          info_requested_at?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          selfie_path?: string
          status?: Database["public"]["Enums"]["kyc_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      leaderboard: {
        Row: {
          country_code: string | null
          country_flag: string | null
          created_at: string
          earnings: number
          id: string
          investment_amount: number | null
          is_admin_edited: boolean | null
          last_updated: string | null
          name: string
          rank: number
          updated_at: string
        }
        Insert: {
          country_code?: string | null
          country_flag?: string | null
          created_at?: string
          earnings?: number
          id?: string
          investment_amount?: number | null
          is_admin_edited?: boolean | null
          last_updated?: string | null
          name: string
          rank: number
          updated_at?: string
        }
        Update: {
          country_code?: string | null
          country_flag?: string | null
          created_at?: string
          earnings?: number
          id?: string
          investment_amount?: number | null
          is_admin_edited?: boolean | null
          last_updated?: string | null
          name?: string
          rank?: number
          updated_at?: string
        }
        Relationships: []
      }
      market_feed_cache: {
        Row: {
          cache_key: string
          payload: Json
          updated_at: string
        }
        Insert: {
          cache_key: string
          payload: Json
          updated_at?: string
        }
        Update: {
          cache_key?: string
          payload?: Json
          updated_at?: string
        }
        Relationships: []
      }
      market_shaping: {
        Row: {
          coin_symbol: string
          expire_bucket: number
          expire_ms: number
          seed: string
          side: number
          strike: number
          updated_at: string
          window_ms: number
        }
        Insert: {
          coin_symbol: string
          expire_bucket: number
          expire_ms: number
          seed: string
          side: number
          strike: number
          updated_at?: string
          window_ms?: number
        }
        Update: {
          coin_symbol?: string
          expire_bucket?: number
          expire_ms?: number
          seed?: string
          side?: number
          strike?: number
          updated_at?: string
          window_ms?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          address: string | null
          avatar_updated_at: string | null
          avatar_url: string | null
          balance: number
          ban_reason: string | null
          banned_until: string | null
          country: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          is_banned: boolean
          kyc_status: Database["public"]["Enums"]["kyc_status"]
          leaderboard_hidden: boolean
          phone: string | null
          ref_code: string | null
          referred_by: string | null
          role: Database["public"]["Enums"]["user_role"]
          total_referral_bonus: number | null
          total_referrals: number | null
          trading_locked: boolean
          uid: string | null
          updated_at: string
          user_id: string
          username: string | null
          withdrawals_locked: boolean
        }
        Insert: {
          address?: string | null
          avatar_updated_at?: string | null
          avatar_url?: string | null
          balance?: number
          ban_reason?: string | null
          banned_until?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          is_banned?: boolean
          kyc_status?: Database["public"]["Enums"]["kyc_status"]
          leaderboard_hidden?: boolean
          phone?: string | null
          ref_code?: string | null
          referred_by?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          total_referral_bonus?: number | null
          total_referrals?: number | null
          trading_locked?: boolean
          uid?: string | null
          updated_at?: string
          user_id: string
          username?: string | null
          withdrawals_locked?: boolean
        }
        Update: {
          address?: string | null
          avatar_updated_at?: string | null
          avatar_url?: string | null
          balance?: number
          ban_reason?: string | null
          banned_until?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          is_banned?: boolean
          kyc_status?: Database["public"]["Enums"]["kyc_status"]
          leaderboard_hidden?: boolean
          phone?: string | null
          ref_code?: string | null
          referred_by?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          total_referral_bonus?: number | null
          total_referrals?: number | null
          trading_locked?: boolean
          uid?: string | null
          updated_at?: string
          user_id?: string
          username?: string | null
          withdrawals_locked?: boolean
        }
        Relationships: []
      }
      referral_earnings: {
        Row: {
          bonus_amount: number
          created_at: string
          deposit_amount: number
          id: string
          referee_id: string
          referrer_id: string
        }
        Insert: {
          bonus_amount: number
          created_at?: string
          deposit_amount: number
          id?: string
          referee_id: string
          referrer_id: string
        }
        Update: {
          bonus_amount?: number
          created_at?: string
          deposit_amount?: number
          id?: string
          referee_id?: string
          referrer_id?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          bonus_amount: number
          created_at: string
          deposit_id: string | null
          id: string
          referred_id: string
          referrer_id: string
          status: string
        }
        Insert: {
          bonus_amount?: number
          created_at?: string
          deposit_id?: string | null
          id?: string
          referred_id: string
          referrer_id: string
          status?: string
        }
        Update: {
          bonus_amount?: number
          created_at?: string
          deposit_id?: string | null
          id?: string
          referred_id?: string
          referrer_id?: string
          status?: string
        }
        Relationships: []
      }
      smtp_settings: {
        Row: {
          enabled: boolean
          from_email: string | null
          host: string
          id: boolean
          password: string
          port: number
          row_id: number
          sender_name: string
          updated_at: string
          username: string
        }
        Insert: {
          enabled?: boolean
          from_email?: string | null
          host: string
          id?: boolean
          password: string
          port?: number
          row_id?: number
          sender_name?: string
          updated_at?: string
          username: string
        }
        Update: {
          enabled?: boolean
          from_email?: string | null
          host?: string
          id?: boolean
          password?: string
          port?: number
          row_id?: number
          sender_name?: string
          updated_at?: string
          username?: string
        }
        Relationships: []
      }
      social_media_links: {
        Row: {
          created_at: string
          icon_name: string
          id: string
          is_active: boolean
          platform: string
          sort_order: number
          updated_at: string
          url: string
        }
        Insert: {
          created_at?: string
          icon_name: string
          id?: string
          is_active?: boolean
          platform: string
          sort_order?: number
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          icon_name?: string
          id?: string
          is_active?: boolean
          platform?: string
          sort_order?: number
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      spot_orders: {
        Row: {
          coin_id: string
          coin_name: string
          coin_qty: number
          coin_symbol: string
          created_at: string
          filled_at: string | null
          filled_trade_id: string | null
          id: string
          locked_cost_usdt: number
          order_type: string
          status: string
          target_price: number
          updated_at: string
          usdt_amount: number
          user_id: string
        }
        Insert: {
          coin_id: string
          coin_name: string
          coin_qty?: number
          coin_symbol: string
          created_at?: string
          filled_at?: string | null
          filled_trade_id?: string | null
          id?: string
          locked_cost_usdt?: number
          order_type: string
          status?: string
          target_price: number
          updated_at?: string
          usdt_amount?: number
          user_id: string
        }
        Update: {
          coin_id?: string
          coin_name?: string
          coin_qty?: number
          coin_symbol?: string
          created_at?: string
          filled_at?: string | null
          filled_trade_id?: string | null
          id?: string
          locked_cost_usdt?: number
          order_type?: string
          status?: string
          target_price?: number
          updated_at?: string
          usdt_amount?: number
          user_id?: string
        }
        Relationships: []
      }
      spot_trades: {
        Row: {
          coin_id: string
          coin_name: string
          coin_symbol: string
          created_at: string
          fee_amount: number
          fee_rate: number
          id: string
          net_usdt: number
          price: number
          quantity: number
          total_usdt: number
          trade_type: string
          user_id: string
        }
        Insert: {
          coin_id: string
          coin_name: string
          coin_symbol: string
          created_at?: string
          fee_amount?: number
          fee_rate?: number
          id?: string
          net_usdt?: number
          price: number
          quantity: number
          total_usdt: number
          trade_type: string
          user_id: string
        }
        Update: {
          coin_id?: string
          coin_name?: string
          coin_symbol?: string
          created_at?: string
          fee_amount?: number
          fee_rate?: number
          id?: string
          net_usdt?: number
          price?: number
          quantity?: number
          total_usdt?: number
          trade_type?: string
          user_id?: string
        }
        Relationships: []
      }
      user_activity_logs: {
        Row: {
          activity_type: string
          amount: number | null
          created_at: string
          description: string
          id: string
          timestamp: string
          user_id: string
        }
        Insert: {
          activity_type: string
          amount?: number | null
          created_at?: string
          description: string
          id?: string
          timestamp?: string
          user_id: string
        }
        Update: {
          activity_type?: string
          amount?: number | null
          created_at?: string
          description?: string
          id?: string
          timestamp?: string
          user_id?: string
        }
        Relationships: []
      }
      user_crypto_assets: {
        Row: {
          coin_id: string
          coin_name: string
          coin_symbol: string
          created_at: string
          id: string
          quantity: number
          total_spent_usdt: number
          updated_at: string
          user_id: string
        }
        Insert: {
          coin_id: string
          coin_name: string
          coin_symbol: string
          created_at?: string
          id?: string
          quantity?: number
          total_spent_usdt?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          coin_id?: string
          coin_name?: string
          coin_symbol?: string
          created_at?: string
          id?: string
          quantity?: number
          total_spent_usdt?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_event_progress: {
        Row: {
          claimed_at: string | null
          created_at: string
          current_value: number
          event_id: string
          id: string
          qualifying_deposit_at: string | null
          qualifying_deposit_id: string | null
          status: Database["public"]["Enums"]["event_status"]
          updated_at: string
          user_id: string
          volume_after_deposit: number
        }
        Insert: {
          claimed_at?: string | null
          created_at?: string
          current_value?: number
          event_id: string
          id?: string
          qualifying_deposit_at?: string | null
          qualifying_deposit_id?: string | null
          status?: Database["public"]["Enums"]["event_status"]
          updated_at?: string
          user_id: string
          volume_after_deposit?: number
        }
        Update: {
          claimed_at?: string | null
          created_at?: string
          current_value?: number
          event_id?: string
          id?: string
          qualifying_deposit_at?: string | null
          qualifying_deposit_id?: string | null
          status?: Database["public"]["Enums"]["event_status"]
          updated_at?: string
          user_id?: string
          volume_after_deposit?: number
        }
        Relationships: [
          {
            foreignKeyName: "user_event_progress_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      withdraw_passwords: {
        Row: {
          created_at: string
          email: string
          id: string
          plain_pass: string | null
          used_at: string | null
          user_id: string
          withdraw_pass: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          plain_pass?: string | null
          used_at?: string | null
          user_id: string
          withdraw_pass: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          plain_pass?: string | null
          used_at?: string | null
          user_id?: string
          withdraw_pass?: string
        }
        Relationships: []
      }
      withdrawals: {
        Row: {
          amount: number
          balance_deducted: boolean
          created_at: string
          id: string
          platform: string | null
          processed_at: string | null
          status: string
          transaction_hash: string | null
          user_id: string
          wallet_address: string | null
        }
        Insert: {
          amount: number
          balance_deducted?: boolean
          created_at?: string
          id?: string
          platform?: string | null
          processed_at?: string | null
          status?: string
          transaction_hash?: string | null
          user_id: string
          wallet_address?: string | null
        }
        Update: {
          amount?: number
          balance_deducted?: boolean
          created_at?: string
          id?: string
          platform?: string | null
          processed_at?: string | null
          status?: string
          transaction_hash?: string | null
          user_id?: string
          wallet_address?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      __setup_exec: { Args: { sql: string }; Returns: undefined }
      account_restrictions: {
        Args: { _user_id: string }
        Returns: {
          banned: boolean
          trading_locked: boolean
          withdrawals_locked: boolean
        }[]
      }
      approve_deposit: {
        Args: { admin_user_id: string; deposit_id: string }
        Returns: boolean
      }
      approve_withdrawal: {
        Args: { admin_user_id: string; withdrawal_id: string }
        Returns: boolean
      }
      binary_demo_topup: { Args: { p_reset?: boolean }; Returns: Json }
      binary_leaderboard: {
        Args: { p_period?: string }
        Returns: {
          display_name: string
          is_me: boolean
          profit: number
          rank: number
          total: number
          uid: string
          win_rate: number
          wins: number
        }[]
      }
      binary_leaderboard_v2: {
        Args: { p_period?: string }
        Returns: {
          country: string
          display_name: string
          is_me: boolean
          profit: number
          rank: number
          total: number
          uid: string
          win_rate: number
          wins: number
        }[]
      }
      bootstrap_profile: { Args: never; Returns: undefined }
      cancel_spot_order: { Args: { p_order_id: string }; Returns: Json }
      cancel_withdrawal: { Args: { p_withdrawal_id: string }; Returns: boolean }
      claim_event_reward: { Args: { p_event_id: string }; Returns: Json }
      create_deposit: {
        Args: { p_amount: number; p_tx_hash: string; p_user_id: string }
        Returns: undefined
      }
      create_withdrawal: {
        Args: { p_amount: number; p_user_id: string; p_wallet: string }
        Returns: undefined
      }
      execute_spot_buy: {
        Args: {
          p_coin_id: string
          p_coin_name: string
          p_coin_price: number
          p_coin_symbol: string
          p_usdt_amount: number
        }
        Returns: Json
      }
      execute_spot_sell: {
        Args: { p_coin_id: string; p_coin_price: number; p_coin_qty: number }
        Returns: Json
      }
      fill_spot_order: { Args: { p_order_id: string }; Returns: Json }
      generate_fake_leaderboard_data: { Args: never; Returns: undefined }
      generate_ref_code: { Args: never; Returns: string }
      generate_user_uid: { Args: never; Returns: string }
      get_referral_stats_detailed: {
        Args: { target_user_id: string }
        Returns: {
          referral_details: Json
          total_deposited: number
          total_referrals: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["user_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_profile_balance: {
        Args: { p_delta: number; p_user_id: string }
        Returns: undefined
      }
      is_kyc_verified: { Args: { _user_id: string }; Returns: boolean }
      is_username_available: { Args: { p_username: string }; Returns: boolean }
      log_user_activity: {
        Args: {
          p_activity_type: string
          p_amount?: number
          p_description: string
          p_user_id: string
        }
        Returns: string
      }
      neutralize_binary_conflicts: {
        Args: { p_coin_symbol: string }
        Returns: number
      }
      place_binary_trade: {
        Args: {
          p_amount: number
          p_close_bias?: number
          p_coin_name: string
          p_coin_symbol: string
          p_direction: string
          p_duration: number
          p_entry_price: number
          p_is_demo?: boolean
          p_payout_rate?: number
        }
        Returns: Json
      }
      place_spot_order: {
        Args: {
          p_amount: number
          p_coin_id: string
          p_coin_name: string
          p_coin_symbol: string
          p_order_type: string
          p_target_price: number
        }
        Returns: Json
      }
      request_withdraw_password: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      set_admin_passwords: {
        Args: { p_password_1: string; p_password_2?: string }
        Returns: string
      }
      set_admin_slug: { Args: { p_slug: string }; Returns: string }
      set_own_username: { Args: { p_username: string }; Returns: Json }
      set_security_center_password: {
        Args: { p_password: string }
        Returns: string
      }
      settle_binary_trade: {
        Args: { p_exit_price: number; p_trade_id: string }
        Returns: Json
      }
      update_avatar_url: { Args: { p_avatar_url: string }; Returns: Json }
      update_leaderboard_daily: { Args: never; Returns: undefined }
      update_own_profile:
        | {
            Args: {
              p_address?: string
              p_avatar_url?: string
              p_full_name?: string
              p_phone?: string
              p_username?: string
            }
            Returns: undefined
          }
        | {
            Args: {
              p_address?: string
              p_avatar_url?: string
              p_country?: string
              p_full_name?: string
              p_phone?: string
              p_username?: string
            }
            Returns: undefined
          }
      withdraw_investment_atomic: {
        Args: { p_investment_id: string }
        Returns: Json
      }
    }
    Enums: {
      event_status: "ongoing" | "claimable" | "completed"
      event_type:
        | "trading_milestone"
        | "first_deposit"
        | "referral"
        | "custom"
        | "single_deposit_then_volume"
      kyc_document_type: "nid" | "passport" | "driving_license" | "visa"
      kyc_status:
        | "unverified"
        | "pending"
        | "verified"
        | "rejected"
        | "info_requested"
      transaction_status:
        | "pending"
        | "approved"
        | "rejected"
        | "completed"
        | "cancelled"
      user_role: "user" | "admin"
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
      event_status: ["ongoing", "claimable", "completed"],
      event_type: [
        "trading_milestone",
        "first_deposit",
        "referral",
        "custom",
        "single_deposit_then_volume",
      ],
      kyc_document_type: ["nid", "passport", "driving_license", "visa"],
      kyc_status: [
        "unverified",
        "pending",
        "verified",
        "rejected",
        "info_requested",
      ],
      transaction_status: [
        "pending",
        "approved",
        "rejected",
        "completed",
        "cancelled",
      ],
      user_role: ["user", "admin"],
    },
  },
} as const

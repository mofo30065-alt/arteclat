export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      artist_follows: {
        Row: {
          artist_id: string;
          created_at: string;
          email: string;
          last_notified_at: string | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          artist_id: string;
          created_at?: string;
          email: string;
          last_notified_at?: string | null;
          user_id?: string | null;
        };
        Update: {
          artist_id?: string;
          created_at?: string;
          email?: string;
          last_notified_at?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "artist_follows_artist_id_fkey";
            columns: ["artist_id"];
            isOneToOne: false;
            referencedRelation: "artists";
            referencedColumns: ["id"];
          },
        ];
      };
      artists: {
        Row: {
          bio_html: string | null;
          created_at: string;
          disciplines: string[];
          featured: boolean;
          id: string;
          links: Json | null;
          name: string;
          photo_path: string | null;
          slug: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          bio_html?: string | null;
          created_at?: string;
          disciplines?: string[];
          featured?: boolean;
          id?: string;
          links?: Json | null;
          name: string;
          photo_path?: string | null;
          slug: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          bio_html?: string | null;
          created_at?: string;
          disciplines?: string[];
          featured?: boolean;
          id?: string;
          links?: Json | null;
          name?: string;
          photo_path?: string | null;
          slug?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      artwork_categories: {
        Row: {
          artwork_id: string;
          category_id: string;
          position: number;
        };
        ComputedFields: never;
        Insert: {
          artwork_id: string;
          category_id: string;
          position?: number;
        };
        Update: {
          artwork_id?: string;
          category_id?: string;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: "artwork_categories_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "artworks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "artwork_categories_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "v_artworks_public";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "artwork_categories_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "artwork_categories_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "v_category_counts";
            referencedColumns: ["category_id"];
          },
        ];
      };
      artwork_images: {
        Row: {
          alt: string | null;
          artwork_id: string;
          created_at: string;
          height: number | null;
          id: string;
          is_in_situ: boolean;
          path: string;
          position: number;
          updated_at: string;
          width: number | null;
        };
        ComputedFields: never;
        Insert: {
          alt?: string | null;
          artwork_id: string;
          created_at?: string;
          height?: number | null;
          id?: string;
          is_in_situ?: boolean;
          path: string;
          position?: number;
          updated_at?: string;
          width?: number | null;
        };
        Update: {
          alt?: string | null;
          artwork_id?: string;
          created_at?: string;
          height?: number | null;
          id?: string;
          is_in_situ?: boolean;
          path?: string;
          position?: number;
          updated_at?: string;
          width?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "artwork_images_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "artworks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "artwork_images_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "v_artworks_public";
            referencedColumns: ["id"];
          },
        ];
      };
      artwork_variants: {
        Row: {
          artwork_id: string;
          created_at: string;
          enabled: boolean;
          finish: string | null;
          height_cm: number | null;
          id: string;
          label: string;
          position: number;
          price_cents: number;
          sku: string | null;
          updated_at: string;
          width_cm: number | null;
        };
        ComputedFields: never;
        Insert: {
          artwork_id: string;
          created_at?: string;
          enabled?: boolean;
          finish?: string | null;
          height_cm?: number | null;
          id?: string;
          label: string;
          position?: number;
          price_cents: number;
          sku?: string | null;
          updated_at?: string;
          width_cm?: number | null;
        };
        Update: {
          artwork_id?: string;
          created_at?: string;
          enabled?: boolean;
          finish?: string | null;
          height_cm?: number | null;
          id?: string;
          label?: string;
          position?: number;
          price_cents?: number;
          sku?: string | null;
          updated_at?: string;
          width_cm?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "artwork_variants_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "artworks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "artwork_variants_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "v_artworks_public";
            referencedColumns: ["id"];
          },
        ];
      };
      artworks: {
        Row: {
          accordions: Json | null;
          artist_id: string;
          catalogue_id: string;
          certificate_number: string | null;
          colors: string[];
          compare_at_cents: number | null;
          created_at: string;
          depth_cm: number | null;
          description_html: string | null;
          edition_number: string | null;
          edition_size: number | null;
          format: string | null;
          height_cm: number | null;
          id: string;
          kind: Database["public"]["Enums"]["artwork_kind"];
          orientation: string | null;
          price_cents: number;
          published_at: string | null;
          reference: string | null;
          reserved_order_id: string | null;
          reserved_until: string | null;
          search: unknown;
          seo_description: string | null;
          seo_title: string | null;
          signature: string | null;
          slug: string;
          source_url: string | null;
          status: Database["public"]["Enums"]["artwork_status"];
          stock: number;
          style: string | null;
          subject: string | null;
          summary_html: string | null;
          support: string | null;
          tags: string[];
          technique: string | null;
          title: string;
          type_label: string | null;
          updated_at: string;
          width_cm: number | null;
        };
        ComputedFields: never;
        Insert: {
          accordions?: Json | null;
          artist_id: string;
          catalogue_id: string;
          certificate_number?: string | null;
          colors?: string[];
          compare_at_cents?: number | null;
          created_at?: string;
          depth_cm?: number | null;
          description_html?: string | null;
          edition_number?: string | null;
          edition_size?: number | null;
          format?: string | null;
          height_cm?: number | null;
          id?: string;
          kind?: Database["public"]["Enums"]["artwork_kind"];
          orientation?: string | null;
          price_cents: number;
          published_at?: string | null;
          reference?: string | null;
          reserved_order_id?: string | null;
          reserved_until?: string | null;
          search?: unknown;
          seo_description?: string | null;
          seo_title?: string | null;
          signature?: string | null;
          slug: string;
          source_url?: string | null;
          status?: Database["public"]["Enums"]["artwork_status"];
          stock?: number;
          style?: string | null;
          subject?: string | null;
          summary_html?: string | null;
          support?: string | null;
          tags?: string[];
          technique?: string | null;
          title: string;
          type_label?: string | null;
          updated_at?: string;
          width_cm?: number | null;
        };
        Update: {
          accordions?: Json | null;
          artist_id?: string;
          catalogue_id?: string;
          certificate_number?: string | null;
          colors?: string[];
          compare_at_cents?: number | null;
          created_at?: string;
          depth_cm?: number | null;
          description_html?: string | null;
          edition_number?: string | null;
          edition_size?: number | null;
          format?: string | null;
          height_cm?: number | null;
          id?: string;
          kind?: Database["public"]["Enums"]["artwork_kind"];
          orientation?: string | null;
          price_cents?: number;
          published_at?: string | null;
          reference?: string | null;
          reserved_order_id?: string | null;
          reserved_until?: string | null;
          search?: unknown;
          seo_description?: string | null;
          seo_title?: string | null;
          signature?: string | null;
          slug?: string;
          source_url?: string | null;
          status?: Database["public"]["Enums"]["artwork_status"];
          stock?: number;
          style?: string | null;
          subject?: string | null;
          summary_html?: string | null;
          support?: string | null;
          tags?: string[];
          technique?: string | null;
          title?: string;
          type_label?: string | null;
          updated_at?: string;
          width_cm?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "artworks_artist_id_fkey";
            columns: ["artist_id"];
            isOneToOne: false;
            referencedRelation: "artists";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "artworks_catalogue_id_fkey";
            columns: ["catalogue_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "artworks_catalogue_id_fkey";
            columns: ["catalogue_id"];
            isOneToOne: false;
            referencedRelation: "v_category_counts";
            referencedColumns: ["category_id"];
          },
          {
            foreignKeyName: "artworks_reserved_order_fk";
            columns: ["reserved_order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_log: {
        Row: {
          action: string;
          actor: string | null;
          after: Json | null;
          before: Json | null;
          created_at: string;
          entity: string | null;
          entity_id: string | null;
          id: number;
          ip: unknown;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor?: string | null;
          after?: Json | null;
          before?: Json | null;
          created_at?: string;
          entity?: string | null;
          entity_id?: string | null;
          id?: never;
          ip?: unknown;
        };
        Update: {
          action?: string;
          actor?: string | null;
          after?: Json | null;
          before?: Json | null;
          created_at?: string;
          entity?: string | null;
          entity_id?: string | null;
          id?: never;
          ip?: unknown;
        };
        Relationships: [];
      };
      availability_alerts: {
        Row: {
          artwork_id: string;
          created_at: string;
          email: string;
          notified_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          artwork_id: string;
          created_at?: string;
          email: string;
          notified_at?: string | null;
        };
        Update: {
          artwork_id?: string;
          created_at?: string;
          email?: string;
          notified_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "availability_alerts_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "artworks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "availability_alerts_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "v_artworks_public";
            referencedColumns: ["id"];
          },
        ];
      };
      categories: {
        Row: {
          created_at: string;
          eyebrow: string | null;
          heading: string | null;
          id: string;
          image_path: string | null;
          intro_html: string | null;
          kind: Database["public"]["Enums"]["category_kind"];
          name: string;
          parent_id: string | null;
          rule: Json | null;
          slug: string;
          sort_order: number;
          source_handle: string | null;
          subheading: string | null;
          updated_at: string;
          visible: boolean;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          eyebrow?: string | null;
          heading?: string | null;
          id?: string;
          image_path?: string | null;
          intro_html?: string | null;
          kind: Database["public"]["Enums"]["category_kind"];
          name: string;
          parent_id?: string | null;
          rule?: Json | null;
          slug: string;
          sort_order?: number;
          source_handle?: string | null;
          subheading?: string | null;
          updated_at?: string;
          visible?: boolean;
        };
        Update: {
          created_at?: string;
          eyebrow?: string | null;
          heading?: string | null;
          id?: string;
          image_path?: string | null;
          intro_html?: string | null;
          kind?: Database["public"]["Enums"]["category_kind"];
          name?: string;
          parent_id?: string | null;
          rule?: Json | null;
          slug?: string;
          sort_order?: number;
          source_handle?: string | null;
          subheading?: string | null;
          updated_at?: string;
          visible?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey";
            columns: ["parent_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "categories_parent_id_fkey";
            columns: ["parent_id"];
            isOneToOne: false;
            referencedRelation: "v_category_counts";
            referencedColumns: ["category_id"];
          },
        ];
      };
      counters: {
        Row: {
          name: string;
          value: number;
        };
        ComputedFields: never;
        Insert: {
          name: string;
          value?: number;
        };
        Update: {
          name?: string;
          value?: number;
        };
        Relationships: [];
      };
      email_outbox: {
        Row: {
          attempts: number;
          created_at: string;
          data: NonNullable<Json>;
          dedupe_key: string | null;
          id: number;
          last_error: string | null;
          order_id: string | null;
          send_after: string;
          sent_at: string | null;
          template: string;
          to_email: string | null;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          created_at?: string;
          data?: NonNullable<Json>;
          dedupe_key?: string | null;
          id?: never;
          last_error?: string | null;
          order_id?: string | null;
          send_after?: string;
          sent_at?: string | null;
          template: string;
          to_email?: string | null;
        };
        Update: {
          attempts?: number;
          created_at?: string;
          data?: NonNullable<Json>;
          dedupe_key?: string | null;
          id?: never;
          last_error?: string | null;
          order_id?: string | null;
          send_after?: string;
          sent_at?: string | null;
          template?: string;
          to_email?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "email_outbox_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      faq: {
        Row: {
          answer_html: string;
          category: string | null;
          created_at: string;
          id: string;
          position: number;
          question: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          answer_html: string;
          category?: string | null;
          created_at?: string;
          id?: string;
          position?: number;
          question: string;
          updated_at?: string;
        };
        Update: {
          answer_html?: string;
          category?: string | null;
          created_at?: string;
          id?: string;
          position?: number;
          question?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      gift_cards: {
        Row: {
          balance_cents: number;
          code: string;
          created_at: string;
          expires_at: string | null;
          initial_cents: number;
          order_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          balance_cents: number;
          code: string;
          created_at?: string;
          expires_at?: string | null;
          initial_cents: number;
          order_id?: string | null;
          updated_at?: string;
        };
        Update: {
          balance_cents?: number;
          code?: string;
          created_at?: string;
          expires_at?: string | null;
          initial_cents?: number;
          order_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "gift_cards_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      home_sections: {
        Row: {
          content: NonNullable<Json>;
          created_at: string;
          enabled: boolean;
          id: string;
          position: number;
          type: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          content?: NonNullable<Json>;
          created_at?: string;
          enabled?: boolean;
          id?: string;
          position?: number;
          type: string;
          updated_at?: string;
        };
        Update: {
          content?: NonNullable<Json>;
          created_at?: string;
          enabled?: boolean;
          id?: string;
          position?: number;
          type?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      menus: {
        Row: {
          content: NonNullable<Json>;
          created_at: string;
          id: string;
          location: string;
          position: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          content?: NonNullable<Json>;
          created_at?: string;
          id?: string;
          location: string;
          position?: number;
          updated_at?: string;
        };
        Update: {
          content?: NonNullable<Json>;
          created_at?: string;
          id?: string;
          location?: string;
          position?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      newsletter_subscribers: {
        Row: {
          confirmed_at: string | null;
          consent_at: string | null;
          created_at: string;
          email: string;
          ip: unknown;
          source: string | null;
          unsubscribed_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          confirmed_at?: string | null;
          consent_at?: string | null;
          created_at?: string;
          email: string;
          ip?: unknown;
          source?: string | null;
          unsubscribed_at?: string | null;
        };
        Update: {
          confirmed_at?: string | null;
          consent_at?: string | null;
          created_at?: string;
          email?: string;
          ip?: unknown;
          source?: string | null;
          unsubscribed_at?: string | null;
        };
        Relationships: [];
      };
      order_events: {
        Row: {
          actor: string | null;
          created_at: string;
          data: Json | null;
          id: number;
          message: string | null;
          order_id: string;
          type: string;
          visibility: string;
        };
        ComputedFields: never;
        Insert: {
          actor?: string | null;
          created_at?: string;
          data?: Json | null;
          id?: never;
          message?: string | null;
          order_id: string;
          type: string;
          visibility?: string;
        };
        Update: {
          actor?: string | null;
          created_at?: string;
          data?: Json | null;
          id?: never;
          message?: string | null;
          order_id?: string;
          type?: string;
          visibility?: string;
        };
        Relationships: [
          {
            foreignKeyName: "order_events_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      order_items: {
        Row: {
          artwork_id: string | null;
          created_at: string;
          id: string;
          order_id: string;
          quantity: number;
          snapshot: NonNullable<Json>;
          unit_price_cents: number;
          variant_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          artwork_id?: string | null;
          created_at?: string;
          id?: string;
          order_id: string;
          quantity?: number;
          snapshot: NonNullable<Json>;
          unit_price_cents: number;
          variant_id?: string | null;
        };
        Update: {
          artwork_id?: string | null;
          created_at?: string;
          id?: string;
          order_id?: string;
          quantity?: number;
          snapshot?: NonNullable<Json>;
          unit_price_cents?: number;
          variant_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "order_items_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "artworks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "v_artworks_public";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "artwork_variants";
            referencedColumns: ["id"];
          },
        ];
      };
      order_notes: {
        Row: {
          author: string | null;
          body: string;
          created_at: string;
          id: number;
          order_id: string;
        };
        ComputedFields: never;
        Insert: {
          author?: string | null;
          body: string;
          created_at?: string;
          id?: never;
          order_id: string;
        };
        Update: {
          author?: string | null;
          body?: string;
          created_at?: string;
          id?: never;
          order_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "order_notes_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      orders: {
        Row: {
          accepted_terms_at: string;
          access_token: string;
          amount_received_cents: number;
          billing_address: NonNullable<Json>;
          cancel_reason: string | null;
          cancelled_at: string | null;
          carrier: string | null;
          certificate_paths: Json | null;
          company: Json | null;
          created_at: string;
          customer_note: string | null;
          delivered_at: string | null;
          discount_cents: number;
          email: string;
          first_name: string | null;
          gift_card_code: string | null;
          id: string;
          invoice_number: string | null;
          invoice_path: string | null;
          last_name: string | null;
          marketing: Json | null;
          number: string;
          paid_at: string | null;
          payment_reference: string;
          phone: string | null;
          proforma_path: string | null;
          refunded_at: string | null;
          refunded_cents: number;
          reminder_48h_sent_at: string | null;
          reminder_last_day_sent_at: string | null;
          reserved_until: string;
          shipped_at: string | null;
          shipping_address: NonNullable<Json>;
          shipping_cents: number;
          status: Database["public"]["Enums"]["order_status"];
          subtotal_cents: number;
          terms_version: string;
          total_cents: number;
          tracking_number: string | null;
          tracking_url: string | null;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          accepted_terms_at: string;
          access_token?: string;
          amount_received_cents?: number;
          billing_address: NonNullable<Json>;
          cancel_reason?: string | null;
          cancelled_at?: string | null;
          carrier?: string | null;
          certificate_paths?: Json | null;
          company?: Json | null;
          created_at?: string;
          customer_note?: string | null;
          delivered_at?: string | null;
          discount_cents?: number;
          email: string;
          first_name?: string | null;
          gift_card_code?: string | null;
          id?: string;
          invoice_number?: string | null;
          invoice_path?: string | null;
          last_name?: string | null;
          marketing?: Json | null;
          number: string;
          paid_at?: string | null;
          payment_reference: string;
          phone?: string | null;
          proforma_path?: string | null;
          refunded_at?: string | null;
          refunded_cents?: number;
          reminder_48h_sent_at?: string | null;
          reminder_last_day_sent_at?: string | null;
          reserved_until: string;
          shipped_at?: string | null;
          shipping_address: NonNullable<Json>;
          shipping_cents: number;
          status?: Database["public"]["Enums"]["order_status"];
          subtotal_cents: number;
          terms_version: string;
          total_cents: number;
          tracking_number?: string | null;
          tracking_url?: string | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          accepted_terms_at?: string;
          access_token?: string;
          amount_received_cents?: number;
          billing_address?: NonNullable<Json>;
          cancel_reason?: string | null;
          cancelled_at?: string | null;
          carrier?: string | null;
          certificate_paths?: Json | null;
          company?: Json | null;
          created_at?: string;
          customer_note?: string | null;
          delivered_at?: string | null;
          discount_cents?: number;
          email?: string;
          first_name?: string | null;
          gift_card_code?: string | null;
          id?: string;
          invoice_number?: string | null;
          invoice_path?: string | null;
          last_name?: string | null;
          marketing?: Json | null;
          number?: string;
          paid_at?: string | null;
          payment_reference?: string;
          phone?: string | null;
          proforma_path?: string | null;
          refunded_at?: string | null;
          refunded_cents?: number;
          reminder_48h_sent_at?: string | null;
          reminder_last_day_sent_at?: string | null;
          reserved_until?: string;
          shipped_at?: string | null;
          shipping_address?: NonNullable<Json>;
          shipping_cents?: number;
          status?: Database["public"]["Enums"]["order_status"];
          subtotal_cents?: number;
          terms_version?: string;
          total_cents?: number;
          tracking_number?: string | null;
          tracking_url?: string | null;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      page_versions: {
        Row: {
          body_html: string | null;
          created_at: string;
          id: number;
          seo: Json | null;
          slug: string;
          title: string;
          updated_by: string | null;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          body_html?: string | null;
          created_at?: string;
          id?: never;
          seo?: Json | null;
          slug: string;
          title: string;
          updated_by?: string | null;
          version: number;
        };
        Update: {
          body_html?: string | null;
          created_at?: string;
          id?: never;
          seo?: Json | null;
          slug?: string;
          title?: string;
          updated_by?: string | null;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "page_versions_slug_fkey";
            columns: ["slug"];
            isOneToOne: false;
            referencedRelation: "pages";
            referencedColumns: ["slug"];
          },
        ];
      };
      page_views: {
        Row: {
          artwork_id: string | null;
          country: string | null;
          created_at: string;
          day: string;
          device: string | null;
          id: number;
          path: string;
          referrer_host: string | null;
          utm_campaign: string | null;
          utm_medium: string | null;
          utm_source: string | null;
          visitor_hash: string;
        };
        ComputedFields: never;
        Insert: {
          artwork_id?: string | null;
          country?: string | null;
          created_at?: string;
          day?: string;
          device?: string | null;
          id?: never;
          path: string;
          referrer_host?: string | null;
          utm_campaign?: string | null;
          utm_medium?: string | null;
          utm_source?: string | null;
          visitor_hash: string;
        };
        Update: {
          artwork_id?: string | null;
          country?: string | null;
          created_at?: string;
          day?: string;
          device?: string | null;
          id?: never;
          path?: string;
          referrer_host?: string | null;
          utm_campaign?: string | null;
          utm_medium?: string | null;
          utm_source?: string | null;
          visitor_hash?: string;
        };
        Relationships: [
          {
            foreignKeyName: "page_views_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "artworks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "page_views_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "v_artworks_public";
            referencedColumns: ["id"];
          },
        ];
      };
      pages: {
        Row: {
          body_html: string | null;
          created_at: string;
          kind: string;
          seo: Json | null;
          slug: string;
          title: string;
          updated_at: string;
          updated_by: string | null;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          body_html?: string | null;
          created_at?: string;
          kind?: string;
          seo?: Json | null;
          slug: string;
          title: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Update: {
          body_html?: string | null;
          created_at?: string;
          kind?: string;
          seo?: Json | null;
          slug?: string;
          title?: string;
          updated_at?: string;
          updated_by?: string | null;
          version?: number;
        };
        Relationships: [];
      };
      payments: {
        Row: {
          amount_cents: number;
          created_at: string;
          created_by: string | null;
          id: string;
          note: string | null;
          order_id: string;
          received_on: string;
          statement_line: string | null;
          transfer_type: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          note?: string | null;
          order_id: string;
          received_on: string;
          statement_line?: string | null;
          transfer_type?: string | null;
        };
        Update: {
          amount_cents?: number;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          note?: string | null;
          order_id?: string;
          received_on?: string;
          statement_line?: string | null;
          transfer_type?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          first_name: string | null;
          id: string;
          last_name: string | null;
          phone: string | null;
          role: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          first_name?: string | null;
          id: string;
          last_name?: string | null;
          phone?: string | null;
          role?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          first_name?: string | null;
          id?: string;
          last_name?: string | null;
          phone?: string | null;
          role?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      reviews: {
        Row: {
          author: string;
          body: string | null;
          created_at: string;
          id: string;
          order_id: string | null;
          published: boolean;
          rating: number;
          reviewed_at: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          author: string;
          body?: string | null;
          created_at?: string;
          id?: string;
          order_id?: string | null;
          published?: boolean;
          rating: number;
          reviewed_at?: string | null;
          updated_at?: string;
        };
        Update: {
          author?: string;
          body?: string | null;
          created_at?: string;
          id?: string;
          order_id?: string | null;
          published?: boolean;
          rating?: number;
          reviewed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reviews_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      settings: {
        Row: {
          data: NonNullable<Json>;
          id: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          data: NonNullable<Json>;
          id?: number;
          updated_at?: string;
        };
        Update: {
          data?: NonNullable<Json>;
          id?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      wishlists: {
        Row: {
          artwork_id: string;
          created_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          artwork_id: string;
          created_at?: string;
          user_id: string;
        };
        Update: {
          artwork_id?: string;
          created_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "wishlists_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "artworks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "wishlists_artwork_id_fkey";
            columns: ["artwork_id"];
            isOneToOne: false;
            referencedRelation: "v_artworks_public";
            referencedColumns: ["id"];
          },
        ];
      };
      withdrawals: {
        Row: {
          acknowledged_at: string | null;
          created_at: string;
          declaration: string;
          email: string;
          first_name: string;
          iban: string | null;
          id: string;
          ip: unknown;
          last_name: string;
          order_id: string;
        };
        ComputedFields: never;
        Insert: {
          acknowledged_at?: string | null;
          created_at?: string;
          declaration: string;
          email: string;
          first_name: string;
          iban?: string | null;
          id?: string;
          ip?: unknown;
          last_name: string;
          order_id: string;
        };
        Update: {
          acknowledged_at?: string | null;
          created_at?: string;
          declaration?: string;
          email?: string;
          first_name?: string;
          iban?: string | null;
          id?: string;
          ip?: unknown;
          last_name?: string;
          order_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "withdrawals_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      v_artworks_public: {
        Row: {
          artist_id: string | null;
          artist_name: string | null;
          artist_slug: string | null;
          catalogue_id: string | null;
          catalogue_slug: string | null;
          colors: string[] | null;
          compare_at_cents: number | null;
          depth_cm: number | null;
          edition_number: string | null;
          edition_size: number | null;
          format: string | null;
          height_cm: number | null;
          id: string | null;
          image_alt: string | null;
          image_height: number | null;
          image_path: string | null;
          image_width: number | null;
          image2_path: string | null;
          kind: Database["public"]["Enums"]["artwork_kind"] | null;
          orientation: string | null;
          price_cents: number | null;
          published_at: string | null;
          reference: string | null;
          reserved_until: string | null;
          signature: string | null;
          slug: string | null;
          status: Database["public"]["Enums"]["artwork_status"] | null;
          stock: number | null;
          style: string | null;
          subject: string | null;
          support: string | null;
          tags: string[] | null;
          technique: string | null;
          title: string | null;
          type_label: string | null;
          width_cm: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "artworks_artist_id_fkey";
            columns: ["artist_id"];
            isOneToOne: false;
            referencedRelation: "artists";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "artworks_catalogue_id_fkey";
            columns: ["catalogue_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "artworks_catalogue_id_fkey";
            columns: ["catalogue_id"];
            isOneToOne: false;
            referencedRelation: "v_category_counts";
            referencedColumns: ["category_id"];
          },
        ];
      };
      v_category_counts: {
        Row: {
          available_count: number | null;
          category_id: string | null;
          slug: string | null;
          total_count: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Functions: {
      add_order_note: {
        Args: { p_body: string; p_order_id: string };
        Returns: undefined;
      };
      admin_customers: {
        Args: { p_limit?: number; p_search?: string };
        Returns: {
          account_created_at: string;
          email: string;
          first_name: string;
          has_account: boolean;
          last_name: string;
          last_order_at: string;
          newsletter: boolean;
          orders_count: number;
        }[];
      };
      admin_mark_artwork_sold: {
        Args: { p_artwork_id: string };
        Returns: {
          accordions: Json | null;
          artist_id: string;
          catalogue_id: string;
          certificate_number: string | null;
          colors: string[];
          compare_at_cents: number | null;
          created_at: string;
          depth_cm: number | null;
          description_html: string | null;
          edition_number: string | null;
          edition_size: number | null;
          format: string | null;
          height_cm: number | null;
          id: string;
          kind: Database["public"]["Enums"]["artwork_kind"];
          orientation: string | null;
          price_cents: number;
          published_at: string | null;
          reference: string | null;
          reserved_order_id: string | null;
          reserved_until: string | null;
          search: unknown;
          seo_description: string | null;
          seo_title: string | null;
          signature: string | null;
          slug: string;
          source_url: string | null;
          status: Database["public"]["Enums"]["artwork_status"];
          stock: number;
          style: string | null;
          subject: string | null;
          summary_html: string | null;
          support: string | null;
          tags: string[];
          technique: string | null;
          title: string;
          type_label: string | null;
          updated_at: string;
          width_cm: number | null;
        };
        SetofOptions: {
          from: "*";
          to: "artworks";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      admin_release_artwork: {
        Args: { p_artwork_id: string };
        Returns: {
          accordions: Json | null;
          artist_id: string;
          catalogue_id: string;
          certificate_number: string | null;
          colors: string[];
          compare_at_cents: number | null;
          created_at: string;
          depth_cm: number | null;
          description_html: string | null;
          edition_number: string | null;
          edition_size: number | null;
          format: string | null;
          height_cm: number | null;
          id: string;
          kind: Database["public"]["Enums"]["artwork_kind"];
          orientation: string | null;
          price_cents: number;
          published_at: string | null;
          reference: string | null;
          reserved_order_id: string | null;
          reserved_until: string | null;
          search: unknown;
          seo_description: string | null;
          seo_title: string | null;
          signature: string | null;
          slug: string;
          source_url: string | null;
          status: Database["public"]["Enums"]["artwork_status"];
          stock: number;
          style: string | null;
          subject: string | null;
          summary_html: string | null;
          support: string | null;
          tags: string[];
          technique: string | null;
          title: string;
          type_label: string | null;
          updated_at: string;
          width_cm: number | null;
        };
        SetofOptions: {
          from: "*";
          to: "artworks";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      admin_visit_stats: { Args: { p_days?: number }; Returns: Json };
      cancel_order: {
        Args: { p_order_id: string; p_reason?: string };
        Returns: {
          accepted_terms_at: string;
          access_token: string;
          amount_received_cents: number;
          billing_address: NonNullable<Json>;
          cancel_reason: string | null;
          cancelled_at: string | null;
          carrier: string | null;
          certificate_paths: Json | null;
          company: Json | null;
          created_at: string;
          customer_note: string | null;
          delivered_at: string | null;
          discount_cents: number;
          email: string;
          first_name: string | null;
          gift_card_code: string | null;
          id: string;
          invoice_number: string | null;
          invoice_path: string | null;
          last_name: string | null;
          marketing: Json | null;
          number: string;
          paid_at: string | null;
          payment_reference: string;
          phone: string | null;
          proforma_path: string | null;
          refunded_at: string | null;
          refunded_cents: number;
          reminder_48h_sent_at: string | null;
          reminder_last_day_sent_at: string | null;
          reserved_until: string;
          shipped_at: string | null;
          shipping_address: NonNullable<Json>;
          shipping_cents: number;
          status: Database["public"]["Enums"]["order_status"];
          subtotal_cents: number;
          terms_version: string;
          total_cents: number;
          tracking_number: string | null;
          tracking_url: string | null;
          updated_at: string;
          user_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "orders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      claim_my_orders: { Args: Record<PropertyKey, never>; Returns: number };
      confirm_payment: {
        Args: {
          p_amount_cents: number;
          p_note?: string;
          p_order_id: string;
          p_received_on: string;
          p_transfer_type?: string;
        };
        Returns: {
          accepted_terms_at: string;
          access_token: string;
          amount_received_cents: number;
          billing_address: NonNullable<Json>;
          cancel_reason: string | null;
          cancelled_at: string | null;
          carrier: string | null;
          certificate_paths: Json | null;
          company: Json | null;
          created_at: string;
          customer_note: string | null;
          delivered_at: string | null;
          discount_cents: number;
          email: string;
          first_name: string | null;
          gift_card_code: string | null;
          id: string;
          invoice_number: string | null;
          invoice_path: string | null;
          last_name: string | null;
          marketing: Json | null;
          number: string;
          paid_at: string | null;
          payment_reference: string;
          phone: string | null;
          proforma_path: string | null;
          refunded_at: string | null;
          refunded_cents: number;
          reminder_48h_sent_at: string | null;
          reminder_last_day_sent_at: string | null;
          reserved_until: string;
          shipped_at: string | null;
          shipping_address: NonNullable<Json>;
          shipping_cents: number;
          status: Database["public"]["Enums"]["order_status"];
          subtotal_cents: number;
          terms_version: string;
          total_cents: number;
          tracking_number: string | null;
          tracking_url: string | null;
          updated_at: string;
          user_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "orders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      confirm_statement_payment: {
        Args: {
          p_amount_cents: number;
          p_label?: string;
          p_line_key: string;
          p_order_id: string;
          p_received_on: string;
        };
        Returns: {
          accepted_terms_at: string;
          access_token: string;
          amount_received_cents: number;
          billing_address: NonNullable<Json>;
          cancel_reason: string | null;
          cancelled_at: string | null;
          carrier: string | null;
          certificate_paths: Json | null;
          company: Json | null;
          created_at: string;
          customer_note: string | null;
          delivered_at: string | null;
          discount_cents: number;
          email: string;
          first_name: string | null;
          gift_card_code: string | null;
          id: string;
          invoice_number: string | null;
          invoice_path: string | null;
          last_name: string | null;
          marketing: Json | null;
          number: string;
          paid_at: string | null;
          payment_reference: string;
          phone: string | null;
          proforma_path: string | null;
          refunded_at: string | null;
          refunded_cents: number;
          reminder_48h_sent_at: string | null;
          reminder_last_day_sent_at: string | null;
          reserved_until: string;
          shipped_at: string | null;
          shipping_address: NonNullable<Json>;
          shipping_cents: number;
          status: Database["public"]["Enums"]["order_status"];
          subtotal_cents: number;
          terms_version: string;
          total_cents: number;
          tracking_number: string | null;
          tracking_url: string | null;
          updated_at: string;
          user_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "orders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      create_order: {
        Args: {
          p_billing: Json;
          p_cart: Json;
          p_customer: Json;
          p_meta: Json;
          p_shipping: Json;
        };
        Returns: {
          accepted_terms_at: string;
          access_token: string;
          amount_received_cents: number;
          billing_address: NonNullable<Json>;
          cancel_reason: string | null;
          cancelled_at: string | null;
          carrier: string | null;
          certificate_paths: Json | null;
          company: Json | null;
          created_at: string;
          customer_note: string | null;
          delivered_at: string | null;
          discount_cents: number;
          email: string;
          first_name: string | null;
          gift_card_code: string | null;
          id: string;
          invoice_number: string | null;
          invoice_path: string | null;
          last_name: string | null;
          marketing: Json | null;
          number: string;
          paid_at: string | null;
          payment_reference: string;
          phone: string | null;
          proforma_path: string | null;
          refunded_at: string | null;
          refunded_cents: number;
          reminder_48h_sent_at: string | null;
          reminder_last_day_sent_at: string | null;
          reserved_until: string;
          shipped_at: string | null;
          shipping_address: NonNullable<Json>;
          shipping_cents: number;
          status: Database["public"]["Enums"]["order_status"];
          subtotal_cents: number;
          terms_version: string;
          total_cents: number;
          tracking_number: string | null;
          tracking_url: string | null;
          updated_at: string;
          user_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "orders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      extend_reservation: {
        Args: { p_days: number; p_order_id: string };
        Returns: {
          accepted_terms_at: string;
          access_token: string;
          amount_received_cents: number;
          billing_address: NonNullable<Json>;
          cancel_reason: string | null;
          cancelled_at: string | null;
          carrier: string | null;
          certificate_paths: Json | null;
          company: Json | null;
          created_at: string;
          customer_note: string | null;
          delivered_at: string | null;
          discount_cents: number;
          email: string;
          first_name: string | null;
          gift_card_code: string | null;
          id: string;
          invoice_number: string | null;
          invoice_path: string | null;
          last_name: string | null;
          marketing: Json | null;
          number: string;
          paid_at: string | null;
          payment_reference: string;
          phone: string | null;
          proforma_path: string | null;
          refunded_at: string | null;
          refunded_cents: number;
          reminder_48h_sent_at: string | null;
          reminder_last_day_sent_at: string | null;
          reserved_until: string;
          shipped_at: string | null;
          shipping_address: NonNullable<Json>;
          shipping_cents: number;
          status: Database["public"]["Enums"]["order_status"];
          subtotal_cents: number;
          terms_version: string;
          total_cents: number;
          tracking_number: string | null;
          tracking_url: string | null;
          updated_at: string;
          user_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "orders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      mark_order_delivered: {
        Args: { p_delivered_on?: string; p_order_id: string };
        Returns: {
          accepted_terms_at: string;
          access_token: string;
          amount_received_cents: number;
          billing_address: NonNullable<Json>;
          cancel_reason: string | null;
          cancelled_at: string | null;
          carrier: string | null;
          certificate_paths: Json | null;
          company: Json | null;
          created_at: string;
          customer_note: string | null;
          delivered_at: string | null;
          discount_cents: number;
          email: string;
          first_name: string | null;
          gift_card_code: string | null;
          id: string;
          invoice_number: string | null;
          invoice_path: string | null;
          last_name: string | null;
          marketing: Json | null;
          number: string;
          paid_at: string | null;
          payment_reference: string;
          phone: string | null;
          proforma_path: string | null;
          refunded_at: string | null;
          refunded_cents: number;
          reminder_48h_sent_at: string | null;
          reminder_last_day_sent_at: string | null;
          reserved_until: string;
          shipped_at: string | null;
          shipping_address: NonNullable<Json>;
          shipping_cents: number;
          status: Database["public"]["Enums"]["order_status"];
          subtotal_cents: number;
          terms_version: string;
          total_cents: number;
          tracking_number: string | null;
          tracking_url: string | null;
          updated_at: string;
          user_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "orders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      mark_order_preparing: {
        Args: { p_order_id: string };
        Returns: {
          accepted_terms_at: string;
          access_token: string;
          amount_received_cents: number;
          billing_address: NonNullable<Json>;
          cancel_reason: string | null;
          cancelled_at: string | null;
          carrier: string | null;
          certificate_paths: Json | null;
          company: Json | null;
          created_at: string;
          customer_note: string | null;
          delivered_at: string | null;
          discount_cents: number;
          email: string;
          first_name: string | null;
          gift_card_code: string | null;
          id: string;
          invoice_number: string | null;
          invoice_path: string | null;
          last_name: string | null;
          marketing: Json | null;
          number: string;
          paid_at: string | null;
          payment_reference: string;
          phone: string | null;
          proforma_path: string | null;
          refunded_at: string | null;
          refunded_cents: number;
          reminder_48h_sent_at: string | null;
          reminder_last_day_sent_at: string | null;
          reserved_until: string;
          shipped_at: string | null;
          shipping_address: NonNullable<Json>;
          shipping_cents: number;
          status: Database["public"]["Enums"]["order_status"];
          subtotal_cents: number;
          terms_version: string;
          total_cents: number;
          tracking_number: string | null;
          tracking_url: string | null;
          updated_at: string;
          user_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "orders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      process_reservations: { Args: { p_now?: string }; Returns: Json };
      public_settings: { Args: Record<PropertyKey, never>; Returns: Json };
      queue_artist_digests: { Args: { p_now?: string }; Returns: number };
      rate_limit_hit: {
        Args: { p_key: string; p_max: number; p_window_seconds: number };
        Returns: boolean;
      };
      reactivate_order: {
        Args: { p_order_id: string };
        Returns: {
          accepted_terms_at: string;
          access_token: string;
          amount_received_cents: number;
          billing_address: NonNullable<Json>;
          cancel_reason: string | null;
          cancelled_at: string | null;
          carrier: string | null;
          certificate_paths: Json | null;
          company: Json | null;
          created_at: string;
          customer_note: string | null;
          delivered_at: string | null;
          discount_cents: number;
          email: string;
          first_name: string | null;
          gift_card_code: string | null;
          id: string;
          invoice_number: string | null;
          invoice_path: string | null;
          last_name: string | null;
          marketing: Json | null;
          number: string;
          paid_at: string | null;
          payment_reference: string;
          phone: string | null;
          proforma_path: string | null;
          refunded_at: string | null;
          refunded_cents: number;
          reminder_48h_sent_at: string | null;
          reminder_last_day_sent_at: string | null;
          reserved_until: string;
          shipped_at: string | null;
          shipping_address: NonNullable<Json>;
          shipping_cents: number;
          status: Database["public"]["Enums"]["order_status"];
          subtotal_cents: number;
          terms_version: string;
          total_cents: number;
          tracking_number: string | null;
          tracking_url: string | null;
          updated_at: string;
          user_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "orders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      refund_order: {
        Args: {
          p_amount_cents: number;
          p_note?: string;
          p_order_id: string;
          p_refunded_on?: string;
          p_restock?: boolean;
        };
        Returns: {
          accepted_terms_at: string;
          access_token: string;
          amount_received_cents: number;
          billing_address: NonNullable<Json>;
          cancel_reason: string | null;
          cancelled_at: string | null;
          carrier: string | null;
          certificate_paths: Json | null;
          company: Json | null;
          created_at: string;
          customer_note: string | null;
          delivered_at: string | null;
          discount_cents: number;
          email: string;
          first_name: string | null;
          gift_card_code: string | null;
          id: string;
          invoice_number: string | null;
          invoice_path: string | null;
          last_name: string | null;
          marketing: Json | null;
          number: string;
          paid_at: string | null;
          payment_reference: string;
          phone: string | null;
          proforma_path: string | null;
          refunded_at: string | null;
          refunded_cents: number;
          reminder_48h_sent_at: string | null;
          reminder_last_day_sent_at: string | null;
          reserved_until: string;
          shipped_at: string | null;
          shipping_address: NonNullable<Json>;
          shipping_cents: number;
          status: Database["public"]["Enums"]["order_status"];
          subtotal_cents: number;
          terms_version: string;
          total_cents: number;
          tracking_number: string | null;
          tracking_url: string | null;
          updated_at: string;
          user_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "orders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      request_withdrawal: {
        Args: {
          p_email: string;
          p_first_name: string;
          p_iban?: string;
          p_ip?: unknown;
          p_last_name: string;
          p_order_number: string;
        };
        Returns: Json;
      };
      search_catalog: {
        Args: { max_artworks?: number; q: string };
        Returns: Json;
      };
      send_payment_reminder: {
        Args: { p_order_id: string };
        Returns: {
          accepted_terms_at: string;
          access_token: string;
          amount_received_cents: number;
          billing_address: NonNullable<Json>;
          cancel_reason: string | null;
          cancelled_at: string | null;
          carrier: string | null;
          certificate_paths: Json | null;
          company: Json | null;
          created_at: string;
          customer_note: string | null;
          delivered_at: string | null;
          discount_cents: number;
          email: string;
          first_name: string | null;
          gift_card_code: string | null;
          id: string;
          invoice_number: string | null;
          invoice_path: string | null;
          last_name: string | null;
          marketing: Json | null;
          number: string;
          paid_at: string | null;
          payment_reference: string;
          phone: string | null;
          proforma_path: string | null;
          refunded_at: string | null;
          refunded_cents: number;
          reminder_48h_sent_at: string | null;
          reminder_last_day_sent_at: string | null;
          reserved_until: string;
          shipped_at: string | null;
          shipping_address: NonNullable<Json>;
          shipping_cents: number;
          status: Database["public"]["Enums"]["order_status"];
          subtotal_cents: number;
          terms_version: string;
          total_cents: number;
          tracking_number: string | null;
          tracking_url: string | null;
          updated_at: string;
          user_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "orders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      ship_order: {
        Args: {
          p_carrier: string;
          p_order_id: string;
          p_tracking_number: string;
          p_tracking_url?: string;
        };
        Returns: {
          accepted_terms_at: string;
          access_token: string;
          amount_received_cents: number;
          billing_address: NonNullable<Json>;
          cancel_reason: string | null;
          cancelled_at: string | null;
          carrier: string | null;
          certificate_paths: Json | null;
          company: Json | null;
          created_at: string;
          customer_note: string | null;
          delivered_at: string | null;
          discount_cents: number;
          email: string;
          first_name: string | null;
          gift_card_code: string | null;
          id: string;
          invoice_number: string | null;
          invoice_path: string | null;
          last_name: string | null;
          marketing: Json | null;
          number: string;
          paid_at: string | null;
          payment_reference: string;
          phone: string | null;
          proforma_path: string | null;
          refunded_at: string | null;
          refunded_cents: number;
          reminder_48h_sent_at: string | null;
          reminder_last_day_sent_at: string | null;
          reserved_until: string;
          shipped_at: string | null;
          shipping_address: NonNullable<Json>;
          shipping_cents: number;
          status: Database["public"]["Enums"]["order_status"];
          subtotal_cents: number;
          terms_version: string;
          total_cents: number;
          tracking_number: string | null;
          tracking_url: string | null;
          updated_at: string;
          user_id: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "orders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      update_bank_details: {
        Args: {
          p_account_holder: string;
          p_actor: string;
          p_bank_name: string;
          p_bic: string;
          p_iban: string;
          p_iban_confirmation: string;
          p_ip?: unknown;
        };
        Returns: Json;
      };
      update_settings: {
        Args: { p_ip?: unknown; p_patch: Json };
        Returns: Json;
      };
    };
    Enums: {
      artwork_kind: "unique" | "edition";
      artwork_status: "draft" | "available" | "reserved" | "sold" | "hidden";
      category_kind: "catalogue" | "theme" | "format" | "prix" | "artiste" | "selection";
      order_status:
        | "pending_payment"
        | "payment_partial"
        | "paid"
        | "preparing"
        | "shipped"
        | "delivered"
        | "cancelled"
        | "withdrawal_requested"
        | "refunded";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      artwork_kind: ["unique", "edition"],
      artwork_status: ["draft", "available", "reserved", "sold", "hidden"],
      category_kind: ["catalogue", "theme", "format", "prix", "artiste", "selection"],
      order_status: [
        "pending_payment",
        "payment_partial",
        "paid",
        "preparing",
        "shipped",
        "delivered",
        "cancelled",
        "withdrawal_requested",
        "refunded",
      ],
    },
  },
} as const;

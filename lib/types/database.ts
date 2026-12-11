// Hand-written to match supabase/schema.sql. Once the Supabase CLI is
// wired up, this can be replaced with `supabase gen types typescript`.

import type { WorkingHours } from "@/lib/working-hours";

export type BusinessType = "cafe" | "barber";
export type BusinessPlan = "deneme" | "temel" | "pro";
export type AppointmentStatus = "pending" | "confirmed" | "cancelled";
export type FontChoice = "inter" | "playfair" | "caveat" | "poppins";
export type ButtonStyle = "rounded" | "pill" | "square";
export type SectionId = "about" | "social";
export type SectionConfig = { id: SectionId; visible: boolean };

// Plain `type` aliases (not `interface`) — TS's conditional-type inference
// inside @supabase/postgrest-js's `.insert()`/`.update()` generics does not
// resolve `Omit<...>` correctly over `interface` declarations, silently
// collapsing the inferred Insert/Update type to `never`.
export type Business = {
  id: string;
  owner_id: string;
  slug: string;
  name: string;
  logo_url: string | null;
  cover_image_url: string | null;
  theme_color: string | null;
  background_color: string | null;
  about_text: string | null;
  instagram_url: string | null;
  whatsapp_number: string | null;
  address: string | null;
  maps_url: string | null;
  font_family: FontChoice | null;
  button_style: ButtonStyle | null;
  section_order: SectionConfig[] | null;
  category: string | null;
  catalog_label: string | null;
  booking_cta_label: string | null;
  business_type: BusinessType;
  plan: BusinessPlan;
  trial_ends_at: string;
  customer_ai_enabled: boolean;
  is_test_account: boolean;
  working_hours: WorkingHours | null;
  booking_enabled: boolean;
  social_tone: string | null;
  created_at: string;
};

export type Category = {
  id: string;
  business_id: string;
  name: string;
  image_url: string | null;
  sort_order: number;
  created_at: string;
};

export type ServiceOrItem = {
  id: string;
  business_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  price: number;
  duration_minutes: number | null;
  image_url: string | null;
  is_active: boolean;
  is_featured: boolean;
  sale_price: number | null;
  sort_order: number;
  created_at: string;
};

export type Staff = {
  id: string;
  business_id: string;
  name: string;
  is_active: boolean;
  created_at: string;
};

export type Appointment = {
  id: string;
  business_id: string;
  service_id: string | null;
  staff_id: string | null;
  customer_name: string;
  customer_phone: string;
  appointment_date: string;
  appointment_time: string;
  end_time: string | null;
  status: AppointmentStatus;
  confirmed_at: string | null;
  created_at: string;
};

type TableDefinition<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

// Insert/Update types are written out explicitly (rather than derived with
// `Omit`/`Partial`) so columns that are nullable or have a DB default
// (logo_url, sort_order, price, is_active, status, ...) can be marked
// optional with `?`, matching what Postgres actually requires on insert.

export type BusinessInsert = {
  owner_id: string;
  slug: string;
  name: string;
  logo_url?: string | null;
  cover_image_url?: string | null;
  theme_color?: string | null;
  background_color?: string | null;
  about_text?: string | null;
  instagram_url?: string | null;
  whatsapp_number?: string | null;
  address?: string | null;
  maps_url?: string | null;
  font_family?: FontChoice | null;
  button_style?: ButtonStyle | null;
  section_order?: SectionConfig[] | null;
  category?: string | null;
  catalog_label?: string | null;
  booking_cta_label?: string | null;
  business_type: BusinessType;
  customer_ai_enabled?: boolean;
  working_hours?: WorkingHours | null;
  booking_enabled?: boolean;
  social_tone?: string | null;
};
export type BusinessUpdate = Partial<Omit<BusinessInsert, "owner_id" | "slug">>;

export type CategoryInsert = {
  id?: string;
  business_id: string;
  name: string;
  image_url?: string | null;
  sort_order?: number;
};
export type CategoryUpdate = Partial<Omit<CategoryInsert, "business_id">>;

export type StaffInsert = {
  business_id: string;
  name: string;
  is_active?: boolean;
};
export type StaffUpdate = Partial<Omit<StaffInsert, "business_id">>;

export type ServiceOrItemInsert = {
  id?: string;
  business_id: string;
  category_id?: string | null;
  name: string;
  description?: string | null;
  price?: number;
  duration_minutes?: number | null;
  image_url?: string | null;
  is_active?: boolean;
  is_featured?: boolean;
  sale_price?: number | null;
  sort_order?: number;
};
export type ServiceOrItemUpdate = Partial<Omit<ServiceOrItemInsert, "business_id">>;

export type AppointmentInsert = {
  id?: string;
  business_id: string;
  service_id?: string | null;
  staff_id?: string | null;
  customer_name: string;
  customer_phone: string;
  appointment_date: string;
  appointment_time: string;
  status?: AppointmentStatus;
};
export type AppointmentUpdate = Partial<Omit<AppointmentInsert, "business_id">>;

// Read-only view (see supabase/schema.sql) exposing only the non-PII
// columns of `appointments`, so the public booking page can check which
// slots are taken (and a customer can look up their own booking by id)
// without RLS blocking it or exposing customer data.
export type AppointmentAvailabilityRow = {
  id: string;
  business_id: string;
  service_id: string | null;
  staff_id: string | null;
  appointment_date: string;
  appointment_time: string;
  end_time: string | null;
  status: AppointmentStatus;
};

type ViewDefinition<Row> = {
  Row: Row;
  Relationships: [];
};

export type AiUsage = {
  business_id: string;
  usage_date: string;
  message_count: number;
};

export type CustomerAiUsage = AiUsage;

export type PromoCodeType = "admin" | "promo";

export type PromoCode = {
  id: string;
  code: string;
  type: PromoCodeType;
  grants_plan: BusinessPlan;
  max_uses: number | null;
  used_count: number;
  expires_at: string | null;
  active: boolean;
  note: string | null;
  created_at: string;
};

export type PromoCodeInsert = {
  code: string;
  type?: PromoCodeType;
  grants_plan: BusinessPlan;
  max_uses?: number | null;
  expires_at?: string | null;
  active?: boolean;
  note?: string | null;
};
export type PromoCodeUpdate = Partial<Omit<PromoCodeInsert, "code">>;

export type BusinessInsight = {
  business_id: string;
  recommendation: string;
  social_content: string | null;
  generated_at: string;
  checkup?: unknown;
  checkup_generated_at?: string | null;
};

export type ContentViewTargetType = "category" | "item";

export type ContentView = {
  id: string;
  business_id: string;
  target_type: ContentViewTargetType;
  target_id: string | null;
  viewed_at: string;
};

export type ContentViewInsert = {
  business_id: string;
  target_type: ContentViewTargetType;
  target_id?: string | null;
};

export type PageEventKind = "visit" | "whatsapp" | "directions" | "instagram" | "share" | "booking_open";

export type PageEvent = {
  id: string;
  business_id: string;
  kind: PageEventKind;
  source: string | null;
  created_at: string;
};

export type PageEventInsert = {
  business_id: string;
  kind: PageEventKind;
  source?: string | null;
};

export type SocialPostRow = {
  id: string;
  business_id: string;
  topic: string;
  answers: Record<string, string>;
  variants: unknown;
  created_at: string;
};

export type SocialPostInsert = {
  business_id: string;
  topic: string;
  answers?: Record<string, string>;
  variants?: unknown;
};

export type ReactionType = "like" | "dislike";

export type ItemReaction = {
  id: string;
  business_id: string;
  item_id: string;
  reaction: ReactionType;
  comment: string | null;
  created_at: string;
};

export type ItemReactionInsert = {
  business_id: string;
  item_id: string;
  reaction: ReactionType;
  comment?: string | null;
};

export type PushSubscriptionRow = {
  id: string;
  business_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  user_agent: string | null;
  created_at: string;
};
export type PushSubscriptionInsert = {
  business_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  user_agent?: string | null;
};

export interface Database {
  public: {
    Tables: {
      businesses: TableDefinition<Business, BusinessInsert, BusinessUpdate>;
      categories: TableDefinition<Category, CategoryInsert, CategoryUpdate>;
      services_or_items: TableDefinition<ServiceOrItem, ServiceOrItemInsert, ServiceOrItemUpdate>;
      staff: TableDefinition<Staff, StaffInsert, StaffUpdate>;
      appointments: TableDefinition<Appointment, AppointmentInsert, AppointmentUpdate>;
      ai_usage: TableDefinition<AiUsage, AiUsage, Partial<AiUsage>>;
      promo_codes: TableDefinition<PromoCode, PromoCodeInsert, PromoCodeUpdate>;
      business_insights: TableDefinition<BusinessInsight, BusinessInsight, Partial<BusinessInsight>>;
      content_views: TableDefinition<ContentView, ContentViewInsert, Partial<ContentViewInsert>>;
      item_reactions: TableDefinition<ItemReaction, ItemReactionInsert, Partial<ItemReactionInsert>>;
      customer_ai_usage: TableDefinition<CustomerAiUsage, CustomerAiUsage, Partial<CustomerAiUsage>>;
      push_subscriptions: TableDefinition<PushSubscriptionRow, PushSubscriptionInsert, Partial<PushSubscriptionInsert>>;
      page_events: TableDefinition<PageEvent, PageEventInsert, Partial<PageEventInsert>>;
      social_posts: TableDefinition<SocialPostRow, SocialPostInsert, Partial<SocialPostInsert>>;
    };
    Views: {
      appointment_availability: ViewDefinition<AppointmentAvailabilityRow>;
      item_like_counts: ViewDefinition<{ item_id: string; business_id: string; like_count: number }>;
    };
    Functions: {
      cancel_appointment: {
        Args: { appointment_id: string };
        Returns: void;
      };
      increment_ai_usage: {
        Args: { p_business_id: string; p_daily_limit: number };
        Returns: boolean;
      };
      redeem_promo_code: {
        Args: { p_business_id: string; p_code: string };
        Returns: string;
      };
      page_event_counts: {
        Args: { p_business_id: string; p_from: string; p_to: string };
        Returns: { day: string; hour: number; kind: string; source: string; n: number }[];
      };
      content_view_counts: {
        Args: { p_business_id: string; p_from: string; p_to: string };
        Returns: { target_type: string; target_id: string | null; n: number }[];
      };
      increment_customer_ai_usage: {
        Args: { p_business_id: string; p_daily_limit: number };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

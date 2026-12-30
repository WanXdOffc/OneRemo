import type { MotionTemplateBlueprint } from "@oneremo/remotion/schema";
import type { CustomBlueprintProps } from "@oneremo/remotion/slots";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
  "http://localhost:8000";

export const IS_DEV_MODE = process.env.NEXT_PUBLIC_DEV_MODE === "true";

export const AUTH_TOKEN_STORAGE_KEY = "oneremo_access_token";

export type UserRole = "FREE" | "PREMIUM" | "ADMIN" | "USER";
export type PlanType = "FREE" | "PREMIUM";
export type TemplateStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export type VoucherDiscountType = "PERCENT" | "FIXED_IDR";
export type RecipeStatus = "CANDIDATE" | "VERIFIED" | "REJECTED";
export type TemplateCategory =
  | "LYRICS"
  | "SHOWCASE"
  | "VELOCITY"
  | "MINIMALIST"
  | "PROMO";
export type StoreFilterCategory =
  | "ALL"
  | "LYRICS"
  | "VELOCITY"
  | "CODE"
  | "SHOWCASE";
export type TemplateSourceType =
  | "STORE"
  | "AI_TIKTOK"
  | "AI_PROMPT"
  | "AI_HYBRID";
export type AcquiredVia = "PURCHASED" | "AI_GENERATED" | "ADMIN_GRANT";
export type AssetRole =
  | "HERO_PHOTO"
  | "DEVICE_FRAME"
  | "STICKER"
  | "LOGO"
  | "BACKGROUND"
  | "AUDIO_TRACK"
  | "OTHER";
export type RenderJobStatus =
  | "QUEUED"
  | "RENDERING"
  | "UPLOADING"
  | "DONE"
  | "FAILED"
  | "CANCELLED";
export type TransactionItemType = "TEMPLATE" | "PREMIUM_SUB" | "RENDER_QUOTA";
export type TransactionStatus = "PENDING" | "PAID" | "EXPIRED" | "FAILED";
export type AIJobMode = "TIKTOK_URL" | "PROMPT" | "HYBRID";
export type AIJobStatus =
  | "QUEUED"
  | "SCRAPING"
  | "ANALYZING"
  | "GENERATING"
  | "POLISHING"
  | "DONE"
  | "FAILED"
  | "CANCELLED";

export interface UserResponse {
  id: string;
  email: string;
  name: string;
  avatar_url: string | null;
  role: UserRole;
  plan: PlanType;
  plan_expires_at: string | null;
  premium_expires_at?: string | null;
  is_banned?: boolean;
  ban_reason?: string | null;
  banned_at?: string | null;
  ai_quota_left: number;
  render_quota_left: number;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  user: UserResponse;
}

export interface TemplateSummary {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: TemplateCategory;
  source_type: TemplateSourceType;
  is_public_store: boolean;
  is_featured?: boolean;
  status?: TemplateStatus;
  sort_order?: number;
  price_idr: number;
  original_price_idr?: number | null;
  purchase_count: number;
  preview_video_url: string | null;
  thumbnail_url: string | null;
  created_at: string;
}

export interface TemplateDetail extends TemplateSummary {
  creator_id: string;
  blueprint_json: MotionTemplateBlueprint;
}

export interface LibraryTemplate {
  id: string;
  acquired_via: AcquiredVia;
  acquired_at: string;
  template: TemplateDetail;
}

export interface UserAsset {
  id: string;
  user_id: string;
  file_type: "IMAGE" | "AUDIO" | "VIDEO";
  role: AssetRole;
  original_name: string;
  storage_key: string;
  public_url: string;
  cutout_url?: string | null;
  width: number | null;
  height: number | null;
  created_at: string;
}

export interface ProjectSummary {
  id: string;
  user_id: string;
  template_id: string;
  title: string;
  custom_props_json: CustomBlueprintProps;
  updated_at: string;
  created_at: string;
}

export interface ProjectDetail extends ProjectSummary {
  template: TemplateDetail;
}

export interface RenderJobResponse {
  id: string;
  user_id: string;
  project_id: string;
  project_title: string | null;
  template_title: string | null;
  status: RenderJobStatus;
  progress_percent: number;
  output_mp4_url: string | null;
  error_message: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface QuotaPackResponse {
  pack_id: string;
  label: string;
  renders: number;
  amount_idr: number;
  description: string;
}

export interface TransactionResponse {
  id: string;
  user_id: string;
  item_type: TransactionItemType;
  template_id: string | null;
  template_title: string | null;
  template_slug: string | null;
  amount_idr: number;
  amount_paid?: number | null;
  voucher_code?: string | null;
  plan_snapshot_json?: Record<string, unknown> | null;
  status: TransactionStatus;
  payment_provider: string;
  payment_ref: string;
  created_at: string;
  paid_at: string | null;
}

export interface CheckoutResponse {
  transaction: TransactionResponse;
  item_label: string;
  benefit_summary: string;
  payment_provider: string;
  payment_url: string | null;
  mock_pay_endpoint: string | null;
  qr_payload: string | null;
  instructions: string;
}

export interface MockPayResponse {
  transaction: TransactionResponse;
  user: UserResponse;
  already_paid: boolean;
  benefit_applied: string;
}

export interface BillingSummaryResponse {
  user: UserResponse;
  payment_driver: string;
  premium_monthly_price_idr: number;
  premium_monthly_ai_quota: number;
  premium_monthly_render_quota: number;
  single_template_bonus_renders: number;
  quota_packs: QuotaPackResponse[];
  transactions: TransactionResponse[];
}

export interface StoryboardSceneDraft {
  index: number;
  module:
    | "DEVICE_CAMERA_INTRO"
    | "PHONE_MOCKUP_STAGE"
    | "SYNCED_LYRICS_VIEW"
    | "VINYL_TURNTABLE"
    | "RIBBON_PATH_TYPOGRAPHY"
    | "MUSIC_PLAYER_OUTRO"
    | "PHOTO_VELOCITY_CUT"
    | "KINETIC_TYPO_SOLO"
    | "CODE_EDITOR_WINDOW";
  duration_sec: number;
  visual_description: string;
  text_or_lyrics: string;
  camera_note: string;
}

export interface StoryboardDraft {
  title: string;
  aspect_ratio: "9:16" | "1:1";
  bpm_estimate: number;
  style_summary: string;
  recommended_category:
    | "LYRICS"
    | "SHOWCASE"
    | "VELOCITY"
    | "MINIMALIST"
    | "PROMO";
  scenes: StoryboardSceneDraft[];
}

export interface AIQAReport {
  overall_score: number | null;
  reference_match_score: number | null;
  issues: string[];
  revised: boolean;
  frames_inspected?: number;
  reference_frames_compared?: number;
  skipped_reason?: string;
  took_sec?: number;
}

export interface AIJobResponse {
  id: string;
  user_id: string;
  mode: AIJobMode;
  tiktok_url: string | null;
  prompt_text: string | null;
  attached_asset_ids: string[];
  storyboard_json: StoryboardDraft | null;
  status: AIJobStatus;
  result_template_id: string | null;
  result_template_title: string | null;
  recalled_recipe_ids: string[];
  active_skills: string[];
  qa_report_json: AIQAReport | null;
  used_freeform_canvas: boolean;
  progress_detail?: string | null;
  project_id: string | null;
  error_message: string | null;
  created_at: string;
  updated_at?: string | null;
  completed_at: string | null;
}

export interface AIHealthResponse {
  redis_ok: boolean;
  arq_worker_alive: boolean;
  execution_mode: "auto" | "arq" | "inline" | string;
  effective_mode: "arq" | "inline" | string;
  active_queued_jobs: number;
  queue_name: string;
  worker_heartbeat_age_sec: number | null;
  detail: string | null;
}

export interface AIJobCancelResponse {
  job: AIJobResponse;
  quota_refunded: boolean;
  ai_quota_left: number;
}

export type RecipeFeedbackRating = "UP" | "DOWN" | "SAVE_STYLE";

export interface RecipeMemoryItem {
  id: string;
  title: string;
  recipe_type: string;
  primary_style: string;
  tags: string[];
  visual_description: string;
  status: string;
  quality_score: number;
  usage_count: number;
  upvotes: number;
  downvotes: number;
  uses_freeform_canvas: boolean;
  similarity_score: number | null;
  created_at: string;
  updated_at: string;
}

export interface RecipeFeedbackResponse {
  feedback_id: string;
  project_id: string;
  rating: RecipeFeedbackRating;
  recipe: RecipeMemoryItem;
}

export interface RembgResponse {
  cutout_url: string;
  storage_key: string;
  engine: string;
  width: number | null;
  height: number | null;
  asset_id: string | null;
}

export interface LeaderboardTemplateEntry {
  rank: number;
  id: string;
  slug: string;
  title: string;
  category: TemplateCategory;
  price_idr: number;
  purchase_count: number;
  thumbnail_url: string | null;
  fps: number;
  aspect_ratio: string;
}

export interface LeaderboardCreatorEntry {
  rank: number;
  handle: string;
  initials: string;
  plan: PlanType;
  renders_count: number;
  templates_owned: number;
}

export interface LeaderboardResponse {
  top_templates: LeaderboardTemplateEntry[];
  top_creators: LeaderboardCreatorEntry[];
}

export interface PremiumMonthlyPricing {
  price_idr: number;
  original_price_idr: number;
  ai_quota: number;
  render_quota: number;
  max_duration_sec: number;
  is_active: boolean;
}

export interface FreeDefaultsPricing {
  ai_quota: number;
  render_quota: number;
  max_duration_sec: number;
}

export interface RetentionPolicyConfig {
  render_mp4_hours: number;
  failed_jobs_days: number;
}

export interface PublicPricingResponse {
  premium_monthly: PremiumMonthlyPricing;
  free_defaults: FreeDefaultsPricing;
  retention_policy: RetentionPolicyConfig;
  single_template_bonus_renders: number;
  quota_packs: QuotaPackResponse[];
}

export interface AdminOverviewResponse {
  users_by_role: { FREE: number; PREMIUM: number; ADMIN: number };
  total_users: number;
  active_banned_users: number;
  total_revenue_idr: number;
  paid_transactions_count: number;
  store_templates_count: number;
  total_templates_count: number;
  recipes_count: number;
  verified_recipes_count: number;
  storage_usage_mb: number;
  ai_jobs_24h: number;
  render_jobs_24h: number;
}

export interface AdminUserListResponse {
  items: UserResponse[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface AdminSystemSettingItem {
  key: string;
  value_json: Record<string, unknown>;
  updated_by: string | null;
  updated_at: string | null;
}

export interface AdminSettingsResponse {
  items: AdminSystemSettingItem[];
  settings: Record<string, Record<string, unknown>>;
}

export interface AdminVoucherItem {
  id: string;
  code: string;
  discount_type: VoucherDiscountType;
  discount_value: number;
  max_uses: number | null;
  used_count: number;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}

export interface AdminRecipeItem {
  id: string;
  source_template_id: string | null;
  source_project_id: string | null;
  creator_user_id: string | null;
  title: string;
  recipe_type: string;
  primary_style: string;
  tags: string[];
  visual_description: string;
  status: RecipeStatus;
  quality_score: number;
  usage_count: number;
  upvotes: number;
  downvotes: number;
  created_at: string;
  updated_at: string;
}

export interface ModerationProjectItem {
  id: string;
  user_id: string;
  user_email: string | null;
  user_name: string | null;
  user_is_banned: boolean;
  template_id: string;
  title: string;
  preview_urls: string[];
  render_count: number;
  latest_render_mp4_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface ModerationAssetItem {
  id: string;
  user_id: string;
  user_email: string | null;
  user_name: string | null;
  user_is_banned: boolean;
  file_type: "IMAGE" | "VIDEO" | "AUDIO";
  role: string;
  original_name: string;
  storage_key: string;
  public_url: string;
  cutout_url: string | null;
  created_at: string;
}

export interface ModerationRenderItem {
  id: string;
  user_id: string;
  user_email: string | null;
  project_id: string;
  status: string;
  output_mp4_url: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface ModerationMediaResponse {
  projects: ModerationProjectItem[];
  assets: ModerationAssetItem[];
  renders: ModerationRenderItem[];
}

export interface StorageCategoryStats {
  count: number;
  size_mb: number;
  sample_paths: string[];
}

export interface StorageAuditResponse {
  retention_policy: RetentionPolicyConfig;
  temp_scrape: StorageCategoryStats;
  expired_renders: StorageCategoryStats;
  orphan_files: StorageCategoryStats;
  old_failed_ai_jobs_count: number;
  old_failed_render_jobs_count: number;
  total_reclaimable_mb: number;
}

export interface MaintenanceCleanupResponse {
  deleted_files_count: number;
  freed_mb: number;
  deleted_db_rows: number;
  details: Record<string, number>;
}

export interface AuditLogItem {
  id: string;
  admin_id: string;
  admin_email: string | null;
  admin_name: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  before_json: Record<string, unknown> | null;
  after_json: Record<string, unknown> | null;
  created_at: string;
}

export interface AuditLogListResponse {
  items: AuditLogItem[];
  total: number;
  limit: number;
  offset: number;
}

export type CustomModuleKind =
  | "SCENE_MODULE"
  | "EFFECT_OVERLAY"
  | "FULL_TEMPLATE";

export type CustomModuleStatus =
  | "DRAFT"
  | "PUBLISHED_FOR_AI"
  | "PUBLISHED_STORE"
  | "ARCHIVED";

export interface CustomModuleItem {
  id: string;
  slug: string;
  name: string;
  module_kind: CustomModuleKind;
  description: string;
  style_tags: string[];
  source_tsx: string;
  compiled_js: string;
  props_schema_json: Record<string, unknown>;
  preview_image_url: string | null;
  status: CustomModuleStatus;
  version: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ForgePreviewFrame {
  frame: number;
  dataUrl: string;
  sizeBytes: number;
}

export interface ForgeCompileResult {
  ok: boolean;
  compiled_js: string;
  errors: string[];
  warnings: string[];
  imports: string[];
  compile_ms: number;
  preview_frames: ForgePreviewFrame[];
}

export interface ForgeJobResponse {
  job_id: string;
  mode: "GENERATE" | "ITERATE";
  status: "QUEUED" | "RUNNING" | "DONE" | "FAILED";
  stage: string;
  progress_percent: number;
  progress_log: string[];
  fix_attempts: number;
  compile_ms: number;
  warnings: string[];
  errors: string[];
  error_message: string | null;
  audio_url: string | null;
  duration_in_frames: number;
  vision_summary?: string | null;
  qa_report?: {
    passed?: boolean;
    score?: number;
    issues?: string[];
    revised?: boolean;
  } | null;
  preview_frames: ForgePreviewFrame[];
  module: CustomModuleItem | null;
  created_at: string;
  updated_at: string;
}

export interface ForgeGenerateResult {
  module: CustomModuleItem;
  preview_frames: ForgePreviewFrame[];
  fix_attempts: number;
  compile_ms: number;
  warnings: string[];
}

export interface ForgePromoteResult {
  module: CustomModuleItem;
  promoted_mode: "TO_AI_REGISTRY" | "TO_STORE_CATALOG";
  recipe_id: string | null;
  template_id: string | null;
  template_slug: string | null;
}

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...init } = options;
  const authToken = token !== undefined ? token : getStoredToken();
  const mergedHeaders = new Headers(headers);

  if (authToken) {
    mergedHeaders.set("Authorization", `Bearer ${authToken}`);
  }

  const isFormData =
    typeof FormData !== "undefined" && init.body instanceof FormData;
  if (!isFormData && init.body && !mergedHeaders.has("Content-Type")) {
    mergedHeaders.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: mergedHeaders,
    cache: "no-store",
  });

  if (!response.ok) {
    let detail = `Request gagal (${response.status})`;
    try {
      const errBody = await response.json();
      if (typeof errBody?.detail === "string") {
        detail = errBody.detail;
      } else if (errBody?.detail && typeof errBody.detail === "object" && !Array.isArray(errBody.detail)) {
        const code = errBody.detail.code ? `[${errBody.detail.code}] ` : "";
        const reason = errBody.detail.reason || errBody.detail.message || JSON.stringify(errBody.detail);
        detail = `${code}${reason}`;
      } else if (Array.isArray(errBody?.detail)) {
        detail = errBody.detail
          .map((item: { msg?: string }) => item.msg || JSON.stringify(item))
          .join(", ");
      }
    } catch {
      // keep default detail
    }
    throw new ApiError(response.status, detail);
  }

  return (await response.json()) as T;
}

export const api = {
  auth: {
    me(token?: string | null) {
      return request<UserResponse>("/api/auth/me", { token });
    },
    googleLogin(supabaseAccessToken: string) {
      return request<AuthTokenResponse>("/api/auth/google", {
        method: "POST",
        token: null,
        body: JSON.stringify({ supabase_access_token: supabaseAccessToken }),
      });
    },
    devLogin(payload: {
      email?: string;
      name?: string;
      plan?: PlanType;
      grant_store_templates?: boolean;
    }) {
      return request<AuthTokenResponse>("/api/auth/dev-login", {
        method: "POST",
        token: null,
        body: JSON.stringify(payload),
      });
    },
  },

  store: {
    list(params?: {
      category?: TemplateCategory;
      q?: string;
      sort?: "popular" | "newest" | "price_asc" | "price_desc";
      limit?: number;
    }) {
      const qs = new URLSearchParams();
      if (params?.category) qs.set("category", params.category);
      if (params?.q?.trim()) qs.set("q", params.q.trim());
      if (params?.sort) qs.set("sort", params.sort);
      if (params?.limit) qs.set("limit", String(params.limit));
      const query = qs.toString();
      return request<TemplateSummary[]>(
        `/api/store/templates${query ? `?${query}` : ""}`,
        { token: null }
      );
    },
    detail(slug: string) {
      return request<TemplateDetail>(
        `/api/store/templates/${encodeURIComponent(slug)}`,
        { token: null }
      );
    },
  },

  leaderboard: {
    get() {
      return request<LeaderboardResponse>("/api/leaderboard", { token: null });
    },
  },

  library: {
    list() {
      return request<LibraryTemplate[]>("/api/library/templates");
    },
  },

  assets: {
    upload(file: File, role: AssetRole, autoCutout = false) {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("role", role);
      if (autoCutout) {
        formData.append("auto_cutout", "true");
      }
      return request<UserAsset>("/api/assets/upload", {
        method: "POST",
        body: formData,
      });
    },
    removeBg(assetId: string) {
      return request<UserAsset>(
        `/api/assets/${encodeURIComponent(assetId)}/remove-bg`,
        { method: "POST" }
      );
    },
    rembg(params: { file?: File; assetId?: string; imageUrl?: string }) {
      const formData = new FormData();
      if (params.file) formData.append("file", params.file);
      if (params.assetId) formData.append("asset_id", params.assetId);
      if (params.imageUrl) formData.append("image_url", params.imageUrl);
      return request<RembgResponse>("/api/rembg", {
        method: "POST",
        body: formData,
      });
    },
    list(role?: AssetRole) {
      const qs = role ? `?role=${encodeURIComponent(role)}` : "";
      return request<UserAsset[]>(`/api/assets${qs}`);
    },
  },

  projects: {
    list() {
      return request<ProjectSummary[]>("/api/projects");
    },
    get(projectId: string) {
      return request<ProjectDetail>(
        `/api/projects/${encodeURIComponent(projectId)}`
      );
    },
    create(payload: {
      template_id: string;
      title?: string;
      custom_props_json?: CustomBlueprintProps;
    }) {
      return request<ProjectDetail>("/api/projects", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    update(
      projectId: string,
      payload: {
        title?: string;
        custom_props_json?: CustomBlueprintProps;
      }
    ) {
      return request<ProjectDetail>(
        `/api/projects/${encodeURIComponent(projectId)}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        }
      );
    },
  },

  renders: {
    create(payload: { project_id: string; max_duration_frames?: number }) {
      return request<RenderJobResponse>("/api/renders", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    get(renderId: string) {
      return request<RenderJobResponse>(
        `/api/renders/${encodeURIComponent(renderId)}`
      );
    },
    history() {
      return request<RenderJobResponse[]>("/api/renders/history");
    },
  },

  billing: {
    checkoutTemplate(templateId: string, voucherCode?: string) {
      return request<CheckoutResponse>("/api/checkout/template", {
        method: "POST",
        body: JSON.stringify({
          template_id: templateId,
          ...(voucherCode?.trim() ? { voucher_code: voucherCode.trim() } : {}),
        }),
      });
    },
    checkoutPremium(voucherCode?: string) {
      return request<CheckoutResponse>("/api/checkout/premium", {
        method: "POST",
        body: JSON.stringify(
          voucherCode?.trim() ? { voucher_code: voucherCode.trim() } : {}
        ),
      });
    },
    checkoutQuota(packId = "render_10", voucherCode?: string) {
      return request<CheckoutResponse>("/api/checkout/quota", {
        method: "POST",
        body: JSON.stringify({
          pack_id: packId,
          ...(voucherCode?.trim() ? { voucher_code: voucherCode.trim() } : {}),
        }),
      });
    },
    mockPay(transactionId: string) {
      return request<MockPayResponse>(
        `/api/dev/mock-pay/${encodeURIComponent(transactionId)}`,
        { method: "POST" }
      );
    },
    summary() {
      return request<BillingSummaryResponse>("/api/billing/summary");
    },
    transactions() {
      return request<TransactionResponse[]>("/api/billing/transactions");
    },
  },

  ai: {
    health() {
      return request<AIHealthResponse>("/api/ai/health", { token: null });
    },
    storyboard(payload: {
      mode: AIJobMode;
      prompt_text?: string;
      tiktok_url?: string;
      attached_asset_ids?: string[];
    }) {
      return request<StoryboardDraft>("/api/ai/storyboard", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    generate(payload: {
      mode: AIJobMode;
      prompt_text?: string;
      tiktok_url?: string;
      attached_asset_ids?: string[];
      storyboard_json?: StoryboardDraft | null;
    }) {
      return request<AIJobResponse>("/api/ai/generate", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    getJob(jobId: string) {
      return request<AIJobResponse>(`/api/ai/jobs/${encodeURIComponent(jobId)}`);
    },
    cancelJob(jobId: string) {
      return request<AIJobCancelResponse>(
        `/api/ai/jobs/${encodeURIComponent(jobId)}/cancel`,
        { method: "POST" }
      );
    },
    listJobs() {
      return request<AIJobResponse[]>("/api/ai/jobs");
    },
  },

  recipes: {
    submitFeedback(
      projectId: string,
      payload: {
        rating: RecipeFeedbackRating;
        custom_title?: string;
        tags?: string[];
        note?: string;
      }
    ) {
      return request<RecipeFeedbackResponse>(
        `/api/projects/${encodeURIComponent(projectId)}/recipe-feedback`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      );
    },
    listMemory(params?: { q?: string; primary_style?: string; limit?: number }) {
      const qs = new URLSearchParams();
      if (params?.q?.trim()) qs.set("q", params.q.trim());
      if (params?.primary_style?.trim())
        qs.set("primary_style", params.primary_style.trim());
      if (params?.limit) qs.set("limit", String(params.limit));
      const query = qs.toString();
      return request<RecipeMemoryItem[]>(
        `/api/recipes/memory${query ? `?${query}` : ""}`
      );
    },
  },

  pricing: {
    get() {
      return request<PublicPricingResponse>("/api/pricing", { token: null });
    },
  },

  admin: {
    overview() {
      return request<AdminOverviewResponse>("/api/admin/overview");
    },
    listUsers(params?: {
      page?: number;
      page_size?: number;
      q?: string;
      role?: "FREE" | "PREMIUM" | "ADMIN";
      is_banned?: boolean;
    }) {
      const qs = new URLSearchParams();
      if (params?.page) qs.set("page", String(params.page));
      if (params?.page_size) qs.set("page_size", String(params.page_size));
      if (params?.q?.trim()) qs.set("q", params.q.trim());
      if (params?.role) qs.set("role", params.role);
      if (params?.is_banned !== undefined) qs.set("is_banned", String(params.is_banned));
      const query = qs.toString();
      return request<AdminUserListResponse>(
        `/api/admin/users${query ? `?${query}` : ""}`
      );
    },
    updateUser(
      userId: string,
      payload: {
        role?: "FREE" | "PREMIUM" | "ADMIN";
        ai_quota_left?: number;
        render_quota_left?: number;
        premium_expires_at?: string | null;
      }
    ) {
      return request<UserResponse>(
        `/api/admin/users/${encodeURIComponent(userId)}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        }
      );
    },
    banUser(userId: string, reason: string) {
      return request<UserResponse>(
        `/api/admin/users/${encodeURIComponent(userId)}/ban`,
        {
          method: "POST",
          body: JSON.stringify({ reason }),
        }
      );
    },
    unbanUser(userId: string) {
      return request<UserResponse>(
        `/api/admin/users/${encodeURIComponent(userId)}/unban`,
        { method: "POST" }
      );
    },
    listTemplates(params?: {
      category?: TemplateCategory;
      status?: TemplateStatus;
      is_public_store?: boolean;
      q?: string;
      limit?: number;
      offset?: number;
    }) {
      const qs = new URLSearchParams();
      if (params?.category) qs.set("category", params.category);
      if (params?.status) qs.set("status", params.status);
      if (params?.is_public_store !== undefined)
        qs.set("is_public_store", String(params.is_public_store));
      if (params?.q?.trim()) qs.set("q", params.q.trim());
      if (params?.limit) qs.set("limit", String(params.limit));
      if (params?.offset) qs.set("offset", String(params.offset));
      const query = qs.toString();
      return request<TemplateDetail[]>(
        `/api/admin/templates${query ? `?${query}` : ""}`
      );
    },
    updateTemplate(
      templateId: string,
      payload: {
        title?: string;
        description?: string;
        category?: TemplateCategory;
        price_idr?: number;
        original_price_idr?: number | null;
        is_public_store?: boolean;
        is_featured?: boolean;
        status?: TemplateStatus;
        sort_order?: number;
      }
    ) {
      return request<TemplateDetail>(
        `/api/admin/templates/${encodeURIComponent(templateId)}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        }
      );
    },
    deleteTemplate(templateId: string) {
      return request<{ deleted: boolean; template_id: string }>(
        `/api/admin/templates/${encodeURIComponent(templateId)}`,
        { method: "DELETE" }
      );
    },
    getSettings() {
      return request<AdminSettingsResponse>("/api/admin/settings");
    },
    updateSettings(payload: {
      key?: string;
      value_json?: Record<string, unknown>;
      settings?: Record<string, Record<string, unknown>>;
    }) {
      return request<AdminSettingsResponse>("/api/admin/settings", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
    },
    listVouchers(params?: { is_active?: boolean; q?: string }) {
      const qs = new URLSearchParams();
      if (params?.is_active !== undefined)
        qs.set("is_active", String(params.is_active));
      if (params?.q?.trim()) qs.set("q", params.q.trim());
      const query = qs.toString();
      return request<AdminVoucherItem[]>(
        `/api/admin/vouchers${query ? `?${query}` : ""}`
      );
    },
    createVoucher(payload: {
      code: string;
      discount_type: VoucherDiscountType;
      discount_value: number;
      max_uses?: number | null;
      expires_at?: string | null;
      is_active?: boolean;
    }) {
      return request<AdminVoucherItem>("/api/admin/vouchers", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    updateVoucher(
      voucherId: string,
      payload: {
        discount_type?: VoucherDiscountType;
        discount_value?: number;
        max_uses?: number | null;
        expires_at?: string | null;
        is_active?: boolean;
      }
    ) {
      return request<AdminVoucherItem>(
        `/api/admin/vouchers/${encodeURIComponent(voucherId)}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        }
      );
    },
    deleteVoucher(voucherId: string) {
      return request<{ deleted: boolean; voucher_id: string }>(
        `/api/admin/vouchers/${encodeURIComponent(voucherId)}`,
        { method: "DELETE" }
      );
    },
    listRecipes(params?: {
      status?: RecipeStatus;
      primary_style?: string;
      q?: string;
      limit?: number;
      offset?: number;
    }) {
      const qs = new URLSearchParams();
      if (params?.status) qs.set("status", params.status);
      if (params?.primary_style?.trim())
        qs.set("primary_style", params.primary_style.trim());
      if (params?.q?.trim()) qs.set("q", params.q.trim());
      if (params?.limit) qs.set("limit", String(params.limit));
      if (params?.offset) qs.set("offset", String(params.offset));
      const query = qs.toString();
      return request<AdminRecipeItem[]>(
        `/api/admin/recipes${query ? `?${query}` : ""}`
      );
    },
    updateRecipe(
      recipeId: string,
      payload: {
        status?: RecipeStatus;
        quality_score?: number;
        title?: string;
        tags?: string[];
      }
    ) {
      return request<AdminRecipeItem>(
        `/api/admin/recipes/${encodeURIComponent(recipeId)}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        }
      );
    },
    deleteRecipe(recipeId: string) {
      return request<{ deleted: boolean; recipe_id: string }>(
        `/api/admin/recipes/${encodeURIComponent(recipeId)}`,
        { method: "DELETE" }
      );
    },
    listModerationMedia(params?: {
      user_id?: string;
      kind?: "all" | "projects" | "assets" | "renders";
      file_type?: "IMAGE" | "VIDEO" | "AUDIO";
      limit?: number;
      offset?: number;
    }) {
      const qs = new URLSearchParams();
      if (params?.user_id?.trim()) qs.set("user_id", params.user_id.trim());
      if (params?.kind) qs.set("kind", params.kind);
      if (params?.file_type) qs.set("file_type", params.file_type);
      if (params?.limit) qs.set("limit", String(params.limit));
      if (params?.offset) qs.set("offset", String(params.offset));
      const query = qs.toString();
      return request<ModerationMediaResponse>(
        `/api/admin/moderation/media${query ? `?${query}` : ""}`
      );
    },
    deleteModerationProject(
      projectId: string,
      options?: { also_ban_user?: boolean; ban_reason?: string }
    ) {
      return request<Record<string, unknown>>(
        `/api/admin/moderation/projects/${encodeURIComponent(projectId)}`,
        {
          method: "DELETE",
          body: JSON.stringify(options ?? {}),
        }
      );
    },
    deleteModerationAsset(
      assetId: string,
      options?: { also_ban_user?: boolean; ban_reason?: string }
    ) {
      return request<Record<string, unknown>>(
        `/api/admin/moderation/assets/${encodeURIComponent(assetId)}`,
        {
          method: "DELETE",
          body: JSON.stringify(options ?? {}),
        }
      );
    },
    storageAudit() {
      return request<StorageAuditResponse>(
        "/api/admin/maintenance/storage-audit"
      );
    },
    runCleanup(payload: {
      clean_temp_scrape: boolean;
      clean_expired_renders: boolean;
      clean_orphan_files: boolean;
      clean_old_failed_jobs: boolean;
    }) {
      return request<MaintenanceCleanupResponse>(
        "/api/admin/maintenance/cleanup",
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      );
    },
    listAuditLogs(params?: {
      action?: string;
      target_type?: string;
      limit?: number;
      offset?: number;
    }) {
      const qs = new URLSearchParams();
      if (params?.action?.trim()) qs.set("action", params.action.trim());
      if (params?.target_type?.trim())
        qs.set("target_type", params.target_type.trim());
      if (params?.limit) qs.set("limit", String(params.limit));
      if (params?.offset) qs.set("offset", String(params.offset));
      const query = qs.toString();
      return request<AuditLogListResponse>(
        `/api/admin/audit-logs${query ? `?${query}` : ""}`
      );
    },
    forge: {
      listModules(params?: {
        status?: CustomModuleStatus;
        module_kind?: CustomModuleKind;
        q?: string;
      }) {
        const qs = new URLSearchParams();
        if (params?.status) qs.set("status", params.status);
        if (params?.module_kind) qs.set("module_kind", params.module_kind);
        if (params?.q?.trim()) qs.set("q", params.q.trim());
        const query = qs.toString();
        return request<CustomModuleItem[]>(
          `/api/admin/forge/modules${query ? `?${query}` : ""}`
        );
      },
      getModule(moduleId: string) {
        return request<CustomModuleItem>(
          `/api/admin/forge/modules/${encodeURIComponent(moduleId)}`
        );
      },
      compile(payload: {
        source_tsx: string;
        slug?: string;
        props_schema_json?: Record<string, unknown>;
        sample_props?: Record<string, unknown>;
        width?: number;
        height?: number;
        fps?: number;
        duration_in_frames?: number;
        render_previews?: boolean;
      }) {
        return request<ForgeCompileResult>("/api/admin/forge/compile", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      },
      generate(payload: {
        prompt: string;
        module_kind: CustomModuleKind;
        aspect_ratio: "9:16" | "1:1" | "4:5" | "16:9";
        video_url?: string;
        uploaded_video_asset_id?: string;
        render_previews?: boolean;
      }) {
        return request<ForgeJobResponse>("/api/admin/forge/generate", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      },
      iterate(payload: {
        existing_module_id: string;
        prompt: string;
        module_kind: CustomModuleKind;
        aspect_ratio: "9:16" | "1:1" | "4:5" | "16:9";
        render_previews?: boolean;
      }) {
        return request<ForgeJobResponse>("/api/admin/forge/iterate", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      },
      getJob(jobId: string) {
        return request<ForgeJobResponse>(
          `/api/admin/forge/jobs/${encodeURIComponent(jobId)}`
        );
      },
      updateModule(
        moduleId: string,
        payload: {
          name?: string;
          description?: string;
          module_kind?: CustomModuleKind;
          style_tags?: string[];
          source_tsx?: string;
          props_schema_json?: Record<string, unknown>;
          status?: CustomModuleStatus;
          render_previews?: boolean;
        }
      ) {
        return request<{
          module: CustomModuleItem;
          preview_frames: ForgePreviewFrame[];
          compile_ms: number;
          warnings: string[];
        }>(`/api/admin/forge/modules/${encodeURIComponent(moduleId)}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      },
      deleteModule(moduleId: string) {
        return request<{ deleted: boolean; module_id: string; slug: string }>(
          `/api/admin/forge/modules/${encodeURIComponent(moduleId)}`,
          { method: "DELETE" }
        );
      },
      promoteModule(
        moduleId: string,
        payload: {
          mode: "TO_AI_REGISTRY" | "TO_STORE_CATALOG";
          store_title?: string;
          store_description?: string;
          store_category?: TemplateCategory;
          price_idr?: number;
          original_price_idr?: number | null;
          is_featured?: boolean;
        }
      ) {
        return request<ForgePromoteResult>(
          `/api/admin/forge/modules/${encodeURIComponent(moduleId)}/promote`,
          {
            method: "POST",
            body: JSON.stringify(payload),
          }
        );
      },
    },
  },
  customModules: {
    runtimeBundle() {
      return request<{
        modules: Record<string, string>;
        versions: Record<string, number>;
        count: number;
      }>("/api/custom-modules/runtime-bundle", { token: null });
    },
  },
};

import type { MotionTemplateBlueprint } from "@oneremo/remotion/schema";
import type { CustomBlueprintProps } from "@oneremo/remotion/slots";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
  "http://localhost:8000";

export const IS_DEV_MODE = process.env.NEXT_PUBLIC_DEV_MODE === "true";

export const AUTH_TOKEN_STORAGE_KEY = "oneremo_access_token";

export type UserRole = "USER" | "ADMIN";
export type PlanType = "FREE" | "PREMIUM";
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
export type AcquiredVia = "PURCHASE" | "AI_GENERATED" | "ADMIN_GRANT";
export type AssetRole =
  | "HERO_PHOTO"
  | "DEVICE_FRAME"
  | "STICKER"
  | "LOGO"
  | "BACKGROUND"
  | "AUDIO_TRACK"
  | "OTHER";
export type RenderJobStatus = "QUEUED" | "RENDERING" | "DONE" | "FAILED";

export interface UserResponse {
  id: string;
  email: string;
  name: string;
  avatar_url: string | null;
  role: UserRole;
  plan: PlanType;
  plan_expires_at: string | null;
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
  price_idr: number;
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
    list(params?: { category?: TemplateCategory; q?: string }) {
      const qs = new URLSearchParams();
      if (params?.category) qs.set("category", params.category);
      if (params?.q?.trim()) qs.set("q", params.q.trim());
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

  library: {
    list() {
      return request<LibraryTemplate[]>("/api/library/templates");
    },
  },

  assets: {
    upload(file: File, role: AssetRole) {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("role", role);
      return request<UserAsset>("/api/assets/upload", {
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
};

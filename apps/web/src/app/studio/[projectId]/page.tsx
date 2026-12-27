"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { CustomBlueprintProps } from "@oneremo/remotion/slots";
import {
  ArrowLeft,
  Check,
  Lock,
  RotateCcw,
  Save,
  Sparkles,
} from "lucide-react";
import { api, ApiError, type ProjectDetail } from "@/lib/api";
import { AuthGuard } from "@/components/layout/auth-guard";
import { useAuth } from "@/components/providers/auth-provider";
import { DynamicRemotionPlayer } from "@/components/remotion/remotion-player-dynamic";
import { ExportPanel } from "@/components/studio/export-panel";
import { SlotInspector } from "@/components/studio/slot-inspector";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function StudioWorkspaceContent() {
  const params = useParams<{ projectId: string }>();
  const projectId = params?.projectId;
  const { user, refreshUser } = useAuth();

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [title, setTitle] = useState("");
  const [customProps, setCustomProps] = useState<CustomBlueprintProps>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [accessDenied, setAccessDenied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    if (!projectId) return;
    let active = true;
    setLoading(true);
    api.projects
      .get(projectId)
      .then((data) => {
        if (!active) return;
        setProject(data);
        setTitle(data.title);
        setCustomProps(data.custom_props_json ?? {});
        setHasUnsavedChanges(false);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 403) {
          setAccessDenied(true);
        }
        setError(
          err instanceof Error
            ? err.message
            : "Proyek tidak ditemukan atau bukan milik akun Anda."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [projectId]);

  const handlePropsChange = useCallback((next: CustomBlueprintProps) => {
    setCustomProps(next);
    setHasUnsavedChanges(true);
    setJustSaved(false);
  }, []);

  const handleSave = useCallback(async (): Promise<boolean> => {
    if (!project) return false;
    setSaving(true);
    try {
      const updated = await api.projects.update(project.id, {
        title: title.trim() || project.title,
        custom_props_json: customProps,
      });
      setProject(updated);
      setTitle(updated.title);
      setHasUnsavedChanges(false);
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2500);
      return true;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan perubahan."
      );
      return false;
    } finally {
      setSaving(false);
    }
  }, [customProps, project, title]);

  const handleResetAll = () => {
    setCustomProps({});
    setHasUnsavedChanges(true);
    setJustSaved(false);
  };

  if (loading) {
    return (
      <div className="studio-dark flex min-h-screen flex-col items-center justify-center bg-[#0D0E11] text-[#9499A6]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#262932] border-t-[#FF4D2D]" />
        <p className="mt-3 font-mono text-xs">Membuka OneRemo Web Studio...</p>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="studio-dark flex min-h-screen flex-col items-center justify-center bg-[#0D0E11] px-4 text-center text-[#F4F5F7]">
        {accessDenied && (
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#FF4D2D]/35 bg-[#FF4D2D]/15 text-[#FF4D2D]">
            <Lock className="h-5 w-5" />
          </div>
        )}
        <h1 className="font-display text-2xl font-bold">
          {accessDenied
            ? "Akses Studio Terkunci"
            : "Proyek Tidak Dapat Dibuka"}
        </h1>
        <p className="mt-2 max-w-md text-sm text-[#9499A6]">
          {error || "Proyek tidak ditemukan."}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {accessDenied && (
            <Button asChild>
              <Link href="/store">Beli Template di Store</Link>
            </Button>
          )}
          <Button asChild variant={accessDenied ? "studioOutline" : "default"}>
            <Link href="/dashboard">Kembali ke Dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }

  const blueprint = project.template.blueprint_json;
  const isSquare = blueprint.meta.width === blueprint.meta.height;

  return (
    <div className="studio-dark flex min-h-screen flex-col bg-[#0D0E11] text-[#F4F5F7] lg:h-screen lg:overflow-hidden">
      {/* Top Studio Toolbar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#262932] bg-[#16181D] px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <Button
            asChild
            size="sm"
            variant="studioGhost"
            className="shrink-0 px-2"
          >
            <Link href="/dashboard" title="Kembali ke Dashboard">
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Dashboard</span>
            </Link>
          </Button>

          <div className="h-5 w-px bg-[#262932]" />

          <div className="flex min-w-0 items-center gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setHasUnsavedChanges(true);
              }}
              aria-label="Judul proyek"
              className="font-display min-w-[120px] max-w-[260px] truncate rounded-md border border-transparent bg-transparent px-2 py-1 text-sm font-bold text-[#F4F5F7] hover:border-[#262932] focus:border-[#1F6FEB] focus:bg-[#0D0E11] focus:outline-none"
            />
            <Badge
              variant="studio"
              className="hidden shrink-0 font-mono text-[10px] md:inline-flex"
            >
              {project.template.slug}
            </Badge>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {hasUnsavedChanges ? (
            <span className="hidden items-center gap-1.5 text-[11px] text-amber-400 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              Belum disimpan
            </span>
          ) : justSaved ? (
            <span className="hidden items-center gap-1 text-[11px] text-emerald-400 sm:inline-flex">
              <Check className="h-3.5 w-3.5" />
              Tersimpan
            </span>
          ) : null}

          <Button
            type="button"
            size="sm"
            variant="studioOutline"
            onClick={handleResetAll}
            title="Kembalikan semua slot ke default template"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </Button>

          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => void handleSave()}
            disabled={saving}
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Menyimpan..." : "Simpan"}
          </Button>
        </div>
      </header>

      {/* 3-Column Dark Studio Workspace */}
      <div className="grid flex-1 grid-cols-1 lg:min-h-0 lg:grid-cols-[360px_minmax(0,1fr)_310px]">
        {/* Column 1: Left Dynamic Slot Form */}
        <div className="min-h-[420px] lg:min-h-0">
          <SlotInspector
            blueprint={blueprint}
            customProps={customProps}
            onChange={handlePropsChange}
          />
        </div>

        {/* Column 2: Center Live @remotion/player Stage */}
        <main
          className="flex flex-col items-center justify-center overflow-y-auto bg-[#0D0E11] px-4 py-5"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)",
            backgroundSize: "20px 20px",
          }}
        >
          <div className="mb-3 flex w-full max-w-[440px] items-center justify-between text-[11px] text-[#9499A6]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#F4F5F7]">
              <Sparkles className="h-3.5 w-3.5 text-[#FF4D2D]" />
              Live 60fps Preview
            </span>
            <span className="font-mono-tabular">
              {blueprint.meta.width}×{blueprint.meta.height} ·{" "}
              {blueprint.scenes.length} scene
            </span>
          </div>

          <div
            className={cn(
              "w-full",
              isSquare ? "max-w-[440px]" : "max-w-[330px] xl:max-w-[360px]"
            )}
          >
            <DynamicRemotionPlayer
              blueprint={blueprint}
              customProps={customProps}
              autoPlay={false}
              loop
              initiallyMuted={false}
              showStudioControls
              stageClassName="rounded-xl border border-[#262932] shadow-2xl"
            />
          </div>
        </main>

        {/* Column 3: Right Export MP4 & Quota Panel */}
        <div className="min-h-[380px] lg:min-h-0">
          <ExportPanel
            projectId={project.id}
            blueprint={blueprint}
            user={user}
            hasUnsavedChanges={hasUnsavedChanges}
            onSaveBeforeRender={handleSave}
            onQuotaChanged={refreshUser}
          />
        </div>
      </div>
    </div>
  );
}

export default function StudioProjectPage() {
  return (
    <AuthGuard dark>
      <StudioWorkspaceContent />
    </AuthGuard>
  );
}

"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Clock,
  Crown,
  Download,
  Film,
  FolderKanban,
  Layers,
  Plus,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  api,
  type LibraryTemplate,
  type ProjectSummary,
  type RenderJobResponse,
} from "@/lib/api";
import {
  formatDurationSeconds,
  formatRelativeDate,
  getDisplayCategoryLabel,
} from "@/lib/format";
import { AuthGuard } from "@/components/layout/auth-guard";
import { PublicFooter } from "@/components/layout/public-footer";
import { PublicNavbar } from "@/components/layout/public-navbar";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

function DashboardContent() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const [activeTab, setActiveTab] = useState("templates");
  const [library, setLibrary] = useState<LibraryTemplate[]>([]);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [renders, setRenders] = useState<RenderJobResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creatingTemplateId, setCreatingTemplateId] = useState<string | null>(
    null
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      api.library.list(),
      api.projects.list(),
      api.renders.history().catch(() => [] as RenderJobResponse[]),
      refreshUser(),
    ])
      .then(([libData, projData, renderData]) => {
        if (!active) return;
        setLibrary(libData);
        setProjects(projData);
        setRenders(renderData);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Gagal memuat data Dashboard dari backend."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshUser]);

  const templateLookup = useMemo(() => {
    const map = new Map<string, LibraryTemplate["template"]>();
    for (const item of library) {
      map.set(item.template.id, item.template);
    }
    return map;
  }, [library]);

  const handleStartProject = async (tpl: LibraryTemplate["template"]) => {
    setCreatingTemplateId(tpl.id);
    try {
      const created = await api.projects.create({
        template_id: tpl.id,
        title: `${tpl.title.split("—")[0].trim()} Edit`,
        custom_props_json: {},
      });
      router.push(`/studio/${created.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal membuat proyek baru."
      );
      setCreatingTemplateId(null);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicNavbar />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        {/* Member Header & Quota Cards */}
        <div className="flex flex-col justify-between gap-6 border-b border-border pb-8 lg:flex-row lg:items-end">
          <div>
            <div className="mb-2 flex items-center gap-2">
              {user?.plan === "PREMIUM" ? (
                <Badge variant="default" className="gap-1">
                  <Crown className="h-3 w-3" />
                  PREMIUM MEMBER
                </Badge>
              ) : (
                <Badge variant="muted">FREE ACCOUNT</Badge>
              )}
              <span className="font-mono text-xs text-muted-foreground">
                {user?.email}
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold text-foreground">
              Halo, {user?.name || "Kreator"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Kelola template milik Anda, lanjutkan proyek Web Studio, dan
              pantau riwayat export MP4 60fps.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-4 rounded-xl border border-border bg-surface px-4 py-2.5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Kuota Render
                </p>
                <p className="font-mono-tabular text-lg font-bold text-foreground">
                  {user?.render_quota_left ?? 0}
                  <span className="ml-1 font-sans text-xs font-normal text-muted-foreground">
                    MP4
                  </span>
                </p>
              </div>
              <div className="h-7 w-px bg-border" />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Kuota AI
                </p>
                <p className="font-mono-tabular text-lg font-bold text-foreground">
                  {user?.ai_quota_left ?? 0}
                  <span className="ml-1 font-sans text-xs font-normal text-muted-foreground">
                    gen
                  </span>
                </p>
              </div>
            </div>

            <Button asChild size="default">
              <Link href="/create">
                <Sparkles className="h-4 w-4" />
                AI Studio
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/billing">Billing &amp; Top-Up</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/store">
                <Plus className="h-4 w-4" />
                Jelajahi Store
              </Link>
            </Button>
          </div>
        </div>

        {error && (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
            {error}
          </div>
        )}

        {/* 3 Main Tabs */}
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="mt-8"
        >
          <TabsList className="h-11 w-full justify-start overflow-x-auto sm:w-auto">
            <TabsTrigger value="templates" className="px-4 py-2 text-xs sm:text-sm">
              <Layers className="h-4 w-4" />
              Template Saya
              <span className="font-mono-tabular ml-1 rounded-full bg-muted px-1.5 py-0.5 text-[10px]">
                {library.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="projects" className="px-4 py-2 text-xs sm:text-sm">
              <FolderKanban className="h-4 w-4" />
              Proyek Editan
              <span className="font-mono-tabular ml-1 rounded-full bg-muted px-1.5 py-0.5 text-[10px]">
                {projects.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="renders" className="px-4 py-2 text-xs sm:text-sm">
              <Film className="h-4 w-4" />
              Riwayat Render MP4
              <span className="font-mono-tabular ml-1 rounded-full bg-muted px-1.5 py-0.5 text-[10px]">
                {renders.length}
              </span>
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: TEMPLATE SAYA (STORE & AI) */}
          <TabsContent value="templates" className="mt-6">
            {loading ? (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="aspect-[9/16] rounded-xl" />
                ))}
              </div>
            ) : library.length === 0 ? (
              <Card className="p-12 text-center">
                <Layers className="mx-auto h-10 w-10 text-muted-foreground/60" />
                <h2 className="font-display mt-4 text-lg font-bold">
                  Belum Ada Template di Koleksi Anda
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
                  Beli template satuan di Store atau buat template baru dari AI
                  Studio untuk mulai mengedit.
                </p>
                <Button asChild className="mt-6">
                  <Link href="/store">Buka Template Store</Link>
                </Button>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {library.map((item) => {
                  const tpl = item.template;
                  const meta = tpl.blueprint_json.meta;
                  const isCreating = creatingTemplateId === tpl.id;
                  const sourceLabel =
                    item.acquired_via === "AI_GENERATED"
                      ? "AI STUDIO"
                      : item.acquired_via === "PURCHASED"
                        ? "DIBELI"
                        : "STORE LIBRARY";

                  return (
                    <Card
                      key={item.id}
                      className="flex flex-col overflow-hidden transition-all hover:border-[#CFCBC2] hover:shadow-md"
                    >
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0D0E11]">
                        {tpl.thumbnail_url &&
                        !tpl.thumbnail_url.endsWith(".svg") ? (
                          <img
                            src={tpl.thumbnail_url}
                            alt={tpl.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center">
                            <Sparkles className="h-5 w-5 text-accent" />
                            <p className="mt-2 font-display text-sm font-bold text-[#F4F5F7]">
                              {tpl.title.split("—")[0].trim()}
                            </p>
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                        <div className="absolute left-3 right-3 top-3 flex items-center justify-between">
                          <Badge
                            variant="dark"
                            className="bg-black/70 text-[10px] text-white backdrop-blur-sm"
                          >
                            {sourceLabel}
                          </Badge>
                          <span className="font-mono-tabular rounded bg-black/65 px-2 py-0.5 text-[10px] text-white">
                            {getDisplayCategoryLabel(tpl)}
                          </span>
                        </div>
                        <div className="font-mono-tabular absolute bottom-2.5 left-3 text-[11px] text-white/90">
                          {meta.width}×{meta.height} · {meta.fps}fps ·{" "}
                          {formatDurationSeconds(
                            meta.durationInFrames,
                            meta.fps
                          )}
                        </div>
                      </div>

                      <CardHeader className="p-4 pb-2">
                        <CardTitle className="line-clamp-1 text-base">
                          {tpl.title}
                        </CardTitle>
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          {tpl.description}
                        </p>
                      </CardHeader>

                      <CardContent className="mt-auto flex items-center gap-2 p-4 pt-3">
                        <Button
                          type="button"
                          size="sm"
                          className="flex-1"
                          onClick={() => handleStartProject(tpl)}
                          disabled={creatingTemplateId !== null}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {isCreating ? "Membuka..." : "Edit di Studio"}
                        </Button>
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/store/${tpl.slug}`}>Detail</Link>
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* TAB 2: PROYEK EDITAN */}
          <TabsContent value="projects" className="mt-6">
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-20 w-full rounded-xl" />
                ))}
              </div>
            ) : projects.length === 0 ? (
              <Card className="p-12 text-center">
                <FolderKanban className="mx-auto h-10 w-10 text-muted-foreground/60" />
                <h2 className="font-display mt-4 text-lg font-bold">
                  Belum Ada Proyek Editan Tersimpan
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
                  Pilih salah satu template dari tab{" "}
                  <strong>Template Saya</strong> lalu klik{" "}
                  <strong>Edit di Studio</strong> untuk memulai proyek pertama
                  Anda.
                </p>
                <Button
                  type="button"
                  className="mt-6"
                  onClick={() => setActiveTab("templates")}
                >
                  Pilih dari Template Saya
                </Button>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {projects.map((project) => {
                  const tpl = templateLookup.get(project.template_id);
                  const photoCount = Object.keys(
                    project.custom_props_json?.photos ?? {}
                  ).length;
                  const textCount = Object.keys(
                    project.custom_props_json?.texts ?? {}
                  ).length;
                  const assetCount = Object.keys(
                    project.custom_props_json?.assets ?? {}
                  ).length;

                  return (
                    <Card
                      key={project.id}
                      className="flex flex-col justify-between p-5 transition-colors hover:border-[#CFCBC2]"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-[10px]">
                              {tpl ? getDisplayCategoryLabel(tpl) : "STUDIO"}
                            </Badge>
                            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              {formatRelativeDate(project.updated_at)}
                            </span>
                          </div>
                          <h3 className="font-display text-lg font-bold text-foreground">
                            {project.title}
                          </h3>
                          <p className="text-xs text-muted-foreground">
                            Template:{" "}
                            <span className="font-medium text-foreground">
                              {tpl?.title || project.template_id.slice(0, 8)}
                            </span>
                          </p>
                        </div>

                        <Button asChild size="sm">
                          <Link href={`/studio/${project.id}`}>
                            Buka Studio
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3 text-[11px] text-muted-foreground">
                        <span className="font-mono-tabular rounded bg-muted px-2 py-0.5">
                          {photoCount} foto diubah
                        </span>
                        <span className="font-mono-tabular rounded bg-muted px-2 py-0.5">
                          {textCount} teks diubah
                        </span>
                        <span className="font-mono-tabular rounded bg-muted px-2 py-0.5">
                          {assetCount} aset kustom
                        </span>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* TAB 3: RIWAYAT RENDER MP4 */}
          <TabsContent value="renders" className="mt-6">
            <Card className="overflow-hidden">
              <div className="flex flex-col justify-between gap-3 border-b border-border bg-muted/40 px-6 py-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-display text-base font-bold">
                    Riwayat Export MP4 60fps
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    File MP4 hasil render disimpan selama 48 jam sebelum
                    dibersihkan otomatis.
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs text-secondary font-medium">
                  <ShieldCheck className="h-4 w-4" />
                  Auto-refund jika render FAILED
                </div>
              </div>

              {loading ? (
                <div className="space-y-3 p-6">
                  {Array.from({ length: 2 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full rounded-lg" />
                  ))}
                </div>
              ) : renders.length === 0 ? (
                <div className="p-12 text-center">
                  <Download className="mx-auto h-10 w-10 text-muted-foreground/50" />
                  <h3 className="font-display mt-4 text-lg font-bold">
                    Belum Ada Riwayat Render MP4
                  </h3>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
                    Buka salah satu proyek di Web Studio lalu klik{" "}
                    <strong>Render MP4 60fps</strong> di panel kanan untuk
                    menghasilkan video siap unggah.
                  </p>
                  <div className="mt-6 flex justify-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setActiveTab("projects")}
                    >
                      Lihat Proyek Editan
                    </Button>
                    <Button
                      type="button"
                      onClick={() => setActiveTab("templates")}
                    >
                      Mulai dari Template
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {renders.map((job) => (
                    <div
                      key={job.id}
                      className="flex flex-col justify-between gap-4 px-6 py-4 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant={
                              job.status === "DONE"
                                ? "secondary"
                                : job.status === "FAILED"
                                  ? "default"
                                  : "outline"
                            }
                            className="font-mono text-[10px]"
                          >
                            {job.status}
                          </Badge>
                          <span className="font-display text-sm font-bold text-foreground">
                            {job.project_title || `Project ${job.project_id.slice(0, 8)}`}
                          </span>
                          <span className="font-mono-tabular text-xs text-muted-foreground">
                            {job.progress_percent}%
                          </span>
                        </div>

                        <p className="text-xs text-muted-foreground">
                          Dibuat {formatRelativeDate(job.created_at)}
                          {job.expires_at
                            ? ` · Berlaku sampai ${formatRelativeDate(job.expires_at)}`
                            : ""}
                        </p>

                        {job.status === "FAILED" && (
                          <p className="text-xs text-red-600">
                            Gagal (1 kuota dikembalikan otomatis):{" "}
                            {job.error_message || "Render error"}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {job.status === "DONE" && job.output_mp4_url ? (
                          <Button asChild size="sm" variant="secondary">
                            <a
                              href={job.output_mp4_url}
                              download={`oneremo-${job.id.slice(0, 8)}.mp4`}
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download MP4
                            </a>
                          </Button>
                        ) : (
                          <Button asChild size="sm" variant="outline">
                            <Link href={`/studio/${job.project_id}`}>
                              Buka Studio
                            </Link>
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      <PublicFooter />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AuthGuard>
      <DashboardContent />
    </AuthGuard>
  );
}

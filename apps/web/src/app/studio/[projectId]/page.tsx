"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { PlayerRef } from "@remotion/player";
import type { Scene } from "@oneremo/remotion/schema";
import type { CustomBlueprintProps } from "@oneremo/remotion/slots";
import { Lock } from "lucide-react";
import {
  api,
  ApiError,
  type ProjectDetail,
  type RecipeFeedbackRating,
} from "@/lib/api";
import { AuthGuard } from "@/components/layout/auth-guard";
import { useAuth } from "@/components/providers/auth-provider";
import { ContextInspector } from "@/components/studio/context-inspector";
import { ExportModal } from "@/components/studio/export-modal";
import { MediaAssetBin } from "@/components/studio/media-asset-bin";
import { MultiTrackTimeline } from "@/components/studio/multi-track-timeline";
import { SaveRecipeModal } from "@/components/studio/save-recipe-modal";
import { TopAppBar } from "@/components/studio/top-app-bar";
import { ViewportMonitor } from "@/components/studio/viewport-monitor";
import { Button } from "@/components/ui/button";

interface HistoryState {
  past: CustomBlueprintProps[];
  present: CustomBlueprintProps;
  future: CustomBlueprintProps[];
}

const MAX_HISTORY = 40;

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return (
    tag === "input" ||
    tag === "textarea" ||
    tag === "select" ||
    target.isContentEditable
  );
}

function NleStudioWorkspace() {
  const params = useParams<{ projectId: string }>();
  const projectId = params?.projectId;
  const { user, refreshUser } = useAuth();

  const playerRef = useRef<PlayerRef | null>(null);

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [title, setTitle] = useState("");
  const [history, setHistory] = useState<HistoryState>({
    past: [],
    present: {},
    future: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [accessDenied, setAccessDenied] = useState(false);

  const [saving, setSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  // NLE Transport & Selection State
  const [currentFrame, setCurrentFrame] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [activeRenderPercent, setActiveRenderPercent] = useState<number | null>(
    null
  );
  const [saveRecipeOpen, setSaveRecipeOpen] = useState(false);
  const [feedbackSubmitted, setFeedbackSubmitted] =
    useState<RecipeFeedbackRating | null>(null);
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

  // Keep latest frame in a ref to avoid stale closures in keyboard handler
  const currentFrameRef = useRef(0);
  currentFrameRef.current = currentFrame;

  const isPlayingRef = useRef(false);
  isPlayingRef.current = isPlaying;

  const isMutedRef = useRef(false);
  isMutedRef.current = isMuted;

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
        setHistory({
          past: [],
          present: data.custom_props_json ?? {},
          future: [],
        });
        const firstScene = data.template.blueprint_json.scenes[0];
        setSelectedSceneId(firstScene?.id ?? null);
        setHasUnsavedChanges(false);
        setError(null);
        setAccessDenied(false);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 403) {
          setAccessDenied(true);
        }
        setError(
          err instanceof Error
            ? err.message
            : "Proyek tidak ditemukan atau akses ditolak."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId]);

  const blueprint = project?.template.blueprint_json ?? null;
  const durationInFrames = blueprint?.meta.durationInFrames ?? 60;

  const handlePropsChange = useCallback((next: CustomBlueprintProps) => {
    setHistory((prev) => ({
      past: [...prev.past.slice(-(MAX_HISTORY - 1)), prev.present],
      present: next,
      future: [],
    }));
    setHasUnsavedChanges(true);
    setJustSaved(false);
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future.slice(0, MAX_HISTORY - 1)],
      };
    });
    setHasUnsavedChanges(true);
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      return {
        past: [...prev.past.slice(-(MAX_HISTORY - 1)), prev.present],
        present: next,
        future: prev.future.slice(1),
      };
    });
    setHasUnsavedChanges(true);
  }, []);

  const handleResetAll = useCallback(() => {
    handlePropsChange({});
  }, [handlePropsChange]);

  const handleSave = useCallback(async (): Promise<boolean> => {
    if (!project) return false;
    setSaving(true);
    try {
      const updated = await api.projects.update(project.id, {
        title: title.trim() || project.title,
        custom_props_json: history.present,
      });
      setProject(updated);
      setTitle(updated.title);
      setHasUnsavedChanges(false);
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2400);
      return true;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan proyek."
      );
      return false;
    } finally {
      setSaving(false);
    }
  }, [history.present, project, title]);

  const seekToFrame = useCallback(
    (frame: number) => {
      const clamped = Math.max(
        0,
        Math.min(Math.max(0, durationInFrames - 1), Math.round(frame))
      );
      playerRef.current?.seekTo(clamped);
      if (clamped !== currentFrameRef.current) {
        currentFrameRef.current = clamped;
        setCurrentFrame(clamped);
      }
    },
    [durationInFrames]
  );

  const handleFrameUpdate = useCallback((nextFrame: number) => {
    const rounded = Math.max(0, Math.round(nextFrame));
    if (rounded !== currentFrameRef.current) {
      currentFrameRef.current = rounded;
      setCurrentFrame(rounded);
    }
  }, []);

  const handlePlayStateChange = useCallback((playing: boolean) => {
    if (playing !== isPlayingRef.current) {
      isPlayingRef.current = playing;
      setIsPlaying(playing);
    }
  }, []);

  const togglePlay = useCallback((e?: React.SyntheticEvent | Event) => {
    const player = playerRef.current;
    if (!player) return;
    if (isPlayingRef.current) {
      player.pause();
    } else {
      // Unmute and pass the real click/key event directly to Remotion Player so browser autoplay policy unlocks audio
      if (!isMutedRef.current) {
        player.unmute();
        player.setVolume(1);
      }
      console.info("[STUDIO AUDIO] Play triggered", {
        isMuted: isMutedRef.current,
        playerMuted: player.isMuted(),
        playerVolume: player.getVolume(),
        hasUserGestureEvent: Boolean(e),
      });
      player.play(e as React.SyntheticEvent | undefined);
    }
  }, []);

  const handleMuteStateChange = useCallback((muted: boolean) => {
    if (muted !== isMutedRef.current) {
      isMutedRef.current = muted;
      setIsMuted(muted);
    }
  }, []);

  const stepFrame = useCallback(
    (delta: number) => {
      const player = playerRef.current;
      if (player && isPlayingRef.current) {
        player.pause();
      }
      seekToFrame(currentFrameRef.current + delta);
    },
    [seekToFrame]
  );

  const toggleMute = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    if (isMutedRef.current) {
      player.unmute();
      player.setVolume(1);
      isMutedRef.current = false;
      setIsMuted(false);
    } else {
      player.mute();
      isMutedRef.current = true;
      setIsMuted(true);
    }
  }, []);

  const handleSelectScene = useCallback((scene: Scene) => {
    setSelectedSceneId(scene.id);
  }, []);

  const showToast = useCallback((msg: string) => {
    setFeedbackToast(msg);
    window.setTimeout(() => {
      setFeedbackToast((cur) => (cur === msg ? null : cur));
    }, 3600);
  }, []);

  const handleFeedbackUp = useCallback(async () => {
    if (!project || feedbackBusy || feedbackSubmitted) return;
    setFeedbackBusy(true);
    try {
      await api.recipes.submitFeedback(project.id, { rating: "UP" });
      setFeedbackSubmitted("UP");
      showToast("Tersimpan ke memori kualitas AI (+3.0 skor)");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setFeedbackSubmitted("UP");
        showToast("Feedback proyek ini sudah tercatat di memori AI");
      } else {
        showToast(
          err instanceof Error ? err.message : "Gagal mengirim feedback."
        );
      }
    } finally {
      setFeedbackBusy(false);
    }
  }, [feedbackBusy, feedbackSubmitted, project, showToast]);

  const handleFeedbackDown = useCallback(
    async (reason: string) => {
      if (!project || feedbackBusy || feedbackSubmitted) return;
      setFeedbackBusy(true);
      try {
        await api.recipes.submitFeedback(project.id, {
          rating: "DOWN",
          note: reason || undefined,
        });
        setFeedbackSubmitted("DOWN");
        showToast("Feedback dicatat — AI akan menghindari pola ini");
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          setFeedbackSubmitted("DOWN");
          showToast("Feedback proyek ini sudah tercatat sebelumnya");
        } else {
          showToast(
            err instanceof Error ? err.message : "Gagal mengirim feedback."
          );
        }
      } finally {
        setFeedbackBusy(false);
      }
    },
    [feedbackBusy, feedbackSubmitted, project, showToast]
  );

  // Global NLE Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;

      // Ctrl/Cmd + S -> Save
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void handleSave();
        return;
      }

      // Ctrl/Cmd + Z / Ctrl/Cmd + Shift + Z -> Undo / Redo (when not typing in a text input)
      if (mod && e.key.toLowerCase() === "z" && !isEditableElement(e.target)) {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if (mod && e.key.toLowerCase() === "y" && !isEditableElement(e.target)) {
        e.preventDefault();
        handleRedo();
        return;
      }

      // Ignore transport keys if user is focused on an input/textarea/select
      if (isEditableElement(e.target)) return;

      if (e.code === "Space") {
        e.preventDefault();
        togglePlay(e);
      } else if (e.key === "ArrowLeft" || e.key === ",") {
        e.preventDefault();
        stepFrame(e.shiftKey ? -10 : -1);
      } else if (e.key === "ArrowRight" || e.key === ".") {
        e.preventDefault();
        stepFrame(e.shiftKey ? 10 : 1);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleRedo, handleSave, handleUndo, stepFrame, togglePlay]);

  const selectedSceneInfo = useMemo(() => {
    if (!blueprint) return { scene: null as Scene | null, index: 0 };
    const sorted = [...blueprint.scenes].sort(
      (a, b) => a.startFrame - b.startFrame
    );
    const idx = sorted.findIndex((s) => s.id === selectedSceneId);
    if (idx >= 0) return { scene: sorted[idx], index: idx };
    return { scene: sorted[0] ?? null, index: 0 };
  }, [blueprint, selectedSceneId]);

  if (loading) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#0B0C0F] text-[#7C8394]">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#232732] border-t-[#E6FF2A]" />
        <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.12em]">
          MEMUAT STUDIO NLE 60FPS...
        </p>
      </div>
    );
  }

  if (error || !project || !blueprint) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#0B0C0F] px-4 text-center text-[#ECEEF2]">
        {accessDenied && (
          <div className="mb-4 flex h-12 w-12 items-center justify-center border border-[#E6FF2A]/40 bg-[#E6FF2A]/10 text-[#E6FF2A]">
            <Lock className="h-5 w-5" />
          </div>
        )}
        <h1 className="font-display text-2xl font-bold">
          {accessDenied
            ? "Akses Studio Terkunci"
            : "Proyek Tidak Dapat Dibuka"}
        </h1>
        <p className="mt-2 max-w-md text-sm text-[#7C8394]">
          {error || "Proyek tidak ditemukan."}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {accessDenied && (
            <Button asChild>
              <Link href="/store">Beli Template di Katalog</Link>
            </Button>
          )}
          <Button asChild variant={accessDenied ? "outline" : "default"}>
            <Link href="/dashboard">Kembali ke Dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }

  const effectiveAudioUrl =
    history.present.audio === null
      ? null
      : history.present.audio?.url ?? blueprint.editableSlots.audio?.defaultUrl;

  const isAiGeneratedTemplate = project.template.source_type !== "STORE";
  const hasMotionOrFxEdits = Boolean(
    history.present.globalFx ||
      history.present.colorGrade ||
      (history.present.sceneOverrides &&
        Object.keys(history.present.sceneOverrides).length > 0) ||
      (history.present.theme && Object.keys(history.present.theme).length > 0)
  );
  const showRecipeFeedback = isAiGeneratedTemplate || hasMotionOrFxEdits;

  return (
    <div className="studio-dark flex h-screen w-screen flex-col overflow-hidden bg-[#0B0C0F] text-[#ECEEF2]">
      {/* ZONE 1: TOP APPLICATION BAR (h-12) */}
      <TopAppBar
        title={title}
        onTitleChange={(next) => {
          setTitle(next);
          setHasUnsavedChanges(true);
        }}
        width={blueprint.meta.width}
        height={blueprint.meta.height}
        fps={blueprint.meta.fps}
        quotaLeft={user?.render_quota_left ?? 0}
        saving={saving}
        hasUnsavedChanges={hasUnsavedChanges}
        justSaved={justSaved}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onReset={handleResetAll}
        onSave={() => void handleSave()}
        onOpenExport={() => setExportOpen(true)}
        activeRenderPercent={activeRenderPercent}
        showRecipeFeedback={showRecipeFeedback}
        feedbackSubmitted={feedbackSubmitted}
        feedbackBusy={feedbackBusy}
        onFeedbackUp={() => void handleFeedbackUp()}
        onFeedbackDown={(reason) => void handleFeedbackDown(reason)}
        onOpenSaveRecipe={() => setSaveRecipeOpen(true)}
      />

      {/* MIDDLE WORKSPACE ROW: LEFT BIN | CENTER MONITOR | RIGHT INSPECTOR */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* ZONE 2: LEFT MEDIA & ASSET BIN (w-[300px], collapsible) */}
        <MediaAssetBin
          blueprint={blueprint}
          customProps={history.present}
          onChange={handlePropsChange}
          onJumpToFrame={seekToFrame}
          collapsed={leftCollapsed}
          onToggleCollapse={() => setLeftCollapsed((c) => !c)}
        />

        {/* ZONE 3: CENTER PRO VIEWPORT MONITOR */}
        <ViewportMonitor
          playerRef={playerRef}
          blueprint={blueprint}
          customProps={history.present}
          currentFrame={currentFrame}
          isPlaying={isPlaying}
          isLooping={isLooping}
          isMuted={isMuted}
          onFrameUpdate={handleFrameUpdate}
          onPlayStateChange={handlePlayStateChange}
          onMuteStateChange={handleMuteStateChange}
          onTogglePlay={togglePlay}
          onStepFrame={stepFrame}
          onToggleLoop={() => setIsLooping((l) => !l)}
          onToggleMute={toggleMute}
        />

        {/* ZONE 4: RIGHT CONTEXT INSPECTOR (w-[300px]) */}
        <ContextInspector
          blueprint={blueprint}
          selectedScene={selectedSceneInfo.scene}
          selectedSceneIndex={selectedSceneInfo.index}
          customProps={history.present}
          onChange={handlePropsChange}
          onJumpToFrame={seekToFrame}
        />
      </div>

      {/* ZONE 5: BOTTOM REAL MULTI-TRACK TIMELINE DOCK (h-[220px]) */}
      <MultiTrackTimeline
        blueprint={blueprint}
        currentFrame={currentFrame}
        selectedSceneId={selectedSceneInfo.scene?.id ?? null}
        audioFileUrl={effectiveAudioUrl}
        onSeekFrame={seekToFrame}
        onSelectScene={handleSelectScene}
      />

      {/* DEDICATED EXPORT MODAL */}
      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        projectId={project.id}
        projectTitle={title || project.title}
        blueprint={blueprint}
        user={user}
        onSaveBeforeRender={handleSave}
        onQuotaChanged={refreshUser}
        onActivePercentChange={setActiveRenderPercent}
      />
      {/* SAVE RECIPE / STYLE MODAL */}
      <SaveRecipeModal
        open={saveRecipeOpen}
        onClose={() => setSaveRecipeOpen(false)}
        projectId={project.id}
        projectTitle={title || project.title}
        blueprint={blueprint}
        customProps={history.present}
        onSaved={(resp) => {
          setFeedbackSubmitted("SAVE_STYLE");
          showToast(
            `Gaya "${resp.recipe.title}" tersimpan ke Memori AI (VERIFIED)`
          );
        }}
      />

      {/* SUBTLE NLE FEEDBACK TOAST */}
      {feedbackToast && (
        <div className="pointer-events-none fixed bottom-6 right-6 z-50 border border-[#E6FF2A]/50 bg-[#0B0C0F]/95 px-4 py-2.5 font-mono text-[11px] text-[#ECEEF2] shadow-2xl">
          <span className="mr-2 inline-block h-1.5 w-1.5 bg-[#E6FF2A]" />
          {feedbackToast}
        </div>
      )}
    </div>
  );
}

export default function StudioProjectPage() {
  return (
    <AuthGuard dark>
      <NleStudioWorkspace />
    </AuthGuard>
  );
}

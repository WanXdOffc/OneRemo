"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { MotionTemplateBlueprint, Scene } from "@oneremo/remotion/schema";
import { Minus, Music, Plus, Type, Film } from "lucide-react";
import { formatTimecode } from "@/lib/format";
import {
  generateWaveformBars,
  getFriendlyFileName,
  getModuleDisplayMeta,
} from "./studio-helpers";
import { cn } from "@/lib/utils";

const WAVEFORM_CACHE = new Map<string, number[]>();

/**
 * Decodes real audio PCM peaks using Web Audio API (`AudioContext.decodeAudioData`)
 * so Track A1 renders authentic audio waveform dynamics instead of a flat line.
 */
function useRealAudioWaveform(
  audioUrl: string | null | undefined,
  barCount: number,
  fallbackSeed: string
): { bars: number[]; status: "idle" | "loading" | "decoded" | "error" } {
  const [state, setState] = useState<{
    bars: number[];
    status: "idle" | "loading" | "decoded" | "error";
  }>(() => {
    if (audioUrl && WAVEFORM_CACHE.has(audioUrl)) {
      return { bars: WAVEFORM_CACHE.get(audioUrl)!, status: "decoded" };
    }
    return {
      bars: generateWaveformBars(fallbackSeed, barCount),
      status: audioUrl ? "loading" : "idle",
    };
  });

  useEffect(() => {
    if (!audioUrl) {
      setState({ bars: [], status: "idle" });
      return;
    }

    const cached = WAVEFORM_CACHE.get(audioUrl);
    if (cached && cached.length === barCount) {
      setState({ bars: cached, status: "decoded" });
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    setState((prev) => ({
      bars: prev.bars.length > 0 ? prev.bars : generateWaveformBars(fallbackSeed, barCount),
      status: "loading",
    }));

    async function decodePeaks() {
      let audioCtx: AudioContext | null = null;
      try {
        const res = await fetch(audioUrl!, {
          mode: "cors",
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} fetching audio for waveform`);
        }
        const arrayBuffer = await res.arrayBuffer();
        if (cancelled) return;

        const AudioCtxCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtxCtor) {
          throw new Error("Web Audio API not supported in this browser");
        }

        audioCtx = new AudioCtxCtor();
        const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
        if (cancelled) return;

        const channelData = audioBuffer.getChannelData(0);
        const totalSamples = channelData.length;
        const samplesPerBar = Math.max(1, Math.floor(totalSamples / barCount));
        const rawPeaks: number[] = [];

        for (let i = 0; i < barCount; i++) {
          const start = i * samplesPerBar;
          const end = Math.min(totalSamples, start + samplesPerBar);
          let sumSq = 0;
          let peak = 0;
          // Stride for fast decoding on long tracks without losing peaks
          const stride = Math.max(1, Math.floor((end - start) / 240));
          let count = 0;
          for (let j = start; j < end; j += stride) {
            const amp = Math.abs(channelData[j]);
            sumSq += amp * amp;
            if (amp > peak) peak = amp;
            count++;
          }
          const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
          // Blend RMS + peak so beats and quiet passages both read clearly
          rawPeaks.push(rms * 0.65 + peak * 0.35);
        }

        const maxPeak = Math.max(...rawPeaks, 0.001);
        const normalized = rawPeaks.map((v) =>
          Math.max(0.1, Math.min(1, Math.pow(v / maxPeak, 0.85)))
        );

        WAVEFORM_CACHE.set(audioUrl!, normalized);
        if (!cancelled) {
          console.info("[STUDIO AUDIO] Decoded real waveform peaks", {
            audioUrl,
            durationSec: Number(audioBuffer.duration.toFixed(2)),
            sampleRate: audioBuffer.sampleRate,
            bars: normalized.length,
          });
          setState({ bars: normalized, status: "decoded" });
        }
      } catch (err) {
        if (cancelled || (err instanceof DOMException && err.name === "AbortError")) {
          return;
        }
        console.warn("[STUDIO AUDIO] Waveform decode failed:", audioUrl, err);
        setState({
          bars: generateWaveformBars(fallbackSeed, barCount),
          status: "error",
        });
      } finally {
        if (audioCtx && audioCtx.state !== "closed") {
          void audioCtx.close().catch(() => {});
        }
      }
    }

    void decodePeaks();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [audioUrl, barCount, fallbackSeed]);

  return state;
}

export interface MultiTrackTimelineProps {
  blueprint: MotionTemplateBlueprint;
  currentFrame: number;
  selectedSceneId: string | null;
  audioFileUrl?: string | null;
  onSeekFrame: (frame: number) => void;
  onSelectScene: (scene: Scene) => void;
}

export function MultiTrackTimeline({
  blueprint,
  currentFrame,
  selectedSceneId,
  audioFileUrl,
  onSeekFrame,
  onSelectScene,
}: MultiTrackTimelineProps) {
  const [zoom, setZoom] = useState(1); // 1x .. 4x
  const trackCanvasRef = useRef<HTMLDivElement>(null);
  const scrubbingRef = useRef(false);

  const { fps, durationInFrames, beatFrames = [] } = blueprint.meta;
  const totalSeconds = durationInFrames / Math.max(1, fps);

  const sortedScenes = useMemo(
    () => [...blueprint.scenes].sort((a, b) => a.startFrame - b.startFrame),
    [blueprint.scenes]
  );

  // Dynamic ruler tick interval based on duration and zoom
  const tickStepSec = useMemo(() => {
    const effective = totalSeconds / zoom;
    if (effective <= 10) return 1;
    if (effective <= 25) return 2;
    return 5;
  }, [totalSeconds, zoom]);

  const rulerTicks = useMemo(() => {
    const ticks: number[] = [];
    for (let s = 0; s <= Math.ceil(totalSeconds); s += tickStepSec) {
      if (s <= totalSeconds + 0.05) ticks.push(s);
    }
    return ticks;
  }, [totalSeconds, tickStepSec]);

  const BAR_COUNT = 128;
  const { bars: waveformBars, status: waveformStatus } = useRealAudioWaveform(
    audioFileUrl,
    BAR_COUNT,
    `${blueprint.meta.title}-${audioFileUrl ?? "default"}`
  );

  const clientXToFrame = (clientX: number): number => {
    const el = trackCanvasRef.current;
    if (!el) return currentFrame;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return Math.round(ratio * (durationInFrames - 1));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    scrubbingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    onSeekFrame(clientXToFrame(e.clientX));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scrubbingRef.current) return;
    onSeekFrame(clientXToFrame(e.clientX));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scrubbingRef.current) return;
    scrubbingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const playheadPct =
    (Math.max(0, Math.min(durationInFrames - 1, currentFrame)) /
      Math.max(1, durationInFrames - 1)) *
    100;

  return (
    <section className="flex h-[220px] shrink-0 flex-col border-t border-[#232732] bg-[#12141A] text-[#ECEEF2] select-none">
      {/* Timeline Dock Top Bar */}
      <div className="flex h-8 shrink-0 items-center justify-between border-b border-[#232732] bg-[#161920] px-3">
        <div className="flex items-center gap-3 font-mono text-[10px]">
          <span className="font-semibold uppercase tracking-[0.12em] text-[#ECEEF2]">
            TIMELINE
          </span>
          <span className="text-[#7C8394]">
            {sortedScenes.length} SCENES · {beatFrames.length} BEATS
          </span>
        </div>

        {/* Zoom Controls (- / slider / +) */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
            aria-label="Zoom out timeline"
            className="flex h-5 w-5 items-center justify-center border border-[#232732] bg-[#0B0C0F] text-[#7C8394] hover:text-white"
          >
            <Minus className="h-3 w-3" />
          </button>
          <input
            type="range"
            min={1}
            max={4}
            step={0.25}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            aria-label="Zoom timeline"
            className="w-20 accent-[#E6FF2A]"
          />
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, Number((z + 0.5).toFixed(1))))}
            aria-label="Zoom in timeline"
            className="flex h-5 w-5 items-center justify-center border border-[#232732] bg-[#0B0C0F] text-[#7C8394] hover:text-white"
          >
            <Plus className="h-3 w-3" />
          </button>
          <span className="font-mono-tabular w-9 text-right text-[10px] text-[#7C8394]">
            {zoom.toFixed(1)}x
          </span>
        </div>
      </div>

      {/* Multi-Track Body: Fixed Left Track Labels + Scrollable Right Tracks */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Track Header Column */}
        <div className="flex w-[132px] shrink-0 flex-col border-r border-[#232732] bg-[#0F1117]">
          {/* Ruler label */}
          <div className="flex h-7 items-center border-b border-[#232732] px-2.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#7C8394]">
            {formatTimecode(currentFrame, fps)}
          </div>

          {/* V2 · Text / Overlay */}
          <div className="flex h-11 items-center gap-2 border-b border-[#232732] px-2.5 font-mono text-[10px] text-[#7C8394]">
            <Type className="h-3 w-3 text-[#A855F7]" />
            <span className="truncate">V2 · Text/FX</span>
          </div>

          {/* V1 · Scenes */}
          <div className="flex h-14 items-center gap-2 border-b border-[#232732] px-2.5 font-mono text-[10px] text-[#ECEEF2]">
            <Film className="h-3 w-3 text-[#E6FF2A]" />
            <span className="truncate font-semibold">V1 · Scenes</span>
          </div>

          {/* A1 · Audio */}
          <div className="flex flex-1 items-center gap-2 px-2.5 font-mono text-[10px] text-[#7C8394]">
            <Music className="h-3 w-3 text-emerald-400" />
            <span className="truncate">A1 · Audio</span>
          </div>
        </div>

        {/* Right Scrollable Tracks Canvas */}
        <div className="studio-scroll relative flex-1 overflow-x-auto overflow-y-hidden bg-[#0B0C0F]">
          <div
            ref={trackCanvasRef}
            style={{ width: `${Math.max(100, zoom * 100)}%` }}
            className="relative flex h-full min-w-full flex-col"
          >
            {/* 1. Interactive Scrubbable Time Ruler */}
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="relative h-7 shrink-0 cursor-ew-resize border-b border-[#232732] bg-[#161920]"
            >
              {rulerTicks.map((sec) => {
                const leftPct = Math.min(100, (sec / Math.max(0.1, totalSeconds)) * 100);
                const mm = String(Math.floor(sec / 60)).padStart(2, "0");
                const ss = String(Math.floor(sec % 60)).padStart(2, "0");
                return (
                  <div
                    key={sec}
                    style={{ left: `${leftPct}%` }}
                    className="pointer-events-none absolute bottom-0 top-0 flex flex-col justify-between border-l border-white/[0.12] pl-1"
                  >
                    <span className="font-mono-tabular text-[9px] text-[#7C8394]">
                      {mm}:{ss}
                    </span>
                    <span className="h-1.5 w-px bg-white/25" />
                  </div>
                );
              })}
            </div>

            {/* 2. Track V2 · Text / Overlay Cues */}
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="relative h-11 shrink-0 border-b border-[#232732] bg-[#0B0C0F]"
            >
              {sortedScenes.map((scene) => {
                const meta = getModuleDisplayMeta(scene.module);
                if (!meta.hasTextOverlay) return null;
                const leftPct = (scene.startFrame / durationInFrames) * 100;
                const widthPct = (scene.durationInFrames / durationInFrames) * 100;
                const isSelected = selectedSceneId === scene.id;

                return (
                  <button
                    key={`v2-${scene.id}`}
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => {
                      onSelectScene(scene);
                      onSeekFrame(scene.startFrame + 2);
                    }}
                    style={{
                      left: `${leftPct}%`,
                      width: `calc(${widthPct}% - 2px)`,
                    }}
                    className={cn(
                      "absolute bottom-1.5 top-1.5 flex items-center overflow-hidden border px-2 text-left font-mono text-[9px] transition-colors",
                      isSelected
                        ? "border-[#E6FF2A]/70 bg-[#1B1F2A] text-[#E6FF2A]"
                        : "border-[#2B3040] bg-[#141720] text-[#7C8394] hover:border-white/25 hover:text-[#ECEEF2]"
                    )}
                  >
                    <span className="truncate">T · {meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* 3. Track V1 · Proportional Scene Blocks */}
            <div className="relative h-14 shrink-0 border-b border-[#232732] bg-[#0D0F14]">
              {sortedScenes.map((scene, idx) => {
                const meta = getModuleDisplayMeta(scene.module);
                const leftPct = (scene.startFrame / durationInFrames) * 100;
                const widthPct = (scene.durationInFrames / durationInFrames) * 100;
                const isSelected = selectedSceneId === scene.id;

                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => {
                      onSelectScene(scene);
                      onSeekFrame(scene.startFrame + 2);
                    }}
                    style={{
                      left: `${leftPct}%`,
                      width: `calc(${widthPct}% - 2px)`,
                    }}
                    className={cn(
                      "absolute bottom-1.5 top-1.5 flex flex-col justify-between overflow-hidden border px-2 py-1 text-left transition-all",
                      isSelected
                        ? "z-10 border-[#E6FF2A] bg-[#1C202B] shadow-[0_0_0_1px_rgba(230,255,42,0.35)]"
                        : "border-[#262B38] bg-[#151821] hover:border-white/30 hover:bg-[#191D27]"
                    )}
                  >
                    {/* Subtle NLE top color coding strip */}
                    <span
                      className="absolute inset-x-0 top-0 h-[2px]"
                      style={{
                        backgroundColor: isSelected
                          ? "#E6FF2A"
                          : meta.trackColor,
                      }}
                    />
                    <div className="flex w-full items-center justify-between gap-1 pt-0.5">
                      <span className="truncate text-[10px] font-semibold text-[#ECEEF2]">
                        {String(idx + 1).padStart(2, "0")} {meta.shortLabel}
                      </span>
                    </div>
                    <span className="font-mono-tabular truncate text-[9px] text-[#7C8394]">
                      {(scene.durationInFrames / fps).toFixed(1)}s ·{" "}
                      {scene.durationInFrames}f
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 4. Track A1 · Authentic WebAudio Decoded Waveform + Beat Markers */}
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="relative flex flex-1 cursor-ew-resize items-center bg-[#090B0E] px-0.5"
            >
              <div className="relative flex h-11 w-full items-center overflow-hidden border border-emerald-500/30 bg-emerald-950/25 px-1">
                {audioFileUrl && waveformBars.length > 0 ? (
                  <svg
                    viewBox={`0 0 ${waveformBars.length * 10} 40`}
                    preserveAspectRatio="none"
                    className="h-[36px] w-full"
                    aria-label="Audio Waveform"
                  >
                    {/* Subtle horizontal centerline */}
                    <line
                      x1="0"
                      y1="20"
                      x2={waveformBars.length * 10}
                      y2="20"
                      stroke="rgba(52, 211, 153, 0.22)"
                      strokeWidth="1"
                    />
                    {waveformBars.map((amp, i) => {
                      const barPct = (i / Math.max(1, waveformBars.length - 1)) * 100;
                      const isPlayed = barPct <= playheadPct;
                      const barHeight = Math.max(4, Math.round(amp * 34));
                      const y = (40 - barHeight) / 2;
                      return (
                        <rect
                          key={i}
                          x={i * 10 + 1.5}
                          y={y}
                          width={6.5}
                          height={barHeight}
                          rx={1.5}
                          fill={
                            isPlayed
                              ? "rgba(52, 211, 153, 0.92)"
                              : "rgba(52, 211, 153, 0.42)"
                          }
                        />
                      );
                    })}
                  </svg>
                ) : (
                  <div className="flex w-full items-center justify-center font-mono text-[9px] uppercase tracking-wider text-[#7C8394]">
                    {audioFileUrl ? "Memuat waveform..." : "Audio Track A1 dimatikan"}
                  </div>
                )}

                {/* Beat Frame Dots from Blueprint */}
                {beatFrames.map((bf, idx) => {
                  const pct = (bf / Math.max(1, durationInFrames)) * 100;
                  if (pct < 0 || pct > 100) return null;
                  return (
                    <span
                      key={`${bf}-${idx}`}
                      style={{ left: `${pct}%` }}
                      title={`Beat @ frame ${bf}`}
                      className="pointer-events-none absolute top-1 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-[#E6FF2A]/85"
                    />
                  );
                })}

                <span className="pointer-events-none absolute bottom-0.5 left-1.5 flex items-center gap-1.5 bg-[#07080A]/85 px-1.5 font-mono text-[9px] text-emerald-300/95">
                  <span>{getFriendlyFileName(audioFileUrl)}</span>
                  {waveformStatus === "loading" && (
                    <span className="text-[#7C8394]">· DECODING</span>
                  )}
                  {waveformStatus === "decoded" && (
                    <span className="text-[#E6FF2A]">· PCM</span>
                  )}
                </span>
              </div>
            </div>

            {/* Global Vertical Acid-Lime Playhead Needle */}
            <div
              style={{ left: `${playheadPct}%` }}
              className="pointer-events-none absolute bottom-0 top-0 z-30 w-[1.5px] bg-[#E6FF2A]"
            >
              <div className="absolute -left-[5px] top-0 h-3 w-[11px] bg-[#E6FF2A]" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

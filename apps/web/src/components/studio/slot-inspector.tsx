"use client";

import React, { useState } from "react";
import type {
  BlueprintTheme,
  CuratedFont,
  MotionTemplateBlueprint,
} from "@oneremo/remotion/schema";
import type { CustomBlueprintProps } from "@oneremo/remotion/slots";
import {
  Image as ImageIcon,
  Layers,
  Music,
  Palette,
  RotateCcw,
  Type,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
import { api, type AssetRole } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const CURATED_FONTS: CuratedFont[] = [
  "Plus Jakarta Sans",
  "Space Grotesk",
  "Bricolage Grotesque",
  "Inter",
  "Syne",
  "Playfair Display",
  "Montserrat",
  "JetBrains Mono",
  "Instrument Serif",
  "Poppins",
];

type InspectorTab = "photos" | "texts" | "assets" | "audio";

function mapSlotAssetRole(role: string): AssetRole {
  const upper = role.toUpperCase();
  if (upper.includes("DEVICE") || upper.includes("PHONE")) return "DEVICE_FRAME";
  if (upper.includes("STICKER")) return "STICKER";
  if (upper.includes("LOGO") || upper.includes("WATERMARK")) return "LOGO";
  if (upper.includes("BG") || upper.includes("BACKGROUND")) return "BACKGROUND";
  return "OTHER";
}

function isMultilineTextSlot(slot: {
  slotId: string;
  label: string;
  defaultValue: string;
}): boolean {
  const key = `${slot.slotId} ${slot.label}`.toLowerCase();
  return (
    slot.defaultValue.includes("\n") ||
    slot.defaultValue.length > 60 ||
    key.includes("code") ||
    key.includes("snippet") ||
    key.includes("lyric") ||
    key.includes("terminal")
  );
}

export interface SlotInspectorProps {
  blueprint: MotionTemplateBlueprint;
  customProps: CustomBlueprintProps;
  onChange: (next: CustomBlueprintProps) => void;
}

export function SlotInspector({
  blueprint,
  customProps,
  onChange,
}: SlotInspectorProps) {
  const { photos, texts, assets, audio } = blueprint.editableSlots;

  const defaultTab: InspectorTab =
    photos.length > 0
      ? "photos"
      : texts.length > 0
        ? "texts"
        : assets.length > 0
          ? "assets"
          : "audio";

  const [tab, setTab] = useState<InspectorTab>(defaultTab);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const mergedTheme: BlueprintTheme = {
    ...blueprint.theme,
    ...(customProps.theme ?? {}),
  };

  const updatePhoto = (slotId: string, url?: string) => {
    const nextPhotos = { ...(customProps.photos ?? {}) };
    if (url === undefined) {
      delete nextPhotos[slotId];
    } else {
      nextPhotos[slotId] = url;
    }
    onChange({ ...customProps, photos: nextPhotos });
  };

  const updateText = (slotId: string, value?: string) => {
    const nextTexts = { ...(customProps.texts ?? {}) };
    if (value === undefined) {
      delete nextTexts[slotId];
    } else {
      nextTexts[slotId] = value;
    }
    onChange({ ...customProps, texts: nextTexts });
  };

  const updateAsset = (slotId: string, url?: string) => {
    const nextAssets = { ...(customProps.assets ?? {}) };
    if (url === undefined) {
      delete nextAssets[slotId];
    } else {
      nextAssets[slotId] = url;
    }
    onChange({ ...customProps, assets: nextAssets });
  };

  const updateThemeField = <K extends keyof BlueprintTheme>(
    key: K,
    value: BlueprintTheme[K]
  ) => {
    onChange({
      ...customProps,
      theme: {
        ...(customProps.theme ?? {}),
        [key]: value,
      },
    });
  };

  const handleFileUpload = async (
    file: File,
    role: AssetRole,
    key: string,
    onSuccess: (publicUrl: string) => void
  ) => {
    setUploadingKey(key);
    setUploadError(null);
    try {
      const uploaded = await api.assets.upload(file, role);
      onSuccess(uploaded.public_url);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Upload aset gagal."
      );
    } finally {
      setUploadingKey(null);
    }
  };

  const currentAudioDisabled = customProps.audio === null;
  const currentAudioUrl =
    customProps.audio?.url ?? audio?.defaultUrl ?? "";
  const currentAudioStart =
    customProps.audio?.startFromSec ?? audio?.startFromSec ?? 0;
  const currentAudioVolume =
    customProps.audio?.volume ?? audio?.volume ?? 1;

  const tabs: {
    id: InspectorTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count: number;
  }[] = [
    { id: "photos", label: "Foto", icon: ImageIcon, count: photos.length },
    { id: "texts", label: "Teks", icon: Type, count: texts.length },
    { id: "assets", label: "Aset", icon: Layers, count: assets.length },
    { id: "audio", label: "Audio", icon: Music, count: audio ? 1 : 0 },
  ];

  return (
    <aside className="flex h-full flex-col border-r border-[#262932] bg-[#16181D] text-[#F4F5F7]">
      {/* Tab Bar */}
      <div className="grid grid-cols-4 gap-1 border-b border-[#262932] p-2">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                "flex flex-col items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-medium transition-colors",
                active
                  ? "bg-[#232732] text-white shadow-sm"
                  : "text-[#9499A6] hover:bg-[#1C1F27] hover:text-[#F4F5F7]"
              )}
            >
              <Icon
                className={cn("h-3.5 w-3.5", active && "text-[#FF4D2D]")}
              />
              <span className="flex items-center gap-1">
                {item.label}
                <span className="font-mono-tabular text-[9px] opacity-60">
                  {item.count}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {uploadError && (
        <div className="mx-3 mt-3 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {uploadError}
        </div>
      )}

      {/* Scrollable Slot Content */}
      <div className="studio-scroll flex-1 space-y-4 overflow-y-auto p-3.5">
        {/* TAB: PHOTOS */}
        {tab === "photos" && (
          <>
            {photos.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#262932] p-6 text-center text-xs text-[#9499A6]">
                Template ini tidak memiliki slot foto. Cek tab{" "}
                <strong className="text-[#F4F5F7]">Teks</strong> atau{" "}
                <strong className="text-[#F4F5F7]">Aset</strong>.
              </div>
            ) : (
              photos.map((slot) => {
                const value = customProps.photos?.[slot.slotId] ?? slot.defaultUrl;
                const isCustom = customProps.photos?.[slot.slotId] !== undefined;
                const isUploading = uploadingKey === `photo:${slot.slotId}`;

                return (
                  <div
                    key={slot.slotId}
                    className="space-y-2.5 rounded-xl border border-[#262932] bg-[#0D0E11] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#F4F5F7]">
                          {slot.label}
                        </p>
                        <p className="font-mono text-[10px] text-[#9499A6]">
                          {slot.slotId}
                          {slot.aspectHint ? ` · ${slot.aspectHint}` : ""}
                        </p>
                      </div>
                      {isCustom && (
                        <button
                          type="button"
                          onClick={() => updatePhoto(slot.slotId, undefined)}
                          title="Reset ke foto default"
                          className="rounded p-1 text-[#9499A6] hover:bg-[#1E2129] hover:text-white"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="h-16 w-12 shrink-0 overflow-hidden rounded-md border border-[#262932] bg-[#16181D]">
                        {value ? (
                          <img
                            src={value}
                            alt={slot.label}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[#5B6070]">
                            <ImageIcon className="h-4 w-4" />
                          </div>
                        )}
                      </div>

                      <div className="flex-1 space-y-2">
                        <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#2C303C] bg-[#16181D] px-3 py-1.5 text-xs font-medium text-[#F4F5F7] transition hover:border-[#FF4D2D]/60 hover:bg-[#1E2129]">
                          <Upload className="h-3.5 w-3.5 text-[#FF4D2D]" />
                          {isUploading ? "Mengunggah..." : "Upload Foto"}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={isUploading}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                void handleFileUpload(
                                  file,
                                  "HERO_PHOTO",
                                  `photo:${slot.slotId}`,
                                  (url) => updatePhoto(slot.slotId, url)
                                );
                              }
                              e.target.value = "";
                            }}
                          />
                        </label>

                        <input
                          type="text"
                          value={value}
                          onChange={(e) =>
                            updatePhoto(slot.slotId, e.target.value)
                          }
                          placeholder="URL gambar atau /defaults/..."
                          className="w-full rounded-md border border-[#262932] bg-[#16181D] px-2.5 py-1 font-mono text-[11px] text-[#D7DAE2] placeholder:text-[#5B6070] focus:border-[#1F6FEB] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </>
        )}

        {/* TAB: TEXTS / LYRICS / CODE */}
        {tab === "texts" && (
          <>
            {texts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#262932] p-6 text-center text-xs text-[#9499A6]">
                Template ini tidak memiliki slot teks editable.
              </div>
            ) : (
              texts.map((slot) => {
                const value =
                  customProps.texts?.[slot.slotId] ?? slot.defaultValue;
                const isCustom = customProps.texts?.[slot.slotId] !== undefined;
                const multiline = isMultilineTextSlot(slot);

                return (
                  <div
                    key={slot.slotId}
                    className="space-y-2 rounded-xl border border-[#262932] bg-[#0D0E11] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#F4F5F7]">
                          {slot.label}
                        </p>
                        <p className="font-mono text-[10px] text-[#9499A6]">
                          {slot.slotId}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular text-[10px] text-[#9499A6]">
                          {value.length} ch
                        </span>
                        {isCustom && (
                          <button
                            type="button"
                            onClick={() => updateText(slot.slotId, undefined)}
                            title="Reset ke teks default"
                            className="rounded p-1 text-[#9499A6] hover:bg-[#1E2129] hover:text-white"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {multiline ? (
                      <textarea
                        rows={4}
                        value={value}
                        onChange={(e) => updateText(slot.slotId, e.target.value)}
                        className="studio-scroll w-full rounded-md border border-[#262932] bg-[#16181D] px-2.5 py-2 font-mono text-xs leading-relaxed text-[#F4F5F7] placeholder:text-[#5B6070] focus:border-[#1F6FEB] focus:outline-none"
                      />
                    ) : (
                      <input
                        type="text"
                        value={value}
                        onChange={(e) => updateText(slot.slotId, e.target.value)}
                        className="w-full rounded-md border border-[#262932] bg-[#16181D] px-2.5 py-1.5 text-xs text-[#F4F5F7] placeholder:text-[#5B6070] focus:border-[#1F6FEB] focus:outline-none"
                      />
                    )}
                  </div>
                );
              })
            )}
          </>
        )}

        {/* TAB: ASSETS & THEME COLORS */}
        {tab === "assets" && (
          <div className="space-y-4">
            {/* Custom Assets (Device Frame, Sticker, Logo) */}
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9499A6]">
                Aset Kustom (Frame HP, Stiker, Logo)
              </p>

              {assets.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#262932] p-4 text-center text-xs text-[#9499A6]">
                  Tidak ada slot aset kustom pada template ini.
                </div>
              ) : (
                assets.map((slot) => {
                  const value =
                    customProps.assets?.[slot.slotId] ?? slot.defaultUrl ?? "";
                  const isCustom =
                    customProps.assets?.[slot.slotId] !== undefined;
                  const role = mapSlotAssetRole(slot.role);
                  const isUploading = uploadingKey === `asset:${slot.slotId}`;

                  return (
                    <div
                      key={slot.slotId}
                      className="space-y-2 rounded-xl border border-[#262932] bg-[#0D0E11] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-[#F4F5F7]">
                            {slot.label}
                          </p>
                          <div className="mt-0.5 flex items-center gap-1.5">
                            <Badge variant="studio" className="px-1.5 py-0 text-[9px]">
                              {role}
                            </Badge>
                            <span className="font-mono text-[10px] text-[#9499A6]">
                              {slot.slotId}
                            </span>
                          </div>
                        </div>
                        {isCustom && (
                          <button
                            type="button"
                            onClick={() => updateAsset(slot.slotId, undefined)}
                            title="Reset aset default"
                            className="rounded p-1 text-[#9499A6] hover:bg-[#1E2129] hover:text-white"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#2C303C] bg-[#16181D] px-3 py-1.5 text-xs font-medium text-[#F4F5F7] transition hover:border-[#FF4D2D]/60 hover:bg-[#1E2129]">
                          <Upload className="h-3.5 w-3.5 text-[#FF4D2D]" />
                          {isUploading ? "Mengunggah..." : `Upload ${role}`}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={isUploading}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                void handleFileUpload(
                                  file,
                                  role,
                                  `asset:${slot.slotId}`,
                                  (url) => updateAsset(slot.slotId, url)
                                );
                              }
                              e.target.value = "";
                            }}
                          />
                        </label>
                      </div>

                      <input
                        type="text"
                        value={value}
                        onChange={(e) =>
                          updateAsset(slot.slotId, e.target.value)
                        }
                        placeholder="URL PNG transparan / SVG..."
                        className="w-full rounded-md border border-[#262932] bg-[#16181D] px-2.5 py-1 font-mono text-[11px] text-[#D7DAE2] placeholder:text-[#5B6070] focus:border-[#1F6FEB] focus:outline-none"
                      />
                    </div>
                  );
                })
              )}
            </div>

            {/* Theme Colors & Typography */}
            <div className="space-y-3 rounded-xl border border-[#262932] bg-[#0D0E11] p-3">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F4F5F7]">
                  <Palette className="h-3.5 w-3.5 text-[#FF4D2D]" />
                  Warna Tema &amp; Font
                </p>
                {customProps.theme &&
                  Object.keys(customProps.theme).length > 0 && (
                    <button
                      type="button"
                      onClick={() => onChange({ ...customProps, theme: undefined })}
                      className="text-[10px] text-[#9499A6] hover:text-white"
                    >
                      Reset Tema
                    </button>
                  )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    ["accentColor", "Aksen Utama"],
                    ["secondaryAccent", "Aksen Kedua"],
                    ["darkBackground", "Latar Gelap"],
                    ["lightBackground", "Latar Terang"],
                  ] as const
                ).map(([field, label]) => (
                  <label key={field} className="space-y-1">
                    <span className="block text-[10px] text-[#9499A6]">
                      {label}
                    </span>
                    <div className="flex items-center gap-1.5 rounded-md border border-[#262932] bg-[#16181D] px-2 py-1">
                      <input
                        type="color"
                        value={mergedTheme[field]}
                        onChange={(e) => updateThemeField(field, e.target.value)}
                        className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                      <span className="font-mono text-[10px] text-[#D7DAE2]">
                        {mergedTheme[field]}
                      </span>
                    </div>
                  </label>
                ))}
              </div>

              <div className="space-y-2 pt-1">
                <label className="block space-y-1">
                  <span className="text-[10px] text-[#9499A6]">
                    Font Heading
                  </span>
                  <select
                    value={mergedTheme.fontHeading}
                    onChange={(e) =>
                      updateThemeField(
                        "fontHeading",
                        e.target.value as CuratedFont
                      )
                    }
                    className="w-full rounded-md border border-[#262932] bg-[#16181D] px-2.5 py-1.5 text-xs text-[#F4F5F7] focus:border-[#1F6FEB] focus:outline-none"
                  >
                    {CURATED_FONTS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[10px] text-[#9499A6]">
                    Font Body / Lirik
                  </span>
                  <select
                    value={mergedTheme.fontBody}
                    onChange={(e) =>
                      updateThemeField(
                        "fontBody",
                        e.target.value as CuratedFont
                      )
                    }
                    className="w-full rounded-md border border-[#262932] bg-[#16181D] px-2.5 py-1.5 text-xs text-[#F4F5F7] focus:border-[#1F6FEB] focus:outline-none"
                  >
                    {CURATED_FONTS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* TAB: AUDIO */}
        {tab === "audio" && (
          <div className="space-y-3 rounded-xl border border-[#262932] bg-[#0D0E11] p-3.5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[#F4F5F7]">
                  Track Audio / Musik
                </p>
                <p className="text-[10px] text-[#9499A6]">
                  MP3, WAV, M4A, atau OGG
                </p>
              </div>
              {customProps.audio !== undefined && (
                <button
                  type="button"
                  onClick={() => onChange({ ...customProps, audio: undefined })}
                  title="Reset ke audio bawaan"
                  className="rounded p-1 text-[#9499A6] hover:bg-[#1E2129] hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#2C303C] bg-[#16181D] px-3 py-2 text-xs font-medium text-[#F4F5F7] transition hover:border-[#FF4D2D]/60 hover:bg-[#1E2129]">
              <Upload className="h-3.5 w-3.5 text-[#FF4D2D]" />
              {uploadingKey === "audio:main"
                ? "Mengunggah Audio..."
                : "Upload File Audio Baru"}
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                disabled={uploadingKey === "audio:main"}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void handleFileUpload(
                      file,
                      "AUDIO_TRACK",
                      "audio:main",
                      (url) =>
                        onChange({
                          ...customProps,
                          audio: {
                            url,
                            startFromSec: currentAudioStart,
                            volume: currentAudioVolume,
                          },
                        })
                    );
                  }
                  e.target.value = "";
                }}
              />
            </label>

            <div className="space-y-1">
              <span className="text-[10px] text-[#9499A6]">URL Audio</span>
              <input
                type="text"
                disabled={currentAudioDisabled}
                value={currentAudioUrl}
                onChange={(e) =>
                  onChange({
                    ...customProps,
                    audio: {
                      url: e.target.value,
                      startFromSec: currentAudioStart,
                      volume: currentAudioVolume,
                    },
                  })
                }
                placeholder="/defaults/.../audio.mp3"
                className="w-full rounded-md border border-[#262932] bg-[#16181D] px-2.5 py-1.5 font-mono text-[11px] text-[#D7DAE2] disabled:opacity-40 focus:border-[#1F6FEB] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <label className="space-y-1">
                <span className="text-[10px] text-[#9499A6]">
                  Mulai Detik (s)
                </span>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  disabled={currentAudioDisabled}
                  value={currentAudioStart}
                  onChange={(e) =>
                    onChange({
                      ...customProps,
                      audio: {
                        url: currentAudioUrl || undefined,
                        startFromSec: Math.max(0, Number(e.target.value) || 0),
                        volume: currentAudioVolume,
                      },
                    })
                  }
                  className="font-mono-tabular w-full rounded-md border border-[#262932] bg-[#16181D] px-2.5 py-1.5 text-xs text-[#F4F5F7] disabled:opacity-40 focus:border-[#1F6FEB] focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="flex items-center justify-between text-[10px] text-[#9499A6]">
                  <span>Volume</span>
                  <span className="font-mono-tabular">
                    {Math.round(currentAudioVolume * 100)}%
                  </span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  disabled={currentAudioDisabled}
                  value={currentAudioVolume}
                  onChange={(e) =>
                    onChange({
                      ...customProps,
                      audio: {
                        url: currentAudioUrl || undefined,
                        startFromSec: currentAudioStart,
                        volume: Number(e.target.value),
                      },
                    })
                  }
                  className="mt-2 w-full accent-[#FF4D2D]"
                />
              </label>
            </div>

            <Button
              type="button"
              size="sm"
              variant="studioOutline"
              className="w-full"
              onClick={() =>
                onChange({
                  ...customProps,
                  audio: currentAudioDisabled
                    ? {
                        url: audio?.defaultUrl,
                        startFromSec: audio?.startFromSec ?? 0,
                        volume: audio?.volume ?? 1,
                      }
                    : null,
                })
              }
            >
              {currentAudioDisabled ? (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                  Aktifkan Kembali Audio
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-[#9499A6]" />
                  Matikan Audio Template
                </>
              )}
            </Button>
          </div>
        )}
      </div>
    </aside>
  );
}

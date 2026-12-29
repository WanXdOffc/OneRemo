import React from "react";
import { Img } from "remotion";

export type TreatedPhotoTreatment =
  | "clean"
  | "editorial_bw"
  | "warm_film"
  | "duotone_tint"
  | "polaroid"
  | "high_contrast";

export interface TreatedPhotoProps {
  src?: string;
  alt?: string;
  treatment?: TreatedPhotoTreatment;
  tintColor?: string;
  borderRadius?: number;
  borderWidth?: number;
  borderColor?: string;
  shadow?: boolean;
  objectFit?: "cover" | "contain";
  style?: React.CSSProperties;
}

function getTreatmentFilter(treatment: TreatedPhotoTreatment): string {
  switch (treatment) {
    case "editorial_bw":
      return "grayscale(1) contrast(1.18) brightness(0.98)";
    case "warm_film":
      return "sepia(0.24) contrast(1.06) saturate(1.15) brightness(1.02)";
    case "duotone_tint":
      return "grayscale(1) contrast(1.22)";
    case "high_contrast":
      return "contrast(1.28) saturate(1.18)";
    case "polaroid":
      return "contrast(1.05) saturate(1.08) brightness(1.02)";
    case "clean":
    default:
      return "none";
  }
}

export const TreatedPhoto: React.FC<TreatedPhotoProps> = ({
  src,
  alt = "photo",
  treatment = "clean",
  tintColor = "#E6FF2A",
  borderRadius = 0,
  borderWidth = 0,
  borderColor = "rgba(255,255,255,0.22)",
  shadow = true,
  objectFit = "cover",
  style,
}) => {
  const isPolaroid = treatment === "polaroid";

  if (!src) {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius,
          background:
            "linear-gradient(135deg, rgba(255,255,255,0.08), rgba(255,255,255,0.02))",
          border: "1px dashed rgba(255,255,255,0.2)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "rgba(255,255,255,0.45)",
          fontFamily: "monospace",
          fontSize: 18,
          ...style,
        }}
      >
        PHOTO SLOT
      </div>
    );
  }

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        borderRadius: isPolaroid ? 4 : borderRadius,
        border:
          borderWidth > 0 ? `${borderWidth}px solid ${borderColor}` : undefined,
        backgroundColor: isPolaroid ? "#F7F4EE" : "#0A0C10",
        padding: isPolaroid ? "16px 16px 52px 16px" : 0,
        boxSizing: "border-box",
        boxShadow: shadow
          ? "0 24px 60px rgba(0, 0, 0, 0.45)"
          : undefined,
        ...style,
      }}
    >
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          overflow: "hidden",
          borderRadius: isPolaroid ? 2 : Math.max(0, borderRadius - borderWidth),
        }}
      >
        <Img
          src={src}
          alt={alt}
          style={{
            width: "100%",
            height: "100%",
            objectFit,
            filter: getTreatmentFilter(treatment),
            display: "block",
          }}
        />
        {treatment === "duotone_tint" && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundColor: tintColor,
              mixBlendMode: "multiply",
              opacity: 0.62,
              pointerEvents: "none",
            }}
          />
        )}
      </div>
    </div>
  );
};

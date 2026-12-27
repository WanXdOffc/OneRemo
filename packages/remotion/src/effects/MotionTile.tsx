import React from "react";
import { AbsoluteFill } from "remotion";

export interface MotionTileProps {
  /**
   * Media content (e.g. <Img> or gradient fill) to be mirrored across a 3x3 seamless CSS grid.
   * Prevents any black edges from appearing during heavy camera shake, rotation, or zoom-out.
   */
  children: React.ReactNode;
  /** Optional directional SVG blur filter id (`url(#...)`) applied smoothly during high velocity */
  filter?: string;
  /** Optional GPU-accelerated transform applied to the 3x3 tiled plane */
  transform?: string;
}

const TILE_CELLS: Array<{
  row: number;
  col: number;
  scaleX: number;
  scaleY: number;
}> = [
  { row: -1, col: -1, scaleX: -1, scaleY: -1 },
  { row: -1, col: 0, scaleX: 1, scaleY: -1 },
  { row: -1, col: 1, scaleX: -1, scaleY: -1 },
  { row: 0, col: -1, scaleX: -1, scaleY: 1 },
  { row: 0, col: 0, scaleX: 1, scaleY: 1 },
  { row: 0, col: 1, scaleX: -1, scaleY: 1 },
  { row: 1, col: -1, scaleX: -1, scaleY: -1 },
  { row: 1, col: 0, scaleX: 1, scaleY: -1 },
  { row: 1, col: 1, scaleX: -1, scaleY: -1 },
];

/**
 * Rule 3: 3x3 Mirrored CSS Grid (<MotionTile>)
 * Replicates After Effects / Alight Motion's "Motion Tile (Mirror Edges)" so camera
 * shakes, pans, rotations, and zoom-outs NEVER expose black borders.
 */
export const MotionTile: React.FC<MotionTileProps> = ({
  children,
  filter,
  transform,
}) => {
  return (
    <AbsoluteFill
      style={{
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform,
          transformOrigin: "center center",
          filter,
          willChange: filter ? "transform, filter" : "transform",
        }}
      >
        {TILE_CELLS.map(({ row, col, scaleX, scaleY }) => (
          <div
            key={`${row}_${col}`}
            style={{
              position: "absolute",
              width: "100%",
              height: "100%",
              // Overlap by 1px to eliminate subpixel hairline seams at tile borders
              transform: `translate3d(${col * 100}%, ${row * 100}%, 0) scale(${scaleX * 1.003}, ${scaleY * 1.003})`,
              transformOrigin: "center center",
              overflow: "hidden",
              willChange: "transform",
            }}
          >
            {children}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

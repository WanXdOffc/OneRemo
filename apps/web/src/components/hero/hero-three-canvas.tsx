"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface SlabConfig {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
  accent?: boolean;
  phase: number;
}

const SLABS: SlabConfig[] = [
  { position: [0.35, 0.15, 0.9], rotation: [0.06, -0.26, -0.04], scale: 1.0, accent: true, phase: 0 },
  { position: [1.65, -0.2, -0.15], rotation: [-0.04, -0.34, 0.05], scale: 0.88, phase: 1.4 },
  { position: [-0.95, 0.4, -0.55], rotation: [0.08, -0.18, -0.07], scale: 0.84, phase: 2.7 },
  { position: [2.45, 0.55, -1.4], rotation: [0.05, -0.4, 0.03], scale: 0.72, phase: 4.1 },
  { position: [-1.85, -0.45, -1.65], rotation: [-0.06, -0.12, -0.05], scale: 0.7, phase: 5.2 },
];

function KineticSlab({
  config,
  scrollProgressRef,
}: {
  config: SlabConfig;
  scrollProgressRef: React.MutableRefObject<number>;
}) {
  const groupRef = useRef<THREE.Group>(null);

  const { boxGeo, edgesGeo, slabMat, edgeMat, innerFrameGeo, innerMat } =
    useMemo(() => {
      const bGeo = new THREE.BoxGeometry(1.5, 2.66, 0.055);
      const eGeo = new THREE.EdgesGeometry(bGeo);
      const iGeo = new THREE.PlaneGeometry(1.26, 2.38);

      const sMat = new THREE.MeshPhysicalMaterial({
        color: config.accent ? "#12151C" : "#0B0D12",
        metalness: 0.65,
        roughness: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.14,
        transparent: true,
        opacity: config.accent ? 0.92 : 0.78,
      });

      const eMat = new THREE.LineBasicMaterial({
        color: config.accent ? "#E6FF2A" : "#FFFFFF",
        transparent: true,
        opacity: config.accent ? 0.85 : 0.18,
      });

      const inMat = new THREE.MeshBasicMaterial({
        color: config.accent ? "#E6FF2A" : "#FFFFFF",
        wireframe: true,
        transparent: true,
        opacity: config.accent ? 0.07 : 0.03,
      });

      return {
        boxGeo: bGeo,
        edgesGeo: eGeo,
        slabMat: sMat,
        edgeMat: eMat,
        innerFrameGeo: iGeo,
        innerMat: inMat,
      };
    }, [config.accent]);

  useEffect(() => {
    return () => {
      boxGeo.dispose();
      edgesGeo.dispose();
      slabMat.dispose();
      edgeMat.dispose();
      innerFrameGeo.dispose();
      innerMat.dispose();
    };
  }, [boxGeo, edgesGeo, slabMat, edgeMat, innerFrameGeo, innerMat]);

  useFrame((state) => {
    const g = groupRef.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const scroll = scrollProgressRef.current;

    const floatY = Math.sin(t * 0.65 + config.phase) * 0.08;
    const depthShift = scroll * (config.accent ? 1.35 : 0.85);

    g.position.y = THREE.MathUtils.lerp(
      g.position.y,
      config.position[1] + floatY + scroll * 0.9,
      0.08
    );
    g.position.z = THREE.MathUtils.lerp(
      g.position.z,
      config.position[2] + depthShift,
      0.08
    );
    g.rotation.y = THREE.MathUtils.lerp(
      g.rotation.y,
      config.rotation[1] + Math.cos(t * 0.4 + config.phase) * 0.04 + scroll * 0.25,
      0.08
    );
  });

  return (
    <group
      ref={groupRef}
      position={config.position}
      rotation={config.rotation}
      scale={config.scale}
    >
      <mesh geometry={boxGeo} material={slabMat} />
      <lineSegments geometry={edgesGeo} material={edgeMat} />
      <mesh
        geometry={innerFrameGeo}
        material={innerMat}
        position={[0, 0, 0.032]}
      />
    </group>
  );
}

function SpatialStage({
  scrollProgressRef,
}: {
  scrollProgressRef: React.MutableRefObject<number>;
}) {
  const rigRef = useRef<THREE.Group>(null);
  const gridRef = useRef<THREE.GridHelper>(null);

  useFrame((state) => {
    const rig = rigRef.current;
    const scroll = scrollProgressRef.current;
    if (rig) {
      const targetRotY = state.pointer.x * 0.22;
      const targetRotX = -state.pointer.y * 0.14 + scroll * 0.18;
      rig.rotation.y = THREE.MathUtils.lerp(rig.rotation.y, targetRotY, 0.055);
      rig.rotation.x = THREE.MathUtils.lerp(rig.rotation.x, targetRotX, 0.055);
      rig.position.x = THREE.MathUtils.lerp(
        rig.position.x,
        1.15 - state.pointer.x * 0.28,
        0.055
      );
    }

    if (gridRef.current) {
      gridRef.current.position.z = ((state.clock.elapsedTime * 0.45) % 1.0) - 2.0;
    }
  });

  return (
    <>
      <color attach="background" args={["#07080A"]} />
      <fog attach="fog" args={["#07080A", 5.5, 16.5]} />

      {/* Precision Studio Lighting */}
      <ambientLight intensity={0.35} />
      <directionalLight position={[5, 7, 6]} intensity={2.2} color="#F4F5F7" />
      <directionalLight position={[-6, -2, 3]} intensity={0.9} color="#8BA4C7" />
      <pointLight position={[2.2, 1.2, 3.2]} intensity={1.6} distance={9} color="#E6FF2A" />

      <group ref={rigRef} position={[1.15, 0, 0]}>
        {SLABS.map((slab, idx) => (
          <KineticSlab
            key={idx}
            config={slab}
            scrollProgressRef={scrollProgressRef}
          />
        ))}
      </group>

      <gridHelper
        ref={gridRef}
        args={[28, 28, "#262B36", "#141720"]}
        position={[0, -2.35, -2]}
        rotation={[0.04, 0, 0]}
      />
    </>
  );
}

export interface HeroThreeCanvasProps {
  scrollProgressRef: React.MutableRefObject<number>;
}

export function HeroThreeCanvas({ scrollProgressRef }: HeroThreeCanvasProps) {
  const [useLiteFallback, setUseLiteFallback] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isSmall = window.innerWidth < 768;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (isSmall || reduced) {
      setUseLiteFallback(true);
    }
  }, []);

  if (useLiteFallback) {
    return (
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden bg-[#07080A]"
      >
        <div
          className="absolute inset-0 opacity-35"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />
        <div className="absolute right-[-15%] top-[18%] h-[360px] w-[210px] rotate-[-10deg] border border-[#E6FF2A]/45 bg-[#0F1115]/80" />
        <div className="absolute right-[8%] top-[24%] h-[300px] w-[170px] rotate-[-16deg] border border-white/15 bg-[#0F1115]/50" />
      </div>
    );
  }

  return (
    <div aria-hidden className="absolute inset-0">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.25, 7.1], fov: 38 }}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: "high-performance",
        }}
      >
        <SpatialStage scrollProgressRef={scrollProgressRef} />
      </Canvas>
    </div>
  );
}

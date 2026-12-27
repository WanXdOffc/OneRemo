"use client";

import React, { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";

export function ParallaxMarquee() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "end start"],
  });

  const xForward = useTransform(scrollYProgress, [0, 1], ["3%", "-16%"]);
  const xReverse = useTransform(scrollYProgress, [0, 1], ["-16%", "3%"]);

  return (
    <section
      ref={containerRef}
      aria-label="Motion Engine Ticker"
      className="relative overflow-hidden border-y border-white/[0.08] bg-[#0B0D11] py-10 select-none sm:py-14"
    >
      <div className="space-y-2 sm:space-y-3">
        <motion.div
          style={{ x: xForward }}
          className="flex whitespace-nowrap will-change-transform"
        >
          <p className="font-brutal text-4xl font-extrabold uppercase tracking-[-0.04em] text-[#F4F5F7] sm:text-6xl lg:text-7xl">
            60FPS MOTION ENGINE <span className="text-[#E6FF2A]">/</span>{" "}
            9:16 VERTICAL <span className="text-[#E6FF2A]">/</span> BEAT-SYNCED
            PHYSICS <span className="text-[#E6FF2A]">/</span> H.264 MP4 EXPORT{" "}
            <span className="text-[#E6FF2A]">/</span> 60FPS MOTION ENGINE{" "}
            <span className="text-[#E6FF2A]">/</span>
          </p>
        </motion.div>

        <motion.div
          style={{ x: xReverse }}
          className="flex whitespace-nowrap will-change-transform"
        >
          <p className="font-brutal text-stroke-white text-4xl font-extrabold uppercase tracking-[-0.04em] sm:text-6xl lg:text-7xl">
            CODE EDITOR 3D / JEDAG-JEDUG / SYNCED LYRICS / AI BLUEPRINT STUDIO /
            CODE EDITOR 3D / JEDAG-JEDUG / SYNCED LYRICS /
          </p>
        </motion.div>
      </div>
    </section>
  );
}

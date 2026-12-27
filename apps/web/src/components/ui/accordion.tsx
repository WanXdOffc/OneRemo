"use client";

import React, { useState } from "react";
import { Plus, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AccordionItemData {
  id: string;
  question: string;
  answer: string;
}

export function Accordion({
  items,
  defaultOpenId,
  className,
}: {
  items: AccordionItemData[];
  defaultOpenId?: string;
  className?: string;
}) {
  const [openId, setOpenId] = useState<string | null>(
    defaultOpenId ?? items[0]?.id ?? null
  );

  return (
    <div
      className={cn(
        "divide-y divide-white/[0.08] border border-white/[0.08] bg-[#0F1115]",
        className
      )}
    >
      {items.map((item, idx) => {
        const isOpen = openId === item.id;
        return (
          <div key={item.id} className="px-6 py-5">
            <button
              type="button"
              onClick={() => setOpenId(isOpen ? null : item.id)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 text-left"
            >
              <span className="flex items-baseline gap-3">
                <span className="font-mono-tabular text-[11px] text-[#E6FF2A]">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <span className="font-display text-base font-bold text-[#F4F5F7]">
                  {item.question}
                </span>
              </span>
              {isOpen ? (
                <Minus className="h-4 w-4 shrink-0 text-[#E6FF2A]" />
              ) : (
                <Plus className="h-4 w-4 shrink-0 text-[#8A909E]" />
              )}
            </button>
            {isOpen && (
              <p className="mt-3 pl-7 pr-6 text-sm leading-relaxed text-[#8A909E]">
                {item.answer}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

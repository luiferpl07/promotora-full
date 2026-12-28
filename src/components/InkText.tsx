"use client";

import { ReactNode, useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { prefersReducedMotion } from "@/lib/motion";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * A statement the scroll writes: the words wait as a faint trace and the ink
 * runs through them, line after line, while the text holds still mid-screen.
 * Scrolling back takes the ink out again. Without script, or with reduced
 * motion, it is plain readable text.
 */
export default function InkText({ children, className = "" }: { children: ReactNode; className?: string }) {
  const holder = useRef<HTMLDivElement>(null);
  const ink = useRef<HTMLSpanElement>(null);

  useGSAP(() => {
    if (prefersReducedMotion()) return;
    ink.current!.dataset.ink = "";
    gsap.timeline({
      // Pinned before the triggers further down the page are measured.
      scrollTrigger: { trigger: holder.current, start: "center center", end: "+=130%", pin: true, scrub: 0.4, refreshPriority: 2 },
    })
      .fromTo(ink.current, { "--ink": 0 }, { "--ink": 1, ease: "none", duration: 0.86 })
      // The finished sentence rests a moment before the page moves on.
      .to({}, { duration: 0.14 });
    const el = ink.current!;
    return () => { delete el.dataset.ink; };
  }, { scope: holder });

  // The sentence may arrive later from the site settings, with another length.
  useEffect(() => { ScrollTrigger.refresh(); }, [children]);

  return (
    <div ref={holder}>
      <p className={className}><span ref={ink} className="pf-ink">{children}</span></p>
    </div>
  );
}

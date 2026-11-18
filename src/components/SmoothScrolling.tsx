"use client";

import { ReactLenis, type LenisRef } from "lenis/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef } from "react";

gsap.registerPlugin(ScrollTrigger);

// Exponential ease-out: the scroll keeps gliding after the wheel stops and
// settles without a visible end, the same deceleration as the reveals.
const expoOut = (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t));

export default function SmoothScrolling({ children }: { children: React.ReactNode }) {
  const lenisRef = useRef<LenisRef>(null);

  useEffect(() => {
    // Lenis and ScrollTrigger share GSAP's ticker so scrubbed animations
    // read the exact same scroll position Lenis just rendered.
    const update = (time: number) => lenisRef.current?.lenis?.raf(time * 1000);
    gsap.ticker.add(update);
    gsap.ticker.lagSmoothing(0);

    const lenis = lenisRef.current?.lenis;
    lenis?.on("scroll", ScrollTrigger.update);

    return () => {
      gsap.ticker.remove(update);
      lenis?.off("scroll", ScrollTrigger.update);
    };
  }, []);

  return (
    <ReactLenis
      ref={lenisRef}
      root
      autoRaf={false}
      options={{ duration: 1.2, easing: expoOut, smoothWheel: true, touchMultiplier: 1.5 }}
    >
      {children}
    </ReactLenis>
  );
}

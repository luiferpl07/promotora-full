"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CustomEase } from "gsap/CustomEase";

/**
 * One motion vocabulary for the whole public site.
 *
 * Every entrance decelerates on `pf-out`, every exit accelerates on `pf-in`,
 * and anything that crosses the whole screen (curtain, domes) uses `pf-inout`
 * or `pf-dive`. Keeping the curves and durations in one place is what makes
 * transitions on different pages feel like the same hand made them.
 */

let registered = false;

export function registerMotion() {
  if (registered || typeof window === "undefined") return;
  gsap.registerPlugin(ScrollTrigger, CustomEase);
  CustomEase.create("pf-out", "0.25,1,0.5,1");
  CustomEase.create("pf-in", "0.5,0,0.75,0");
  CustomEase.create("pf-inout", "0.75,0,0.25,1");
  CustomEase.create("pf-dive", "0.6,0,0,1");
  CustomEase.create("pf-write", "0.33,0,0.2,1");
  registered = true;
}

registerMotion();

export const EASE = {
  out: "pf-out",
  in: "pf-in",
  inOut: "pf-inout",
  dive: "pf-dive",
  write: "pf-write",
} as const;

export const DUR = {
  /** Entrances and reveals */
  l: 1.2,
  /** Overlays, curtains, image wipes */
  m: 0.8,
  /** Exits — always faster than the entrance */
  s: 0.5,
} as const;

export const STAGGER = 0.08;

export function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

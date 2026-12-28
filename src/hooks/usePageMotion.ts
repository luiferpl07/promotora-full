"use client";

import { RefObject, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { DUR, EASE, STAGGER, prefersReducedMotion } from "@/lib/motion";
import { isPageCovered, onPageReveal } from "@/lib/pageReveal";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * Shared motion for the public pages. It reads the markup the pages already
 * use, so a page only has to call this hook:
 *
 * - `.hero-title-line`   lines rising out of their `overflow-hidden` mask
 * - `.hero-script`       script lettering "written" left to right
 * - first `[data-zoom]`  hero photo settling from 1.15 to 1 as the curtain lifts
 * - `[data-reveal]`      scroll reveals; the value picks the variant:
 *                          text (default for h*, p) · fade (default otherwise)
 *                          script · line · media
 * - `[data-parallax]`    image wrapper: wiped in once, then drifts with scroll
 *
 * Elements stay visible in the default state; hidden states are only applied
 * by script, so a failed script never hides content.
 */

type RevealKind = "text" | "fade" | "script" | "line" | "media";

const TEXT_TAGS = new Set(["H1", "H2", "H3", "H4", "H5", "H6", "P", "BLOCKQUOTE"]);

function kindOf(el: HTMLElement): RevealKind {
  const v = el.dataset.reveal;
  if (v === "text" || v === "fade" || v === "script" || v === "line" || v === "media") return v;
  return TEXT_TAGS.has(el.tagName) ? "text" : "fade";
}

// Clip-path values keep a bleed on every side so ascenders, descenders and
// italic overhangs are never shaved off once the reveal has finished.
const CLIP_OPEN = "inset(-20% -6% -20% -6%)";

function setHidden(el: HTMLElement, kind: RevealKind) {
  switch (kind) {
    case "text":
      gsap.set(el, { yPercent: 35, clipPath: "inset(-20% -6% 120% -6%)" });
      break;
    case "fade":
      gsap.set(el, { y: 40, opacity: 0 });
      break;
    case "script":
      gsap.set(el, { clipPath: "inset(-20% 106% -20% -6%)" });
      break;
    case "line":
      gsap.set(el, { scaleX: 0, transformOrigin: "left center" });
      break;
    case "media": {
      gsap.set(el, { clipPath: "inset(100% 0% 0% 0%)" });
      const inner = el.firstElementChild;
      if (inner) gsap.set(inner, { scale: 1.25 });
      break;
    }
  }
}

function playReveal(el: HTMLElement, kind: RevealKind, delay: number) {
  el.dataset.revealed = "1";
  switch (kind) {
    case "text":
      return gsap.to(el, {
        yPercent: 0,
        clipPath: CLIP_OPEN,
        duration: DUR.l,
        delay,
        ease: EASE.out,
        clearProps: "clipPath",
      });
    case "fade":
      return gsap.to(el, { y: 0, opacity: 1, duration: DUR.l, delay, ease: EASE.out });
    case "script":
      return gsap.to(el, {
        clipPath: CLIP_OPEN,
        duration: 1.6,
        delay,
        ease: EASE.write,
        clearProps: "clipPath",
      });
    case "line":
      return gsap.to(el, { scaleX: 1, duration: DUR.l, delay, ease: EASE.inOut });
    case "media": {
      // Never wipe open onto an empty grey box: wait for the photo (capped,
      // so a slow network still gets its reveal).
      const img = el.querySelector("img");
      if (img && !img.complete && !el.dataset.waited) {
        el.dataset.waited = "1";
        img.loading = "eager";
        let fired = false;
        const go = () => {
          if (fired) return;
          fired = true;
          playReveal(el, kind, 0);
        };
        img.addEventListener("load", go, { once: true });
        img.addEventListener("error", go, { once: true });
        window.setTimeout(go, 1500);
        return;
      }
      const inner = el.firstElementChild;
      // Hand the transform back to CSS afterwards so hover zooms still work;
      // a [data-zoom] child keeps it because the parallax tween owns it.
      if (inner)
        gsap.to(inner, {
          scale: 1,
          duration: 1.6,
          delay,
          ease: EASE.out,
          ...(inner.matches("[data-zoom]") ? {} : { clearProps: "transform" }),
        });
      return gsap.to(el, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.3, delay, ease: EASE.inOut });
    }
  }
}

export function usePageMotion(scope: RefObject<HTMLElement | null>, dependencies: unknown[] = []) {
  const entered = useRef(false);

  // ── Page entrance — once, in step with the curtain lifting ───────────────
  // Re-checked when data arrives, because detail pages render a loading
  // state first and only mount their hero once the record is fetched.
  useGSAP(
    (_, contextSafe) => {
      const root = scope.current;
      if (!root || entered.current || prefersReducedMotion()) return;

      const lines = root.querySelectorAll<HTMLElement>(".hero-title-line");
      const scripts = root.querySelectorAll<HTMLElement>(".hero-script");
      const heroMedia = root.querySelector<HTMLElement>("main > section:first-of-type [data-zoom]");
      if (!lines.length && !scripts.length && !heroMedia) return;
      entered.current = true;

      if (lines.length) gsap.set(lines, { yPercent: 110 });
      if (scripts.length) gsap.set(scripts, { clipPath: "inset(-25% 106% -25% -6%)" });
      if (heroMedia) gsap.set(heroMedia, { scale: 1.15 });

      const play = contextSafe!(() => {
        const tl = gsap.timeline();
        if (heroMedia) tl.to(heroMedia, { scale: 1, duration: 2.2, ease: EASE.out }, 0);
        if (lines.length) tl.to(lines, { yPercent: 0, duration: DUR.l, ease: EASE.out, stagger: 0.1 }, 0.1);
        if (scripts.length)
          tl.to(scripts, { clipPath: "inset(-25% -6% -25% -6%)", duration: 1.6, ease: EASE.write }, 0.55);
      });

      return onPageReveal(play);
    },
    { scope, dependencies }
  );

  // ── Scroll motion — rebuilt when the page's data changes ──────────────────
  useGSAP(
    (_, contextSafe) => {
      const root = scope.current;
      if (!root || prefersReducedMotion()) return;

      const firstSection = root.querySelector("main > section:first-of-type");

      // Chapters arrive with an arched top edge that flattens as they rise.
      // `data-arch-edge` holds the arch depth in vh; the section overlaps the
      // one above by the same amount so the corners show what it rises over.
      gsap.utils.toArray<HTMLElement>("[data-arch-edge]", root).forEach((section) => {
        const depth = Number(section.dataset.archEdge) || 22;
        gsap.fromTo(
          section,
          { borderTopLeftRadius: `50% ${depth}vh`, borderTopRightRadius: `50% ${depth}vh` },
          {
            borderTopLeftRadius: "0% 0vh",
            borderTopRightRadius: "0% 0vh",
            ease: "none",
            scrollTrigger: { trigger: section, start: "top bottom", end: "top 15%", scrub: 0.5 },
          }
        );
      });

      // Parallax drift on every image wrapper; wipe-in for those below the fold.
      gsap.utils.toArray<HTMLElement>("[data-parallax]", root).forEach((wrap) => {
        const img = wrap.querySelector<HTMLElement>("[data-zoom]");
        if (!img) return;
        gsap.fromTo(
          img,
          { yPercent: -6 },
          {
            yPercent: 6,
            ease: "none",
            scrollTrigger: { trigger: wrap, start: "top bottom", end: "bottom top", scrub: 0.5 },
          }
        );
        if (firstSection?.contains(wrap) || wrap.dataset.revealed) return;
        if (!wrap.hasAttribute("data-reveal")) wrap.dataset.reveal = "media";
      });

      const items = gsap.utils
        .toArray<HTMLElement>("[data-reveal]", root)
        .filter((el) => !el.dataset.revealed && !firstSection?.contains(el));
      if (!items.length) return;

      items.forEach((el) => {
        // A media wrapper owns its own [data-zoom] child; reveal the wrapper.
        const kind = el.matches("[data-parallax]") ? "media" : kindOf(el);
        el.dataset.revealKind = kind;
        setHidden(el, kind);
      });

      const reveal = contextSafe!((batch: Element[]) => {
        const run = contextSafe!(() =>
          (batch as HTMLElement[]).forEach((el, i) =>
            playReveal(el, el.dataset.revealKind as RevealKind, i * STAGGER)
          )
        );
        // Anything already in view while the curtain is down waits for it.
        if (isPageCovered()) onPageReveal(run);
        else run();
      });

      ScrollTrigger.batch(items, {
        start: "top 88%",
        once: true,
        interval: 0.1,
        onEnter: reveal,
      });
    },
    { scope, dependencies, revertOnUpdate: true }
  );
}

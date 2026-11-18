"use client";

import { useCallback, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useLenis } from "lenis/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { DUR, EASE, prefersReducedMotion } from "@/lib/motion";
import { markPageCovered, releasePage } from "@/lib/pageReveal";

/**
 * Route curtain. The site's motif is the arch, so the curtain is one: a navy
 * dome that rises from below, holds on the name of the destination while the
 * next page mounts, and keeps travelling upward to uncover it. The first
 * visit starts with the curtain already down and simply lifts it.
 */

const LABELS: Record<string, string> = {
  "/": "Inicio",
  "/proyectos": "Proyectos",
  "/nosotros": "Nosotros",
  "/como-comprar": "Cómo comprar",
  "/novedades": "Novedades",
  "/contacto": "Agenda tu visita",
};

function labelFor(pathname: string) {
  if (LABELS[pathname]) return LABELS[pathname];
  if (pathname.startsWith("/proyectos/")) return "Proyectos";
  if (pathname.startsWith("/novedades/")) return "Novedades";
  return "Promotoras Full";
}

function isAdmin(pathname: string) {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

// Curtain geometry: a 160vh capsule whose top and bottom are 30vh-deep
// ellipses. Covered = its flat middle fills the viewport.
const Y_BELOW = "100vh";
const Y_COVER = "-30vh";
const Y_ABOVE = "-170vh";

export default function PageTransition() {
  const router = useRouter();
  const pathname = usePathname();
  const lenis = useLenis();

  const curtainRef = useRef<HTMLDivElement>(null);
  const labelWrapRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const busy = useRef(false);
  const navigating = useRef(false);
  const lenisRef = useRef(lenis);
  const fallbackTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    lenisRef.current = lenis;
  }, [lenis]);

  // ── Lift the curtain and hand the page its entrance ──────────────────────
  const lift = useCallback(() => {
    const curtain = curtainRef.current;
    const label = labelRef.current;
    const labelWrap = labelWrapRef.current;
    if (!curtain || !label || !labelWrap) return;

    window.clearTimeout(fallbackTimer.current);
    curtain.classList.remove("pf-curtain--boot");
    labelWrap.classList.remove("pf-curtain--boot");
    lenisRef.current?.scrollTo(0, { immediate: true, force: true });
    window.scrollTo(0, 0);
    ScrollTrigger.refresh();

    const done = () => {
      gsap.set([curtain, labelWrap], { visibility: "hidden" });
      busy.current = false;
      navigating.current = false;
      lenisRef.current?.start();
      // Lets fixed chrome (the nav) re-read the surface it now sits on.
      window.dispatchEvent(new Event("pf:revealed"));
    };

    if (prefersReducedMotion()) {
      gsap
        .timeline({ onComplete: done })
        .to(labelWrap, { opacity: 0, duration: 0.2 })
        .to(curtain, { opacity: 0, duration: 0.35, ease: "none" })
        .add(releasePage, 0.15);
      return;
    }

    gsap
      .timeline({ onComplete: done })
      .to(label, { yPercent: -110, duration: DUR.s, ease: EASE.in })
      .to(curtain, { y: Y_ABOVE, duration: 1.3, ease: EASE.dive }, "-=0.15")
      // The page starts its own entrance a beat after the dome starts rising,
      // so its hero is already moving when it comes into view.
      .add(releasePage, "<0.15");
  }, []);

  // ── Drop the curtain, then navigate underneath it ────────────────────────
  const go = useCallback(
    (href: string, nextPath: string) => {
      const curtain = curtainRef.current;
      const label = labelRef.current;
      const labelWrap = labelWrapRef.current;
      if (busy.current || !curtain || !label || !labelWrap) return;

      busy.current = true;
      navigating.current = true;
      markPageCovered();
      lenisRef.current?.stop();
      label.textContent = labelFor(nextPath);
      router.prefetch(href);

      const push = () => {
        router.push(href, { scroll: false });
        // If the route never commits (network error), never trap the user.
        fallbackTimer.current = window.setTimeout(lift, 6000);
      };

      if (prefersReducedMotion()) {
        gsap
          .timeline({ onComplete: push })
          .set(curtain, { y: Y_COVER, opacity: 0, visibility: "visible" })
          .set(labelWrap, { opacity: 0, visibility: "visible" })
          .set(label, { yPercent: 0 })
          .to(curtain, { opacity: 1, duration: 0.3, ease: "none" })
          .to(labelWrap, { opacity: 1, duration: 0.2 });
        return;
      }

      gsap
        .timeline({ onComplete: push })
        .set(curtain, { y: Y_BELOW, opacity: 1, visibility: "visible" })
        .set(labelWrap, { opacity: 1, visibility: "visible" })
        .set(label, { yPercent: 110 })
        .to(curtain, { y: Y_COVER, duration: 1, ease: EASE.inOut })
        .to(label, { yPercent: 0, duration: DUR.m, ease: EASE.out }, "-=0.35");
    },
    [router, lift]
  );

  // ── First visit: the curtain is already down; lift it once hydrated ──────
  useEffect(() => {
    const curtain = curtainRef.current;
    const labelWrap = labelWrapRef.current;
    if (!curtain || !labelWrap) return;

    if (isAdmin(window.location.pathname)) {
      curtain.classList.remove("pf-curtain--boot");
      labelWrap.classList.remove("pf-curtain--boot");
      gsap.set([curtain, labelWrap], { visibility: "hidden" });
      releasePage();
      return;
    }

    // A reload starts at the top: the intro and the hero entrance assume it.
    history.scrollRestoration = "manual";
    gsap.set(curtain, { y: Y_COVER });
    busy.current = true;
    const id = window.setTimeout(lift, 450);
    return () => window.clearTimeout(id);
  }, [lift]);

  // ── The route committed under the curtain → lift it ──────────────────────
  useEffect(() => {
    if (!navigating.current) {
      // Back/forward navigation: no curtain, just re-measure the new page.
      requestAnimationFrame(() => ScrollTrigger.refresh());
      return;
    }
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => lift());
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [pathname, lift]);

  // ── Intercept internal link clicks (Next <Link> and plain <a>) ───────────
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      const anchor = (e.target as Element | null)?.closest?.("a");
      if (!anchor || !anchor.href) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download") || anchor.dataset.noTransition !== undefined) return;

      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname) return; // same page, hash or query
      if (isAdmin(url.pathname) || isAdmin(window.location.pathname)) return;
      if (url.pathname.startsWith("/api") || /\.[a-z0-9]+$/i.test(url.pathname)) return;

      e.preventDefault();
      go(url.pathname + url.search + url.hash, url.pathname);
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [go]);

  return (
    <>
      <div
        ref={curtainRef}
        aria-hidden="true"
        className="pf-curtain pf-curtain--boot fixed left-[-20vw] top-0 z-[150] w-[140vw] h-[160vh] bg-[var(--color-pf-navy)] pointer-events-none will-change-transform"
        style={{ borderRadius: "50% / 30vh", transform: "translateY(-30vh)" }}
      />
      <div
        ref={labelWrapRef}
        aria-hidden="true"
        className="pf-curtain pf-curtain--boot fixed inset-0 z-[151] flex flex-col items-center justify-center gap-5 pointer-events-none"
      >
        <span className="block overflow-hidden pb-[0.12em]">
          <span
            ref={labelRef}
            className="block font-serif font-light uppercase tracking-[0.08em] text-[clamp(30px,5vw,64px)] leading-none text-[var(--color-pf-bg)]"
          >
            Promotoras Full
          </span>
        </span>
        <span className="block h-px w-16 bg-[var(--color-pf-gold)]/70" />
      </div>
    </>
  );
}

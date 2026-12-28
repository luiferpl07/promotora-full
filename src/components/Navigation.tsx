"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import Link from "next/link";

/** Relative lightness (0–1) of a computed CSS color, or null if transparent. */
function lightnessOf(color: string): number | null {
  const nums = (color.match(/-?[\d.]+(?:e-?\d+)?/gi) || []).map(Number);
  // Perceptual spaces carry lightness first: 0–1 for ok*, 0–100 for lab/lch.
  if (/^(ok)?(lab|lch)\(/.test(color)) {
    const alpha = nums.length > 3 ? nums[3] : 1;
    if (alpha <= 0.5) return null;
    return color.startsWith("ok") ? nums[0] : nums[0] / 100;
  }
  // rgb()/rgba() use 0–255; color(srgb …) uses 0–1.
  const scale = color.startsWith("color(") ? 1 : 255;
  const [r, g, b, a = 1] = nums;
  if (r === undefined || a <= 0.5) return null;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / scale;
}

/** Theme of the surface under the point (x, y), ignoring the nav itself. */
function themeAt(x: number, y: number, nav: Element | null): "dark" | "light" {
  for (const hit of document.elementsFromPoint(x, y)) {
    if (nav?.contains(hit)) continue;
    let node: HTMLElement | null = hit as HTMLElement;
    while (node && node !== document.documentElement) {
      const declared = node.dataset?.theme;
      if (declared === "dark" || declared === "light") return declared;
      const style = getComputedStyle(node);
      if (style.backgroundImage.includes("url(")) return "dark";
      const l = lightnessOf(style.backgroundColor);
      if (l !== null) return l < 0.5 ? "dark" : "light";
      node = node.parentElement;
    }
  }
  return "light";
}

/** Both logo versions stay mounted and cross-fade, so neither ever flashes over the wrong surface. */
function NavLogo({ customLogo, onLight, width, height, className }: { customLogo?: string; onLight: boolean; width: number; height: number; className: string }) {
  if (customLogo) return <Image src={customLogo} alt="Promotoras Full" width={width} height={height} className={className} />;
  return (
    <span className="relative block">
      <Image src="/assets/real/logo-claro.png" alt="Promotoras Full" width={width} height={height} loading="eager" className={`${className} ${onLight ? "opacity-0" : "opacity-100"}`} />
      <Image src="/assets/real/logo.png" alt="" aria-hidden="true" width={width} height={height} loading="eager" className={`${className} absolute left-0 top-0 ${onLight ? "opacity-100" : "opacity-0"}`} />
    </span>
  );
}

interface NavigationProps {
  customLogo?: string;
}

export default function Navigation({ customLogo }: NavigationProps = {}) {
  // `light` = the nav sits over a light surface and needs its solid, dark-text
  // treatment; `dark` = it floats transparent over a photo or navy section.
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [compact, setCompact] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [config, setConfig] = useState<Record<string, string>>({});
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  const scrolled = theme === "light";

  useEffect(() => {
    fetch("/api/site-config").then(r => r.json()).then(setConfig).catch(console.error);
  }, []);

  const getLinkClass = (path: string) => {
    const isActive = pathname === path || (path !== '/' && pathname?.startsWith(path));
    const activeText = scrolled ? "text-[var(--color-pf-navy)]" : "text-white";
    const defaultText = scrolled ? "text-[#4a4a4a]" : "text-white/90";
    const hoverText = scrolled ? "hover:text-[var(--color-pf-navy)]" : "hover:text-white";
    return `pb-1 border-b-2 transition-colors ${isActive ? `border-[var(--color-pf-gold)] ${activeText}` : `border-transparent ${defaultText} ${hoverText}`}`;
  };

  useEffect(() => {
    // Read whatever surface is actually under the bar instead of guessing
    // from the scroll offset, so it flips exactly when a section's edge (or
    // a rising dome) passes beneath it, on every page.
    let frame = 0;
    let settle = 0;
    const measure = () => {
      frame = 0;
      const nav = navRef.current;
      const y = nav ? nav.getBoundingClientRect().height / 2 : 40;
      setTheme(themeAt(window.innerWidth / 2, y, nav));
      setCompact(window.scrollY > 40);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
      // Scrubbed sections keep moving a moment after the scroll stops.
      window.clearTimeout(settle);
      settle = window.setTimeout(measure, 700);
    };
    measure();
    // Pages mount under the route curtain; measure again once it has lifted.
    window.addEventListener("pf:revealed", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      window.removeEventListener("pf:revealed", schedule);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [pathname]);

  useEffect(() => {
    if (menuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
  }, [menuOpen]);

  return (
    <>
      <div className="fixed top-0 left-0 right-0 z-[90] flex justify-center w-full pointer-events-none">
        <nav
          ref={navRef}
          className={`pointer-events-auto w-full items-center transition-[background-color,border-color,padding,backdrop-filter] duration-500 ease-[cubic-bezier(0.25,1,0.5,1)] px-5 md:px-12 ${
            compact ? "py-3 md:py-4" : "py-3 md:py-5"
          } ${
            scrolled
              ? "border-b border-[#cba76b]/40 bg-[rgba(247,244,237,.92)] backdrop-blur-md"
              : compact
                ? "border-b border-white/10 bg-[rgba(26,36,64,.92)] backdrop-blur-md"
                : "border-b border-transparent bg-transparent"
          }`}
        >
          {/* Mobile Header */}
          <div className="flex lg:hidden items-center justify-between">
            <button
              onClick={() => setMenuOpen(true)}
              aria-label="Abrir menú"
              className={`p-2 -ml-2 transition-colors ${scrolled ? "text-[var(--color-pf-navy)]" : "text-white"}`}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>

            <Link href="/" className="flex items-center justify-center">
              <NavLogo
                customLogo={customLogo}
                onLight={scrolled}
                width={customLogo ? 120 : 280}
                height={customLogo ? 120 : 70}
                className={`w-auto block transition-all duration-500 ease-in-out ${compact ? "h-[38px]" : "h-[48px]"}`}
              />
            </Link>

            {/* Spacer to keep the logo centered against the menu button on the left */}
            <div className="w-10" aria-hidden="true" />
          </div>

          {/* Desktop Header */}
          <div className="hidden lg:grid grid-cols-[1fr_auto_1fr] items-center">
            {/* Left Side */}
            <div className={`flex gap-8 items-center justify-end pr-10 xl:pr-20 text-[15px] font-medium whitespace-nowrap transition-colors ${scrolled ? "text-[#4a4a4a]" : "text-white/90"}`}>
              <div className="flex gap-8 items-center">
                <Link href="/" className={getLinkClass('/')}>Inicio</Link>
                <Link href="/proyectos" className={getLinkClass('/proyectos')}>Proyectos</Link>
                <Link href="/nosotros" className={getLinkClass('/nosotros')}>Nosotros</Link>
              </div>
            </div>

            {/* Center Logo */}
            <Link href="/" className="flex items-center justify-center">
              <NavLogo
                customLogo={customLogo}
                onLight={scrolled}
                width={customLogo ? 150 : 400}
                height={customLogo ? 150 : 100}
                className={`w-auto block transition-all duration-500 ease-in-out origin-center ${compact ? (customLogo ? "h-[60px] xl:h-[75px]" : "h-[45px] xl:h-[60px] scale-100") : (customLogo ? "h-[80px] xl:h-[100px]" : "h-[65px] xl:h-[80px] scale-110 xl:scale-125")}`}
              />
            </Link>

            {/* Right Side */}
            <div className={`flex items-center justify-start gap-8 pl-10 xl:pl-20 text-[15px] font-medium whitespace-nowrap transition-colors ${scrolled ? "text-[#4a4a4a]" : "text-white/90"}`}>
              <div className="flex gap-8 items-center">
                <Link href="/como-comprar" className={getLinkClass('/como-comprar')}>Cómo comprar</Link>
                <Link href="/novedades" className={getLinkClass('/novedades')}>Novedades</Link>
              </div>
              <Link
                href="/contacto"
                className={`group flex items-center gap-3 h-12 px-6 rounded-full font-semibold transition-colors duration-500 shadow-[0_8px_24px_-12px_rgba(22,32,58,0.5)] whitespace-nowrap ${
                  scrolled
                    ? "bg-[var(--color-pf-navy)] !text-white hover:bg-[var(--color-pf-gold)] hover:!text-[var(--color-pf-navy)]"
                    : "bg-[var(--color-pf-bg)] !text-[var(--color-pf-navy)] hover:bg-[var(--color-pf-gold)]"
                }`}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`group-hover:!text-[var(--color-pf-navy)] transition-colors flex-shrink-0 ${scrolled ? "text-[var(--color-pf-gold)]" : "text-[var(--color-pf-navy)]"}`}>
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                  <line x1="16" y1="2" x2="16" y2="6"></line>
                  <line x1="8" y1="2" x2="8" y2="6"></line>
                  <line x1="3" y1="10" x2="21" y2="10"></line>
                </svg>
                <span>Agendar visita</span>
              </Link>
            </div>
          </div>
        </nav>
      </div>

      {/* Mobile Menu Panel */}
      <div
        className={`fixed inset-0 z-[95] bg-[var(--color-pf-dark)] text-[var(--color-pf-bg)] flex flex-col justify-center px-[34px] transition-all duration-450 ease-in-out ${
          menuOpen ? "opacity-100 pointer-events-auto visible" : "opacity-0 pointer-events-none invisible"
        }`}
      >
        <button
          onClick={() => setMenuOpen(false)}
          aria-label="Cerrar menú"
          className="absolute top-6 right-6 p-2 text-[var(--color-pf-bg)] hover:text-[var(--color-pf-gold)] transition-colors"
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <line x1="4" y1="4" x2="20" y2="20" />
            <line x1="20" y1="4" x2="4" y2="20" />
          </svg>
        </button>
        <div className="grid gap-[4px]">
          {["Inicio", "Proyectos", "Nosotros", "Cómo comprar", "Novedades"].map((item) => (
            <Link
              key={item}
              href={item === "Inicio" ? "/" : `/${item.toLowerCase().replace(" ", "-").replace("ó", "o")}`}
              onClick={() => setMenuOpen(false)}
              className="font-serif font-light text-[clamp(38px,7vw,88px)] leading-[1.06] text-[var(--color-pf-bg)] hover:text-[var(--color-pf-gold)] transition-colors"
            >
              {item}
            </Link>
          ))}
        </div>
        <Link
          href="/contacto"
          onClick={() => setMenuOpen(false)}
          className="justify-self-start mt-[38px] flex items-center gap-3 px-7 h-12 rounded-full bg-[var(--color-pf-gold)] text-[var(--color-pf-dark)] text-[15px] font-semibold w-max hover:bg-[var(--color-pf-bg)] transition-colors"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
            <line x1="16" y1="2" x2="16" y2="6"></line>
            <line x1="8" y1="2" x2="8" y2="6"></line>
            <line x1="3" y1="10" x2="21" y2="10"></line>
          </svg>
          <span>Agendar visita</span>
        </Link>
        <div className="absolute left-[34px] bottom-[38px] text-[14px] opacity-75">
          {config.contacto_horario || "Lunes a domingo · 8:00 a.m. — 5:00 p.m."}
        </div>
      </div>
    </>
  );
}

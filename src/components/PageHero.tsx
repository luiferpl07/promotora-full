import Image from "next/image";

/**
 * Opening screen of the inner pages: photo, two-line title and a script line.
 * `usePageMotion` animates it through the hero-* classes and data-zoom.
 */
export default function PageHero({ image, title, accent, script }: { image: string; title: string; accent: string; script: string }) {
  return (
    <section data-theme="dark" className="relative flex min-h-[92svh] flex-col items-center justify-center overflow-hidden bg-[var(--color-pf-navy)] px-6 pb-[20vh] pt-36">
      <div data-parallax className="absolute inset-0 z-0">
        <div data-zoom className="absolute inset-[-10%] h-[120%] w-[120%]">
          <Image src={image} alt="" fill sizes="120vw" className="object-cover" priority />
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-[var(--color-pf-navy)]/85 via-[var(--color-pf-navy)]/55 to-[var(--color-pf-navy)]/80" />
      </div>

      <div className="relative z-10 w-full text-center">
        <h1 className="font-serif text-[clamp(44px,8.6vw,136px)] font-normal uppercase leading-[0.95] tracking-[-0.035em] text-white">
          <span className="block overflow-hidden pt-[0.08em]"><span className="hero-title-line block">{title}</span></span>
          <span className="block overflow-hidden pt-[0.08em]"><span className="hero-title-line block text-[var(--color-pf-gold)]">{accent}</span></span>
        </h1>
        <p className="hero-script mt-1 inline-block -rotate-2 whitespace-nowrap px-[0.3em] font-script text-[clamp(36px,5.4vw,88px)] leading-[1.15] text-white md:mt-2">
          {script}
        </p>
      </div>
    </section>
  );
}

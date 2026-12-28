/**
 * The name as it opens the home page. The intro and the hero render this same
 * lockup in the same place, so when the intro leaves, the title simply stays.
 *
 * `hook` namespaces the elements each owner animates:
 * `data-hero-char` / `data-hero-script`, or `data-intro-char` / `data-intro-script`.
 */
type Hook = "hero" | "intro";

function Letters({ word, hook }: { word: string; hook?: Hook }) {
  return Array.from(word).map((ch, i) => (
    <span
      key={i}
      {...(hook ? { [`data-${hook}-char`]: "" } : {})}
      className={`inline-block ${hook ? "will-change-transform" : ""}`}
    >
      {ch}
    </span>
  ));
}

/** A word split into masked letters; the intro also draws its outline first. */
function MaskedWord({ word, hook }: { word: string; hook: Hook }) {
  return (
    <span className="relative block overflow-hidden pb-[0.06em] -mb-[0.06em]" aria-hidden="true">
      {hook === "intro" && (
        <span
          data-intro-outline
          className="absolute inset-0 text-transparent [-webkit-text-stroke:1px_rgba(200,162,60,0.55)]"
        >
          <Letters word={word} />
        </span>
      )}
      <span className="relative block">
        <Letters word={word} hook={hook} />
      </span>
    </span>
  );
}

export default function HomeTitle({ hook }: { hook: Hook }) {
  const Name = hook === "hero" ? "h1" : "div";
  return (
    <div className="flex h-full flex-col justify-between">
      <div className="h-24" />
      <div className="relative mt-[-6vh] flex flex-1 flex-col items-center justify-center text-center">
        <Name
          {...(hook === "hero" ? { "aria-label": "Promotoras Full — Lotes Campestres" } : {})}
          className={`font-serif font-normal uppercase text-white ${
            hook === "hero" ? "drop-shadow-[0_10px_30px_rgba(10,15,30,0.45)]" : ""
          }`}
        >
          <span className="block text-[clamp(52px,13vw,190px)] leading-[0.82] tracking-[-0.02em]">
            <MaskedWord word="PROMOTORAS" hook={hook} />
          </span>
          <span className="mt-1 block text-[clamp(44px,11vw,160px)] leading-[0.88] tracking-[-0.01em]">
            <MaskedWord word="FULL" hook={hook} />
          </span>
        </Name>

        <span
          {...{ [`data-${hook}-script`]: "" }}
          aria-hidden="true"
          className="mt-3 block px-[0.2em] font-script text-[clamp(28px,6.5vw,100px)] text-[var(--color-pf-gold)] md:mt-1"
          style={hook === "hero" ? { textShadow: "2px 4px 12px rgba(0,0,0,0.45)" } : undefined}
        >
          Lotes Campestres
        </span>
      </div>
      {/* The hero's bottom bar sits here, out of the flow. */}
      <div className="h-[72px] md:h-[88px]" />
    </div>
  );
}

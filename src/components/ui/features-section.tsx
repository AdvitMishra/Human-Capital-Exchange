"use client";

import { CardDeal, type DealCard } from "./card-deal";

const ITEMS = [
  { title: "Find Hidden Talent", line: "Spot skills that job titles miss." },
  { title: "See the Evidence", line: "Every skill shows where it came from." },
  { title: "Close the Gap", line: "Compare training, moving and hiring." },
  { title: "Humans Decide", line: "A lead approves every assignment." },
];

const CARDS: DealCard[] = ITEMS.map((c) => ({
  label: `${c.title}: ${c.line}`,
  content: (
    <div className="h-full w-full bg-[var(--deal-bg,#fff)] text-[var(--deal-ink,#0F172A)] [container-type:size]">
      <div className="flex h-full flex-col justify-between p-[6cqw]">
        <span className="text-[8cqw] leading-none font-semibold tracking-[-0.03em]">
          {c.title}
        </span>
        <span className="max-w-[85%] text-[4.6cqw] leading-[1.35] text-[var(--deal-mute,#475569)]">
          {c.line}
        </span>
      </div>
    </div>
  ),
}));

export default function FeaturesSection() {
  return (
    <div id="features" className="scroll-mt-28 text-white">
      <CardDeal
        cards={CARDS}
        length={2.8}
        headroom={0.2}
        staticHeader={
          <div className="mx-auto mb-10 max-w-3xl text-center">
            <h2 className="text-[clamp(2rem,4.5vw,3.25rem)] leading-[1.08] font-semibold tracking-[-0.035em] text-white text-balance">
              Four Ways to Use Your Talent.
            </h2>
          </div>
        }
      >
        <div className="absolute inset-0 bg-[#1E1B4B]" />
        <div
          className="absolute inset-x-[-20%] bottom-0 h-[110svh] bg-[radial-gradient(55%_62%_at_50%_100%,#c7d2fe_0%,#818cf8_20%,#7c3aed_38%,#4f46e5_52%,#312e81_72%,transparent_96%)]"
          style={{
            opacity: "calc(0.08 + var(--form) * 0.92)",
            translate: "0 calc((1 - var(--form)) * 18svh)",
          }}
        />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-5 text-center">
          <h2
            className="text-[clamp(2.2rem,6vw,4.5rem)] leading-[1.05] font-semibold tracking-[-0.035em] text-balance"
            style={{
              opacity: "clamp(0, 1 - (var(--p) - 0.01) * 11, 1)",
              translate: "0 calc(clamp(0, var(--p) - 0.01, 0.1) * -60svh)",
            }}
          >
            <span className="block">Four Ways to Use Your Talent.</span>
            <span className="block text-white/60">Scroll to Explore.</span>
          </h2>
        </div>
      </CardDeal>
    </div>
  );
}

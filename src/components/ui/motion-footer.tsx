"use client";

import * as React from "react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { BarChart3, Lock, Search, Users, X } from "lucide-react";
import { cn } from "../../lib/utils";
import type { AppTab } from "../HeaderNav";

// Register ScrollTrigger safely for React
if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

// -------------------------------------------------------------------------
// 1. MAGNETIC BUTTON PRIMITIVE
// -------------------------------------------------------------------------
export type MagneticButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    as?: React.ElementType;
  };

const MagneticButton = React.forwardRef<HTMLElement, MagneticButtonProps>(
  ({ className, children, as: Component = "button", ...props }, forwardedRef) => {
    const localRef = useRef<HTMLElement>(null);

    useEffect(() => {
      if (typeof window === "undefined") return;
      const element = localRef.current;
      if (!element) return;

      const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      const finePointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
      if (reducedMotionQuery.matches || !finePointerQuery.matches) return;

      const ctx = gsap.context(() => {
        const handleMouseMove = (e: MouseEvent) => {
          if (reducedMotionQuery.matches || !finePointerQuery.matches) return;
          const rect = element.getBoundingClientRect();
          const h = rect.width / 2;
          const w = rect.height / 2;
          const x = e.clientX - rect.left - h;
          const y = e.clientY - rect.top - w;

          gsap.to(element, {
            x: x * 0.4,
            y: y * 0.4,
            rotationX: -y * 0.15,
            rotationY: x * 0.15,
            scale: 1.05,
            ease: "power2.out",
            duration: 0.4,
          });
        };

        const handleMouseLeave = () => {
          gsap.to(element, {
            x: 0,
            y: 0,
            rotationX: 0,
            rotationY: 0,
            scale: 1,
            ease: "elastic.out(1, 0.3)",
            duration: 1.2,
          });
        };

        element.addEventListener("mousemove", handleMouseMove);
        element.addEventListener("mouseleave", handleMouseLeave);

        return () => {
          element.removeEventListener("mousemove", handleMouseMove);
          element.removeEventListener("mouseleave", handleMouseLeave);
        };
      }, element);

      return () => ctx.revert();
    }, []);

    const componentProps =
      Component === "button" && !("type" in props)
        ? { type: "button" as const, ...props }
        : props;

    return (
      <Component
        ref={(node: HTMLElement | null) => {
          localRef.current = node;
          if (typeof forwardedRef === "function") forwardedRef(node);
          else if (forwardedRef) forwardedRef.current = node;
        }}
        className={cn("cursor-pointer", className)}
        {...componentProps}
      >
        {children}
      </Component>
    );
  }
);
MagneticButton.displayName = "MagneticButton";

// -------------------------------------------------------------------------
// 2. FOOTER MARQUEE & POPUP MODALS
// -------------------------------------------------------------------------
const MarqueeItem = () => (
  <div className="flex items-center space-x-12 px-6">
    <span>Evidence for Every Skill</span> <span className="text-[#818CF8]">✦</span>
    <span>Find Hidden Talent</span> <span className="text-[#A78BFA]">✦</span>
    <span>Train, Move or Hire</span> <span className="text-[#818CF8]">✦</span>
    <span>Human Approval</span> <span className="text-[#A78BFA]">✦</span>
    <span>No Protected Attributes</span> <span className="text-[#818CF8]">✦</span>
  </div>
);

type FooterDialogType = "privacy" | "scoring" | null;

export interface CinematicFooterProps {
  onNavigateTab?: (tab: AppTab, anchorId?: string) => void;
}

export function CinematicFooter({ onNavigateTab }: CinematicFooterProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const giantTextRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const linksRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const [activeDialog, setActiveDialog] = useState<FooterDialogType>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!wrapperRef.current) return;

    const mm = gsap.matchMedia();
    mm.add(
      "(min-width: 768px) and (min-height: 800px) and (prefers-reduced-motion: no-preference)",
      () => {
        const ctx = gsap.context(() => {
          gsap.fromTo(
            giantTextRef.current,
            { y: "10vh", scale: 0.8, opacity: 0 },
            {
              y: "0vh",
              scale: 1,
              opacity: 1,
              ease: "power1.out",
              scrollTrigger: {
                trigger: wrapperRef.current,
                start: "top 80%",
                end: "bottom bottom",
                scrub: 1,
              },
            }
          );

          gsap.fromTo(
            [headingRef.current, linksRef.current],
            { y: 50, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              stagger: 0.15,
              ease: "power3.out",
              scrollTrigger: {
                trigger: wrapperRef.current,
                start: "top 40%",
                end: "bottom bottom",
                scrub: 1,
              },
            }
          );
        }, wrapperRef);

        return () => ctx.revert();
      }
    );

    return () => mm.revert();
  }, []);

  useEffect(() => {
    if (!activeDialog) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => closeButtonRef.current?.focus(), 0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveDialog(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
      lastFocusedRef.current?.focus();
    };
  }, [activeDialog]);

  const openDialog = (dialog: Exclude<FooterDialogType, null>) => {
    lastFocusedRef.current = document.activeElement as HTMLElement | null;
    setActiveDialog(dialog);
  };

  const handleLinkNavigation = (
    event: React.MouseEvent<HTMLElement>,
    tab: AppTab,
    anchorId: string
  ) => {
    if (!onNavigateTab) return;
    event.preventDefault();
    onNavigateTab(tab, anchorId);
  };

  const scrollToTop = () => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  };

  return (
    <>
      {/*
        The "Curtain Reveal" Wrapper:
        On tall desktop viewports (>= 768px wide and >= 800px tall), it acts as a fixed curtain reveal.
        On mobile or viewports shorter than 800px, CSS turns it into a normal flow footer so nothing is cut off.
      */}
      <div ref={wrapperRef} className="cinematic-curtain-shell z-0">
        <footer className="cinematic-footer-surface cinematic-footer-wrapper z-0 flex flex-col justify-between overflow-hidden border-t border-white/10 bg-[#0F172A] text-white">
          {/* Ambient Indigo & Violet Glow + Grid Background */}
          <div className="footer-aurora pointer-events-none absolute left-1/2 top-1/2 z-0 h-[60vh] w-[80vw] -translate-x-1/2 -translate-y-1/2 animate-footer-breathe rounded-[50%] blur-[80px]" />
          <div className="footer-bg-grid pointer-events-none absolute inset-0 z-0" />

          {/* Giant background text */}
          <div
            ref={giantTextRef}
            aria-hidden="true"
            className="footer-giant-bg-text pointer-events-none absolute -bottom-[5vh] left-1/2 z-0 -translate-x-1/2 whitespace-nowrap select-none"
          >
            TALENT
          </div>

          {/* 1. Diagonal Sleek Marquee */}
          <div className="cinematic-marquee-bar z-10 w-full overflow-hidden border-y border-white/15 bg-[#0F172A]/85 py-4 shadow-2xl backdrop-blur-md">
            <div className="animate-footer-scroll-marquee flex w-max text-xs font-bold uppercase tracking-[0.3em] text-slate-200 md:text-sm">
              <MarqueeItem />
              <MarqueeItem />
            </div>
          </div>

          {/* 2. Main Center Content */}
          <div className="cinematic-center-stage relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6">
            <h2
              ref={headingRef}
              className="footer-text-glow mb-10 text-center text-3xl font-black tracking-tighter sm:text-4xl md:mb-12 md:text-6xl lg:text-7xl"
            >
              Find who already has the skill.
            </h2>

            {/* Interactive Magnetic Pills Layout */}
            <div ref={linksRef} className="flex w-full flex-col items-center gap-6">
              {/* Main actions */}
              <div className="flex w-full flex-wrap justify-center gap-4">
                <MagneticButton
                  as="a"
                  href="#project-match"
                  onClick={(e) => handleLinkNavigation(e, "match", "project-match")}
                  className="footer-glass-pill group flex items-center gap-3 rounded-full px-8 py-4 text-sm font-bold text-white md:px-10 md:py-5 md:text-base"
                >
                  <Search
                    className="h-5 w-5 text-indigo-200 transition-colors group-hover:text-white md:h-6 md:w-6"
                    aria-hidden="true"
                  />
                  Start a Project
                </MagneticButton>
                <MagneticButton
                  as="a"
                  href="#employees"
                  onClick={(e) => handleLinkNavigation(e, "employees", "employees")}
                  className="footer-glass-pill group flex items-center gap-3 rounded-full px-8 py-4 text-sm font-bold text-white md:px-10 md:py-5 md:text-base"
                >
                  <Users
                    className="h-5 w-5 text-indigo-200 transition-colors group-hover:text-white md:h-6 md:w-6"
                    aria-hidden="true"
                  />
                  Browse Employees
                </MagneticButton>
              </div>

              {/* Secondary Links & Popups */}
              <div className="mt-2 flex w-full flex-wrap justify-center gap-3 md:gap-6">
                <MagneticButton
                  as="a"
                  href="#skill-gaps"
                  onClick={(e) => handleLinkNavigation(e, "gaps", "skill-gaps")}
                  className="footer-glass-pill rounded-full px-6 py-3 text-xs font-medium text-slate-100 hover:text-white md:text-sm"
                >
                  Skill Gaps
                </MagneticButton>
                <MagneticButton
                  as="a"
                  href="#my-profile"
                  onClick={(e) => handleLinkNavigation(e, "profile", "my-profile")}
                  className="footer-glass-pill rounded-full px-6 py-3 text-xs font-medium text-slate-100 hover:text-white md:text-sm"
                >
                  My Profile
                </MagneticButton>
                <MagneticButton
                  as="button"
                  type="button"
                  onClick={() => openDialog("privacy")}
                  className="footer-glass-pill rounded-full px-6 py-3 text-xs font-medium text-slate-100 hover:text-white md:text-sm"
                >
                  Privacy
                </MagneticButton>
                <MagneticButton
                  as="button"
                  type="button"
                  onClick={() => openDialog("scoring")}
                  className="footer-glass-pill rounded-full px-6 py-3 text-xs font-medium text-slate-100 hover:text-white md:text-sm"
                >
                  How Scoring Works
                </MagneticButton>
              </div>
            </div>
          </div>

          {/* 3. Bottom Bar / Credits */}
          <div className="relative z-20 mx-auto flex w-full max-w-[1100px] flex-col items-center justify-between gap-4 px-4 pb-8 pt-2 sm:px-6 md:flex-row md:gap-6">
            <div className="order-2 text-[10px] font-semibold uppercase tracking-widest text-slate-200 md:order-1 md:text-xs">
              © 2026 Human Capital Exchange
            </div>

            <div className="footer-glass-pill order-1 flex cursor-default items-center gap-2 rounded-full px-5 py-2.5 text-center md:order-2 md:px-6 md:py-3">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-100 md:text-xs">
                Demo with fictional data · A human approves every assignment
              </span>
            </div>

            <MagneticButton
              as="button"
              type="button"
              aria-label="Back to top"
              onClick={scrollToTop}
              className="footer-glass-pill group order-3 flex h-12 w-12 items-center justify-center rounded-full text-slate-100 hover:text-white"
            >
              <svg
                aria-hidden="true"
                className="h-5 w-5 transform transition-transform duration-300 group-hover:-translate-y-1.5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M5 10l7-7m0 0l7 7m-7-7v18"
                />
              </svg>
            </MagneticButton>
          </div>
        </footer>
      </div>

      {/* Portal Popup for Privacy & How Scoring Works so it is never clipped by curtain clip-path */}
      {activeDialog &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
            onClick={() => setActiveDialog(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="footer-modal-title"
              onClick={(e) => e.stopPropagation()}
              className="figma-card w-full max-w-md p-6 text-[#0F172A] sm:p-7"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4F46E5] shadow-[0_3px_0_#C7D2FE]">
                    {activeDialog === "privacy" ? (
                      <Lock className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <BarChart3 className="h-5 w-5" aria-hidden="true" />
                    )}
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#4F46E5]">
                      {activeDialog === "privacy" ? "Trust & guardrails" : "Transparent ranking"}
                    </p>
                    <h3 id="footer-modal-title" className="heading-gradient-accent w-fit text-xl font-bold">
                      {activeDialog === "privacy" ? "Privacy" : "How Scoring Works"}
                    </h3>
                  </div>
                </div>
                <button
                  ref={closeButtonRef}
                  type="button"
                  aria-label="Close dialog"
                  onClick={() => setActiveDialog(null)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] transition-colors hover:bg-slate-50 hover:text-[#0F172A]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {activeDialog === "privacy" ? (
                <div className="mt-5 space-y-3 text-sm leading-6 text-[#0F172A]">
                  <p>
                    Human Capital Exchange runs on fictional Nimbus Retail employee profiles stored
                    in Cloud Firestore with Firebase Authentication and role-based security rules.
                  </p>
                  <ul className="space-y-2 rounded-xl border border-[#E2E8F0] bg-slate-50 p-4 text-[#0F172A]">
                    <li>• No protected attributes (age, gender, religion, caste, or disability).</li>
                    <li>• No private-message monitoring or employee activity surveillance.</li>
                    <li>• Employees can review and submit corrections for their own profile.</li>
                    <li>• A human Lead approves or declines every assignment.</li>
                  </ul>
                </div>
              ) : (
                <div className="mt-5 space-y-3 text-sm leading-6 text-[#0F172A]">
                  <p>
                    Candidate scores are computed deterministically in code from Gemini-extracted
                    skill evidence and availability:
                  </p>
                  <dl className="space-y-2.5 rounded-xl border border-[#E2E8F0] bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="font-semibold text-[#0F172A]">Evidence &amp; level</dt>
                      <dd className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-xs font-bold text-[#4F46E5] tabular-nums">
                        60%
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="font-semibold text-[#0F172A]">Recency</dt>
                      <dd className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-xs font-bold text-[#4F46E5] tabular-nums">
                        20%
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="font-semibold text-[#0F172A]">Availability</dt>
                      <dd className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-xs font-bold text-[#4F46E5] tabular-nums">
                        20%
                      </dd>
                    </div>
                  </dl>
                  <p className="text-[#475569]">
                    Unavailable colleagues are excluded automatically, and skills not reflected in
                    a person&apos;s job title are highlighted as{' '}
                    <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 font-bold text-[#92400E]">
                      Hidden talent
                    </span>
                    .
                  </p>
                </div>
              )}

              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => setActiveDialog(null)}
                  className="figma-btn-primary min-h-10 px-5 text-sm font-semibold"
                >
                  Got it
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

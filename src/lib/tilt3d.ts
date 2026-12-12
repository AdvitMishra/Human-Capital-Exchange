import { useEffect, useRef, useState, type MouseEvent } from 'react';

export function canUsePointerMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Lightweight imperative 3D tilt handler (no React state updates on mousemove)
 * so 60+ tiles stay smooth. Disabled on touch screens and reduced motion.
 */
export function handleCardTilt(event: MouseEvent<HTMLElement>, maxDeg = 4, liftPx = 6): void {
  if (!canUsePointerMotion()) return;

  const bounds = event.currentTarget.getBoundingClientRect();
  if (bounds.width === 0 || bounds.height === 0) return;

  const horizontal = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2;
  const vertical = ((event.clientY - bounds.top) / bounds.height - 0.5) * 2;
  const rx = Math.max(-maxDeg, Math.min(maxDeg, -vertical * maxDeg));
  const ry = Math.max(-maxDeg, Math.min(maxDeg, horizontal * maxDeg));

  event.currentTarget.style.transform = `perspective(1200px) translateY(-${liftPx}px) rotateX(${rx.toFixed(
    2
  )}deg) rotateY(${ry.toFixed(2)}deg)`;
}

export function resetCardTilt(event: MouseEvent<HTMLElement>): void {
  event.currentTarget.style.transform = '';
}

/**
 * Fades and rises a section into view once on scroll.
 * Immediately visible if prefers-reduced-motion is enabled.
 */
export function useRevealOnce<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState<boolean>(() => prefersReducedMotion());

  useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node) return;

    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.04, rootMargin: '0px 0px -16px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  return { ref, visible };
}

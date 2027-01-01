"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Smart auto-scroll for live conversations:
 * - Scrolls to bottom automatically only when the user is already near the bottom.
 * - Never pulls the user downward while they are reading older messages.
 * - Exposes `hasNewBelow` + `scrollToLatest()` so UI can render a clean "Jump to latest" pill.
 */
export function useSmartScroll<T extends HTMLElement>(dependencyKey: number | string) {
  const containerRef = useRef<T | null>(null);
  const isAtBottomRef = useRef(true);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);

  const checkIsNearBottom = useCallback(() => {
    const el = containerRef.current;
    if (!el) return true;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    return distance < 88;
  }, []);

  const handleScroll = useCallback(() => {
    const nearBottom = checkIsNearBottom();
    isAtBottomRef.current = nearBottom;
    if (nearBottom) {
      setShowJumpToLatest(false);
    }
  }, [checkIsNearBottom]);

  const scrollToLatest = useCallback((smooth = true) => {
    const el = containerRef.current;
    if (!el) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth && !prefersReduced ? "smooth" : "auto",
    });
    isAtBottomRef.current = true;
    setShowJumpToLatest(false);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (isAtBottomRef.current) {
      scrollToLatest(false);
    } else if (el.scrollHeight > el.clientHeight + 24) {
      setShowJumpToLatest(true);
    }
  }, [dependencyKey, scrollToLatest]);

  return {
    containerRef,
    handleScroll,
    showJumpToLatest,
    scrollToLatest,
  };
}

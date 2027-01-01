"use client";

import { useEffect } from "react";

/**
 * Locks scrolling on both the document body and the desktop `#workspace-scroll`
 * main container while a modal dialog or slide-over drawer is open.
 */
export function useScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;

    const body = document.body;
    const main = document.getElementById("workspace-scroll");
    const prevBodyOverflow = body.style.overflow;
    const prevMainOverflow = main ? main.style.overflow : "";

    body.style.overflow = "hidden";
    if (main) main.style.overflow = "hidden";

    return () => {
      body.style.overflow = prevBodyOverflow;
      if (main) main.style.overflow = prevMainOverflow;
    };
  }, [locked]);
}

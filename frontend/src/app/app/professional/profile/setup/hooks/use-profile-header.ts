"use client";
import { useEffect, useState } from "react";

export function useProfileHeader() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let previous = window.scrollY;
    const onScroll = () => {
      const current = Math.max(0, window.scrollY);
      if (current <= 24) {
        setHidden(false);
        previous = current;
        return;
      }
      if (Math.abs(current - previous) < 10) return;
      setHidden(current > 80 && current > previous);
      previous = current;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return hidden;
}

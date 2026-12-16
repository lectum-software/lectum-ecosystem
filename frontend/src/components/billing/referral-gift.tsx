"use client";

import { Gift } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import styles from "./referral-gift.module.css";

export function ReferralGift(props: { className?: string; "aria-hidden"?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const row = ref.current?.closest("a");
    if (!row) return;
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting && entry.intersectionRatio >= 0.8),
      { threshold: [0, 0.8] },
    );
    observer.observe(row);
    return () => observer.disconnect();
  }, []);
  return (
    <Gift
      {...props}
      ref={ref}
      className={`${props.className ?? ""} ${styles.gift}`}
      data-visible={visible}
    />
  );
}

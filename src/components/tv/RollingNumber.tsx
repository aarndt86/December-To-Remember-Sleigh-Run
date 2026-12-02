import React, { useEffect, useRef, useState } from 'react';
import { formatCurrency } from '../../../shared/formatting';

interface RollingNumberProps {
  cents: number;
  reducedMotion?: boolean;
  className?: string;
  compact?: boolean;
}

export const RollingNumber: React.FC<RollingNumberProps> = ({
  cents,
  reducedMotion = false,
  className = '',
  compact = false,
}) => {
  const [displayed, setDisplayed] = useState(cents);
  const fromRef = useRef(cents);

  useEffect(() => {
    if (reducedMotion || fromRef.current === cents) {
      fromRef.current = cents;
      setDisplayed(cents);
      return;
    }

    const startVal = fromRef.current;
    const diff = cents - startVal;
    const duration = 720;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(startVal + diff * eased);
      setDisplayed(current);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        fromRef.current = cents;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      fromRef.current = cents;
    };
  }, [cents, reducedMotion]);

  return <span className={`tabular-nums ${className}`}>{formatCurrency(displayed, { compact })}</span>;
};

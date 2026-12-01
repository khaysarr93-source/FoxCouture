import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

interface LiveClockProps {
  variant?: 'pill' | 'inline';
}

/**
 * Displays a real-time French clock (date + live time updating every second)
 * in an isolated component to avoid re-rendering parent layouts.
 */
export default function LiveClock({ variant = 'pill' }: LiveClockProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const timeStr = now.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const shortDateStr = now.toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  const rawFullDate = now.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const fullDateStr = rawFullDate.charAt(0).toUpperCase() + rawFullDate.slice(1);

  if (variant === 'inline') {
    return (
      <span className="inline-flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 font-semibold tracking-wide uppercase mb-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-[#F05A22]" />
        <span>{fullDateStr}</span>
        <span className="text-stone-300 dark:text-stone-600">·</span>
        <span className="tabular text-[#191716] dark:text-[#F5F0EA] font-bold">{timeStr}</span>
      </span>
    );
  }

  return (
    <div
      className="flex items-center gap-2 bg-white/85 dark:bg-[#1E1A18]/90 backdrop-blur-md px-3 py-1.5 rounded-full border border-stone-200/70 dark:border-white/10 shadow-[0_2px_8px_-4px_rgba(25,23,22,0.08)] text-xs"
      title={fullDateStr}
    >
      <Clock className="w-3.5 h-3.5 text-[#F05A22] shrink-0" />
      <span className="font-extrabold text-[#191716] dark:text-[#F5F0EA] tabular tracking-tight">{timeStr}</span>
      <span className="hidden md:inline text-stone-300 dark:text-stone-600">•</span>
      <span className="hidden md:inline text-[11px] font-semibold text-stone-500 dark:text-stone-400 capitalize">{shortDateStr}</span>
    </div>
  );
}

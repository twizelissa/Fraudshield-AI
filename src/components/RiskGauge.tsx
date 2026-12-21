"use client";

import { useEffect, useState } from "react";

interface RiskGaugeProps {
  score: number;
  riskLevel: string;
  size?: number;
}

function getGaugeToken(score: number) {
  if (score <= 30) {
    return {
      stroke: "var(--safe)",
      bg: "var(--safe-surface)",
      text: "var(--safe)",
      border: "var(--safe-line)",
    };
  }
  if (score <= 70) {
    return {
      stroke: "var(--caution)",
      bg: "var(--caution-surface)",
      text: "var(--caution)",
      border: "var(--caution-line)",
    };
  }
  return {
    stroke: "var(--danger)",
    bg: "var(--danger-surface)",
    text: "var(--danger)",
    border: "var(--danger-line)",
  };
}

export default function RiskGauge({ score, riskLevel, size = 152 }: RiskGaugeProps) {
  const [displayScore, setDisplayScore] = useState(score);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      const t = setTimeout(() => setDisplayScore(score), 0);
      return () => clearTimeout(t);
    }

    let frame = 0;
    const totalFrames = 18;
    const interval = setInterval(() => {
      frame += 1;
      const progress = Math.min(1, frame / totalFrames);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayScore(Math.round(score * eased));
      if (frame >= totalFrames) clearInterval(interval);
    }, 18);

    return () => clearInterval(interval);
  }, [score]);

  const radius = (size - 20) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const startAngle = 135;
  const endAngle = 405;
  const token = getGaugeToken(score);

  function polarToCartesian(angle: number) {
    const rad = ((angle - 90) * Math.PI) / 180;
    return {
      x: cx + radius * Math.cos(rad),
      y: cy + radius * Math.sin(rad),
    };
  }

  function describeArc(startDeg: number, endDeg: number) {
    const start = polarToCartesian(startDeg);
    const end = polarToCartesian(endDeg);
    const largeArc = endDeg - startDeg <= 180 ? "0" : "1";
    return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`;
  }

  const progressEndAngle = startAngle + (displayScore / 100) * 270;

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} aria-hidden="true">
          <path
            d={describeArc(startAngle, endAngle)}
            fill="none"
            stroke="var(--line)"
            strokeWidth="8"
            strokeLinecap="round"
          />
          {displayScore > 0 && (
            <path
              d={describeArc(startAngle, Math.min(progressEndAngle, endAngle - 0.01))}
              fill="none"
              stroke={token.stroke}
              strokeWidth="8"
              strokeLinecap="round"
            />
          )}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-[family-name:var(--font-mono)] text-4xl font-medium tabular-nums leading-none text-[var(--text)]">
            {displayScore}
          </span>
          <span className="text-xs font-medium text-[var(--text-muted)] mt-1.5">
            out of 100
          </span>
        </div>
      </div>

      <span
        className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold border"
        style={{
          backgroundColor: token.bg,
          color: token.text,
          borderColor: token.border,
        }}
      >
        {riskLevel}
      </span>
    </div>
  );
}

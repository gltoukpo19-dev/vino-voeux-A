"use client";

import { useMemo } from "react";

type Star = { top: string; left: string; size: number; dur: string; delay: string; opacity: number };
type Particle = { left: string; size: number; dur: string; delay: string; dx: string };

function seededRandom(seed: number) {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

/**
 * Ciel étoilé + particules lumineuses (100 % CSS, aucune ressource réseau :
 * la carte reste belle même avec une connexion lente).
 */
export function StarField({
  stars = 70,
  particles = 16,
  seed = 7,
  className = "",
  intensity = 1,
}: {
  stars?: number;
  particles?: number;
  seed?: number;
  className?: string;
  intensity?: number;
}) {
  const { starList, particleList } = useMemo(() => {
    const rand = seededRandom(seed);
    const s: Star[] = Array.from({ length: stars }, () => ({
      top: `${rand() * 100}%`,
      left: `${rand() * 100}%`,
      size: (rand() * 2.2 + 0.8) * intensity,
      dur: `${rand() * 3.5 + 2.2}s`,
      delay: `${rand() * 5}s`,
      opacity: rand() * 0.6 + 0.4,
    }));
    const p: Particle[] = Array.from({ length: particles }, () => ({
      left: `${rand() * 100}%`,
      size: rand() * 5 + 2,
      dur: `${rand() * 16 + 14}s`,
      delay: `${rand() * 18}s`,
      dx: `${(rand() - 0.5) * 140}px`,
    }));
    return { starList: s, particleList: p };
  }, [stars, particles, seed, intensity]);

  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {starList.map((star, index) => (
        <span
          key={`s-${index}`}
          className="star"
          style={{
            top: star.top,
            left: star.left,
            width: `${star.size}px`,
            height: `${star.size}px`,
            opacity: star.opacity,
            ["--dur" as string]: star.dur,
            ["--delay" as string]: star.delay,
            boxShadow: "0 0 6px 1px rgba(253,246,226,0.65)",
          }}
        />
      ))}
      {particleList.map((particle, index) => (
        <span
          key={`p-${index}`}
          className="particle"
          style={{
            left: particle.left,
            width: `${particle.size}px`,
            height: `${particle.size}px`,
            ["--dur" as string]: particle.dur,
            ["--delay" as string]: particle.delay,
            ["--dx" as string]: particle.dx,
          }}
        />
      ))}
      <div className="absolute -top-24 left-1/2 h-72 w-[130%] -translate-x-1/2 rounded-full bg-gold-400/10 blur-3xl" />
    </div>
  );
}

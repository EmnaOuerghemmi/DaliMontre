'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';
import { DialTicks } from '@/components/shared/dial';

const NUMERALS = Array.from({ length: 12 }, (_, i) => {
  const n = i + 1;
  const rad = ((n * 30 - 90) * Math.PI) / 180;
  return { n, x: (100 + 71 * Math.cos(rad)).toFixed(2), y: (100 + 71 * Math.sin(rad)).toFixed(2) };
});

/** Cadran à l'heure de Tunis (UTC+1 toute l'année). Animé hors de React pour ne provoquer aucun rendu. */
export function LiveDial({ imageUrl }: { imageUrl: string | null }) {
  const hour = useRef<SVGGElement>(null);
  const minute = useRef<SVGGElement>(null);
  const second = useRef<SVGGElement>(null);

  useEffect(() => {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let timer: ReturnType<typeof setInterval> | undefined;
    const draw = () => {
      const t = (Date.now() / 1000 + 3600) % 86_400;
      // Huit battements par seconde, comme un mouvement automatique.
      const s = smooth ? Math.floor((t % 60) * 8) / 8 : Math.floor(t % 60);
      second.current?.setAttribute('transform', `rotate(${s * 6} 100 100)`);
      minute.current?.setAttribute('transform', `rotate(${((t / 60) % 60) * 6} 100 100)`);
      hour.current?.setAttribute('transform', `rotate(${((t / 3600) % 12) * 30} 100 100)`);
    };
    if (smooth) {
      const loop = () => {
        draw();
        frame = requestAnimationFrame(loop);
      };
      loop();
    } else {
      draw();
      timer = setInterval(draw, 1000);
    }
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(timer);
    };
  }, []);

  return (
    <div className="relative aspect-square w-full" role="img" aria-label="Cadran de montre affichant l’heure de Tunis">
      <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_35%_28%,#33496f_0%,#263957_32%,#16233f_68%,#0c1529_100%)] shadow-[0_40px_90px_-20px_rgba(0,0,0,.6),inset_0_0_0_2px_rgba(255,255,255,.14),inset_0_0_0_14px_rgba(8,13,24,.55),inset_0_0_0_15px_rgba(255,255,255,.12)]" />
      {imageUrl && <Image src={imageUrl} alt="" fill sizes="(min-width: 1024px) 50vw, 90vw" priority className="scale-[.86] rounded-full object-cover" />}
      <DialTicks className="absolute inset-[5.5%] text-white/80" />
      <svg viewBox="0 0 200 200" className="absolute inset-0" aria-hidden="true">
        {!imageUrl &&
          NUMERALS.map(({ n, x, y }) => (
            <text key={n} x={x} y={y} textAnchor="middle" dominantBaseline="central" className="fill-white font-display" fontSize="13" fontWeight="400">
              {n}
            </text>
          ))}
        <g ref={hour} transform="rotate(304 100 100)">
          <rect x="97.6" y="54" width="4.8" height="54" rx="1" className="fill-white" />
        </g>
        <g ref={minute} transform="rotate(54 100 100)">
          <rect x="98.4" y="30" width="3.2" height="80" rx="1" className="fill-white" />
        </g>
        <g ref={second}>
          <rect x="99.4" y="20" width="1.2" height="102" className="fill-orange" />
          <circle cx="100" cy="100" r="3.6" className="fill-orange" />
        </g>
        <circle cx="100" cy="100" r="1.2" className="fill-navy" />
      </svg>
    </div>
  );
}

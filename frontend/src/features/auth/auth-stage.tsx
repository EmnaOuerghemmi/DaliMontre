'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { type Control, type FieldValues, useWatch } from 'react-hook-form';
import type { ZodType } from 'zod';
import { cn } from '@/lib/utils';

const Winding = createContext<(progress: number) => void>(() => {});

/** Fait avancer l'aiguille à chaque champ valide. Sans effet hors d'un `AuthStage` (connexion au back-office). */
export function useWinding<T extends FieldValues, Output>(control: Control<T, unknown, Output>, required: Partial<Record<keyof T, ZodType>>) {
  const values = useWatch({ control }) as Record<string, unknown>;
  const setProgress = useContext(Winding);
  const fields = Object.entries(required) as [string, ZodType][];
  const progress = fields.filter(([name, schema]) => schema.safeParse(values[name]).success).length / fields.length;
  useEffect(() => setProgress(progress), [progress, setProgress]);
}

// Angles comptés depuis midi. L'encoche est à la même place que dans le logo.
const REST = 138;
const SLOT = 51;
const point = (angle: number, radius: number) => {
  const rad = (angle * Math.PI) / 180;
  // Arrondi : le serveur et le navigateur doivent produire exactement le même SVG.
  return `${(radius * Math.sin(rad)).toFixed(2)} ${(-radius * Math.cos(rad)).toFixed(2)}`;
};
const TICKS = Array.from({ length: 29 }, (_, i) => (i + 1) * 6).filter((a) => Math.abs(a - SLOT) > 9);

/** Moitié droite d'un cadran de rayon 100, centrée sur l'origine. */
function HalfDial({ progress }: { progress: number }) {
  return (
    <>
      <path d="M0-100A100 100 0 0 1 0 100Z" className="fill-white" />
      {TICKS.map((a) => (
        <path key={a} d={`M${point(a, 93)}L${point(a, a % 30 ? 89 : 84)}`} stroke="currentColor" strokeWidth={a % 30 ? 0.7 : 1.8} className={a % 30 ? 'text-navy/40' : 'text-navy'} />
      ))}
      <rect x="-11" y="-102" width="22" height="32" transform={`rotate(${SLOT})`} className="fill-navy" />
      <g className="fill-orange transition-transform duration-700 ease-[cubic-bezier(.34,1.45,.5,1)]" style={{ transform: `rotate(${REST + (SLOT - REST) * progress}deg)` }}>
        <path d="M-6 0V-99.8A100 100 0 0 1 6-99.8V0Z" />
        <circle r="10.5" />
      </g>
    </>
  );
}

/**
 * Le D du logo à l'échelle de la page : le formulaire occupe la jambe, l'arrondi est un cadran.
 * Sur petit écran la lettre est couchée, l'arrondi au-dessus du formulaire.
 */
export function AuthStage({ children, className }: { children: React.ReactNode; className?: string }) {
  const [progress, setProgress] = useState(0);
  return (
    <Winding.Provider value={setProgress}>
      <div className="-mb-16 overflow-hidden border-b border-white/15 bg-navy px-4 py-6 sm:py-10 lg:-mb-24 lg:py-12">
        <div className={cn('relative mx-auto w-full max-w-md lg:flex lg:w-fit lg:max-w-none', className)}>
          <svg viewBox="0 0 200 100" className="relative z-10 -mb-px block w-full overflow-visible lg:hidden" aria-hidden="true">
            <g transform="translate(100 100) scale(-1 1) rotate(-90)">
              <HalfDial progress={progress} />
            </g>
          </svg>
          <div className="relative flex flex-col justify-center bg-white px-5 pt-10 pb-7 sm:px-10 sm:pb-10 lg:min-h-[35rem] lg:w-[31rem] lg:py-9 lg:pr-14 lg:pl-12">
            {children}
            <svg viewBox="0 -100 100 200" className="pointer-events-none absolute inset-y-0 left-full -ml-px hidden h-full overflow-visible lg:block" aria-hidden="true">
              <HalfDial progress={progress} />
            </svg>
          </div>
        </div>
      </div>
    </Winding.Provider>
  );
}

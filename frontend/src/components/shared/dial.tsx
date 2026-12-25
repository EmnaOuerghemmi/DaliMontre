import { cn } from '@/lib/utils';

const at = (angle: number, radius: number) => {
  const rad = ((angle - 90) * Math.PI) / 180;
  // Arrondi : le serveur et le navigateur doivent produire exactement le même SVG.
  return [(100 + radius * Math.cos(rad)).toFixed(2), (100 + radius * Math.sin(rad)).toFixed(2)] as const;
};

/** Graduations d'un cadran, élément graphique commun à tout le site. */
export function DialTicks({ count = 60, major = 5, className, length = 4 }: { count?: number; major?: number; className?: string; length?: number }) {
  return (
    <svg viewBox="0 0 200 200" className={cn('pointer-events-none', className)} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const isMajor = i % major === 0;
        const angle = (i * 360) / count;
        const [x1, y1] = at(angle, 98);
        const [x2, y2] = at(angle, 98 - (isMajor ? length * 1.8 : length));
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeWidth={isMajor ? 1.4 : 0.6} />;
      })}
    </svg>
  );
}

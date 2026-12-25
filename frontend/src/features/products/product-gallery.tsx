'use client';

import { ChevronLeft, ChevronRight, ImageOff, ZoomIn } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { ProductDetail } from '@/types/api';

/** Survol à la souris : l'image grossit sous le curseur. Clic ou toucher : plein écran. */
export function ProductGallery({ images, name }: { images: ProductDetail['images']; name: string }) {
  const [index, setIndex] = useState(0);
  const [origin, setOrigin] = useState<string | null>(null);
  const image = images[index];
  const move = (delta: number) => setIndex((i) => (i + delta + images.length) % images.length);
  if (!image) {
    return (
      <div className="grid aspect-square place-items-center bg-mist text-muted-foreground">
        <ImageOff className="size-10" aria-label="Aucune photo" />
      </div>
    );
  }
  const alt = image.alt ?? name;
  return (
    <div className="flex flex-col gap-3 md:sticky md:top-24 md:self-start">
      <Dialog>
        <DialogTrigger
          className="group relative block aspect-square w-full cursor-zoom-in overflow-hidden bg-mist"
          aria-label="Agrandir la photo"
          onPointerMove={(e) => {
            if (e.pointerType !== 'mouse') return;
            const box = e.currentTarget.getBoundingClientRect();
            setOrigin(`${((e.clientX - box.left) / box.width) * 100}% ${((e.clientY - box.top) / box.height) * 100}%`);
          }}
          onPointerLeave={() => setOrigin(null)}
        >
          <Image src={image.url} alt={alt} fill preload sizes="(min-width: 768px) 50vw, 100vw" className="object-cover transition-transform duration-200" style={origin ? { transform: 'scale(2)', transformOrigin: origin } : undefined} />
          <span className="absolute right-3 bottom-3 grid size-11 place-items-center rounded-full bg-white text-navy group-hover:opacity-0">
            <ZoomIn className="size-5" />
          </span>
        </DialogTrigger>
        <DialogContent
          aria-describedby={undefined}
          className="h-[92dvh] max-w-[94vw] border-0 bg-white p-0 sm:max-w-[94vw]"
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') move(-1);
            if (e.key === 'ArrowRight') move(1);
          }}
        >
          <DialogTitle className="sr-only">Photos : {name}</DialogTitle>
          <div className="relative size-full">
            <Image src={image.url} alt={alt} fill sizes="94vw" className="object-contain" />
            {images.length > 1 && (
              <>
                <Arrow label="Photo précédente" className="left-3" onClick={() => move(-1)}>
                  <ChevronLeft />
                </Arrow>
                <Arrow label="Photo suivante" className="right-3" onClick={() => move(1)}>
                  <ChevronRight />
                </Arrow>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
      {images.length > 1 && (
        <ul className="grid grid-cols-5 gap-3">
          {images.map((img, i) => (
            <li key={img.id}>
              <button type="button" onClick={() => setIndex(i)} aria-label={`Photo ${i + 1}`} aria-current={i === index} className={cn('relative block aspect-square w-full overflow-hidden bg-mist', i === index && 'outline-2 outline-offset-2 outline-navy')}>
                <Image src={img.url} alt="" fill sizes="120px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const Arrow = ({ label, className, onClick, children }: { label: string; className: string; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" onClick={onClick} aria-label={label} className={cn('absolute top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-navy text-white hover:bg-slate', className)}>
    {children}
  </button>
);

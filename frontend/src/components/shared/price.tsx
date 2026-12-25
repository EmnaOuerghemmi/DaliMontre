import { discountPercent, formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';

export function Price({ price, effectivePrice, className }: { price: string; effectivePrice: string; className?: string }) {
  const onSale = Number(effectivePrice) < Number(price);
  return (
    <p className={cn('flex flex-wrap items-baseline gap-x-2.5 tabular-nums', className)}>
      <span className="font-semibold text-navy">
        {onSale && <span className="sr-only">Prix promotionnel : </span>}
        {formatPrice(effectivePrice)}
      </span>
      {onSale && (
        <s className="text-[.85em] text-muted-foreground">
          <span className="sr-only">Ancien prix : </span>
          {formatPrice(price)}
        </s>
      )}
    </p>
  );
}

export function SaleTag({ price, effectivePrice, className }: { price: string; effectivePrice: string; className?: string }) {
  if (Number(effectivePrice) >= Number(price)) return null;
  return <span className={cn('bg-orange px-2 py-0.5 text-sm font-semibold text-ink tabular-nums', className)}>−{discountPercent(price, effectivePrice)} %</span>;
}

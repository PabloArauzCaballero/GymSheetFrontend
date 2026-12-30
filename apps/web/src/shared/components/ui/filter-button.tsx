'use client';

import { SlidersHorizontal } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

/**
 * Botón de «Filtros»: gris neutro y compacto (40 px, escalón `--control-md`),
 * con la cuenta de filtros aplicados. Con filtros pasa al gris «seleccionado»
 * de los chips; el acento no entra (es de la acción principal).
 */
export function FilterButton({
  count,
  expanded,
  className,
  ...props
}: Readonly<
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & { count: number; expanded?: boolean }
>) {
  const active = count > 0;
  return (
    <button
      aria-expanded={expanded}
      aria-label={active ? `Filtros, ${count} aplicados` : 'Filtros'}
      className={cn(
        'relative inline-flex h-[var(--control-md)] shrink-0 items-center justify-center gap-2 rounded-[var(--radius-md)] border px-3.5 text-[15px] font-semibold transition-[background-color,border-color,transform] duration-[var(--dur-1)] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--volt)] motion-reduce:transition-none motion-reduce:active:scale-100 before:absolute before:inset-x-0 before:-inset-y-1 before:content-[\'\']',
        active
          ? 'border-[var(--chip-selected-border)] bg-[var(--chip-selected-bg)] text-[var(--chip-selected-ink)]'
          : 'border-transparent bg-[var(--surface-high)] text-[var(--text)] hover:bg-[var(--surface-highest)]',
        className,
      )}
      type="button"
      {...props}
    >
      <SlidersHorizontal aria-hidden className="size-4" />
      Filtros
      {active ? (
        <span
          aria-hidden
          className="grid min-w-5 place-items-center rounded-full bg-[var(--text)] px-1.5 text-[11px] font-bold leading-5 text-[var(--background)]"
        >
          {count}
        </span>
      ) : null}
    </button>
  );
}

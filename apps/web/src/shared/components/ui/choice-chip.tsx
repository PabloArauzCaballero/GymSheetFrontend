'use client';

import { Check } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

/**
 * Opción seleccionable. Se lee como botón de dos estados (`aria-pressed`), y lo
 * seleccionado se distingue por relleno, contorno y ✓ (el color nunca es la
 * única pista). Seleccionado = gris neutro (`--chip-selected-*`), nunca blanco
 * invertido ni acento: el acento es de la acción principal (ADR-0003).
 *
 * `size="compact"` es el chip de filtro de 32 px (escalón `--control-sm`); su
 * zona de toque llega a 44 px con un área invisible. `md` (por omisión) es el
 * de formularios, de 44 px.
 */
export function ChoiceChip({
  selected,
  size = 'md',
  className,
  children,
  ...props
}: Readonly<
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-pressed'> & {
    selected: boolean;
    size?: 'compact' | 'md';
  }
>) {
  return (
    <button
      aria-pressed={selected}
      className={cn(
        'relative inline-flex items-center justify-center gap-1.5 rounded-full border font-semibold transition-[background-color,border-color,color,transform] duration-[var(--dur-1)] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--volt)] motion-reduce:transition-none motion-reduce:active:scale-100',
        size === 'compact'
          ? 'h-[var(--control-sm)] px-3 text-[14px] before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-[""]'
          : 'min-h-11 min-w-11 px-4 text-[15px]',
        selected
          ? 'border-[var(--chip-selected-border)] bg-[var(--chip-selected-bg)] text-[var(--chip-selected-ink)]'
          : 'border-[var(--border)] bg-[var(--surface-low)] text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]',
        className,
      )}
      type="button"
      {...props}
    >
      {selected && size === 'compact' ? <Check aria-hidden className="size-3.5" /> : null}
      {children}
    </button>
  );
}

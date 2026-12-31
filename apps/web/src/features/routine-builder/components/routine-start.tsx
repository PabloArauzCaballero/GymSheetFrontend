import { ChevronRight, LayoutTemplate, PencilLine } from 'lucide-react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ButtonLink } from '@/shared/components/ui/button';

function OptionLink({
  href,
  icon,
  title,
  detail,
}: Readonly<{ href: string; icon: React.ReactNode; title: string; detail: string }>) {
  return (
    <Link
      className="flex min-h-[72px] items-center gap-4 rounded-[var(--radius-xl)] bg-[var(--surface-low)] px-4 py-3 transition-colors duration-[var(--dur-1)] hover:bg-[var(--surface)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--volt)]"
      href={href}
    >
      <span aria-hidden className="text-[var(--text-muted)]">
        {icon}
      </span>
      <span className="grid flex-1 gap-0.5">
        <span className="text-[17px] font-semibold">{title}</span>
        <span className="text-[13px] text-[var(--text-muted)]">{detail}</span>
      </span>
      <ChevronRight aria-hidden className="size-4 text-[var(--text-muted)]" />
    </Link>
  );
}

/**
 * «Crear rutina»: tres caminos. Repi te la arma es el principal (único relleno
 * de acento); los otros dos son filas neutras.
 */
export function RoutineStart() {
  return (
    <div className="mx-auto grid w-full max-w-xl grid-cols-[minmax(0,1fr)] gap-6">
      <div>
        <ButtonLink href="/routines" variant="ghost">
          <ArrowLeft className="size-4" />
          Volver
        </ButtonLink>
      </div>
      <header className="grid gap-2">
        <h1 className="display-title">Crear rutina</h1>
        <p className="text-[15px] text-[var(--text-muted)]">Elige cómo quieres empezar.</p>
      </header>
      <section
        aria-label="Repi te la arma"
        className="grid gap-3 rounded-[var(--radius-xl)] bg-[var(--surface-low)] p-4"
      >
        <div className="grid gap-0.5">
          <h2 className="text-[18px] font-semibold">Repi te la arma</h2>
          <p className="text-[13px] text-[var(--text-muted)]">
            Respondes 3 o 4 preguntas de un toque y te propone la rutina completa.
          </p>
        </div>
        <ButtonLink href="/routines/new/repi" variant="primary">
          Que Repi la arme
        </ButtonLink>
      </section>
      <OptionLink
        detail="Eliges tú los días y los ejercicios."
        href="/routines/new/nombre"
        icon={<PencilLine className="size-6" />}
        title="La armo yo"
      />
      <OptionLink
        detail="Parte de una rutina ya hecha y cámbiala."
        href="/routines/new/plantilla"
        icon={<LayoutTemplate className="size-6" />}
        title="Elegir plantilla"
      />
    </div>
  );
}

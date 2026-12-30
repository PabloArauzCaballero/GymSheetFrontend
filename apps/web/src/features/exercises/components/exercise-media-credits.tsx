import type { ExerciseMediaCredit } from '@gymsheet/domain';

/**
 * Atribución de las láminas cuya licencia la exige (CC BY y similares).
 * Sin créditos no pinta nada: dominio público y láminas propias no la necesitan.
 */
export function ExerciseMediaCredits({ credits }: Readonly<{ credits: readonly ExerciseMediaCredit[] }>) {
  if (credits.length === 0) return null;
  return (
    <p
      className="border-b border-[var(--border-subtle)] px-6 py-3 text-xs text-[var(--text-muted)] sm:px-8"
      data-testid="exercise-media-credit"
    >
      Imágenes:{' '}
      {credits.map((credit, index) => (
        <span key={credit.text}>
          {index > 0 ? ', ' : ''}
          {credit.text}
          {credit.license ? (
            <>
              {' · '}
              {credit.licenseUrl ? (
                <a
                  className="underline underline-offset-2"
                  href={credit.licenseUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {credit.license}
                </a>
              ) : (
                credit.license
              )}
            </>
          ) : null}
        </span>
      ))}
    </p>
  );
}

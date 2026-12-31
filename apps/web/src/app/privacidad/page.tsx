import type { Metadata } from 'next';
import { LegalDocument } from '@/shared/components/layout/legal-document';

export const metadata: Metadata = { title: 'Política de privacidad' };

function Section({ title, children }: Readonly<{ title: string; children: React.ReactNode }>) {
  return (
    <section className="grid gap-2">
      <h2 className="text-lg font-semibold text-[var(--text)]">{title}</h2>
      <div className="grid gap-2 text-sm leading-6 text-[var(--text-muted)]">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <LegalDocument title="Política de privacidad" updatedAt="30 de diciembre de 2026">
      <Section title="1. Qué datos guardamos">
        <p>
          Datos de cuenta (nombre, correo, gimnasio), entrenamientos y series registradas, medidas
          antropométricas, y —solo si las activas— género (para personalizar la progresión),
          ubicación al verificar una racha, fotos de perfil y datos de las funciones sociales
          (conexiones, estado social, mensajes).
        </p>
      </Section>
      <Section title="2. Para qué los usamos">
        <p>
          Para mostrarte tu progreso, calcular rachas e insignias, generar la clasificación de tu
          gimnasio y, en las funciones sociales, mostrarte a otros socios según lo que decidas
          compartir. No vendemos tus datos a terceros.
        </p>
      </Section>
      <Section title="3. Quién los ve">
        <p>
          La clasificación del gimnasio solo muestra tu nombre e inicial, nunca tu nombre completo.
          El personal del gimnasio ve los datos necesarios para tu membresía; no ve tus
          conversaciones ni tu ubicación exacta.
        </p>
      </Section>
      <Section title="4. Tus derechos">
        <p>
          Puedes pedir la eliminación de tu cuenta y de tus datos en cualquier momento contactando al
          gimnasio donde tienes tu membresía.
        </p>
      </Section>
      <Section title="5. Vídeos de YouTube">
        <p>
          Algunos ejercicios muestran vídeos tutoriales de YouTube, siempre con el nombre del canal
          y un enlace a él. Se incrustan con el reproductor de privacidad mejorada
          (youtube-nocookie.com) y solo se cargan cuando abres la ficha del ejercicio; nunca se
          reproducen solos. Al verlos, YouTube (Google LLC) puede recibir tu dirección IP y datos
          de tu dispositivo. Usamos YouTube API Services: al reproducir un vídeo aceptas las{' '}
          <a
            className="underline underline-offset-4"
            href="https://www.youtube.com/t/terms"
            rel="noopener noreferrer"
            target="_blank"
          >
            Condiciones de servicio de YouTube
          </a>{' '}
          y la{' '}
          <a
            className="underline underline-offset-4"
            href="https://policies.google.com/privacy"
            rel="noopener noreferrer"
            target="_blank"
          >
            Política de privacidad de Google
          </a>
          .
        </p>
      </Section>
      <Section title="6. Cambios en esta política">
        <p>
          Si cambia de forma relevante, se te pedirá aceptar la nueva versión la próxima vez que
          inicies sesión.
        </p>
      </Section>
    </LegalDocument>
  );
}

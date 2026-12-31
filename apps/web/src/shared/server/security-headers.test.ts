import { describe, expect, it } from 'vitest';
import nextConfig from '../../../next.config';

describe('cabeceras de permisos de la web', () => {
  it('permite la ubicación al propio sitio para verificar la racha', async () => {
    const rules = await nextConfig.headers?.();
    const policy = rules?.[0]?.headers.find((header) => header.key === 'Permissions-Policy')?.value;
    expect(policy).toContain('geolocation=(self)');
    expect(policy).toContain('microphone=()');
  });

  it('la CSP admite el iframe de youtube-nocookie de los vídeos tutoriales', async () => {
    const rules = await nextConfig.headers?.();
    const csp = rules?.[0]?.headers.find((header) => header.key === 'Content-Security-Policy-Report-Only')?.value ?? '';
    const frameSrc = csp.split(';').map((part) => part.trim()).find((part) => part.startsWith('frame-src'));
    expect(frameSrc).toContain("'self'");
    expect(frameSrc).toContain('https://www.youtube-nocookie.com');
  });
});

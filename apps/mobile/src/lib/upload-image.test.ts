import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { planImageResize, prepareImageForUpload, type ImageShrinker } from './upload-image.ts';

const base = { uri: 'file:///a.jpg', name: 'a.heic', mimeType: 'image/jpeg' };
const shrink: ImageShrinker = async () => ({ uri: 'file:///out.jpg', width: 1440, height: 1080 });

describe('planImageResize', () => {
  it('fija el lado largo en 1440 y respeta la orientación', () => {
    assert.deepEqual(planImageResize(4000, 3000), { width: 1440 });
    assert.deepEqual(planImageResize(3000, 4000), { height: 1440 });
  });
  it('no toca lo que ya cabe ni lo que no tiene medidas', () => {
    assert.equal(planImageResize(1440, 900), null);
    assert.equal(planImageResize(undefined, undefined), null);
  });
});

describe('prepareImageForUpload', () => {
  it('reduce una foto grande y la declara JPEG', async () => {
    const out = await prepareImageForUpload({ ...base, width: 4000, height: 3000, fileSize: 6_000_000 }, shrink);
    assert.equal(out.uri, 'file:///out.jpg');
    assert.equal(out.name, 'a.jpg');
    assert.equal(out.mimeType, 'image/jpeg');
  });
  it('deja pasar vídeos y fotos ya pequeñas', async () => {
    const video = { ...base, mimeType: 'video/mp4' };
    assert.equal(await prepareImageForUpload(video, shrink), video);
    const small = { ...base, width: 800, height: 600, fileSize: 100_000 };
    assert.equal(await prepareImageForUpload(small, shrink), small);
  });
  it('si el transformador falla, sube el original', async () => {
    const file = { ...base, width: 4000, height: 3000 };
    assert.equal(await prepareImageForUpload(file, async () => { throw new Error('no native'); }), file);
  });
});

describe('prepareImageForUpload PNG', () => {
  it('deja intacto un PNG: JPEG aplanaria su transparencia', async () => {
    const png = { uri: 'file:///a.png', name: 'a.png', mimeType: 'image/png', width: 4000, height: 3000 };
    assert.equal(await prepareImageForUpload(png, shrink), png);
  });
});

import { describe, expect, it } from 'vitest';
import { selectExerciseMediaCredits } from './exercise-media';

const base = { status: 'ACTIVE' as const, attribution: 'Autora X', license: 'CC BY 4.0' };

describe('selectExerciseMediaCredits (E03)', () => {
  it('no muestra nada si la licencia no exige atribución', () => {
    expect(selectExerciseMediaCredits([{ ...base, metadata: { attributionRequired: false } }, { ...base }])).toEqual([]);
  });

  it('muestra una sola vez al autor de varias láminas y enlaza solo https', () => {
    const credits = selectExerciseMediaCredits([
      { ...base, metadata: { attributionRequired: true, licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' } },
      { ...base, metadata: { attributionRequired: true, licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' } },
      { ...base, attribution: 'Otro', metadata: { attributionRequired: true, licenseUrl: 'javascript:alert(1)' } },
    ]);
    expect(credits).toEqual([
      { text: 'Autora X', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' },
      { text: 'Otro', license: 'CC BY 4.0', licenseUrl: null },
    ]);
  });

  it('ignora las láminas inactivas y las que no traen autor', () => {
    expect(
      selectExerciseMediaCredits([
        { ...base, status: 'INACTIVE', metadata: { attributionRequired: true } },
        { ...base, attribution: '  ', metadata: { attributionRequired: true } },
      ]),
    ).toEqual([]);
  });
});

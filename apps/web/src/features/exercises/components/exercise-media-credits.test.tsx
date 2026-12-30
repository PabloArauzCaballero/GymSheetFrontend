import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ExerciseMediaCredits } from './exercise-media-credits';

describe('ExerciseMediaCredits', () => {
  it('no pinta nada sin créditos', () => {
    const { container } = render(<ExerciseMediaCredits credits={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('muestra autor y licencia con enlace seguro', () => {
    render(
      <ExerciseMediaCredits
        credits={[{ text: 'Autora X', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' }]}
      />,
    );
    expect(screen.getByTestId('exercise-media-credit')).toHaveTextContent('Imágenes: Autora X · CC BY 4.0');
    expect(screen.getByRole('link', { name: 'CC BY 4.0' })).toHaveAttribute('rel', 'noopener noreferrer');
  });
});

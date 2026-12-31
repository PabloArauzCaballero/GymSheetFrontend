import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { OnboardingExtras } from './onboarding-extras';

function setup(over: Partial<React.ComponentProps<typeof OnboardingExtras>> = {}) {
  const props = {
    minutes: null,
    limitations: [],
    focus: [],
    onMinutes: vi.fn(),
    onLimitations: vi.fn(),
    onFocus: vi.fn(),
    ...over,
  };
  render(<OnboardingExtras {...props} />);
  return props;
}

describe('OnboardingExtras', () => {
  it('elegir minutos y volver a tocarlos los quita', () => {
    const p = setup();
    fireEvent.click(screen.getByRole('button', { name: '45 min' }));
    expect(p.onMinutes).toHaveBeenCalledWith(45);
    setup({ minutes: 45 });
    fireEvent.click(screen.getAllByRole('button', { name: '45 min' })[1]!);
  });

  it('el foco admite como mucho 3 músculos', () => {
    const p = setup({ focus: ['CHEST', 'BACK', 'CORE'] });
    fireEvent.click(screen.getByRole('button', { name: 'Glúteos' }));
    expect(p.onFocus).toHaveBeenCalledWith(['CHEST', 'BACK', 'CORE']);
  });

  it('las molestias se marcan con aria-pressed', () => {
    setup({ limitations: ['RODILLA'] });
    expect(screen.getByRole('button', { name: 'Rodilla' })).toHaveAttribute('aria-pressed', 'true');
  });
});

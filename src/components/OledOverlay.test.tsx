import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { OledOverlay } from './OledOverlay';

describe('OledOverlay', () => {
  it('does not render when inactive', () => {
    const onDismiss = vi.fn();
    render(
      <OledOverlay
        active={false}
        message="Toque na tela para acordar"
        onDismiss={onDismiss}
      />,
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders OLED #05040A overlay via bg-bg-oled and dismisses on click', () => {
    const onDismiss = vi.fn();
    render(
      <OledOverlay
        active
        message="Toque na tela para acordar"
        onDismiss={onDismiss}
      />,
    );
    const overlay = screen.getByRole('button', { name: /toque na tela para acordar/i });
    expect(overlay).toBeInTheDocument();
    expect(overlay.className).toContain('bg-bg-oled');

    fireEvent.click(overlay);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('auto-dismisses when active and alertActive is true', () => {
    const onDismiss = vi.fn();
    render(
      <OledOverlay
        active
        alertActive
        message="Toque na tela para acordar"
        onDismiss={onDismiss}
      />,
    );
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('auto-wakes when alertActive transitions from false to true', () => {
    const onDismiss = vi.fn();
    const { rerender } = render(
      <OledOverlay
        active
        alertActive={false}
        message="Toque na tela para acordar"
        onDismiss={onDismiss}
      />,
    );
    expect(onDismiss).not.toHaveBeenCalled();

    rerender(
      <OledOverlay
        active
        alertActive
        message="Toque na tela para acordar"
        onDismiss={onDismiss}
      />,
    );
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('requires double tap to dismiss when requireDoubleTap is true', () => {
    const onDismiss = vi.fn();
    render(
      <OledOverlay
        active
        requireDoubleTap
        message="Modo Noturno ativo"
        onDismiss={onDismiss}
      />,
    );

    const overlay = screen.getByRole('button', { name: /modo noturno ativo/i });
    fireEvent.click(overlay);
    expect(onDismiss).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: /toque novamente para sair do modo noturno/i }),
    ).toBeInTheDocument();

    fireEvent.click(overlay);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

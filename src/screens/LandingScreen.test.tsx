import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LandingScreen } from './LandingScreen';

describe('LandingScreen (/sobre)', () => {
  it('renders all 6 PT-BR scrollytelling scenes and WebGL fallback in jsdom', () => {
    const onOpenApp = vi.fn();
    render(<LandingScreen onOpenApp={onOpenApp} />);

    // Graceful WebGL fallback when jsdom has no WebGL context
    expect(screen.getByTestId('landing-webgl-fallback')).toBeInTheDocument();

    // Scene 1 — Hero
    expect(screen.getByRole('heading', { level: 1, name: /^mimi$/i })).toBeInTheDocument();
    expect(
      screen.getByText(
        /transforme um celular antigo em uma babá eletrônica privada, gratuita e direto no navegador/i,
      ),
    ).toBeInTheDocument();

    // Scene 2 — Camera + Thermal control
    expect(screen.getByText(/640×480 @ 15fps/i)).toBeInTheDocument();

    // Scene 3 — P2P / WebRTC Privacy
    expect(screen.getByText(/webrtc p2p na lan/i)).toBeInTheDocument();

    // Scene 4 — Monitor + 6-digit pairing
    expect(screen.getByText(/código 000-000 ou link/i)).toBeInTheDocument();

    // Scene 5 — OLED Night Mode + VU Meter
    expect(screen.getByText(/oled #05040a/i)).toBeInTheDocument();

    // Scene 6 — Open Source AGPL-3.0
    expect(screen.getAllByText(/agpl-3\.0/i).length).toBeGreaterThanOrEqual(1);
  });

  it('triggers coral-rose alert state when clicking "Simular ruído"', () => {
    render(<LandingScreen onOpenApp={vi.fn()} />);

    expect(screen.getByText(/34 dB · Quarto calmo/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /simular ruído/i }));

    expect(screen.getByText(/76 dB · Alerta coral-rosa!/i)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/ruído simulado: 76 decibéis/i);
  });

  it('toggles 3D motion pause/resume button and opens app via CTA', () => {
    const onOpenApp = vi.fn();
    render(<LandingScreen onOpenApp={onOpenApp} />);

    const pauseBtn = screen.getByRole('button', { name: /pausar animações 3d/i });
    fireEvent.click(pauseBtn);
    expect(screen.getByRole('button', { name: /retomar animações 3d/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /abrir o mimi agora/i }));
    expect(onOpenApp).toHaveBeenCalledTimes(1);
  });
});

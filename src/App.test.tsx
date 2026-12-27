import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App';
import { saveActiveSession } from './lib/sessionStorage';

describe('App navigation shell', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/app');
  });

  it('renders Home screen in PT-BR, navigates to Camera, and requires 2-tap end back to Home', () => {
    render(<App />);
    expect(screen.getByText(/modo câmera \(bebê\)/i)).toBeInTheDocument();
    expect(screen.getByText(/modo monitor \(pais\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /modo câmera \(bebê\)/i }));
    expect(screen.getByRole('button', { name: /modo noturno \(tela preta\)/i })).toBeInTheDocument();

    // First tap asks for confirmation
    fireEvent.click(screen.getByRole('button', { name: /encerrar sessão/i }));
    expect(
      screen.getByRole('button', { name: /confirmar encerramento da sessão/i }),
    ).toBeInTheDocument();

    // Second tap ends session back to Home
    fireEvent.click(screen.getByRole('button', { name: /confirmar encerramento da sessão/i }));
    expect(screen.getByText(/modo câmera \(bebê\)/i)).toBeInTheDocument();
  });

  it('connects to Monitor screen after entering 6 digits 482193', () => {
    render(<App />);
    const input = screen.getByLabelText(/código da sala/i);
    fireEvent.change(input, { target: { value: '482193' } });

    fireEvent.click(screen.getByRole('button', { name: /conectar à sala/i }));
    expect(screen.getByText(/nível de áudio \(vu meter\)/i)).toBeInTheDocument();
    expect(screen.getByText(/#482-193/)).toBeInTheDocument();
  });

  it('offers 1-tap resume for saved camera session and allows discarding', () => {
    saveActiveSession({
      roomCode: '777888',
      role: 'camera',
      sensitivity: 'medium',
      nightMode: false,
    });

    render(<App />);
    expect(screen.getByRole('button', { name: /retomar sala 777-888/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /sair da sala/i }));
    expect(screen.queryByRole('button', { name: /retomar sala 777-888/i })).not.toBeInTheDocument();
  });

  it('auto-reconnects into Monitor when last saved session is monitor', () => {
    saveActiveSession({
      roomCode: '333444',
      role: 'monitor',
      sensitivity: 'high',
      nightMode: false,
    });

    render(<App />);
    expect(screen.getByText(/nível de áudio \(vu meter\)/i)).toBeInTheDocument();
    expect(screen.getByText(/#333-444/)).toBeInTheDocument();
  });

  it('serves the 3D landing page at / and navigates to /app and back to /', async () => {
    window.history.replaceState({}, '', '/');
    render(<App />);

    expect(
      await screen.findByRole('heading', { level: 1, name: /^mimi$/i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /abrir o mimi agora/i }));
    expect(window.location.pathname).toBe('/app');
    expect(screen.getByText(/modo câmera \(bebê\)/i)).toBeInTheDocument();

    const aboutLink = screen.getByRole('link', { name: /conheça o mimi/i });
    expect(aboutLink).toHaveAttribute('href', '/');
    fireEvent.click(aboutLink);

    expect(window.location.pathname).toBe('/');
    expect(
      await screen.findByRole('heading', { level: 1, name: /^mimi$/i }),
    ).toBeInTheDocument();
  });

  it('opens Monitor directly when ?room=482193 is present on /', () => {
    window.history.replaceState({}, '', '/?room=482193');
    render(<App />);
    expect(screen.getByText(/nível de áudio \(vu meter\)/i)).toBeInTheDocument();
    expect(screen.getByText(/#482-193/)).toBeInTheDocument();
  });
});

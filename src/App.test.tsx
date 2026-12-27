import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App navigation shell', () => {
  it('renders Home screen in PT-BR, navigates to Camera, and ends back to Home', () => {
    render(<App />);
    expect(screen.getByText(/modo câmera \(bebê\)/i)).toBeInTheDocument();
    expect(screen.getByText(/modo monitor \(pais\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /modo câmera \(bebê\)/i }));
    expect(screen.getByRole('button', { name: /modo noturno \(tela preta\)/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /encerrar/i }));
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
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SESSION_STORAGE_KEY,
  SESSION_TTL_MS,
  clearActiveSession,
  getActiveSession,
  patchActiveSession,
  saveActiveSession,
} from './sessionStorage';

describe('sessionStorage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('salva e recupera uma sessão válida sanitizando o código', () => {
    saveActiveSession({
      roomCode: '123-456',
      role: 'monitor',
      sensitivity: 'high',
      nightMode: true,
      updatedAt: 1_000,
    });

    expect(getActiveSession(2_000)).toEqual({
      roomCode: '123456',
      role: 'monitor',
      sensitivity: 'high',
      nightMode: true,
      updatedAt: 1_000,
    });
  });

  it('atualiza parcialmente uma sessão ativa com patchActiveSession', () => {
    saveActiveSession({
      roomCode: '654321',
      role: 'camera',
      sensitivity: 'medium',
      nightMode: false,
      updatedAt: 1_000,
    });

    patchActiveSession({ sensitivity: 'low', nightMode: true }, 5_000);

    expect(getActiveSession(6_000)).toEqual({
      roomCode: '654321',
      role: 'camera',
      sensitivity: 'low',
      nightMode: true,
      updatedAt: 5_000,
    });
  });

  it('ignora patchActiveSession quando não há sessão salva', () => {
    patchActiveSession({ nightMode: true }, 5_000);
    expect(getActiveSession(5_000)).toBeNull();
  });

  it('remove e retorna null quando a sessão expira após 12h', () => {
    saveActiveSession({
      roomCode: '111222',
      role: 'monitor',
      sensitivity: 'medium',
      nightMode: false,
      updatedAt: 1_000,
    });

    expect(getActiveSession(1_000 + SESSION_TTL_MS + 1)).toBeNull();
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('limpa JSON corrompido com segurança', () => {
    localStorage.setItem(SESSION_STORAGE_KEY, '{corrompido');
    expect(getActiveSession()).toBeNull();
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('não salva código inválido', () => {
    saveActiveSession({
      roomCode: '123',
      role: 'camera',
      sensitivity: 'medium',
      nightMode: false,
    });
    expect(getActiveSession()).toBeNull();
  });

  it('limpa a sessão com clearActiveSession', () => {
    saveActiveSession({
      roomCode: '999888',
      role: 'monitor',
      sensitivity: 'medium',
      nightMode: false,
    });
    clearActiveSession();
    expect(getActiveSession()).toBeNull();
  });
});

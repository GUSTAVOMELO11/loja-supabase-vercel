import { describe, expect, it } from 'vitest';
import { normalizeHex } from './hex-color';

describe('códigos HEX colados nos campos de cor', () => {
  it('aceita código com # (ex.: #440125)', () => expect(normalizeHex('#440125')).toBe('#440125'));
  it('aceita maiúsculas e espaços ao redor (ex.: " #F7F0F8 ")', () => expect(normalizeHex(' #F7F0F8 ')).toBe('#f7f0f8'));
  it('aceita seis dígitos sem #', () => expect(normalizeHex('440125')).toBe('#440125'));
  it('rejeita códigos inválidos', () => {
    expect(normalizeHex('#44012')).toBeNull();
    expect(normalizeHex('#44012G')).toBeNull();
    expect(normalizeHex('vinho')).toBeNull();
    expect(normalizeHex('')).toBeNull();
  });
});

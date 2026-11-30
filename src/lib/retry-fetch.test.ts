import { describe, expect, it } from 'vitest';
import { retryOnNetworkError } from './retry-fetch';

describe('retryOnNetworkError', () => {
  it('tenta de novo quando a conexão cai e devolve o resultado', async () => {
    let n = 0;
    const r = await retryOnNetworkError(async () => { n++; if (n < 2) throw new TypeError('Failed to fetch'); return 'ok'; }, 3, 1);
    expect(r).toBe('ok');
    expect(n).toBe(2);
  });
  it('não repete erros que não são de conexão', async () => {
    let n = 0;
    await expect(retryOnNetworkError(async () => { n++; throw new Error('Produto indisponível'); }, 3, 1)).rejects.toThrow('Produto indisponível');
    expect(n).toBe(1);
  });
});

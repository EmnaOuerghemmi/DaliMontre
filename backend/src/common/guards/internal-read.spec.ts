import { isInternalRead } from './internal-read';

const key = 'k'.repeat(32);
const req = (method: string, sent?: string) => ({ method, headers: sent ? { 'x-internal-key': sent } : {} });

describe('isInternalRead', () => {
  it('reconnaît une lecture du serveur Next.js', () => expect(isInternalRead(req('GET', key), key)).toBe(true));
  it('laisse les écritures limitées', () => expect(isInternalRead(req('POST', key), key)).toBe(false));
  it.each([undefined, 'k', 'x'.repeat(32)])('refuse la clé %s', (sent) => expect(isInternalRead(req('GET', sent), key)).toBe(false));
  it('refuse tout quand aucune clé n’est configurée', () => expect(isInternalRead(req('GET', key), undefined)).toBe(false));
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const load = () => import('./download');

describe('saveFile dentro do claude.ai', () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it('entrega o arquivo pela API da plataforma', async () => {
    const save = vi.fn().mockResolvedValue({ status: 'saved' });
    vi.stubGlobal('window', { claude: { use: async () => ({ save }) } });
    const { saveFile } = await load();
    expect(await saveFile('a.json', '{}')).toBe('saved');
    expect(save).toHaveBeenCalledWith({ filename: 'a.json', data: '{}' });
  });

  it.each([
    ['declined', 'declined'],
    ['rate_limited', 'busy'],
    ['not_granted', 'unavailable'],
  ])('erro %s não vira sucesso', async (code, outcome) => {
    const save = vi.fn().mockRejectedValue({ code });
    vi.stubGlobal('window', { claude: { use: async () => ({ save }) } });
    const { saveFile } = await load();
    expect(await saveFile('a.json', '{}')).toBe(outcome);
  });

  it('sem a capability, avisa em vez de fingir que baixou', async () => {
    vi.stubGlobal('window', { claude: { use: async () => null } });
    const { saveFile } = await load();
    expect(await saveFile('a.json', '{}')).toBe('unavailable');
  });
});

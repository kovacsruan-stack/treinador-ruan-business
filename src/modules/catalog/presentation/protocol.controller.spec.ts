import { CatalogService } from '../application/catalog.service';
import { ProtocolController } from './protocol.controller';

describe('ProtocolController', () => {
  const createProtocol = jest.fn();
  const listProtocols = jest.fn();
  const getProtocol = jest.fn();
  const updateProtocol = jest.fn();
  const createChallenge = jest.fn();
  const listChallenges = jest.fn();
  const updateChallenge = jest.fn();
  const controller = new ProtocolController({
    createProtocol,
    listProtocols,
    getProtocol,
    updateProtocol,
    createChallenge,
    listChallenges,
    updateChallenge,
  } as unknown as CatalogService);

  beforeEach(() => jest.clearAllMocks());

  it('delegates protocol create, list, retrieve and update', () => {
    const result = { id: 'protocol-1' };
    const input = { code: 'HPA-001', name: 'Hipertrofia' };
    createProtocol.mockReturnValue(result);
    listProtocols.mockReturnValue([result]);
    getProtocol.mockReturnValue(result);
    updateProtocol.mockReturnValue(result);

    expect(controller.create(input)).toBe(result);
    expect(createProtocol).toHaveBeenCalledWith(input);
    expect(controller.list()).toEqual([result]);
    expect(controller.getById('protocol-1')).toBe(result);
    expect(getProtocol).toHaveBeenCalledWith('protocol-1');
    expect(controller.update('protocol-1', { name: 'Atualizado' })).toBe(
      result,
    );
    expect(updateProtocol).toHaveBeenCalledWith('protocol-1', {
      name: 'Atualizado',
    });
  });

  it('converts challenge creation dates to Date instances', () => {
    const startsAt = '2026-12-01T00:00:00.000Z';
    const endsAt = '2026-12-30T00:00:00.000Z';
    const result = { id: 'challenge-1' };
    createChallenge.mockReturnValue(result);

    expect(
      controller.createChallenge('protocol-1', {
        name: 'Desafio',
        url: 'https://desafio.mfitpersonal.com.br/desafio/abc',
        startsAt,
        endsAt,
      }),
    ).toBe(result);

    expect(createChallenge).toHaveBeenCalledWith('protocol-1', {
      name: 'Desafio',
      url: 'https://desafio.mfitpersonal.com.br/desafio/abc',
      startsAt: new Date(startsAt),
      endsAt: new Date(endsAt),
    });
  });

  it('lists challenges for a protocol', () => {
    listChallenges.mockReturnValue([{ id: 'challenge-1' }]);

    expect(controller.listChallenges('protocol-1')).toEqual([
      { id: 'challenge-1' },
    ]);
    expect(listChallenges).toHaveBeenCalledWith('protocol-1');
  });

  it('preserves omitted and null challenge dates during partial updates', () => {
    updateChallenge.mockReturnValue({ id: 'challenge-1' });

    void controller.updateChallenge('protocol-1', 'challenge-1', {
      startsAt: null,
      endsAt: '2026-12-31T00:00:00.000Z',
    });

    expect(updateChallenge).toHaveBeenCalledWith('protocol-1', 'challenge-1', {
      startsAt: null,
      endsAt: new Date('2026-12-31T00:00:00.000Z'),
    });

    void controller.updateChallenge('protocol-1', 'challenge-1', {});
    expect(updateChallenge).toHaveBeenLastCalledWith(
      'protocol-1',
      'challenge-1',
      { startsAt: undefined, endsAt: undefined },
    );
  });
});

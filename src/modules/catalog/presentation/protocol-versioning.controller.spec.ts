import { ProtocolVersioningService } from '../application/protocol-versioning.service';
import { ProtocolVersioningController } from './protocol-versioning.controller';

describe('ProtocolVersioningController', () => {
  const listSeries = jest.fn();
  const createVersion = jest.fn();
  const reviewVersion = jest.fn();
  const publishVersion = jest.fn();
  const startClubTrack = jest.fn();
  const completeClubStage = jest.fn();
  const assignPremiumProtocol = jest.fn();
  const listCustomerAccess = jest.fn();
  const controller = new ProtocolVersioningController({
    listSeries,
    createVersion,
    reviewVersion,
    publishVersion,
    startClubTrack,
    completeClubStage,
    assignPremiumProtocol,
    listCustomerAccess,
  } as unknown as ProtocolVersioningService);

  beforeEach(() => jest.clearAllMocks());

  it('delegates series listing and version creation', () => {
    const series = [{ id: 'series-1' }];
    const input = {
      name: 'Versão 2',
      mfitAccessUrl: 'https://desafio.mfitpersonal.com.br/desafio/abc',
    };
    listSeries.mockReturnValue(series);
    createVersion.mockReturnValue({ id: 'version-2' });

    expect(controller.listSeries()).toBe(series);
    expect(controller.createVersion('series-1', input)).toEqual({
      id: 'version-2',
    });
    expect(createVersion).toHaveBeenCalledWith('series-1', input);
  });

  it('delegates version review and publication', () => {
    reviewVersion.mockReturnValue({ reviewStatus: 'APPROVED' });
    publishVersion.mockReturnValue({ status: 'PUBLISHED' });

    expect(
      controller.reviewVersion('version-1', {
        reviewStatus: 'APPROVED',
      } as never),
    ).toEqual({ reviewStatus: 'APPROVED' });
    expect(reviewVersion).toHaveBeenCalledWith('version-1', 'APPROVED');
    expect(controller.publishVersion('version-1')).toEqual({
      status: 'PUBLISHED',
    });
    expect(publishVersion).toHaveBeenCalledWith('version-1');
  });

  it('delegates Club track enrollment and stage completion', () => {
    startClubTrack.mockReturnValue({ id: 'access-1' });
    completeClubStage.mockReturnValue({ completed: true });

    expect(controller.startClubTrack('customer-1', 'HYPERTROPHY')).toEqual({
      id: 'access-1',
    });
    expect(startClubTrack).toHaveBeenCalledWith('customer-1', 'HYPERTROPHY');
    expect(controller.completeClubStage('access-1')).toEqual({
      completed: true,
    });
    expect(completeClubStage).toHaveBeenCalledWith('access-1');
  });

  it('delegates Premium assignment and customer access listing', () => {
    assignPremiumProtocol.mockReturnValue({ id: 'access-2' });
    listCustomerAccess.mockReturnValue([{ id: 'access-2' }]);

    expect(controller.assignPremiumProtocol('customer-1', 'version-1')).toEqual(
      { id: 'access-2' },
    );
    expect(assignPremiumProtocol).toHaveBeenCalledWith(
      'customer-1',
      'version-1',
    );
    expect(controller.listCustomerAccess('customer-1')).toEqual([
      { id: 'access-2' },
    ]);
    expect(listCustomerAccess).toHaveBeenCalledWith('customer-1');
  });
});

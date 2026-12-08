import { TrainingSplit } from './catalog.types';
import {
  createWeeklySplitSchedule,
  getProtocolClassification,
  ProtocolTechnicalLevel,
} from './protocol-classification';

describe('protocol classification catalog', () => {
  it('classifies all 16 reviewed protocols', () => {
    const codes = [
      'EMG-001',
      'EMG-002',
      'EMG-003',
      'HPA-001',
      'HPA-002',
      'HPA-003',
      'HPA-004',
      'HPA-005',
      'HPA-006',
      'HPA-007',
      'HPA-008',
      'HPA-009',
      'HPA-010',
      'HPA-011',
      'HPA-012',
      'CAS-001',
    ];
    expect(
      codes.every((code) => getProtocolClassification(code) !== null),
    ).toBe(true);
  });

  it.each([
    ['EMG-001', ProtocolTechnicalLevel.BEGINNER, TrainingSplit.ABC, 3],
    ['HPA-003', ProtocolTechnicalLevel.INTERMEDIATE, TrainingSplit.ABCDE, 5],
    ['HPA-007', ProtocolTechnicalLevel.ADVANCED, TrainingSplit.ABC, 3],
    ['HPA-009', ProtocolTechnicalLevel.ADVANCED, TrainingSplit.ABCDE, 5],
    ['CAS-001', ProtocolTechnicalLevel.INTERMEDIATE, TrainingSplit.ABCDE, 5],
  ])('returns the reviewed metadata for %s', (code, level, split, count) => {
    expect(getProtocolClassification(code)).toEqual({
      technicalLevel: level,
      trainingSplit: split,
      sessionCount: count,
    });
  });

  it('returns null for an unknown protocol code', () => {
    expect(getProtocolClassification('UNKNOWN')).toBeNull();
  });
});

describe('createWeeklySplitSchedule', () => {
  it('repeats an ABC cycle when weekly availability exceeds distinct sessions', () => {
    expect(createWeeklySplitSchedule(3, 6)).toEqual({
      trainingDays: 6,
      sessions: ['A', 'B', 'C', 'A', 'B', 'C'],
      nextSessionIndex: 0,
    });
  });

  it('continues an ABCD cycle over a five-day week', () => {
    expect(createWeeklySplitSchedule(4, 5)).toEqual({
      trainingDays: 5,
      sessions: ['A', 'B', 'C', 'D', 'A'],
      nextSessionIndex: 1,
    });
  });

  it('rejects invalid session counts and training days', () => {
    expect(() => createWeeklySplitSchedule(0, 3)).toThrow();
    expect(() => createWeeklySplitSchedule(1, 3)).toThrow();
    expect(() => createWeeklySplitSchedule(3, 1)).toThrow();
    expect(() => createWeeklySplitSchedule(3, 7)).toThrow();
  });
});

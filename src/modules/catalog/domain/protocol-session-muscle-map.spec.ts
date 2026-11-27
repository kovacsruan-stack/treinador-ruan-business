import { TrainingSplit } from './catalog.types';
import {
  getProtocolSessionMuscleMap,
  hasCompleteProtocolSessionMapping,
  PROTOCOL_SESSION_MUSCLE_MAPS,
} from './protocol-session-muscle-map';

describe('protocol session muscle mapping', () => {
  const expected: Record<string, { split: TrainingSplit; count: number }> = {
    'EMG-001': { split: TrainingSplit.ABC, count: 3 },
    'EMG-002': { split: TrainingSplit.ANTERIOR_POSTERIOR, count: 2 },
    'EMG-003': { split: TrainingSplit.FULL_BODY, count: 1 },
    'HPA-001': { split: TrainingSplit.ABC, count: 3 },
    'HPA-002': { split: TrainingSplit.ABCD, count: 4 },
    'HPA-003': { split: TrainingSplit.ABCDE, count: 5 },
    'HPA-004': { split: TrainingSplit.ANTERIOR_POSTERIOR, count: 2 },
    'HPA-005': { split: TrainingSplit.FULL_BODY, count: 1 },
    'HPA-006': { split: TrainingSplit.UPPER_LOWER, count: 2 },
    'HPA-007': { split: TrainingSplit.ABC, count: 3 },
    'HPA-008': { split: TrainingSplit.ABCD, count: 4 },
    'HPA-009': { split: TrainingSplit.ABCDE, count: 5 },
    'HPA-010': { split: TrainingSplit.ANTERIOR_POSTERIOR, count: 2 },
    'HPA-011': { split: TrainingSplit.FULL_BODY, count: 1 },
    'HPA-012': { split: TrainingSplit.UPPER_LOWER, count: 2 },
    'CAS-001': { split: TrainingSplit.ABCDE, count: 5 },
  };

  it('contains one source-backed mapping for each of the 16 source PDFs', () => {
    expect(PROTOCOL_SESSION_MUSCLE_MAPS).toHaveLength(16);
    for (const [code, metadata] of Object.entries(expected)) {
      const mapping = getProtocolSessionMuscleMap(code);
      expect(mapping).not.toBeNull();
      expect(mapping?.trainingSplit).toBe(metadata.split);
      expect(mapping?.sessions).toHaveLength(metadata.count);
      expect(
        mapping?.sessions.every((session) =>
          session.evidence.sourceUrl.startsWith(
            'https://secureupload.mfitpersonal.com.br/',
          ),
        ),
      ).toBe(true);
    }
  });

  it('approves the EMG and HPA source-backed session maps after review', () => {
    const approved: Record<string, number> = {
      'EMG-001': 3,
      'EMG-002': 2,
      'EMG-003': 1,
      'HPA-001': 3,
      'HPA-002': 4,
      'HPA-003': 5,
      'HPA-004': 2,
      'HPA-005': 1,
      'HPA-006': 2,
      'HPA-007': 3,
      'HPA-008': 4,
      'HPA-009': 5,
      'HPA-010': 2,
      'HPA-011': 1,
      'HPA-012': 2,
      'CAS-001': 5,
    };

    for (const [code, count] of Object.entries(approved)) {
      expect(hasCompleteProtocolSessionMapping(code, count)).toBe(true);
    }

    const emg001 = getProtocolSessionMuscleMap('EMG-001');
    expect(emg001?.sessions[0].secondaryGroups).toContain('CORE');
    expect(emg001?.sessions[1].secondaryGroups).toContain('CORE');

    const emg002 = getProtocolSessionMuscleMap('EMG-002');
    expect(emg002?.sessions[0].primaryGroups).not.toContain('CORE');
    expect(emg002?.sessions[0].secondaryGroups).toContain('CORE');
    expect(emg002?.sessions[1].secondaryGroups).toContain('CORE');

    const hpa003 = getProtocolSessionMuscleMap('HPA-003');
    expect(hpa003?.sessions[3].label).toBe('D - Ombro + Trapézio');
    expect(hpa003?.sessions[3].primaryGroups).toEqual([
      'SHOULDERS',
      'TRAPEZIUS',
    ]);
    expect(hpa003?.sessions[2].secondaryGroups).toContain('BICEPS');

    const hpa004 = getProtocolSessionMuscleMap('HPA-004');
    expect(hpa004?.sessions[0].primaryGroups).not.toContain('CORE');
    expect(hpa004?.sessions[0].secondaryGroups).toContain('CORE');
    expect(hpa004?.sessions[1].primaryGroups).toContain('TRAPEZIUS');
    expect(hpa004?.sessions[1].secondaryGroups).toContain('CORE');

    const hpa006 = getProtocolSessionMuscleMap('HPA-006');
    expect(hpa006?.sessions[0].primaryGroups).not.toContain('SHOULDERS');
    expect(hpa006?.sessions[1].secondaryGroups).toContain('GLUTES');

    const hpa008 = getProtocolSessionMuscleMap('HPA-008');
    expect(hpa008?.sessions[2].secondaryGroups).toContain('GLUTES');
    expect(hpa008?.sessions[3].primaryGroups).toContain('TRAPEZIUS');

    const hpa009 = getProtocolSessionMuscleMap('HPA-009');
    expect(hpa009?.sessions[4].primaryGroups).toEqual(['FULL_BODY']);

    const hpa010 = getProtocolSessionMuscleMap('HPA-010');
    expect(hpa010?.sessions[0].primaryGroups).not.toContain('CORE');
    expect(hpa010?.sessions[0].secondaryGroups).toContain('CORE');
    expect(hpa010?.sessions[1].secondaryGroups).toContain('CORE');

    const hpa012 = getProtocolSessionMuscleMap('HPA-012');
    expect(hpa012?.sessions[0].secondaryGroups).toContain('CORE');
    expect(hpa012?.sessions[1].secondaryGroups).toContain('CORE');
  });

  it('accepts all 16 source-backed session maps after review', () => {
    for (const [code, metadata] of Object.entries(expected)) {
      expect(hasCompleteProtocolSessionMapping(code, metadata.count)).toBe(
        true,
      );
    }
  });

  it('rejects incomplete or unknown protocol mappings', () => {
    expect(hasCompleteProtocolSessionMapping('UNKNOWN', 3)).toBe(false);
    expect(hasCompleteProtocolSessionMapping('EMG-001', 2)).toBe(false);
  });

  it('keeps source evidence attached to each session', () => {
    for (const protocol of PROTOCOL_SESSION_MUSCLE_MAPS) {
      for (const session of protocol.sessions) {
        expect(session.evidence.page).toBeGreaterThan(0);
        expect(session.evidence.basis).toBe('PDF_EXERCISE_INVENTORY');
        expect(session.reviewRequired).toBe(
          ![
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
          ].includes(protocol.protocolCode),
        );
      }
    }
  });
});

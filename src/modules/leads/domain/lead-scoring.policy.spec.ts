import { calculateLeadScore } from './lead-scoring.policy';
const complete = {
  goal: 'HYPERTROPHY',
  modality: 'PERSONAL',
  experience: 'INTERMEDIATE',
  frequency: '3x_WEEK',
  availability: 'EVENING',
  obstacle: 'TIME',
};
describe('calculateLeadScore', () => {
  it('scores explicit qualification completeness', () =>
    expect(
      calculateLeadScore({
        status: 'QUALIFIED',
        source: 'whatsapp',
        qualificationData: complete,
      }),
    ).toMatchObject({
      score: 100,
      band: 'READY',
      queue: 'READY',
      completedFields: 6,
      missingFields: [],
      policyVersion: 'qualification-completeness-v1',
    }));
  it('routes incomplete profiles to nurture', () =>
    expect(
      calculateLeadScore({
        status: 'NEW',
        source: 'whatsapp',
        qualificationData: { goal: 'HYPERTROPHY', modality: 'GYM' },
      }),
    ).toMatchObject({
      score: 33,
      band: 'IN_PROGRESS',
      queue: 'NURTURE',
      completedFields: 2,
      totalFields: 6,
    }));
  it('routes health/injury signals to human review regardless of score', () =>
    expect(
      calculateLeadScore({
        status: 'QUALIFIED',
        source: 'whatsapp',
        qualificationData: { ...complete, obstacle: 'HEALTH_REVIEW_REQUIRED' },
      }),
    ).toMatchObject({ band: 'REVIEW', queue: 'HUMAN_REVIEW', score: 100 }));
  it('does not treat consent or source as qualification', () =>
    expect(
      calculateLeadScore({
        status: 'NEW',
        source: 'landing_page',
        qualificationData: null,
      }),
    ).toMatchObject({ score: 0, band: 'UNQUALIFIED', queue: 'NURTURE' }));
  it('keeps converted leads out of prospecting queues', () =>
    expect(
      calculateLeadScore({
        status: 'CONVERTED',
        source: 'whatsapp',
        qualificationData: { goal: 'STRENGTH' },
      }),
    ).toMatchObject({ score: 100, band: 'READY', queue: 'READY' }));
  it('handles malformed qualification payloads safely', () => {
    const result = calculateLeadScore({
      status: 'NEW',
      source: 'whatsapp',
      qualificationData: ['bad'],
    });
    expect(result.score).toBe(0);
    expect(result.completedFields).toBe(0);
    expect(result.missingFields).toEqual([
      'goal',
      'modality',
      'experience',
      'frequency',
      'availability',
      'obstacle',
    ]);
  });
});

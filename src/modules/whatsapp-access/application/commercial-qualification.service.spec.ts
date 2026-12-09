import { CommercialQualificationService } from './commercial-qualification.service';

describe('CommercialQualificationService', () => {
  const service = new CommercialQualificationService();

  it('extracts explicit commercial answers and preserves previous answers', () => {
    const result = service.extract(
      'Quero ganhar massa, faço musculação e consigo treinar 3 vezes por semana.',
      { experience: 'INTERMEDIATE' },
    );
    expect(result.data).toMatchObject({
      goal: 'HYPERTROPHY',
      modality: 'GYM',
      experience: 'INTERMEDIATE',
      frequency: '3x_WEEK',
    });
    expect(result.completed).toBe(false);
  });

  it('recognizes frequency expressed as training days per week', () => {
    const result = service.extract('Consigo treinar 4 dias por semana.', null);
    expect(result.data.frequency).toBe('4x_WEEK');
  });

  it('does not infer weekly frequency from an ambiguous number of days', () => {
    const result = service.extract('Tenho 3 dias livres.', null);
    expect(result.data.frequency).toBeUndefined();
  });

  it('does not flag explicitly denied pain or injury as a health risk', () => {
    const result = service.extract('Não tenho nenhuma dor ou lesão.', null);
    expect(result.data.obstacle).toBeUndefined();
  });

  it('overrides a previous commercial obstacle when a health signal appears', () => {
    const result = service.extract('Comecei a sentir dor no joelho.', {
      obstacle: 'TIME',
    });
    expect(result.data.obstacle).toBe('HEALTH_REVIEW_REQUIRED');
  });

  it('does not capture a negated non-health obstacle', () => {
    const result = service.extract(
      'Não tenho dificuldade com orientação.',
      null,
    );
    expect(result.data.obstacle).toBeUndefined();
  });

  it('does not infer unknown answers', () => {
    const result = service.extract('Olá, gostaria de saber mais.', null);
    expect(result.data).toEqual({});
    expect(result.nextQuestionKey).toBe('goal');
  });

  it('completes only when every required field is explicit', () => {
    const result = service.extract(
      'Quero emagrecer, funcional, iniciante, 3 vezes por semana, à noite, tenho pouco tempo.',
      null,
    );
    expect(result.completed).toBe(true);
    expect(result.stage).toBe('READY');
    expect(result.nextQuestionKey).toBeNull();
  });

  it('does not capture a negated goal and recognizes the explicit alternative', () => {
    const result = service.extract(
      'Não quero emagrecer, quero hipertrofia.',
      null,
    );

    expect(result.data.goal).toBe('HYPERTROPHY');
  });

  it('does not capture a negated modality before an explicit alternative', () => {
    const result = service.extract(
      'Não quero academia, prefiro treinamento funcional.',
      null,
    );

    expect(result.data.modality).toBe('FUNCTIONAL');
  });

  it('maps availability to stable domain values', () => {
    const result = service.extract('Tenho disponibilidade à noite.', null);

    expect(result.data.availability).toBe('EVENING');
  });

  it('does not capture a negated experience level before an explicit alternative', () => {
    const result = service.extract('Não sou iniciante, treino há anos.', null);

    expect(result.data.experience).toBe('ADVANCED');
  });

  it('prioritizes health review when multiple obstacles are mentioned', () => {
    const result = service.extract(
      'Tenho pouco tempo e também dor no joelho.',
      null,
    );

    expect(result.data.obstacle).toBe('HEALTH_REVIEW_REQUIRED');
  });

  it('flags health-related obstacles for human review', () => {
    const result = service.extract('Tenho dor no joelho.', null);
    expect(result.data.obstacle).toBe('HEALTH_REVIEW_REQUIRED');
  });

  it.each([
    'Tenho tendinite no ombro.',
    'Estou me recuperando de uma cirurgia.',
    'Tenho hérnia de disco.',
    'Meu médico indicou restrição médica para exercícios.',
    'Sinto dormência na perna durante o treino.',
  ])('requires human review for the health signal: %s', (message) => {
    const result = service.extract(message, null);
    expect(result.data.obstacle).toBe('HEALTH_REVIEW_REQUIRED');
    expect(result.stage).toBe('REVIEW_REQUIRED');
    expect(result.completed).toBe(false);
  });

  it('does not flag an explicitly denied health condition', () => {
    const result = service.extract('Não tenho tendinite.', null);
    expect(result.data.obstacle).toBeUndefined();
  });

  it('does not route negated health lists to human review', () => {
    const result = service.extract('Não tenho nenhuma dor ou lesão.', null);
    expect(result.data.obstacle).toBeUndefined();
    expect(result.stage).not.toBe('REVIEW_REQUIRED');
  });

  it('still routes a positive health disclosure after a denial to human review', () => {
    const result = service.extract(
      'Não tenho dor, mas estou com tendinite no ombro.',
      null,
    );
    expect(result.data.obstacle).toBe('HEALTH_REVIEW_REQUIRED');
    expect(result.stage).toBe('REVIEW_REQUIRED');
  });

  it('does not mark a complete profile as commercially qualified when health review is required', () => {
    const result = service.extract(
      'Quero emagrecer, funcional, iniciante, 3 vezes por semana, à noite e tenho dor no joelho.',
      null,
    );

    expect(result.data).toMatchObject({
      goal: 'WEIGHT_LOSS',
      modality: 'FUNCTIONAL',
      experience: 'BEGINNER',
      frequency: '3x_WEEK',
      availability: 'EVENING',
      obstacle: 'HEALTH_REVIEW_REQUIRED',
    });
    expect(result.stage).toBe('REVIEW_REQUIRED');
    expect(result.completed).toBe(false);
  });
});

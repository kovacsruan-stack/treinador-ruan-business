import { hasPositiveHealthSignal } from './health-signal.policy';

describe('hasPositiveHealthSignal', () => {
  it.each([
    'nao tenho nenhuma dor ou lesao',
    'Não tenho diabetes nem asma.',
    'Não tenho hipertensão.',
    'sem historico de tendinite',
    'nao sinto dor nem tenho lesao',
    'Não tenho nenhuma dor ou lesão',
  ])('ignores explicitly denied health signals: %s', (message) => {
    expect(hasPositiveHealthSignal(message)).toBe(false);
  });

  it.each([
    'tenho dor no joelho',
    'nao tenho dor, mas sinto tendinite no ombro',
    'sem historico de lesao, porem estou com dormencia',
    'tenho pouco tempo e tambem dor no joelho',
    'nao tenho dor e lesao, mas estou com falta de ar',
    'Meu joelho dói quando agacho',
    'Estou com desconforto na coluna',
    'Sinto incômodo no ombro',
    'Tenho diabetes e preciso adaptar minha rotina de exercícios.',
    'Fui diagnosticado com asma.',
    'Tenho hipertensão e faço acompanhamento médico.',
    'Estou no pós-parto e amamentando.',
    'Tenho fibromialgia.',
  ])('detects a positive health signal: %s', (message) => {
    expect(hasPositiveHealthSignal(message)).toBe(true);
  });

  it('does not classify unrelated commercial messages as health signals', () => {
    expect(
      hasPositiveHealthSignal(
        'quero hipertrofia e consigo treinar 3 vezes por semana',
      ),
    ).toBe(false);
  });
});

const HEALTH_SIGNAL_PATTERNS = [
  /\b(dor(?:es)?|doi|doendo|doer|dolorido|dolorida|incomodo|desconforto|fisgada)\b/,
  /\b(machuquei|machucado|lesao|lesionado|tendinite|bursite|hernia|fratura|entorse|luxacao)\b/,
  /\b(inflamacao|inflamado|edema|inchaco|travamento|travou|limitacao de movimento|movimento limitado)\b/,
  /\b(cirurgia|pos operatorio|pos operatoria|recuperacao de cirurgia|restricao medica|contraindicacao|orientacao medica)\b/,
  /\b(tontura|desmaio|falta de ar|dor no peito|formigamento|dormencia)\b/,
  /\b(gravidez|gestante|pressao alta|problema cardiaco|cardiopatia|arritmia|medicacao|medicamento|tratamento medico)\b/,
  /\b(problema|desconforto|incomodo)\s+(?:no|na|em|com)\s+(?:joelho|ombro|coluna|quadril|punho|cotovelo|tornozelo|lombar|cervical)\b/,
  /\b(diabetes|diabetico|diabetica|asma|epilepsia|epileptico|epileptica|cancer|tumor|hipertensao|hipotensao|pressao arterial|avc|infarto|osteoporose|fibromialgia)\b/,
  /\b(doenca renal|doenca autoimune|pos parto|amamentando|lactante)\b/,
] as const;

const NEGATED_HEALTH_PREFIX =
  /(?:^|\b(?:mas|porem|contudo|e|ou|nem)\b)\s*(?:sem(?: historico de)?|nao (?:tenho|sinto|apresento|estou com|sofro de))\s*(?:nenhuma?\s+)?(?:(?:dor(?:es)?|doi|doendo|doer|dolorido|dolorida|incomodo|desconforto|fisgada|machuquei|machucado|lesao|lesionado|tendinite|bursite|hernia|fratura|entorse|luxacao|inflamacao|inflamado|edema|inchaco|travamento|travou|cirurgia|tontura|desmaio|falta de ar|formigamento|dormencia|gravidez|gestante|pressao alta|cardiopatia|arritmia|medicacao|medicamento|diabetes|diabetico|diabetica|asma|epilepsia|epileptico|epileptica|cancer|tumor|hipertensao|hipotensao|pressao arterial|avc|infarto|osteoporose|fibromialgia|doenca renal|doenca autoimune|pos parto|amamentando|lactante|limitacao de movimento|restricao medica|contraindicacao)\s*(?:ou|e|nem)\s*(?:(?:tenho|sinto|apresento|estou com|sofro de)\s*)?)*$/i;

/**
 * Normalizes accents at the policy boundary so every caller receives the
 * same classification, even when the input did not pass through a classifier.
 */
export function hasPositiveHealthSignal(message: string): boolean {
  const normalized = message
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR');

  for (const pattern of HEALTH_SIGNAL_PATTERNS) {
    const matcher = new RegExp(pattern.source, 'g');
    for (const match of normalized.matchAll(matcher)) {
      if (match.index === undefined) continue;
      const prefix = normalized.slice(
        Math.max(0, match.index - 100),
        match.index,
      );
      if (!NEGATED_HEALTH_PREFIX.test(prefix)) return true;
    }
  }

  return false;
}

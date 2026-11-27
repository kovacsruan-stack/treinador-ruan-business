import { Injectable } from '@nestjs/common';

export type QualificationField =
  | 'goal'
  | 'modality'
  | 'experience'
  | 'frequency'
  | 'availability'
  | 'obstacle';

export interface CommercialQualification {
  goal?: string;
  modality?: string;
  experience?: string;
  frequency?: string;
  availability?: string;
  obstacle?: string;
}

export interface QualificationResult {
  data: CommercialQualification;
  stage: 'DISCOVERY' | 'PROFILE' | 'SCHEDULING' | 'READY' | 'REVIEW_REQUIRED';
  nextQuestionKey: string | null;
  completed: boolean;
}

const FIELD_ORDER: QualificationField[] = [
  'goal',
  'modality',
  'experience',
  'frequency',
  'availability',
  'obstacle',
];

@Injectable()
export class CommercialQualificationService {
  extract(
    message: string,
    previous: CommercialQualification | null,
  ): QualificationResult {
    const data: CommercialQualification = { ...(previous ?? {}) };
    const normalized = this.normalize(message);
    this.captureGoal(normalized, data);
    this.captureModality(normalized, data);
    this.captureExperience(normalized, data);
    this.captureFrequency(normalized, data);
    this.captureAvailability(normalized, data);
    this.captureObstacle(normalized, data);
    const nextQuestionKey = FIELD_ORDER.find((field) => !data[field]) ?? null;
    const requiresHumanReview = data.obstacle === 'HEALTH_REVIEW_REQUIRED';

    return {
      data,
      stage: requiresHumanReview
        ? 'REVIEW_REQUIRED'
        : this.stageFor(nextQuestionKey),
      nextQuestionKey,
      completed: nextQuestionKey === null && !requiresHumanReview,
    };
  }

  private captureGoal(text: string, data: CommercialQualification): void {
    if (data.goal) return;
    const entries: Array<[RegExp, string]> = [
      [/\b(emagrecer|perder peso|perder gordura|secar)\b/, 'WEIGHT_LOSS'],
      [/\b(ganhar massa|hipertrofia|crescer|massa muscular)\b/, 'HYPERTROPHY'],
      [/\b(condicionamento|resistencia|folego|cardio)\b/, 'CONDITIONING'],
      [/\b(saude|qualidade de vida|bem estar)\b/, 'HEALTH'],
      [/\b(forca|fortalecer)\b/, 'STRENGTH'],
    ];
    data.goal = this.firstPositiveMatch(text, entries);
  }

  private captureModality(text: string, data: CommercialQualification): void {
    if (data.modality) return;
    const entries: Array<[RegExp, string]> = [
      [/\b(personal|individual|personal trainer)\b/, 'PERSONAL'],
      [/\b(funcional|circuito)\b/, 'FUNCTIONAL'],
      [/\b(musculacao|academia)\b/, 'GYM'],
      [/\b(online|consultoria)\b/, 'ONLINE'],
    ];
    data.modality = this.firstPositiveMatch(text, entries);
  }

  private captureExperience(text: string, data: CommercialQualification): void {
    if (data.experience) return;
    const entries: Array<[RegExp, string]> = [
      [/\b(iniciante|nunca treinei|comecando)\b/, 'BEGINNER'],
      [/\b(intermediario)\b/, 'INTERMEDIATE'],
      [/\b(avancado|treino ha anos)\b/, 'ADVANCED'],
    ];
    data.experience = this.firstPositiveMatch(text, entries);
  }

  private captureFrequency(text: string, data: CommercialQualification): void {
    if (data.frequency) return;
    const match = text.match(
      /\b([1-7])\s*(?:x\b|vezes?(?:\s+(?:por|na)\s+semana)?\b|dias?\s+(?:por|na)\s+semana\b)/,
    );
    if (match) data.frequency = match[1] + 'x_WEEK';
  }

  private captureAvailability(
    text: string,
    data: CommercialQualification,
  ): void {
    if (data.availability) return;
    const match = text.match(/\b(manha|tarde|noite|horario flexivel)\b/);
    if (!match) return;
    const values: Record<string, string> = {
      manha: 'MORNING',
      tarde: 'AFTERNOON',
      noite: 'EVENING',
      'horario flexivel': 'FLEXIBLE',
    };
    data.availability = values[match[1]];
  }

  private captureObstacle(text: string, data: CommercialQualification): void {
    const healthPattern = /\b(dor|lesao|machucado)\b/g;
    for (const match of text.matchAll(healthPattern)) {
      if (match.index === undefined) continue;
      const prefix = text.slice(Math.max(0, match.index - 48), match.index);
      const explicitlyDenied =
        /(?:\bsem(?: historico de)?|\bnao (?:tenho|sinto|apresento|estou com))\s*(?:nenhuma?\s+)?(?:(?:dor|lesao|machucado)\s+ou\s*)?$/i.test(
          prefix,
        );
      if (!explicitlyDenied) {
        // Health signals always override a previously captured commercial obstacle.
        data.obstacle = 'HEALTH_REVIEW_REQUIRED';
        return;
      }
    }

    if (data.obstacle === 'HEALTH_REVIEW_REQUIRED' || data.obstacle) return;
    const entries: Array<[RegExp, string]> = [
      [/\b(tempo|correria|rotina)\b/, 'TIME'],
      [/\b(motivacao|desanimo)\b/, 'MOTIVATION'],
      [
        /\b(dificuldade|nao sei|(?:preciso|quero|busco) de orientacao)\b/,
        'GUIDANCE',
      ],
    ];
    data.obstacle = this.firstPositiveMatch(text, entries);
  }

  private firstPositiveMatch(
    text: string,
    entries: Array<[RegExp, string]>,
  ): string | undefined {
    for (const [pattern, value] of entries) {
      const matcher = new RegExp(
        pattern.source,
        pattern.flags.replace('g', ''),
      );
      const match = matcher.exec(text);
      if (!match || match.index === undefined) continue;

      const prefix = text.slice(Math.max(0, match.index - 32), match.index);
      if (
        /(?:nao|nunca)\s+(?:(?:quero|busco|pretendo|desejo|sou|estou|tenho|sinto|preciso|enfrento|apresento)\s+)*$/.test(
          prefix,
        )
      ) {
        continue;
      }

      return value;
    }

    return undefined;
  }

  private stageFor(
    nextQuestionKey: string | null,
  ): QualificationResult['stage'] {
    if (!nextQuestionKey) return 'READY';
    if (['goal', 'modality'].includes(nextQuestionKey)) return 'DISCOVERY';
    if (['experience', 'frequency'].includes(nextQuestionKey)) return 'PROFILE';
    return 'SCHEDULING';
  }

  private normalize(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .slice(0, 4096);
  }
}

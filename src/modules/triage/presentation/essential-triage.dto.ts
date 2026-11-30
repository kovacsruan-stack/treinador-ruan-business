import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import {
  EssentialTrainingExperience,
  MAX_WEEKLY_TRAINING_DAYS,
  MIN_WEEKLY_TRAINING_DAYS,
} from '../domain/essential-triage.policy';
import {
  ProtocolObjective,
  TrainingLocation,
  TrainingSplit,
} from '../../catalog/domain/catalog.types';

export class SubmitEssentialTriageDto {
  @IsEnum(ProtocolObjective)
  objective!: ProtocolObjective;

  @IsEnum(TrainingLocation)
  trainingLocation!: TrainingLocation;

  @IsEnum(EssentialTrainingExperience)
  experience!: EssentialTrainingExperience;

  @IsInt()
  @Min(MIN_WEEKLY_TRAINING_DAYS)
  @Max(MAX_WEEKLY_TRAINING_DAYS)
  trainingDays!: number;

  @IsOptional()
  @IsEnum(TrainingSplit)
  preferredSplit?: TrainingSplit;
}

export class AssignEssentialProtocolDto {
  @IsString()
  @Matches(/^[A-Za-z0-9-]{3,60}$/)
  protocolCode!: string;
}

export class SubmitPublicEssentialTriageDto extends SubmitEssentialTriageDto {
  @IsString()
  @Length(40, 1024)
  @Matches(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/)
  token!: string;
}

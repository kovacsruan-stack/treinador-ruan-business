import {
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  ProtocolObjective,
  ProtocolReviewStatus,
  ProtocolStatus,
  PrescriptionProfile,
  TrainingLocation,
  TrainingMethod,
  TrainingSplit,
} from '../../domain/catalog.types';

export class CreateProtocolDto {
  @IsString()
  @Matches(/^[A-Za-z0-9][A-Za-z0-9_-]{2,59}$/)
  code!: string;

  @IsString()
  @Length(3, 160)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(2048)
  mfitAccessUrl?: string | null;

  @IsOptional()
  @IsEnum(ProtocolObjective)
  objective?: ProtocolObjective;

  @IsOptional()
  @IsEnum(TrainingLocation)
  trainingLocation?: TrainingLocation;

  @IsOptional()
  @IsEnum(TrainingSplit)
  trainingSplit?: TrainingSplit;

  @IsOptional()
  @IsEnum(TrainingMethod)
  trainingMethod?: TrainingMethod;

  @IsOptional()
  @IsEnum(PrescriptionProfile)
  prescriptionProfile?: PrescriptionProfile;

  @IsOptional()
  @IsEnum(ProtocolReviewStatus)
  reviewStatus?: ProtocolReviewStatus;
  @IsOptional()
  @IsEnum(ProtocolStatus)
  status?: ProtocolStatus;
}

export class UpdateProtocolDto {
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z0-9][A-Za-z0-9_-]{2,59}$/)
  code?: string;

  @IsOptional()
  @IsString()
  @Length(3, 160)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(2048)
  mfitAccessUrl?: string | null;

  @IsOptional()
  @IsEnum(ProtocolObjective)
  objective?: ProtocolObjective;

  @IsOptional()
  @IsEnum(TrainingLocation)
  trainingLocation?: TrainingLocation;

  @IsOptional()
  @IsEnum(TrainingSplit)
  trainingSplit?: TrainingSplit;

  @IsOptional()
  @IsEnum(TrainingMethod)
  trainingMethod?: TrainingMethod;

  @IsOptional()
  @IsEnum(PrescriptionProfile)
  prescriptionProfile?: PrescriptionProfile;

  @IsOptional()
  @IsEnum(ProtocolReviewStatus)
  reviewStatus?: ProtocolReviewStatus;
  @IsOptional()
  @IsEnum(ProtocolStatus)
  status?: ProtocolStatus;
}

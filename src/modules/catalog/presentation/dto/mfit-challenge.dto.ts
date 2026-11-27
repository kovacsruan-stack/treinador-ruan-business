import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  MaxLength,
} from 'class-validator';
import { MfitChallengeStatus } from '../../domain/catalog.types';

export class CreateMfitChallengeDto {
  @IsString()
  @Length(3, 160)
  name!: string;

  @IsString()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(2048)
  url!: string;

  @IsOptional()
  @IsEnum(MfitChallengeStatus)
  status?: MfitChallengeStatus;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  accessNotes?: string;

  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @IsOptional()
  @IsDateString()
  endsAt?: string;
}

export class UpdateMfitChallengeDto {
  @IsOptional()
  @IsString()
  @Length(3, 160)
  name?: string;

  @IsOptional()
  @IsString()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(2048)
  url?: string;

  @IsOptional()
  @IsEnum(MfitChallengeStatus)
  status?: MfitChallengeStatus;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  accessNotes?: string | null;

  @IsOptional()
  @IsDateString()
  startsAt?: string | null;

  @IsOptional()
  @IsDateString()
  endsAt?: string | null;
}

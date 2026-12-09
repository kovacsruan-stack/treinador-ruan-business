import {
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateWhatsAppConsentDto {
  @IsString()
  @MaxLength(255)
  @Matches(/^cs_(test|live)_[A-Za-z0-9]+$/)
  sessionId!: string;

  @IsBoolean()
  transactionalConsent!: boolean;

  @IsOptional()
  @IsBoolean()
  marketingConsent?: boolean;
}

import {
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateDirectCheckoutDto {
  @IsString()
  @Matches(/^TREINO-ESSENCIAL$/)
  productCode!: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z]{2}$/)
  countryCode?: string;

  @IsOptional()
  @IsBoolean()
  marketingTrackingConsent?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Matches(/^fb\.1\.\d{10,13}\.\d{1,20}$/)
  metaFbp?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Matches(/^fb\.1\.\d{10,13}\.[A-Za-z0-9_-]{1,200}$/)
  metaFbc?: string;
}

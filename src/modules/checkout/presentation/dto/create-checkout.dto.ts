import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateCheckoutDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name!: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;

  @IsString()
  @Matches(/^\+[1-9]\d{7,14}$/)
  phoneE164!: string;

  @IsOptional()
  @IsUUID(4)
  leadId?: string;

  @IsString()
  @Matches(/^[A-Z0-9_-]{3,60}$/)
  productCode!: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z]{2}$/)
  countryCode?: string;

  @IsBoolean()
  whatsappConsent!: boolean;

  @IsOptional()
  @IsBoolean()
  marketingConsent?: boolean;

  @IsOptional()
  @IsBoolean()
  applyUpgradeCoupon?: boolean;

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

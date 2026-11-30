import {
  IsEnum,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  BillingInterval,
  ProductBillingType,
  ProductStatus,
} from '../../domain/catalog.types';

export class CreateProductDto {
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

  @IsString()
  @Matches(/^\d{1,10}(\.\d{1,2})?$/)
  price!: string;

  @IsOptional()
  @IsEnum(ProductBillingType)
  billingType?: ProductBillingType;

  @IsOptional()
  @IsEnum(BillingInterval)
  billingInterval?: BillingInterval | null;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;
}

export class UpdateProductDto {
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
  @IsString()
  @Matches(/^\d{1,10}(\.\d{1,2})?$/)
  price?: string;

  @IsOptional()
  @IsEnum(ProductBillingType)
  billingType?: ProductBillingType;

  @IsOptional()
  @IsEnum(BillingInterval)
  billingInterval?: BillingInterval | null;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;
}

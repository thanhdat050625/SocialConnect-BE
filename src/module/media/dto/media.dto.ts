import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';

export class MediaRequestDto {
  @IsString()
  @IsNotEmpty({ message: 'public_id khong duoc de trong' })
  public_id: string;

  @IsString()
  @IsOptional()
  secure_url?: string;

  // Frontend currently sends "url". Keep alias for backward compatibility.
  @IsString()
  @IsOptional()
  url?: string;

  @IsString()
  @IsNotEmpty({ message: 'resource_type khong duoc de trong' })
  resource_type: string;

  @IsString()
  @IsOptional()
  format?: string;

  @IsNumber()
  @IsOptional()
  width?: number;

  @IsNumber()
  @IsOptional()
  height?: number;

  @IsNumber()
  @IsOptional()
  bytes?: number;

  @IsNumber()
  @IsOptional()
  duration?: number;

  @IsBoolean()
  @IsOptional()
  is_audio?: boolean;
}

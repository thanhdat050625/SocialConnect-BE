import { IsArray, IsEnum, IsOptional, IsString } from 'class-validator';
import { EMessageType } from '../../../core/entities/enum.entity';

export class SendMessageDto {
  @IsString()
  conversationId: string;

  @IsOptional()
  @IsString()
  text?: string;

  @IsOptional()
  @IsEnum(EMessageType)
  type?: EMessageType;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  mediaPublicIds?: string[];

  @IsOptional()
  @IsString()
  replyToMessageId?: string;

  @IsString()
  temporaryId?: string;
}

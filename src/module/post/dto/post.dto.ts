import { IsArray, IsOptional, IsString } from 'class-validator';

export class CreatePostDto {
  @IsOptional()
  userId: string;

  @IsString()
  @IsOptional()
  content?: string;

  @IsOptional()
  @IsString()
  type?: string;

  @IsOptional()
  @IsString()
  visibility?: string;

  @IsOptional()
  @IsArray()
  mediaPublicIds?: string[];

  @IsOptional()
  @IsString()
  mediaId?: string;
}

export class PostResponseDto {
  id: string;
  userId: string;
  displayName: string;
  userAvatar: string;
  content: string;
  type: string;
  kind: string;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  shareCount: number;
  cdnUrl: string;
}

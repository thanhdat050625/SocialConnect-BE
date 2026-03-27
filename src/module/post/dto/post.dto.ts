import { Transform } from 'class-transformer';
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
  @IsString({ each: true })
  @Transform(({ value }) => {
    if (Array.isArray(value)) return value;
    if (typeof value === 'string' && value.trim()) return [value.trim()];
    return [];
  })
  mediaPublicIds?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @Transform(({ value }) => {
    if (Array.isArray(value)) return value;
    if (typeof value === 'string' && value.trim()) return [value.trim()];
    return [];
  })
  mediaId?: string[];
}

export class PostResponseDto {
  id: string;
  originalPostId?: string | null;
  originalPost?: OriginalPostPreviewDto | null;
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
  isHiddenByAdmin: boolean;
  media: PostMediaResponseDto[];
  mediaUrls: string[];
}

export class PostMediaResponseDto {
  cdnUrl: string;
  kind: string;
}

export class OriginalPostPreviewDto {
  id: string;
  userId: string;
  displayName: string;
  userAvatar: string;
  content: string;
  kind: string;
  cdnUrl: string;
  media: PostMediaResponseDto[];
  mediaUrls: string[];
  createdAt: string;
}

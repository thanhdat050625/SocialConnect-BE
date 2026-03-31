import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export enum SearchScope {
  ALL = 'ALL',
  USER = 'USER',
  POST = 'POST',
}

export class SearchRequestDto {
  @IsString()
  @IsNotEmpty()
  keyword: string;

  @IsOptional()
  @IsEnum(SearchScope)
  scope?: SearchScope;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  limitUsers?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  limitPosts?: number;
}

export class SearchUserItemDto {
  id: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  isFriend: boolean;
  friendshipStatus: 'NONE' | 'FRIEND' | 'REQUEST_SENT' | 'REQUEST_RECEIVED';
}

export class SearchPostItemDto {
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

export class SearchResponseDto {
  keyword: string;
  users: SearchUserItemDto[];
  posts: SearchPostItemDto[];
  totalUsers: number;
  totalPosts: number;
}

import { IsNotEmpty, IsString, IsEnum, IsArray, IsOptional } from "class-validator";
import { EPostVisibility, EPostType } from "src/core/entities/enum.entity";

export class CreatePostDto {
    @IsNotEmpty()
    userId: string;

    @IsString()
    @IsOptional()
    content?: string;

    @IsNotEmpty()
    @IsEnum(EPostType)
    type: EPostType;

    @IsEnum(EPostVisibility)
    visibility: EPostVisibility;

    @IsOptional()
    @IsArray()
    mediaPublicIds?: string[];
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
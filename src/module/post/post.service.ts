import { HttpStatus, Injectable, Logger } from "@nestjs/common";
import { MediaService } from "../media/media.service";
import { CreatePostDto, PostResponseDto } from "src/core/dtos/post.dto";
import { ApiResponse } from "src/core/dtos/ApiResponse.dto";
import { CustomException } from "src/core/exceptions/custom.exception";
import { In, Repository } from "typeorm";
import { PostEntity } from "src/core/entities/post";
import { PostAttachmentEntity } from "src/core/entities/post-attachment";
import { MediaObjectEntity } from "src/core/entities/media-object";
import { InjectRepository } from "@nestjs/typeorm";

@Injectable()
export class PostService {
    private readonly logger = new Logger(PostService.name);

    constructor (
        private readonly mediaService: MediaService,
        @InjectRepository(PostEntity)
        private postRepository: Repository<PostEntity>,
        @InjectRepository(PostAttachmentEntity)
        private postAttachmentRepository: Repository<PostAttachmentEntity>,
        @InjectRepository(MediaObjectEntity)
        private mediaObjectRepository: Repository<MediaObjectEntity>,
    ){}


    async createPost(dto: CreatePostDto) {
        try {
            // Implementation for creating a post
            const newPost = this.postRepository.create({
                content: dto.content,
                type: dto.type,
                visibility: dto.visibility,
                author: { id: dto.userId }
            });

            // Save the post to the database
            const savedPost = await this.postRepository.save(newPost);

            // Attach media if provided
            if (dto.mediaPublicIds && dto.mediaPublicIds.length > 0) {
                const mediaObjects = await this.mediaObjectRepository.findBy({
                    publicId: In(dto.mediaPublicIds),
                });
                const attachments = mediaObjects.map((media, index) =>
                    this.postAttachmentRepository.create({
                        post: savedPost,
                        media: media,
                        sortOrder: index,
                    })
                );
                await this.postAttachmentRepository.save(attachments);
            }

        
            const fullPost = await this.postRepository.findOne({
                where: { id: savedPost.id },
                relations: ['author', 'attachments', 'attachments.media'],
            });

            if (!fullPost) {
                throw new CustomException(HttpStatus.NOT_FOUND, 'POST_NOT_FOUND', 'Post not found after creation');
            }

            // Map sang PostResponseDto
            const firstMedia = fullPost.attachments?.[0]?.media;
            const response: PostResponseDto = {
                id: fullPost.id,
                userId: fullPost.author.id,
                displayName: fullPost.author.displayName,
                userAvatar: fullPost.author.avatarUrl ?? '',
                content: fullPost.content,
                type: fullPost.type,
                kind: firstMedia?.resourceType ?? 'TEXT',
                createdAt: fullPost.createdAt.toISOString(),
                likeCount: fullPost.likeCount,
                commentCount: fullPost.commentCount,
                shareCount: fullPost.shareCount,
                cdnUrl: firstMedia?.secureUrl ?? '',
            };

            return new ApiResponse(true, 'Post created successfully', response);

        } catch (error) {
            this.logger.error('CREATE_POST_FAILED', error);
            throw new CustomException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                'CREATE_POST_FAILED',
                'Failed to create post'
            );
        }
    }


    async getPostById(postId: string): Promise<PostResponseDto> {
        try {
            const post = await this.postRepository.findOne({
                where: { id: postId },
                relations: ['author', 'attachments', 'attachments.media'],
            });

            if (!post) {
                throw new CustomException(HttpStatus.NOT_FOUND, 'POST_NOT_FOUND', 'Post not found');
            }

            // Map sang PostResponseDto
            const firstMedia = post.attachments?.[0]?.media;
            const response: PostResponseDto = {
                id: post.id,
                userId: post.author.id,
                displayName: post.author.displayName,
                userAvatar: post.author.avatarUrl ?? '',
                content: post.content,
                type: post.type,
                kind: firstMedia?.resourceType ?? 'TEXT',
                createdAt: post.createdAt.toISOString(),
                likeCount: post.likeCount,
                commentCount: post.commentCount,
                shareCount: post.shareCount,
                cdnUrl: firstMedia?.secureUrl ?? '',
            };

            return response;
        }
        catch (error) {
            this.logger.error('GET_POST_FAILED', error);
            throw new CustomException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                'GET_POST_FAILED',
                'Failed to retrieve post'
            );
        }
    };


    async getPostsByUserId(userId: string): Promise<PostResponseDto[]> {
        try{
            const posts = await this.postRepository.find({
                where: { author: { id: userId } },
                relations: ['author', 'attachments', 'attachments.media'],
            });

            const response: PostResponseDto[] = posts.map(post => {
                const firstMedia = post.attachments?.[0]?.media;
                return {
                    id: post.id,
                    userId: post.author.id,
                    displayName: post.author.displayName,
                    userAvatar: post.author.avatarUrl ?? '',
                    content: post.content,
                    type: post.type,
                    kind: firstMedia?.resourceType ?? 'TEXT',
                    createdAt: post.createdAt.toISOString(),
                    likeCount: post.likeCount,
                    commentCount: post.commentCount,
                    shareCount: post.shareCount,
                    cdnUrl: firstMedia?.secureUrl ?? '',
                };
            });
            return response;
        }
        catch (error) {
            this.logger.error('GET_POSTS_BY_USER_ID_FAILED', error);
            throw new CustomException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                'GET_POSTS_BY_USER_ID_FAILED',
                'Failed to retrieve posts'
            );
        }
    }
}

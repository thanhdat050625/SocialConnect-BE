import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ApiResponse } from '../../core/dto/api-response.dto';
import { CreatePostDto, PostResponseDto } from './dto/post.dto';
import { MediaObjectEntity } from '../../core/entities/media-object.entity';
import { PostAttachmentEntity } from '../../core/entities/post-attachment.entity';
import { PostEntity } from '../../core/entities/post.entity';
import { CustomException } from '../../core/exceptions/custom.exception';

@Injectable()
export class PostService {
  private readonly logger = new Logger(PostService.name);

  constructor(
    @InjectRepository(PostEntity)
    private readonly postRepository: Repository<PostEntity>,
    @InjectRepository(PostAttachmentEntity)
    private readonly postAttachmentRepository: Repository<PostAttachmentEntity>,
    @InjectRepository(MediaObjectEntity)
    private readonly mediaObjectRepository: Repository<MediaObjectEntity>,
  ) {}

  async createPost(dto: CreatePostDto) {
    try {
      const newPost = this.postRepository.create({
        content: dto.content,
        type: dto.type,
        visibility: dto.visibility,
        author: { id: dto.userId },
      });

      const savedPost = await this.postRepository.save(newPost);

      if (dto.mediaPublicIds && dto.mediaPublicIds.length > 0) {
        const mediaObjects = await this.mediaObjectRepository.findBy({
          publicId: In(dto.mediaPublicIds),
        });
        const attachments = mediaObjects.map((media, index) =>
          this.postAttachmentRepository.create({
            post: savedPost,
            media,
            sortOrder: index,
          }),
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
        'Failed to create post',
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
    } catch (error) {
      this.logger.error('GET_POST_FAILED', error);
      throw new CustomException(
        HttpStatus.INTERNAL_SERVER_ERROR,
        'GET_POST_FAILED',
        'Failed to retrieve post',
      );
    }
  }

  async getPostsByUserId(userId: string): Promise<PostResponseDto[]> {
    try {
      const posts = await this.postRepository.find({
        where: { author: { id: userId } },
        relations: ['author', 'attachments', 'attachments.media'],
      });

      return posts.map(post => {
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
    } catch (error) {
      this.logger.error('GET_POSTS_BY_USER_ID_FAILED', error);
      throw new CustomException(
        HttpStatus.INTERNAL_SERVER_ERROR,
        'GET_POSTS_BY_USER_ID_FAILED',
        'Failed to retrieve posts',
      );
    }
  }
}

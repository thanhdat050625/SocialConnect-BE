import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, SelectQueryBuilder } from 'typeorm';
import { EPostType, EPostVisibility } from '../../core/entities/enum.entity';
import { MediaObjectEntity } from '../../core/entities/media-object.entity';
import { PostAttachmentEntity } from '../../core/entities/post-attachment.entity';
import { PostCommentEntity } from '../../core/entities/post-comment.entity';
import { PostEntity } from '../../core/entities/post.entity';
import { CustomException } from '../../core/exceptions/custom.exception';
import { CommentResponseDto } from './dto/comment.dto';
import { CreatePostDto, PostResponseDto } from './dto/post.dto';

@Injectable()
export class PostService {
  private readonly logger = new Logger(PostService.name);

  constructor(
    @InjectRepository(PostEntity)
    private readonly postRepository: Repository<PostEntity>,
    @InjectRepository(PostAttachmentEntity)
    private readonly postAttachmentRepository: Repository<PostAttachmentEntity>,
    @InjectRepository(PostCommentEntity)
    private readonly postCommentRepository: Repository<PostCommentEntity>,
    @InjectRepository(MediaObjectEntity)
    private readonly mediaObjectRepository: Repository<MediaObjectEntity>,
  ) {}

  async createPost(dto: CreatePostDto, jwtUserId?: string) {
    try {
      const authorId = jwtUserId ?? dto.userId;
      if (!authorId) {
        throw new CustomException(HttpStatus.UNAUTHORIZED, 'UNAUTHORIZED', 'Unauthorized');
      }

      const mediaPublicIds = [
        ...(dto.mediaPublicIds ?? []),
        ...(dto.mediaId ? [dto.mediaId] : []),
      ];
      const content = dto.content?.trim() ?? '';
      if (!content && mediaPublicIds.length === 0) {
        throw new CustomException(
          HttpStatus.BAD_REQUEST,
          'POST_CONTENT_REQUIRED',
          'Post content is required',
        );
      }

      const newPost = this.postRepository.create({
        content,
        type: this.toPostType(dto.type),
        visibility: this.toPostVisibility(dto.visibility),
        author: { id: authorId },
      });
      const savedPost = await this.postRepository.save(newPost);

      if (mediaPublicIds.length) {
        const mediaObjects = await this.mediaObjectRepository.findBy({
          publicId: In(mediaPublicIds),
        });
        if (mediaObjects.length === 0) {
          throw new CustomException(HttpStatus.BAD_REQUEST, 'MEDIA_NOT_FOUND', 'Media not found');
        }

        const mediaByPublicId = new Map(mediaObjects.map(media => [media.publicId, media]));
        const orderedMedia = mediaPublicIds
          .map(publicId => mediaByPublicId.get(publicId))
          .filter((media): media is MediaObjectEntity => Boolean(media));

        const attachments = orderedMedia.map((media, index) =>
          this.postAttachmentRepository.create({
            post: savedPost,
            media,
            sortOrder: index,
          }),
        );
        await this.postAttachmentRepository.save(attachments);
      }

      return { postId: savedPost.id };
    } catch (error) {
      this.rethrowOrWrap(error, 'CREATE_POST_FAILED', 'Failed to create post');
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

      return this.toPostResponse(post);
    } catch (error) {
      this.rethrowOrWrap(error, 'GET_POST_FAILED', 'Failed to retrieve post');
    }
  }

  async getNewsFeed(after?: string, limit?: number): Promise<PostResponseDto[]> {
    try {
      const queryBuilder = this.createBasePostQuery().take(this.normalizeLimit(limit));
      await this.applyAfterCursor(queryBuilder, after);
      const posts = await queryBuilder.getMany();
      return posts.map(post => this.toPostResponse(post));
    } catch (error) {
      this.rethrowOrWrap(error, 'GET_NEWS_FEED_FAILED', 'Failed to retrieve news feed');
    }
  }

  async getPostsByUserId(userId: string, after?: string, limit?: number): Promise<PostResponseDto[]> {
    try {
      const queryBuilder = this.createBasePostQuery()
        .where('author.id = :userId', { userId })
        .take(this.normalizeLimit(limit));

      await this.applyAfterCursor(queryBuilder, after);
      const posts = await queryBuilder.getMany();
      return posts.map(post => this.toPostResponse(post));
    } catch (error) {
      this.rethrowOrWrap(error, 'GET_POSTS_BY_USER_ID_FAILED', 'Failed to retrieve posts');
    }
  }

  async getPostComments(postId: string): Promise<CommentResponseDto[]> {
    try {
      const comments = await this.postCommentRepository.find({
        where: { post: { id: postId } },
        relations: ['post', 'user'],
        order: { createdAt: 'DESC', id: 'DESC' },
      });

      return comments.map(comment => ({
        id: String(comment.id),
        postId: comment.post.id,
        userId: comment.user.id,
        displayName: comment.user.displayName?.trim() || comment.user.username,
        avatarUrl: comment.user.avatarUrl ?? '',
        content: comment.content ?? '',
        createdAt: comment.createdAt?.toISOString?.() ?? new Date().toISOString(),
        likeCount: 0,
      }));
    } catch (error) {
      this.rethrowOrWrap(error, 'GET_POST_COMMENTS_FAILED', 'Failed to retrieve comments');
    }
  }

  private createBasePostQuery(): SelectQueryBuilder<PostEntity> {
    return this.postRepository
      .createQueryBuilder('post')
      .leftJoinAndSelect('post.author', 'author')
      .leftJoinAndSelect('post.attachments', 'attachments')
      .leftJoinAndSelect('attachments.media', 'media')
      .orderBy('post.createdAt', 'DESC')
      .addOrderBy('post.id', 'DESC');
  }

  private async applyAfterCursor(
    queryBuilder: SelectQueryBuilder<PostEntity>,
    after?: string,
  ): Promise<void> {
    if (!after) {
      return;
    }

    const cursorPost = await this.postRepository.findOne({
      where: { id: after },
      select: ['id', 'createdAt'],
    });

    if (!cursorPost) {
      return;
    }

    queryBuilder.andWhere('post.createdAt < :cursorCreatedAt', {
      cursorCreatedAt: cursorPost.createdAt,
    });
  }

  private normalizeLimit(limit?: number): number {
    if (!limit || Number.isNaN(limit)) {
      return 10;
    }
    return Math.min(Math.max(limit, 1), 50);
  }

  private toPostType(rawType?: string): EPostType {
    if (!rawType) {
      return EPostType.REGULAR;
    }

    const normalized = rawType.trim().toUpperCase();
    if (normalized === EPostType.SHARED) {
      return EPostType.SHARED;
    }
    if (normalized === EPostType.REGULAR) {
      return EPostType.REGULAR;
    }

    return EPostType.REGULAR;
  }

  private toPostVisibility(rawVisibility?: string): EPostVisibility {
    if (!rawVisibility) {
      return EPostVisibility.PUBLIC;
    }

    const normalized = this.normalizeText(rawVisibility);

    if (normalized.includes('ban be') || normalized.includes('friend')) {
      return EPostVisibility.FRIENDS;
    }
    if (normalized.includes('rieng tu') || normalized.includes('private')) {
      return EPostVisibility.PRIVATE;
    }
    if (
      normalized.includes('cong khai') ||
      normalized.includes('public') ||
      normalized === EPostVisibility.PUBLIC.toLowerCase()
    ) {
      return EPostVisibility.PUBLIC;
    }

    return EPostVisibility.PUBLIC;
  }

  private normalizeText(input: string): string {
    return input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
  }

  private toPostResponse(post: PostEntity): PostResponseDto {
    const firstMedia = [...(post.attachments ?? [])].sort((a, b) => a.sortOrder - b.sortOrder)[0]?.media;
    const mediaKind = firstMedia?.resourceType?.toUpperCase() ?? 'TEXT';
    return {
      id: post.id,
      userId: post.author.id,
      displayName: post.author.displayName,
      userAvatar: post.author.avatarUrl ?? '',
      content: post.content,
      type: post.type,
      kind: mediaKind,
      createdAt: post.createdAt.toISOString(),
      likeCount: post.likeCount,
      commentCount: post.commentCount,
      shareCount: post.shareCount,
      cdnUrl: firstMedia?.secureUrl ?? '',
    };
  }

  private rethrowOrWrap(error: unknown, code: string, message: string): never {
    if (error instanceof CustomException) {
      throw error;
    }

    const stack = error instanceof Error ? error.stack : String(error);
    this.logger.error(code, stack);
    throw new CustomException(HttpStatus.INTERNAL_SERVER_ERROR, code, message);
  }
}
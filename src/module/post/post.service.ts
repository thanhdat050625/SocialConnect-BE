import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, SelectQueryBuilder } from 'typeorm';
import {
  EFriendshipStatus,
  EMediaType,
  EPostType,
  EPostVisibility,
} from '../../core/entities/enum.entity';
import { FriendEntity } from '../../core/entities/friend.entity';
import { MediaObjectEntity } from '../../core/entities/media-object.entity';
import { PostAttachmentEntity } from '../../core/entities/post-attachment.entity';
import { PostCommentAttachmentEntity } from '../../core/entities/post-comment-attachment.entity';
import { PostCommentEntity } from '../../core/entities/post-comment.entity';
import { PostLikeEntity } from '../../core/entities/post-like.entity';
import { PostSaveEntity } from '../../core/entities/post-save.entity';
import { PostEntity } from '../../core/entities/post.entity';
import { CustomException } from '../../core/exceptions/custom.exception';
import {
  CommentMediaResponseDto,
  CommentResponseDto,
} from './dto/comment.dto';
import { CreateCommentDto } from './dto/create-comment.dto';
import {
  CreatePostDto,
  OriginalPostPreviewDto,
  PostMediaResponseDto,
  PostResponseDto,
  SharePostDto,
  UpdatePostDto,
} from './dto/post.dto';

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
    @InjectRepository(PostCommentAttachmentEntity)
    private readonly postCommentAttachmentRepository: Repository<PostCommentAttachmentEntity>,
    @InjectRepository(PostLikeEntity)
    private readonly postLikeRepository: Repository<PostLikeEntity>,
    @InjectRepository(PostSaveEntity)
    private readonly postSaveRepository: Repository<PostSaveEntity>,
    @InjectRepository(MediaObjectEntity)
    private readonly mediaObjectRepository: Repository<MediaObjectEntity>,
    @InjectRepository(FriendEntity)
    private readonly friendRepository: Repository<FriendEntity>,
  ) {}

  async createPost(dto: CreatePostDto, jwtUserId?: string) {
    try {
      const authorId = jwtUserId ?? dto.userId;
      if (!authorId) {
        throw new CustomException(
          HttpStatus.UNAUTHORIZED,
          'UNAUTHORIZED',
          'Unauthorized',
        );
      }

      const mediaPublicIds = [
        ...(dto.mediaPublicIds ?? []),
        ...(dto.mediaId ?? []),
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
          throw new CustomException(
            HttpStatus.BAD_REQUEST,
            'MEDIA_NOT_FOUND',
            'Media not found',
          );
        }

        const mediaByPublicId = new Map(
          mediaObjects.map((media) => [media.publicId, media]),
        );
        const orderedMedia = mediaPublicIds
          .map((publicId) => mediaByPublicId.get(publicId))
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

  async getPostById(postId: string, viewerUserId?: string): Promise<PostResponseDto> {
    try {
      const post = await this.postRepository.findOne({
        where: { id: postId },
        relations: ['author', 'attachments', 'attachments.media'],
      });
      if (!post || post.author?.isBlock || post.isHiddenByAdmin) {
        throw new CustomException(HttpStatus.NOT_FOUND, 'POST_NOT_FOUND', 'Post not found');
      }
      await this.assertPostVisibleToViewer(post, viewerUserId);

      const originalPostsMap = await this.loadOriginalPosts([post], viewerUserId);
      const likedPostIds = await this.resolveLikedPostIds([post], viewerUserId);
      return this.toPostResponse(
        post,
        false,
        originalPostsMap,
        likedPostIds.has(post.id),
      );
    } catch (error) {
      this.rethrowOrWrap(error, 'GET_POST_FAILED', 'Failed to retrieve post');
    }
  }

  async getNewsFeed(
    after?: string,
    limit?: number,
    includeHiddenForAdmin = false,
    viewerUserId?: string,
  ): Promise<PostResponseDto[]> {
    try {
      const queryBuilder = this.createBasePostQuery({
        includeHiddenByAdmin: includeHiddenForAdmin,
        includeBlockedAuthors: includeHiddenForAdmin,
        viewerUserId,
        skipVisibilityFilter: includeHiddenForAdmin,
      }).take(this.normalizeLimit(limit));
      await this.applyAfterCursor(queryBuilder, after);
      const posts = await queryBuilder.getMany();
      const originalPostsMap = await this.loadOriginalPosts(posts, viewerUserId);
      const likedPostIds = await this.resolveLikedPostIds(posts, viewerUserId);
      return posts.map((post) =>
        this.toPostResponse(
          post,
          false,
          originalPostsMap,
          likedPostIds.has(post.id),
        ),
      );
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'GET_NEWS_FEED_FAILED',
        'Failed to retrieve news feed',
      );
    }
  }

  async getPostsByUserId(
    userId: string,
    after?: string,
    limit?: number,
    includeHiddenForAdmin = false,
    viewerUserId?: string,
  ): Promise<PostResponseDto[]> {
    try {
      const queryBuilder = this.createBasePostQuery({
        includeHiddenByAdmin: includeHiddenForAdmin,
        includeBlockedAuthors: includeHiddenForAdmin,
        viewerUserId,
        skipVisibilityFilter: includeHiddenForAdmin,
      })
        .andWhere('author.id = :userId', { userId })
        .take(this.normalizeLimit(limit));

      await this.applyAfterCursor(queryBuilder, after);
      const posts = await queryBuilder.getMany();
      const originalPostsMap = await this.loadOriginalPosts(posts, viewerUserId);
      const likedPostIds = await this.resolveLikedPostIds(posts, viewerUserId);
      return posts.map((post) =>
        this.toPostResponse(
          post,
          false,
          originalPostsMap,
          likedPostIds.has(post.id),
        ),
      );
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'GET_POSTS_BY_USER_ID_FAILED',
        'Failed to retrieve posts',
      );
    }
  }

  async getSavedPosts(
    userId: string,
    after?: string,
    limit?: number,
  ): Promise<PostResponseDto[]> {
    try {
      if (!userId) {
        throw new CustomException(
          HttpStatus.UNAUTHORIZED,
          'UNAUTHORIZED',
          'Unauthorized',
        );
      }

      const queryBuilder = this.createBasePostQuery({
        viewerUserId: userId,
      })
        .innerJoin('post.saves', 'save')
        .andWhere('save.userId = :userId', { userId })
        .take(this.normalizeLimit(limit));

      await this.applyAfterCursor(queryBuilder, after);
      const posts = await queryBuilder.getMany();
      const originalPostsMap = await this.loadOriginalPosts(posts, userId);
      const likedPostIds = await this.resolveLikedPostIds(posts, userId);
      return posts.map((post) =>
        this.toPostResponse(
          post,
          false,
          originalPostsMap,
          likedPostIds.has(post.id),
        ),
      );
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'GET_SAVED_POSTS_FAILED',
        'Failed to retrieve saved posts',
      );
    }
  }

  async getPostComments(
    postId: string,
    page?: number,
    size?: number,
    viewerUserId?: string,
  ): Promise<CommentResponseDto[]> {
    try {
      const targetPost = await this.postRepository.findOne({
        where: { id: postId },
        relations: ['author'],
      });
      if (!targetPost || targetPost.author?.isBlock || targetPost.isHiddenByAdmin) {
        throw new CustomException(HttpStatus.NOT_FOUND, 'POST_NOT_FOUND', 'Post not found');
      }
      await this.assertPostVisibleToViewer(targetPost, viewerUserId);

      const normalizedPage = Math.max(0, page ?? 0);
      const normalizedSize = Math.min(Math.max(size ?? 20, 1), 50);

      const comments = await this.postCommentRepository.find({
        where: { post: { id: postId } },
        relations: [
          'post',
          'user',
          'parentComment',
          'media',
          'attachments',
          'attachments.media',
        ],
        order: { createdAt: 'DESC', id: 'DESC' },
        skip: normalizedPage * normalizedSize,
        take: normalizedSize,
      });

      return comments.map((comment) => {
        const media = this.mapCommentMedia(comment);
        const firstMedia = media[0];

        return {
          id: String(comment.id),
          postId: comment.post.id,
          userId: comment.user.id,
          displayName: comment.user.displayName?.trim() || comment.user.username,
          avatarUrl: comment.user.avatarUrl ?? '',
          content: comment.content ?? '',
          createdAt:
            comment.createdAt?.toISOString?.() ?? new Date().toISOString(),
          likeCount: 0,
          parentCommentId: comment.parentComment
            ? String(comment.parentComment.id)
            : null,
          mediaUrl: firstMedia?.cdnUrl ?? null,
          mediaType: firstMedia?.kind ?? null,
          media,
          mediaUrls: media.map((item) => item.cdnUrl),
        };
      });
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'GET_POST_COMMENTS_FAILED',
        'Failed to retrieve comments',
      );
    }
  }

  async getVideos(
    after?: string,
    limit?: number,
    viewerUserId?: string,
  ): Promise<PostResponseDto[]> {
    try {
      const queryBuilder = this.postRepository
        .createQueryBuilder('post')
        .leftJoinAndSelect('post.author', 'author')
        .leftJoinAndSelect('post.attachments', 'attachments')
        .leftJoinAndSelect('attachments.media', 'media')
        .where('LOWER(media.resourceType) = :resourceType', { resourceType: 'video' })
        .andWhere('author.isBlock = :authorVisible', { authorVisible: false })
        .andWhere('post.isHiddenByAdmin = :hiddenByAdmin', { hiddenByAdmin: false })
        .orderBy('post.createdAt', 'DESC')
        .addOrderBy('post.id', 'DESC')
        .take(this.normalizeLimit(limit));
      this.applyVisibilityFilter(queryBuilder, viewerUserId);

      await this.applyAfterCursor(queryBuilder, after);
      const posts = await queryBuilder.getMany();
      const originalPostsMap = await this.loadOriginalPosts(posts, viewerUserId);
      const likedPostIds = await this.resolveLikedPostIds(posts, viewerUserId);
      return posts.flatMap((post) =>
        this.expandVideoPostResponse(
          this.toPostResponse(
            post,
            true,
            originalPostsMap,
            likedPostIds.has(post.id),
          ),
        ),
      );
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'GET_VIDEOS_FAILED',
        'Failed to retrieve videos',
      );
    }
  }

  private async ensureVideoPost(postId: string, userId: string): Promise<void> {
    if (!userId) {
      throw new CustomException(
        HttpStatus.UNAUTHORIZED,
        'UNAUTHORIZED',
        'Unauthorized',
      );
    }

    const post = await this.postRepository.findOne({
      where: { id: postId },
      relations: ['author', 'attachments', 'attachments.media'],
    });
    if (!post || post.author?.isBlock || post.isHiddenByAdmin) {
      throw new CustomException(HttpStatus.NOT_FOUND, 'POST_NOT_FOUND', 'Post not found');
    }
    await this.assertPostVisibleToViewer(post, userId);

    const hasVideo = (post.attachments ?? []).some(
      (att) => att.media?.resourceType?.toUpperCase() === EMediaType.VIDEO,
    );
    if (!hasVideo) {
      throw new CustomException(
        HttpStatus.BAD_REQUEST,
        'NOT_A_VIDEO_POST',
        'Post is not a video',
      );
    }
  }

  async createComment(
    postId: string,
    userId: string,
    dto: CreateCommentDto,
  ): Promise<void> {
    try {
      if (!userId) {
        throw new CustomException(
          HttpStatus.UNAUTHORIZED,
          'UNAUTHORIZED',
          'Unauthorized',
        );
      }

      const content = dto.content?.trim() ?? '';
      const mediaPublicIds = [...(dto.mediaIds ?? []), ...(dto.mediaId ? [dto.mediaId] : [])]
        .map((publicId) => publicId.trim())
        .filter((publicId) => publicId.length > 0);

      if (!content && mediaPublicIds.length === 0) {
        throw new CustomException(
          HttpStatus.BAD_REQUEST,
          'COMMENT_CONTENT_REQUIRED',
          'Comment content is required',
        );
      }

      const post = await this.postRepository.findOne({
        where: { id: postId },
        relations: ['author'],
      });
      if (!post || post.author?.isBlock || post.isHiddenByAdmin) {
        throw new CustomException(HttpStatus.NOT_FOUND, 'POST_NOT_FOUND', 'Post not found');
      }
      await this.assertPostVisibleToViewer(post, userId);

      let parentComment: PostCommentEntity | null = null;
      if (dto.parentCommentId) {
        const parentId = Number(dto.parentCommentId);
        if (!Number.isInteger(parentId) || parentId <= 0) {
          throw new CustomException(
            HttpStatus.BAD_REQUEST,
            'INVALID_PARENT_COMMENT_ID',
            'Invalid parent comment id',
          );
        }

        parentComment = await this.postCommentRepository.findOne({
          where: { id: parentId, post: { id: postId } },
        });
        if (!parentComment) {
          throw new CustomException(
            HttpStatus.NOT_FOUND,
            'PARENT_COMMENT_NOT_FOUND',
            'Parent comment not found',
          );
        }
      }

      let media: MediaObjectEntity | null = null;
      let orderedMedia: MediaObjectEntity[] = [];
      if (mediaPublicIds.length > 0) {
        const uniqueMediaPublicIds = [...new Set(mediaPublicIds)];
        const mediaObjects = await this.mediaObjectRepository.findBy({
          publicId: In(uniqueMediaPublicIds),
        });
        if (mediaObjects.length === 0) {
          throw new CustomException(
            HttpStatus.BAD_REQUEST,
            'MEDIA_NOT_FOUND',
            'Media not found',
          );
        }

        const mediaByPublicId = new Map(
          mediaObjects.map((mediaObject) => [mediaObject.publicId, mediaObject]),
        );
        orderedMedia = mediaPublicIds
          .map((publicId) => mediaByPublicId.get(publicId))
          .filter((mediaObject): mediaObject is MediaObjectEntity => Boolean(mediaObject));

        if (orderedMedia.length === 0) {
          throw new CustomException(
            HttpStatus.BAD_REQUEST,
            'MEDIA_NOT_FOUND',
            'Media not found',
          );
        }

        media = orderedMedia[0];
      }

      const newComment = this.postCommentRepository.create({
        post: { id: postId },
        user: { id: userId },
        content,
        parentComment,
        media,
      });
      const savedComment = await this.postCommentRepository.save(newComment);

      if (orderedMedia.length > 0) {
        const attachments = orderedMedia.map((mediaObject, index) =>
          this.postCommentAttachmentRepository.create({
            comment: savedComment,
            media: mediaObject,
            sortOrder: index,
          }),
        );
        await this.postCommentAttachmentRepository.save(attachments);
      }

      await this.postRepository
        .createQueryBuilder()
        .update(PostEntity)
        .set({ commentCount: () => 'commentCount + 1' })
        .where('id = :postId', { postId })
        .execute();
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'CREATE_COMMENT_FAILED',
        'Failed to create comment',
      );
    }
  }

  async createVideoComment(
    postId: string,
    userId: string,
    dto: CreateCommentDto,
  ): Promise<void> {
    try {
      await this.ensureVideoPost(postId, userId);

      await this.createComment(postId, userId, dto);
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'CREATE_VIDEO_COMMENT_FAILED',
        'Failed to create video comment',
      );
    }
  }

  async toggleLike(postId: string, userId: string): Promise<void> {
    try {
      if (!userId) {
        throw new CustomException(
          HttpStatus.UNAUTHORIZED,
          'UNAUTHORIZED',
          'Unauthorized',
        );
      }

      const post = await this.postRepository.findOne({
        where: { id: postId },
        relations: ['author'],
      });
      if (!post || post.author?.isBlock || post.isHiddenByAdmin) {
        throw new CustomException(HttpStatus.NOT_FOUND, 'POST_NOT_FOUND', 'Post not found');
      }
      await this.assertPostVisibleToViewer(post, userId);

      const existingLike = await this.postLikeRepository.findOne({
        where: {
          post: { id: postId },
          user: { id: userId },
        },
      });

      if (existingLike) {
        await this.postLikeRepository.delete(existingLike.id);
        await this.postRepository.update(
          { id: postId },
          { likeCount: Math.max((post.likeCount ?? 0) - 1, 0) },
        );
        return;
      }

      const newLike = this.postLikeRepository.create({
        post: { id: postId },
        user: { id: userId },
      });
      await this.postLikeRepository.save(newLike);
      await this.postRepository.update(
        { id: postId },
        { likeCount: (post.likeCount ?? 0) + 1 },
      );
    } catch (error) {
      this.rethrowOrWrap(error, 'TOGGLE_LIKE_FAILED', 'Failed to like post');
    }
  }

  async toggleLikeVideo(postId: string, userId: string): Promise<void> {
    try {
      await this.ensureVideoPost(postId, userId);

      await this.toggleLike(postId, userId);
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'TOGGLE_LIKE_VIDEO_FAILED',
        'Failed to like video',
      );
    }
  }

  async toggleSave(
    postId: string,
    userId: string,
  ): Promise<{ saved: boolean }> {
    try {
      if (!userId) {
        throw new CustomException(
          HttpStatus.UNAUTHORIZED,
          'UNAUTHORIZED',
          'Unauthorized',
        );
      }

      const post = await this.postRepository.findOne({
        where: { id: postId },
        relations: ['author'],
      });
      if (!post || post.author?.isBlock || post.isHiddenByAdmin) {
        throw new CustomException(HttpStatus.NOT_FOUND, 'POST_NOT_FOUND', 'Post not found');
      }
      await this.assertPostVisibleToViewer(post, userId);

      const existingSave = await this.postSaveRepository.findOne({
        where: {
          post: { id: postId },
          user: { id: userId },
        },
      });

      if (existingSave) {
        await this.postSaveRepository.delete(existingSave.id);
        return { saved: false };
      }

      const newSave = this.postSaveRepository.create({
        post: { id: postId },
        user: { id: userId },
      });
      await this.postSaveRepository.save(newSave);
      return { saved: true };
    } catch (error) {
      this.rethrowOrWrap(error, 'TOGGLE_SAVE_FAILED', 'Failed to save post');
    }
  }

  async toggleSaveVideo(
    postId: string,
    userId: string,
  ): Promise<{ saved: boolean }> {
    try {
      await this.ensureVideoPost(postId, userId);
      return this.toggleSave(postId, userId);
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'TOGGLE_SAVE_VIDEO_FAILED',
        'Failed to save video',
      );
    }
  }

  async sharePost(
    postId: string,
    userId: string,
    dto?: SharePostDto,
  ): Promise<{ postId: string }> {
    try {
      if (!userId) {
        throw new CustomException(
          HttpStatus.UNAUTHORIZED,
          'UNAUTHORIZED',
          'Unauthorized',
        );
      }

      const originalPost = await this.postRepository.findOne({
        where: { id: postId },
        relations: ['author', 'attachments', 'attachments.media'],
      });
      if (!originalPost || originalPost.author?.isBlock || originalPost.isHiddenByAdmin) {
        throw new CustomException(HttpStatus.NOT_FOUND, 'POST_NOT_FOUND', 'Post not found');
      }
      await this.assertPostVisibleToViewer(originalPost, userId);

      const sharedContent = dto?.content?.trim() ?? '';
      const sharedVisibilityRaw = dto?.visibility ?? dto?.privacy;

      const sharedPost = this.postRepository.create({
        content: sharedContent,
        type: EPostType.SHARED,
        originalPostId: originalPost.id,
        visibility: sharedVisibilityRaw
          ? this.toPostVisibility(sharedVisibilityRaw)
          : originalPost.visibility,
        author: { id: userId },
      });
      const savedSharedPost = await this.postRepository.save(sharedPost);

      const originalAttachments = [...(originalPost.attachments ?? [])].sort(
        (a, b) => a.sortOrder - b.sortOrder,
      );
      if (originalAttachments.length > 0) {
        const newAttachments = originalAttachments.map((attachment, index) =>
          this.postAttachmentRepository.create({
            post: savedSharedPost,
            media: attachment.media,
            sortOrder: index,
          }),
        );
        await this.postAttachmentRepository.save(newAttachments);
      }

      await this.postRepository.update(
        { id: originalPost.id },
        { shareCount: (originalPost.shareCount ?? 0) + 1 },
      );

      return { postId: savedSharedPost.id };
    } catch (error) {
      this.rethrowOrWrap(error, 'SHARE_POST_FAILED', 'Failed to share post');
    }
  }

  async shareVideo(
    postId: string,
    userId: string,
    dto?: SharePostDto,
  ): Promise<{ postId: string }> {
    try {
      await this.ensureVideoPost(postId, userId);
      return this.sharePost(postId, userId, dto);
    } catch (error) {
      this.rethrowOrWrap(error, 'SHARE_VIDEO_FAILED', 'Failed to share video');
    }
  }

  async updatePost(
    postId: string,
    userId: string,
    dto: UpdatePostDto,
  ): Promise<void> {
    try {
      if (!userId) {
        throw new CustomException(
          HttpStatus.UNAUTHORIZED,
          'UNAUTHORIZED',
          'Unauthorized',
        );
      }

      const post = await this.postRepository.findOne({
        where: { id: postId },
        relations: ['author', 'attachments'],
      });
      if (!post) {
        throw new CustomException(
          HttpStatus.NOT_FOUND,
          'POST_NOT_FOUND',
          'Post not found',
        );
      }
      if (post.author?.id !== userId) {
        throw new CustomException(
          HttpStatus.FORBIDDEN,
          'FORBIDDEN_UPDATE_POST',
          'You are not allowed to update this post',
        );
      }

      const shouldUpdateContent = dto.content !== undefined;
      const shouldUpdateVisibility = dto.visibility !== undefined;
      const shouldUpdateMedia =
        dto.mediaPublicIds !== undefined ||
        dto.mediaId !== undefined ||
        dto.mediaUrls !== undefined;
      if (!shouldUpdateContent && !shouldUpdateVisibility && !shouldUpdateMedia) {
        throw new CustomException(
          HttpStatus.BAD_REQUEST,
          'POST_UPDATE_PAYLOAD_REQUIRED',
          'Nothing to update',
        );
      }

      const requestedMediaPublicIds = shouldUpdateMedia
        ? [...(dto.mediaPublicIds ?? []), ...(dto.mediaId ?? [])]
            .map((publicId) => publicId.trim())
            .filter((publicId) => publicId.length > 0)
        : [];
      const requestedMediaUrls = shouldUpdateMedia
        ? [...(dto.mediaUrls ?? [])]
            .map((url) => url.trim())
            .filter((url) => url.length > 0)
        : [];

      let orderedMediaForUpdate: MediaObjectEntity[] = [];
      if (shouldUpdateMedia) {
        const requestedMediaPublicIdsUnique = [...new Set(requestedMediaPublicIds)];
        const requestedMediaUrlsUnique = [...new Set(requestedMediaUrls)];

        const [mediaByPublicIds, mediaByUrls] = await Promise.all([
          requestedMediaPublicIdsUnique.length > 0
            ? this.mediaObjectRepository.findBy({
                publicId: In(requestedMediaPublicIdsUnique),
              })
            : Promise.resolve([]),
          requestedMediaUrlsUnique.length > 0
            ? this.mediaObjectRepository.findBy({
                secureUrl: In(requestedMediaUrlsUnique),
              })
            : Promise.resolve([]),
        ]);

        const mediaByPublicId = new Map(
          mediaByPublicIds.map((media) => [media.publicId, media]),
        );
        const mediaByUrl = new Map(mediaByUrls.map((media) => [media.secureUrl, media]));

        for (const publicId of requestedMediaPublicIds) {
          const media = mediaByPublicId.get(publicId);
          if (media && !orderedMediaForUpdate.some((item) => item.publicId === media.publicId)) {
            orderedMediaForUpdate.push(media);
          }
        }
        for (const url of requestedMediaUrls) {
          const media = mediaByUrl.get(url);
          if (media && !orderedMediaForUpdate.some((item) => item.publicId === media.publicId)) {
            orderedMediaForUpdate.push(media);
          }
        }

        if (
          (requestedMediaPublicIds.length > 0 || requestedMediaUrls.length > 0) &&
          orderedMediaForUpdate.length === 0
        ) {
          throw new CustomException(
            HttpStatus.BAD_REQUEST,
            'MEDIA_NOT_FOUND',
            'Media not found',
          );
        }
      }

      const nextContent = shouldUpdateContent
        ? (dto.content?.trim() ?? '')
        : post.content;
      const nextAttachmentCount = shouldUpdateMedia
        ? orderedMediaForUpdate.length
        : (post.attachments?.length ?? 0);
      if (!nextContent && nextAttachmentCount === 0) {
        throw new CustomException(
          HttpStatus.BAD_REQUEST,
          'POST_CONTENT_REQUIRED',
          'Post content is required',
        );
      }

      post.content = nextContent;
      if (shouldUpdateVisibility) {
        post.visibility = this.toPostVisibility(dto.visibility);
      }

      await this.postRepository.save(post);

      if (shouldUpdateMedia) {
        await this.postAttachmentRepository
          .createQueryBuilder()
          .delete()
          .from(PostAttachmentEntity)
          .where('postId = :postId', { postId })
          .execute();

        if (orderedMediaForUpdate.length > 0) {
          const newAttachments = orderedMediaForUpdate.map((media, index) =>
            this.postAttachmentRepository.create({
              post,
              media,
              sortOrder: index,
            }),
          );
          await this.postAttachmentRepository.save(newAttachments);
        }
      }
    } catch (error) {
      this.rethrowOrWrap(error, 'UPDATE_POST_FAILED', 'Failed to update post');
    }
  }

  async deletePost(postId: string, userId: string): Promise<void> {
    try {
      if (!userId) {
        throw new CustomException(
          HttpStatus.UNAUTHORIZED,
          'UNAUTHORIZED',
          'Unauthorized',
        );
      }

      const post = await this.postRepository.findOne({
        where: { id: postId },
        relations: ['author'],
      });
      if (!post) {
        throw new CustomException(
          HttpStatus.NOT_FOUND,
          'POST_NOT_FOUND',
          'Post not found',
        );
      }
      if (post.author?.id !== userId) {
        throw new CustomException(
          HttpStatus.FORBIDDEN,
          'FORBIDDEN_DELETE_POST',
          'You are not allowed to delete this post',
        );
      }

      const originalPostId = post.originalPostId;
      const isSharedPost = post.type === EPostType.SHARED;

      await this.postRepository.remove(post);

      if (isSharedPost && originalPostId) {
        const originalPost = await this.postRepository.findOne({
          where: { id: originalPostId },
        });
        if (originalPost) {
          await this.postRepository.update(
            { id: originalPostId },
            { shareCount: Math.max((originalPost.shareCount ?? 0) - 1, 0) },
          );
        }
      }
    } catch (error) {
      this.rethrowOrWrap(error, 'DELETE_POST_FAILED', 'Failed to delete post');
    }
  }

  async hidePostByAdmin(postId: string): Promise<{ hidden: boolean; message: string }> {
    try {
      const post = await this.postRepository.findOne({ where: { id: postId } });
      if (!post) {
        throw new CustomException(HttpStatus.NOT_FOUND, 'POST_NOT_FOUND', 'Post not found');
      }
      if (post.isHiddenByAdmin) {
        return { hidden: true, message: 'Post is already hidden' };
      }

      await this.postRepository.update(postId, { isHiddenByAdmin: true });
      return { hidden: true, message: 'Post hidden successfully' };
    } catch (error) {
      this.rethrowOrWrap(error, 'HIDE_POST_BY_ADMIN_FAILED', 'Failed to hide post');
    }
  }

  async showPostByAdmin(postId: string): Promise<{ hidden: boolean; message: string }> {
    try {
      const post = await this.postRepository.findOne({ where: { id: postId } });
      if (!post) {
        throw new CustomException(HttpStatus.NOT_FOUND, 'POST_NOT_FOUND', 'Post not found');
      }
      if (!post.isHiddenByAdmin) {
        return { hidden: false, message: 'Post is already visible' };
      }

      await this.postRepository.update(postId, { isHiddenByAdmin: false });
      return { hidden: false, message: 'Post is now visible' };
    } catch (error) {
      this.rethrowOrWrap(error, 'SHOW_POST_BY_ADMIN_FAILED', 'Failed to show post');
    }
  }

  async deletePostByAdmin(postId: string): Promise<{ deleted: boolean }> {
    try {
      const post = await this.postRepository.findOne({ where: { id: postId } });
      if (!post) {
        throw new CustomException(HttpStatus.NOT_FOUND, 'POST_NOT_FOUND', 'Post not found');
      }

      await this.postRepository.delete(postId);
      return { deleted: true };
    } catch (error) {
      this.rethrowOrWrap(error, 'DELETE_POST_BY_ADMIN_FAILED', 'Failed to delete post');
    }
  }


  private createBasePostQuery(options?: {
    includeHiddenByAdmin?: boolean;
    includeBlockedAuthors?: boolean;
    viewerUserId?: string;
    skipVisibilityFilter?: boolean;
  }): SelectQueryBuilder<PostEntity> {
    const includeHiddenByAdmin = options?.includeHiddenByAdmin === true;
    const includeBlockedAuthors = options?.includeBlockedAuthors === true;
    const skipVisibilityFilter = options?.skipVisibilityFilter === true;

    const queryBuilder = this.postRepository
      .createQueryBuilder('post')
      .leftJoinAndSelect('post.author', 'author')
      .leftJoinAndSelect('post.attachments', 'attachments')
      .leftJoinAndSelect('attachments.media', 'media')
      .orderBy('post.createdAt', 'DESC')
      .addOrderBy('post.id', 'DESC');

    let hasWhere = false;
    if (!includeBlockedAuthors) {
      queryBuilder.where('author.isBlock = :authorVisible', { authorVisible: false });
      hasWhere = true;
    }

    if (!includeHiddenByAdmin) {
      if (hasWhere) {
        queryBuilder.andWhere('post.isHiddenByAdmin = :hiddenByAdmin', { hiddenByAdmin: false });
      } else {
        queryBuilder.where('post.isHiddenByAdmin = :hiddenByAdmin', { hiddenByAdmin: false });
      }
    }

    if (!skipVisibilityFilter) {
      this.applyVisibilityFilter(queryBuilder, options?.viewerUserId);
    }

    return queryBuilder;
  }

  private applyVisibilityFilter(
    queryBuilder: SelectQueryBuilder<PostEntity>,
    viewerUserId?: string,
  ): void {
    const normalizedViewerId = viewerUserId?.trim();
    if (!normalizedViewerId) {
      queryBuilder.andWhere('post.visibility = :publicVisibility', {
        publicVisibility: EPostVisibility.PUBLIC,
      });
      return;
    }

    queryBuilder.andWhere(
      `(
        post.visibility = :publicVisibility
        OR author.id = :viewerUserId
        OR (
          post.visibility = :friendsVisibility
          AND EXISTS (
            SELECT 1
            FROM friends friend
            WHERE friend.status = :acceptedFriendStatus
              AND (
                (friend.user1Id = author.id AND friend.user2Id = :viewerUserId)
                OR (friend.user2Id = author.id AND friend.user1Id = :viewerUserId)
              )
          )
        )
      )`,
      {
        publicVisibility: EPostVisibility.PUBLIC,
        friendsVisibility: EPostVisibility.FRIENDS,
        acceptedFriendStatus: EFriendshipStatus.ACCEPTED,
        viewerUserId: normalizedViewerId,
      },
    );
  }

  private async assertPostVisibleToViewer(
    post: PostEntity,
    viewerUserId?: string,
  ): Promise<void> {
    const canView = await this.canViewerAccessPost(post, viewerUserId);
    if (!canView) {
      throw new CustomException(HttpStatus.NOT_FOUND, 'POST_NOT_FOUND', 'Post not found');
    }
  }

  private async canViewerAccessPost(
    post: PostEntity,
    viewerUserId?: string,
  ): Promise<boolean> {
    const authorId = post.author?.id;
    if (!authorId) {
      return false;
    }

    const normalizedViewerId = viewerUserId?.trim();
    if (normalizedViewerId && normalizedViewerId === authorId) {
      return true;
    }

    switch (post.visibility) {
      case EPostVisibility.PUBLIC:
        return true;
      case EPostVisibility.PRIVATE:
        return false;
      case EPostVisibility.FRIENDS:
        if (!normalizedViewerId) {
          return false;
        }
        return this.isAcceptedFriend(authorId, normalizedViewerId);
      default:
        return false;
    }
  }

  private async isAcceptedFriend(
    authorId: string,
    viewerUserId: string,
  ): Promise<boolean> {
    const relation = await this.friendRepository
      .createQueryBuilder('friend')
      .leftJoin('friend.user1', 'user1')
      .leftJoin('friend.user2', 'user2')
      .where(
        `(
          (user1.id = :authorId AND user2.id = :viewerUserId)
          OR (user1.id = :viewerUserId AND user2.id = :authorId)
        )`,
        {
          authorId,
          viewerUserId,
        },
      )
      .andWhere('friend.status = :acceptedStatus', {
        acceptedStatus: EFriendshipStatus.ACCEPTED,
      })
      .getOne();

    return Boolean(relation);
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

  private async loadOriginalPosts(
    posts: PostEntity[],
    viewerUserId?: string,
  ): Promise<Map<string, PostEntity>> {
    const originalPostIds = [
      ...new Set(
        posts
          .map((post) => post.originalPostId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    if (originalPostIds.length === 0) {
      return new Map<string, PostEntity>();
    }

    const originalPostsQuery = this.postRepository
      .createQueryBuilder('post')
      .leftJoinAndSelect('post.author', 'author')
      .leftJoinAndSelect('post.attachments', 'attachments')
      .leftJoinAndSelect('attachments.media', 'media')
      .where('post.id IN (:...originalPostIds)', { originalPostIds })
      .andWhere('author.isBlock = :authorVisible', { authorVisible: false })
      .andWhere('post.isHiddenByAdmin = :hiddenByAdmin', { hiddenByAdmin: false });
    this.applyVisibilityFilter(originalPostsQuery, viewerUserId);
    const visibleOriginalPosts = await originalPostsQuery.getMany();

    return new Map(
      visibleOriginalPosts.map((originalPost) => [originalPost.id, originalPost]),
    );
  }

  private mapCommentMedia(comment: PostCommentEntity): CommentMediaResponseDto[] {
    const mediaFromAttachments = [...(comment.attachments ?? [])]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((attachment) => attachment.media)
      .filter((media): media is MediaObjectEntity => Boolean(media))
      .map((media) => ({
        cdnUrl: media.secureUrl ?? '',
        kind: media.resourceType?.toUpperCase?.() ?? 'IMAGE',
      }))
      .filter((item) => item.cdnUrl);

    if (mediaFromAttachments.length > 0) {
      return mediaFromAttachments;
    }

    if (!comment.media?.secureUrl) {
      return [];
    }

    return [
      {
        cdnUrl: comment.media.secureUrl,
        kind: comment.media.resourceType?.toUpperCase?.() ?? 'IMAGE',
      },
    ];
  }

  private mapPostMedia(
    post: PostEntity,
    preferVideo = false,
  ): {
    media: PostMediaResponseDto[];
    firstMedia: PostMediaResponseDto | undefined;
  } {
    const sortedAttachments = [...(post.attachments ?? [])].sort(
      (a, b) => a.sortOrder - b.sortOrder,
    );
    const mappedMedia: PostMediaResponseDto[] = sortedAttachments
      .map((attachment) => attachment.media)
      .filter((media): media is MediaObjectEntity => Boolean(media))
      .map((media) => ({
        publicId: media.publicId,
        cdnUrl: media.secureUrl ?? '',
        kind: media.resourceType?.toUpperCase?.() ?? 'IMAGE',
      }))
      .filter((item) => item.cdnUrl);

    const orderedMedia = preferVideo
      ? [
          ...mappedMedia.filter((item) => item.kind === 'VIDEO'),
          ...mappedMedia.filter((item) => item.kind !== 'VIDEO'),
        ]
      : mappedMedia;

    return { media: orderedMedia, firstMedia: orderedMedia[0] };
  }

  private toOriginalPostPreview(post: PostEntity): OriginalPostPreviewDto {
    const { media, firstMedia } = this.mapPostMedia(post);

    return {
      id: post.id,
      userId: post.author.id,
      displayName: post.author.displayName?.trim() || post.author.username,
      userAvatar: post.author.avatarUrl ?? '',
      content: post.content,
      kind: firstMedia?.kind ?? 'TEXT',
      cdnUrl: firstMedia?.cdnUrl ?? '',
      media,
      mediaUrls: media.map((item) => item.cdnUrl),
      createdAt: post.createdAt.toISOString(),
    };
  }

  private toPostResponse(
    post: PostEntity,
    preferVideo = false,
    originalPostsMap?: Map<string, PostEntity>,
    isLiked = false,
  ): PostResponseDto {
    const { media, firstMedia } = this.mapPostMedia(post, preferVideo);
    const originalPost =
      post.originalPostId && originalPostsMap?.has(post.originalPostId)
        ? this.toOriginalPostPreview(originalPostsMap.get(post.originalPostId)!)
        : null;

    return {
      id: post.id,
      originalPostId: post.originalPostId ?? null,
      originalPost,
      userId: post.author.id,
      displayName: post.author.displayName?.trim() || post.author.username,
      userAvatar: post.author.avatarUrl ?? '',
      content: post.content,
      visibility: post.visibility,
      type: post.type,
      kind: firstMedia?.kind ?? 'TEXT',
      createdAt: post.createdAt.toISOString(),
      likeCount: post.likeCount,
      isLiked,
      commentCount: post.commentCount,
      shareCount: post.shareCount,
      cdnUrl: firstMedia?.cdnUrl ?? '',
      isHiddenByAdmin: post.isHiddenByAdmin ?? false,
      media,
      mediaUrls: media.map((item) => item.cdnUrl),
    };
  }

  private expandVideoPostResponse(post: PostResponseDto): PostResponseDto[] {
    const videoMedia = (post.media ?? []).filter(
      (item) => item.kind === 'VIDEO' && item.cdnUrl,
    );

    if (videoMedia.length === 0) {
      return [];
    }

    return videoMedia.map((item) => ({
      ...post,
      kind: 'VIDEO',
      cdnUrl: item.cdnUrl,
      media: [item],
      mediaUrls: [item.cdnUrl],
    }));
  }

  private async resolveLikedPostIds(
    posts: PostEntity[],
    viewerUserId?: string,
  ): Promise<Set<string>> {
    if (!viewerUserId || posts.length === 0) {
      return new Set<string>();
    }

    const postIds = posts.map((post) => post.id);
    const likes = await this.postLikeRepository.find({
      where: {
        user: { id: viewerUserId },
        post: { id: In(postIds) },
      },
      relations: ['post'],
    });

    return new Set(likes.map((like) => like.post.id));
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

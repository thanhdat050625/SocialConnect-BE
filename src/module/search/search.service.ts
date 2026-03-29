import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EFriendshipStatus } from '../../core/entities/enum.entity';
import { FriendEntity } from '../../core/entities/friend.entity';
import { PostEntity } from '../../core/entities/post.entity';
import { UserEntity } from '../../core/entities/user.entity';
import { CustomException } from '../../core/exceptions/custom.exception';
import {
  SearchPostItemDto,
  SearchRequestDto,
  SearchResponseDto,
  SearchScope,
  SearchUserItemDto,
} from './dto/search.dto';

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);

  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(PostEntity)
    private readonly postRepository: Repository<PostEntity>,
    @InjectRepository(FriendEntity)
    private readonly friendRepository: Repository<FriendEntity>,
  ) {}

  async search(
    currentUserId: string,
    dto: SearchRequestDto,
  ): Promise<SearchResponseDto> {
    try {
      if (!currentUserId) {
        throw new CustomException(
          HttpStatus.UNAUTHORIZED,
          'UNAUTHORIZED',
          'Unauthorized',
        );
      }

      const keyword = dto.keyword.trim();
      if (!keyword) {
        return {
          keyword: '',
          users: [],
          posts: [],
          totalUsers: 0,
          totalPosts: 0,
        };
      }

      const scope = dto.scope ?? SearchScope.ALL;
      const limitUsers = dto.limitUsers ?? 5;
      const limitPosts = dto.limitPosts ?? 10;
      const lowerKeyword = `%${keyword.toLowerCase()}%`;

      let users: SearchUserItemDto[] = [];
      let posts: SearchPostItemDto[] = [];
      let totalUsers = 0;
      let totalPosts = 0;

      if (scope === SearchScope.ALL || scope === SearchScope.USER) {
        const userQuery = this.userRepository
          .createQueryBuilder('user')
          .where(
            "(LOWER(COALESCE(user.displayName, '')) LIKE :keyword OR LOWER(user.username) LIKE :keyword)",
            { keyword: lowerKeyword },
          )
          .andWhere('user.id != :currentUserId', { currentUserId })
          .orderBy('user.displayName', 'ASC')
          .addOrderBy('user.username', 'ASC');

        totalUsers = await userQuery.getCount();
        const foundUsers = await userQuery.take(limitUsers).getMany();
        users = await this.toSearchUsers(foundUsers, currentUserId);
      }

      if (scope === SearchScope.ALL || scope === SearchScope.POST) {
        const postCountQuery = this.postRepository
          .createQueryBuilder('post')
          .leftJoin('post.author', 'author')
          .where('LOWER(COALESCE(post.content, \'\')) LIKE :keyword', { keyword: lowerKeyword })
          .andWhere('author.isBlock = :authorVisible', { authorVisible: false })
          .andWhere('post.isHiddenByAdmin = :hiddenByAdmin', { hiddenByAdmin: false });

        totalPosts = await postCountQuery.getCount();

        const postQuery = this.postRepository
          .createQueryBuilder('post')
          .leftJoinAndSelect('post.author', 'author')
          .leftJoinAndSelect('post.attachments', 'attachments')
          .leftJoinAndSelect('attachments.media', 'media')
          .where('LOWER(COALESCE(post.content, \'\')) LIKE :keyword', { keyword: lowerKeyword })
          .andWhere('author.isBlock = :authorVisible', { authorVisible: false })
          .andWhere('post.isHiddenByAdmin = :hiddenByAdmin', { hiddenByAdmin: false })
          .orderBy('post.createdAt', 'DESC')
          .addOrderBy('post.id', 'DESC')
          .take(limitPosts);

        const foundPosts = await postQuery.getMany();
        posts = foundPosts.map((post) => this.toSearchPost(post));
      }

      return {
        keyword,
        users,
        posts,
        totalUsers,
        totalPosts,
      };
    } catch (error) {
      this.rethrowOrWrap(error, 'SEARCH_FAILED', 'Failed to search');
    }
  }

  private async toSearchUsers(
    users: UserEntity[],
    currentUserId: string,
  ): Promise<SearchUserItemDto[]> {
    if (users.length === 0) {
      return [];
    }

    const userIds = users.map((user) => user.id);
    const friendRows = await this.friendRepository
      .createQueryBuilder('friend')
      .leftJoinAndSelect('friend.user1', 'user1')
      .leftJoinAndSelect('friend.user2', 'user2')
      .where('friend.status IN (:...statuses)', {
        statuses: [EFriendshipStatus.ACCEPTED, EFriendshipStatus.PENDING],
      })
      .andWhere(
        '((user1.id = :currentUserId AND user2.id IN (:...userIds)) OR (user2.id = :currentUserId AND user1.id IN (:...userIds)))',
        {
          currentUserId,
          userIds,
        },
      )
      .getMany();

    const friendshipStatusMap = new Map<
      string,
      'NONE' | 'FRIEND' | 'REQUEST_SENT' | 'REQUEST_RECEIVED'
    >();
    for (const friend of friendRows) {
      const user1Id = friend.user1?.id;
      const user2Id = friend.user2?.id;
      const isAccepted = friend.status === EFriendshipStatus.ACCEPTED;

      if (user1Id === currentUserId && user2Id) {
        friendshipStatusMap.set(
          user2Id,
          isAccepted ? 'FRIEND' : 'REQUEST_SENT',
        );
      } else if (user2Id === currentUserId && user1Id) {
        friendshipStatusMap.set(
          user1Id,
          isAccepted ? 'FRIEND' : 'REQUEST_RECEIVED',
        );
      }
    }

    return users.map((user) => {
      const friendshipStatus = friendshipStatusMap.get(user.id) ?? 'NONE';
      return {
        id: user.id,
        displayName: user.displayName?.trim() || user.username,
        username: user.username,
        avatarUrl: user.avatarUrl ?? null,
        isFriend: friendshipStatus === 'FRIEND',
        friendshipStatus,
      };
    });
  }

  private toSearchPost(post: PostEntity): SearchPostItemDto {
    const firstMedia = [...(post.attachments ?? [])].sort(
      (a, b) => a.sortOrder - b.sortOrder,
    )[0]?.media;
    const kind = firstMedia?.resourceType?.toUpperCase() ?? 'TEXT';

    return {
      id: post.id,
      userId: post.author.id,
      displayName: post.author.displayName?.trim() || post.author.username,
      userAvatar: post.author.avatarUrl ?? '',
      content: post.content ?? '',
      type: String(post.type),
      kind,
      createdAt: post.createdAt.toISOString(),
      likeCount: post.likeCount ?? 0,
      commentCount: post.commentCount ?? 0,
      shareCount: post.shareCount ?? 0,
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

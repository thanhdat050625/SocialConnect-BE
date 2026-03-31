import { UserEntity } from '../../../core/entities/user.entity';

export class FriendListItemDto {
  id: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  isOnline: boolean;

  static fromEntity(entity: UserEntity): FriendListItemDto {
    const dto = new FriendListItemDto();
    dto.id = entity.id;
    dto.displayName = entity.displayName?.trim() || entity.username;
    dto.username = entity.username;
    dto.avatarUrl = entity.avatarUrl ?? null;
    dto.isOnline = Boolean(entity.isOnline);
    return dto;
  }
}

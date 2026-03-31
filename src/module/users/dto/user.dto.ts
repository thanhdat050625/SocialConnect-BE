import { UserEntity } from '../../../core/entities/user.entity';

export class UserDto {
  displayName: string;
  username: string;
  avatarUrl?: string | null;

  static fromEntity(entity: UserEntity): UserDto {
    const dto = new UserDto();
    dto.displayName = entity.displayName ?? '';
    dto.username = entity.username;
    dto.avatarUrl = entity.avatarUrl;
    return dto;
  }
}

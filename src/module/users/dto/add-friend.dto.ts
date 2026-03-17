import { IsUUID } from 'class-validator';

export class AddFriendDto {
  @IsUUID('4', { message: 'friendId must be a valid UUID v4' })
  friendId: string;
}

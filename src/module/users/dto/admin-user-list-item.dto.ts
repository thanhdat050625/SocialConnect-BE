export class AdminUserListItemDto {
  id: string;
  displayName: string;
  username: string;
  email: string;
  avatarUrl: string | null;
  role: string;
  isBlock: boolean;
}

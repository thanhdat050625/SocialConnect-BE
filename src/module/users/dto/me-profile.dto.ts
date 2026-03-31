export class MeProfileDto {
  id: string;
  displayName: string;
  username: string;
  email: string;
  phone: string;
  role: string;
  isOnline: boolean;
  postCount: number;
  friendCount: number;
  caption: string | null;
  avatarUrl: string | null;
}

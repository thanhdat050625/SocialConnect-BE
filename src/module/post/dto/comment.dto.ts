export class CommentResponseDto {
  id: string;
  postId: string;
  userId: string;
  displayName: string;
  avatarUrl: string;
  content: string;
  createdAt: string;
  likeCount: number;
}

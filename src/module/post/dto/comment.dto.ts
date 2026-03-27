export class CommentMediaResponseDto {
  cdnUrl: string;
  kind: string;
}

export class CommentResponseDto {
  id: string;
  postId: string;
  userId: string;
  displayName: string;
  avatarUrl: string;
  content: string;
  createdAt: string;
  likeCount: number;
  parentCommentId: string | null;
  mediaUrl: string | null;
  mediaType: string | null;
  media: CommentMediaResponseDto[];
  mediaUrls: string[];
}

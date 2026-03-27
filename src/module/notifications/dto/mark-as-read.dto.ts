import { NotificationItemDto } from './getmynotificaitons.dto';

export class MarkAsReadResponseDto {
  success: boolean;
  message: string;
  data: NotificationItemDto | null;
}

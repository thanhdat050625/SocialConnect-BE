export class NotificationItemDto {
    id: number;
    type: string;
    sourceType: string;
    sourceId: string;
    content: string;
    url?: string | null;
    metadata?: Record<string, unknown> | null;
    isRead: boolean;
    createAt: string;
}

export class GetMyNotificationsDto {
    total: number;
    items: NotificationItemDto[];
}
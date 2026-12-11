export interface ChatMessage { id: string; mine: boolean; body: string; reaction: string | null; createdAt: string }
export interface AppNotification { id: string; type: string; title: string; body: string; groupId: string | null; read: boolean; createdAt: string }
export interface NotificationList { unread: number; items: AppNotification[] }
export type Thread = 'to-recipient' | 'from-santa'

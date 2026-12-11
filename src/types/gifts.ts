export type Priority = 'low' | 'medium' | 'high'
export interface WishItem { id: string; title: string; description: string; url: string | null; estimatedPrice: number | null; priority: Priority; category: string | null }
export interface GiverWishItem extends WishItem { reserved: boolean }
export interface GiftIdeaResult { id: string; name: string; description: string; category: string; priceMin: number; priceMax: number; score: number; strong: boolean; reasons: string[] }
export interface AiIdea { name: string; description: string; category: string; reason: string }
export interface GenieResponse { items: GiftIdeaResult[]; ai: { status: 'off' | 'not_needed' | 'unavailable' | 'failed' | 'ok'; ideas: AiIdea[] }; catalogueSize: number }

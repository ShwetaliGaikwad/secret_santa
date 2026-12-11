export interface ShopGift {
  id: string; slug: string; name: string; description: string; category: string; interests: string[]
  price: number; budget: string | null; imageUrl: string; productUrl: string | null; priceVerified: boolean; favourite: boolean
}
export interface ShopMeta {
  categories: { key: string; label: string }[]
  budgets: { key: string; label: string; min: number; max: number }[]
  interests: string[]
}
export interface Favourites { items: ShopGift[]; total: number; share: boolean }

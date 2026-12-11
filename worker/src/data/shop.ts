/** Shared shop vocabulary. The API returns these so the UI never hard-codes a second copy. */
export const SHOP_CATEGORIES = [
  { key: 'stationery', label: 'Stationery & Books' },
  { key: 'technology', label: 'Technology & Gadgets' },
  { key: 'personalized', label: 'Personalized Gifts' },
  { key: 'food', label: 'Food & Chocolates' },
  { key: 'fashion', label: 'Fashion & Accessories' },
  { key: 'home', label: 'Home & Decor' },
  { key: 'plants', label: 'Plants & Nature' },
  { key: 'beauty', label: 'Beauty & Self-care' },
  { key: 'handmade', label: 'Handmade Gifts' },
  { key: 'hobby', label: 'Experiences & Hobbies' },
] as const

/** Half-open [min, max) so every price falls in exactly one bucket; the last bucket includes its upper bound. */
export const SHOP_BUDGETS = [
  { key: 'u200', label: 'Under ₹200', min: 0, max: 200 },
  { key: '200-500', label: '₹200–₹500', min: 200, max: 500 },
  { key: '500-1000', label: '₹500–₹1,000', min: 500, max: 1000 },
  { key: '1000-2000', label: '₹1,000–₹2,000', min: 1000, max: 2000 },
  { key: '2000-5000', label: '₹2,000–₹5,000', min: 2000, max: 5001 },
] as const

export const SHOP_INTERESTS = ['technology', 'reading', 'gaming', 'art', 'travel', 'fitness', 'music', 'fashion', 'cooking', 'photography', 'sports'] as const

export const budgetKeyFor = (price: number) => SHOP_BUDGETS.find((b) => price >= b.min && price < b.max)?.key ?? null
export const FAVOURITES_MAX = 100

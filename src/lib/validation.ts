export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
export type Errors<T extends string> = Partial<Record<T, string>>

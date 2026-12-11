import { z } from 'zod'

export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AUD', 'CAD'] as const
export const MIN_PARTICIPANTS = 3

const name = z.string().trim().min(1).max(40)
const avatar = z.string().trim().min(1).max(8).default('🎅')

export const createGroupSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).default(''),
  exchangeDate: z.iso.date(),
  location: z.string().trim().max(120).default(''),
  minBudget: z.number().int().min(0).max(10_000_000),
  maxBudget: z.number().int().min(0).max(10_000_000),
  currency: z.enum(CURRENCIES).default('INR'),
  giftPreferences: z.string().trim().max(300).default(''),
  participants: z.array(z.object({
    clientId: z.string().min(1).max(64),
    name,
    email: z.email().max(254).optional(),
    avatar,
  })).max(50),
  exclusions: z.array(z.object({ giverClientId: z.string().min(1).max(64), receiverClientId: z.string().min(1).max(64) })).max(500),
}).refine((g) => g.maxBudget >= g.minBudget, { message: 'Maximum budget must be at least the minimum.', path: ['maxBudget'] })

export const addMemberSchema = z.object({ name, email: z.email().max(254).optional(), avatar })
export const exclusionSchema = z.object({ giverId: z.uuid(), receiverId: z.uuid(), excluded: z.boolean() })
export const createInvitationSchema = z.object({
  memberId: z.uuid().optional(),
  maxUses: z.number().int().min(1).max(100).default(1),
  expiresInDays: z.number().int().min(1).max(30).default(7),
})
export const acceptInvitationSchema = z.object({
  token: z.string().min(20).max(128),
  displayName: name.optional(),
  avatar: z.string().trim().min(1).max(8).optional(),
})
export const profileSchema = z.object({
  displayName: name,
  avatar: z.string().trim().min(1).max(8),
  interests: z.array(z.string().trim().min(1).max(30)).max(12).default([]),
})
export const uuidParam = z.uuid()

const tag = z.string().trim().min(1).max(30)
export const giftQuerySchema = z.object({
  interests: z.array(tag).max(12).default([]),
  styles: z.array(tag).max(8).default([]),
  colors: z.array(tag).max(8).default([]),
  dislikes: z.array(tag).max(8).default([]),
  budgetMin: z.number().int().min(0).max(10_000_000),
  budgetMax: z.number().int().min(0).max(10_000_000),
  currency: z.enum(CURRENCIES).default('INR'),
  useAi: z.boolean().default(false),
}).refine((q) => q.budgetMax >= q.budgetMin, { message: 'Maximum budget must be at least the minimum.', path: ['budgetMax'] })

const httpUrl = z.string().trim().max(500).refine((u) => { try { return ['http:', 'https:'].includes(new URL(u).protocol) } catch { return false } }, 'Links must start with http:// or https://')
export const WISHLIST_MAX_ITEMS = 50
export const wishlistItemSchema = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(300).default(''),
  url: z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? null : v), httpUrl.nullable()).optional().transform((v) => v ?? null),
  estimatedPrice: z.number().int().min(0).max(10_000_000).nullish().transform((v) => v ?? null),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  category: z.string().trim().max(40).nullish().transform((v) => v || null),
})
export const reserveSchema = z.object({ reserved: z.boolean() })

export const THREADS = ['to-recipient', 'from-santa'] as const
export const REACTIONS = ['❤️', '😂', '🎉', '👍', '🥰'] as const
export const messageSchema = z.object({ thread: z.enum(THREADS), body: z.string().trim().min(1, 'Write a message first.').max(1000) })
export const reactionSchema = z.object({ reaction: z.enum(REACTIONS).nullable() })
export const markReadSchema = z.object({ ids: z.array(z.uuid()).max(100).optional() })

// ---- Employee directory ----
const cell = (max: number) => z.string().trim().max(max).default('')
export const employeeSchema = z.object({
  /** Optional: when blank the server assigns the next free code, so a list of names alone is enough. */
  employeeCode: z.string().trim().max(40).default(''),
  name: z.string().trim().min(1, 'Name is required.').max(80, 'Name must be 80 characters or fewer.')
    .refine((v) => [...v].every((ch) => ch.charCodeAt(0) >= 32 && ch !== '<' && ch !== '>'), 'Name contains characters that are not allowed.'),
  email: z.preprocess((v) => (v === '' ? undefined : v), z.email('Enter a valid email.').max(254).optional()),
  department: cell(60),
  designation: cell(60),
  location: cell(60),
  optedIn: z.boolean().default(false),
})
export const employeePatchSchema = employeeSchema.partial()
export const MAX_IMPORT_ROWS = 300
export const employeeImportSchema = z.object({
  dryRun: z.boolean().default(false),
  /** When an Employee ID already exists: skip the row or update the existing record. */
  onDuplicate: z.enum(['skip', 'update']).default('skip'),
  rows: z.array(z.record(z.string(), z.string().max(254))).min(1).max(MAX_IMPORT_ROWS),
})
export const addEmployeesToGroupSchema = z.object({ employeeIds: z.array(z.uuid()).max(500).optional() })

// ---------- Notes, messages and gift preferences ----------
const noControl = (v: string) => [...v].every((ch) => ch === '\n' || ch.charCodeAt(0) >= 32)
const text = (max: number) => z.string().trim().max(max).refine(noControl, 'Text contains characters that are not allowed.')
export const NOTES_MAX = 100
export const organizerMessageSchema = z.object({
  kind: z.enum(['question', 'feedback', 'participation', 'request']),
  body: text(1000).pipe(z.string().min(1, 'Write a message first.')),
})
export const personalNoteSchema = z.object({ body: text(2000).pipe(z.string().min(1, 'Write a note first.')) })
export const giftPreferencesSchema = z.object({
  categories: text(200).default(''), hobbies: text(300).default(''), colours: text(100).default(''),
  preferences: text(500).default(''), specialRequests: text(500).default(''), importantInfo: text(500).default(''),
  productLink: z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? null : v), httpUrl.nullable()).optional().transform((v) => v ?? null),
  shareWithGiver: z.boolean().default(true),
})
export const adminNoteUpdateSchema = z.object({
  read: z.boolean().optional(),
  status: z.enum(['pending', 'resolved']).optional(),
  response: text(1000).optional(),
})

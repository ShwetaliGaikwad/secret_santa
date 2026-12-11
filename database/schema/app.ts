import { sql } from 'drizzle-orm'
import { boolean, check, date, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { user } from './auth'

const id = () => uuid('id').primaryKey().defaultRandom()
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
const updatedAt = () => timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()

export const groupStatus = pgEnum('group_status', ['draft', 'open', 'locked', 'draw_completed', 'completed', 'cancelled'])
export const memberStatus = pgEnum('member_status', ['invited', 'joined', 'guest'])
export const drawStatus = pgEnum('draw_status', ['pending', 'finalized', 'failed'])
export const priority = pgEnum('wishlist_priority', ['low', 'medium', 'high'])
export const notificationType = pgEnum('notification_type', [
  'group_invitation', 'participant_joined', 'draw_completed', 'assignment_available', 'new_message', 'exchange_reminder', 'event_completed',
])

export const profiles = pgTable('profiles', {
  id: id(),
  userId: text('user_id').notNull().unique().references(() => user.id, { onDelete: 'cascade' }),
  displayName: text('display_name').notNull(),
  avatar: text('avatar').notNull().default('🎅'),
  interests: text('interests').array().notNull().default(sql`'{}'::text[]`),
  /** Consent: lets the person assigned as my Secret Santa (and only them) see my saved shop gifts. Off by default. */
  shareWishlist: boolean('share_wishlist').notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

/** Server-verified guest identity. Only a SHA-256 hash of the cookie token is stored. */
export const guestSessions = pgTable('guest_sessions', {
  id: id(),
  tokenHash: text('token_hash').notNull().unique(),
  displayName: text('display_name').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: createdAt(),
})

export const groups = pgTable('groups', {
  id: id(),
  organizerId: text('organizer_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  exchangeDate: date('exchange_date', { mode: 'string' }).notNull(),
  location: text('location').notNull().default(''),
  minBudget: integer('min_budget').notNull().default(0),
  maxBudget: integer('max_budget').notNull().default(0),
  currency: text('currency').notNull().default('INR'),
  giftPreferences: text('gift_preferences').notNull().default(''),
  status: groupStatus('status').notNull().default('draft'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index('groups_organizer_idx').on(t.organizerId),
  check('groups_budget_chk', sql`${t.maxBudget} >= ${t.minBudget} AND ${t.minBudget} >= 0`),
])

/**
 * Company directory, owned by one organizer account. Deliberately separate from group_members:
 * an employee only becomes an event participant when the organizer adds opted-in employees to a group.
 */
export const employees = pgTable('employees', {
  id: id(),
  ownerId: text('owner_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  employeeCode: text('employee_code').notNull(),
  name: text('name').notNull(),
  email: text('email'),
  emailNormalized: text('email_normalized'),
  department: text('department').notNull().default(''),
  designation: text('designation').notNull().default(''),
  location: text('location').notNull().default(''),
  /** Opt-in to Secret Santa events. Only opted-in employees can be added to a draw. */
  optedIn: boolean('opted_in').notNull().default(false),
  /** SHA-256 of the individual access code. The code itself is shown to the administrator once and never stored. */
  accessCodeHash: text('access_code_hash'),
  failedAttempts: integer('failed_attempts').notNull().default(0),
  lockedUntil: timestamp('locked_until', { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  uniqueIndex('employees_owner_code_uq').on(t.ownerId, sql`lower(${t.employeeCode})`),
  uniqueIndex('employees_owner_name_uq').on(t.ownerId, sql`lower(${t.name})`),
  uniqueIndex('employees_owner_email_uq').on(t.ownerId, t.emailNormalized),
  index('employees_owner_dept_idx').on(t.ownerId, t.department),
])


export const groupMembers = pgTable('group_members', {
  id: id(),
  groupId: uuid('group_id').notNull().references(() => groups.id, { onDelete: 'cascade' }),
  userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
  guestSessionId: uuid('guest_session_id').references(() => guestSessions.id, { onDelete: 'set null' }),
  displayName: text('display_name').notNull(),
  email: text('email'),
  emailNormalized: text('email_normalized'),
  avatar: text('avatar').notNull().default('🎅'),
  /** Set when the person joined the company event by choosing their name from the official directory. */
  employeeId: uuid('employee_id').references(() => employees.id, { onDelete: 'set null' }),
  status: memberStatus('status').notNull().default('invited'),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex('members_group_user_uq').on(t.groupId, t.userId),
  uniqueIndex('members_group_guest_uq').on(t.groupId, t.guestSessionId),
  uniqueIndex('members_group_email_uq').on(t.groupId, t.emailNormalized),
  uniqueIndex('members_employee_uq').on(t.employeeId),
  uniqueIndex('members_group_name_uq').on(t.groupId, sql`lower(${t.displayName})`),
  index('members_user_idx').on(t.userId),
  index('members_guest_idx').on(t.guestSessionId),
  check('members_single_identity_chk', sql`NOT (${t.userId} IS NOT NULL AND ${t.guestSessionId} IS NOT NULL)`),
])

export const invitations = pgTable('invitations', {
  id: id(),
  groupId: uuid('group_id').notNull().references(() => groups.id, { onDelete: 'cascade' }),
  memberId: uuid('member_id').references(() => groupMembers.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  createdBy: text('created_by').notNull().references(() => user.id, { onDelete: 'cascade' }),
  maxUses: integer('max_uses').notNull().default(1),
  useCount: integer('use_count').notNull().default(0),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [index('invitations_group_idx').on(t.groupId), check('invitations_uses_chk', sql`${t.useCount} >= 0 AND ${t.useCount} <= ${t.maxUses}`)])

export const exclusions = pgTable('exclusions', {
  id: id(),
  groupId: uuid('group_id').notNull().references(() => groups.id, { onDelete: 'cascade' }),
  giverId: uuid('giver_id').notNull().references(() => groupMembers.id, { onDelete: 'cascade' }),
  receiverId: uuid('receiver_id').notNull().references(() => groupMembers.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex('exclusions_pair_uq').on(t.giverId, t.receiverId),
  index('exclusions_group_idx').on(t.groupId),
  check('exclusions_not_self_chk', sql`${t.giverId} <> ${t.receiverId}`),
])

/** One finalized draw per group, enforced by the unique index. */
export const drawSessions = pgTable('draw_sessions', {
  id: id(),
  groupId: uuid('group_id').notNull().references(() => groups.id, { onDelete: 'cascade' }),
  status: drawStatus('status').notNull().default('pending'),
  algorithm: text('algorithm').notNull().default('bipartite-random-v1'),
  createdBy: text('created_by').notNull().references(() => user.id),
  createdAt: createdAt(),
  finalizedAt: timestamp('finalized_at', { withTimezone: true }),
}, (t) => [uniqueIndex('draw_sessions_group_uq').on(t.groupId)])

export const assignments = pgTable('assignments', {
  id: id(),
  drawSessionId: uuid('draw_session_id').notNull().references(() => drawSessions.id, { onDelete: 'cascade' }),
  groupId: uuid('group_id').notNull().references(() => groups.id, { onDelete: 'cascade' }),
  giverId: uuid('giver_id').notNull().references(() => groupMembers.id, { onDelete: 'cascade' }),
  receiverId: uuid('receiver_id').notNull().references(() => groupMembers.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex('assignments_giver_uq').on(t.drawSessionId, t.giverId),
  uniqueIndex('assignments_receiver_uq').on(t.drawSessionId, t.receiverId),
  check('assignments_not_self_chk', sql`${t.giverId} <> ${t.receiverId}`),
])

export const wishlists = pgTable('wishlists', {
  id: id(),
  ownerUserId: text('owner_user_id').references(() => user.id, { onDelete: 'cascade' }),
  ownerMemberId: uuid('owner_member_id').references(() => groupMembers.id, { onDelete: 'cascade' }),
  groupId: uuid('group_id').references(() => groups.id, { onDelete: 'cascade' }),
  title: text('title').notNull().default('My wishlist'),
  createdAt: createdAt(),
}, (t) => [
  check('wishlists_owner_chk', sql`${t.ownerUserId} IS NOT NULL OR ${t.ownerMemberId} IS NOT NULL`),
  // One wishlist per member per group, so concurrent first-writes cannot create duplicates.
  uniqueIndex('wishlists_member_group_uq').on(t.ownerMemberId, t.groupId),
])

export const wishlistItems = pgTable('wishlist_items', {
  id: id(),
  wishlistId: uuid('wishlist_id').notNull().references(() => wishlists.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  url: text('url'),
  imageUrl: text('image_url'),
  estimatedPrice: integer('estimated_price'),
  priority: priority('priority').notNull().default('medium'),
  category: text('category'),
  /** Never serialized to API clients: reserver identity stays private. */
  reservedByMemberId: uuid('reserved_by_member_id').references(() => groupMembers.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index('wishlist_items_list_idx').on(t.wishlistId)])

/** Server-side thread keyed by giver/receiver. API responses expose only "mine" vs "theirs". */
export const messages = pgTable('messages', {
  id: id(),
  groupId: uuid('group_id').notNull().references(() => groups.id, { onDelete: 'cascade' }),
  giverId: uuid('giver_id').notNull().references(() => groupMembers.id, { onDelete: 'cascade' }),
  receiverId: uuid('receiver_id').notNull().references(() => groupMembers.id, { onDelete: 'cascade' }),
  senderIsGiver: integer('sender_is_giver').notNull(),
  body: text('body').notNull(),
  reaction: text('reaction'),
  readAt: timestamp('read_at', { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [index('messages_thread_idx').on(t.groupId, t.giverId, t.receiverId, t.createdAt), check('messages_len_chk', sql`char_length(${t.body}) <= 1000`)])

export const notifications = pgTable('notifications', {
  id: id(),
  userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
  guestSessionId: uuid('guest_session_id').references(() => guestSessions.id, { onDelete: 'cascade' }),
  type: notificationType('type').notNull(),
  title: text('title').notNull(),
  body: text('body').notNull().default(''),
  data: jsonb('data').$type<Record<string, unknown>>().notNull().default({}),
  readAt: timestamp('read_at', { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [index('notifications_user_idx').on(t.userId, t.createdAt)])

export const giftCatalogue = pgTable('gift_catalogue', {
  id: id(),
  /** Stable public key used in URLs and image paths. Null only for legacy rows. */
  slug: text('slug').unique(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  category: text('category').notNull(),
  interests: text('interests').array().notNull().default(sql`'{}'::text[]`),
  styles: text('styles').array().notNull().default(sql`'{}'::text[]`),
  colors: text('colors').array().notNull().default(sql`'{}'::text[]`),
  /** Rough estimate in INR; not a merchant price. */
  estimatedMin: integer('estimated_min').notNull(),
  estimatedMax: integer('estimated_max').notNull(),
  /** Single estimated INR price used for budget filtering and sorting. */
  price: integer('price').notNull().default(0),
  /** Stable asset path (served from /gifts). Illustrative artwork, not a merchant photo. */
  imageUrl: text('image_url').notNull().default(''),
  productUrl: text('product_url'),
  /** False until a merchant price has been checked. Prices are estimates otherwise. */
  priceVerified: boolean('price_verified').notNull().default(false),
  createdAt: createdAt(),
}, (t) => [index('gift_catalogue_price_idx').on(t.price), index('gift_catalogue_category_idx').on(t.category), check('gift_price_chk', sql`${t.estimatedMax} >= ${t.estimatedMin}`)])

/** A user's saved gifts from the Gift Shop. Ownership is the user id: no one else can read or edit a row. */
export const giftFavourites = pgTable('gift_favourites', {
  id: id(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  giftId: uuid('gift_id').notNull().references(() => giftCatalogue.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
}, (t) => [uniqueIndex('gift_favourites_user_gift_uq').on(t.userId, t.giftId), index('gift_favourites_user_idx').on(t.userId)])

export const giftRecommendationLogs = pgTable('gift_recommendation_logs', {
  id: id(),
  userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
  source: text('source').notNull(),
  input: jsonb('input').$type<Record<string, unknown>>().notNull(),
  resultCount: integer('result_count').notNull().default(0),
  createdAt: createdAt(),
})

export const auditLogs = pgTable('audit_logs', {
  id: id(),
  groupId: uuid('group_id').references(() => groups.id, { onDelete: 'set null' }),
  actorUserId: text('actor_user_id').references(() => user.id, { onDelete: 'set null' }),
  action: text('action').notNull(),
  metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: createdAt(),
}, (t) => [index('audit_group_idx').on(t.groupId, t.createdAt)])

/** The only administrator. Authority comes from this row, never from a name. The unique expression index allows at most one row. */
export const adminAccounts = pgTable('admin_accounts', {
  userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
}, () => [uniqueIndex('admin_accounts_single_uq').on(sql`(true)`)])

/** The single private company event: its group, and whether joining is open / the employee list is final. */
export const companyEvent = pgTable('company_event', {
  id: id(),
  groupId: uuid('group_id').notNull().unique().references(() => groups.id, { onDelete: 'cascade' }),
  adminUserId: text('admin_user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  joinOpen: boolean('join_open').notNull().default(false),
  listComplete: boolean('list_complete').notNull().default(false),
  createdAt: createdAt(),
}, () => [uniqueIndex('company_event_single_uq').on(sql`(true)`)])

/**
 * Anything a participant deliberately sends to the organizer: questions, feedback, requests, and personal notes they
 * chose to share (a COPY, so later edits or deletes of the private note never change or leak through here).
 */
export const organizerMessages = pgTable('organizer_messages', {
  id: id(),
  groupId: uuid('group_id').notNull().references(() => groups.id, { onDelete: 'cascade' }),
  memberId: uuid('member_id').notNull().references(() => groupMembers.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(), // question | feedback | participation | request | shared_note
  body: text('body').notNull(),
  adminReadAt: timestamp('admin_read_at', { withTimezone: true }),
  status: text('status').notNull().default('pending'), // pending | resolved
  response: text('response'),
  respondedAt: timestamp('responded_at', { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [
  index('organizer_messages_group_idx').on(t.groupId, t.createdAt),
  index('organizer_messages_member_idx').on(t.memberId),
  check('organizer_messages_kind_chk', sql`${t.kind} in ('question','feedback','participation','request','shared_note')`),
  check('organizer_messages_status_chk', sql`${t.status} in ('pending','resolved')`),
])

/** Private to the owner. No admin or organizer query reads this table; sharing writes a copy to organizer_messages. */
export const personalNotes = pgTable('personal_notes', {
  id: id(),
  memberId: uuid('member_id').notNull().references(() => groupMembers.id, { onDelete: 'cascade' }),
  body: text('body').notNull(),
  sharedAt: timestamp('shared_at', { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index('personal_notes_member_idx').on(t.memberId)])

/** One row per member. The organizer may review it; the assigned giver sees it only while share_with_giver is on. */
export const giftPreferences = pgTable('gift_preferences', {
  id: id(),
  memberId: uuid('member_id').notNull().references(() => groupMembers.id, { onDelete: 'cascade' }),
  categories: text('categories').notNull().default(''),
  hobbies: text('hobbies').notNull().default(''),
  colours: text('colours').notNull().default(''),
  preferences: text('preferences').notNull().default(''),
  specialRequests: text('special_requests').notNull().default(''),
  productLink: text('product_link'),
  importantInfo: text('important_info').notNull().default(''),
  shareWithGiver: boolean('share_with_giver').notNull().default(true),
  updatedAt: updatedAt(),
}, (t) => [uniqueIndex('gift_preferences_member_uq').on(t.memberId)])

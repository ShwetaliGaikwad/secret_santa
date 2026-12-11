export type GroupStatus = 'draft' | 'open' | 'locked' | 'draw_completed' | 'completed' | 'cancelled'
export type JoinStatus = 'invited' | 'joined' | 'guest'

export interface DraftParticipant { id: string; name: string; email?: string; avatar: string }
export interface DraftExclusion { giverId: string; receiverId: string }

export interface GroupDraft {
  name: string; description: string; exchangeDate: string; location: string
  minBudget: number; maxBudget: number; currency: string; giftPreferences: string
  participants: DraftParticipant[]; exclusions: DraftExclusion[]
}

export interface GroupSummary {
  id: string; name: string; description: string; exchangeDate: string; location: string
  minBudget: number; maxBudget: number; currency: string; giftPreferences: string
  status: GroupStatus; participantCount: number; invitedCount: number; role: 'organizer' | 'member'
}
export interface Member { id: string; displayName: string; avatar: string; status: JoinStatus; isOrganizer: boolean; email?: string | null }
export interface GroupDetail extends GroupSummary {
  myMemberId: string | null
  members: Member[]
  exclusions: { giverId: string; receiverId: string }[]
}
export interface Me {
  kind: 'user' | 'guest' | null
  isAdmin?: boolean
  name?: string; email?: string; displayName?: string
  profile?: { displayName: string; avatar: string; interests: string[] } | null
}

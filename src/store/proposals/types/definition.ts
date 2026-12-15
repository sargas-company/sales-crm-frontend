import type { AccountItem } from '../../accounts/accountsApi'
import type { PlatformItem } from '../../platforms/platformsApi'

export type ProposalStatus =
	| 'Draft'
	| 'Sent'
	| 'Viewed'
	| 'Replied'
	| 'Suspended'
	| 'Closed'
	| 'Won'
	| 'Lost'

export const PROPOSAL_STATUS_VALUES: ProposalStatus[] = [
	'Draft',
	'Sent',
	'Viewed',
	'Replied',
	'Suspended',
	'Closed',
	'Won',
	'Lost',
]

export const TERMINAL_PROPOSAL_STATUSES: ReadonlySet<ProposalStatus> = new Set([
	'Suspended',
	'Closed',
	'Won',
	'Lost',
])

export type ProposalType = 'Bid' | 'Invite' | 'DirectMessage'

export const PROPOSAL_TYPE_VALUES: ProposalType[] = ['Bid', 'Invite', 'DirectMessage']

export type BoostedStatus = 'Boosted' | 'Not Boosted' | 'Boosted Outbid'

export interface ProposalUser {
	id: string
	email: string
	firstName: string
	lastName: string
}

/** Lightweight follow-up summary carried on list rows (latest one). */
export interface ProposalLatestFollowupSummary {
	id: string
	occurredAt: string
}

export interface ProposalFollowup {
	id: string
	proposalId: string
	occurredAt: string
	note: string | null
	createdByUserId: string
	createdByUser: ProposalUser
	createdAt: string
	updatedAt: string
}

export interface ProposalStatusHistoryEntry {
	id: string
	proposalId: string
	status: ProposalStatus
	changedAt: string
	changedByUserId: string | null
	changedByUser: ProposalUser | null
	note: string | null
}

/** Minimal job-post fields surfaced on the proposal preview. */
export interface ProposalJobPost {
	id: string
	title: string | null
	jobUrl: string | null
	budget: string | null
	budgetMin: number | null
	budgetMax: number | null
	budgetCurrency: string | null
	budgetType: string | null
	country: string | null
	city: string | null
	experienceLevel: string | null
	hoursPerWeek: string | null
	postedAt: string | null
}

export interface ProposalItem {
	id: string
	title: string
	jobUrl: string | null
	status: ProposalStatus
	proposalType: ProposalType
	boosted: boolean
	followupsEnabled: boolean
	connects: number
	boostedConnects: number
	createdAt: string
	updatedAt: string
	sentAt: string | null
	closedAt: string | null
	comment: string | null
	coverLetter: string | null
	vacancy: string | null
	userId: string
	accountId: string | null
	platformId: string | null
	user: ProposalUser
	account: AccountItem | null
	platform: PlatformItem | null
	lead?: {
		id: string
		number: number
		firstName: string | null
		lastName: string | null
		companyName: string | null
	} | null
	jobPostId: string | null
	jobPost: ProposalJobPost | null
	statusHistory: ProposalStatusHistoryEntry[]
	followups: ProposalFollowup[]
}

/** Row shape returned by GET /proposals (list endpoint). */
export interface ProposalListRow extends Omit<ProposalItem, 'statusHistory' | 'followups'> {
	followups: ProposalLatestFollowupSummary[]
}

export interface ProposalListResponse {
	rows: ProposalListRow[]
	pagination: { limit: number; offset: number; total: number }
}

export interface ProposalListParams {
	type?: ProposalType
	statuses?: ProposalStatus[]
	search?: string
	createdFrom?: string
	createdTo?: string
	limit?: number
	offset?: number
	needsFollowup?: boolean
}

export interface UpdateProposalPayload {
	title?: string
	proposalType?: ProposalType
	status?: ProposalStatus
	jobUrl?: string
	boosted?: boolean
	connects?: number
	boostedConnects?: number
	coverLetter?: string
	vacancy?: string
	comment?: string
	/** UUID = link, null = unlink, undefined = untouched. */
	leadId?: string | null
}

export interface CreateProposalPayload {
	title: string
	proposalType: ProposalType
	jobUrl?: string
	comment?: string
	leadId?: string
}

export interface ProposalAnalyticsParams {
	from?: string
	to?: string
	type?: ProposalType
	userId?: string
}

export interface ProposalAnalyticsResponse {
	range: { from: string; to: string }
	total: number
	byStatus: Record<ProposalStatus, number>
	byType: Record<ProposalType, number>
	funnel: {
		sent: number
		viewed: number
		replied: number
		won: number
		lost: number
	}
	needsFollowup: number
	connectsSpent: number
	avgFollowupsPerProposal: number
	boost: {
		boostedCount: number
		unboostedCount: number
		baseConnects: number
		boostConnects: number
		avgConnectsPerProposal: number
		avgBoostConnectsOnBoosted: number
		boostedReplied: number
		boostedWon: number
		unboostedReplied: number
		unboostedWon: number
	}
	personal: {
		bidsSinceLastReply: number
		dailyBidCounts: Array<{ date: string; count: number }>
	}
}

export interface CreateFollowupPayload {
	occurredAt: string
	note?: string
}

export interface UpdateFollowupPayload {
	occurredAt?: string
	note?: string
}

/* ── Backward-compat exports (used by legacy mock slice) ─────────── */
export type ProposalList = ProposalItem

export interface ProposalPage {
	data: ProposalItem[]
	total: number
}

export interface ProposalState {
	data: Array<ProposalList>
	allData: Array<ProposalList>
	total: number
}

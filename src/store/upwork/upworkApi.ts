import { baseApi } from '../../api/baseApi'

export type UpworkChangeLogSection =
	| 'title'
	| 'overview'
	| 'skills'
	| 'portfolio'
	| 'project_catalog'
	| 'consultation'
	| 'certificate'
	| 'employment_history'
	| 'other_experience'

export const UPWORK_CHANGELOG_SECTIONS: UpworkChangeLogSection[] = [
	'title',
	'overview',
	'skills',
	'portfolio',
	'project_catalog',
	'consultation',
	'certificate',
	'employment_history',
	'other_experience',
]

/* Section labels — human-readable text for every section (enum
 * keys read fine with `_` → ` `, kept explicit for clarity). */
export const UPWORK_SECTION_LABEL: Record<UpworkChangeLogSection, string> = {
	title: 'title',
	overview: 'overview',
	skills: 'skills',
	portfolio: 'portfolio',
	project_catalog: 'project catalog',
	consultation: 'consultation',
	certificate: 'certificate',
	employment_history: 'employment history',
	other_experience: 'other experience',
}

export type UpworkProfileTier = 'primary' | 'secondary'

export const UPWORK_PROFILE_TIERS: UpworkProfileTier[] = ['primary', 'secondary']

export const UPWORK_PROFILE_TIER_LABEL: Record<UpworkProfileTier, string> = {
	primary: 'Primary',
	secondary: 'Secondary',
}

export interface UpworkProfile {
	id: string
	firstName: string
	lastName: string | null
	tier: UpworkProfileTier
	url: string | null
	note: string | null
	active: boolean
	createdAt: string
	updatedAt: string
}

export const upworkProfileName = (
	p: Pick<UpworkProfile, 'firstName' | 'lastName'>,
): string => `${p.firstName} ${p.lastName ?? ''}`.trim()

export interface UpworkChangeLog {
	id: string
	date: string
	profileId: string
	section: UpworkChangeLogSection
	note: string
	createdAt: string
	updatedAt: string
	profile: {
		id: string
		firstName: string
		lastName: string | null
	}
}

export interface UpworkKeyword {
	id: string
	profileId: string
	text: string
	isPrimary: boolean
	isActive: boolean
	createdAt: string
	updatedAt: string
}

export interface UpworkSnapshotPosition {
	id: string
	position: number
	keyword: {
		id: string
		text: string
		isPrimary: boolean
		isActive: boolean
	}
}

export interface UpworkSnapshot {
	id: string
	date: string
	profileId: string
	views: number
	invites: number
	directMessages: number
	createdAt: string
	updatedAt: string
	positions: UpworkSnapshotPosition[]
}

export interface UpworkReminder {
	key: string
	label: string
	severity: 'info' | 'warn'
	days: number
	context?: string
}

export interface UpworkAnalytics {
	profile: { id: string; name: string }
	weekly: Array<{
		weekStart: string
		views: number
		invites: number
		directMessages: number
	}>
	/* Daily position rows (from UpworkPosition, NOT snapshots) that
	 * feed the "Position per phrase" chart. Frontend picks a phrase
	 * and groups rows by clientProfileId for per-client lines. */
	positionsDaily: Array<{
		date: string
		clientProfileId: string
		phrase: string
		position: number
	}>
	positionClients: Array<{
		id: string
		firstName: string
		lastName: string | null
		country: string | null
		name: string
	}>
	positionPhrases: string[]
	changeLogMarkers: Array<{ date: string; section: string; note: string }>
	viewsPerInvite4w: {
		value: number | null
		warn: boolean
		threshold: number
		views: number
		invites: number
	}
}

export interface UpworkClientProfile {
	id: string
	firstName: string
	lastName: string | null
	country: string | null
	createdAt: string
	updatedAt: string
}

export const upworkClientProfileName = (
	c: Pick<UpworkClientProfile, 'firstName' | 'lastName'>,
): string => `${c.firstName} ${c.lastName ?? ''}`.trim()

export interface UpworkPosition {
	id: string
	date: string
	developerProfileId: string
	clientProfileId: string
	keywordId: string
	position: number
	createdAt: string
	updatedAt: string
	developerProfile: {
		id: string
		firstName: string
		lastName: string | null
	}
	clientProfile: {
		id: string
		firstName: string
		lastName: string | null
		country: string | null
	}
	keyword: {
		id: string
		text: string
	}
}

export const upworkApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		/* Profiles */
		listUpworkProfiles: builder.query<UpworkProfile[], void>({
			query: () => ({ url: '/upwork/profiles', method: 'GET' }),
			providesTags: ['UpworkProfile'],
		}),
		getUpworkProfile: builder.query<UpworkProfile, string>({
			query: (id) => ({ url: `/upwork/profiles/${id}`, method: 'GET' }),
			providesTags: ['UpworkProfile'],
		}),
		createUpworkProfile: builder.mutation<
			UpworkProfile,
			Omit<UpworkProfile, 'id' | 'createdAt' | 'updatedAt'>
		>({
			query: (body) => ({ url: '/upwork/profiles', method: 'POST', body }),
			invalidatesTags: ['UpworkProfile'],
		}),
		updateUpworkProfile: builder.mutation<
			UpworkProfile,
			{ id: string; patch: Partial<UpworkProfile> }
		>({
			query: ({ id, patch }) => ({
				url: `/upwork/profiles/${id}`,
				method: 'PATCH',
				body: patch,
			}),
			invalidatesTags: ['UpworkProfile'],
		}),
		deleteUpworkProfile: builder.mutation<void, string>({
			query: (id) => ({ url: `/upwork/profiles/${id}`, method: 'DELETE' }),
			invalidatesTags: ['UpworkProfile'],
		}),

		/* Change log */
		listUpworkChangeLog: builder.query<
			UpworkChangeLog[],
			{
				profileId?: string
				section?: UpworkChangeLogSection
				from?: string
				to?: string
			}
		>({
			query: (params) => ({ url: '/upwork/change-log', method: 'GET', params }),
			providesTags: ['UpworkChangeLog'],
		}),
		getUpworkChangeLog: builder.query<UpworkChangeLog, string>({
			query: (id) => ({ url: `/upwork/change-log/${id}`, method: 'GET' }),
			providesTags: ['UpworkChangeLog'],
		}),
		createUpworkChangeLog: builder.mutation<
			UpworkChangeLog,
			{
				date: string
				profileId: string
				section: UpworkChangeLogSection
				note: string
			}
		>({
			query: (body) => ({
				url: '/upwork/change-log',
				method: 'POST',
				body,
			}),
			invalidatesTags: ['UpworkChangeLog', 'UpworkReminders'],
		}),
		updateUpworkChangeLog: builder.mutation<
			UpworkChangeLog,
			{
				id: string
				patch: Partial<{
					date: string
					profileId: string
					section: UpworkChangeLogSection
					note: string
				}>
			}
		>({
			query: ({ id, patch }) => ({
				url: `/upwork/change-log/${id}`,
				method: 'PATCH',
				body: patch,
			}),
			invalidatesTags: ['UpworkChangeLog', 'UpworkReminders'],
		}),
		deleteUpworkChangeLog: builder.mutation<void, string>({
			query: (id) => ({ url: `/upwork/change-log/${id}`, method: 'DELETE' }),
			invalidatesTags: ['UpworkChangeLog', 'UpworkReminders'],
		}),

		/* Snapshots */
		listUpworkSnapshots: builder.query<
			UpworkSnapshot[],
			{ profileId?: string; from?: string; to?: string }
		>({
			query: (params) => ({
				url: '/upwork/snapshots',
				method: 'GET',
				params,
			}),
			providesTags: ['UpworkSnapshot'],
		}),
		getUpworkSnapshot: builder.query<UpworkSnapshot, string>({
			query: (id) => ({ url: `/upwork/snapshots/${id}`, method: 'GET' }),
			providesTags: (_r, _e, id) => [{ type: 'UpworkSnapshot', id }],
		}),
		createUpworkSnapshot: builder.mutation<
			UpworkSnapshot,
			{
				date: string
				profileId: string
				views: number
				invites: number
				directMessages: number
				positions?: Array<{ keywordId: string; position: number }>
			}
		>({
			query: (body) => ({
				url: '/upwork/snapshots',
				method: 'POST',
				body,
			}),
			invalidatesTags: ['UpworkSnapshot', 'UpworkReminders', 'UpworkAnalytics'],
		}),
		updateUpworkSnapshot: builder.mutation<
			UpworkSnapshot,
			{
				id: string
				patch: Partial<{
					date: string
					views: number
					invites: number
					directMessages: number
					positions: Array<{ keywordId: string; position: number }>
				}>
			}
		>({
			query: ({ id, patch }) => ({
				url: `/upwork/snapshots/${id}`,
				method: 'PATCH',
				body: patch,
			}),
			invalidatesTags: ['UpworkSnapshot', 'UpworkAnalytics'],
		}),
		deleteUpworkSnapshot: builder.mutation<void, string>({
			query: (id) => ({ url: `/upwork/snapshots/${id}`, method: 'DELETE' }),
			invalidatesTags: ['UpworkSnapshot', 'UpworkAnalytics'],
		}),

		/* Keywords (per-profile tracked-phrase catalogue). Primary flag
		 * is at-most-one per profile; archiving (isActive=false) keeps
		 * the keyword joinable from historical snapshots but hides it
		 * from the picker. */
		listUpworkKeywords: builder.query<UpworkKeyword[], string>({
			query: (profileId) => ({
				url: `/upwork/profiles/${profileId}/keywords`,
				method: 'GET',
			}),
			providesTags: (_r, _e, profileId) => [
				{ type: 'UpworkKeyword', id: profileId },
			],
		}),
		createUpworkKeyword: builder.mutation<
			UpworkKeyword,
			{ profileId: string; text: string; isPrimary?: boolean }
		>({
			query: ({ profileId, text, isPrimary }) => ({
				url: `/upwork/profiles/${profileId}/keywords`,
				method: 'POST',
				body: { text, isPrimary },
			}),
			invalidatesTags: (_r, _e, { profileId }) => [
				{ type: 'UpworkKeyword', id: profileId },
			],
		}),
		updateUpworkKeyword: builder.mutation<
			UpworkKeyword,
			{
				id: string
				profileId: string
				patch: Partial<{ text: string; isPrimary: boolean; isActive: boolean }>
			}
		>({
			query: ({ id, patch }) => ({
				url: `/upwork/keywords/${id}`,
				method: 'PATCH',
				body: patch,
			}),
			invalidatesTags: (_r, _e, { profileId }) => [
				{ type: 'UpworkKeyword', id: profileId },
				'UpworkSnapshot',
			],
		}),
		deleteUpworkKeyword: builder.mutation<
			{ id: string; archived: boolean },
			{ id: string; profileId: string }
		>({
			query: ({ id }) => ({
				url: `/upwork/keywords/${id}`,
				method: 'DELETE',
			}),
			invalidatesTags: (_r, _e, { profileId }) => [
				{ type: 'UpworkKeyword', id: profileId },
				'UpworkSnapshot',
			],
		}),

		/* Reminders */
		getUpworkReminders: builder.query<UpworkReminder[], string>({
			query: (profileId) => ({
				url: '/upwork/reminders',
				method: 'GET',
				params: { profileId },
			}),
			providesTags: ['UpworkReminders'],
		}),

		/* Analytics */
		getUpworkAnalytics: builder.query<
			UpworkAnalytics,
			{ profileId: string; from?: string; to?: string }
		>({
			query: (params) => ({
				url: '/upwork/analytics',
				method: 'GET',
				params,
			}),
			providesTags: ['UpworkAnalytics'],
		}),

		/* Upwork client profiles — Upwork-side accounts used to run
		 * Talent Search from. Separate directory from the CRM Client
		 * entity; only used as a label on daily position entries. */
		listUpworkClientProfiles: builder.query<UpworkClientProfile[], void>({
			query: () => ({ url: '/upwork/client-profiles', method: 'GET' }),
			providesTags: ['UpworkClientProfile'],
		}),
		getUpworkClientProfile: builder.query<UpworkClientProfile, string>({
			query: (id) => ({ url: `/upwork/client-profiles/${id}`, method: 'GET' }),
			providesTags: ['UpworkClientProfile'],
		}),
		createUpworkClientProfile: builder.mutation<
			UpworkClientProfile,
			{ firstName: string; lastName?: string; country?: string }
		>({
			query: (body) => ({
				url: '/upwork/client-profiles',
				method: 'POST',
				body,
			}),
			invalidatesTags: ['UpworkClientProfile'],
		}),
		updateUpworkClientProfile: builder.mutation<
			UpworkClientProfile,
			{
				id: string
				patch: Partial<{
					firstName: string
					lastName: string | null
					country: string | null
				}>
			}
		>({
			query: ({ id, patch }) => ({
				url: `/upwork/client-profiles/${id}`,
				method: 'PATCH',
				body: patch,
			}),
			invalidatesTags: ['UpworkClientProfile', 'UpworkPosition', 'UpworkAnalytics'],
		}),
		deleteUpworkClientProfile: builder.mutation<void, string>({
			query: (id) => ({
				url: `/upwork/client-profiles/${id}`,
				method: 'DELETE',
			}),
			invalidatesTags: ['UpworkClientProfile', 'UpworkAnalytics'],
		}),

		/* Daily position entries. One row per (date, developer,
		 * client, search query, position). */
		listUpworkPositions: builder.query<
			UpworkPosition[],
			{
				developerProfileId?: string
				clientProfileId?: string
				keywordId?: string
				from?: string
				to?: string
			}
		>({
			query: (params) => ({
				url: '/upwork/positions',
				method: 'GET',
				params,
			}),
			providesTags: ['UpworkPosition'],
		}),
		getUpworkPosition: builder.query<UpworkPosition, string>({
			query: (id) => ({ url: `/upwork/positions/${id}`, method: 'GET' }),
			providesTags: (_r, _e, id) => [{ type: 'UpworkPosition', id }],
		}),
		createUpworkPosition: builder.mutation<
			UpworkPosition,
			{
				date: string
				developerProfileId: string
				clientProfileId: string
				keywordId: string
				position: number
			}
		>({
			query: (body) => ({
				url: '/upwork/positions',
				method: 'POST',
				body,
			}),
			invalidatesTags: ['UpworkPosition', 'UpworkAnalytics'],
		}),
		/* Batch upsert — one call per (date, dev, client) with N
		 * (keyword, position) rows. Upserts by the unique quadruple so
		 * re-submits overwrite existing positions instead of 409-ing. */
		bulkUpsertUpworkPositions: builder.mutation<
			UpworkPosition[],
			{
				date: string
				developerProfileId: string
				clientProfileId: string
				rows: Array<{ keywordId: string; position: number }>
			}
		>({
			query: (body) => ({
				url: '/upwork/positions/bulk',
				method: 'POST',
				body,
			}),
			invalidatesTags: ['UpworkPosition', 'UpworkAnalytics'],
		}),
		updateUpworkPosition: builder.mutation<
			UpworkPosition,
			{
				id: string
				patch: Partial<{
					date: string
					developerProfileId: string
					clientProfileId: string
					keywordId: string
					position: number
				}>
			}
		>({
			query: ({ id, patch }) => ({
				url: `/upwork/positions/${id}`,
				method: 'PATCH',
				body: patch,
			}),
			invalidatesTags: ['UpworkPosition', 'UpworkAnalytics'],
		}),
		deleteUpworkPosition: builder.mutation<void, string>({
			query: (id) => ({ url: `/upwork/positions/${id}`, method: 'DELETE' }),
			invalidatesTags: ['UpworkPosition', 'UpworkAnalytics'],
		}),
	}),
})

export const {
	useListUpworkProfilesQuery,
	useGetUpworkProfileQuery,
	useCreateUpworkProfileMutation,
	useUpdateUpworkProfileMutation,
	useDeleteUpworkProfileMutation,
	useListUpworkChangeLogQuery,
	useGetUpworkChangeLogQuery,
	useCreateUpworkChangeLogMutation,
	useUpdateUpworkChangeLogMutation,
	useDeleteUpworkChangeLogMutation,
	useListUpworkSnapshotsQuery,
	useGetUpworkSnapshotQuery,
	useCreateUpworkSnapshotMutation,
	useUpdateUpworkSnapshotMutation,
	useDeleteUpworkSnapshotMutation,
	useListUpworkKeywordsQuery,
	useCreateUpworkKeywordMutation,
	useUpdateUpworkKeywordMutation,
	useDeleteUpworkKeywordMutation,
	useGetUpworkRemindersQuery,
	useGetUpworkAnalyticsQuery,
	useListUpworkClientProfilesQuery,
	useGetUpworkClientProfileQuery,
	useCreateUpworkClientProfileMutation,
	useUpdateUpworkClientProfileMutation,
	useDeleteUpworkClientProfileMutation,
	useListUpworkPositionsQuery,
	useGetUpworkPositionQuery,
	useCreateUpworkPositionMutation,
	useBulkUpsertUpworkPositionsMutation,
	useUpdateUpworkPositionMutation,
	useDeleteUpworkPositionMutation,
} = upworkApi

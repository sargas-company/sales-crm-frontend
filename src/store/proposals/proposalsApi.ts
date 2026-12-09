import { baseApi } from '../../api/baseApi'
import type {
	CreateFollowupPayload,
	CreateProposalPayload,
	ProposalAnalyticsParams,
	ProposalAnalyticsResponse,
	ProposalFollowup,
	ProposalItem,
	ProposalListParams,
	ProposalListResponse,
	UpdateFollowupPayload,
	UpdateProposalPayload,
} from './types/definition'

const buildListParams = (p: ProposalListParams) => {
	const out: Record<string, string | number | undefined> = {
		type: p.type,
		statuses: p.statuses?.length ? p.statuses.join(',') : undefined,
		search: p.search || undefined,
		createdFrom: p.createdFrom,
		createdTo: p.createdTo,
		limit: p.limit,
		offset: p.offset,
		needsFollowup: p.needsFollowup ? 'true' : undefined,
	}
	return out
}

export const proposalsApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getProposals: builder.query<ProposalListResponse, ProposalListParams>({
			query: (params) => ({ url: '/proposals', params: buildListParams(params) }),
			providesTags: ['Proposal'],
		}),

		getProposalById: builder.query<ProposalItem, string>({
			query: (id) => ({ url: `/proposals/${id}` }),
			providesTags: (_, __, id) => [{ type: 'Proposal', id }],
		}),

		createProposal: builder.mutation<ProposalItem, CreateProposalPayload>({
			query: (body) => ({ url: '/proposals', method: 'POST', body }),
			invalidatesTags: ['Proposal'],
		}),

		getProposalAnalytics: builder.query<ProposalAnalyticsResponse, ProposalAnalyticsParams>({
			query: (params) => ({
				url: '/proposals/analytics',
				params: {
					from: params.from,
					to: params.to,
					type: params.type,
					userId: params.userId,
				},
			}),
			providesTags: ['Proposal'],
		}),

		updateProposal: builder.mutation<ProposalItem, { id: string; body: UpdateProposalPayload }>({
			query: ({ id, body }) => ({ url: `/proposals/${id}`, method: 'PUT', body }),
			invalidatesTags: (_, __, arg) => ['Proposal', { type: 'Proposal', id: arg.id }],
		}),

		deleteProposal: builder.mutation<void, string>({
			query: (id) => ({ url: `/proposals/${id}`, method: 'DELETE' }),
			invalidatesTags: ['Proposal'],
		}),

		setProposalFollowupsEnabled: builder.mutation<ProposalItem, { id: string; enabled: boolean }>(
			{
				query: ({ id, enabled }) => ({
					url: `/proposals/${id}/followups-enabled`,
					method: 'PATCH',
					body: { enabled },
				}),
				invalidatesTags: (_, __, arg) => ['Proposal', { type: 'Proposal', id: arg.id }],
			}
		),

		/* ── Follow-ups ───────────────────────────────── */

		getProposalFollowups: builder.query<ProposalFollowup[], string>({
			query: (id) => ({ url: `/proposals/${id}/followups` }),
			providesTags: (_, __, id) => [{ type: 'ProposalFollowup', id }],
		}),

		createProposalFollowup: builder.mutation<
			ProposalFollowup,
			{ id: string; body: CreateFollowupPayload }
		>({
			query: ({ id, body }) => ({
				url: `/proposals/${id}/followups`,
				method: 'POST',
				body,
			}),
			invalidatesTags: (_, __, arg) => [
				{ type: 'ProposalFollowup', id: arg.id },
				{ type: 'Proposal', id: arg.id },
				'Proposal',
			],
		}),

		updateProposalFollowup: builder.mutation<
			ProposalFollowup,
			{ id: string; followupId: string; body: UpdateFollowupPayload }
		>({
			query: ({ id, followupId, body }) => ({
				url: `/proposals/${id}/followups/${followupId}`,
				method: 'PUT',
				body,
			}),
			invalidatesTags: (_, __, arg) => [
				{ type: 'ProposalFollowup', id: arg.id },
				{ type: 'Proposal', id: arg.id },
				'Proposal',
			],
		}),

		deleteProposalFollowup: builder.mutation<void, { id: string; followupId: string }>({
			query: ({ id, followupId }) => ({
				url: `/proposals/${id}/followups/${followupId}`,
				method: 'DELETE',
			}),
			invalidatesTags: (_, __, arg) => [
				{ type: 'ProposalFollowup', id: arg.id },
				{ type: 'Proposal', id: arg.id },
				'Proposal',
			],
		}),
	}),
})

export const {
	useGetProposalsQuery,
	useGetProposalByIdQuery,
	useCreateProposalMutation,
	useUpdateProposalMutation,
	useDeleteProposalMutation,
	useGetProposalFollowupsQuery,
	useCreateProposalFollowupMutation,
	useUpdateProposalFollowupMutation,
	useDeleteProposalFollowupMutation,
	useGetProposalAnalyticsQuery,
	useSetProposalFollowupsEnabledMutation,
} = proposalsApi

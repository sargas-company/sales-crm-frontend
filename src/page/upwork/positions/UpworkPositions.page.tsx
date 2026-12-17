import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
	AddRounded,
	ArrowDownwardRounded,
	ArrowUpwardRounded,
	ClearRounded,
	DeleteOutline,
	EditOutlined,
	FilterListOutlined,
	LeaderboardOutlined,
	ManageSearchOutlined,
	TrendingFlatRounded,
} from '@mui/icons-material'
import styled from 'styled-components'

import { ListPageShell } from '../../../components/_shared/ListPageShell'
import {
	Actions,
	DataTable,
	IconAction,
	TableSkeleton,
	type DataTableColumn,
	type SortState,
} from '../../../components/_shared/DataTable'
import ConfirmModal from '../../../components/_shared/ConfirmModal'
import PermissionGate from '../../../components/auth/PermissionGate'
import {
	BottomSlot,
	ClearBtn,
	FreshFiltersWrap as BaseFreshFiltersWrap,
	InlineField,
	InlineSelect,
} from '../../../components/_shared/filters/freshPaperFilters'
import { PrimarySolidButton } from '../../../components/_shared/formShell.styled'

import { JournalDateTimeCell } from '../_shared/cells'
import { ProfileLink } from '../_shared/ProfileLink'

import {
	upworkClientProfileName,
	upworkProfileName,
	useDeleteUpworkPositionMutation,
	useListUpworkClientProfilesQuery,
	useListUpworkKeywordsQuery,
	useListUpworkPositionsQuery,
	useListUpworkProfilesQuery,
	type UpworkPosition,
} from '../../../store/upwork/upworkApi'

const FreshFiltersWrap = styled(BaseFreshFiltersWrap)`
	width: 100%;
	box-sizing: border-box;
`

/* Breathing room between the three inline dropdowns so Developer /
 * Client / Query don't butt up against each other. BottomSlot
 * renders children edge-to-edge otherwise. */
const DropdownRow = styled.div`
	display: inline-flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 12px;
`

/* ─── Position trend cell — mirrors the Snapshots TrendCell but with
 *     inverted polarity (a smaller position is better, so an arrow
 *     DOWN is a gain / green). */
const TREND_TONE = {
	gain: '#166534',
	loss: '#991b1b',
	flat: '#475569',
	none: '#94a3b8',
}
const TrendWrap = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 14px;
`
const TrendArrow = styled.div<{ $t: 'gain' | 'loss' | 'flat' | 'none' }>`
	display: inline-flex;
	align-items: center;
	gap: 2px;
	min-width: 52px;
	font-family: 'Bricolage Grotesque', 'Inter', system-ui, sans-serif;
	font-size: 14px;
	font-weight: 700;
	line-height: 1;
	letter-spacing: -0.3px;
	font-variant-numeric: tabular-nums;
	color: ${({ $t }) => TREND_TONE[$t]};
	svg {
		font-size: 15px;
	}
`
const TrendValue = styled.span`
	font-family: 'Bricolage Grotesque', 'Inter', system-ui, sans-serif;
	font-size: 17px;
	font-weight: 900;
	letter-spacing: -0.5px;
	color: #0f172a;
	font-variant-numeric: tabular-nums;
	white-space: nowrap;
	line-height: 1;
`

/* For positions: current < previous = gain (we moved up in results). */
const PositionTrendCell = ({
	value,
	previous,
}: {
	value: number
	previous: number | null | undefined
}) => {
	const delta = previous == null ? null : value - previous
	const t: 'gain' | 'loss' | 'flat' | 'none' =
		delta == null ? 'none' : delta < 0 ? 'gain' : delta > 0 ? 'loss' : 'flat'
	return (
		<TrendWrap>
			<TrendArrow $t={t}>
				{delta == null ? (
					'·'
				) : t === 'gain' ? (
					<>
						<ArrowUpwardRounded />−{Math.abs(delta)}
					</>
				) : t === 'loss' ? (
					<>
						<ArrowDownwardRounded />+{delta}
					</>
				) : (
					<>
						<TrendingFlatRounded />0
					</>
				)}
			</TrendArrow>
			<TrendValue>{value}</TrendValue>
		</TrendWrap>
	)
}

/* Single-line search-query cell. The column grabs enough room to
 * show whichever query is longest; anything that still overflows
 * ellipses out with the full text in a tooltip. */
const QueryCell = styled.span`
	color: #0f172a;
	font-weight: 500;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
	display: inline-block;
	max-width: 100%;
`

const PAGE_SIZE = 20

const UpworkPositionsPage = () => {
	const nav = useNavigate()
	const [sp, setSp] = useSearchParams()

	const { data: devProfiles = [] } = useListUpworkProfilesQuery()
	const { data: clientProfiles = [] } = useListUpworkClientProfilesQuery()

	const devParam = sp.get('developer') ?? ''
	const clientParam = sp.get('client') ?? ''
	const keywordParam = sp.get('keyword') ?? ''

	/* Keyword catalogue is per-dev. Only show the picker when a
	 * developer is chosen; otherwise the backend has no way to scope
	 * it and the full union across devs would be noisy. */
	const { data: keywords = [] } = useListUpworkKeywordsQuery(devParam, {
		skip: !devParam,
	})

	const [page, setPage] = useState(1)
	const [sort, setSort] = useState<SortState | null>({
		key: 'date',
		direction: 'desc',
	})
	const [toDelete, setToDelete] = useState<UpworkPosition | null>(null)

	const { data: positions = [], isLoading, isError, refetch } =
		useListUpworkPositionsQuery({
			developerProfileId: devParam || undefined,
			clientProfileId: clientParam || undefined,
			keywordId: keywordParam || undefined,
		})
	const [del, { isLoading: deleting }] = useDeleteUpworkPositionMutation()

	useEffect(() => {
		setPage(1)
	}, [devParam, clientParam, keywordParam])

	const total = positions.length
	const paged = useMemo(
		() => positions.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
		[positions, page],
	)

	/* Previous-entry lookup for the trend cell: group by
	 * (dev, client, keyword), sort by date desc, each row's "previous"
	 * is the next older row in its group. */
	const prevById = useMemo(() => {
		const grouped = new Map<string, UpworkPosition[]>()
		for (const p of positions) {
			const k = `${p.developerProfileId}|${p.clientProfileId}|${p.keywordId}`
			const arr = grouped.get(k) ?? []
			arr.push(p)
			grouped.set(k, arr)
		}
		const map = new Map<string, UpworkPosition>()
		for (const arr of grouped.values()) {
			arr.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
			for (let i = 0; i < arr.length - 1; i++) map.set(arr[i].id, arr[i + 1])
		}
		return map
	}, [positions])

	const columns: DataTableColumn<UpworkPosition>[] = [
		{
			key: 'date',
			label: 'Date',
			sortable: true,
			sortValue: (r) => r.date,
			render: (r) => (
				<JournalDateTimeCell dateIso={r.date} createdAtIso={r.createdAt} />
			),
			skeleton: () => <TableSkeleton $w='140px' $h='13px' />,
		},
		{
			key: 'developer',
			label: 'Developer',
			sortable: true,
			sortValue: (r) => upworkProfileName(r.developerProfile),
			render: (r) => <ProfileLink profile={r.developerProfile} max={200} />,
			skeleton: () => <TableSkeleton $w='140px' $h='13px' />,
		},
		{
			key: 'client',
			label: 'Client profile',
			sortable: true,
			sortValue: (r) => upworkClientProfileName(r.clientProfile),
			render: (r) => (
				<span style={{ color: '#0f172a' }}>
					{upworkClientProfileName(r.clientProfile)}
				</span>
			),
			skeleton: () => <TableSkeleton $w='140px' $h='13px' />,
		},
		{
			key: 'keyword',
			label: 'Search query',
			sortable: true,
			minWidth: 220,
			sortValue: (r) => r.keyword.text,
			render: (r) => (
				<QueryCell title={r.keyword.text}>{r.keyword.text}</QueryCell>
			),
			skeleton: () => <TableSkeleton $w='200px' $h='13px' />,
		},
		{
			key: 'position',
			label: 'Position',
			sortable: true,
			sortValue: (r) => r.position,
			render: (r) => (
				<PositionTrendCell
					value={r.position}
					previous={prevById.get(r.id)?.position}
				/>
			),
			skeleton: () => <TableSkeleton $w='130px' $h='24px' />,
		},
		{
			key: 'actions',
			label: '',
			render: (r) => (
				<Actions>
					<PermissionGate permission='upwork:update'>
						<IconAction
							onClick={() => nav(`/upwork/positions/${r.id}/edit`)}
							title='Edit'
						>
							<EditOutlined fontSize='small' />
						</IconAction>
					</PermissionGate>
					<PermissionGate permission='upwork:delete'>
						<IconAction $danger onClick={() => setToDelete(r)} title='Delete'>
							<DeleteOutline fontSize='small' />
						</IconAction>
					</PermissionGate>
				</Actions>
			),
		},
	]

	const updateParam = (k: string, v: string) => {
		const next = new URLSearchParams(sp)
		if (v) next.set(k, v)
		else next.delete(k)
		/* Changing dev invalidates any chosen keyword — catalogue is
		 * per-dev, so the id won't match anything. */
		if (k === 'developer') next.delete('keyword')
		setSp(next, { replace: true })
	}

	const clearFilters = () => {
		setSp(new URLSearchParams(), { replace: true })
		setSort({ key: 'date', direction: 'desc' })
	}

	const hasFilters = !!(devParam || clientParam || keywordParam)
	const canCreate = devProfiles.length > 0 && clientProfiles.length > 0

	return (
		<>
			<ListPageShell
				crumbs={[
					{ label: 'Upwork', href: '/upwork/reminders' },
					{ label: 'Positions', current: true },
				]}
				icon={<LeaderboardOutlined />}
				title='Positions'
				subtitle='Daily Talent Search rank checks — one row per date, developer, client and query.'
				action={
					<PermissionGate permission='upwork:create'>
						<PrimarySolidButton
							onClick={() =>
								nav(
									devProfiles.length === 0
										? '/upwork/profiles/new'
										: clientProfiles.length === 0
											? '/upwork/client-profiles/new'
											: '/upwork/positions/new',
								)
							}
							title={
								!canCreate
									? 'Create a developer profile and a client profile first'
									: 'Record a new position entry'
							}
						>
							<AddRounded fontSize='small' />
							{devProfiles.length === 0
								? 'Create developer'
								: clientProfiles.length === 0
									? 'Create client'
									: 'New position'}
						</PrimarySolidButton>
					</PermissionGate>
				}
				filters={
					<FreshFiltersWrap role='region' aria-label='Position filters'>
						<div className='filter-lead'>
							<span className='lead-icon'>
								<FilterListOutlined />
							</span>
							<div className='lead-text'>
								<span className='top'>Entries</span>
								<span className='bot'>{total} rows</span>
							</div>
						</div>

						<BottomSlot>
							<DropdownRow>
								<InlineField>
									<span className='l'>Developer</span>
									<InlineSelect
										value={devParam}
										onChange={(e) => updateParam('developer', e.target.value)}
									>
										<option value=''>All developers</option>
										{devProfiles.map((p) => (
											<option key={p.id} value={p.id}>
												{upworkProfileName(p)}
											</option>
										))}
									</InlineSelect>
								</InlineField>

								<InlineField>
									<span className='l'>Client</span>
									<InlineSelect
										value={clientParam}
										onChange={(e) => updateParam('client', e.target.value)}
									>
										<option value=''>All clients</option>
										{clientProfiles.map((c) => (
											<option key={c.id} value={c.id}>
												{upworkClientProfileName(c)}
											</option>
										))}
									</InlineSelect>
								</InlineField>

								<InlineField>
									<span className='l'>Search query</span>
									<InlineSelect
										value={keywordParam}
										onChange={(e) => updateParam('keyword', e.target.value)}
										disabled={!devParam}
										title={
											!devParam
												? 'Pick a developer first to filter by query'
												: undefined
										}
									>
										<option value=''>
											{devParam ? 'All queries' : 'Pick a developer first'}
										</option>
										{keywords
											.filter((k) => k.isActive)
											.map((k) => (
												<option key={k.id} value={k.id}>
													{k.text}
												</option>
											))}
									</InlineSelect>
								</InlineField>
							</DropdownRow>
						</BottomSlot>

						<div className='filter-spacer' style={{ flex: 1 }} />

						<ClearBtn type='button' onClick={clearFilters} disabled={!hasFilters}>
							<ClearRounded style={{ fontSize: 15 }} />
							Clear
						</ClearBtn>
					</FreshFiltersWrap>
				}
			>
				<DataTable<UpworkPosition>
					columns={columns}
					rows={paged}
					rowKey={(r) => r.id}
					isLoading={isLoading}
					isError={isError}
					onRetry={refetch}
					searchActive={hasFilters}
					emptyIcon={<ManageSearchOutlined />}
					emptyTitle='No positions tracked yet.'
					emptyTitleSearch='No positions match the current filters.'
					sort={sort}
					onSortChange={(next) => {
						setSort(next)
						setPage(1)
					}}
					pagination={{
						page,
						pageSize: PAGE_SIZE,
						total,
						onPageChange: setPage,
					}}
				/>
			</ListPageShell>

			{toDelete && (
				<ConfirmModal
					icon={<DeleteOutline />}
					iconTone='danger'
					confirmColor='error'
					title='Delete position entry?'
					description={
						<>
							Delete the entry for{' '}
							<strong>{toDelete.date.slice(0, 10)}</strong>,{' '}
							<strong>
								{upworkProfileName(toDelete.developerProfile)}
							</strong>
							, <em>{toDelete.keyword.text}</em>? This cannot be undone.
						</>
					}
					confirmLabel='Delete'
					confirmLoadingLabel='Deleting…'
					isLoading={deleting}
					onConfirm={async () => {
						await del(toDelete.id).unwrap()
						setToDelete(null)
					}}
					onClose={() => setToDelete(null)}
				/>
			)}
		</>
	)
}

export default UpworkPositionsPage

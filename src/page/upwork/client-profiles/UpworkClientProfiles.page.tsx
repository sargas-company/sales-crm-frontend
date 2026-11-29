import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
	AddRounded,
	BusinessCenterOutlined,
	ClearRounded,
	DeleteOutline,
	EditOutlined,
	FilterListOutlined,
	LocationOffOutlined,
	LocationOnOutlined,
	SearchOutlined,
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
	ClearBtn,
	FreshFiltersWrap as BaseFreshFiltersWrap,
	SearchPill,
} from '../../../components/_shared/filters/freshPaperFilters'
import { PrimarySolidButton } from '../../../components/_shared/formShell.styled'
import { countryDisplayName, locationFlag } from '../../../utils/location'

import { DateTimeCell, EmptyBadge } from '../_shared/cells'
import {
	upworkClientProfileName,
	useDeleteUpworkClientProfileMutation,
	useListUpworkClientProfilesQuery,
	type UpworkClientProfile,
} from '../../../store/upwork/upworkApi'

const FreshFiltersWrap = styled(BaseFreshFiltersWrap)`
	width: 100%;
	box-sizing: border-box;
	margin-bottom: 20px;
`

const SecondRow = styled.div`
	flex-basis: 100%;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	margin-top: 10px;
`

/* Country-with-flag cell — mirrors the JobPost LocationCell shape
 * (pin + flag + country name) at a slightly compact scale because
 * client profiles don't carry a city dimension. */
const LocationCell = styled.span`
	display: inline-flex;
	align-items: center;
	gap: 8px;
	font-size: 14px;
	line-height: 1.3;
	min-width: 0;

	.pin {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 22px;
		height: 22px;
		border-radius: 5px;
		background: rgba(15, 23, 42, 0.04);
		color: rgba(15, 23, 42, 0.55);
		flex-shrink: 0;
		svg {
			font-size: 15px;
		}
	}
	.flag {
		font-size: 17px;
		line-height: 1;
		color: initial;
	}
	.name {
		color: #0f172a;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
`

const PAGE_SIZE = 20

const UpworkClientProfilesPage = () => {
	const nav = useNavigate()
	const [sp, setSp] = useSearchParams()
	const searchParam = sp.get('q') ?? ''
	const [searchInput, setSearchInput] = useState(searchParam)
	const [page, setPage] = useState(1)
	const [sort, setSort] = useState<SortState | null>({
		key: 'name',
		direction: 'asc',
	})
	const [toDelete, setToDelete] = useState<UpworkClientProfile | null>(null)

	const search = searchInput.trim().toLowerCase()

	const { data: all = [], isLoading, isError, refetch } =
		useListUpworkClientProfilesQuery()
	const [del, { isLoading: deleting }] = useDeleteUpworkClientProfileMutation()

	const filtered = useMemo(() => {
		if (!search) return all
		return all.filter((c) =>
			[c.firstName, c.lastName ?? '', c.country ?? '']
				.join(' ')
				.toLowerCase()
				.includes(search),
		)
	}, [all, search])

	const total = filtered.length
	const paged = useMemo(
		() => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
		[filtered, page],
	)

	const updateSearch = (v: string) => {
		setSearchInput(v)
		const next = new URLSearchParams(sp)
		if (v.trim()) next.set('q', v.trim())
		else next.delete('q')
		setSp(next, { replace: true })
		setPage(1)
	}

	const clearFilters = () => {
		updateSearch('')
		setSort({ key: 'name', direction: 'asc' })
	}

	const columns: DataTableColumn<UpworkClientProfile>[] = [
		{
			key: 'name',
			label: 'Name',
			sortable: true,
			sortValue: (r) => upworkClientProfileName(r),
			render: (r) => (
				<span
					style={{
						fontWeight: 600,
						color: '#0f172a',
						whiteSpace: 'nowrap',
					}}
				>
					{upworkClientProfileName(r)}
				</span>
			),
			skeleton: () => <TableSkeleton $w='160px' $h='13px' />,
		},
		{
			key: 'country',
			label: 'Location',
			sortable: true,
			minWidth: 160,
			sortValue: (r) => countryDisplayName(r.country) ?? '',
			render: (r) => {
				const name = countryDisplayName(r.country)
				if (!name) {
					return (
						<EmptyBadge title='No country on file'>
							<LocationOffOutlined />
							no country
						</EmptyBadge>
					)
				}
				const flag = locationFlag(r.country)
				return (
					<LocationCell>
						<span className='pin'>
							{flag ? (
								<span className='flag'>{flag}</span>
							) : (
								<LocationOnOutlined />
							)}
						</span>
						<span className='name'>{name}</span>
					</LocationCell>
				)
			},
			skeleton: () => <TableSkeleton $w='120px' $h='13px' />,
		},
		{
			key: 'createdAt',
			label: 'Created',
			sortable: true,
			minWidth: 130,
			sortValue: (r) => r.createdAt,
			render: (r) => <DateTimeCell iso={r.createdAt} />,
			skeleton: () => <TableSkeleton $w='110px' $h='13px' />,
		},
		{
			key: 'updatedAt',
			label: 'Updated',
			sortable: true,
			minWidth: 130,
			sortValue: (r) => r.updatedAt,
			render: (r) => <DateTimeCell iso={r.updatedAt} />,
			skeleton: () => <TableSkeleton $w='110px' $h='13px' />,
		},
		{
			key: 'actions',
			label: '',
			render: (r) => (
				<Actions>
					<PermissionGate permission='upwork:update'>
						<IconAction
							onClick={() => nav(`/upwork/client-profiles/${r.id}/edit`)}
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

	return (
		<>
			<ListPageShell
				crumbs={[
					{ label: 'Upwork', href: '/upwork/reminders' },
					{ label: 'Client Profiles', current: true },
				]}
				icon={<BusinessCenterOutlined />}
				title='Client Profiles'
				subtitle='Upwork-side client accounts used to run Talent Search from.'
				action={
					<PermissionGate permission='upwork:create'>
						<PrimarySolidButton onClick={() => nav('/upwork/client-profiles/new')}>
							<AddRounded fontSize='small' />
							New client profile
						</PrimarySolidButton>
					</PermissionGate>
				}
				filters={
					<FreshFiltersWrap role='region' aria-label='Client profile filters'>
						<div className='filter-lead'>
							<span className='lead-icon'>
								<FilterListOutlined />
							</span>
							<div className='lead-text'>
								<span className='top'>Entries</span>
								<span className='bot'>{total} rows</span>
							</div>
						</div>
						<SecondRow>
							<SearchPill>
								<SearchOutlined className='ico' />
								<input
									value={searchInput}
									onChange={(e) => updateSearch(e.target.value)}
									placeholder='Search by name or country'
									aria-label='Search client profiles'
								/>
							</SearchPill>
							<ClearBtn
								type='button'
								onClick={clearFilters}
								disabled={!search}
							>
								<ClearRounded style={{ fontSize: 15 }} />
								Clear
							</ClearBtn>
						</SecondRow>
					</FreshFiltersWrap>
				}
			>
				<DataTable<UpworkClientProfile>
					columns={columns}
					rows={paged}
					rowKey={(r) => r.id}
					isLoading={isLoading}
					isError={isError}
					onRetry={refetch}
					searchActive={!!search}
					emptyIcon={<BusinessCenterOutlined />}
					emptyTitle='No client profiles yet.'
					emptyTitleSearch='No client profiles match the current filter.'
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
					title='Delete client profile?'
					description={
						<>
							Delete <strong>{upworkClientProfileName(toDelete)}</strong>?
							Profiles with existing position entries cannot be deleted.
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

export default UpworkClientProfilesPage

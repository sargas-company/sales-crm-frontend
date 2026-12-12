import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import styled, { css, keyframes } from 'styled-components'
import type { ElementType } from 'react'
import {
	AddRounded,
	AutoAwesomeOutlined,
	BlockOutlined,
	AccessTimeFilledRounded,
	BoltRounded,
	BusinessCenterOutlined,
	CancelOutlined,
	DoDisturbOnOutlined,
	PriorityHighRounded,
	ChatBubbleOutlineRounded,
	ClearRounded,
	DeleteOutline,
	DraftsOutlined,
	EditOutlined,
	EmojiEventsOutlined,
	MailOutlineRounded,
	NotificationsActiveRounded,
	NotificationsOffOutlined,
	OpenInNewRounded,
	PauseCircleOutlined,
	ReplyRounded,
	SearchOutlined,
	SendRounded,
	VisibilityOutlined,
} from '@mui/icons-material'
import { Tooltip } from '@mui/material'

import { T } from '../../../components/sales-analytics/_shared/tokens'
import {
	Actions,
	DataTable,
	IconAction,
	TableSkeleton,
} from '../../../components/_shared/DataTable'
import type { DataTableColumn, DataTableSelection } from '../../../components/_shared/DataTable'
import BulkActionBar from '../../../components/_shared/BulkActionBar'
import ConfirmModal from '../../../components/_shared/ConfirmModal'
import { useToast } from '../../../context/toast/ToastContext'
import PermissionGate from '../../../components/auth/PermissionGate'
import usePermissions from '../../../hooks/usePermissions'
import {
	useCreateProposalMutation,
	useDeleteProposalMutation,
	useGetProposalsQuery,
	useSetProposalFollowupsEnabledMutation,
} from '../../../store/proposals/proposalsApi'
import type {
	ProposalListRow,
	ProposalStatus,
	ProposalType,
} from '../../../store/proposals/types/definition'
import { PROPOSAL_TYPE_VALUES } from '../../../store/proposals/types/definition'
import { formatDate } from '../../../utils/format'
import { formatDateTimeSec } from '../../../utils/formatDate'
import useDebouncedValue from '../../../hooks/useDebouncedValue'
import { TapeIndicator, TapePill, TapePills } from '../../analytics/filters/filters.styled'
import {
	ClearBtn,
	InlineField,
	InlineSelect,
	SearchPill,
} from '../../../components/_shared/filters/freshPaperFilters'

const PAGE_SIZE = 20

type StatusPreset = {
	value: string
	label: string
	statuses?: ProposalStatus[]
}

const STATUS_PRESETS: StatusPreset[] = [
	{ value: '', label: 'All' },
	{ value: 'active', label: 'Active', statuses: ['Draft', 'Sent', 'Viewed', 'Replied'] },
	{ value: 'Won', label: 'Won', statuses: ['Won'] },
	{ value: 'Lost', label: 'Lost', statuses: ['Lost'] },
	{ value: 'Suspended', label: 'Suspended', statuses: ['Suspended'] },
	{ value: 'Closed', label: 'Closed', statuses: ['Closed'] },
]

const STATUS_ICON: Record<ProposalStatus, ElementType> = {
	Draft: DraftsOutlined,
	Sent: SendRounded,
	Viewed: VisibilityOutlined,
	Replied: ReplyRounded,
	Suspended: PauseCircleOutlined,
	Closed: BlockOutlined,
	Won: EmojiEventsOutlined,
	Lost: CancelOutlined,
}

const TYPE_ICON: Record<ProposalType, ElementType> = {
	Bid: SendRounded,
	Invite: MailOutlineRounded,
	DirectMessage: ChatBubbleOutlineRounded,
}

const ProposalList = () => {
	const navigate = useNavigate()
	const { showToast } = useToast()
	const { hasAll } = usePermissions()
	const canDelete = hasAll(['proposals:delete'])
	const [sp, setSp] = useSearchParams()

	const searchParam = sp.get('q') ?? ''
	const typeParam = (sp.get('type') as ProposalType | null) ?? null
	const presetParam = sp.get('preset') ?? ''
	const needsFollowupParam = sp.get('needs_followup') === '1'

	const [searchInput, setSearchInput] = useState(searchParam)
	const search = useDebouncedValue(searchInput.trim(), 300)
	const [page, setPage] = useState(1)

	// Selection + bulk delete state.
	const [selected, setSelected] = useState<Set<string>>(new Set())
	const [bulkOpen, setBulkOpen] = useState(false)
	const [bulkDeleting, setBulkDeleting] = useState(false)
	const [deleteProposal] = useDeleteProposalMutation()
	const [setFollowupsEnabled] = useSetProposalFollowupsEnabledMutation()
	const canManageFollowup = hasAll(['proposals:manage_followup'])
	const [followupTarget, setFollowupTarget] = useState<{
		id: string
		title: string
		nextOn: boolean
	} | null>(null)
	const [followupClosing, setFollowupClosing] = useState(false)
	// Owned busy flag — not RTK Query's — so the button spinner stays
	// visible without any flicker between "request done" and "modal
	// starts fading out".
	const [followupBusy, setFollowupBusy] = useState(false)
	const runFollowupToggle = async () => {
		if (!followupTarget) return
		setFollowupBusy(true)
		try {
			// Spinner holds for at least 500ms so the click registers.
			await Promise.all([
				setFollowupsEnabled({
					id: followupTarget.id,
					enabled: followupTarget.nextOn,
				}).unwrap(),
				new Promise((r) => setTimeout(r, 500)),
			])
			// Another 500ms before starting the exit animation — gives
			// the eye a moment to register the "done" state.
			await new Promise((r) => setTimeout(r, 500))
			setFollowupClosing(true)
			// `onClose` of ConfirmModal clears busy + target after the
			// fade-out animation finishes.
		} catch {
			setFollowupBusy(false)
		}
	}
	const [createProposal, { isLoading: isCreating }] = useCreateProposalMutation()
	const [createOpen, setCreateOpen] = useState(false)
	const [createTitle, setCreateTitle] = useState('')
	const [createType, setCreateType] = useState<ProposalType>('Invite')
	const [createJobUrl, setCreateJobUrl] = useState('')

	useEffect(() => {
		setPage(1)
	}, [search, typeParam, presetParam, needsFollowupParam])

	useEffect(() => {
		const next = new URLSearchParams(sp)
		if (search) next.set('q', search)
		else next.delete('q')
		if (typeParam) next.set('type', typeParam)
		else next.delete('type')
		if (presetParam) next.set('preset', presetParam)
		else next.delete('preset')
		if (needsFollowupParam) next.set('needs_followup', '1')
		else next.delete('needs_followup')
		setSp(next, { replace: true })
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [search, typeParam, presetParam, needsFollowupParam])

	const statusesForQuery: ProposalStatus[] | undefined = useMemo(() => {
		const preset = STATUS_PRESETS.find((p) => p.value === presetParam)
		return preset?.statuses
	}, [presetParam])

	const offset = (page - 1) * PAGE_SIZE

	const {
		data: freshData,
		isLoading,
		isError,
		refetch,
	} = useGetProposalsQuery({
		type: typeParam ?? undefined,
		statuses: statusesForQuery,
		search: search || undefined,
		limit: PAGE_SIZE,
		offset,
		needsFollowup: needsFollowupParam || undefined,
	})

	// Sticky data: keep the last successful response visible while a
	// filter/page switch is in flight. Prevents the empty-flash + row
	// collapse that would otherwise jerk the table on every click.
	const [stickyData, setStickyData] = useState<typeof freshData>(undefined)
	useEffect(() => {
		if (freshData) setStickyData(freshData)
	}, [freshData])
	const data = freshData ?? stickyData

	const rows = data?.rows ?? []
	const total = data?.pagination?.total ?? 0

	// Keep the selection pruned to ids that still exist in the view.
	useEffect(() => {
		if (selected.size === 0) return
		const live = new Set(rows.map((r) => r.id))
		let changed = false
		const next = new Set<string>()
		for (const id of selected) {
			if (live.has(id)) next.add(id)
			else changed = true
		}
		if (changed) setSelected(next)
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [rows.map((r) => r.id).join('|')])

	const activePresetLabel = STATUS_PRESETS.find((p) => p.value === presetParam)?.label ?? 'All'

	const activeFilterCount =
		(searchInput.trim() ? 1 : 0) +
		(presetParam ? 1 : 0) +
		(typeParam ? 1 : 0) +
		(needsFollowupParam ? 1 : 0)

	const clearAll = () => {
		setSearchInput('')
		const next = new URLSearchParams()
		setSp(next, { replace: true })
	}

	// Sliding tape indicator for the status preset bar.
	const pillsRef = useRef<HTMLDivElement>(null)
	const [ind, setInd] = useState<{ left: number; width: number; opacity: number }>({
		left: 0,
		width: 0,
		opacity: 0,
	})
	useLayoutEffect(() => {
		if (!pillsRef.current) return
		const el = pillsRef.current.querySelector<HTMLButtonElement>('[data-active="true"]')
		if (el) setInd({ left: el.offsetLeft, width: el.offsetWidth, opacity: 1 })
	}, [presetParam])

	const selection: DataTableSelection<ProposalListRow> | undefined = canDelete
		? {
				selected,
				onToggleRow: (id, next) => {
					setSelected((prev) => {
						const n = new Set(prev)
						if (next) n.add(id)
						else n.delete(id)
						return n
					})
				},
				onToggleAllOnPage: (pageRows, next) => {
					setSelected((prev) => {
						const n = new Set(prev)
						for (const r of pageRows) {
							if (next) n.add(r.id)
							else n.delete(r.id)
						}
						return n
					})
				},
			}
		: undefined

	const resetCreateDraft = () => {
		setCreateTitle('')
		setCreateType('Invite')
		setCreateJobUrl('')
	}

	const handleCreate = async () => {
		const title = createTitle.trim()
		if (!title) {
			showToast('Title is required', 'warning')
			return
		}
		try {
			const created = await createProposal({
				title,
				proposalType: createType,
				jobUrl: createJobUrl.trim() || undefined,
			}).unwrap()
			setCreateOpen(false)
			resetCreateDraft()
			navigate(`/proposal/preview/${created.id}?edit=1`)
		} catch {
			showToast('Failed to create proposal', 'error')
		}
	}

	const runBulkDelete = async () => {
		setBulkDeleting(true)
		const ids = Array.from(selected)
		let ok = 0
		for (const id of ids) {
			try {
				await deleteProposal(id).unwrap()
				ok += 1
			} catch {
				/* swallow — toast at the end */
			}
		}
		setBulkDeleting(false)
		setBulkOpen(false)
		setSelected(new Set())
		if (ok === ids.length) showToast(`Deleted ${ok} proposal${ok === 1 ? '' : 's'}`, 'success')
		else showToast(`Deleted ${ok} of ${ids.length} proposals`, 'warning')
	}

	const columns: DataTableColumn<ProposalListRow>[] = useMemo(
		() => [
			{
				key: 'title',
				label: 'Title',
				minWidth: 420,
				sortable: true,
				sortValue: (r) => r.title ?? '',
				render: (r) => (
					<TitleRow>
						<TitleLink type='button' onClick={() => navigate(`/proposal/preview/${r.id}`)}>
							{r.title || 'Untitled proposal'}
						</TitleLink>
						{r.jobUrl && (
							<Tooltip title='Open original job'>
								<a
									href={r.jobUrl}
									target='_blank'
									rel='noopener noreferrer'
									className='job-link'
									onClick={(e) => e.stopPropagation()}
								>
									<OpenInNewRounded fontSize='inherit' />
								</a>
							</Tooltip>
						)}
					</TitleRow>
				),
				skeleton: (i) => <TableSkeleton $w={`${260 + ((i * 41) % 160)}px`} $h='14px' />,
			},
			{
				key: 'type',
				label: 'Type',
				minWidth: 160,
				sortable: true,
				sortValue: (r) => r.proposalType,
				render: (r) => {
					const Icon = TYPE_ICON[r.proposalType]
					return (
						<TypePill $type={r.proposalType}>
							<Icon sx={{ fontSize: 13 }} />
							{typeLabel(r.proposalType)}
						</TypePill>
					)
				},
				skeleton: () => <TableSkeleton $w='110px' $h='22px' style={{ borderRadius: 999 }} />,
			},
			{
				key: 'status',
				label: 'Status',
				minWidth: 140,
				sortable: true,
				sortValue: (r) => r.status,
				render: (r) => {
					const Icon = STATUS_ICON[r.status]
					return (
						<StatusPill $status={r.status}>
							<Icon sx={{ fontSize: 13 }} />
							{r.status}
						</StatusPill>
					)
				},
				skeleton: () => <TableSkeleton $w='90px' $h='22px' style={{ borderRadius: 999 }} />,
			},
			{
				key: 'connects',
				label: 'Connects',
				minWidth: 110,
				sortable: true,
				sortValue: (r) => r.connects,
				render: (r) => (
					<ConnectsCell>
						<BoltRounded sx={{ fontSize: 18 }} />
						<span className='num'>{r.connects}</span>
					</ConnectsCell>
				),
				skeleton: () => <TableSkeleton $w='50px' $h='13px' />,
			},
			{
				key: 'boosted',
				label: 'Boosted',
				minWidth: 110,
				sortable: true,
				sortValue: (r) => (r.boosted ? r.boostedConnects : -1),
				render: (r) =>
					r.boosted && r.boostedConnects > 0 ? (
						<BoostStub>
							<span className='l'>
								<BoltRounded sx={{ fontSize: 11 }} />
							</span>
							<span className='r'>+{r.boostedConnects}</span>
						</BoostStub>
					) : (
						<EmptyBadge>no boost</EmptyBadge>
					),
				skeleton: () => <TableSkeleton $w='50px' $h='13px' />,
			},
			{
				key: 'followupsEnabled',
				label: 'Follow-up',
				minWidth: 220,
				sortable: true,
				sortValue: (r) =>
					!r.followupsEnabled
						? -1
						: followupDial(r).health === 'stale'
							? 0
							: followupDial(r).health === 'due'
								? 1
								: 2,
				render: (r) => <FollowupCell row={r} />,
				skeleton: () => <TableSkeleton $w='170px' $h='44px' style={{ borderRadius: 10 }} />,
			},
			{
				key: 'followup',
				label: 'Last follow-up',
				minWidth: 170,
				render: (r) => {
					const latest = r.followups?.[0]
					if (!latest) return <EmptyBadge>no follow-up</EmptyBadge>
					return <DateTimeCell iso={latest.occurredAt} />
				},
				skeleton: () => <TableSkeleton $w='120px' $h='13px' />,
			},
			{
				key: 'createdAt',
				label: 'Created',
				minWidth: 170,
				sortable: true,
				sortValue: (r) => new Date(r.createdAt),
				render: (r) => <DateTimeCell iso={r.createdAt} />,
				skeleton: () => <TableSkeleton $w='120px' $h='13px' />,
			},
			{
				key: 'actions',
				label: 'Actions',
				render: (r) => (
					<Actions>
						<Tooltip title='View'>
							<IconAction
								type='button'
								onClick={() => navigate(`/proposal/preview/${r.id}`)}
								aria-label='View proposal'
							>
								<VisibilityOutlined />
							</IconAction>
						</Tooltip>
						<PermissionGate permission='proposals:update'>
							<Tooltip title='Edit'>
								<IconAction
									type='button'
									onClick={() => navigate(`/proposal/preview/${r.id}?edit=1`)}
									aria-label='Edit proposal'
								>
									<EditOutlined />
								</IconAction>
							</Tooltip>
						</PermissionGate>
						{canManageFollowup &&
							(() => {
								const lockedForBid =
									r.proposalType === 'Bid' && r.status !== 'Replied'
								const tooltip = lockedForBid
									? 'Follow-ups become available once the Bid is Replied'
									: r.followupsEnabled
										? 'Turn follow-ups off'
										: 'Turn follow-ups on'
								return (
									<Tooltip title={tooltip}>
										<IconAction
											type='button'
											onClick={() => {
												if (lockedForBid) return
												setFollowupTarget({
													id: r.id,
													title: r.title,
													nextOn: !r.followupsEnabled,
												})
											}}
											disabled={lockedForBid}
											aria-label={tooltip}
										>
											{r.followupsEnabled ? (
												<NotificationsActiveRounded />
											) : (
												<NotificationsOffOutlined />
											)}
										</IconAction>
									</Tooltip>
								)
							})()}
						<PermissionGate permission='proposals:delete'>
							<Tooltip title='Delete'>
								<IconAction
									type='button'
									$danger
									onClick={() => {
										setSelected(new Set([r.id]))
										setBulkOpen(true)
									}}
									aria-label='Delete proposal'
								>
									<DeleteOutline />
								</IconAction>
							</Tooltip>
						</PermissionGate>
					</Actions>
				),
			},
		],
		[navigate, canManageFollowup]
	)

	return (
		<>
			<ViewFade>
				<ShellCard>
					<ShellInner>
						<Crumbs>
							<span className='crumb-dot' aria-hidden='true' />
							<span className='crumb-parent'>Proposals</span>
							<span className='crumb-sep' aria-hidden='true'>
								/
							</span>
							<span className='current'>List</span>
						</Crumbs>

						<PageHead>
							<div className='title'>
								<HeadIcon>
									<BusinessCenterOutlined />
								</HeadIcon>
								<div className='title-text'>
									<h1>Proposals</h1>
									<p>Bids, invites and direct-message proposals created from job posts.</p>
								</div>
							</div>
							<PermissionGate permission='proposals:create'>
								<NewProposalBtn type='button' onClick={() => setCreateOpen(true)}>
									<AddRounded sx={{ fontSize: 18 }} />
									New proposal
								</NewProposalBtn>
							</PermissionGate>
						</PageHead>

						<FiltersBlock role='region' aria-label='Proposal filters'>
							<TopFilterRow>
								<DecisionGroup>
									<div className='filter-lead'>
										<span className='lead-icon'>
											<AutoAwesomeOutlined />
										</span>
										<div className='lead-text'>
											<span className='top'>Status</span>
											<span className='bot'>{activePresetLabel}</span>
										</div>
									</div>

									<TapePills ref={pillsRef} role='tablist' aria-label='Status'>
										<TapeIndicator
											style={{
												transform: `translateX(${ind.left}px) rotate(-1.2deg)`,
												width: `${ind.width}px`,
												opacity: ind.opacity,
											}}
										/>
										{STATUS_PRESETS.map((opt) => (
											<TapePill
												key={opt.value || 'all'}
												type='button'
												role='tab'
												data-active={presetParam === opt.value || undefined}
												aria-selected={presetParam === opt.value}
												$active={presetParam === opt.value}
												onClick={() => {
													const next = new URLSearchParams(sp)
													if (opt.value) next.set('preset', opt.value)
													else next.delete('preset')
													setSp(next, { replace: true })
												}}
											>
												{opt.label}
											</TapePill>
										))}
									</TapePills>
								</DecisionGroup>

								<BulkBarSlot aria-live='polite'>
									<BulkActionBar
										persistent
										count={selected.size}
										onClear={() => setSelected(new Set())}
										onConfirm={() => setBulkOpen(true)}
										isLoading={bulkDeleting}
										hideDelete={!canDelete}
									/>
								</BulkBarSlot>
							</TopFilterRow>

							<BottomFilterRow>
								<FollowupToggle $active={needsFollowupParam}>
									<input
										type='checkbox'
										checked={needsFollowupParam}
										onChange={(e) => {
											const next = new URLSearchParams(sp)
											if (e.target.checked) next.set('needs_followup', '1')
											else next.delete('needs_followup')
											setSp(next, { replace: true })
										}}
									/>
									Needs follow-up
								</FollowupToggle>

								<InlineField>
									<span className='l'>Type</span>
									<InlineSelect
										value={typeParam ?? ''}
										onChange={(e) => {
											const v = (e.target.value as ProposalType) || ''
											const next = new URLSearchParams(sp)
											if (v) next.set('type', v)
											else next.delete('type')
											setSp(next, { replace: true })
										}}
									>
										<option value=''>Any</option>
										{PROPOSAL_TYPE_VALUES.map((t) => (
											<option key={t} value={t}>
												{typeLabel(t)}
											</option>
										))}
									</InlineSelect>
								</InlineField>

								<SearchPill className='search'>
									<SearchOutlined className='ico' />
									<input
										type='text'
										name='search-proposal'
										placeholder='Search title or job URL'
										value={searchInput}
										onChange={(e) => setSearchInput(e.target.value)}
										aria-label='Search proposals'
									/>
								</SearchPill>

								<ClearBtn
									className='clear'
									type='button'
									onClick={clearAll}
									disabled={activeFilterCount === 0}
								>
									<ClearRounded style={{ fontSize: 15 }} />
									Clear
								</ClearBtn>
							</BottomFilterRow>
						</FiltersBlock>

						<TableWrap>
							<DataTable
								columns={columns}
								rows={rows}
								rowKey={(r) => r.id}
								isLoading={isLoading}
								isError={isError}
								onRetry={refetch}
								searchActive={activeFilterCount > 0}
								emptyIcon={<SearchOutlined />}
								emptyTitle='No proposals yet — create one from a job post.'
								emptyTitleSearch='No proposals match the filter.'
								pagination={{
									page,
									pageSize: PAGE_SIZE,
									total,
									onPageChange: setPage,
								}}
								selection={selection}
							/>
						</TableWrap>
					</ShellInner>
				</ShellCard>
			</ViewFade>

			{bulkOpen && (
				<ConfirmModal
					icon={<DeleteOutline />}
					iconTone='danger'
					title={`Delete ${selected.size} proposal${selected.size === 1 ? '' : 's'}?`}
					description='This cannot be undone.'
					confirmLabel='Delete'
					confirmLoadingLabel='Deleting…'
					confirmColor='error'
					onClose={() => setBulkOpen(false)}
					onConfirm={runBulkDelete}
					isLoading={bulkDeleting}
				/>
			)}

			{followupTarget && (
				<ConfirmModal
					icon={
						followupTarget.nextOn ? (
							<NotificationsActiveRounded />
						) : (
							<NotificationsOffOutlined />
						)
					}
					iconTone='primary'
					title={
						followupTarget.nextOn
							? 'Turn follow-up tracking ON?'
							: 'Turn follow-up tracking OFF?'
					}
					description={
						followupTarget.nextOn
							? `"${followupTarget.title}" will start counting toward "Needs follow-up" when it goes stale.`
							: `"${followupTarget.title}" will stop counting toward "Needs follow-up" and existing reminders won't fire for it.`
					}
					confirmLabel={followupTarget.nextOn ? 'Turn on' : 'Turn off'}
					confirmLoadingLabel='Saving…'
					confirmColor='primary'
					onClose={() => {
						setFollowupTarget(null)
						setFollowupClosing(false)
						setFollowupBusy(false)
					}}
					onConfirm={runFollowupToggle}
					isLoading={followupBusy}
					forceClose={followupClosing}
				/>
			)}

			{createOpen && (
				<CreateModalBackdrop onClick={() => (isCreating ? undefined : setCreateOpen(false))}>
					<CreateModal onClick={(e) => e.stopPropagation()}>
						<CreateHead>
							<AddRounded sx={{ fontSize: 18 }} />
							New proposal
						</CreateHead>
						<CreateBody>
							<CreateField>
								<label>Title</label>
								<input
									type='text'
									value={createTitle}
									onChange={(e) => setCreateTitle(e.target.value)}
									placeholder='Short, descriptive title'
									autoFocus
									maxLength={240}
								/>
							</CreateField>
							<CreateField>
								<label>Type</label>
								<select
									value={createType}
									onChange={(e) => setCreateType(e.target.value as ProposalType)}
								>
									{PROPOSAL_TYPE_VALUES.filter((t) => t !== 'Bid').map((t) => (
										<option key={t} value={t}>
											{typeLabel(t)}
										</option>
									))}
								</select>
							</CreateField>
							<CreateField>
								<label>Job URL (optional)</label>
								<input
									type='text'
									value={createJobUrl}
									onChange={(e) => setCreateJobUrl(e.target.value)}
									placeholder='https://www.upwork.com/jobs/~01…'
								/>
							</CreateField>
						</CreateBody>
						<CreateFooter>
							<CreateCancel
								type='button'
								onClick={() => setCreateOpen(false)}
								disabled={isCreating}
							>
								Cancel
							</CreateCancel>
							<CreateConfirm
								type='button'
								onClick={handleCreate}
								disabled={isCreating || !createTitle.trim()}
							>
								{isCreating ? 'Creating…' : 'Create'}
							</CreateConfirm>
						</CreateFooter>
					</CreateModal>
				</CreateModalBackdrop>
			)}
		</>
	)
}

export default ProposalList

/* ── Styled ───────────────────────────────────────────────────── */

const fadeUp = keyframes`
	from { opacity: 0; transform: translateY(6px); }
	to   { opacity: 1; transform: translateY(0); }
`

const ViewFade = styled.div`
	animation: ${fadeUp} 240ms ${T.ease};
`

const ShellCard = styled.div`
	position: relative;
	background: ${T.cardBg};
	border-radius: ${T.radiusLg};
	box-shadow:
		0 1px 2px rgba(15, 23, 42, 0.04),
		0 12px 40px rgba(39, 36, 45, 0.06);
	overflow: hidden;
`

const ShellInner = styled.div`
	padding: 30px 32px 32px;
	display: flex;
	flex-direction: column;
	gap: 22px;

	@media (max-width: 767px) {
		padding: 22px 18px 24px;
		gap: 18px;
	}
`

const Crumbs = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 8px;
	font-size: 12.5px;
	color: ${T.textMuted};

	.crumb-dot {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: ${T.primary};
	}
	.crumb-sep {
		opacity: 0.4;
	}
	.crumb-parent {
		color: ${T.textSecondary};
	}
	.current {
		color: ${T.textSecondary};
		font-weight: 600;
	}
`

const PageHead = styled.header`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 20px;
	flex-wrap: wrap;
	padding-bottom: 22px;
	border-bottom: 1px solid ${T.divider};

	.title {
		display: inline-flex;
		align-items: center;
		gap: 18px;
		min-width: 0;
	}
	.title-text {
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-width: 0;
	}
	.title-text h1 {
		margin: 0;
		font-size: 34px;
		font-weight: 700;
		letter-spacing: -0.8px;
		line-height: 1.05;
		color: ${T.textStrong};
	}
	.title-text p {
		margin: 0;
		font-size: 14px;
		line-height: 1.5;
		color: ${T.textSecondary};
		max-width: 62ch;
	}

	@media (max-width: 720px) {
		.title-text h1 {
			font-size: 28px;
			letter-spacing: -0.5px;
		}
	}
`

const HeadIcon = styled.span`
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 52px;
	height: 52px;
	border-radius: 14px;
	background: ${T.primaryTint};
	color: ${T.primary};
	flex-shrink: 0;

	svg {
		font-size: 28px;
	}
`

const FiltersBlock = styled.div`
	display: flex;
	flex-direction: column;
	gap: 14px;
`

const TopFilterRow = styled.div`
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 12px 16px;
	min-height: 56px;
`

const DecisionGroup = styled.div`
	display: inline-flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 10px 14px;
	flex: 1 1 auto;
	min-width: 0;

	.filter-lead {
		display: inline-flex;
		align-items: center;
		gap: 12px;
		padding-right: 22px;
		border-right: 1px solid rgba(36, 30, 22, 0.08);
	}
	.filter-lead .lead-icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 40px;
		height: 40px;
		border-radius: 11px;
		background: #241e16;
		color: #fdfaf2;
		transition:
			transform 300ms cubic-bezier(0.34, 1.56, 0.64, 1),
			background 220ms ease;
	}
	.filter-lead .lead-icon svg {
		font-size: 20px;
		transition: transform 300ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.filter-lead:hover .lead-icon {
		transform: rotate(-6deg) scale(1.08);
		background: #e85d2f;
	}
	.filter-lead .lead-text {
		display: flex;
		flex-direction: column;
		line-height: 1.15;
		min-width: 78px;
	}
	.filter-lead .lead-text .top {
		font-family: 'Fraunces', 'Georgia', serif;
		font-variation-settings: 'opsz' 36;
		font-size: 17px;
		font-weight: 600;
		color: #241e16;
		letter-spacing: -0.2px;
	}
	.filter-lead .lead-text .bot {
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-variant-numeric: tabular-nums;
		font-size: 10.5px;
		color: #7d6e5d;
		letter-spacing: 0.7px;
		text-transform: uppercase;
		margin-top: 3px;
		white-space: nowrap;
		transition: color 200ms ease;
	}
	.filter-lead:hover .lead-text .bot {
		color: #e85d2f;
	}
`

const BottomFilterRow = styled.div`
	display: flex;
	flex-wrap: wrap;
	align-items: flex-end;
	gap: 10px 12px;

	.search {
		flex: 0 0 auto;
		min-width: 180px;
	}
	.search input {
		width: 180px;
	}

	.clear {
		margin-left: auto;
	}
`

const BulkBarSlot = styled.div`
	flex: 0 0 640px;
	max-width: 640px;
	margin-left: auto;
	display: flex;
	align-items: center;
	justify-content: flex-end;
	min-height: 56px;
	overflow: hidden;

	@media (max-width: 1180px) {
		flex: 0 0 100%;
		max-width: 100%;
		justify-content: flex-start;
	}
`

const TableWrap = styled.div``

/* Primary CTA in the page header. Solid primary fill + white
 * glyph so it reads as the main positive action on the page. */
const NewProposalBtn = styled.button`
	appearance: none;
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 9px 16px;
	border: none;
	border-radius: 10px;
	background: ${T.primary};
	color: #fff;
	font: inherit;
	font-size: 13px;
	font-weight: 700;
	cursor: pointer;
	box-shadow: 0 1px 2px rgba(3, 105, 161, 0.12);
	transition:
		filter 160ms ease,
		transform 160ms ease;

	&:hover {
		filter: brightness(1.06);
		transform: translateY(-1px);
	}
`

/* ── Create-proposal modal ───────────────────────────────── */

const CreateModalBackdrop = styled.div`
	position: fixed;
	inset: 0;
	background: rgba(15, 23, 42, 0.42);
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 24px;
	z-index: 1300;
`

const CreateModal = styled.div`
	width: 100%;
	max-width: 440px;
	background: ${T.cardBg};
	border-radius: 16px;
	box-shadow: 0 24px 48px -12px rgba(15, 23, 42, 0.25);
	display: flex;
	flex-direction: column;
`

const CreateHead = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 8px;
	padding: 18px 22px;
	border-bottom: 1px solid ${T.border};
	font-size: 15px;
	font-weight: 700;
	color: ${T.textStrong};

	svg {
		color: ${T.primary};
	}
`

const CreateBody = styled.div`
	display: flex;
	flex-direction: column;
	gap: 14px;
	padding: 18px 22px 10px;
`

const CreateField = styled.label`
	display: flex;
	flex-direction: column;
	gap: 6px;
	font-size: 13px;

	label {
		color: ${T.textSecondary};
		font-weight: 600;
		font-size: 11px;
		letter-spacing: 0.2px;
		text-transform: uppercase;
	}

	input,
	select {
		padding: 10px 12px;
		border: 1px solid ${T.border};
		border-radius: 10px;
		background: ${T.cardBg};
		color: ${T.textStrong};
		font: inherit;
		font-size: 13.5px;
	}
	input:focus,
	select:focus {
		outline: none;
		border-color: ${T.primary};
		box-shadow: 0 0 0 3px rgba(3, 105, 161, 0.1);
	}
`

const CreateFooter = styled.div`
	display: flex;
	justify-content: flex-end;
	gap: 8px;
	padding: 14px 22px 20px;
`

const CreateCancel = styled.button`
	padding: 9px 16px;
	border: 1px solid ${T.border};
	border-radius: 10px;
	background: ${T.cardBg};
	color: ${T.textStrong};
	font: inherit;
	font-size: 13px;
	cursor: pointer;

	&:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
`

const CreateConfirm = styled.button`
	padding: 9px 18px;
	border: none;
	border-radius: 10px;
	background: ${T.primary};
	color: #fff;
	font: inherit;
	font-size: 13px;
	font-weight: 700;
	cursor: pointer;

	&:hover:not(:disabled) {
		filter: brightness(1.06);
	}
	&:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
`

const TitleRow = styled.div`
	display: flex;
	align-items: center;
	gap: 8px;
	min-width: 0;
	width: 100%;

	.job-link {
		display: inline-flex;
		align-items: center;
		color: ${T.textSecondary};
		font-size: 14px;
		flex-shrink: 0;
		&:hover {
			color: ${T.primary};
		}
	}
`

const TitleLink = styled.button`
	background: none;
	border: none;
	padding: 0;
	font-family: inherit;
	font-size: 14.5px;
	font-weight: 500;
	color: ${T.textStrong};
	cursor: pointer;
	text-align: left;
	line-height: 1.4;
	display: -webkit-box;
	-webkit-line-clamp: 2;
	-webkit-box-orient: vertical;
	overflow: hidden;
	flex: 1;
	min-width: 0;

	&:hover {
		color: ${T.primary};
	}
`

const Num = styled.span`
	font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
	font-size: 14px;
	font-weight: 700;
	color: ${T.textStrong};
	font-variant-numeric: tabular-nums;

	.unit {
		font-weight: 400;
		color: ${T.textSecondary};
		margin-left: 1px;
	}
`

/* Connects cell — flat primary-blue bolt glyph + big mono number.
 * No surrounding tile; the bolt alone carries the Connects accent. */
const ConnectsCell = styled.span`
	display: inline-flex;
	align-items: center;
	gap: 6px;

	svg {
		color: ${T.primary};
	}

	.num {
		font-family:
			'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
		font-size: 14px;
		font-weight: 700;
		color: ${T.textStrong};
		font-variant-numeric: tabular-nums;
	}
`

/* Boost "ticket stub" — primary-blue palette: same hue family as
 * the Sent status pill and the brand accent so the chip reads as
 * part of our design system rather than a one-off warning label.
 * Pairs cleanly with the orange Connects stamp (complementary). */
/* Boost "ticket stub" — flat primary-tint palette matching the
 * other chips (Status "Sent", Type "Bid") on the row. The number
 * compartment has no fill, so it borrows the row's own surface
 * colour and the chip reads as naturally embedded in the cell. */
const BoostStub = styled.span`
	display: inline-flex;
	align-items: stretch;
	gap: 0;
	border-radius: 8px;
	overflow: hidden;
	border: 1px solid rgba(3, 105, 161, 0.3);
	color: ${T.primary};
	font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
	font-size: 12.5px;
	font-weight: 800;
	letter-spacing: 0.1px;
	font-variant-numeric: tabular-nums;
	white-space: nowrap;

	.l {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 2px 7px;
		background: ${T.primary};
		color: #ffffff;
	}
	.r {
		display: inline-flex;
		align-items: center;
		padding: 2px 10px;
		background: transparent;
	}
`

/* Status pill — mirrors `JobPostList.StatusPill` so the two tables
 * read as one design system. Palette matches the proposal flow:
 * Draft amber · Sent blue · Viewed purple · Replied green ·
 * Suspended orange · Closed slate · Won strong green · Lost red. */
const StatusPill = styled.span<{ $status: string }>`
	display: inline-flex;
	align-items: center;
	gap: 5px;
	padding: 4px 10px 4px 8px;
	border-radius: 999px;
	font-size: 11px;
	font-weight: 700;
	text-transform: uppercase;
	letter-spacing: 0.4px;
	white-space: nowrap;

	svg {
		opacity: 0.9;
	}
	background: ${({ $status }) => {
		switch ($status) {
			case 'Draft':
				return 'rgba(245, 158, 11, 0.16)'
			case 'Sent':
				return 'rgba(3, 105, 161, 0.12)'
			case 'Viewed':
				return 'rgba(124, 58, 237, 0.12)'
			case 'Replied':
				return 'rgba(34, 197, 94, 0.14)'
			case 'Suspended':
				return 'rgba(237, 108, 2, 0.14)'
			case 'Closed':
				return 'rgba(100, 116, 139, 0.14)'
			case 'Won':
				return 'rgba(15, 157, 88, 0.16)'
			case 'Lost':
				return 'rgba(239, 68, 68, 0.14)'
			default:
				return 'rgba(148, 163, 184, 0.18)'
		}
	}};
	color: ${({ $status }) => {
		switch ($status) {
			case 'Draft':
				return '#a26608'
			case 'Sent':
				return T.primary
			case 'Viewed':
				return '#6d28d9'
			case 'Replied':
				return '#15803d'
			case 'Suspended':
				return '#b45309'
			case 'Closed':
				return '#475569'
			case 'Won':
				return '#0f6d42'
			case 'Lost':
				return '#b91c1c'
			default:
				return '#475569'
		}
	}};
`

const TypePill = styled.span<{ $type: ProposalType }>`
	display: inline-flex;
	align-items: center;
	gap: 5px;
	padding: 4px 10px 4px 8px;
	border-radius: 999px;
	font-size: 11px;
	font-weight: 700;
	text-transform: uppercase;
	letter-spacing: 0.4px;
	white-space: nowrap;

	svg {
		opacity: 0.9;
	}
	background: ${({ $type }) =>
		$type === 'Bid'
			? 'rgba(3, 105, 161, 0.1)'
			: $type === 'Invite'
				? 'rgba(13, 148, 136, 0.12)'
				: 'rgba(219, 39, 119, 0.12)'};
	color: ${({ $type }) =>
		$type === 'Bid' ? T.primary : $type === 'Invite' ? '#0f766e' : '#be185d'};
`

/* Follow-up filter pill — matches the Fresh-Paper look of
 * `InlineSelect` and `SearchPill`: 42px min-height, 1.5px rule,
 * white bg, PAPER_INK hover. The checkbox is a compact square
 * styled to feel at home next to the other paper controls. */
const FollowupToggle = styled.label<{ $active: boolean }>`
	display: inline-flex;
	align-items: center;
	gap: 10px;
	box-sizing: border-box;
	min-height: 42px;
	padding: 0 16px;
	border: 1.5px solid rgba(36, 30, 22, 0.14);
	border-radius: 999px;
	background: #ffffff;
	cursor: pointer;
	font: inherit;
	font-size: 13px;
	font-weight: 600;
	color: #241e16;
	user-select: none;
	align-self: flex-end;
	white-space: nowrap;
	transition: border-color 180ms ease;

	&:hover {
		border-color: #241e16;
	}

	input {
		appearance: none;
		-webkit-appearance: none;
		width: 16px;
		height: 16px;
		border-radius: 4px;
		border: 1.5px solid rgba(36, 30, 22, 0.35);
		background: #ffffff;
		cursor: pointer;
		position: relative;
		transition:
			background 140ms ease,
			border-color 140ms ease;
		flex-shrink: 0;
	}
	input:checked {
		background: #241e16;
		border-color: #241e16;
	}
	input:checked::after {
		content: '';
		position: absolute;
		inset: 1.5px 4px 4px 3.5px;
		border-left: 2px solid #ffffff;
		border-bottom: 2px solid #ffffff;
		transform: rotate(-45deg);
	}
`

/* ── Follow-up dial — one visual, four states ──────────────── */

type FollowupHealth = 'off' | 'fresh' | 'due' | 'stale'
const DIAL_SIZE = 44
const DIAL_R = 18
const DIAL_C = 2 * Math.PI * DIAL_R
const STALE_DAYS = 7

/* Derive follow-up health from the row.
 *  off     → tracking turned off (super-admin flag)
 *  stale   → Replied with NO recent follow-up (>= 7 days quiet)
 *  due     → Replied with a follow-up 4–7 days ago (urgency warm)
 *  fresh   → everything else when tracking is on
 */
const followupDial = (
	r: ProposalListRow
): { health: FollowupHealth; daysSinceTouch: number | null; pct: number } => {
	if (!r.followupsEnabled) return { health: 'off', daysSinceTouch: null, pct: 0 }
	const last = r.followups?.[0]
	const lastAt = last ? new Date(last.occurredAt).getTime() : null
	const now = Date.now()
	const days = lastAt == null ? null : (now - lastAt) / (1000 * 60 * 60 * 24)
	if (r.status === 'Replied') {
		if (days == null || days >= STALE_DAYS)
			return { health: 'stale', daysSinceTouch: days, pct: 1 }
		if (days >= 4) return { health: 'due', daysSinceTouch: days, pct: days / STALE_DAYS }
		return { health: 'fresh', daysSinceTouch: days, pct: days / STALE_DAYS }
	}
	return { health: 'fresh', daysSinceTouch: days, pct: 0.2 }
}

const HEALTH_PALETTE: Record<
	FollowupHealth,
	{
		stroke: string
		icon: string
		bg: string
		glow: string
		track: string
	}
> = {
	off: {
		stroke: '#cbd5e1',
		icon: '#94a3b8',
		bg: 'rgba(100, 116, 139, 0.07)',
		glow: 'transparent',
		track: 'rgba(100, 116, 139, 0.18)',
	},
	fresh: {
		stroke: '#16a34a',
		icon: '#ffffff',
		bg: 'linear-gradient(135deg, #22c55e 0%, #15803d 100%)',
		glow: 'rgba(22, 163, 74, 0.45)',
		track: 'rgba(22, 163, 74, 0.18)',
	},
	due: {
		stroke: '#f59e0b',
		icon: '#ffffff',
		bg: 'linear-gradient(135deg, #fbbf24 0%, #b45309 100%)',
		glow: 'rgba(245, 158, 11, 0.5)',
		track: 'rgba(245, 158, 11, 0.2)',
	},
	stale: {
		stroke: '#dc2626',
		icon: '#ffffff',
		bg: 'linear-gradient(135deg, #ef4444 0%, #991b1b 100%)',
		glow: 'rgba(220, 38, 38, 0.55)',
		track: 'rgba(220, 38, 38, 0.22)',
	},
}

const DialVisual = ({
	health,
	pct,
	label,
}: {
	health: FollowupHealth
	pct: number
	label: string
}) => {
	const tone = HEALTH_PALETTE[health]
	const filled = DIAL_C * pct
	return (
		<Tooltip title={label}>
			<DialWrap $tone={tone} $health={health} aria-label={label}>
				<svg
					className='ring'
					viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
					width={DIAL_SIZE}
					height={DIAL_SIZE}
				>
					<circle
						cx={DIAL_SIZE / 2}
						cy={DIAL_SIZE / 2}
						r={DIAL_R}
						fill='none'
						stroke={tone.track}
						strokeWidth='3.5'
						strokeDasharray={health === 'off' ? '3 4' : undefined}
					/>
					{health !== 'off' && (
						<circle
							cx={DIAL_SIZE / 2}
							cy={DIAL_SIZE / 2}
							r={DIAL_R}
							fill='none'
							stroke={tone.stroke}
							strokeWidth='3.5'
							strokeLinecap='round'
							strokeDasharray={`${filled} ${DIAL_C - filled}`}
							strokeDashoffset={DIAL_C / 4}
							transform={`rotate(-90 ${DIAL_SIZE / 2} ${DIAL_SIZE / 2})`}
							style={{ transition: 'stroke-dasharray 420ms ease' }}
						/>
					)}
				</svg>
				<span className='disc' aria-hidden='true'>
					{health === 'off' && <DoDisturbOnOutlined sx={{ fontSize: 18, color: tone.icon }} />}
					{health === 'fresh' && (
						<NotificationsActiveRounded sx={{ fontSize: 18, color: tone.icon }} />
					)}
					{health === 'due' && (
						<AccessTimeFilledRounded sx={{ fontSize: 18, color: tone.icon }} />
					)}
					{health === 'stale' && (
						<PriorityHighRounded sx={{ fontSize: 20, color: tone.icon }} />
					)}
				</span>
			</DialWrap>
		</Tooltip>
	)
}

const FOLLOWUP_META: Record<FollowupHealth, { title: string; hintColor: string }> = {
	off: { title: 'Off', hintColor: '#64748b' },
	fresh: { title: 'Fresh', hintColor: '#15803d' },
	due: { title: 'Due', hintColor: '#b45309' },
	stale: { title: 'Stale', hintColor: '#b91c1c' },
}

const hintFor = (health: FollowupHealth, daysSinceTouch: number | null): string => {
	if (health === 'off') return 'tracking disabled'
	if (health === 'stale') {
		if (daysSinceTouch == null) return 'replied, never touched'
		return `replied, ${Math.floor(daysSinceTouch)}d quiet`
	}
	if (health === 'due') {
		return `${Math.floor(daysSinceTouch ?? 0)}d since touch`
	}
	if (daysSinceTouch == null) return 'tracking'
	return `${Math.floor(daysSinceTouch)}d since touch`
}

const FollowupCell = ({ row }: { row: ProposalListRow }) => {
	const { health, daysSinceTouch, pct } = followupDial(row)
	const meta = FOLLOWUP_META[health]
	const hint = hintFor(health, daysSinceTouch)
	const tip = `${meta.title} · ${hint}`
	return (
		<CellRow>
			<DialVisual health={health} pct={pct} label={tip} />
			<CellText $hint={meta.hintColor}>
				<span className='k'>{meta.title}</span>
				<span className='v'>{hint}</span>
			</CellText>
		</CellRow>
	)
}

const dialPulse = keyframes`
	0%, 100% { box-shadow: 0 0 0 0 var(--dial-glow), 0 2px 6px rgba(15, 23, 42, 0.12); }
	50%      { box-shadow: 0 0 0 6px transparent, 0 2px 6px rgba(15, 23, 42, 0.12); }
`

const dialWobble = keyframes`
	0%, 100% { transform: rotate(0); }
	20%      { transform: rotate(-9deg); }
	40%      { transform: rotate(7deg); }
	60%      { transform: rotate(-4deg); }
	80%      { transform: rotate(2deg); }
`

const CellRow = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 12px;
	min-width: 0;
`

const CellText = styled.div<{ $hint: string }>`
	display: inline-flex;
	flex-direction: column;
	gap: 2px;
	line-height: 1.2;
	min-width: 0;

	.k {
		font-size: 12.5px;
		font-weight: 800;
		color: ${(p) => p.$hint};
		letter-spacing: 0.3px;
	}
	.v {
		font-size: 11.5px;
		color: #64748b;
		white-space: nowrap;
	}
`

const DialWrap = styled.span<{
	$tone: { stroke: string; icon: string; bg: string; glow: string; track: string }
	$health: FollowupHealth
}>`
	position: relative;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 44px;
	height: 44px;

	--dial-glow: ${(p) => p.$tone.glow};

	.ring {
		position: absolute;
		inset: 0;
		z-index: 1;
	}
	.disc {
		position: relative;
		z-index: 2;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background: ${(p) => p.$tone.bg};
		box-shadow:
			0 0 0 0 var(--dial-glow),
			0 2px 6px rgba(15, 23, 42, 0.12);
		${(p) =>
			p.$health === 'stale' &&
			css`
				animation: ${dialPulse} 1.5s cubic-bezier(0.22, 1, 0.36, 1) infinite;
			`}
	}
	.disc svg {
		transform-origin: 50% 50%;
		${(p) =>
			p.$health === 'stale' &&
			css`
				animation: ${dialWobble} 2.6s cubic-bezier(0.22, 1, 0.36, 1) infinite;
			`}
	}

	@media (prefers-reduced-motion: reduce) {
		.disc,
		.disc svg {
			animation: none;
		}
	}
`

const EmptyBadge = styled.span`
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 4px 10px;
	border-radius: 999px;
	border: 1.5px dashed rgba(100, 116, 139, 0.4);
	background: rgba(100, 116, 139, 0.06);
	color: ${T.textSecondary};
	font-size: 11px;
	font-weight: 600;
	letter-spacing: 0.4px;
	text-transform: uppercase;
	white-space: nowrap;
	cursor: default;
`

/* Two-tier date-time cell — mirrors the Leads / Clients / Projects
 * list pattern: short date in strong ink + small mono time in muted
 * grey, full timestamp on hover. */
const DateTimeCell = ({ iso }: { iso: string }) => {
	const d = new Date(iso)
	const timeStr = d.toLocaleTimeString('en-GB', {
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
	})
	return (
		<DateTimeWrap title={formatDateTimeSec(iso)}>
			<DatePart>{formatDate(iso, 'short')}</DatePart>
			<TimePart>{timeStr}</TimePart>
		</DateTimeWrap>
	)
}

const DateTimeWrap = styled.span`
	display: inline-flex;
	align-items: baseline;
	gap: 8px;
	white-space: nowrap;
`

const DatePart = styled.span`
	font-size: 13.5px;
	font-weight: 600;
	color: #0f172a;
	letter-spacing: -0.1px;
`

const TimePart = styled.span`
	font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
	font-size: 11.5px;
	font-weight: 400;
	color: ${T.textMuted};
	font-variant-numeric: tabular-nums;
`

const typeLabel = (t: ProposalType): string => (t === 'DirectMessage' ? 'Direct message' : t)

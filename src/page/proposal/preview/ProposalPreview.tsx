import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import styled, { keyframes } from 'styled-components'
import type { ElementType } from 'react'
import {
	AddRounded,
	ArrowBackRounded,
	ArrowOutwardRounded,
	BlockOutlined,
	BoltRounded,
	BusinessOutlined,
	CalendarMonthRounded,
	CancelOutlined,
	CloseRounded,
	ChatBubbleOutlineRounded,
	CheckCircleOutlined,
	CheckRounded,
	DeleteOutline,
	DraftsOutlined,
	EditOutlined,
	EditNoteOutlined,
	EmojiEventsOutlined,
	ForumOutlined,
	HistoryRounded,
	HourglassEmptyRounded,
	KeyboardArrowDownRounded,
	MailOutlineRounded,
	OpenInNewRounded,
	PauseCircleOutlined,
	PersonOutlineRounded,
	ReplyRounded,
	ScheduleRounded,
	SendRounded,
	TimelineRounded,
	TuneRounded,
	VisibilityOutlined,
	WorkOutlineOutlined,
} from '@mui/icons-material'
import { Tooltip } from '@mui/material'

import ConfirmModal from '../../../components/_shared/ConfirmModal'
import LeadPicker, {
	type LeadPickerLead,
} from '../../../components/proposal/LeadPicker'
import { useToast } from '../../../context/toast/ToastContext'
import {
	useCreateProposalFollowupMutation,
	useDeleteProposalFollowupMutation,
	useGetProposalByIdQuery,
	useUpdateProposalFollowupMutation,
	useUpdateProposalMutation,
} from '../../../store/proposals/proposalsApi'
import type {
	ProposalFollowup,
	ProposalItem,
	ProposalStatus,
	ProposalType,
} from '../../../store/proposals/types/definition'
import {
	PROPOSAL_STATUS_VALUES,
	PROPOSAL_TYPE_VALUES,
	TERMINAL_PROPOSAL_STATUSES,
} from '../../../store/proposals/types/definition'
import { formatDate } from '../../../utils/format'
import { formatDateTimeSec } from '../../../utils/formatDate'

/* ── Palette (mirrors JobPostPreview so the two previews look
 *    like one design system). ──────────────────────────────── */
const INK = '#0f172a'
const INK_80 = 'rgba(15, 23, 42, 0.82)'
const INK_60 = 'rgba(15, 23, 42, 0.6)'
const INK_45 = 'rgba(15, 23, 42, 0.45)'
const INK_10 = 'rgba(15, 23, 42, 0.08)'
const INK_06 = 'rgba(15, 23, 42, 0.06)'
const SURFACE = '#ffffff'
const PRIMARY = 'rgb(3, 105, 161)'
const PRIMARY_TINT = '#f0f9ff'
const CARD_SHADOW =
	'0 24px 48px -32px rgba(15, 23, 42, 0.28), 0 8px 20px -16px rgba(15, 23, 42, 0.14)'

/* ── Status + type palette ─────────────────────────────────── */

type Tone = { bg: string; fg: string; border: string }

/* Mirror the list palette one-to-one so the big badge in the
 * header matches the pill shown on each row — same hex values,
 * same tone bands. */
const STATUS_TONE: Record<ProposalStatus, Tone> = {
	Draft: { bg: 'rgba(245, 158, 11, 0.16)', fg: '#a26608', border: 'rgba(146, 64, 14, 0.18)' },
	Sent: { bg: 'rgba(3, 105, 161, 0.12)', fg: PRIMARY, border: 'rgba(3, 105, 161, 0.18)' },
	Viewed: { bg: 'rgba(124, 58, 237, 0.12)', fg: '#6d28d9', border: 'rgba(109, 40, 217, 0.18)' },
	Replied: { bg: 'rgba(34, 197, 94, 0.14)', fg: '#15803d', border: 'rgba(21, 128, 61, 0.18)' },
	Suspended: { bg: 'rgba(237, 108, 2, 0.14)', fg: '#b45309', border: 'rgba(154, 52, 18, 0.2)' },
	Closed: { bg: 'rgba(100, 116, 139, 0.14)', fg: '#475569', border: 'rgba(71, 85, 105, 0.2)' },
	Won: { bg: 'rgba(15, 157, 88, 0.16)', fg: '#0f6d42', border: 'rgba(4, 120, 87, 0.2)' },
	Lost: { bg: 'rgba(239, 68, 68, 0.14)', fg: '#b91c1c', border: 'rgba(185, 28, 28, 0.2)' },
}

const TYPE_TONE: Record<ProposalType, Tone> = {
	Bid: { bg: '#e0f2fe', fg: PRIMARY, border: 'rgba(3, 105, 161, 0.18)' },
	Invite: { bg: '#ccfbf1', fg: '#0f766e', border: 'rgba(15, 118, 110, 0.18)' },
	DirectMessage: { bg: '#fce7f3', fg: '#be185d', border: 'rgba(190, 24, 93, 0.18)' },
}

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

const typeLabel = (t: ProposalType): string => (t === 'DirectMessage' ? 'Direct message' : t)

const toLocalDateTimeInput = (iso?: string | null): string => {
	const d = iso ? new Date(iso) : new Date()
	const pad = (n: number) => String(n).padStart(2, '0')
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const daysBetween = (a: Date, b: Date): number =>
	Math.max(0, Math.floor((b.getTime() - a.getTime()) / (24 * 60 * 60 * 1000)))

/* ──────────────────────────────────────────────────────────── */

const ProposalPreview = () => {
	const { id } = useParams<{ id: string }>()
	const navigate = useNavigate()
	const [sp] = useSearchParams()
	const editMode = sp.get('edit') === '1'

	const {
		data: proposal,
		isLoading,
		isError,
	} = useGetProposalByIdQuery(id!, {
		skip: !id,
	})

	if (isLoading) {
		return (
			<ViewFade>
				<Shell>
					<Center>Loading proposal…</Center>
				</Shell>
			</ViewFade>
		)
	}

	if (isError || !proposal) {
		return (
			<ViewFade>
				<Shell>
					<Center>
						<div>
							<h2>Proposal not found</h2>
							<BackChip type='button' onClick={() => navigate('/proposal/list/')}>
								<span className='arrow'>
									<ArrowBackRounded sx={{ fontSize: 16 }} />
								</span>
								<span>Back to proposals</span>
							</BackChip>
						</div>
					</Center>
				</Shell>
			</ViewFade>
		)
	}

	return <Body proposal={proposal} editMode={editMode} />
}

export default ProposalPreview

/* ──────────────────────────────────────────────────────────── */

const Body = ({ proposal, editMode }: { proposal: ProposalItem; editMode: boolean }) => {
	const navigate = useNavigate()
	const [sp, setSp] = useSearchParams()
	const { showToast } = useToast()
	const readOnly = !editMode

	const toggleEdit = () => {
		const next = new URLSearchParams(sp)
		if (editMode) next.delete('edit')
		else next.set('edit', '1')
		setSp(next, { replace: true })
	}

	const [updateProposal, { isLoading: isSaving }] = useUpdateProposalMutation()
	const [createFollowup, { isLoading: isAddingFollowup }] = useCreateProposalFollowupMutation()
	const [updateFollowup] = useUpdateProposalFollowupMutation()
	const [deleteFollowup] = useDeleteProposalFollowupMutation()

	const [commentDraft, setCommentDraft] = useState(proposal.comment ?? '')
	const [coverDraft, setCoverDraft] = useState(proposal.coverLetter ?? '')
	const [connectsDraft, setConnectsDraft] = useState(String(proposal.connects))
	const [boostedConnectsDraft, setBoostedConnectsDraft] = useState(
		String(proposal.boostedConnects)
	)
	const [leadDraft, setLeadDraft] = useState<LeadPickerLead | null>(
		proposal.lead
			? {
					id: proposal.lead.id,
					number: proposal.lead.number,
					firstName: proposal.lead.firstName ?? null,
					lastName: proposal.lead.lastName ?? null,
					companyName: proposal.lead.companyName ?? null,
				}
			: null,
	)
	const [followupDate, setFollowupDate] = useState(toLocalDateTimeInput())
	const [followupNote, setFollowupNote] = useState('')
	const [editingFollowupId, setEditingFollowupId] = useState<string | null>(null)
	const [editDate, setEditDate] = useState('')
	const [editNote, setEditNote] = useState('')
	const [followupToDelete, setFollowupToDelete] = useState<ProposalFollowup | null>(null)
	const [pendingStatus, setPendingStatus] = useState<ProposalStatus | null>(null)

	useEffect(() => {
		setCommentDraft(proposal.comment ?? '')
		setCoverDraft(proposal.coverLetter ?? '')
		setConnectsDraft(String(proposal.connects))
		setBoostedConnectsDraft(String(proposal.boostedConnects))
		setLeadDraft(
			proposal.lead
				? {
						id: proposal.lead.id,
						number: proposal.lead.number,
						firstName: proposal.lead.firstName ?? null,
						lastName: proposal.lead.lastName ?? null,
						companyName: proposal.lead.companyName ?? null,
					}
				: null,
		)
	}, [
		proposal.id,
		proposal.comment,
		proposal.coverLetter,
		proposal.connects,
		proposal.boostedConnects,
		proposal.lead,
	])

	const isBid = proposal.proposalType === 'Bid'
	const isTerminal = TERMINAL_PROPOSAL_STATUSES.has(proposal.status)
	/* Lead-link section visibility:
	 *   - Invite / DirectMessage: always visible (they are created manually
	 *     with an optional lead and may be linked later).
	 *   - Bid: visible only after the client replied — pre-reply statuses
	 *     (Draft / Sent / Viewed) hide it, so the link action appears only
	 *     when a real counterparty exists. */
	const canLinkLead =
		!isBid ||
		(proposal.status !== 'Draft' &&
			proposal.status !== 'Sent' &&
			proposal.status !== 'Viewed')
	const statusTone = STATUS_TONE[proposal.status]
	const typeTone = TYPE_TONE[proposal.proposalType]
	const StatusIcon = STATUS_ICON[proposal.status]
	const TypeIcon = TYPE_ICON[proposal.proposalType]
	const jobPost = proposal.jobPost
	const now = useMemo(() => new Date(), [])

	const daysSinceSent = proposal.sentAt ? daysBetween(new Date(proposal.sentAt), now) : null

	const persist = async (
		body: Parameters<typeof updateProposal>[0]['body'],
		successMsg: string
	) => {
		try {
			await updateProposal({ id: proposal.id, body }).unwrap()
			showToast(successMsg, 'success')
		} catch {
			showToast('Failed to save', 'error')
		}
	}

	const handleStatus = (next: ProposalStatus) => {
		if (next === proposal.status) return
		setPendingStatus(next)
	}

	const confirmStatusChange = () => {
		if (!pendingStatus) return
		const target = pendingStatus
		setPendingStatus(null)
		persist({ status: target }, `Status → ${target}`)
	}

	const handleType = (next: ProposalType) =>
		next !== proposal.proposalType && persist({ proposalType: next }, `Type → ${typeLabel(next)}`)

	const handleCommentBlur = () => {
		if ((proposal.comment ?? '') === commentDraft) return
		persist({ comment: commentDraft }, 'Notes saved')
	}

	/* Lead field is deferred — no network call on change, no toast.
	 * The draft rides along until the owner clicks Save (handleSave)
	 * or Cancel (handleCancel) in the top bar. */
	const handleLeadChange = (lead: LeadPickerLead | null) => {
		setLeadDraft(lead)
	}

	const originalLeadId = proposal.lead?.id ?? null
	const leadDirty = (leadDraft?.id ?? null) !== originalLeadId

	const handleSave = async () => {
		if (leadDirty) {
			try {
				await updateProposal({
					id: proposal.id,
					body: { leadId: leadDraft?.id ?? null },
				}).unwrap()
			} catch {
				showToast('Failed to save', 'error')
				return
			}
		}
		toggleEdit()
	}

	const handleCancel = () => {
		setLeadDraft(
			proposal.lead
				? {
						id: proposal.lead.id,
						number: proposal.lead.number,
						firstName: proposal.lead.firstName ?? null,
						lastName: proposal.lead.lastName ?? null,
						companyName: proposal.lead.companyName ?? null,
					}
				: null,
		)
		toggleEdit()
	}

	const handleCoverBlur = () => {
		if ((proposal.coverLetter ?? '') === coverDraft) return
		persist({ coverLetter: coverDraft }, 'Cover letter saved')
	}

	const handleConnectsBlur = () => {
		const n = Math.max(0, Number.parseInt(connectsDraft, 10) || 0)
		if (n === proposal.connects) return
		setConnectsDraft(String(n))
		persist({ connects: n }, 'Connects updated')
	}

	const handleBoostedConnectsBlur = () => {
		const n = Math.max(0, Number.parseInt(boostedConnectsDraft, 10) || 0)
		if (n === proposal.boostedConnects) return
		setBoostedConnectsDraft(String(n))
		persist({ boostedConnects: n }, 'Boost updated')
	}

	const handleBoostToggle = (next: boolean) => {
		if (next === proposal.boosted) return
		persist(
			{
				boosted: next,
				boostedConnects: next ? Math.max(1, proposal.boostedConnects) : 0,
			},
			next ? 'Boost enabled' : 'Boost disabled'
		)
	}

	const handleAddFollowup = async () => {
		if (!followupDate) return
		try {
			await createFollowup({
				id: proposal.id,
				body: {
					occurredAt: new Date(followupDate).toISOString(),
					note: followupNote.trim() || undefined,
				},
			}).unwrap()
			setFollowupNote('')
			setFollowupDate(toLocalDateTimeInput())
			showToast('Follow-up recorded', 'success')
		} catch {
			showToast('Failed to record follow-up', 'error')
		}
	}

	const openFollowupEdit = (f: ProposalFollowup) => {
		setEditingFollowupId(f.id)
		setEditDate(toLocalDateTimeInput(f.occurredAt))
		setEditNote(f.note ?? '')
	}

	const saveFollowupEdit = async () => {
		if (!editingFollowupId) return
		try {
			await updateFollowup({
				id: proposal.id,
				followupId: editingFollowupId,
				body: {
					occurredAt: new Date(editDate).toISOString(),
					note: editNote.trim() || undefined,
				},
			}).unwrap()
			setEditingFollowupId(null)
			showToast('Follow-up updated', 'success')
		} catch {
			showToast('Failed to update follow-up', 'error')
		}
	}

	const confirmDeleteFollowup = async () => {
		if (!followupToDelete) return
		try {
			await deleteFollowup({
				id: proposal.id,
				followupId: followupToDelete.id,
			}).unwrap()
			setFollowupToDelete(null)
			showToast('Follow-up removed', 'success')
		} catch {
			showToast('Failed to delete follow-up', 'error')
		}
	}

	return (
		<>
			<ViewFade>
				<Shell>
					{/* ── Top row ────────────────────────────────── */}
					<TopRow>
						<BackChip type='button' onClick={() => navigate('/proposal/list/')}>
							<span className='arrow'>
								<ArrowBackRounded sx={{ fontSize: 16 }} />
							</span>
							<span>Back to proposals</span>
						</BackChip>

						<TopActions>
							{proposal.jobUrl ? (
								<GhostButton
									href={proposal.jobUrl}
									target='_blank'
									rel='noopener noreferrer'
								>
									<OpenInNewRounded sx={{ fontSize: 18 }} />
									<span>Open job</span>
								</GhostButton>
							) : null}
							{editMode ? (
								<>
									<ModePill onClick={handleCancel} type='button'>
										<CloseRounded sx={{ fontSize: 16 }} />
										<span>Cancel</span>
									</ModePill>
									<ModePill
										$editing
										onClick={handleSave}
										type='button'
										disabled={isSaving}
									>
										<CheckRounded sx={{ fontSize: 16 }} />
										<span>Save</span>
									</ModePill>
								</>
							) : (
								<ModePill onClick={toggleEdit} type='button'>
									<EditOutlined sx={{ fontSize: 16 }} />
									<span>Edit</span>
								</ModePill>
							)}
						</TopActions>
					</TopRow>

					{/* ── Header ─────────────────────────────────── */}
					<Header>
						<HeaderLeft>
							<HeaderIcon>
								<SendRounded />
							</HeaderIcon>
							<HeaderText>
								<HeaderName>{proposal.title}</HeaderName>
							</HeaderText>
						</HeaderLeft>

						<BadgeStack>
							<SelectHost>
								<Pill
									$bg='rgba(14, 165, 233, 0.14)'
									$fg='#0369a1'
									$border='transparent'
									$editable={!readOnly}
								>
									<StatusIcon sx={{ fontSize: 14 }} />
									{proposal.status}
									{readOnly ? null : <KeyboardArrowDownRounded sx={{ fontSize: 13 }} />}
								</Pill>
								{readOnly ? null : (
									<InvisibleSelect
										value={proposal.status}
										disabled={isSaving}
										onChange={(e) => handleStatus(e.target.value as ProposalStatus)}
										aria-label='Status'
									>
										{PROPOSAL_STATUS_VALUES.map((s) => (
											<option key={s} value={s}>
												{s}
											</option>
										))}
									</InvisibleSelect>
								)}
							</SelectHost>

							<Pill
								$bg='rgba(14, 165, 233, 0.14)'
								$fg='#0369a1'
								$border='transparent'
							>
								<TypeIcon sx={{ fontSize: 14 }} />
								{typeLabel(proposal.proposalType)}
							</Pill>
							<Tooltip
								title={`Created at ${formatDateTimeSec(proposal.createdAt)}`}
								placement='top'
							>
								<span>
									<InfoPill $bg={INK_06} $fg={INK_80} $border='transparent'>
										<CalendarMonthRounded sx={{ fontSize: 14 }} />
										Created {formatDate(proposal.createdAt, 'short')}
									</InfoPill>
								</span>
							</Tooltip>
						</BadgeStack>
					</Header>

					{/* ── Info strip: connects + days since sent — Bid only ── */}
					{isBid ? (
					<InfoStrip>
						<InfoBlock>
							<InfoLabel>
								<BoltRounded sx={{ fontSize: 13 }} />
								Connects
								{!isBid ? <InfoLabelTag>n/a</InfoLabelTag> : null}
							</InfoLabel>
							{readOnly ? (
								<ConnectsBigRow>
									<ConnectsBolt>
										<BoltRounded sx={{ fontSize: 28 }} />
									</ConnectsBolt>
									<ConnectsBigNum>{isBid ? proposal.connects : '—'}</ConnectsBigNum>
									{isBid && proposal.boosted && proposal.boostedConnects > 0 ? (
										<BoostTicket>
											<span className='label'>
												<BoltRounded sx={{ fontSize: 10 }} />
												Boost
											</span>
											<span className='val'>+{proposal.boostedConnects}</span>
										</BoostTicket>
									) : null}
								</ConnectsBigRow>
							) : isBid ? (
								<ConnectsEditRow>
									<StateInput
										type='number'
										min={0}
										value={connectsDraft}
										disabled={isSaving}
										onChange={(e) => setConnectsDraft(e.target.value)}
										onBlur={handleConnectsBlur}
										style={{ width: 90 }}
										aria-label='Connects spent'
									/>
									<Switch $disabled={false}>
										<input
											type='checkbox'
											checked={proposal.boosted}
											onChange={(e) => handleBoostToggle(e.target.checked)}
											disabled={isSaving}
										/>
										<span>boost {proposal.boosted ? 'on' : 'off'}</span>
									</Switch>
									<BoostSlot $show={proposal.boosted}>
										<StateInput
											type='number'
											min={0}
											value={boostedConnectsDraft}
											disabled={isSaving || !proposal.boosted}
											tabIndex={proposal.boosted ? 0 : -1}
											onChange={(e) => setBoostedConnectsDraft(e.target.value)}
											onBlur={handleBoostedConnectsBlur}
											style={{ width: 80 }}
											aria-label='Boosted connects'
											aria-hidden={!proposal.boosted}
										/>
									</BoostSlot>
								</ConnectsEditRow>
							) : (
								<ConnectsBigRow>
									<ConnectsBigNum>—</ConnectsBigNum>
								</ConnectsBigRow>
							)}
						</InfoBlock>

						<InfoBlock>
							<InfoLabel>
								<ScheduleRounded sx={{ fontSize: 13 }} />
								Days since sent
							</InfoLabel>
							<ConnectsBigRow>
								<ConnectsBigNum>
									{daysSinceSent != null ? daysSinceSent : '—'}
								</ConnectsBigNum>
							</ConnectsBigRow>
						</InfoBlock>
					</InfoStrip>
					) : null}

					{proposal.sentAt || (isTerminal && proposal.closedAt) ? (
						<ChipRow>
							{proposal.sentAt ? (
								<Tooltip
									title={`Sent at ${formatDateTimeSec(proposal.sentAt)}`}
									placement='top'
								>
									<span>
										<InfoPill $bg={INK_06} $fg={INK_80} $border='transparent'>
											<SendRounded sx={{ fontSize: 14 }} />
											Sent {formatDate(proposal.sentAt, 'short')}
										</InfoPill>
									</span>
								</Tooltip>
							) : null}
							{isTerminal && proposal.closedAt ? (
								<Tooltip
									title={`Closed at ${formatDateTimeSec(proposal.closedAt)}`}
									placement='top'
								>
									<span>
										<InfoPill $bg={INK_06} $fg={INK_80} $border='transparent'>
											<CheckCircleOutlined sx={{ fontSize: 14 }} />
											Closed {formatDate(proposal.closedAt, 'short')}
										</InfoPill>
									</span>
								</Tooltip>
							) : null}
						</ChipRow>
					) : null}

					{/* ── Main grid ──────────────────────────────── */}
					<MainGrid>
						<LeftCol>
							{/* Notes */}
							<Section>
								<SectionHead>
									<SectionTitle>
										<EditNoteOutlined sx={{ fontSize: 14 }} />
										Notes
									</SectionTitle>
									<SectionRule />
								</SectionHead>
								<EditableTextarea
									value={commentDraft}
									placeholder={
										readOnly
											? 'No notes.'
											: 'Private notes — what you’re waiting on, next step, intel, etc.'
									}
									onChange={(e) => setCommentDraft(e.target.value)}
									onBlur={handleCommentBlur}
									rows={3}
									readOnly={readOnly}
								/>
							</Section>

							{/* Linked lead — Invite/DM always; Bid once reply-reached */}
							{canLinkLead ? (
								<Section>
									<SectionHead>
										<SectionTitle>
											<PersonOutlineRounded sx={{ fontSize: 14 }} />
											Linked lead
										</SectionTitle>
										<SectionRule />
									</SectionHead>
									{readOnly ? (
										proposal.lead ? (
											<LeadReadonlyRow
												to={`/leads/view/${proposal.lead.id}`}
												title='Open linked lead'
											>
												<span className='num'>#{proposal.lead.number}</span>
												<span className='nm'>
													{proposal.lead.companyName ||
														`${proposal.lead.firstName ?? ''} ${
															proposal.lead.lastName ?? ''
														}`.trim() ||
														`Lead #${proposal.lead.number}`}
												</span>
												<ArrowOutwardRounded className='arr' sx={{ fontSize: 15 }} />
											</LeadReadonlyRow>
										) : (
											<LeadMuted>No lead linked yet.</LeadMuted>
										)
									) : (
										<LeadPicker
											value={leadDraft}
											onChange={handleLeadChange}
											disabled={isSaving}
										/>
									)}
								</Section>
							) : null}

							{/* Cover letter — Bid only */}
							{isBid ? (
								<Section>
									<SectionHead>
										<SectionTitle>
											<SendRounded sx={{ fontSize: 14 }} />
											Cover letter
										</SectionTitle>
										<SectionRule />
									</SectionHead>
									<EditableTextarea
										value={coverDraft}
										placeholder={
											readOnly
												? 'No cover letter.'
												: 'Cover letter sent with this proposal.'
										}
										onChange={(e) => setCoverDraft(e.target.value)}
										onBlur={handleCoverBlur}
										rows={5}
										readOnly={readOnly}
									/>
								</Section>
							) : null}

							{/* Follow-ups */}
							<Section>
								<SectionHead>
									<SectionTitle>
										<ForumOutlined sx={{ fontSize: 14 }} />
										Follow-ups
										{proposal.followups.length > 0 ? (
											<CountBadge>{proposal.followups.length}</CountBadge>
										) : null}
									</SectionTitle>
									<SectionRule />
								</SectionHead>

								{readOnly ? null : (
									<FollowupForm>
										<input
											type='datetime-local'
											value={followupDate}
											onChange={(e) => setFollowupDate(e.target.value)}
										/>
										<input
											type='text'
											placeholder='What did you say? (optional)'
											value={followupNote}
											onChange={(e) => setFollowupNote(e.target.value)}
										/>
										<PrimaryBtn
											type='button'
											onClick={handleAddFollowup}
											disabled={isAddingFollowup || !followupDate}
										>
											<AddRounded fontSize='inherit' />
											Add
										</PrimaryBtn>
									</FollowupForm>
								)}

								{proposal.followups.length === 0 ? (
									<FollowupEmpty>
										<FollowupEmptyIcon>
											<HourglassEmptyRounded />
										</FollowupEmptyIcon>
										<FollowupEmptyText>
											<strong>No follow-ups yet.</strong>
											<span>Waiting for you to poke them on Upwork.</span>
										</FollowupEmptyText>
									</FollowupEmpty>
								) : (
									<FollowupList>
										{proposal.followups.map((f) =>
											!readOnly && editingFollowupId === f.id ? (
												<FollowupEdit key={f.id}>
													<input
														type='datetime-local'
														value={editDate}
														onChange={(e) => setEditDate(e.target.value)}
													/>
													<input
														type='text'
														value={editNote}
														onChange={(e) => setEditNote(e.target.value)}
													/>
													<PrimaryBtn type='button' onClick={saveFollowupEdit}>
														Save
													</PrimaryBtn>
													<GhostBtn
														type='button'
														onClick={() => setEditingFollowupId(null)}
													>
														Cancel
													</GhostBtn>
												</FollowupEdit>
											) : (
												<FollowupItem key={f.id}>
													<FollowupBodyCol>
														<FollowupWhen>
															{formatDateTimeSec(f.occurredAt)}
														</FollowupWhen>
														{f.note ? (
															<FollowupNoteText>{f.note}</FollowupNoteText>
														) : null}
														<FollowupBy>
															by {f.createdByUser.firstName}{' '}
															{f.createdByUser.lastName}
														</FollowupBy>
													</FollowupBodyCol>
													{readOnly ? null : (
														<FollowupActions>
															<Tooltip title='Edit'>
																<IconBtn
																	type='button'
																	onClick={() => openFollowupEdit(f)}
																>
																	<EditNoteOutlined />
																</IconBtn>
															</Tooltip>
															<Tooltip title='Delete'>
																<IconBtn
																	type='button'
																	$danger
																	onClick={() => setFollowupToDelete(f)}
																>
																	<DeleteOutline />
																</IconBtn>
															</Tooltip>
														</FollowupActions>
													)}
												</FollowupItem>
											)
										)}
									</FollowupList>
								)}
							</Section>
						</LeftCol>

						<RightCol>
							{jobPost ? (
								<LinkedCard>
									<LinkedHead>
										<WorkOutlineOutlined sx={{ fontSize: 16 }} />
										Linked job post
									</LinkedHead>
									<LinkedTitle
										type='button'
										onClick={() => navigate(`/job-posts/preview/${jobPost.id}`)}
									>
										{jobPost.title ?? 'Untitled job post'}
									</LinkedTitle>
									<LinkedMeta>
										{[
											jobPost.budget,
											jobPost.experienceLevel,
											jobPost.hoursPerWeek,
											[jobPost.city, jobPost.country].filter(Boolean).join(', ') || null,
											jobPost.postedAt
												? `posted ${formatDate(jobPost.postedAt, 'short')}`
												: null,
										]
											.filter(Boolean)
											.join(' · ') || '—'}
									</LinkedMeta>
								</LinkedCard>
							) : null}

							{/* Status timeline */}
							<LinkedCard>
								<LinkedHead>
									<TimelineRounded sx={{ fontSize: 16 }} />
									Status timeline
								</LinkedHead>
								{proposal.statusHistory.length === 0 ? (
									<EmptyNote>No status changes recorded yet.</EmptyNote>
								) : (
									<Timeline>
										{proposal.statusHistory.map((h, i) => {
											const tone = STATUS_TONE[h.status]
											const Icon = STATUS_ICON[h.status]
											const isLast = i === proposal.statusHistory.length - 1
											return (
												<TimelineRow key={h.id}>
													<TimelineDotWrap>
														<TimelineDot $filled $color={tone.fg} />
														{!isLast ? <TimelineConnector /> : null}
													</TimelineDotWrap>
													<TimelineBody>
														<TimelineLabel $color={tone.fg}>
															<Icon sx={{ fontSize: 13 }} />
															{h.status}
														</TimelineLabel>
														<TimelineTime>
															{formatDateTimeSec(h.changedAt)}
															{h.changedByUser ? (
																<TimelineDate>
																	· by {h.changedByUser.firstName}{' '}
																	{h.changedByUser.lastName}
																</TimelineDate>
															) : null}
														</TimelineTime>
														{h.note ? <TimelineNote>{h.note}</TimelineNote> : null}
													</TimelineBody>
												</TimelineRow>
											)
										})}
									</Timeline>
								)}
							</LinkedCard>

							{proposal.lead?.id ? (
								<LinkedCard>
									<LinkedHead>
										<PersonOutlineRounded sx={{ fontSize: 16 }} />
										Linked lead
									</LinkedHead>
									<LinkedTitle
										type='button'
										onClick={() => navigate(`/leads/view/${proposal.lead!.id}`)}
									>
										Open lead
									</LinkedTitle>
								</LinkedCard>
							) : null}
						</RightCol>
					</MainGrid>
				</Shell>
			</ViewFade>

			{followupToDelete ? (
				<ConfirmModal
					icon={<DeleteOutline />}
					iconTone='danger'
					title='Delete follow-up?'
					description='This cannot be undone.'
					confirmLabel='Delete'
					confirmLoadingLabel='Deleting…'
					confirmColor='error'
					onClose={() => setFollowupToDelete(null)}
					onConfirm={confirmDeleteFollowup}
				/>
			) : null}

			{pendingStatus ? (
				<ConfirmModal
					icon={<TimelineRounded />}
					iconTone='primary'
					title='Change proposal status?'
					description={
						<>
							Move status from <strong>{proposal.status}</strong> to{' '}
							<strong>{pendingStatus}</strong>? A new entry will be added to
							the status timeline.
						</>
					}
					confirmLabel={`Change to ${pendingStatus}`}
					confirmLoadingLabel='Changing…'
					confirmColor='primary'
					isLoading={isSaving}
					onClose={() => setPendingStatus(null)}
					onConfirm={confirmStatusChange}
				/>
			) : null}
		</>
	)
}

/* ── Styled ───────────────────────────────────────────────── */

const fadeUp = keyframes`
	from { opacity: 0; transform: translateY(6px); }
	to   { opacity: 1; transform: translateY(0); }
`

const iconFloat = keyframes`
	0%, 100% { transform: translateY(0) rotate(0deg); }
	50%      { transform: translateY(-3px) rotate(-2deg); }
`

const dotPulse = keyframes`
	0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 currentColor; }
	50%      { transform: scale(1.25); box-shadow: 0 0 0 6px transparent; }
`

const ViewFade = styled.div`
	animation: ${fadeUp} 420ms cubic-bezier(0.22, 1, 0.36, 1) both;

	@media (prefers-reduced-motion: reduce) {
		animation: none;
	}
`

const Shell = styled.div`
	background: ${SURFACE};
	border-radius: 18px;
	box-shadow:
		0 1px 2px rgba(15, 23, 42, 0.04),
		0 12px 40px rgba(39, 36, 45, 0.06);
	padding: 34px 40px 36px;
	display: flex;
	flex-direction: column;
	gap: 28px;

	@media (max-width: 767px) {
		padding: 22px 18px 24px;
		gap: 22px;
		border-radius: 12px;
	}
`

const Center = styled.div`
	padding: 96px 32px;
	display: flex;
	align-items: center;
	justify-content: center;
	color: ${INK_60};
	text-align: center;

	h2 {
		margin: 0 0 16px;
		font-size: 22px;
		color: ${INK};
	}
`

const TopRow = styled.div`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16px;
	flex-wrap: wrap;
`

const BackChip = styled.button`
	appearance: none;
	background: transparent;
	border: none;
	padding: 8px 14px 8px 10px;
	cursor: pointer;
	display: inline-flex;
	align-items: center;
	gap: 10px;
	color: ${INK};
	font-family: inherit;
	font-size: 13.5px;
	font-weight: 500;
	border-radius: 999px;

	.arrow {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 26px;
		height: 26px;
		border-radius: 50%;
		background: ${PRIMARY_TINT};
		color: ${PRIMARY};
		transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
	}

	&:hover .arrow {
		transform: translateX(-3px);
	}
`

const TopActions = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 10px;
	flex-wrap: wrap;
`

/* Mode pill — toggles between view and edit. Primary tone in edit
 * mode (so you see at a glance you are editing) and neutral ghost
 * tone in view mode, matching the rest of the top-action chrome. */
const ModePill = styled.button<{ $editing?: boolean }>`
	appearance: none;
	display: inline-flex;
	align-items: center;
	gap: 8px;
	padding: 10px 16px;
	border-radius: 12px;
	border: 1px solid ${(p) => (p.$editing ? PRIMARY : INK_10)};
	background: ${(p) => (p.$editing ? PRIMARY : SURFACE)};
	color: ${(p) => (p.$editing ? '#fff' : INK)};
	font: inherit;
	font-size: 13.5px;
	font-weight: 600;
	cursor: pointer;
	box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
	transition:
		transform 160ms ease,
		box-shadow 160ms ease;

	&:hover {
		transform: translateY(-1px);
	}
`

const GhostButton = styled.a`
	appearance: none;
	background: ${SURFACE};
	border: 1px solid ${INK_10};
	border-radius: 12px;
	padding: 10px 16px;
	cursor: pointer;
	display: inline-flex;
	align-items: center;
	gap: 8px;
	color: ${INK};
	font-family: inherit;
	font-size: 13.5px;
	font-weight: 500;
	text-decoration: none;
	box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
	transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1);

	svg {
		transition: rotate 300ms cubic-bezier(0.22, 1.35, 0.36, 1);
	}
	&:hover {
		transform: translateY(-1px);
	}
	&:hover svg {
		rotate: 45deg;
	}
`

const Header = styled.header`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 24px;
	padding-bottom: 26px;
	border-bottom: 1px solid ${INK_10};

	@media (max-width: 767px) {
		flex-direction: column;
		align-items: flex-start;
	}
`

const HeaderLeft = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 18px;
	min-width: 0;
`

const HeaderIcon = styled.span`
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 52px;
	height: 52px;
	border-radius: 14px;
	background: ${PRIMARY_TINT};
	color: ${PRIMARY};
	flex-shrink: 0;
	animation: ${iconFloat} 4s ease-in-out infinite;

	svg {
		font-size: 28px;
	}

	@media (prefers-reduced-motion: reduce) {
		animation: none;
	}
`

const HeaderText = styled.div`
	display: flex;
	flex-direction: column;
	gap: 4px;
	min-width: 0;
`

const HeaderName = styled.p`
	margin: 0;
	font-size: 24px;
	font-weight: 800;
	letter-spacing: -0.015em;
	color: ${INK};
	line-height: 1.2;
	word-break: break-word;

	@media (max-width: 767px) {
		font-size: 20px;
	}
`

const StatusBadge = styled.div<{
	$bg: string
	$fg: string
	$border: string
	$editable?: boolean
}>`
	display: inline-flex;
	align-items: center;
	gap: 8px;
	padding: 8px 14px;
	border-radius: 999px;
	background: ${(p) => p.$bg};
	color: ${(p) => p.$fg};
	border: 1px solid ${(p) => p.$border};
	font-size: 12px;
	font-weight: 700;
	letter-spacing: 0.06em;
	text-transform: uppercase;
	flex-shrink: 0;
	cursor: ${(p) => (p.$editable ? 'pointer' : 'default')};
`

/* Status/type stack next to the header title. Read-only renders
 * pills; edit mode replaces each pill with an inline select
 * styled to match — colour tokens stay the same, the chevron sits
 * on top of the tinted background. */
const BadgeStack = styled.div`
	display: inline-flex;
	flex-direction: row;
	align-items: center;
	flex-wrap: wrap;
	justify-content: flex-end;
	gap: 8px;
	flex-shrink: 0;
`

const BadgeInlineSelect = styled.select<{
	$bg: string
	$fg: string
	$border: string
	$compact?: boolean
}>`
	appearance: none;
	-webkit-appearance: none;
	width: auto;
	flex-shrink: 0;
	padding: ${(p) => (p.$compact ? '5px 28px 5px 12px' : '8px 30px 8px 14px')};
	border-radius: 999px;
	background: ${(p) => p.$bg};
	color: ${(p) => p.$fg};
	border: 1px solid ${(p) => p.$border};
	font: inherit;
	font-size: ${(p) => (p.$compact ? '11.5px' : '12px')};
	font-weight: 700;
	letter-spacing: 0.06em;
	text-transform: uppercase;
	cursor: pointer;
	background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'><polyline points='6 9 12 15 18 9'/></svg>");
	background-repeat: no-repeat;
	background-position: right 10px center;
	background-size: 10px 10px;

	&:focus {
		outline: none;
		box-shadow: 0 0 0 3px ${(p) => p.$bg};
	}
	&:disabled {
		opacity: 0.7;
		cursor: default;
	}
`

const Dot = styled.span<{ $color: string }>`
	width: 8px;
	height: 8px;
	border-radius: 50%;
	background: ${(p) => p.$color};
	color: ${(p) => p.$color};
	animation: ${dotPulse} 1.8s ease-in-out infinite;

	@media (prefers-reduced-motion: reduce) {
		animation: none;
	}
`

const ChipRow = styled.div`
	display: flex;
	gap: 8px;
	flex-wrap: wrap;
`

/* Info strip — one horizontal panel replacing the old MetricsBand.
 * Houses the two numbers the owner actually wants to see at a
 * glance: Connects (with inline edit in edit mode) and Days since
 * sent. */
const InfoStrip = styled.div`
	display: flex;
	gap: 36px;
	flex-wrap: wrap;
	align-items: flex-start;
	padding: 18px 22px;
	background: ${SURFACE};
	border: 1px solid ${INK_10};
	border-radius: 18px;
`

const InfoBlock = styled.div`
	display: flex;
	flex-direction: column;
	gap: 8px;
	min-width: 0;

	/* Last block in the strip is pushed to the far right of the
	 * parent — the "Days since sent" number sits flush against
	 * the card's right edge regardless of how wide the Connects
	 * cluster gets. */
	&:last-child {
		margin-left: auto;
		align-items: flex-end;
		text-align: right;
	}
`

const InfoLabel = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 6px;
	font-size: 10.5px;
	font-weight: 800;
	letter-spacing: 0.22em;
	text-transform: uppercase;
	color: ${INK_45};

	svg {
		color: ${PRIMARY};
	}
`

const InfoLabelTag = styled.span`
	display: inline-flex;
	align-items: center;
	padding: 1px 7px;
	border-radius: 999px;
	background: ${INK_06};
	color: ${INK_60};
	font-size: 9.5px;
	letter-spacing: 0.1em;
`

const ConnectsEditRow = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 10px;
	flex-wrap: wrap;
`

/* Slot that holds the boosted-connects input. When `boost` flips,
 * the slot animates its width + opacity so the input slides out /
 * in rather than snapping, and the neighbouring Days-since-sent
 * block drifts over smoothly instead of jumping. */
const BoostSlot = styled.div<{ $show: boolean }>`
	display: inline-flex;
	overflow: hidden;
	max-width: ${(p) => (p.$show ? '110px' : '0')};
	opacity: ${(p) => (p.$show ? 1 : 0)};
	transform: translateX(${(p) => (p.$show ? '0' : '-6px')});
	transition:
		max-width 340ms cubic-bezier(0.22, 1, 0.36, 1),
		opacity ${(p) => (p.$show ? '240ms 120ms' : '160ms')} ease,
		transform 340ms cubic-bezier(0.22, 1, 0.36, 1);

	@media (prefers-reduced-motion: reduce) {
		transition: none;
	}
`

const Pill = styled.span<{
	$bg: string
	$fg: string
	$border: string
	$editable?: boolean
}>`
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 5px 12px;
	border-radius: 999px;
	background: ${(p) => p.$bg};
	color: ${(p) => p.$fg};
	border: 1px solid ${(p) => p.$border};
	font-size: 11.5px;
	font-weight: 700;
	letter-spacing: 0.04em;
	text-transform: uppercase;
	white-space: nowrap;
	cursor: ${(p) => (p.$editable ? 'pointer' : 'default')};
`

/* Wraps a visual pill + an overlaid transparent native select so
 * the clickable control sizes exactly to the pill (which in turn
 * fits its content) rather than to the widest option of the
 * native <select>. */
const SelectHost = styled.span`
	position: relative;
	display: inline-flex;
	flex-shrink: 0;
`

const InvisibleSelect = styled.select`
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	padding: 0;
	margin: 0;
	border: 0;
	background: transparent;
	color: transparent;
	font: inherit;
	opacity: 0;
	cursor: pointer;
	appearance: none;
	-webkit-appearance: none;

	&:disabled {
		cursor: default;
	}

	/* Native focus ring on the invisible select would look ugly
	 * — forward focus to the pill through outline:none, keyboard
	 * users still see the browser's dropdown chrome on open. */
	&:focus {
		outline: none;
	}
`

const InfoPill = styled(Pill)`
	padding: 8px 14px;
	gap: 8px;
`

const MetricsBand = styled.div`
	display: flex;
	flex-direction: column;
	gap: 14px;
	padding: 20px 24px;
	background: ${SURFACE};
	border: 1px solid ${INK_10};
	border-radius: 18px;
`

const MetricsTopRow = styled.div`
	display: grid;
	grid-template-columns: auto 1px auto 1px minmax(0, 1fr);
	column-gap: 24px;
	align-items: center;

	@media (max-width: 760px) {
		grid-template-columns: 1fr;
		row-gap: 14px;
		& > :nth-child(2),
		& > :nth-child(4) {
			display: none;
		}
	}
`

const MetricDivider = styled.span`
	display: block;
	width: 1px;
	height: 48px;
	background: ${INK_10};
`

const MetricCell = styled.div`
	display: flex;
	flex-direction: column;
	gap: 6px;
	min-width: 0;
`

const MetricCaption = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 8px;
	font-size: 10.5px;
	font-weight: 800;
	letter-spacing: 0.22em;
	text-transform: uppercase;
	color: ${INK_45};
`

const CaptionTag = styled.span`
	display: inline-flex;
	align-items: center;
	padding: 1px 7px;
	border-radius: 999px;
	background: ${INK_06};
	color: ${INK_60};
	font-size: 10px;
	letter-spacing: 0.1em;
`

const ScoreBigRow = styled.div`
	display: inline-flex;
	align-items: baseline;
	gap: 4px;
	line-height: 1;
	color: ${PRIMARY};
	font-variant-numeric: tabular-nums;
`

const ScoreBigNum = styled.span`
	font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
	font-size: 36px;
	font-weight: 800;
	letter-spacing: -0.03em;
`

/* Connects headline — bolt stamp + big mono number + optional
 * boost stripe. The bolt is active-tinted when connects were
 * actually spent, so the cell reads as "lit up" in-flight and
 * drops to muted grey for zero / non-applicable rows. */
const ConnectsBigRow = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 10px;
	line-height: 1;
`

/* Flat primary-blue bolt — same treatment as the Connects column
 * on the list page: no tile, no shadow, just a tinted glyph that
 * leads the big mono number. */
const ConnectsBolt = styled.span`
	display: inline-flex;
	align-items: center;
	color: ${PRIMARY};
`

const ConnectsBigNum = styled.span`
	font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
	font-size: 36px;
	font-weight: 800;
	letter-spacing: -0.03em;
	color: ${INK};
	font-variant-numeric: tabular-nums;
`

/* Boost "ticket stub" — flat primary-tint palette, no gradients.
 * Same hue family as the Sent status chip and the Bid type chip
 * so the control reads as part of the existing pill system. The
 * number sits on a transparent compartment so the strip's own
 * surface shows through. */
const BoostTicket = styled.span`
	display: inline-flex;
	flex-direction: column;
	align-items: stretch;
	border-radius: 10px;
	border: 1px solid rgba(3, 105, 161, 0.3);
	overflow: hidden;
	align-self: center;

	.label {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 3px;
		padding: 3px 12px;
		background: ${PRIMARY};
		font-size: 8.5px;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		line-height: 1;
		color: #ffffff;
	}
	.label svg {
		color: #ffffff;
	}
	.val {
		padding: 4px 12px 5px;
		background: transparent;
		color: ${PRIMARY};
		text-align: center;
		font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 15px;
		font-weight: 800;
		letter-spacing: -0.5px;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
`

const MetricsBottomRow = styled.div`
	display: grid;
	grid-template-columns: repeat(3, minmax(0, 1fr));
	column-gap: 24px;
	row-gap: 10px;
	padding-top: 12px;
	border-top: 1px dashed ${INK_10};

	@media (max-width: 540px) {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
`

const BottomStat = styled.div`
	display: flex;
	flex-direction: column;
	gap: 3px;
	min-width: 0;
`

const BottomLabel = styled.span`
	font-size: 10.5px;
	font-weight: 700;
	letter-spacing: 0.16em;
	text-transform: uppercase;
	color: ${INK_45};
`

const BottomValue = styled.span`
	display: inline-flex;
	align-items: baseline;
	gap: 1px;
	font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
	font-size: 20px;
	font-weight: 700;
	color: ${INK};
	font-variant-numeric: tabular-nums;
	letter-spacing: -0.015em;
`

const BottomValueText = styled.span`
	font-size: 15px;
	font-weight: 700;
	color: ${INK};
	letter-spacing: -0.01em;
`

const MainGrid = styled.div`
	display: grid;
	grid-template-columns: minmax(0, 1fr) 360px;
	gap: 48px;
	align-items: start;

	@media (max-width: 960px) {
		grid-template-columns: 1fr;
		gap: 28px;
	}
`

const LeftCol = styled.div`
	display: flex;
	flex-direction: column;
	gap: 32px;
	min-width: 0;
`

const RightCol = styled.aside`
	display: flex;
	flex-direction: column;
	gap: 14px;
`

const Section = styled.section`
	display: flex;
	flex-direction: column;
	gap: 14px;
`

const SectionHead = styled.div`
	display: flex;
	align-items: center;
	gap: 12px;
`

const SectionTitle = styled.h3`
	margin: 0;
	display: inline-flex;
	align-items: center;
	gap: 6px;
	font-size: 11px;
	font-weight: 800;
	letter-spacing: 0.22em;
	text-transform: uppercase;
	color: ${INK_45};
	flex-shrink: 0;

	svg {
		color: ${PRIMARY};
	}
`

const SectionRule = styled.div`
	flex: 1;
	height: 1px;
	background: ${INK_10};
`

const CountBadge = styled.span`
	display: inline-flex;
	align-items: center;
	margin-left: 6px;
	padding: 2px 8px;
	border-radius: 999px;
	background: ${PRIMARY_TINT};
	color: ${PRIMARY};
	font-size: 10.5px;
	font-weight: 800;
	letter-spacing: 0;
`

const StateGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 14px;

	@media (max-width: 540px) {
		grid-template-columns: 1fr;
	}
`

const StateField = styled.label`
	display: flex;
	flex-direction: column;
	gap: 6px;
	min-width: 0;
`

const StateLabel = styled.span`
	font-size: 11px;
	font-weight: 700;
	letter-spacing: 0.2px;
	text-transform: uppercase;
	color: ${INK_60};

	small {
		text-transform: none;
		letter-spacing: 0;
		font-weight: 500;
		color: ${INK_45};
		margin-left: 4px;
	}
`

const StateSelect = styled.select`
	appearance: none;
	-webkit-appearance: none;
	padding: 10px 34px 10px 14px;
	border: 1px solid ${INK_10};
	border-radius: 10px;
	background: ${SURFACE}
		url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2364748B' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'><polyline points='6 9 12 15 18 9'/></svg>")
		no-repeat right 12px center;
	background-size: 12px 12px;
	color: ${INK};
	font: inherit;
	font-size: 13.5px;
	font-weight: 600;
	cursor: pointer;

	&:focus {
		outline: none;
		border-color: ${PRIMARY};
	}
	&:disabled {
		cursor: default;
		background-color: #fafafb;
		background-image: none;
		color: ${INK};
		padding-right: 14px;
		opacity: 1;
	}
`

const StateInput = styled.input`
	padding: 10px 14px;
	border: 1px solid ${INK_10};
	border-radius: 10px;
	background: ${SURFACE};
	color: ${INK};
	font: inherit;
	font-size: 13.5px;
	font-weight: 600;
	font-variant-numeric: tabular-nums;

	&:focus {
		outline: none;
		border-color: ${PRIMARY};
	}
	&:disabled {
		background: #fafafb;
		color: ${INK};
		opacity: 1;
		cursor: default;
	}
`

const BoostRow = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 10px;
`

const Switch = styled.label<{ $disabled?: boolean }>`
	display: inline-flex;
	align-items: center;
	gap: 8px;
	cursor: ${(p) => (p.$disabled ? 'default' : 'pointer')};
	font-size: 12.5px;
	font-weight: 700;
	color: ${INK};
	text-transform: uppercase;
	letter-spacing: 0.4px;

	input {
		appearance: none;
		-webkit-appearance: none;
		width: 34px;
		height: 20px;
		border-radius: 999px;
		border: 1.5px solid ${INK_10};
		background: ${SURFACE};
		position: relative;
		cursor: inherit;
		transition:
			background 160ms ease,
			border-color 160ms ease;
	}
	input:disabled {
		opacity: 0.6;
	}
	input::before {
		content: '';
		position: absolute;
		top: 1.5px;
		left: 1.5px;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		background: ${INK_45};
		transition:
			transform 160ms ease,
			background 160ms ease;
	}
	input:checked {
		background: ${PRIMARY};
		border-color: ${PRIMARY};
	}
	input:checked::before {
		transform: translateX(14px);
		background: #fff;
	}
`

const LeadReadonlyRow = styled(Link)`
	display: inline-flex;
	align-self: flex-start;
	width: fit-content;
	max-width: 100%;
	align-items: center;
	gap: 8px;
	padding: 6px 14px;
	border-radius: 999px;
	background: rgba(14, 165, 233, 0.12);
	color: ${INK};
	font-size: 13px;
	font-weight: 600;
	text-decoration: none;
	cursor: pointer;
	transition:
		background 160ms ease,
		transform 160ms ease,
		box-shadow 160ms ease;

	.num {
		color: ${PRIMARY};
		font-weight: 800;
	}

	.arr {
		color: ${PRIMARY};
		opacity: 0.55;
		transition:
			transform 220ms cubic-bezier(0.22, 1, 0.36, 1),
			opacity 160ms ease;
		margin-left: 2px;
	}

	&:hover .arr {
		transform: translate(2px, -2px);
		opacity: 1;
	}

	@media (prefers-reduced-motion: reduce) {
		transition: none;
		.arr {
			transition: none;
		}
	}
`

const LeadMuted = styled.span`
	display: inline-flex;
	align-self: flex-start;
	width: fit-content;
	align-items: center;
	padding: 4px 2px;
	color: ${INK_45};
	font-size: 13px;
	font-style: italic;
`

const EditableTextarea = styled.textarea`
	width: 100%;
	min-height: 90px;
	padding: 14px 16px;
	border-radius: 14px;
	border: 1px solid ${INK_10};
	background: ${SURFACE};
	color: ${INK};
	font: inherit;
	font-size: 14.5px;
	line-height: 1.65;
	resize: vertical;
	transition:
		border-color 160ms ease,
		box-shadow 160ms ease;

	&:focus {
		outline: none;
		border-color: ${PRIMARY};
		box-shadow: 0 0 0 3px rgba(3, 105, 161, 0.1);
	}
	/* Read-only mode — keep the visual intact (same white card,
	 * same radius, same typography) and only remove interactivity
	 * cues: no focus ring, no resize grip, default cursor. */
	&[readonly] {
		resize: none;
		cursor: default;
	}
	&[readonly]:focus {
		border-color: ${INK_10};
		box-shadow: none;
	}
`

const ReadonlyProse = styled.div`
	padding: 14px 16px;
	border-radius: 14px;
	border: 1px solid ${INK_10};
	background: #fafafb;
	color: ${INK_80};
	font-size: 15px;
	line-height: 1.65;
	white-space: pre-wrap;
	overflow-wrap: anywhere;
`

const EmptyNote = styled.div`
	padding: 18px;
	text-align: center;
	color: ${INK_45};
	font-size: 13px;
	background: #fafafb;
	border: 1px dashed ${INK_10};
	border-radius: 12px;
`

/* ── Timeline ─────────────────────────────────────────────── */

const Timeline = styled.div`
	display: flex;
	flex-direction: column;
	gap: 10px;
`

const TimelineRow = styled.div`
	display: grid;
	grid-template-columns: 14px 1fr;
	column-gap: 10px;
	align-items: start;
`

const TimelineDotWrap = styled.div`
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 2px;
	padding-top: 4px;
	min-height: 100%;
`

const TimelineDot = styled.span<{ $filled?: boolean; $color?: string }>`
	width: 9px;
	height: 9px;
	border-radius: 50%;
	background: ${(p) => (p.$filled ? (p.$color ?? PRIMARY) : 'transparent')};
	border: 2px solid ${(p) => p.$color ?? PRIMARY};
	box-shadow: 0 0 0 3px ${(p) => `${p.$color ?? PRIMARY}1a`};
`

const TimelineConnector = styled.span`
	width: 2px;
	flex: 1;
	min-height: 18px;
	background: ${INK_10};
	border-radius: 999px;
`

const TimelineBody = styled.div`
	display: flex;
	flex-direction: column;
	gap: 1px;
	padding-bottom: 6px;
	min-width: 0;
`

const TimelineLabel = styled.span<{ $color: string }>`
	display: inline-flex;
	align-items: center;
	gap: 5px;
	font-size: 11.5px;
	font-weight: 800;
	color: ${(p) => p.$color};
	letter-spacing: 0.5px;
	text-transform: uppercase;

	svg {
		opacity: 0.9;
	}
`

const TimelineTime = styled.span`
	display: inline-flex;
	align-items: baseline;
	gap: 8px;
	font-size: 15px;
	font-weight: 700;
	color: ${INK};
	font-variant-numeric: tabular-nums;
	letter-spacing: -0.2px;
	line-height: 1.3;
	flex-wrap: wrap;
`

const TimelineDate = styled.span`
	font-size: 12px;
	font-weight: 500;
	color: ${INK_60};
	letter-spacing: 0;
`

const TimelineNote = styled.div`
	color: ${INK_80};
	font-size: 13px;
	margin-top: 4px;
`

/* ── Follow-ups ───────────────────────────────────────────── */

const FollowupForm = styled.div`
	display: flex;
	gap: 8px;
	flex-wrap: wrap;
	padding: 14px;
	background: ${SURFACE};
	border: 1px solid ${INK_10};
	border-radius: 14px;

	input[type='datetime-local'] {
		padding: 10px 12px;
		border: 1px solid ${INK_10};
		border-radius: 10px;
		background: ${SURFACE};
		color: ${INK};
	}
	input[type='text'] {
		flex: 1 1 240px;
		padding: 10px 12px;
		border: 1px solid ${INK_10};
		border-radius: 10px;
		background: ${SURFACE};
		color: ${INK};
	}
`

/* Empty-state for the Follow-ups section — white card matching the
 * surrounding surfaces, with an animated hourglass that tips over
 * on a slow loop so the owner's eye catches the "waiting" state
 * without needing to read the copy. Respects reduced-motion. */
const hourglassFlip = keyframes`
	0%, 45%  { transform: rotate(0deg);    }
	50%      { transform: rotate(180deg);  }
	95%, 100% { transform: rotate(180deg); }
`

const hourglassSand = keyframes`
	0%, 100% { opacity: 1; }
	50%      { opacity: 0.35; }
`

const FollowupEmpty = styled.div`
	display: flex;
	align-items: center;
	gap: 14px;
	padding: 18px 20px;
	background: ${SURFACE};
	border: 1px solid ${INK_10};
	border-radius: 14px;
`

const FollowupEmptyIcon = styled.span`
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 42px;
	height: 42px;
	border-radius: 12px;
	background: ${PRIMARY_TINT};
	color: ${PRIMARY};
	flex-shrink: 0;
	overflow: hidden;

	svg {
		font-size: 24px;
		animation:
			${hourglassFlip} 3.6s cubic-bezier(0.65, 0, 0.35, 1) infinite,
			${hourglassSand} 3.6s ease-in-out infinite;
		transform-origin: center;
	}

	@media (prefers-reduced-motion: reduce) {
		svg {
			animation: none;
		}
	}
`

const FollowupEmptyText = styled.div`
	display: flex;
	flex-direction: column;
	gap: 2px;
	min-width: 0;

	strong {
		font-size: 14px;
		font-weight: 700;
		color: ${INK};
		letter-spacing: -0.1px;
	}
	span {
		font-size: 12.5px;
		color: ${INK_60};
	}
`

const PrimaryBtn = styled.button`
	display: inline-flex;
	align-items: center;
	gap: 4px;
	padding: 10px 18px;
	border: none;
	border-radius: 10px;
	background: ${PRIMARY};
	color: #fff;
	font-weight: 700;
	font-size: 13px;
	cursor: pointer;

	&:hover {
		filter: brightness(1.08);
	}
	&:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
`

const GhostBtn = styled.button`
	padding: 10px 14px;
	border: 1px solid ${INK_10};
	border-radius: 10px;
	background: ${SURFACE};
	color: ${INK};
	font-size: 13px;
	cursor: pointer;
`

const FollowupList = styled.div`
	display: flex;
	flex-direction: column;
	gap: 8px;
`

const FollowupItem = styled.div`
	display: flex;
	justify-content: space-between;
	align-items: flex-start;
	gap: 12px;
	padding: 12px 14px;
	border: 1px solid ${INK_10};
	border-radius: 12px;
	background: ${SURFACE};

	&:hover {
		border-color: ${PRIMARY};
	}
`

const FollowupEdit = styled.div`
	display: flex;
	gap: 8px;
	flex-wrap: wrap;
	align-items: center;
	padding: 12px 14px;
	border: 1px solid ${PRIMARY};
	border-radius: 12px;
	background: ${PRIMARY_TINT};

	input[type='datetime-local'],
	input[type='text'] {
		padding: 8px 10px;
		border: 1px solid ${INK_10};
		border-radius: 8px;
		background: ${SURFACE};
	}
	input[type='text'] {
		flex: 1 1 220px;
	}
`

const FollowupBodyCol = styled.div`
	display: flex;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
`

const FollowupWhen = styled.div`
	color: ${INK};
	font-size: 13px;
	font-weight: 700;
`

const FollowupNoteText = styled.div`
	color: ${INK_80};
	font-size: 13px;
`

const FollowupBy = styled.div`
	color: ${INK_45};
	font-size: 11px;
`

const FollowupActions = styled.div`
	display: inline-flex;
	gap: 2px;
`

const IconBtn = styled.button<{ $danger?: boolean }>`
	appearance: none;
	background: transparent;
	border: none;
	padding: 6px;
	border-radius: 8px;
	cursor: pointer;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	color: ${({ $danger }) => ($danger ? '#b91c1c' : INK_60)};

	svg {
		font-size: 18px;
	}

	&:hover {
		background: ${({ $danger }) => ($danger ? 'rgba(185, 28, 28, 0.08)' : INK_06)};
		color: ${({ $danger }) => ($danger ? '#b91c1c' : INK)};
	}
`

/* ── Sidebar — Proposal card (JobCard analog) ─────────────── */

const ProposalCard = styled.section`
	display: flex;
	flex-direction: column;
	border-radius: 24px;
	background: ${SURFACE};
	box-shadow: ${CARD_SHADOW};
	overflow: visible;
`

const ProposalCardTop = styled.div`
	position: relative;
	padding: 22px 24px 42px;
	border-radius: 24px 24px 0 0;
	background: linear-gradient(135deg, ${PRIMARY} 0%, #0a4e86 100%);
	color: #fff;
`

const ProposalCardLabel = styled.div`
	font-size: 12px;
	font-weight: 600;
	letter-spacing: 0.2px;
	color: rgba(255, 255, 255, 0.75);
`

const ProposalCardBig = styled.div`
	display: flex;
	align-items: baseline;
	gap: 6px;
	margin-top: 6px;
	line-height: 1.05;
	letter-spacing: -0.6px;
	color: #fff;
	font-variant-numeric: tabular-nums;

	.amount {
		font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 24px;
		font-weight: 800;
	}
`

const TypeChip = styled.span`
	position: absolute;
	right: 20px;
	top: 20px;
	display: inline-flex;
	align-items: center;
	padding: 4px 10px;
	border-radius: 999px;
	background: rgba(255, 255, 255, 0.18);
	color: #fff;
	font-size: 11px;
	font-weight: 700;
	letter-spacing: 0.4px;
	backdrop-filter: blur(6px);
`

const ProposalCardBody = styled.div`
	position: relative;
	margin: -22px 10px 10px;
	padding: 20px 22px;
	border-radius: 20px;
	background: ${SURFACE};
	box-shadow: 0 10px 24px -18px rgba(15, 23, 42, 0.25);
	display: flex;
	flex-direction: column;
	gap: 16px;
`

const FactGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	column-gap: 20px;
	row-gap: 18px;

	@media (max-width: 480px) {
		grid-template-columns: 1fr;
	}
`

const Fact = styled.div`
	display: flex;
	flex-direction: column;
	gap: 6px;
	min-width: 0;
`

const FactHead = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 6px;
`

const FactIcon = styled.span<{ $accent?: boolean }>`
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 22px;
	height: 22px;
	border-radius: 7px;
	background: ${(p) => (p.$accent ? 'rgba(3, 105, 161, 0.1)' : INK_06)};
	color: ${(p) => (p.$accent ? PRIMARY : INK_60)};
`

const FactLabel = styled.span`
	font-size: 11px;
	font-weight: 700;
	color: ${INK_60};
	letter-spacing: 0.3px;
	text-transform: uppercase;
`

const FactMain = styled.div`
	display: inline-flex;
	align-items: baseline;
	gap: 6px;
	min-width: 0;
	overflow-wrap: anywhere;
	line-height: 1.1;

	.num {
		font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 22px;
		font-weight: 700;
		color: ${INK};
		letter-spacing: -0.4px;
		font-variant-numeric: tabular-nums;
	}
	.word {
		font-size: 15px;
		font-weight: 700;
		color: ${INK};
		letter-spacing: -0.1px;
	}
	.word.muted {
		color: ${INK_45};
		font-weight: 500;
	}
	.unit {
		font-size: 12px;
		font-weight: 500;
		color: ${INK_60};
	}
`

/* ── Sidebar — small linked cards ─────────────────────────── */

const LinkedCard = styled.section`
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding: 16px 18px;
	border: 1px solid ${INK_10};
	border-radius: 16px;
	background: ${SURFACE};
`

const LinkedHead = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 8px;
	font-size: 11px;
	font-weight: 800;
	letter-spacing: 0.22em;
	text-transform: uppercase;
	color: ${INK_45};

	svg {
		color: ${PRIMARY};
	}
`

const LinkedTitle = styled.button`
	appearance: none;
	background: transparent;
	border: none;
	padding: 0;
	cursor: pointer;
	text-align: left;
	font: inherit;
	font-size: 14.5px;
	font-weight: 700;
	color: ${INK};
	line-height: 1.3;
	letter-spacing: -0.1px;

	&:hover {
		color: ${PRIMARY};
	}
`

const LinkedMeta = styled.div`
	color: ${INK_60};
	font-size: 12px;
	line-height: 1.5;
`

const LinkedExternal = styled.a`
	display: inline-flex;
	align-items: center;
	gap: 6px;
	color: ${INK_60};
	font-size: 12px;
	font-weight: 600;
	text-decoration: none;
	margin-top: 4px;

	&:hover {
		color: ${PRIMARY};
	}
`

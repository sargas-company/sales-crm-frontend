import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import styled, { keyframes } from 'styled-components'
import {
	AddRounded,
	ArrowBackRounded,
	HistoryRounded,
	KeyboardArrowDownRounded,
	ReplyRounded,
	SendRounded,
} from '@mui/icons-material'

import LeadPicker, {
	type LeadPickerLead,
} from '../../../components/proposal/LeadPicker'
import { useToast } from '../../../context/toast/ToastContext'
import { useCreateProposalMutation } from '../../../store/proposals/proposalsApi'
import type { ProposalType } from '../../../store/proposals/types/definition'

const INK = '#0f172a'
const INK_80 = 'rgba(15, 23, 42, 0.82)'
const INK_60 = 'rgba(15, 23, 42, 0.6)'
const INK_06 = 'rgba(15, 23, 42, 0.06)'
const SURFACE = '#ffffff'
const PRIMARY = 'rgb(3, 105, 161)'
const PRIMARY_TINT = '#f0f9ff'
const PILL_BG = 'rgba(14, 165, 233, 0.14)'
const PILL_FG = '#0369a1'

/**
 * Stand-alone creation page. Visually mirrors the preview/edit page
 * so the owner feels at home, but only the fields that make sense
 * before a proposal exists are shown — notes + the Status timeline
 * placeholder. Connects, sent-day counter, cover letter and
 * follow-ups land on the preview page after the row is persisted.
 */
const ProposalCreate = () => {
	const navigate = useNavigate()
	const { showToast } = useToast()
	const [createProposal, { isLoading }] = useCreateProposalMutation()

	const [title, setTitle] = useState('')
	const [proposalType, setProposalType] = useState<ProposalType>('Invite')
	const [comment, setComment] = useState('')
	const [lead, setLead] = useState<LeadPickerLead | null>(null)

	const canSubmit = title.trim().length > 0 && !isLoading

	const handleCreate = async () => {
		if (!canSubmit) return
		try {
			const created = await createProposal({
				title: title.trim(),
				proposalType,
				comment: comment.trim() || undefined,
				leadId: lead?.id,
			}).unwrap()
			navigate(`/proposal/preview/${created.id}`, { replace: true })
		} catch {
			showToast('Failed to create proposal', 'error')
		}
	}

	return (
		<ViewFade>
			<Shell>
				<TopRow>
					<BackChip
						type='button'
						onClick={() => navigate('/proposal/list/')}
					>
						<span className='arrow'>
							<ArrowBackRounded sx={{ fontSize: 16 }} />
						</span>
						<span>Back to proposals</span>
					</BackChip>

					<TopActions>
						<CreatePill
							type='button'
							onClick={handleCreate}
							disabled={!canSubmit}
						>
							<AddRounded sx={{ fontSize: 16 }} />
							<span>{isLoading ? 'Creating…' : 'Create proposal'}</span>
						</CreatePill>
					</TopActions>
				</TopRow>

				<Header>
					<HeaderLeft>
						<HeaderIcon>
							<SendRounded />
						</HeaderIcon>
						<HeaderText>
							<TitleInput
								value={title}
								onChange={(e) => setTitle(e.target.value)}
								placeholder='Untitled proposal'
								maxLength={240}
								autoFocus
							/>
						</HeaderText>
					</HeaderLeft>

					<BadgeStack>
						<Pill>
							<ReplyRounded sx={{ fontSize: 14 }} />
							Replied
						</Pill>
						<SelectHost>
							<Pill $editable>
								{proposalType === 'Invite' ? 'Invite' : 'Direct message'}
								<KeyboardArrowDownRounded sx={{ fontSize: 13 }} />
							</Pill>
							<InvisibleSelect
								value={proposalType}
								onChange={(e) =>
									setProposalType(e.target.value as ProposalType)
								}
								aria-label='Type'
							>
								<option value='Invite'>Invite</option>
								<option value='DirectMessage'>Direct message</option>
							</InvisibleSelect>
						</SelectHost>
						<InfoPill>New · not yet created</InfoPill>
					</BadgeStack>
				</Header>

				<Section>
					<SectionLabel>Notes</SectionLabel>
					<Textarea
						value={comment}
						onChange={(e) => setComment(e.target.value)}
						placeholder='Owner-only — what you want to remember about this one.'
						rows={5}
					/>
				</Section>

				<Section>
					<SectionLabel>Linked lead (optional)</SectionLabel>
					<LeadPicker value={lead} onChange={setLead} />
				</Section>

				<Section>
					<SectionLabel>Status timeline</SectionLabel>
					<TimelineEmpty>
						<TimelineIcon>
							<HistoryRounded />
						</TimelineIcon>
						<TimelineText>
							<TimelineTitle>Timeline will land here</TimelineTitle>
							<TimelineHint>
								Once the proposal is created the first “Replied” entry shows
								up, and every status move you make after that joins the list.
							</TimelineHint>
						</TimelineText>
					</TimelineEmpty>
				</Section>
			</Shell>
		</ViewFade>
	)
}

export default ProposalCreate

/* ═══════════════════════════════════════════════════════════════════
 * Shell + top row — mirror of ProposalPreview tokens so the two
 * pages feel like variants of the same form.
 * ═════════════════════════════════════════════════════════════════ */

const fadeIn = keyframes`
	from { opacity: 0; transform: translateY(6px); }
	to   { opacity: 1; transform: translateY(0); }
`

const ViewFade = styled.div`
	animation: ${fadeIn} 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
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

const CreatePill = styled.button`
	appearance: none;
	display: inline-flex;
	align-items: center;
	gap: 8px;
	padding: 10px 16px;
	border-radius: 12px;
	border: 1px solid ${PRIMARY};
	background: ${PRIMARY};
	color: #ffffff;
	font-family: inherit;
	font-size: 13px;
	font-weight: 700;
	letter-spacing: 0.02em;
	cursor: pointer;
	transition:
		background 140ms ease,
		border-color 140ms ease,
		opacity 140ms ease;

	&:hover:not(:disabled) {
		background: #025990;
		border-color: #025990;
	}
	&:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
`

const Header = styled.header`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16px;
	flex-wrap: wrap;
`

const HeaderLeft = styled.div`
	display: flex;
	align-items: center;
	gap: 14px;
	flex: 1 1 auto;
	min-width: 0;
`

const HeaderIcon = styled.span`
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 46px;
	height: 46px;
	border-radius: 14px;
	background: ${PILL_BG};
	color: ${PILL_FG};

	svg {
		font-size: 22px;
	}
`

const HeaderText = styled.div`
	flex: 1 1 auto;
	min-width: 0;
`

const TitleInput = styled.input`
	width: 100%;
	border: 0;
	background: transparent;
	font-family: inherit;
	font-size: 24px;
	font-weight: 800;
	color: ${INK};
	letter-spacing: -0.3px;
	line-height: 1.2;
	padding: 4px 2px;
	border-bottom: 1.5px dashed transparent;
	transition: border-color 160ms ease;

	&:focus {
		outline: none;
		border-bottom-color: rgba(3, 105, 161, 0.35);
	}
	&::placeholder {
		color: rgba(15, 23, 42, 0.3);
		font-weight: 700;
	}
`

const BadgeStack = styled.div`
	display: inline-flex;
	flex-direction: row;
	align-items: center;
	gap: 8px;
	flex-wrap: wrap;
`

const Pill = styled.span<{ $editable?: boolean }>`
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 5px 12px;
	border-radius: 999px;
	background: ${PILL_BG};
	color: ${PILL_FG};
	font-size: 11.5px;
	font-weight: 700;
	letter-spacing: 0.04em;
	text-transform: uppercase;
	white-space: nowrap;
	cursor: ${({ $editable }) => ($editable ? 'pointer' : 'default')};
`

const InfoPill = styled.span`
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 5px 12px;
	border-radius: 999px;
	background: ${INK_06};
	color: ${INK_80};
	font-size: 11.5px;
	font-weight: 700;
	letter-spacing: 0.04em;
	text-transform: uppercase;
	white-space: nowrap;
`

const SelectHost = styled.span`
	position: relative;
	display: inline-flex;
`

const InvisibleSelect = styled.select`
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
	opacity: 0;
	cursor: pointer;
`

const Section = styled.section`
	display: flex;
	flex-direction: column;
	gap: 8px;
`

const SectionLabel = styled.span`
	font-size: 11px;
	font-weight: 800;
	letter-spacing: 0.14em;
	text-transform: uppercase;
	color: ${INK_60};
`

const Textarea = styled.textarea`
	width: 100%;
	padding: 12px 14px;
	border: 1px solid #e2e8f0;
	border-radius: 12px;
	background: #ffffff;
	font-family: inherit;
	font-size: 13.5px;
	color: ${INK};
	line-height: 1.5;
	resize: vertical;
	min-height: 96px;
	transition:
		border-color 160ms ease,
		box-shadow 160ms ease;

	&:focus {
		outline: none;
		border-color: ${PRIMARY};
	}
	&::placeholder {
		color: rgba(15, 23, 42, 0.35);
	}
`

/* Timeline empty state with gently pulsing icon + rotating dash ring. */

const breathing = keyframes`
	0%, 100% { transform: scale(1); opacity: 0.55; }
	50%      { transform: scale(1.08); opacity: 1; }
`

const sweep = keyframes`
	0%   { transform: rotate(0deg); }
	100% { transform: rotate(360deg); }
`

const TimelineEmpty = styled.div`
	display: flex;
	align-items: center;
	gap: 16px;
	padding: 18px 2px;
`

const TimelineIcon = styled.span`
	position: relative;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 46px;
	height: 46px;
	border-radius: 50%;
	background: ${PILL_BG};
	color: ${PILL_FG};
	animation: ${breathing} 2.2s cubic-bezier(0.22, 1, 0.36, 1) infinite;

	svg {
		font-size: 22px;
	}

	&::after {
		content: '';
		position: absolute;
		inset: -4px;
		border-radius: 50%;
		border: 1.5px dashed rgba(14, 165, 233, 0.4);
		animation: ${sweep} 6s linear infinite;
	}
`

const TimelineText = styled.div`
	display: flex;
	flex-direction: column;
	gap: 3px;
`

const TimelineTitle = styled.span`
	font-size: 13.5px;
	font-weight: 800;
	color: ${INK};
	letter-spacing: -0.1px;
`

const TimelineHint = styled.span`
	font-size: 12px;
	font-weight: 500;
	color: ${INK_60};
	line-height: 1.4;
`

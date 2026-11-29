import { CSSProperties, FormEvent, useEffect, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate, useParams } from 'react-router-dom'
import styled, { createGlobalStyle } from 'styled-components'
import {
	AddRounded,
	DeleteOutline,
	LeaderboardOutlined,
	StarOutlineRounded,
	StarRounded,
} from '@mui/icons-material'

import { Select, SelectItem, TextField } from '../../../ui'
import useTheme from '../../../theme/useTheme'
import {
	Field,
	FormHeader,
	FormLoading,
	FormNotFound,
	SectionHead,
} from '../../../components/_shared/FormShell'
import {
	FieldGrid,
	FootActions,
	FootBar,
	FootLeft,
	DotMini,
	PrimaryGhostButton,
	PrimarySolidButton,
	Section,
	Shell,
	Surface,
} from '../../../components/_shared/formShell.styled'
import {
	upworkClientProfileName,
	upworkProfileName,
	useBulkUpsertUpworkPositionsMutation,
	useCreateUpworkKeywordMutation,
	useGetUpworkPositionQuery,
	useListUpworkClientProfilesQuery,
	useListUpworkKeywordsQuery,
	useListUpworkPositionsQuery,
	useListUpworkProfilesQuery,
	useUpdateUpworkKeywordMutation,
	useUpdateUpworkPositionMutation,
	type UpworkKeyword,
} from '../../../store/upwork/upworkApi'

interface Props {
	mode: 'create' | 'edit'
}

const todayIso = () => new Date().toISOString().slice(0, 10)
const normalize = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()

/* ─── Row layout for the Positions block (create mode).
 * Mirrors UpworkSnapshotForm's PositionsBlock exactly so the two
 * forms read as the same component at a glance. */
const PositionsBlock = styled.div`
	display: flex;
	flex-direction: column;
	gap: 8px;
`
const PositionsHeaderRow = styled.div`
	display: grid;
	grid-template-columns: minmax(0, 1fr) 110px auto;
	column-gap: 10px;
	align-items: center;
	margin-bottom: 2px;
	@media (max-width: 640px) {
		grid-template-columns: minmax(0, 1fr) 90px auto;
	}
`
const PositionRowGrid = styled.div`
	display: grid;
	grid-template-columns: minmax(0, 1fr) 110px auto;
	column-gap: 10px;
	align-items: center;
	@media (max-width: 640px) {
		grid-template-columns: minmax(0, 1fr) 90px auto;
	}
`
const PositionsHeader = styled.div`
	font-size: 11px;
	font-weight: 600;
	letter-spacing: 0.08em;
	text-transform: uppercase;
	color: #64748b;
	opacity: 0.8;
`
const PhraseCell = styled.div`
	display: flex;
	align-items: center;
	gap: 6px;
	min-width: 0;
	font-size: 13.5px;
	line-height: 1.3;
	color: inherit;
	.text {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.archived {
		margin-left: 2px;
		font-size: 10.5px;
		color: #92400e;
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}
`
const StarBtn = styled.button<{ $on: boolean }>`
	appearance: none;
	background: transparent;
	border: none;
	padding: 2px;
	cursor: pointer;
	display: inline-flex;
	color: ${({ $on }) => ($on ? '#eab308' : '#cbd5e1')};
	&:hover {
		color: ${({ $on }) => ($on ? '#ca8a04' : '#64748b')};
	}
	svg {
		font-size: 17px;
	}
`
const DeleteBtn = styled.button`
	appearance: none;
	background: transparent;
	border: 1px solid #e2e8f0;
	border-radius: 7px;
	width: 28px;
	height: 28px;
	padding: 0;
	cursor: pointer;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	color: #94a3b8;
	&:hover {
		background: #f8fafc;
		color: #64748b;
	}
	svg {
		font-size: 16px;
	}
`
const CompactInputCell = styled.div`
	input {
		font-size: 13.5px;
		padding-top: 0.5rem;
		padding-bottom: 0.5rem;
	}
`
const Empty = styled.div`
	font-size: 12.5px;
	color: #a5a1b0;
	padding: 4px 0 2px;
`
const AddRow = styled.div`
	display: flex;
	gap: 10px;
	align-items: center;
	margin-top: 14px;
	padding-top: 12px;
	border-top: 1px dashed #e2e8f0;
	flex-wrap: wrap;
	input,
	.select-button {
		font-size: 13.5px;
	}
`
const AddSelectCell = styled.div`
	width: 220px;
`
/* The UI-kit's Select portal ships with `max-height: 300px; overflow:
 * hidden auto`, but macOS default scrollbars are invisible until the
 * user is already scrolling — with a long per-dev keyword list the
 * dropdown reads as "cut off". Pin a slightly tighter cap and force
 * a visible scrollbar so the overflow is obvious. */
const CompactSelectDropdownStyle = createGlobalStyle`
  .select-portal {
    max-height: 170px !important;
    overflow-y: auto !important;
    scrollbar-gutter: stable;
    scrollbar-width: thin;
    scrollbar-color: #cbd5e1 transparent;
  }
  .select-portal::-webkit-scrollbar {
    width: 10px;
  }
  .select-portal::-webkit-scrollbar-thumb {
    background: #cbd5e1;
    border-radius: 6px;
    border: 2px solid transparent;
    background-clip: padding-box;
  }
  .select-portal::-webkit-scrollbar-thumb:hover {
    background: #94a3b8;
    background-clip: padding-box;
    border: 2px solid transparent;
  }
  .select-portal .select-option-item {
    font-size: 13.5px;
    padding: 6px 12px;
  }
`

/* Read-only field value used by edit mode in place of a Select /
 * TextField, so Date / Developer / Client / Query can't be changed
 * after creation while matching the input's visual footprint. */
const ReadOnlyValue = styled.div<{ $dark: boolean }>`
	padding: 10px 12px;
	border-radius: 8px;
	border: 1px solid ${(p) => (p.$dark ? '#273041' : '#e2e8f0')};
	background: ${(p) => (p.$dark ? '#1a2234' : '#f1f5f9')};
	color: ${(p) => (p.$dark ? '#94a3b8' : '#64748b')};
	font-size: 14px;
	min-height: 40px;
	display: flex;
	align-items: center;
`

interface PositionRow {
	keywordId: string
	position: string
}

interface CreateFormState {
	date: string
	developerProfileId: string
	clientProfileId: string
	positions: PositionRow[]
}

const emptyCreate = (): CreateFormState => ({
	date: todayIso(),
	developerProfileId: '',
	clientProfileId: '',
	positions: [],
})

const UpworkPositionForm = ({ mode }: Props) => {
	const nav = useNavigate()
	const { id } = useParams<{ id: string }>()
	const { theme } = useTheme()
	const isDark = theme.mode.name === 'dark'
	const isEdit = mode === 'edit'

	const { data: devProfiles = [] } = useListUpworkProfilesQuery()
	const { data: clientProfiles = [] } = useListUpworkClientProfilesQuery()
	const activeDevProfiles = useMemo(
		() => devProfiles.filter((p) => p.active),
		[devProfiles],
	)

	/* ── Edit mode (single position row) ─────────────────────────────
	 * Edit mode is a thin wrapper around the existing PATCH endpoint:
	 * only the `position` number is mutable; Date / Developer / Client
	 * / Query render as read-only labels. */
	const {
		data: existing,
		isLoading: loadingExisting,
		isError: notFound,
	} = useGetUpworkPositionQuery(id ?? '', { skip: !isEdit || !id })

	const [update, { isLoading: updating }] = useUpdateUpworkPositionMutation()
	const [editPosition, setEditPosition] = useState('')
	const [editError, setEditError] = useState<string | null>(null)

	useEffect(() => {
		if (isEdit && existing) setEditPosition(String(existing.position))
	}, [isEdit, existing])

	const handleEditSubmit = async (e: FormEvent) => {
		e.preventDefault()
		if (!id || !existing) return
		const pos = Number(editPosition)
		if (!editPosition || !Number.isFinite(pos) || pos < 1) {
			setEditError('Position must be a positive number')
			return
		}
		setEditError(null)
		await update({
			id,
			patch: { position: Math.trunc(pos) },
		}).unwrap()
		nav('/upwork/positions')
	}

	/* ── Create mode (bulk upsert) ───────────────────────────────────
	 * Mirrors UpworkSnapshotForm's Positions block: pick an existing
	 * keyword from the dev's catalogue, type a new one to extend the
	 * catalogue inline, star to toggle primary, delete to remove row.
	 * Submitting fires a single POST /upwork/positions/bulk that
	 * upserts every row in one transaction. */
	const [createState, setCreateState] = useState<CreateFormState>(emptyCreate)
	const [createErrors, setCreateErrors] = useState<{
		developerProfileId?: string
		clientProfileId?: string
	}>({})
	const [submitError, setSubmitError] = useState<string | null>(null)
	const [prefillAppliedFor, setPrefillAppliedFor] = useState<string | null>(null)
	const [newKwText, setNewKwText] = useState('')
	const [kwError, setKwError] = useState<string | null>(null)

	const { data: keywords = [] } = useListUpworkKeywordsQuery(
		createState.developerProfileId,
		{ skip: isEdit || !createState.developerProfileId },
	)
	const keywordById = useMemo(
		() => new Map(keywords.map((k) => [k.id, k])),
		[keywords],
	)

	/* One row per (date, dev, client, keyword) — enforced server-side.
	 * Pre-load already-recorded keyword ids for the chosen context so
	 * the prefill and "+ add existing" picker hide them instead of
	 * letting the user queue a submission that the server will 409 on. */
	const { data: existingPositions = [] } = useListUpworkPositionsQuery(
		{
			developerProfileId: createState.developerProfileId,
			clientProfileId: createState.clientProfileId,
			from: createState.date,
			to: createState.date,
		},
		{
			skip:
				isEdit ||
				!createState.developerProfileId ||
				!createState.clientProfileId ||
				!createState.date,
		},
	)
	const alreadyRecordedKeywordIds = useMemo(
		() => new Set(existingPositions.map((p) => p.keywordId)),
		[existingPositions],
	)
	const [createKeyword, { isLoading: creatingKw }] =
		useCreateUpworkKeywordMutation()
	const [updateKeyword] = useUpdateUpworkKeywordMutation()
	const [bulkUpsert, { isLoading: bulkSaving }] =
		useBulkUpsertUpworkPositionsMutation()

	/* Pre-fill every active keyword as a row with empty position when
	 * the (date, dev, client) context is first assembled — matches
	 * snapshot's prefill but with the one-per-(date, dev, client,
	 * keyword) rule applied client-side: anything already recorded for
	 * this context is excluded from the prefill (the user can't
	 * duplicate it, server would 409). Re-prefills from scratch when
	 * any axis of the context changes. */
	const contextKey =
		isEdit || !createState.developerProfileId
			? ''
			: `${createState.date}|${createState.developerProfileId}|${createState.clientProfileId}`

	useEffect(() => {
		if (isEdit || !createState.developerProfileId) return
		if (prefillAppliedFor === contextKey) return
		if (keywords.length === 0) {
			setPrefillAppliedFor(contextKey)
			setCreateState((prev) => ({ ...prev, positions: [] }))
			return
		}
		setCreateState((prev) => ({
			...prev,
			positions: keywords
				.filter(
					(k) => k.isActive && !alreadyRecordedKeywordIds.has(k.id),
				)
				.map((k) => ({ keywordId: k.id, position: '' })),
		}))
		setPrefillAppliedFor(contextKey)
	}, [
		isEdit,
		createState.developerProfileId,
		keywords,
		prefillAppliedFor,
		contextKey,
		alreadyRecordedKeywordIds,
	])

	const setCreateField = <K extends keyof CreateFormState>(
		k: K,
		v: CreateFormState[K],
	) =>
		setCreateState((p) => {
			const next = { ...p, [k]: v }
			/* Switching dev invalidates every keyword row (catalogue is
			 * per-dev) — clear rows and reset the prefill marker so the
			 * new dev's catalogue gets filled next render. */
			if (k === 'developerProfileId' && v !== p.developerProfileId) {
				next.positions = []
				setPrefillAppliedFor(null)
			}
			return next
		})

	/* View-transition wrapper for row add/remove animations. Same
	 * trick snapshot uses — each row gets a viewTransitionName so
	 * Chromium crossfades in/out. */
	const withViewTransition = (fn: () => void) => {
		type DocWithVT = Document & {
			startViewTransition?: (cb: () => void) => void
		}
		const d = document as DocWithVT
		if (typeof d.startViewTransition === 'function') {
			d.startViewTransition(() => flushSync(fn))
		} else {
			fn()
		}
	}

	const setPositionAt = (i: number, patch: Partial<PositionRow>) =>
		setCreateState((p) => ({
			...p,
			positions: p.positions.map((row, idx) =>
				idx === i ? { ...row, ...patch } : row,
			),
		}))

	const removePositionRow = (i: number) =>
		withViewTransition(() =>
			setCreateState((p) => ({
				...p,
				positions: p.positions.filter((_, idx) => idx !== i),
			})),
		)

	const usedKeywordIds = useMemo(
		() => new Set(createState.positions.map((r) => r.keywordId).filter(Boolean)),
		[createState.positions],
	)
	const availableKeywords = useMemo(
		() =>
			keywords.filter(
				(k) =>
					k.isActive &&
					!usedKeywordIds.has(k.id) &&
					!alreadyRecordedKeywordIds.has(k.id),
			),
		[keywords, usedKeywordIds, alreadyRecordedKeywordIds],
	)

	const addExistingKeyword = (keywordId: string) => {
		if (!keywordId) return
		withViewTransition(() =>
			setCreateState((p) => ({
				...p,
				positions: [...p.positions, { keywordId, position: '' }],
			})),
		)
	}

	const addNewKeyword = async () => {
		const text = normalize(newKwText)
		if (!text) {
			setKwError('phrase is empty')
			return
		}
		if (!createState.developerProfileId) {
			setKwError('pick a developer first')
			return
		}
		const existingKw = keywords.find((k) => k.text === text)
		if (existingKw) {
			if (!existingKw.isActive) {
				await updateKeyword({
					id: existingKw.id,
					profileId: createState.developerProfileId,
					patch: { isActive: true },
				}).unwrap()
			}
			addExistingKeyword(existingKw.id)
			setNewKwText('')
			setKwError(null)
			return
		}
		try {
			const kw = await createKeyword({
				profileId: createState.developerProfileId,
				text,
			}).unwrap()
			addExistingKeyword(kw.id)
			setNewKwText('')
			setKwError(null)
		} catch (err: unknown) {
			const data = (err as { data?: { message?: string } }).data
			setKwError(data?.message ?? 'failed to create keyword')
		}
	}

	const togglePrimary = async (kw: UpworkKeyword) => {
		await updateKeyword({
			id: kw.id,
			profileId: createState.developerProfileId,
			patch: { isPrimary: !kw.isPrimary },
		}).unwrap()
	}

	const handleCreateSubmit = async (e: FormEvent) => {
		e.preventDefault()
		const next: typeof createErrors = {}
		if (!createState.developerProfileId)
			next.developerProfileId = 'Pick a developer profile'
		if (!createState.clientProfileId)
			next.clientProfileId = 'Pick a client profile'
		if (Object.keys(next).length) {
			setCreateErrors(next)
			return
		}
		setCreateErrors({})

		/* Rows with empty / 0 / invalid position are skipped. Dedupe
		 * keywordIds client-side so the server never receives duplicate
		 * keys in one transaction. */
		const seen = new Set<string>()
		const rows = createState.positions
			.map((r) => ({
				keywordId: r.keywordId,
				position: Number(r.position),
			}))
			.filter(
				(r) =>
					r.keywordId &&
					Number.isFinite(r.position) &&
					r.position > 0 &&
					!seen.has(r.keywordId) &&
					(seen.add(r.keywordId), true),
			)

		if (rows.length === 0) {
			setSubmitError(
				'Enter a position (> 0) on at least one keyword row before saving.',
			)
			return
		}

		setSubmitError(null)
		try {
			await bulkUpsert({
				date: createState.date,
				developerProfileId: createState.developerProfileId,
				clientProfileId: createState.clientProfileId,
				rows,
			}).unwrap()
			nav('/upwork/positions')
		} catch (err: unknown) {
			type MaybeErr = {
				data?: { message?: string | string[] }
			}
			const e = err as MaybeErr
			const raw = Array.isArray(e.data?.message)
				? e.data.message.join('; ')
				: e.data?.message ?? ''
			setSubmitError(raw || 'Something went wrong saving positions. Try again.')
		}
	}

	if (isEdit && loadingExisting) return <FormLoading label='Loading entry…' />
	if (isEdit && notFound) return <FormNotFound label='Entry not found' />

	/* ── Render: EDIT ─────────────────────────────────────────────── */
	if (isEdit && existing) {
		return (
			<Shell $dark={isDark}>
				<Surface $dark={isDark}>
					<FormHeader
						backTo='/upwork/positions'
						backLabel='Back to positions'
						icon={<LeaderboardOutlined />}
						title='Edit position entry'
						subtitle='Date, developer, client and query are locked — only the position can be edited.'
						badgeLabel='Editing'
						badgeTone='edit'
					/>

					<form onSubmit={handleEditSubmit} noValidate>
						<Section $delay={80}>
							<SectionHead
								num='01'
								title='Context (read-only)'
								hint='Change these by creating a new entry.'
							/>
							<FieldGrid>
								<Field label='Date'>
									<ReadOnlyValue $dark={isDark}>
										{existing.date.slice(0, 10)}
									</ReadOnlyValue>
								</Field>
								<Field label='Developer profile'>
									<ReadOnlyValue $dark={isDark}>
										{upworkProfileName(existing.developerProfile)}
									</ReadOnlyValue>
								</Field>
								<Field label='Client profile'>
									<ReadOnlyValue $dark={isDark}>
										{upworkClientProfileName(existing.clientProfile)}
									</ReadOnlyValue>
								</Field>
								<Field label='Search query' span='full'>
									<ReadOnlyValue $dark={isDark}>
										{existing.keyword.text}
									</ReadOnlyValue>
								</Field>
							</FieldGrid>
						</Section>

						<Section $delay={140}>
							<SectionHead
								num='02'
								title='Position'
								hint='1 = top of results.'
							/>
							<FieldGrid>
								<Field
									label='Position'
									required
									span='third'
									error={editError ?? undefined}
								>
									<TextField
										name='position'
										type='number'
										value={editPosition}
										onChange={(e) => setEditPosition(e.target.value)}
										error={!!editError}
										width='100%'
									/>
								</Field>
							</FieldGrid>
						</Section>

						<FootBar $dark={isDark}>
							<FootLeft $dark={isDark}>
								<DotMini />
								Changes save on submit.
							</FootLeft>
							<FootActions>
								<PrimaryGhostButton
									type='button'
									onClick={() => nav('/upwork/positions')}
								>
									Cancel
								</PrimaryGhostButton>
								<PrimarySolidButton type='submit' disabled={updating}>
									{updating ? 'Saving…' : 'Save changes'}
								</PrimarySolidButton>
							</FootActions>
						</FootBar>
					</form>
				</Surface>
			</Shell>
		)
	}

	/* ── Render: CREATE ───────────────────────────────────────────── */
	const needsDev = devProfiles.length === 0
	const needsClient = clientProfiles.length === 0

	return (
		<Shell $dark={isDark}>
			<Surface $dark={isDark}>
				<FormHeader
					backTo='/upwork/positions'
					backLabel='Back to positions'
					icon={<LeaderboardOutlined />}
					title='New position entries'
					subtitle='Pick the date, developer and client. Then record where the developer landed for each tracked keyword.'
					badgeLabel='New'
					badgeTone='new'
				/>

				<form onSubmit={handleCreateSubmit} noValidate>
					<Section $delay={80}>
						<SectionHead
							num='01'
							title='When & who'
							hint='Date, developer profile and the client account that ran the search.'
						/>
						<FieldGrid>
							<Field label='Date' required>
								<TextField
									name='date'
									type='date'
									value={createState.date}
									onChange={(e) => setCreateField('date', e.target.value)}
									width='100%'
								/>
							</Field>
							<Field
								label='Developer profile'
								required
								error={createErrors.developerProfileId}
								hint={needsDev ? 'Create a developer profile first.' : undefined}
							>
								<Select
									label=''
									placeholder='Pick a developer profile'
									value={createState.developerProfileId}
									onChange={(v) =>
										setCreateField('developerProfileId', String(v ?? ''))
									}
									width='100%'
								>
									{activeDevProfiles.map((p) => (
										<SelectItem
											key={p.id}
											label={upworkProfileName(p)}
											value={p.id}
										/>
									))}
								</Select>
							</Field>
							<Field
								label='Client profile'
								required
								error={createErrors.clientProfileId}
								hint={needsClient ? 'Create a client profile first.' : undefined}
							>
								<Select
									label=''
									placeholder='Pick a client profile'
									value={createState.clientProfileId}
									onChange={(v) =>
										setCreateField('clientProfileId', String(v ?? ''))
									}
									width='100%'
								>
									{clientProfiles.map((c) => (
										<SelectItem
											key={c.id}
											label={upworkClientProfileName(c)}
											value={c.id}
										/>
									))}
								</Select>
							</Field>
						</FieldGrid>
					</Section>

					{createState.developerProfileId && (
						<Section $delay={160}>
							<SectionHead
								num='02'
								title='Positions'
								hint='One row per (date, developer, client, keyword) — anything already recorded for this context is hidden. Pick from the developer keywords, or type a new phrase and hit Add. Star marks the primary. Rows with empty position are skipped.'
							/>

							{createState.positions.length === 0 ? (
								<Empty>
									{alreadyRecordedKeywordIds.size > 0 &&
									availableKeywords.length === 0
										? `All keywords for this date / developer / client are already recorded. Edit those entries from the list, or add a new keyword below.`
										: 'No rows yet — add an existing keyword below, or create a new one.'}
								</Empty>
							) : (
								<PositionsBlock>
									<PositionsHeaderRow>
										<PositionsHeader>Phrase</PositionsHeader>
										<PositionsHeader>Position</PositionsHeader>
										<span />
									</PositionsHeaderRow>
									{createState.positions.map((row, i) => {
										const kw = keywordById.get(row.keywordId)
										const vtName = `pos-row-${row.keywordId || `new-${i}`}`
										return (
											<PositionRowGrid
												key={row.keywordId || `new-${i}`}
												style={
													{ viewTransitionName: vtName } as CSSProperties
												}
											>
												<PhraseCell>
													<span className='text'>
														{kw ? (
															kw.text
														) : (
															<em style={{ color: '#ef4444' }}>
																unknown keyword
															</em>
														)}
													</span>
													{kw && !kw.isActive && (
														<span className='archived'>archived</span>
													)}
													{kw && (
														<StarBtn
															type='button'
															$on={kw.isPrimary}
															title={
																kw.isPrimary
																	? 'Primary keyword'
																	: 'Mark as primary'
															}
															onClick={() => togglePrimary(kw)}
														>
															{kw.isPrimary ? (
																<StarRounded fontSize='small' />
															) : (
																<StarOutlineRounded fontSize='small' />
															)}
														</StarBtn>
													)}
												</PhraseCell>
												<CompactInputCell>
													<TextField
														name={`pos-${i}`}
														type='number'
														minValue={0}
														value={row.position}
														onChange={(e) => {
															const v = e.target.value
															if (v !== '' && Number(v) < 0) return
															setPositionAt(i, { position: v })
														}}
														width='100%'
														placeholder='0'
													/>
												</CompactInputCell>
												<DeleteBtn
													type='button'
													onClick={() => removePositionRow(i)}
													title='Remove row'
												>
													<DeleteOutline fontSize='small' />
												</DeleteBtn>
											</PositionRowGrid>
										)
									})}
								</PositionsBlock>
							)}

							<AddRow>
								<CompactSelectDropdownStyle />
								{availableKeywords.length > 0 && (
									<AddSelectCell>
										<Select
											label=''
											value=''
											placeholder='+ add existing'
											sizes='small'
											onChange={(v) => addExistingKeyword(String(v ?? ''))}
											width='100%'
										>
											{availableKeywords.map((k) => (
												<SelectItem
													key={k.id}
													label={k.isPrimary ? `★ ${k.text}` : k.text}
													value={k.id}
												/>
											))}
										</Select>
									</AddSelectCell>
								)}
								<TextField
									name='new-kw'
									value={newKwText}
									onChange={(e) => {
										setNewKwText(e.target.value)
										setKwError(null)
									}}
									onKeyDown={(e) => {
										if (e.key === 'Enter') {
											e.preventDefault()
											void addNewKeyword()
										}
									}}
									placeholder='full stack developer sass'
									style={{
										height: 46,
										boxSizing: 'border-box',
										paddingTop: 0,
										paddingBottom: 0,
										paddingLeft: 14,
										paddingRight: 14,
										width: 'calc(30ch + 28px)',
										maxWidth: '100%',
									}}
								/>
								<PrimaryGhostButton
									type='button'
									onClick={() => void addNewKeyword()}
									disabled={creatingKw || !newKwText.trim()}
								>
									<AddRounded fontSize='small' />
									Add phrase
								</PrimaryGhostButton>
							</AddRow>
							{kwError && (
								<div style={{ color: '#ef4444', fontSize: 12, marginTop: 6 }}>
									{kwError}
								</div>
							)}
						</Section>
					)}

					<div style={{ position: 'relative', paddingTop: 40 }}>
						<div
							style={{
								position: 'absolute',
								top: 12,
								left: 32,
								right: 32,
								color: '#dc2626',
								fontSize: 13,
								lineHeight: 1.4,
								opacity: submitError ? 1 : 0,
								transition: 'opacity 200ms ease',
								pointerEvents: submitError ? 'auto' : 'none',
							}}
							role={submitError ? 'alert' : undefined}
							aria-hidden={!submitError}
						>
							{submitError}
						</div>
						<FootBar $dark={isDark}>
							<FootLeft $dark={isDark}>
								<DotMini />
								One entry per filled row. The date / developer / client /
								keyword combination is unique — keywords already recorded
								for this context are hidden from the picker.
							</FootLeft>
							<FootActions>
								<PrimaryGhostButton
									type='button'
									onClick={() => nav('/upwork/positions')}
								>
									Cancel
								</PrimaryGhostButton>
								<PrimarySolidButton
									type='submit'
									disabled={bulkSaving}
									style={{ minWidth: 180, whiteSpace: 'nowrap', flexShrink: 0 }}
								>
									{bulkSaving ? 'Saving…' : 'Create entries'}
								</PrimarySolidButton>
							</FootActions>
						</FootBar>
					</div>
				</form>
			</Surface>
		</Shell>
	)
}

export default UpworkPositionForm

import { useEffect, useMemo, useRef, useState } from 'react'
import styled, { keyframes } from 'styled-components'
import {
	AddRounded,
	BoltRounded,
	CalculateOutlined,
	DeleteOutline,
	RestartAltRounded,
	SettingsOutlined,
	SpeedOutlined,
} from '@mui/icons-material'

import ConfirmModal from '../../../components/_shared/ConfirmModal'

const INK = '#0f172a'
const INK_60 = 'rgba(15, 23, 42, 0.6)'
const INK_45 = 'rgba(15, 23, 42, 0.45)'
const INK_10 = 'rgba(15, 23, 42, 0.08)'
const INK_06 = 'rgba(15, 23, 42, 0.06)'
const SURFACE = '#ffffff'
const PRIMARY = 'rgb(3, 105, 161)'
const PRIMARY_TINT = '#f0f9ff'
const ACCENT = '#e85d2f'
const ACCENT_TINT = 'rgba(232, 93, 47, 0.1)'

/* Bumped v2 → v3: model flipped so `bidsPerDay` (not connects) is
 * the user input per account, and reply counts are now derived
 * from reply-rate settings instead of being manual inputs. */
const STORAGE_KEY = 'proposalConnectsCalculator:v3'

interface Account {
	id: string
	label: string
	/** Bids the account sends in one working day — user input. */
	bidsPerDay: number
	/** Of those bids, how many are boosted. Each boost spends an
	 *  extra `connectsPerBoost` on top of the regular connect cost. */
	boostedBidsPerDay: number
}

interface CalculatorState {
	accounts: Account[]
	connectsPerBid: number
	connectsPerBoost: number
	connectPriceUsd: number
	taxPercent: number
	daysPerWeek: number
	daysPerMonth: number
	/** 6 → 6% of monthly bids turn into replies without boost. */
	replyRateNoBoostPercent: number
	/** 10 → 10% of monthly boosts give an extra reply on top. */
	replyRateBoostPercent: number
}

const DEFAULT_STATE: CalculatorState = {
	accounts: [
		{ id: 'a1', label: 'John Smith', bidsPerDay: 6, boostedBidsPerDay: 2 },
		{ id: 'a2', label: 'Emily Johnson', bidsPerDay: 0, boostedBidsPerDay: 0 },
	],
	connectsPerBid: 16,
	connectsPerBoost: 60,
	connectPriceUsd: 0.15,
	taxPercent: 10,
	daysPerWeek: 5,
	daysPerMonth: 20,
	replyRateNoBoostPercent: 6,
	replyRateBoostPercent: 10,
}

const num = (v: unknown, fallback: number): number => {
	const n = Number(v)
	return Number.isFinite(n) ? n : fallback
}

const loadState = (): CalculatorState => {
	try {
		const raw = localStorage.getItem(STORAGE_KEY)
		if (!raw) return DEFAULT_STATE
		const parsed = JSON.parse(raw)
		const accounts =
			Array.isArray(parsed?.accounts) && parsed.accounts.length > 0
				? parsed.accounts.map((a: Partial<Account> & Record<string, unknown>, idx: number) => ({
						id: typeof a.id === 'string' ? a.id : `a${idx}`,
						label: typeof a.label === 'string' ? a.label : `Account ${idx + 1}`,
						/* Older v1/v2 states persisted `connectsPerDay` instead
						 * of `bidsPerDay`. Fall back to deriving bids from the
						 * legacy value when present, otherwise 0. */
						bidsPerDay: num(
							a.bidsPerDay ??
								(typeof a.connectsPerDay === 'number'
									? a.connectsPerDay / (DEFAULT_STATE.connectsPerBid || 16)
									: undefined),
							0
						),
						boostedBidsPerDay: num(a.boostedBidsPerDay, 0),
					}))
				: DEFAULT_STATE.accounts
		return {
			...DEFAULT_STATE,
			...parsed,
			accounts,
			connectsPerBid: num(parsed?.connectsPerBid, DEFAULT_STATE.connectsPerBid),
			connectsPerBoost: num(parsed?.connectsPerBoost, DEFAULT_STATE.connectsPerBoost),
			connectPriceUsd: num(parsed?.connectPriceUsd, DEFAULT_STATE.connectPriceUsd),
			taxPercent: num(parsed?.taxPercent, DEFAULT_STATE.taxPercent),
			daysPerWeek: num(parsed?.daysPerWeek, DEFAULT_STATE.daysPerWeek),
			daysPerMonth: num(parsed?.daysPerMonth, DEFAULT_STATE.daysPerMonth),
			replyRateNoBoostPercent: num(
				parsed?.replyRateNoBoostPercent,
				DEFAULT_STATE.replyRateNoBoostPercent
			),
			replyRateBoostPercent: num(
				parsed?.replyRateBoostPercent,
				DEFAULT_STATE.replyRateBoostPercent
			),
		}
	} catch {
		return DEFAULT_STATE
	}
}

/* Count-up tween shared across numeric cells — same easing +
 * `prefers-reduced-motion` opt-out as the Sales / Job Posts views
 * use, so all headline numbers tick up/down consistently. */
const useCountUp = (target: number, duration = 650): number => {
	const safeTarget = Number.isFinite(target) ? target : 0
	/* Start from 0 so the number tweens up on first paint, just
	 * like the headline metrics on the Sales / Job Posts views. */
	const [display, setDisplay] = useState(0)
	const prev = useRef(0)
	useEffect(() => {
		if (
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		) {
			prev.current = safeTarget
			setDisplay(safeTarget)
			return
		}
		const from = prev.current
		const to = safeTarget
		if (from === to) return
		let raf = 0
		const start = performance.now()
		const step = (now: number) => {
			const t = Math.min(1, (now - start) / duration)
			const eased = 1 - Math.pow(1 - t, 3)
			const cur = from + (to - from) * eased
			setDisplay(cur)
			if (t < 1) raf = requestAnimationFrame(step)
			else prev.current = to
		}
		raf = requestAnimationFrame(step)
		return () => cancelAnimationFrame(raf)
	}, [safeTarget, duration])
	return display
}

const CountInt = ({ value }: { value: number }) => {
	const n = useCountUp(value)
	if (!Number.isFinite(value)) return <>—</>
	return <>{Math.round(n).toLocaleString('en-US')}</>
}

const CountMoney = ({ value }: { value: number }) => {
	const n = useCountUp(value)
	if (!Number.isFinite(value)) return <>—</>
	return <>${n.toFixed(2)}</>
}

const ConnectsCalculator = () => {
	const [state, setState] = useState<CalculatorState>(() => loadState())
	const [addOpen, setAddOpen] = useState(false)
	const [deleteTarget, setDeleteTarget] = useState<Account | null>(null)
	const [settingsOpen, setSettingsOpen] = useState(false)
	const [settingsClosing, setSettingsClosing] = useState(false)
	const [resetOpen, setResetOpen] = useState(false)
	const [resetClosing, setResetClosing] = useState(false)

	useEffect(() => {
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
		} catch {
			/* ignore quota / private mode errors */
		}
	}, [state])

	const totals = useMemo(() => {
		const perAccount = state.accounts.map((a) => ({
			id: a.id,
			bidsPerDay: a.bidsPerDay,
			connectsPerDay: a.bidsPerDay * state.connectsPerBid,
			boostedBidsPerDay: a.boostedBidsPerDay,
		}))

		const dayBids = perAccount.reduce((s, a) => s + a.bidsPerDay, 0)
		const dayConnects = dayBids * state.connectsPerBid
		const dayBoostedBids = perAccount.reduce((s, a) => s + a.boostedBidsPerDay, 0)

		const weekBids = dayBids * state.daysPerWeek
		const weekConnects = dayConnects * state.daysPerWeek
		const weekBoostedBids = dayBoostedBids * state.daysPerWeek

		const monthBids = dayBids * state.daysPerMonth
		const monthConnects = dayConnects * state.daysPerMonth
		const monthBoostedBids = dayBoostedBids * state.daysPerMonth

		const repliesNoBoost = Math.floor(monthBids * (state.replyRateNoBoostPercent / 100))

		const monthOutreachCost = Math.ceil(monthConnects * state.connectPriceUsd)
		const monthOutreachCostTax = monthOutreachCost * (1 + state.taxPercent / 100)

		const weekBoostConnects = weekBoostedBids * state.connectsPerBoost
		const monthBoostConnects = monthBoostedBids * state.connectsPerBoost
		const monthBoostCost = monthBoostConnects * state.connectPriceUsd
		const monthBoostCostTax = monthBoostCost * (1 + state.taxPercent / 100)

		const extraReplies = Math.round(monthBoostedBids * (state.replyRateBoostPercent / 100))
		const repliesWithBoost = repliesNoBoost + extraReplies

		const totalConnects = monthConnects + monthBoostConnects
		const totalCost = monthOutreachCost + monthBoostCost
		const totalCostTax = totalCost * (1 + state.taxPercent / 100)

		const costPerReplyWithBoost =
			repliesWithBoost > 0 ? totalCostTax / repliesWithBoost : Infinity

		return {
			perAccount,
			dayBids,
			dayConnects,
			dayBoostedBids,
			weekBids,
			weekConnects,
			weekBoostedBids,
			monthBids,
			monthConnects,
			monthBoostedBids,
			monthOutreachCost,
			monthOutreachCostTax,
			weekBoostConnects,
			monthBoostConnects,
			monthBoostCost,
			monthBoostCostTax,
			repliesNoBoost,
			repliesWithBoost,
			totalConnects,
			totalCost,
			totalCostTax,
			costPerReplyWithBoost,
		}
	}, [state])

	const updateAccount = (id: string, patch: Partial<Account>) =>
		setState((s) => ({
			...s,
			accounts: s.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a)),
		}))

	const confirmAddAccount = () => {
		setState((s) => ({
			...s,
			accounts: [
				...s.accounts,
				{
					id: `a${Date.now()}`,
					label: `Account ${s.accounts.length + 1}`,
					bidsPerDay: 0,
					boostedBidsPerDay: 0,
				},
			],
		}))
		setAddOpen(false)
	}

	const confirmReset = () => {
		setState(DEFAULT_STATE)
		setResetClosing(true)
	}

	const confirmDeleteAccount = () => {
		if (!deleteTarget) return
		setState((s) => ({
			...s,
			accounts: s.accounts.filter((a) => a.id !== deleteTarget.id),
		}))
		setDeleteTarget(null)
	}

	return (
		<ViewFade>
			<Shell>
				{/* ── Header ───────────────────────────────── */}
				<Header>
					<HeaderLeft>
						<HeaderIcon>
							<CalculateOutlined />
						</HeaderIcon>
						<HeaderText>
							<HeaderName>Connects calculator</HeaderName>
							<HeaderSub>
								Model outreach + boost spend. Numbers persist locally to your browser.
							</HeaderSub>
						</HeaderText>
					</HeaderLeft>
					<HeaderRight aria-hidden='true'>
						<span className='hand-line'>count every bolt</span>
						<span className='hand-flourish'>
							<svg viewBox='0 0 120 20' width='120' height='20'>
								<path
									d='M2 12 C 28 2, 60 22, 96 6'
									fill='none'
									stroke='currentColor'
									strokeWidth='2.2'
									strokeLinecap='round'
								/>
								<path
									d='M88 4 L 98 6 L 92 14'
									fill='none'
									stroke='currentColor'
									strokeWidth='2.2'
									strokeLinecap='round'
									strokeLinejoin='round'
								/>
							</svg>
						</span>
					</HeaderRight>
					<HeaderActions>
						<HeaderIconBtn
							type='button'
							data-kind='settings'
							onClick={() => setSettingsOpen(true)}
							aria-label='Rates & assumptions'
							title='Rates & assumptions'
						>
							<SettingsOutlined sx={{ fontSize: 20 }} />
						</HeaderIconBtn>
						<HeaderIconBtn
							type='button'
							data-kind='reset'
							onClick={() => setResetOpen(true)}
							aria-label='Reset calculator'
							title='Reset calculator'
						>
							<RestartAltRounded sx={{ fontSize: 20 }} />
						</HeaderIconBtn>
					</HeaderActions>
				</Header>

				{/* ── Grand total banner ──────────────────── */}
				<GrandTotal>
					<GrandHead>
						<SpeedOutlined sx={{ fontSize: 18 }} />
						Total with boosts · per month
					</GrandHead>
					<GrandBody>
						<GrandCell>
							<GrandSub>Connects</GrandSub>
							<GrandNum>
								<BoltRounded sx={{ fontSize: 26 }} />
								<CountInt value={totals.totalConnects} />
							</GrandNum>
						</GrandCell>
						<GrandCell>
							<GrandSub>Cost (incl. tax)</GrandSub>
							<GrandNum>
								<CountMoney value={totals.totalCostTax} />
							</GrandNum>
							<GrandSub style={{ marginTop: 4 }}>
								<CountMoney value={totals.totalCost} /> before tax
							</GrandSub>
						</GrandCell>
						<GrandCell>
							<GrandSub>Cost / reply</GrandSub>
							<GrandNum>
								<CountMoney value={totals.costPerReplyWithBoost} />
							</GrandNum>
						</GrandCell>
					</GrandBody>
				</GrandTotal>

				{/* ── Outreach spend (Расход на рассылки) ── */}
				<SheetBlock>
					<SheetBanner $num='01' $title='Outreach spend'>
						<AddAccountBtn type='button' onClick={() => setAddOpen(true)}>
							<AddRounded sx={{ fontSize: 22 }} />
							<span>Add account</span>
						</AddAccountBtn>
					</SheetBanner>

					<SheetTable $cols='minmax(180px, 1.2fr) 1fr 1fr 1fr 40px'>
						<SheetHeadRow>
							<div>Accounts</div>
							<div className='num'>Connects / day</div>
							<div className='num'>Bids / day</div>
							<div className='num'>Boosted bids / day</div>
							<div />
						</SheetHeadRow>
						{state.accounts.map((a, idx) => {
							const per = totals.perAccount[idx]
							return (
								<SheetDataRow key={a.id}>
									<input
										type='text'
										value={a.label}
										onChange={(e) => updateAccount(a.id, { label: e.target.value })}
									/>
									<CellHighlight>
										<CountInt value={per?.connectsPerDay ?? 0} />
									</CellHighlight>
									<CellInput
										type='number'
										min={0}
										value={a.bidsPerDay}
										onChange={(e) =>
											updateAccount(a.id, {
												bidsPerDay: Math.max(0, Number(e.target.value) || 0),
											})
										}
									/>
									<CellInput
										type='number'
										min={0}
										value={a.boostedBidsPerDay}
										onChange={(e) =>
											updateAccount(a.id, {
												boostedBidsPerDay: Math.max(0, Number(e.target.value) || 0),
											})
										}
									/>
									<RowDelete
										type='button'
										onClick={() => setDeleteTarget(a)}
										aria-label='Remove account'
										disabled={state.accounts.length === 1}
									>
										<DeleteOutline sx={{ fontSize: 16 }} />
									</RowDelete>
								</SheetDataRow>
							)
						})}

						<SheetTotalRow>
							<div>Per day</div>
							<CellTotal>
								<CountInt value={totals.dayConnects} />
							</CellTotal>
							<CellTotal>
								<CountInt value={totals.dayBids} />
							</CellTotal>
							<CellTotal>
								<CountInt value={totals.dayBoostedBids} />
							</CellTotal>
							<div />
						</SheetTotalRow>
						<SheetTotalRow>
							<div>Per week</div>
							<CellTotal>
								<CountInt value={totals.weekConnects} />
							</CellTotal>
							<CellTotal>
								<CountInt value={totals.weekBids} />
							</CellTotal>
							<CellTotal>
								<CountInt value={totals.weekBoostedBids} />
							</CellTotal>
							<div />
						</SheetTotalRow>
						<SheetTotalRow>
							<div>Per month</div>
							<CellTotal>
								<CountInt value={totals.monthConnects} />
							</CellTotal>
							<CellTotal>
								<CountInt value={totals.monthBids} />
							</CellTotal>
							<CellTotal>
								<CountInt value={totals.monthBoostedBids} />
							</CellTotal>
							<div />
						</SheetTotalRow>
					</SheetTable>

					<SheetKvRow>
						<Kv>
							Replies / month · no boost
							<Small>({state.replyRateNoBoostPercent}% of monthly bids)</Small>
						</Kv>
						<StrongVal>
							<CountInt value={totals.repliesNoBoost} />
						</StrongVal>
					</SheetKvRow>

					<SheetKvRow $tone='muted'>
						<Kv>Cost · no boost</Kv>
						<CostRow>
							<Pre>
								<CountMoney value={totals.monthOutreachCost} />
							</Pre>
							<TaxTag>+{state.taxPercent}% tax</TaxTag>
							<Post>
								<CountMoney value={totals.monthOutreachCostTax} />
							</Post>
						</CostRow>
					</SheetKvRow>
				</SheetBlock>

				{/* ── Boost spend (Расход на бусты) ─────── */}
				<SheetBlock>
					<SheetBanner $num='02' $title='Boost spend' />

					<SheetTable $cols='1fr 1fr 1fr 1fr'>
						<SheetHeadRow>
							<div>
								Boosts / week
								<Small>({state.connectsPerBoost} connects each)</Small>
							</div>
							<div className='num'>Connects · week</div>
							<div className='num'>Connects · month</div>
							<div className='num'>Cost ($)</div>
						</SheetHeadRow>
						<SheetDataRow>
							<CellHighlight>
								<CountInt value={totals.weekBoostedBids} />
							</CellHighlight>
							<CellHighlight>
								<CountInt value={totals.weekBoostConnects} />
							</CellHighlight>
							<CellHighlight>
								<CountInt value={totals.monthBoostConnects} />
							</CellHighlight>
							<CostCell>
								<Pre>
									<CountMoney value={totals.monthBoostCost} />
								</Pre>
								<TaxTag>+{state.taxPercent}%</TaxTag>
								<Post>
									<CountMoney value={totals.monthBoostCostTax} />
								</Post>
							</CostCell>
						</SheetDataRow>
					</SheetTable>

					<SheetKvRow>
						<Kv>
							Replies / month · with boost
							<Small>(base + {state.replyRateBoostPercent}% of boosted sends)</Small>
						</Kv>
						<StrongVal>
							<CountInt value={totals.repliesWithBoost} />
						</StrongVal>
					</SheetKvRow>
				</SheetBlock>
			</Shell>

			{addOpen && (
				<ConfirmModal
					icon={<AddRounded />}
					iconTone='info'
					title='Add a new account?'
					description='A blank account row will be added to the table. You can edit or remove it afterwards.'
					confirmLabel='Add'
					confirmLoadingLabel='Adding…'
					confirmColor='primary'
					onClose={() => setAddOpen(false)}
					onConfirm={confirmAddAccount}
				/>
			)}

			{deleteTarget && (
				<ConfirmModal
					icon={<DeleteOutline />}
					iconTone='danger'
					title={`Remove ${deleteTarget.label}?`}
					description='The account row and its numbers will be dropped from the calculator. This cannot be undone.'
					confirmLabel='Remove'
					confirmLoadingLabel='Removing…'
					confirmColor='error'
					onClose={() => setDeleteTarget(null)}
					onConfirm={confirmDeleteAccount}
				/>
			)}

			{resetOpen && (
				<ConfirmModal
					icon={<RestartAltRounded />}
					iconTone='danger'
					title='Reset calculator?'
					description='Accounts, settings and all tuned knobs will be restored to defaults. This cannot be undone.'
					confirmLabel='Reset'
					confirmLoadingLabel='Resetting…'
					confirmColor='error'
					forceClose={resetClosing}
					onClose={() => {
						setResetOpen(false)
						setResetClosing(false)
					}}
					onConfirm={confirmReset}
				/>
			)}

			{settingsOpen && (
				<ConfirmModal
					icon={<SettingsOutlined />}
					iconTone='info'
					title='Rates & assumptions'
					description='Tune the knobs — changes apply instantly across the calculator.'
					confirmLabel='Done'
					confirmColor='primary'
					hideCancel
					maxWidth={560}
					forceClose={settingsClosing}
					onClose={() => {
						setSettingsOpen(false)
						setSettingsClosing(false)
					}}
					onConfirm={() => setSettingsClosing(true)}
				>
					<SettingsGrid>
						<AsmField>
							<label>Connects / bid</label>
							<input
								type='number'
								min={1}
								value={state.connectsPerBid}
								onChange={(e) =>
									setState((s) => ({
										...s,
										connectsPerBid: Math.max(1, Number(e.target.value) || 0),
									}))
								}
							/>
						</AsmField>
						<AsmField>
							<label>Connects / boost</label>
							<input
								type='number'
								min={0}
								value={state.connectsPerBoost}
								onChange={(e) =>
									setState((s) => ({
										...s,
										connectsPerBoost: Math.max(0, Number(e.target.value) || 0),
									}))
								}
							/>
						</AsmField>
						<AsmField>
							<label>Connect price, $</label>
							<input
								type='number'
								min={0}
								step={0.01}
								value={state.connectPriceUsd}
								onChange={(e) =>
									setState((s) => ({
										...s,
										connectPriceUsd: Math.max(0, Number(e.target.value) || 0),
									}))
								}
							/>
						</AsmField>
						<AsmField>
							<label>Tax, %</label>
							<input
								type='number'
								min={0}
								step={0.1}
								value={state.taxPercent}
								onChange={(e) =>
									setState((s) => ({
										...s,
										taxPercent: Math.max(0, Number(e.target.value) || 0),
									}))
								}
							/>
						</AsmField>
						<AsmField>
							<label>Days / week</label>
							<input
								type='number'
								min={1}
								max={7}
								value={state.daysPerWeek}
								onChange={(e) =>
									setState((s) => ({
										...s,
										daysPerWeek: Math.max(1, Math.min(7, Number(e.target.value) || 0)),
									}))
								}
							/>
						</AsmField>
						<AsmField>
							<label>Days / month</label>
							<input
								type='number'
								min={1}
								max={31}
								value={state.daysPerMonth}
								onChange={(e) =>
									setState((s) => ({
										...s,
										daysPerMonth: Math.max(1, Math.min(31, Number(e.target.value) || 0)),
									}))
								}
							/>
						</AsmField>
						<AsmField>
							<label>Reply rate · no boost, %</label>
							<input
								type='number'
								min={0}
								max={100}
								step={0.1}
								value={state.replyRateNoBoostPercent}
								onChange={(e) =>
									setState((s) => ({
										...s,
										replyRateNoBoostPercent: Math.max(
											0,
											Math.min(100, Number(e.target.value) || 0)
										),
									}))
								}
							/>
						</AsmField>
						<AsmField>
							<label>Reply rate · boost, %</label>
							<input
								type='number'
								min={0}
								max={100}
								step={0.1}
								value={state.replyRateBoostPercent}
								onChange={(e) =>
									setState((s) => ({
										...s,
										replyRateBoostPercent: Math.max(
											0,
											Math.min(100, Number(e.target.value) || 0)
										),
									}))
								}
							/>
						</AsmField>
					</SettingsGrid>
				</ConfirmModal>
			)}
		</ViewFade>
	)
}

export default ConnectsCalculator

/* ── Styled ───────────────────────────────────────────────── */

const fadeUp = keyframes`
	from { opacity: 0; transform: translateY(6px); }
	to   { opacity: 1; transform: translateY(0); }
`

const iconFloat = keyframes`
	0%, 100% { transform: translateY(0) rotate(0deg); }
	50%      { transform: translateY(-3px) rotate(-2deg); }
`

const handDraw = keyframes`
	from { opacity: 0; transform: translate(-6px, 4px) rotate(-6deg); }
	to   { opacity: 1; transform: translate(0, 0)     rotate(-6deg); }
`

const flourishDraw = keyframes`
	from { stroke-dashoffset: 240; opacity: 0; }
	to   { stroke-dashoffset: 0;   opacity: 1; }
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
	padding: 32px 36px 36px;
	display: flex;
	flex-direction: column;
	gap: 24px;

	@media (max-width: 767px) {
		padding: 22px 18px 24px;
		gap: 20px;
		border-radius: 12px;
	}
`

const Header = styled.header`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 24px;
	padding-bottom: 22px;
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

const HeaderName = styled.h1`
	margin: 0;
	font-size: 24px;
	font-weight: 800;
	letter-spacing: -0.015em;
	color: ${INK};
	line-height: 1.2;
`

const HeaderSub = styled.p`
	margin: 0;
	font-size: 13px;
	color: ${INK_60};
	max-width: 64ch;
`

const HeaderRight = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 4px;
	padding-right: 6px;
	flex-shrink: 0;

	.hand-line {
		font-family: 'Caveat', 'Brush Script MT', cursive;
		font-size: 38px;
		font-weight: 700;
		line-height: 1;
		color: ${PRIMARY};
		transform: rotate(-6deg);
		transform-origin: right center;
		text-shadow: 0 6px 22px rgba(3, 105, 161, 0.18);
		animation: ${handDraw} 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.15s both;
		white-space: nowrap;
	}
	.hand-flourish {
		display: inline-flex;
		color: ${PRIMARY};
		opacity: 0.9;
		margin-right: -4px;
		transform: rotate(-4deg);
	}
	.hand-flourish svg path {
		stroke-dasharray: 240;
		stroke-dashoffset: 240;
		animation: ${flourishDraw} 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.55s forwards;
	}

	@media (prefers-reduced-motion: reduce) {
		.hand-line {
			animation: none;
			transform: rotate(-6deg);
		}
		.hand-flourish svg path {
			animation: none;
			stroke-dashoffset: 0;
			opacity: 1;
		}
	}
	@media (max-width: 767px) {
		display: none;
	}
`

/* ── Grand total banner ──────────────────────────────── */

const GrandTotal = styled.div`
	position: relative;
	display: flex;
	flex-direction: column;
	gap: 14px;
	padding: 22px 46px 22px 24px;
	border-radius: 18px;
	background: linear-gradient(135deg, ${PRIMARY} 0%, #0a4e86 100%);
	color: #fff;
	box-shadow: 0 10px 28px -14px rgba(3, 105, 161, 0.45);
`

const gearSpin = keyframes`
	from { transform: rotate(0deg); }
	to   { transform: rotate(360deg); }
`

const resetFlip = keyframes`
	0%   { transform: rotate(0deg); }
	100% { transform: rotate(-360deg); }
`

const HeaderActions = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 8px;
	flex-shrink: 0;
`

const HeaderIconBtn = styled.button`
	appearance: none;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 36px;
	height: 36px;
	padding: 0;
	margin: 0;
	border: 1px solid ${INK_10};
	border-radius: 10px;
	background: #fff;
	color: ${INK_60};
	cursor: pointer;
	line-height: 0;
	font-size: 0;
	transition:
		border-color 0.15s ease,
		color 0.15s ease;

	&:hover {
		border-color: ${PRIMARY};
		color: ${PRIMARY};
	}

	&:focus-visible {
		outline: 2px solid ${PRIMARY};
		outline-offset: 2px;
	}

	svg {
		display: block;
	}

	&[data-kind='settings'] svg {
		animation: ${gearSpin} 14s linear infinite;
	}
	&[data-kind='settings']:hover svg {
		animation-duration: 2s;
	}

	&[data-kind='reset'] svg {
		transition: transform 0.5s cubic-bezier(0.34, 1.35, 0.64, 1);
	}
	&[data-kind='reset']:hover svg {
		transform: rotate(-180deg);
	}
	&[data-kind='reset']:active svg {
		animation: ${resetFlip} 0.7s cubic-bezier(0.34, 1.35, 0.64, 1);
	}

	@media (prefers-reduced-motion: reduce) {
		svg {
			animation: none !important;
		}
	}
`

const GrandHead = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 8px;
	font-size: 11px;
	font-weight: 800;
	letter-spacing: 0.22em;
	text-transform: uppercase;
	color: rgba(255, 255, 255, 0.78);
	svg {
		color: rgba(255, 255, 255, 0.9);
	}
`

const GrandBody = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
	gap: 20px;
`

const GrandCell = styled.div`
	display: flex;
	flex-direction: column;
	gap: 2px;
`

const GrandSub = styled.div`
	font-size: 11px;
	color: rgba(255, 255, 255, 0.7);
	letter-spacing: 0.08em;
	text-transform: uppercase;
	font-weight: 600;
`

const GrandNum = styled.div`
	display: inline-flex;
	align-items: baseline;
	gap: 8px;
	font-family: 'JetBrains Mono', ui-monospace, monospace;
	font-size: 30px;
	font-weight: 800;
	letter-spacing: -0.02em;
	color: #fff;
	font-variant-numeric: tabular-nums;
	line-height: 1.1;

	svg {
		color: #fff;
		align-self: center;
	}
	.currency {
		font-size: 18px;
		font-weight: 700;
		color: rgba(255, 255, 255, 0.8);
	}
`

/* ── Sheet-style blocks ───────────────────────────── */

const SheetBlock = styled.section`
	display: flex;
	flex-direction: column;
	gap: 0;
	border: 1px solid ${INK_10};
	border-radius: 14px;
	overflow: hidden;
	background: ${SURFACE};
`

const SheetBanner = styled.div<{ $num: string; $title: string }>`
	position: relative;
	padding: 20px 170px 20px 20px;
	background: #ffffff;
	border-bottom: 1px solid ${INK_10};

	&::before {
		content: '${(p) => p.$num} /';
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.1em;
		color: ${INK_45};
		margin-right: 12px;
	}
	&::after {
		content: '${(p) => p.$title.toUpperCase()}';
		font-size: 13px;
		font-weight: 800;
		letter-spacing: 0.32em;
		color: ${INK};
	}
`

const plusSpin = keyframes`
	0%   { transform: rotate(0deg);   animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1); }
	18%  { transform: rotate(360deg); animation-timing-function: linear; }
	32%  { transform: rotate(360deg); animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1); }
	50%  { transform: rotate(720deg); animation-timing-function: cubic-bezier(0.4, 0, 0.6, 1); }
	100% { transform: rotate(720deg); }
`

/* Travelling light along the pill's PERIMETER.
 *
 * Trick: `::before` is a giant square that holds the rotating
 * conic-gradient; it's clipped to the button by `overflow: hidden`.
 * `::after` paints the orange fill inset by 2px, covering the
 * centre and leaving only a 2px ring where the conic shows
 * through. The lit arc of the conic travels around that ring —
 * reads as a light sliding along the border, not a halo bleeding
 * outside the button. */
const haloSpin = keyframes`
	from { transform: translate(-50%, -50%) rotate(0deg); }
	to   { transform: translate(-50%, -50%) rotate(360deg); }
`

const AddAccountBtn = styled.button`
	position: absolute;
	top: 50%;
	right: 12px;
	transform: translateY(-50%);
	appearance: none;
	display: inline-flex;
	align-items: center;
	gap: 8px;
	padding: 7px 14px 7px 10px;
	border: none;
	border-radius: 999px;
	background: ${ACCENT};
	color: #ffffff;
	font: inherit;
	font-size: 11px;
	font-weight: 800;
	letter-spacing: 0.14em;
	text-transform: uppercase;
	cursor: pointer;
	line-height: 1;
	overflow: hidden;
	box-shadow: 0 2px 6px -2px rgba(232, 93, 47, 0.5);
	transition:
		filter 160ms ease,
		transform 160ms ease;

	/* Rotating conic — oversized square centred on the button,
	 * clipped by overflow:hidden so only the part inside the pill
	 * is visible. The bright arc sweeps the edge pixels as it
	 * rotates. */
	&::before {
		content: '';
		position: absolute;
		top: 50%;
		left: 50%;
		width: 240%;
		aspect-ratio: 1;
		transform: translate(-50%, -50%);
		background: conic-gradient(
			from 0deg,
			transparent 0deg,
			transparent 240deg,
			rgba(255, 255, 255, 0.95) 300deg,
			rgba(255, 217, 170, 0.85) 330deg,
			transparent 360deg
		);
		animation: ${haloSpin} 2.8s linear infinite;
		pointer-events: none;
	}

	/* Solid fill — inset 1.5px so only a thin ring of the conic
	 * shows through along the pill's perimeter. */
	&::after {
		content: '';
		position: absolute;
		inset: 1.5px;
		border-radius: 999px;
		background: ${ACCENT};
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18);
		pointer-events: none;
	}

	> * {
		position: relative;
		z-index: 1;
	}

	svg {
		display: block;
		color: #ffffff;
		animation: ${plusSpin} 9s infinite;
	}

	&:hover {
		filter: brightness(1.06);
	}
	&:active {
		transform: translateY(-50%) scale(0.97);
	}
	&:active svg {
		animation-duration: 2.4s;
	}

	@media (prefers-reduced-motion: reduce) {
		svg,
		&::before {
			animation: none;
		}
	}
`

const SheetTable = styled.div<{ $cols: string }>`
	--cols: ${(p) => p.$cols};
`

const SheetHeadRow = styled.div`
	display: grid;
	grid-template-columns: var(--cols);
	gap: 0;
	align-items: center;
	padding: 10px 16px;
	background: ${SURFACE};
	font-size: 10.5px;
	font-weight: 800;
	letter-spacing: 0.18em;
	text-transform: uppercase;
	color: ${INK_60};
	border-bottom: 1px solid ${INK_10};

	.num {
		text-align: right;
	}
`

const SheetDataRow = styled.div`
	display: grid;
	grid-template-columns: var(--cols);
	gap: 0;
	align-items: stretch;
	border-bottom: 1px solid ${INK_10};
	min-height: 44px;

	> * {
		padding: 8px 14px;
		display: inline-flex;
		align-items: center;
		min-width: 0;
	}
	> *:not(:last-child) {
		border-right: 1px solid ${INK_10};
	}
	input[type='text'] {
		border: 1px solid transparent;
		background: transparent;
		color: ${INK};
		font: inherit;
		font-size: 13.5px;
		font-weight: 600;
		width: 100%;
		padding: 0 8px;
		border-radius: 6px;
		transition: border-color 220ms ease;
	}
	input[type='text']:focus {
		outline: none;
		border-color: ${PRIMARY};
	}
`

/* Editable number cells (bids / day, boosted bids / day). Orange
 * text flags "this one is a hand-entered knob" — derived numbers
 * stay in ink-dark mono so the eye separates input vs. computed. */
const CellInput = styled.input`
	border: 1px solid transparent;
	background: transparent;
	color: ${ACCENT};
	font: inherit;
	font-size: 14px;
	font-weight: 800;
	font-variant-numeric: tabular-nums;
	text-align: right;
	width: 100%;
	padding: 0 8px;
	border-radius: 6px;
	transition: border-color 220ms ease;

	&:focus {
		outline: none;
		border-color: ${PRIMARY};
	}
`

/* Derived number — same shape as inputs, no coloured fill. Weight
 * + mono font carry the "this is computed" signal on their own. */
const CellHighlight = styled.div`
	justify-content: flex-end;
	background: transparent;
	color: ${INK};
	font-family: 'JetBrains Mono', ui-monospace, monospace;
	font-size: 15px;
	font-weight: 800;
	letter-spacing: -0.2px;
	font-variant-numeric: tabular-nums;
`

const CellTotal = styled.div`
	justify-content: flex-end;
	font-family: 'JetBrains Mono', ui-monospace, monospace;
	font-size: 14px;
	font-weight: 700;
	color: ${INK};
	font-variant-numeric: tabular-nums;
`

const SheetTotalRow = styled.div`
	display: grid;
	grid-template-columns: var(--cols);
	gap: 0;
	align-items: stretch;
	min-height: 40px;
	background: ${INK_06};

	> * {
		padding: 8px 14px;
		display: inline-flex;
		align-items: center;
	}
	> *:not(:last-child) {
		border-right: 1px solid ${INK_10};
	}
	> *:first-child {
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: ${INK_60};
	}

	& + & {
		border-top: 1px solid ${INK_10};
	}
`

const RowDelete = styled.button`
	appearance: none;
	background: transparent;
	border: none;
	padding: 0;
	margin: 0 auto;
	width: 28px;
	height: 28px;
	min-width: 28px;
	border-radius: 8px;
	cursor: pointer;
	align-self: center;
	justify-self: center;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	color: ${INK_45};
	transition:
		background 140ms ease,
		color 140ms ease;

	&:hover:not(:disabled) {
		background: rgba(239, 68, 68, 0.1);
		color: #b91c1c;
	}
	&:disabled {
		opacity: 0.3;
		cursor: not-allowed;
	}
`

const SheetKvRow = styled.div<{ $tone?: 'muted' }>`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 14px;
	padding: 12px 18px;
	border-top: 1px solid ${INK_10};
	background: ${(p) => (p.$tone === 'muted' ? INK_06 : SURFACE)};
`

const Kv = styled.span`
	font-size: 12px;
	font-weight: 800;
	letter-spacing: 0.2px;
	text-transform: uppercase;
	color: ${INK};
`

const CostRow = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 10px;
`

const CostCell = styled.div`
	justify-content: flex-end;
	display: inline-flex;
	align-items: center;
	gap: 8px;
	flex-wrap: wrap;
`

const Pre = styled.span`
	color: ${INK_60};
	font-family: 'JetBrains Mono', ui-monospace, monospace;
	font-size: 13px;
	font-weight: 700;
	font-variant-numeric: tabular-nums;
`

const TaxTag = styled.span`
	display: inline-flex;
	align-items: center;
	padding: 2px 8px;
	border-radius: 999px;
	background: ${INK_06};
	color: ${INK_60};
	font-size: 10.5px;
	font-weight: 700;
	letter-spacing: 0.1em;
	text-transform: uppercase;
`

const Post = styled.span`
	color: ${INK};
	font-family: 'JetBrains Mono', ui-monospace, monospace;
	font-size: 16px;
	font-weight: 800;
	letter-spacing: -0.2px;
	font-variant-numeric: tabular-nums;
`

const StrongVal = styled.span`
	display: inline-flex;
	align-items: center;
	gap: 6px;
	color: ${PRIMARY};
	font-family: 'JetBrains Mono', ui-monospace, monospace;
	font-size: 20px;
	font-weight: 800;
	letter-spacing: -0.2px;
	font-variant-numeric: tabular-nums;
`

const Small = styled.span`
	display: inline-block;
	margin-left: 8px;
	font-size: 12px;
	letter-spacing: 0.2px;
	color: ${INK_60};
	text-transform: uppercase;
	font-weight: 400;
`

/* ── Settings modal body ─────────────────────── */

const SettingsGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 14px 16px;
	width: 100%;
	text-align: left;

	@media (max-width: 460px) {
		grid-template-columns: 1fr;
	}
`

const AsmField = styled.label`
	display: flex;
	flex-direction: column;
	gap: 4px;

	label {
		font-size: 10px;
		font-weight: 700;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: ${INK_60};
	}
	input {
		width: 100%;
		padding: 10px 12px;
		border: 1px solid ${INK_10};
		border-radius: 10px;
		background: ${SURFACE};
		font: inherit;
		font-size: 14px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: ${INK};
		text-align: right;
		transition: border-color 220ms ease;
	}
	input:focus {
		outline: none;
		border-color: ${PRIMARY};
	}
`

import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { skipToken } from '@reduxjs/toolkit/query'
import styled, { keyframes } from 'styled-components'
import {
	LocalFireDepartmentRounded,
	ChevronLeftRounded,
	ChevronRightRounded,
} from '@mui/icons-material'
import { useGetMeQuery } from '../../../store/auth/authApi'
import { useGetProposalAnalyticsQuery } from '../../../store/proposals/proposalsApi'
import { useGetFinanceAnalyticsQuery } from '../../../store/finance-weekly/financeWeeklyApi'
import usePermissions from '../../../hooks/usePermissions'

interface HeaderPanelProps {
	open: boolean
	onClose: () => void
}

const DAILY_MIN = 3
const ORANGE = '#ea580c'

const HeaderPanel = ({ open, onClose }: HeaderPanelProps) => {
	useEffect(() => {
		if (!open) return
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') onClose()
		}
		window.addEventListener('keydown', onKey)
		return () => window.removeEventListener('keydown', onKey)
	}, [open, onClose])

	return (
		<>
			<Shell $open={open} aria-hidden={!open}>
				<Inner $open={open}>
					<Bento>
						<Section>
							<SectionHead>Proposals</SectionHead>
							<ProposalsRow>
								<StreakAtRiskCard open={open} />
								<TodayProgressCard open={open} />
								<HabitStreakCard open={open} />
							</ProposalsRow>
						</Section>
						<VDivider aria-hidden='true' />
						<Section>
							<SectionHead>Finances</SectionHead>
							<FinanceMarginWidget open={open} />
						</Section>
					</Bento>
				</Inner>
			</Shell>
			{createPortal(
				<Backdrop $open={open} onClick={onClose} aria-hidden='true' />,
				document.body
			)}
		</>
	)
}

export default HeaderPanel

/* ═══════════════════════════════════════════════════════════════════
 * Shared proposals data hook
 * ═════════════════════════════════════════════════════════════════ */

const useProposalData = (open: boolean) => {
	const { data: me } = useGetMeQuery()
	const canView = me?.permissions?.includes('proposals:view') ?? false
	const { from, to } = useMemo(() => {
		const toD = new Date()
		const fromD = new Date(toD)
		fromD.setDate(fromD.getDate() - 60)
		return { from: fromD.toISOString(), to: toD.toISOString() }
	}, [])

	const { data, isLoading, isFetching } = useGetProposalAnalyticsQuery(
		open && me?.id && canView ? { from, to, userId: me.id } : skipToken,
		{ refetchOnMountOrArgChange: true }
	)

	const daily = data?.personal?.dailyBidCounts ?? []
	const byDate = useMemo(() => new Map(daily.map((r) => [r.date, r.count])), [daily])
	const todayIso = new Date().toISOString().slice(0, 10)
	const todayCount = byDate.get(todayIso) ?? 0

	const streak = useMemo(() => {
		let count = 0
		const cursor = new Date()
		for (let i = 0; i < 365; i++) {
			const iso = cursor.toISOString().slice(0, 10)
			const n = byDate.get(iso) ?? 0
			if (n >= DAILY_MIN) count += 1
			else if (i === 0) {
				/* today grace */
			} else break
			cursor.setDate(cursor.getDate() - 1)
		}
		return count
	}, [byDate])

	const minShow = useOpenSkeleton(open)
	const loading = canView && (minShow || isLoading || isFetching)

	return { canView, todayCount, streak, byDate, loading }
}

/* ═══════════════════════════════════════════════════════════════════
 * Card 1 · STREAK AT RISK  (dark card)
 * ═════════════════════════════════════════════════════════════════ */

const StreakAtRiskCard = ({ open }: { open: boolean }) => {
	const { canView, todayCount, streak, loading } = useProposalData(open)
	const remaining = Math.max(0, DAILY_MIN - todayCount)
	const pct = Math.min(100, (todayCount / DAILY_MIN) * 100)
	const animPct = useCountUp(pct, open)
	const now = new Date()
	const endOfDay = new Date(now)
	endOfDay.setHours(23, 59, 59, 999)
	const msLeft = endOfDay.getTime() - now.getTime()
	const hLeft = Math.floor(msLeft / 3600000)
	const mLeft = Math.floor((msLeft % 3600000) / 60000)
	const atRisk = remaining > 0
	if (loading) {
		return (
			<DarkCard>
				<Skel $dark $w={120} $h={14} $r={4} />
				<DarkMid>
					<Skel $dark $w={140} $h={14} $r={4} />
					<Skel $dark $w={170} $h={12} $r={4} $mt={6} />
				</DarkMid>
				<Skel $dark $w='100%' $h={28} $r={999} />
			</DarkCard>
		)
	}
	return (
		<DarkCard>
			<Reveal>
				<DarkKicker>
					<LocalFireDepartmentRounded />
					{atRisk ? 'Streak at risk' : 'Streak safe'}
				</DarkKicker>
				<DarkMid>
					<DarkStoryText>
						{canView ? `You · Streak ${streak}d` : 'Requires proposals access'}
					</DarkStoryText>
					<DarkStorySub>
						{canView
							? atRisk
								? `${remaining} bid${remaining === 1 ? '' : 's'} left · ${hLeft}h ${mLeft}m today`
								: `All ${DAILY_MIN} bids done today`
							: '—'}
					</DarkStorySub>
				</DarkMid>
				<DarkProgressTrack>
					<DarkProgressFill style={{ width: `${animPct}%` }} />
				</DarkProgressTrack>
			</Reveal>
		</DarkCard>
	)
}

/* ═══════════════════════════════════════════════════════════════════
 * Card 2 · TODAY PROGRESS  (cream card with big %)
 * ═════════════════════════════════════════════════════════════════ */

const TodayProgressCard = ({ open }: { open: boolean }) => {
	const { todayCount, loading } = useProposalData(open)
	const pct = Math.min(100, Math.round((todayCount / DAILY_MIN) * 100))
	const animPct = useCountUp(pct, open)
	const animTodayCount = useCountUp(todayCount, open)
	const filledCount = Math.round((animPct / 100) * DAILY_MIN)
	const pills: ('full' | 'empty')[] = Array.from({ length: DAILY_MIN }, (_, i) =>
		i < filledCount ? 'full' : 'empty'
	)
	if (loading) {
		return (
			<LightCard>
				<LightKickerRow>
					<Skel $w={26} $h={26} $r={6} />
					<Skel $w={72} $h={28} $r={6} />
				</LightKickerRow>
				<PillsRow>
					{Array.from({ length: DAILY_MIN }, (_, i) => (
						<Skel key={i} $w={34} $h={90} $r={999} />
					))}
				</PillsRow>
				<Skel $w={110} $h={12} $r={4} />
			</LightCard>
		)
	}
	return (
		<LightCard>
			<Reveal>
				<LightKickerRow>
					<LightFlame>
						<LocalFireDepartmentRounded />
					</LightFlame>
					<LightBigNum>{Math.round(animPct)}%</LightBigNum>
				</LightKickerRow>
				<PillsRow>
					{pills.map((state, i) => (
						<Pill key={i} $state={state} />
					))}
				</PillsRow>
				<LightCaption>
					{Math.round(animTodayCount)} of {DAILY_MIN} done today
				</LightCaption>
			</Reveal>
		</LightCard>
	)
}

/* ═══════════════════════════════════════════════════════════════════
 * Card 3 · HABIT STREAK  (dark calendar grid)
 * ═════════════════════════════════════════════════════════════════ */

type HabitState = 'done' | 'missed' | 'today' | 'future' | 'todayMissed'

const HabitStreakCard = ({ open }: { open: boolean }) => {
	const { byDate, loading } = useProposalData(open)
	const now = new Date()
	const year = now.getFullYear()
	const month = now.getMonth()
	const daysInMonth = new Date(year, month + 1, 0).getDate()
	const todayDay = now.getDate()
	if (loading) {
		return (
			<DarkCardWide>
				<HabitHead>
					<Skel $dark $w={80} $h={22} $r={4} />
					<Skel $dark $w={110} $h={26} $r={10} />
				</HabitHead>
				<HabitGrid>
					{Array.from({ length: 30 }, (_, i) => (
						<Skel
							key={i}
							$dark
							$w='100%'
							$h={0}
							$r={999}
							style={{ aspectRatio: '1', height: 'auto' }}
						/>
					))}
				</HabitGrid>
			</DarkCardWide>
		)
	}
	const days = Array.from({ length: daysInMonth }, (_, i) => {
		const day = i + 1
		const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
		const count = byDate.get(iso) ?? 0
		const done = count >= DAILY_MIN
		let state: HabitState
		if (day > todayDay) state = 'future'
		else if (day === todayDay) state = done ? 'done' : 'today'
		else state = done ? 'done' : 'missed'
		return { day, state }
	})
	const monthLbl = now.toLocaleString('en-US', {
		month: 'long',
		year: 'numeric',
	})
	return (
		<DarkCardWide>
			<Reveal $gap={16}>
				<HabitHead>
					<HabitTitle>Streak</HabitTitle>
					<HabitMonthChip>{monthLbl}</HabitMonthChip>
				</HabitHead>
				<HabitGrid>
					{days.map((d) => (
						<HabitCircle key={d.day} $state={d.state}>
							{d.day}
						</HabitCircle>
					))}
				</HabitGrid>
			</Reveal>
		</DarkCardWide>
	)
}

/* ═══════════════════════════════════════════════════════════════════
 * Finance · Monthly stats card (Earnings style) — one month at a time
 * with ←/→ month navigation
 * ═════════════════════════════════════════════════════════════════ */

const formatMoneyParts = (n: number): { int: string; dec: string } => {
	const abs = Math.abs(n)
	const int = Math.floor(abs).toLocaleString('en-US')
	const dec = (abs - Math.floor(abs)).toFixed(2).slice(2)
	return { int, dec: dec.padEnd(2, '0') }
}

/** Smooth count-up / count-to animation. Interpolates from previous
 *  rendered value to the new target over `duration` ms with ease-out.
 *  When `resetKey` changes, the from-value resets to 0 so the next
 *  target triggers a fresh 0→target animation. */
const useCountUp = (target: number, resetKey: unknown = null, duration = 650) => {
	const [value, setValue] = useState(0)
	const fromRef = useRef(0)
	const resetKeyRef = useRef(resetKey)

	if (resetKey !== resetKeyRef.current) {
		fromRef.current = 0
		resetKeyRef.current = resetKey
	}

	useEffect(() => {
		let raf = 0
		const from = fromRef.current
		const delta = target - from
		setValue(from)
		if (delta === 0) return
		const start = performance.now()
		const tick = (now: number) => {
			const t = Math.min(1, (now - start) / duration)
			const eased = 1 - Math.pow(1 - t, 3)
			const next = from + delta * eased
			setValue(next)
			if (t < 1) raf = requestAnimationFrame(tick)
			else fromRef.current = target
		}
		raf = requestAnimationFrame(tick)
		return () => cancelAnimationFrame(raf)
	}, [target, duration, resetKey])

	return value
}

/** Forces a loading state (skeleton) for at least `min` ms every time
 *  `open` transitions to true, so fast cached responses still show the
 *  skeleton briefly instead of flashing straight to data. */
const useOpenSkeleton = (open: boolean, min = 1000) => {
	const [showing, setShowing] = useState(false)
	useEffect(() => {
		if (open) {
			setShowing(true)
			const t = setTimeout(() => setShowing(false), min)
			return () => clearTimeout(t)
		}
		setShowing(false)
	}, [open, min])
	return showing
}

/* Shimmer-pulse keyframes used for skeleton loaders. */
const shimmer = keyframes`
	0%   { background-position: 200% 0; }
	100% { background-position: -200% 0; }
`

/* Soft fade-in-up for real content revealing after the skeleton. */
const fadeInUp = keyframes`
	from { opacity: 0; transform: translateY(6px); }
	to   { opacity: 1; transform: translateY(0); }
`

const Reveal = styled.div<{ $gap?: number }>`
	display: flex;
	flex-direction: column;
	flex: 1 1 auto;
	min-height: 0;
	gap: ${({ $gap }) => `${$gap ?? 0}px`};
	animation: ${fadeInUp} 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
`

interface SkelProps {
	$w?: string | number
	$h?: number
	$r?: number
	$dark?: boolean
	$mt?: string | number
}

const Skel = styled.span<SkelProps>`
	display: block;
	width: ${({ $w }) => (typeof $w === 'number' ? `${$w}px` : ($w ?? '100%'))};
	height: ${({ $h }) => ($h ? `${$h}px` : '12px')};
	border-radius: ${({ $r }) => ($r ? `${$r}px` : '6px')};
	background: ${({ $dark }) =>
		$dark
			? 'linear-gradient(90deg, rgba(255, 255, 255, 0.05) 0%, rgba(255, 255, 255, 0.14) 50%, rgba(255, 255, 255, 0.05) 100%)'
			: 'linear-gradient(90deg, rgba(15, 23, 42, 0.05) 0%, rgba(15, 23, 42, 0.12) 50%, rgba(15, 23, 42, 0.05) 100%)'};
	background-size: 200% 100%;
	animation: ${shimmer} 1.4s ease-in-out infinite;
	margin-top: ${({ $mt }) => (typeof $mt === 'number' ? `${$mt}px` : ($mt ?? '0'))};
`

const FinanceMarginWidget = ({ open }: { open: boolean }) => {
	const { has } = usePermissions()
	const canView = has('finances_weekly:view')
	const year = new Date().getFullYear()
	const { data, isLoading, isFetching } = useGetFinanceAnalyticsQuery(
		open && canView ? { year, scope: 'thisYear' } : skipToken,
		{ refetchOnMountOrArgChange: true }
	)

	const currentMonthIdx = new Date().getMonth() + 1 /* 1-based */
	const [selectedSeq, setSelectedSeq] = useState<number>(currentMonthIdx)

	const monthsAll = data?.monthlyPnl?.months ?? []
	const minSeq = monthsAll[0]?.sequenceInYear ?? 1
	const maxSeq = Math.min(
		currentMonthIdx,
		monthsAll[monthsAll.length - 1]?.sequenceInYear ?? currentMonthIdx
	)
	const clampedSeq = Math.min(Math.max(selectedSeq, minSeq), maxSeq || 1)

	const month = monthsAll.find((m) => m.sequenceInYear === clampedSeq)
	const prev = monthsAll.find((m) => m.sequenceInYear === clampedSeq - 1)

	const earnings = month?.revenueReceived ?? 0
	const prevEarnings = prev?.revenueReceived ?? 0
	const delta = earnings - prevEarnings
	const marginVal = month?.margin ?? 0
	const marginPct = month?.marginPercent ?? 0
	const marginAvailable = month?.margin != null
	const salaryCost = month?.salaryCost ?? 0
	const revenuePipeline = month?.revenuePipeline ?? 0

	/* Two progress bars: salary paid vs typical month, revenue
	 * received vs expected (received + pipeline). */
	const paidMonths = monthsAll.filter((m) => m.salaryCost > 0)
	const avgSalary =
		paidMonths.length > 0
			? paidMonths.reduce((s, m) => s + m.salaryCost, 0) / paidMonths.length
			: 0
	const salaryPct =
		avgSalary > 0
			? Math.min(100, Math.round((salaryCost / avgSalary) * 100))
			: salaryCost > 0
				? 100
				: 0
	const totalExpectedRev = earnings + revenuePipeline
	const revenuePct = totalExpectedRev > 0 ? Math.round((earnings / totalExpectedRev) * 100) : 0

	/* Animated values — smooth count-up on mount and month switch.
	 * Resets to 0 on each panel open (resetKey = `open`). */
	const animEarnings = useCountUp(earnings, open)
	const animDelta = useCountUp(Math.abs(delta), open)
	const animSalary = useCountUp(salaryCost, open)
	const animMargin = useCountUp(Math.abs(marginVal), open)
	const animMarginPct = useCountUp(marginPct, open)
	const animSalaryPct = useCountUp(salaryPct, open)
	const animRevenuePct = useCountUp(revenuePct, open)

	if (!canView) {
		return <FinanceEmpty>Requires finances access.</FinanceEmpty>
	}

	const minShow = useOpenSkeleton(open)
	const loading = minShow || isLoading || isFetching

	if (loading || !month) {
		return <FinanceSkeleton />
	}

	const earningsParts = formatMoneyParts(animEarnings)
	const deltaParts = formatMoneyParts(animDelta)
	const salaryParts = formatMoneyParts(animSalary)
	const marginParts = formatMoneyParts(animMargin)
	const PILLS = 22
	const salaryFilled = Math.round((animSalaryPct / 100) * PILLS)
	const revenueFilled = Math.round((animRevenuePct / 100) * PILLS)

	const canPrev = clampedSeq > minSeq
	const canNext = clampedSeq < maxSeq

	return (
		<FinStatsCard>
			<Reveal $gap={16}>
				<FinTop>
					<FinTitle>Stats</FinTitle>
					<MonthNav>
						<NavBtn
							type='button'
							disabled={!canPrev}
							onClick={() => canPrev && setSelectedSeq(clampedSeq - 1)}
							aria-label='Previous month'
						>
							<ChevronLeftRounded />
						</NavBtn>
						<MonthLabel>
							{new Date(year, clampedSeq - 1, 1).toLocaleString('en-US', {
								month: 'short',
								year: 'numeric',
							})}
						</MonthLabel>
						<NavBtn
							type='button'
							disabled={!canNext}
							onClick={() => canNext && setSelectedSeq(clampedSeq + 1)}
							aria-label='Next month'
						>
							<ChevronRightRounded />
						</NavBtn>
					</MonthNav>
				</FinTop>

				<FinEarningsBlock>
					<FinLabel>Earnings</FinLabel>
					<FinBigNum>
						<FinCur>$</FinCur>
						{earningsParts.int}
						<FinCents>.{earningsParts.dec}</FinCents>
					</FinBigNum>
				</FinEarningsBlock>

				<FinTiles>
					<FinTile>
						<FinTileBig>
							<FinTileCur>$</FinTileCur>
							{salaryParts.int}
						</FinTileBig>
						<FinTileSubRow>
							<FinTileSmallLbl>salary</FinTileSmallLbl>
							<FinTileDotSep>·</FinTileDotSep>
							<FinTileSubLbl>
								{month.headcount} employee{month.headcount === 1 ? '' : 's'}
							</FinTileSubLbl>
						</FinTileSubRow>
					</FinTile>
					<FinTile>
						<FinTileBig $color={marginVal < 0 ? '#f87171' : '#ffffff'}>
							{marginVal < 0 && '−'}
							<FinTileCur>$</FinTileCur>
							{marginParts.int}
						</FinTileBig>
						<FinTileSubRow>
							<FinTileSmallLbl>margin</FinTileSmallLbl>
							<FinTileDotSep>·</FinTileDotSep>
							<FinTileSubLbl>
								{marginAvailable ? `${Math.round(animMarginPct)}%` : '—'}
							</FinTileSubLbl>
						</FinTileSubRow>
					</FinTile>
				</FinTiles>

				{prev && (
					<WhiteDeltaCard>
						<WhiteDeltaLeft>
							<WhiteDeltaBig $positive={delta >= 0}>
								{delta >= 0 ? '+' : '−'}${deltaParts.int}
								<WhiteDeltaCents>.{deltaParts.dec}</WhiteDeltaCents>
							</WhiteDeltaBig>
							<WhiteDeltaLbl>since {prev.label}</WhiteDeltaLbl>
						</WhiteDeltaLeft>
						<WhiteDeltaChart>
							{(() => {
								const trail = monthsAll
									.filter((m) => m.sequenceInYear <= clampedSeq)
									.slice(-6)
								const peak = Math.max(1, ...trail.map((m) => m.revenueReceived))
								return trail.map((m) => {
									const h = Math.max(12, Math.round((m.revenueReceived / peak) * 100))
									const isSelected = m.sequenceInYear === clampedSeq
									return (
										<TrailBar
											key={m.monthId}
											style={{ height: `${h}%` }}
											$selected={isSelected}
										/>
									)
								})
							})()}
						</WhiteDeltaChart>
					</WhiteDeltaCard>
				)}

				<ProgressStack>
					<ProgressRow>
						<ProgressHead>
							<ProgressLabel>Salary paid</ProgressLabel>
							<ProgressValue>{Math.round(animSalaryPct)}%</ProgressValue>
						</ProgressHead>
						<ProgressPills>
							{Array.from({ length: PILLS }, (_, i) => {
								const hue = 220 - (i / (PILLS - 1)) * 80
								const color =
									i < salaryFilled ? `hsl(${hue}, 70%, 60%)` : 'rgba(255, 255, 255, 0.12)'
								return <ProgressPill key={i} style={{ background: color }} />
							})}
						</ProgressPills>
					</ProgressRow>
					<ProgressRow>
						<ProgressHead>
							<ProgressLabel>Revenue in</ProgressLabel>
							<ProgressValue>{Math.round(animRevenuePct)}%</ProgressValue>
						</ProgressHead>
						<ProgressPills>
							{Array.from({ length: PILLS }, (_, i) => {
								const lit = 62 - (i / (PILLS - 1)) * 32
								const color =
									i < revenueFilled ? `hsl(22, 88%, ${lit}%)` : 'rgba(255, 255, 255, 0.12)'
								return <ProgressPill key={i} style={{ background: color }} />
							})}
						</ProgressPills>
					</ProgressRow>
				</ProgressStack>
			</Reveal>
		</FinStatsCard>
	)
}

/* ─── Finance stats card styling ─────────────────────────────────── */

const FinStatsCard = styled.div`
	background: #1b1b1f;
	border-radius: 32px;
	padding: 22px;
	width: 420px;
	color: #ffffff;
	box-shadow: 0 10px 28px -14px rgba(0, 0, 0, 0.45);
	display: flex;
	flex-direction: column;
	gap: 16px;
`

const FinTop = styled.div`
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 12px;
`

const FinTitle = styled.span`
	font-size: 22px;
	font-weight: 800;
	color: #ffffff;
	letter-spacing: -0.4px;
`

const MonthNav = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 2px;
`

const NavBtn = styled.button`
	border: 0;
	background: transparent;
	color: rgba(255, 255, 255, 0.4);
	width: 24px;
	height: 24px;
	border-radius: 6px;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	cursor: pointer;
	padding: 0;
	transition:
		color 140ms ease,
		background 140ms ease;

	svg {
		font-size: 18px;
	}

	&:hover:not(:disabled) {
		color: #ffffff;
		background: rgba(255, 255, 255, 0.08);
	}

	&:disabled {
		color: rgba(255, 255, 255, 0.14);
		cursor: not-allowed;
	}
`

const MonthLabel = styled.span`
	font-size: 13px;
	font-weight: 700;
	color: #ffffff;
	padding: 0 4px;
	letter-spacing: -0.1px;
	white-space: nowrap;
`

const FinEarningsBlock = styled.div`
	display: flex;
	flex-direction: column;
	gap: 4px;
`

const FinLabel = styled.span`
	font-size: 13px;
	font-weight: 600;
	color: rgba(255, 255, 255, 0.5);
`

const FinBigNum = styled.span`
	font-size: 42px;
	font-weight: 700;
	color: #ffffff;
	letter-spacing: -1.4px;
	line-height: 1;
	font-variant-numeric: tabular-nums;
	display: inline-flex;
	align-items: baseline;
	margin-top: 2px;
`

const FinCur = styled.span`
	font-size: 28px;
	font-weight: 600;
	color: rgba(255, 255, 255, 0.78);
	margin-right: 2px;
	letter-spacing: -0.8px;
`

const FinCents = styled.span`
	font-size: 26px;
	font-weight: 700;
	color: rgba(255, 255, 255, 0.35);
	letter-spacing: -0.5px;
`

const WhiteDeltaCard = styled.div`
	background: #ffffff;
	border-radius: 20px;
	padding: 14px 18px;
	display: flex;
	flex-direction: row;
	align-items: center;
	justify-content: space-between;
	gap: 14px;
`

const WhiteDeltaLeft = styled.div`
	display: flex;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
`

const WhiteDeltaChart = styled.div`
	display: inline-flex;
	align-items: flex-end;
	gap: 3px;
	height: 38px;
	flex-shrink: 0;
`

const TrailBar = styled.span<{ $selected: boolean }>`
	width: 8px;
	border-radius: 3px 3px 2px 2px;
	background: ${({ $selected }) => ($selected ? ORANGE : 'rgba(15, 23, 42, 0.14)')};
	transition:
		height 320ms cubic-bezier(0.22, 1, 0.36, 1),
		background 180ms ease;
`

const WhiteDeltaBig = styled.span<{ $positive: boolean }>`
	font-size: 22px;
	font-weight: 800;
	color: #0f172a;
	letter-spacing: -0.5px;
	line-height: 1;
	font-variant-numeric: tabular-nums;
	display: inline-flex;
	align-items: baseline;
`

const WhiteDeltaCents = styled.span`
	font-size: 15px;
	font-weight: 700;
	color: currentColor;
	opacity: 0.55;
`

const WhiteDeltaLbl = styled.span`
	font-size: 12px;
	font-weight: 600;
	color: rgba(15, 23, 42, 0.5);
`

const FinTiles = styled.div`
	display: grid;
	grid-template-columns: repeat(2, 1fr);
	gap: 10px;
`

const FinTile = styled.div`
	background: rgba(255, 255, 255, 0.06);
	border-radius: 22px;
	padding: 14px 16px;
	display: flex;
	flex-direction: column;
	gap: 2px;
`

const FinTileSubRow = styled.div`
	display: inline-flex;
	align-items: baseline;
	gap: 5px;
	white-space: nowrap;
`

const FinTileDotSep = styled.span`
	font-size: 11.5px;
	color: rgba(255, 255, 255, 0.35);
	font-weight: 700;
`

const FinTileBig = styled.span<{ $color?: string }>`
	font-size: 24px;
	font-weight: 700;
	color: ${({ $color }) => $color ?? '#ffffff'};
	letter-spacing: -0.6px;
	line-height: 1;
	font-variant-numeric: tabular-nums;
	display: inline-flex;
	align-items: baseline;
`

const FinTileCur = styled.span`
	font-size: 15px;
	font-weight: 500;
	color: currentColor;
	opacity: 0.6;
	margin-right: 1px;
	letter-spacing: -0.2px;
`

const FinTileSmallLbl = styled.span`
	font-size: 11px;
	font-weight: 600;
	color: rgba(255, 255, 255, 0.55);
`

const FinTileSubLbl = styled.span`
	font-size: 11.5px;
	font-weight: 600;
	color: rgba(255, 255, 255, 0.5);
`

const ProgressStack = styled.div`
	display: flex;
	flex-direction: column;
	gap: 14px;
`

const ProgressRow = styled.div`
	display: flex;
	flex-direction: column;
	gap: 6px;
`

const ProgressHead = styled.div`
	display: flex;
	justify-content: space-between;
	align-items: baseline;
`

const ProgressLabel = styled.span`
	font-size: 12.5px;
	font-weight: 700;
	color: rgba(255, 255, 255, 0.78);
`

const ProgressValue = styled.span`
	font-size: 12.5px;
	font-weight: 800;
	color: #ffffff;
	font-variant-numeric: tabular-nums;
`

const ProgressPills = styled.div`
	display: flex;
	gap: 3px;
	align-items: center;
	height: 24px;
`

const ProgressPill = styled.span`
	flex: 1;
	height: 24px;
	border-radius: 999px;
	min-width: 2px;
`

const FinanceEmpty = styled.div`
	width: 100%;
	padding: 24px;
	border-radius: 22px;
	background: #ffffff;
	border: 1px dashed rgba(15, 23, 42, 0.12);
	color: rgba(15, 23, 42, 0.5);
	font-size: 13px;
	font-weight: 600;
	text-align: center;
`

const FinanceSkeleton = () => (
	<FinStatsCard>
		<FinTop>
			<Skel $dark $w={80} $h={22} $r={6} />
			<Skel $dark $w={110} $h={24} $r={999} />
		</FinTop>
		<FinEarningsBlock>
			<Skel $dark $w={80} $h={13} $r={4} />
			<Skel $dark $w={220} $h={42} $r={8} $mt={6} />
		</FinEarningsBlock>
		<FinTiles>
			<FinTile>
				<Skel $dark $w={100} $h={24} $r={6} />
				<Skel $dark $w={140} $h={12} $r={4} $mt={6} />
			</FinTile>
			<FinTile>
				<Skel $dark $w={100} $h={24} $r={6} />
				<Skel $dark $w={140} $h={12} $r={4} $mt={6} />
			</FinTile>
		</FinTiles>
		<WhiteDeltaCard>
			<WhiteDeltaLeft>
				<Skel $w={140} $h={22} $r={6} />
				<Skel $w={110} $h={12} $r={4} $mt={4} />
			</WhiteDeltaLeft>
			<WhiteDeltaChart>
				{Array.from({ length: 6 }, (_, i) => (
					<Skel key={i} $w={8} $h={24 + (i % 3) * 6} $r={3} />
				))}
			</WhiteDeltaChart>
		</WhiteDeltaCard>
		<ProgressStack>
			<ProgressRow>
				<ProgressHead>
					<Skel $dark $w={80} $h={13} $r={4} />
					<Skel $dark $w={34} $h={13} $r={4} />
				</ProgressHead>
				<Skel $dark $w='100%' $h={24} $r={999} />
			</ProgressRow>
			<ProgressRow>
				<ProgressHead>
					<Skel $dark $w={80} $h={13} $r={4} />
					<Skel $dark $w={34} $h={13} $r={4} />
				</ProgressHead>
				<Skel $dark $w='100%' $h={24} $r={999} />
			</ProgressRow>
		</ProgressStack>
	</FinStatsCard>
)

/* ═══════════════════════════════════════════════════════════════════
 * Shell + backdrop
 * ═════════════════════════════════════════════════════════════════ */

const Shell = styled.div<{ $open: boolean }>`
	display: grid;
	grid-template-rows: ${({ $open }) => ($open ? '1fr' : '0fr')};
	transition: grid-template-rows 380ms cubic-bezier(0.22, 1, 0.36, 1);
`

const Inner = styled.div<{ $open: boolean }>`
	min-height: 0;
	overflow: hidden;
	opacity: ${({ $open }) => ($open ? 1 : 0)};
	transform: translateY(${({ $open }) => ($open ? '0' : '-6px')})
		scale(${({ $open }) => ($open ? '1' : '0.985')});
	transform-origin: top center;
	transition:
		opacity 300ms cubic-bezier(0.22, 1, 0.36, 1) ${({ $open }) => ($open ? '80ms' : '0ms')},
		transform 300ms cubic-bezier(0.22, 1, 0.36, 1) ${({ $open }) => ($open ? '80ms' : '0ms')};
`

const Backdrop = styled.div<{ $open: boolean }>`
	position: fixed;
	inset: 0;
	background: rgba(15, 23, 42, 0.32);
	backdrop-filter: blur(5px);
	z-index: 1050;
	opacity: ${({ $open }) => ($open ? 1 : 0)};
	pointer-events: ${({ $open }) => ($open ? 'auto' : 'none')};
	transition: opacity 220ms ease-out;
`

const Bento = styled.div`
	padding: 16px 4px 22px;
	border-top: 1px solid rgba(15, 23, 42, 0.06);
	margin-top: 6px;
	display: flex;
	flex-direction: row;
	align-items: stretch;
	gap: 24px;
	flex-wrap: wrap;
`

const Section = styled.div`
	display: flex;
	flex-direction: column;
	gap: 12px;
`

const VDivider = styled.div`
	width: 1px;
	align-self: stretch;
	background: rgba(15, 23, 42, 0.08);
	flex-shrink: 0;
`

const SectionHead = styled.h3`
	margin: 0;
	font-size: 11px;
	font-weight: 800;
	letter-spacing: 0.14em;
	text-transform: uppercase;
	color: rgba(15, 23, 42, 0.45);
	padding: 0 4px;
`

const ProposalsRow = styled.div`
	display: flex;
	gap: 14px;
	flex-wrap: wrap;
	justify-content: flex-start;
	align-items: flex-start;
`

/* ─── Dark card (Streak at risk) ─────────────────────────────────── */

const DarkCard = styled.section`
	background: #0d0d0f;
	border-radius: 22px;
	padding: 18px 20px;
	color: #ffffff;
	display: flex;
	flex-direction: column;
	width: 210px;
	height: 210px;
	box-shadow: 0 8px 22px -12px rgba(0, 0, 0, 0.45);
`

const DarkKicker = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 6px;
	color: ${ORANGE};
	font-size: 15px;
	font-weight: 800;
	letter-spacing: -0.1px;

	svg {
		font-size: 17px;
	}
`

const DarkMid = styled.div`
	flex: 1 1 auto;
	display: flex;
	flex-direction: column;
	justify-content: center;
	gap: 3px;
`

const DarkStoryText = styled.span`
	font-size: 14px;
	font-weight: 700;
	color: #ffffff;
	letter-spacing: -0.1px;
	line-height: 1.3;
`

const DarkStorySub = styled.span`
	font-size: 13px;
	font-weight: 600;
	color: rgba(255, 255, 255, 0.6);
	letter-spacing: -0.05px;
	line-height: 1.35;
`

const DarkProgressTrack = styled.div`
	width: 100%;
	height: 36px;
	border-radius: 999px;
	background: transparent;
	border: 1.5px solid rgba(255, 255, 255, 0.22);
	overflow: hidden;
	padding: 4px;
	box-sizing: border-box;
	display: flex;
	align-items: stretch;
`

const DarkProgressFill = styled.div`
	height: 100%;
	border-radius: 9px;
	background: ${ORANGE};
	min-width: 48px;
	transition: width 320ms cubic-bezier(0.22, 1, 0.36, 1);
`

/* ─── Light card (Today progress) ────────────────────────────────── */

const LightCard = styled.section`
	background: #ffffff;
	border-radius: 22px;
	padding: 18px 20px;
	color: #0a0a0a;
	display: flex;
	flex-direction: column;
	width: 210px;
	height: 210px;
	border: 1px solid #eef2f7;
	box-shadow: 0 6px 18px -14px rgba(15, 23, 42, 0.12);
`

const LightKickerRow = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 8px;
`

const LightFlame = styled.span`
	display: inline-flex;
	align-items: center;
	color: ${ORANGE};

	svg {
		font-size: 26px;
	}
`

const LightBigNum = styled.span`
	font-size: 32px;
	font-weight: 800;
	color: #0a0a0a;
	letter-spacing: -1.1px;
	line-height: 1;
	font-variant-numeric: tabular-nums;
`

const PillsRow = styled.div`
	display: flex;
	gap: 10px;
	align-items: center;
	justify-content: center;
	margin-top: 14px;
	height: 90px;
`

const Pill = styled.span<{ $state: 'full' | 'empty' }>`
	width: 34px;
	height: 100%;
	border-radius: 999px;
	background: ${({ $state }) => ($state === 'full' ? ORANGE : '#e5e7eb')};
`

const LightCaption = styled.span`
	font-size: 13px;
	font-weight: 700;
	color: rgba(0, 0, 0, 0.5);
	margin-top: auto;
	text-align: center;
`

/* ─── Habit streak card (dark, large) ────────────────────────────── */

const DarkCardWide = styled.section`
	background: #0d0d0f;
	border-radius: 22px;
	padding: 20px 22px 22px;
	color: #ffffff;
	display: flex;
	flex-direction: column;
	gap: 16px;
	width: 320px;
	box-shadow: 0 8px 22px -12px rgba(0, 0, 0, 0.45);
`

const HabitHead = styled.div`
	display: flex;
	justify-content: space-between;
	align-items: flex-start;
	gap: 10px;
`

const HabitTitle = styled.span`
	font-size: 26px;
	font-weight: 800;
	color: #ffffff;
	letter-spacing: -0.5px;
	line-height: 1.05;
`

const HabitMonthChip = styled.span`
	padding: 6px 12px;
	border-radius: 10px;
	background: rgba(255, 255, 255, 0.1);
	color: #ffffff;
	font-size: 11.5px;
	font-weight: 700;
	white-space: nowrap;
`

const HabitGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(6, 1fr);
	gap: 7px;
	align-content: start;
`

const HabitCircle = styled.span<{ $state: HabitState }>`
	aspect-ratio: 1;
	border-radius: 50%;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	font-size: 13px;
	font-weight: 800;
	font-variant-numeric: tabular-nums;
	background: ${({ $state }) =>
		$state === 'done' ? ORANGE : $state === 'today' ? '#ffffff' : 'rgba(255, 255, 255, 0.08)'};
	color: ${({ $state }) =>
		$state === 'done' ? '#ffffff' : $state === 'today' ? '#0a0a0a' : 'rgba(255, 255, 255, 0.32)'};
	cursor: default;
	transition:
		transform 180ms cubic-bezier(0.22, 1, 0.36, 1),
		filter 180ms ease;

	&:hover {
		transform: scale(1.08);
		filter: brightness(1.12);
	}
`

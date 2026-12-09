import { useEffect, useMemo, useRef, useState } from 'react'
import styled, { keyframes } from 'styled-components'
import { BoltRounded, LocalFireDepartmentRounded } from '@mui/icons-material'

import { KpiCell, KpiHeader, KpiPanel, KpiStrip } from '../kpi.styled'
import type { ProposalAnalyticsResponse } from '../../../store/proposals/types/definition'

/* Target = one reply per every ~16 bids (based on the 6% reply rate
 * reference the owner confirmed). Progress ring fills from 0 to this. */
const BIDS_PER_REPLY = 16
const DAILY_MIN = 3

interface Props {
	d: ProposalAnalyticsResponse
	/** Shown in Crumbs / headers above; empty = unknown user yet. */
	userName?: string
}

const MeCockpit = ({ d, userName }: Props) => {
	const daily = d.personal.dailyBidCounts
	const todayIso = new Date().toISOString().slice(0, 10)
	const yesterdayIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

	const todayCount = daily.find((r) => r.date === todayIso)?.count ?? 0
	const yesterdayCount = daily.find((r) => r.date === yesterdayIso)?.count ?? 0

	// Streak: look back from today, counting consecutive days that hit
	// the daily minimum. Today, if not yet met, is skipped (grace
	// period while the day is still in progress) — the chain stays
	// unbroken and the counter reflects what was held through
	// yesterday. The chain breaks on the first fully-finished day
	// that fell short.
	const streak = useMemo(() => {
		const byDate = new Map(daily.map((r) => [r.date, r.count]))
		let count = 0
		const cursor = new Date()
		for (let i = 0; i < 365; i++) {
			const iso = cursor.toISOString().slice(0, 10)
			const n = byDate.get(iso) ?? 0
			if (n >= DAILY_MIN) {
				count += 1
			} else if (i === 0) {
				// Today — not yet met, but day not over; skip without
				// breaking and keep looking back at yesterday.
			} else {
				break
			}
			cursor.setDate(cursor.getDate() - 1)
		}
		return count
	}, [daily])

	// Calendar covers the selected range PLUS enough empty pad-days
	// to fill a 30-day visual baseline. Out-of-range days render as
	// muted placeholders — makes it obvious where the active window
	// begins and ends visually.
	const calendar = useMemo(() => {
		const byDate = new Map(daily.map((r) => [r.date, r.count]))
		const out: Array<{
			date: string
			count: number
			isToday: boolean
			inRange: boolean
		}> = []
		const now = new Date()
		const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
		const from = new Date(d.range.from)
		const to = new Date(d.range.to)
		const rangeFrom = new Date(from.getFullYear(), from.getMonth(), from.getDate())
		const rangeTo = new Date(to.getFullYear(), to.getMonth(), to.getDate())

		const BASELINE_DAYS = 30
		const baselineStart = new Date(today)
		baselineStart.setDate(today.getDate() - (BASELINE_DAYS - 1))

		// Extend the visible window: left = earlier of (baseline start,
		// range start); right = later of (today, range end).
		const start = rangeFrom < baselineStart ? rangeFrom : baselineStart
		const end = today > rangeTo ? today : rangeTo

		const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1)
		const cursor = new Date(start)
		for (let i = 0; i < days; i++) {
			const iso = cursor.toISOString().slice(0, 10)
			const inRange =
				cursor.getTime() >= rangeFrom.getTime() && cursor.getTime() <= rangeTo.getTime()
			out.push({
				date: iso,
				count: inRange ? (byDate.get(iso) ?? 0) : 0,
				isToday: iso === todayIso,
				inRange,
			})
			cursor.setDate(cursor.getDate() + 1)
		}
		// Newest dates on the LEFT, oldest on the RIGHT.
		out.reverse()
		return out
	}, [daily, todayIso, d.range])

	const progressValue = Math.min(d.personal.bidsSinceLastReply, BIDS_PER_REPLY)
	const progressPct = (progressValue / BIDS_PER_REPLY) * 100

	// Debt: if daily target not hit yet today, how many short
	const debtToday = Math.max(0, DAILY_MIN - todayCount)
	const overflowToday = Math.max(0, todayCount - DAILY_MIN)

	return (
		<CockpitWrap>
			<HeroVariants
				progressValue={progressValue}
				progressPct={progressPct}
				todayCount={todayCount}
				yesterdayCount={yesterdayCount}
				streak={streak}
				debtToday={debtToday}
				overflowToday={overflowToday}
			/>

			<KpiPanel>
				<KpiHeader>
					<span className='kpi-kicker'>
						{userName ? `${userName} · in range` : 'In range'}
					</span>
					<span className='kpi-period'>
						<span className='kpi-period-dot' aria-hidden='true' />
						personal roll-up
					</span>
				</KpiHeader>
				<KpiStrip>
					<KpiCell>
						<div className='kpi-label'>Bids sent</div>
						<div className='kpi-value'>{d.funnel.sent.toLocaleString('en-US')}</div>
						<div className='kpi-caption'>outreach</div>
					</KpiCell>
					<KpiCell>
						<div className='kpi-label'>Replied · total</div>
						<div className='kpi-value'>{d.funnel.replied.toLocaleString('en-US')}</div>
						<div className='kpi-caption'>
							{d.funnel.sent > 0
								? `${Math.round((d.funnel.replied / d.funnel.sent) * 1000) / 10}% of sent`
								: '— of sent'}
						</div>
					</KpiCell>
					<KpiCell>
						<div className='kpi-label'>Replied · on boost</div>
						<div className='kpi-value'>{d.boost.boostedReplied.toLocaleString('en-US')}</div>
						<div className='kpi-caption'>
							{d.boost.boostedCount > 0
								? `${Math.round((d.boost.boostedReplied / d.boost.boostedCount) * 1000) / 10}% of boosted`
								: 'no boosted sends'}
						</div>
					</KpiCell>
					<KpiCell>
						<div className='kpi-label'>Won</div>
						<div className='kpi-value'>{d.funnel.won.toLocaleString('en-US')}</div>
						<div className='kpi-caption'>closed deals</div>
					</KpiCell>
					<KpiCell>
						<div className='kpi-label'>
							<BoltRounded sx={{ fontSize: 13 }} /> Connects
						</div>
						<div className='kpi-value'>{d.connectsSpent.toLocaleString('en-US')}</div>
						<div className='kpi-caption'>
							{d.boost.boostedCount.toLocaleString('en-US')} boosted ·{' '}
							{d.boost.boostConnects.toLocaleString('en-US')} on boost
						</div>
					</KpiCell>
				</KpiStrip>
			</KpiPanel>

			<CadencePanel calendar={calendar} streak={streak} userName={userName} />
		</CockpitWrap>
	)
}

export default MeCockpit

/* ── styled ──────────────────────────────────────────────── */

const blockFadeUp = keyframes`
	from { opacity: 0; transform: translateY(10px); }
	to   { opacity: 1; transform: translateY(0); }
`

const CockpitWrap = styled.div`
	display: flex;
	flex-direction: column;
	gap: 20px;

	> * {
		opacity: 0;
		animation: ${blockFadeUp} 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
	}
	> *:nth-child(1) {
		animation-delay: 60ms;
	}
	> *:nth-child(2) {
		animation-delay: 150ms;
	}
	> *:nth-child(3) {
		animation-delay: 240ms;
	}
	> *:nth-child(4) {
		animation-delay: 330ms;
	}

	@media (prefers-reduced-motion: reduce) {
		> * {
			animation: none;
			opacity: 1;
		}
	}
`

/* ── Small count-up component — raf tween between target changes ── */

const CountInt = ({ value, duration = 1100 }: { value: number; duration?: number }) => {
	const [v, setV] = useState(value)
	const prev = useRef(value)
	useEffect(() => {
		const start = prev.current
		const end = value
		if (start === end) return
		const reduced =
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		if (reduced) {
			setV(end)
			prev.current = end
			return
		}
		const t0 = performance.now()
		let raf = 0
		const tick = (now: number) => {
			const t = Math.min(1, (now - t0) / duration)
			const eased = 1 - Math.pow(1 - t, 3)
			setV(Math.round(start + (end - start) * eased))
			if (t < 1) raf = requestAnimationFrame(tick)
			else prev.current = end
		}
		raf = requestAnimationFrame(tick)
		return () => cancelAnimationFrame(raf)
	}, [value, duration])
	return <>{v}</>
}

interface HeroProps {
	progressValue: number
	progressPct: number
	todayCount: number
	yesterdayCount: number
	streak: number
	debtToday: number
	overflowToday: number
}

const HeroVariants = (p: HeroProps) => <HeroC {...p} />

/* ── Dark cockpit with giant ring ─────────────────────── */

const HeroC = (p: HeroProps) => {
	const r = 118
	const c = 2 * Math.PI * r
	const filled = (p.progressPct / 100) * c
	return (
		<HeroCCockpit>
			<span className='dots dots-tl' aria-hidden='true' />
			<span className='dots dots-br' aria-hidden='true' />

			<div className='side-rail side-rail-left' aria-hidden='true'>
				PERSONAL · SCOREBOARD
			</div>
			<div className='side-rail side-rail-right' aria-hidden='true'>
				BIDS · REPLIES · WINS
			</div>

			<div className='hand-left' aria-hidden='true'>
				keep hunting
			</div>
			<div className='hand-right' aria-hidden='true'>
				6% answer
			</div>

			<div className='ring-wrap'>
				<svg className='ring' viewBox='0 0 280 280' aria-hidden='true'>
					<defs>
						<linearGradient id='heroc-grad' x1='0' y1='0' x2='1' y2='1'>
							<stop offset='0%' stopColor='#38bdf8' />
							<stop offset='100%' stopColor='#0369a1' />
						</linearGradient>
					</defs>
					<circle
						cx='140'
						cy='140'
						r={r}
						fill='none'
						stroke='rgba(255,255,255,0.06)'
						strokeWidth='14'
					/>
					<circle
						cx='140'
						cy='140'
						r={r}
						fill='none'
						stroke='url(#heroc-grad)'
						strokeWidth='14'
						strokeLinecap='round'
						strokeDasharray={`${filled} ${c - filled}`}
						strokeDashoffset={c / 4}
						transform='rotate(-90 140 140)'
					/>
				</svg>
				<div className='center'>
					<span className='stack'>
						<span className='num'>
							<CountInt value={p.progressValue} duration={1400} />
						</span>
						<span className='frac'>/ {BIDS_PER_REPLY}</span>
					</span>
				</div>
			</div>

			<div className='explain'>
				bids sent this cycle · next reply expected at {BIDS_PER_REPLY}
			</div>

			<div className='chips'>
				<span className='chip'>
					<span className='k'>Today</span>
					<span className='v'>
						<CountInt value={p.todayCount} />
					</span>
				</span>
				<span className='sep' />
				<span className='chip'>
					<span className='k'>Yesterday</span>
					<span className='v'>
						<CountInt value={p.yesterdayCount} />
					</span>
				</span>
				<span className='sep' />
				<span className='chip'>
					<span className='k'>Streak</span>
					<span className='v'>
						<CountInt value={p.streak} />
						<LocalFireDepartmentRounded className='flame' sx={{ fontSize: 16 }} />
					</span>
				</span>
			</div>
		</HeroCCockpit>
	)
}

/* ── Styled ─────────────────────────────────────────────── */

const HeroCCockpit = styled.div`
	position: relative;
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 22px;
	padding: 22px 32px 28px;
	border-radius: 24px;
	background: radial-gradient(circle at 50% 0%, #0f2744 0%, #081628 70%);
	color: #e2e8f0;
	overflow: hidden;
	box-shadow:
		0 2px 6px rgba(8, 22, 40, 0.3),
		0 24px 56px -24px rgba(56, 189, 248, 0.4);

	/* Decorative dotted grids in corners */
	.dots {
		position: absolute;
		width: 160px;
		height: 160px;
		background-image: radial-gradient(rgba(125, 211, 252, 0.18) 1px, transparent 1px);
		background-size: 12px 12px;
		pointer-events: none;
	}
	.dots-tl {
		top: -20px;
		left: -20px;
		mask-image: radial-gradient(circle at top left, #000 0%, transparent 70%);
		-webkit-mask-image: radial-gradient(circle at top left, #000 0%, transparent 70%);
	}
	.dots-br {
		bottom: -20px;
		right: -20px;
		mask-image: radial-gradient(circle at bottom right, #000 0%, transparent 70%);
		-webkit-mask-image: radial-gradient(circle at bottom right, #000 0%, transparent 70%);
	}

	/* Vertical rail labels on the sides */
	.side-rail {
		position: absolute;
		top: 50%;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 10px;
		font-weight: 800;
		letter-spacing: 0.4em;
		color: rgba(125, 211, 252, 0.35);
		writing-mode: vertical-rl;
		pointer-events: none;
	}
	.side-rail-left {
		left: 16px;
		transform: translateY(-50%) rotate(180deg);
	}
	.side-rail-right {
		right: 16px;
		transform: translateY(-50%);
	}
	@media (max-width: 900px) {
		.side-rail {
			display: none;
		}
	}

	/* Hand-written accents floating around the ring */
	.hand-left,
	.hand-right {
		position: absolute;
		font-family: 'Caveat', 'Brush Script MT', cursive;
		font-size: 30px;
		font-weight: 700;
		line-height: 1;
		pointer-events: none;
		white-space: nowrap;
	}
	.hand-left {
		top: 42%;
		left: 60px;
		color: #fbbf24;
		transform: rotate(-10deg);
	}
	.hand-right {
		top: 46%;
		right: 60px;
		color: rgba(125, 211, 252, 0.8);
		transform: rotate(8deg);
	}
	@media (max-width: 900px) {
		.hand-left,
		.hand-right {
			display: none;
		}
	}

	/* Ring + center */
	.ring-wrap {
		position: relative;
		width: 280px;
		height: 280px;
	}
	.ring {
		width: 280px;
		height: 280px;
	}
	.center {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		pointer-events: none;
	}
	.center .stack {
		display: inline-flex;
		align-items: baseline;
		gap: 10px;
	}
	.center .num {
		font-family: 'Bricolage Grotesque', Georgia, serif;
		font-size: 144px;
		font-weight: 800;
		color: #ffffff;
		line-height: 1;
		letter-spacing: -6px;
		text-shadow:
			0 0 24px rgba(56, 189, 248, 0.6),
			0 0 60px rgba(56, 189, 248, 0.35);
	}
	.center .frac {
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 28px;
		font-weight: 800;
		color: #7dd3fc;
		letter-spacing: -0.3px;
	}

	.explain {
		font-size: 12.5px;
		font-weight: 500;
		color: rgba(226, 232, 240, 0.6);
		letter-spacing: 0.08em;
		text-align: center;
		margin-top: -4px;
	}

	.chips {
		display: inline-flex;
		align-items: center;
		gap: 18px;
		padding: 12px 20px;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.05);
		border: 1px solid rgba(255, 255, 255, 0.08);
	}
	.chip {
		display: inline-flex;
		align-items: baseline;
		gap: 8px;
	}
	.chip .k {
		font-size: 10.5px;
		font-weight: 800;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: rgba(226, 232, 240, 0.6);
	}
	.chip .v {
		display: inline-flex;
		align-items: baseline;
		gap: 4px;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 22px;
		font-weight: 800;
		color: #f0f9ff;
		letter-spacing: -0.5px;
	}
	.chip .flame {
		font-size: 16px;
	}
	.sep {
		width: 1px;
		height: 16px;
		background: rgba(255, 255, 255, 0.12);
	}
`

/* ── Daily cadence — bar chart with goal line ────────────── */

interface CadenceProps {
	calendar: Array<{
		date: string
		count: number
		isToday: boolean
		inRange: boolean
	}>
	streak: number
	userName?: string
}

const CadencePanel = ({ calendar, streak, userName }: CadenceProps) => {
	const max = Math.max(DAILY_MIN, ...calendar.map((c) => c.count), 1)
	const totalBids = calendar.reduce((s, c) => s + c.count, 0)
	const daysMet = calendar.filter((c) => c.count >= DAILY_MIN).length
	const daysShort = calendar.filter((c) => c.count > 0 && c.count < DAILY_MIN).length
	const daysEmpty = calendar.filter((c) => c.count === 0).length
	const bestDay = calendar.reduce((acc, c) => (c.count > acc.count ? c : acc), {
		date: '',
		count: 0,
	})
	const bestDayLabel = bestDay.count
		? new Date(bestDay.date).toLocaleDateString('en-US', {
				month: 'short',
				day: 'numeric',
			})
		: '—'

	return (
		<CadenceWrap>
			<CadenceHead>
				<div className='title'>
					<span className='h'>Daily cadence</span>
					<span className='sub'>
						last 30 days · goal {DAILY_MIN} bids/day
						{userName ? ` · ${userName}` : ''}
					</span>
				</div>
				<div className='stat-row'>
					<span className='stat'>
						<span className='k'>Met</span>
						<span className='v met'>{daysMet}</span>
					</span>
					<span className='stat'>
						<span className='k'>Short</span>
						<span className='v short'>{daysShort}</span>
					</span>
					<span className='stat'>
						<span className='k'>Empty</span>
						<span className='v empty'>{daysEmpty}</span>
					</span>
					<span className='stat'>
						<span className='k'>Streak</span>
						<span className='v'>
							{streak}
							<LocalFireDepartmentRounded className='flame' sx={{ fontSize: 14 }} />
						</span>
					</span>
				</div>
			</CadenceHead>

			<ChartScroll>
				<ChartInner style={{ '--cols': calendar.length } as React.CSSProperties}>
					<BarArea>
						{calendar.map((cell) => {
							const h = cell.inRange ? (cell.count / max) * 100 : 0
							const tone =
								!cell.inRange || cell.count === 0
									? 'empty'
									: cell.count >= DAILY_MIN
										? 'met'
										: 'short'
							const tooShort = cell.inRange && cell.count > 0 && h < 16
							return (
								<Bar
									key={cell.date}
									$tone={tone}
									$today={cell.isToday}
									$outOfRange={!cell.inRange}
									title={
										cell.inRange
											? `${cell.date} · ${cell.count} bid${cell.count === 1 ? '' : 's'}`
											: `${cell.date} · outside selected range`
									}
								>
									<span className='track' aria-hidden='true' />
									{cell.inRange && (
										<span className='fill' style={{ height: `${h}%` }}>
											{cell.count > 0 && !tooShort && (
												<span className='n'>{cell.count}</span>
											)}
										</span>
									)}
									{tooShort && <span className='n-out'>{cell.count}</span>}
								</Bar>
							)
						})}
					</BarArea>

					<AxisRow>
						{calendar.map((cell) => {
							const dt = new Date(cell.date)
							return (
								<AxisCell key={cell.date} $today={cell.isToday} $inRange={cell.inRange}>
									<span className='m'>
										{dt.toLocaleDateString('en-US', { month: 'short' })}
									</span>
									<span className='n'>{dt.getDate()}</span>
								</AxisCell>
							)
						})}
					</AxisRow>
				</ChartInner>
			</ChartScroll>

			<CadenceFoot>
				<span>
					<strong>{totalBids}</strong> bids in 30 days
				</span>
				<span className='dot'>·</span>
				<span>
					best day <strong>{bestDay.count}</strong> on {bestDayLabel}
				</span>
			</CadenceFoot>
		</CadenceWrap>
	)
}

const CadenceWrap = styled.section`
	background: #ffffff;
	border: 1px solid rgba(15, 23, 42, 0.08);
	border-radius: 18px;
	overflow: hidden;
`

const CadenceHead = styled.header`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16px;
	padding: 18px 24px 16px;
	border-bottom: 1px solid rgba(15, 23, 42, 0.06);
	flex-wrap: wrap;

	.title {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.h {
		font-size: 15px;
		font-weight: 800;
		color: #0f172a;
		letter-spacing: -0.1px;
	}
	.sub {
		font-size: 12px;
		color: #64748b;
	}

	.stat-row {
		display: inline-flex;
		align-items: center;
		gap: 18px;
	}
	.stat {
		display: inline-flex;
		align-items: baseline;
		gap: 6px;
	}
	.stat .k {
		font-size: 10.5px;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: #64748b;
	}
	.stat .v {
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 18px;
		font-weight: 500;
		color: #0f172a;
		letter-spacing: -0.3px;
	}
	.stat .v .flame {
		font-size: 12px;
		margin-left: 2px;
	}
`

const ChartScroll = styled.div`
	overflow-x: auto;
	overflow-y: hidden;

	/* Subtle scrollbar styling so it doesn't scream in the clean block */
	scrollbar-width: thin;
	scrollbar-color: rgba(15, 23, 42, 0.15) transparent;

	&::-webkit-scrollbar {
		height: 8px;
	}
	&::-webkit-scrollbar-thumb {
		background: rgba(15, 23, 42, 0.15);
		border-radius: 999px;
	}
	&::-webkit-scrollbar-track {
		background: transparent;
	}
`

const ChartInner = styled.div`
	min-width: 100%;
	width: max-content;
`

const BarArea = styled.div`
	position: relative;
	display: grid;
	grid-template-columns: repeat(var(--cols), 34px);
	align-items: end;
	gap: 4px;
	height: 140px;
	padding: 20px 24px 18px;
	justify-content: start;

	@media (max-width: 720px) {
		height: 110px;
		gap: 2px;
	}
`

const BAR_TONE = {
	empty: { fg: 'rgba(100, 116, 139, 0.18)', text: '#94a3b8' },
	short: { fg: '#0369a1', text: '#ffffff' },
	met: { fg: '#0369a1', text: '#ffffff' },
} as const

const Bar = styled.div<{
	$tone: keyof typeof BAR_TONE
	$today: boolean
	$outOfRange?: boolean
}>`
	position: relative;
	display: flex;
	flex-direction: column;
	justify-content: flex-end;
	height: 100%;
	min-height: 4px;
	border-radius: 4px 4px 0 0;
	overflow: hidden;
	opacity: ${(p) => (p.$outOfRange ? 0.55 : 1)};

	.track {
		position: absolute;
		inset: 0;
		border-radius: 4px 4px 0 0;
		background: ${(p) =>
			p.$outOfRange
				? 'repeating-linear-gradient(135deg, rgba(15, 23, 42, 0.02) 0 4px, rgba(15, 23, 42, 0.05) 4px 8px)'
				: 'rgba(15, 23, 42, 0.03)'};
	}
	.fill {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-height: ${(p) => (p.$tone === 'empty' ? '2px' : '4px')};
		background: ${(p) => BAR_TONE[p.$tone].fg};
		border-radius: 4px 4px 0 0;
		transition: height 520ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	.n {
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 14px;
		font-weight: 800;
		color: ${(p) => BAR_TONE[p.$tone].text};
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}
	.n-out {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 14px;
		font-weight: 800;
		color: #0f172a;
		font-variant-numeric: tabular-nums;
		line-height: 1;
		pointer-events: none;
	}
`

const AxisRow = styled.div`
	display: grid;
	grid-template-columns: repeat(var(--cols), 34px);
	gap: 4px;
	padding: 6px 24px 14px;
	justify-content: start;

	@media (max-width: 720px) {
		gap: 2px;
	}
`

const AxisCell = styled.div<{ $today: boolean; $inRange: boolean }>`
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 1px;
	font-family: 'JetBrains Mono', ui-monospace, monospace;
	line-height: 1;
	color: ${(p) => (!p.$inRange ? '#cbd5e1' : p.$today ? '#e85d2f' : '#0369a1')};

	.m {
		font-size: 10.5px;
		font-weight: ${(p) => (p.$today && p.$inRange ? 800 : 600)};
		letter-spacing: 0.1em;
		text-transform: uppercase;
		opacity: ${(p) => (p.$today && p.$inRange ? 1 : 0.8)};
	}
	.n {
		font-size: 15px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
`

const CadenceFoot = styled.footer`
	padding: 12px 24px 14px;
	border-top: 1px solid rgba(15, 23, 42, 0.06);
	font-size: 12.5px;
	color: #64748b;
	display: inline-flex;
	align-items: center;
	gap: 8px;

	strong {
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-weight: 800;
		color: #0f172a;
		letter-spacing: -0.3px;
		margin: 0 2px;
	}
	.dot {
		color: #cbd5e1;
	}
`

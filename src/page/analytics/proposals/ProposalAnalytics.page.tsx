import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ThemeProvider } from 'styled-components'
import styled, { keyframes } from 'styled-components'
import { CalendarTodayOutlined } from '@mui/icons-material'

import useTheme from '../../../theme/useTheme'
import { Crumbs, PageHead, ShellCard, ShellInner, ViewFade } from '../salesAnalytics.styled'
import { FiltersBarWrap, TapeIndicator, TapePill, TapePills } from '../filters/filters.styled'
import { KpiCell, KpiHeader, KpiPanel, KpiStrip } from '../kpi.styled'
import { T } from '../../../components/sales-analytics/_shared/tokens'
import DatePickerPill from '../../finance-weekly/DatePickerPill'
import { useGetMeQuery } from '../../../store/auth/authApi'
import { useGetProposalAnalyticsQuery } from '../../../store/proposals/proposalsApi'
import MeCockpit from './MeCockpit'
import type {
	ProposalAnalyticsResponse,
	ProposalStatus,
	ProposalType,
} from '../../../store/proposals/types/definition'

type RangeKey = 'today' | '7d' | '30d' | '90d'
type TypeKey = '' | ProposalType

const RANGE_OPTIONS: { value: RangeKey; label: string; days: number }[] = [
	{ value: 'today', label: 'Today', days: 1 },
	{ value: '7d', label: '7 days', days: 7 },
	{ value: '30d', label: '30 days', days: 30 },
	{ value: '90d', label: '90 days', days: 90 },
]

const TYPE_OPTIONS: { value: TypeKey; label: string }[] = [
	{ value: '', label: 'All types' },
	{ value: 'Bid', label: 'Bid' },
	{ value: 'Invite', label: 'Invite' },
	{ value: 'DirectMessage', label: 'Direct message' },
]

const ProposalAnalytics = () => {
	const [sp, setSp] = useSearchParams()
	const {
		theme: { mode, primaryColor },
	} = useTheme()

	const rangeKey: RangeKey = (sp.get('range') as RangeKey | null) ?? '30d'
	const typeKey: TypeKey = (sp.get('type') as TypeKey | null) ?? ''
	const customFrom = sp.get('from') ?? ''
	const customTo = sp.get('to') ?? ''
	const hasCustomRange = customFrom !== '' || customTo !== ''

	const { from, to } = useMemo(() => {
		if (hasCustomRange) {
			const now = new Date()
			const fromDate = customFrom
				? new Date(`${customFrom}T00:00:00.000`)
				: new Date(now.getFullYear() - 10, 0, 1)
			const toDate = customTo ? new Date(`${customTo}T23:59:59.999`) : now
			return { from: fromDate.toISOString(), to: toDate.toISOString() }
		}
		const toDate = new Date()
		const fromDate = new Date(toDate)
		const days = RANGE_OPTIONS.find((o) => o.value === rangeKey)?.days ?? 30
		fromDate.setDate(fromDate.getDate() - days)
		return { from: fromDate.toISOString(), to: toDate.toISOString() }
	}, [rangeKey, customFrom, customTo, hasCustomRange])

	const viewMode: 'overall' | 'my' = sp.get('view') === 'my' ? 'my' : 'overall'
	const { data: me } = useGetMeQuery()

	const { data } = useGetProposalAnalyticsQuery({
		from,
		to,
		type: typeKey || undefined,
		userId: viewMode === 'my' ? me?.id : undefined,
	})

	const animated = useAnimatedAnalytics(data, 1100, viewMode)
	const d = animated

	const setView = (next: 'overall' | 'my') => {
		const p = new URLSearchParams(sp)
		if (next === 'overall') p.delete('view')
		else p.set('view', next)
		setSp(p, { replace: true })
	}

	const setRange = (next: RangeKey) => {
		const p = new URLSearchParams(sp)
		if (next === '30d') p.delete('range')
		else p.set('range', next)
		p.delete('from')
		p.delete('to')
		setSp(p, { replace: true })
	}
	const setType = (next: TypeKey) => {
		const p = new URLSearchParams(sp)
		if (!next) p.delete('type')
		else p.set('type', next)
		setSp(p, { replace: true })
	}
	const setCustomFrom = (next: string) => {
		const p = new URLSearchParams(sp)
		if (!next) p.delete('from')
		else p.set('from', next)
		setSp(p, { replace: true })
	}
	const setCustomTo = (next: string) => {
		const p = new URLSearchParams(sp)
		if (!next) p.delete('to')
		else p.set('to', next)
		setSp(p, { replace: true })
	}

	const rangeLabel = RANGE_OPTIONS.find((o) => o.value === rangeKey)?.label ?? '—'

	// Sliding indicator for each pill strip — same pattern as Sales.
	const useSlider = (dep: string) => {
		const ref = useRef<HTMLDivElement>(null)
		const [ind, setInd] = useState<{
			left: number
			width: number
			opacity: number
		}>({ left: 0, width: 0, opacity: 0 })
		useLayoutEffect(() => {
			if (!ref.current) return
			const el = ref.current.querySelector<HTMLButtonElement>('[data-active="true"]')
			if (el) setInd({ left: el.offsetLeft, width: el.offsetWidth, opacity: 1 })
		}, [dep])
		return { ref, ind }
	}
	const rangeSlider = useSlider(rangeKey)
	const typeSlider = useSlider(typeKey)

	return (
		<ThemeProvider theme={{ mode, primaryColor }}>
			<ViewFade>
				<ShellCard>
					<ShellInner>
						<Crumbs>
							<span className='crumb-dot' aria-hidden='true' />
							<span className='current'>Proposals dashboard</span>
						</Crumbs>

						<PageHead>
							<div className='title'>
								<h1>Proposals</h1>
								<p>
									Conversion, spend and follow-up health across every bid, invite and DM.
								</p>
							</div>
							<div className='title-right' aria-hidden='true'>
								<span className='hand-line'>close the loop</span>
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
							</div>
						</PageHead>

						{/* ── Filters bar — single line, Sales-style ───── */}
						<FiltersBarSpaced role='region' aria-label='Proposal analytics filters'>
							<div className='filter-lead'>
								<span className='lead-icon'>
									<CalendarTodayOutlined />
								</span>
								<div className='lead-text'>
									<span className='top'>Range</span>
									<span className='bot'>{rangeLabel}</span>
								</div>
							</div>

							<TapePills ref={rangeSlider.ref} role='tablist' aria-label='Date range'>
								<TapeIndicator
									style={{
										transform: `translateX(${rangeSlider.ind.left}px) rotate(-1.2deg)`,
										width: `${rangeSlider.ind.width}px`,
										opacity: rangeSlider.ind.opacity,
									}}
								/>
								{RANGE_OPTIONS.map((opt) => (
									<TapePill
										key={opt.value}
										type='button'
										role='tab'
										data-active={rangeKey === opt.value || undefined}
										aria-selected={rangeKey === opt.value}
										$active={rangeKey === opt.value}
										onClick={() => setRange(opt.value)}
									>
										{opt.label}
									</TapePill>
								))}
							</TapePills>

							<TapePills ref={typeSlider.ref} role='tablist' aria-label='Proposal type'>
								<TapeIndicator
									style={{
										transform: `translateX(${typeSlider.ind.left}px) rotate(-1.2deg)`,
										width: `${typeSlider.ind.width}px`,
										opacity: typeSlider.ind.opacity,
									}}
								/>
								{TYPE_OPTIONS.map((opt) => (
									<TapePill
										key={opt.value || 'all'}
										type='button'
										role='tab'
										data-active={typeKey === opt.value || undefined}
										aria-selected={typeKey === opt.value}
										$active={typeKey === opt.value}
										onClick={() => setType(opt.value)}
									>
										{opt.label}
									</TapePill>
								))}
							</TapePills>

							<FilterSpacer />

							<PropHint aria-hidden='true'>
								<span className='row'>
									<span className='w'>every</span>
									<span className='amber-wrap'>
										<span className='a'>reply</span>
										<svg
											className='squiggle'
											viewBox='0 0 120 12'
											width='120'
											height='12'
											preserveAspectRatio='none'
										>
											<path
												d='M2 8 Q 12 2, 22 8 T 42 8 T 62 8 T 82 8 T 102 8 T 118 8'
												fill='none'
												stroke='currentColor'
												strokeWidth='2.2'
												strokeLinecap='round'
											/>
										</svg>
									</span>
									<span className='w'>counts</span>
								</span>
								<span className='stars'>
									<svg
										className='s'
										width='14'
										height='14'
										viewBox='0 0 24 24'
										fill='currentColor'
									>
										<path d='M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.9l-6.2 4.4 2.4-7.4L2 9.4h7.6z' />
									</svg>
								</span>
							</PropHint>

							<SecondRow>
								<RangeGroup aria-label='Custom date range'>
									<DatePickerPill
										label='From'
										value={customFrom}
										onChange={setCustomFrom}
										accent='orange'
										size='lg'
										placeholder='Any'
									/>
									<RangeDash aria-hidden='true'>—</RangeDash>
									<DatePickerPill
										label='To'
										value={customTo}
										onChange={setCustomTo}
										accent='orange'
										size='lg'
										placeholder='Any'
									/>
								</RangeGroup>
							</SecondRow>
						</FiltersBarSpaced>

						<ViewToggle role='tablist' aria-label='Analytics view'>
							<ViewPill
								type='button'
								role='tab'
								$active={viewMode === 'overall'}
								aria-selected={viewMode === 'overall'}
								onClick={() => setView('overall')}
							>
								Overall
							</ViewPill>
							<ViewPill
								type='button'
								role='tab'
								$active={viewMode === 'my'}
								aria-selected={viewMode === 'my'}
								onClick={() => setView('my')}
							>
								My scoreboard
							</ViewPill>
						</ViewToggle>

						<StaggerPanel key={viewMode}>
							{viewMode === 'my' ? (
								<MeCockpit
									d={d}
									userName={me ? `${me.firstName} ${me.lastName}`.trim() : undefined}
								/>
							) : (
								<>
									{/* ── Block 1: At a glance ─────────────── */}
									<KpiPanel>
										<KpiHeader>
											<span className='kpi-kicker'>At a glance</span>
											<span className='kpi-period'>
												<span className='kpi-period-dot' aria-hidden='true' />
												{PERIOD_WORD[rangeKey]}
											</span>
										</KpiHeader>
										<KpiStrip>
											<KpiCell>
												<div className='kpi-label'>Total proposals</div>
												<div className='kpi-value'>
													{d.total.toLocaleString('en-US')}
												</div>
												<div className='kpi-caption'>sent in period</div>
											</KpiCell>
											<KpiCell>
												<div className='kpi-label'>Won</div>
												<div className='kpi-value'>
													{d.funnel.won.toLocaleString('en-US')}
												</div>
												<div className='kpi-caption'>{winRate(data)} on sent</div>
											</KpiCell>
											<KpiCell>
												<div className='kpi-label'>Replied</div>
												<div className='kpi-value'>
													{d.funnel.replied.toLocaleString('en-US')}
												</div>
												<div className='kpi-caption'>
													{percent(d.funnel.replied, d.funnel.sent)} reply rate
												</div>
											</KpiCell>
											<KpiCell>
												<div className='kpi-label'>Connects spent</div>
												<div className='kpi-value'>
													{d.connectsSpent.toLocaleString('en-US')}
												</div>
												<div className='kpi-caption'>
													{connectsPer(d.connectsSpent, d.funnel.replied)} per reply
												</div>
											</KpiCell>
											<KpiCell>
												<div className='kpi-label'>Needs follow-up</div>
												<div className='kpi-value'>
													{d.needsFollowup.toLocaleString('en-US')}
												</div>
												<div className='kpi-caption'>stale ≥ 7 days</div>
											</KpiCell>
										</KpiStrip>
									</KpiPanel>

									{/* ── Block 2: Funnel + breakdowns ─────── */}
									<KpiPanel>
										<KpiHeader>
											<span className='kpi-kicker'>Funnel</span>
											<span className='kpi-period'>
												<span className='kpi-period-dot' aria-hidden='true' />
												Sent → Viewed → Replied → Won
											</span>
										</KpiHeader>
										<KpiStrip>
											<KpiCell>
												<div className='kpi-label'>Sent</div>
												<div className='kpi-value'>
													{d.funnel.sent.toLocaleString('en-US')}
												</div>
												<div className='kpi-caption'>past Draft</div>
											</KpiCell>
											<KpiCell>
												<div className='kpi-label'>Viewed</div>
												<div className='kpi-value'>
													{d.funnel.viewed.toLocaleString('en-US')}
												</div>
												<div className='kpi-caption'>
													{percent(d.funnel.viewed, d.funnel.sent)} of sent
												</div>
											</KpiCell>
											<KpiCell>
												<div className='kpi-label'>Replied</div>
												<div className='kpi-value'>
													{d.funnel.replied.toLocaleString('en-US')}
												</div>
												<div className='kpi-caption'>
													{percent(d.funnel.replied, d.funnel.sent)} of sent
												</div>
											</KpiCell>
											<KpiCell>
												<div className='kpi-label'>Won</div>
												<div className='kpi-value'>
													{d.funnel.won.toLocaleString('en-US')}
												</div>
												<div className='kpi-caption'>
													{percent(d.funnel.won, d.funnel.sent)} of sent
												</div>
											</KpiCell>
										</KpiStrip>
									</KpiPanel>

									<StatusDistributionBlock d={d} />

									<TypeMixBlock d={d} />

									{/* ── Block 5: Boost impact ─────────────────── */}
									<KpiPanel>
										<KpiHeader>
											<span className='kpi-kicker'>Boost impact</span>
											<span className='kpi-period'>
												<span className='kpi-period-dot' aria-hidden='true' />
												{percent(d.boost.boostConnects, d.connectsSpent)} of spend on
												boost
											</span>
										</KpiHeader>
										<KpiStrip>
											<KpiCell>
												<div className='kpi-label'>Boosted</div>
												<div className='kpi-value'>
													{d.boost.boostedCount.toLocaleString('en-US')}
												</div>
												<div className='kpi-caption'>
													{percent(d.boost.boostedCount, d.total)} of total
												</div>
											</KpiCell>
											<KpiCell>
												<div className='kpi-label'>Base connects</div>
												<div className='kpi-value'>
													{d.boost.baseConnects.toLocaleString('en-US')}
												</div>
												<div className='kpi-caption'>bid cost, no boost</div>
											</KpiCell>
											<KpiCell>
												<div className='kpi-label'>Boost connects</div>
												<div className='kpi-value'>
													{d.boost.boostConnects.toLocaleString('en-US')}
												</div>
												<div className='kpi-caption'>extra paid for lift</div>
											</KpiCell>
											<KpiCell>
												<div className='kpi-label'>Avg bid</div>
												<div className='kpi-value'>
													{d.boost.avgConnectsPerProposal.toFixed(1)}
												</div>
												<div className='kpi-caption'>connects per proposal</div>
											</KpiCell>
											<KpiCell>
												<div className='kpi-label'>Avg boost</div>
												<div className='kpi-value'>
													{d.boost.avgBoostConnectsOnBoosted.toFixed(1)}
												</div>
												<div className='kpi-caption'>extra on boosted</div>
											</KpiCell>
										</KpiStrip>

										{/* ── Spend split bar — base vs boost ───── */}
										<SpendSplit>
											<SpendTrack>
												<SpendSeg
													style={{
														width: `${
															d.connectsSpent > 0
																? (d.boost.baseConnects / d.connectsSpent) * 100
																: 0
														}%`,
														background: '#0369a1',
													}}
												/>
												<SpendSeg
													style={{
														width: `${
															d.connectsSpent > 0
																? (d.boost.boostConnects / d.connectsSpent) * 100
																: 0
														}%`,
														background: '#e85d2f',
													}}
												/>
											</SpendTrack>
											<SpendLegend>
												<span>
													<span className='dot' style={{ background: '#0369a1' }} />
													Base {percent(d.boost.baseConnects, d.connectsSpent)}
												</span>
												<span>
													<span className='dot' style={{ background: '#e85d2f' }} />
													Boost {percent(d.boost.boostConnects, d.connectsSpent)}
												</span>
											</SpendLegend>
										</SpendSplit>

										{/* ── Boosted vs Unboosted ROI face-off ── */}
										<RoiGrid>
											<RoiCard $accent='#e85d2f'>
												<div className='roi-head'>
													<span className='roi-kind'>Boosted</span>
													<span className='roi-count'>
														{d.boost.boostedCount.toLocaleString('en-US')} sent
													</span>
												</div>
												<div className='roi-row'>
													<span>Reply rate</span>
													<strong>
														{percent(d.boost.boostedReplied, d.boost.boostedCount)}
													</strong>
												</div>
												<div className='roi-row'>
													<span>Win rate</span>
													<strong>
														{percent(d.boost.boostedWon, d.boost.boostedCount)}
													</strong>
												</div>
												<div className='roi-row'>
													<span>Connects / reply</span>
													<strong>
														{connectsPer(
															d.boost.baseConnects + d.boost.boostConnects,
															d.boost.boostedReplied
														)}
													</strong>
												</div>
											</RoiCard>
											<RoiCard $accent='#0369a1'>
												<div className='roi-head'>
													<span className='roi-kind'>Unboosted</span>
													<span className='roi-count'>
														{d.boost.unboostedCount.toLocaleString('en-US')} sent
													</span>
												</div>
												<div className='roi-row'>
													<span>Reply rate</span>
													<strong>
														{percent(
															d.boost.unboostedReplied,
															d.boost.unboostedCount
														)}
													</strong>
												</div>
												<div className='roi-row'>
													<span>Win rate</span>
													<strong>
														{percent(d.boost.unboostedWon, d.boost.unboostedCount)}
													</strong>
												</div>
												<div className='roi-row'>
													<span>Connects / reply</span>
													<strong>
														{connectsPer(
															d.boost.baseConnects,
															d.boost.unboostedReplied
														)}
													</strong>
												</div>
											</RoiCard>
										</RoiGrid>
									</KpiPanel>

									{/* ── Block 6: Economics ─────────────────── */}
									<KpiPanel>
										<KpiHeader>
											<span className='kpi-kicker'>Economics</span>
											<span className='kpi-period'>
												<span className='kpi-period-dot' aria-hidden='true' />
												Cost per outcome
											</span>
										</KpiHeader>
										<KpiStrip>
											<KpiCell>
												<div className='kpi-label'>Connects / won</div>
												<div className='kpi-value'>
													{connectsPer(d.connectsSpent, d.funnel.won)}
												</div>
												<div className='kpi-caption'>spend per victory</div>
											</KpiCell>
											<KpiCell>
												<div className='kpi-label'>Connects / reply</div>
												<div className='kpi-value'>
													{connectsPer(d.connectsSpent, d.funnel.replied)}
												</div>
												<div className='kpi-caption'>spend per response</div>
											</KpiCell>
											<KpiCell>
												<div className='kpi-label'>Replies / sent</div>
												<div className='kpi-value'>
													{percent(d.funnel.replied, d.funnel.sent)}
												</div>
												<div className='kpi-caption'>engagement rate</div>
											</KpiCell>
											<KpiCell>
												<div className='kpi-label'>Wins / replied</div>
												<div className='kpi-value'>
													{percent(d.funnel.won, d.funnel.replied)}
												</div>
												<div className='kpi-caption'>close rate</div>
											</KpiCell>
											<KpiCell>
												<div className='kpi-label'>Follow-ups</div>
												<div className='kpi-value'>
													{d.avgFollowupsPerProposal.toFixed(1)}
												</div>
												<div className='kpi-caption'>per proposal, avg</div>
											</KpiCell>
										</KpiStrip>
									</KpiPanel>
								</>
							)}
						</StaggerPanel>
					</ShellInner>
				</ShellCard>
			</ViewFade>
		</ThemeProvider>
	)
}

export default ProposalAnalytics

/* ── Animation ──────────────────────────────────── */

const ZERO_DATA: ProposalAnalyticsResponse = {
	range: { from: '', to: '' },
	total: 0,
	byStatus: {
		Draft: 0,
		Sent: 0,
		Viewed: 0,
		Replied: 0,
		Suspended: 0,
		Closed: 0,
		Won: 0,
		Lost: 0,
	},
	byType: { Bid: 0, Invite: 0, DirectMessage: 0 },
	funnel: { sent: 0, viewed: 0, replied: 0, won: 0, lost: 0 },
	needsFollowup: 0,
	connectsSpent: 0,
	avgFollowupsPerProposal: 0,
	boost: {
		boostedCount: 0,
		unboostedCount: 0,
		baseConnects: 0,
		boostConnects: 0,
		avgConnectsPerProposal: 0,
		avgBoostConnectsOnBoosted: 0,
		boostedReplied: 0,
		boostedWon: 0,
		unboostedReplied: 0,
		unboostedWon: 0,
	},
	personal: {
		bidsSinceLastReply: 0,
		dailyBidCounts: [],
	},
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const lerpInt = (a: number, b: number, t: number) => Math.round(lerp(a, b, t))

const lerpData = (
	a: ProposalAnalyticsResponse,
	b: ProposalAnalyticsResponse,
	t: number
): ProposalAnalyticsResponse => ({
	range: b.range,
	total: lerpInt(a.total, b.total, t),
	byStatus: {
		Draft: lerpInt(a.byStatus.Draft, b.byStatus.Draft, t),
		Sent: lerpInt(a.byStatus.Sent, b.byStatus.Sent, t),
		Viewed: lerpInt(a.byStatus.Viewed, b.byStatus.Viewed, t),
		Replied: lerpInt(a.byStatus.Replied, b.byStatus.Replied, t),
		Suspended: lerpInt(a.byStatus.Suspended, b.byStatus.Suspended, t),
		Closed: lerpInt(a.byStatus.Closed, b.byStatus.Closed, t),
		Won: lerpInt(a.byStatus.Won, b.byStatus.Won, t),
		Lost: lerpInt(a.byStatus.Lost, b.byStatus.Lost, t),
	},
	byType: {
		Bid: lerpInt(a.byType.Bid, b.byType.Bid, t),
		Invite: lerpInt(a.byType.Invite, b.byType.Invite, t),
		DirectMessage: lerpInt(a.byType.DirectMessage, b.byType.DirectMessage, t),
	},
	funnel: {
		sent: lerpInt(a.funnel.sent, b.funnel.sent, t),
		viewed: lerpInt(a.funnel.viewed, b.funnel.viewed, t),
		replied: lerpInt(a.funnel.replied, b.funnel.replied, t),
		won: lerpInt(a.funnel.won, b.funnel.won, t),
		lost: lerpInt(a.funnel.lost, b.funnel.lost, t),
	},
	needsFollowup: lerpInt(a.needsFollowup, b.needsFollowup, t),
	connectsSpent: lerpInt(a.connectsSpent, b.connectsSpent, t),
	avgFollowupsPerProposal: lerp(a.avgFollowupsPerProposal, b.avgFollowupsPerProposal, t),
	boost: {
		boostedCount: lerpInt(a.boost.boostedCount, b.boost.boostedCount, t),
		unboostedCount: lerpInt(a.boost.unboostedCount, b.boost.unboostedCount, t),
		baseConnects: lerpInt(a.boost.baseConnects, b.boost.baseConnects, t),
		boostConnects: lerpInt(a.boost.boostConnects, b.boost.boostConnects, t),
		avgConnectsPerProposal: lerp(
			a.boost.avgConnectsPerProposal,
			b.boost.avgConnectsPerProposal,
			t
		),
		avgBoostConnectsOnBoosted: lerp(
			a.boost.avgBoostConnectsOnBoosted,
			b.boost.avgBoostConnectsOnBoosted,
			t
		),
		boostedReplied: lerpInt(a.boost.boostedReplied, b.boost.boostedReplied, t),
		boostedWon: lerpInt(a.boost.boostedWon, b.boost.boostedWon, t),
		unboostedReplied: lerpInt(a.boost.unboostedReplied, b.boost.unboostedReplied, t),
		unboostedWon: lerpInt(a.boost.unboostedWon, b.boost.unboostedWon, t),
	},
	personal: {
		bidsSinceLastReply: lerpInt(a.personal.bidsSinceLastReply, b.personal.bidsSinceLastReply, t),
		// Daily counts can't be meaningfully interpolated (dates differ
		// between windows), so snap to the target. The cadence bars
		// own a CSS height-transition that tweens the bar growth.
		dailyBidCounts: b.personal.dailyBidCounts,
	},
})

const useAnimatedAnalytics = (
	target: ProposalAnalyticsResponse | undefined,
	duration = 650,
	resetKey?: string
): ProposalAnalyticsResponse => {
	const [current, setCurrent] = useState<ProposalAnalyticsResponse>(ZERO_DATA)
	const prevRef = useRef<ProposalAnalyticsResponse>(ZERO_DATA)
	const lastResetRef = useRef<string | undefined>(resetKey)
	useEffect(() => {
		if (!target) return
		// On resetKey change (e.g. tab switch Overall ↔ My) rewind the
		// baseline so every number counts up from zero, giving a clean
		// "restart" feel on the new view.
		if (resetKey !== lastResetRef.current) {
			prevRef.current = ZERO_DATA
			setCurrent(ZERO_DATA)
			lastResetRef.current = resetKey
		}
		const start = prevRef.current
		const end = target
		const reduced =
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		if (reduced) {
			setCurrent(end)
			prevRef.current = end
			return
		}
		const startTime = performance.now()
		let raf = 0
		const tick = (now: number) => {
			const t = Math.min(1, (now - startTime) / duration)
			const eased = 1 - Math.pow(1 - t, 3)
			setCurrent(lerpData(start, end, eased))
			if (t < 1) {
				raf = requestAnimationFrame(tick)
			} else {
				prevRef.current = end
			}
		}
		raf = requestAnimationFrame(tick)
		return () => cancelAnimationFrame(raf)
	}, [target, duration, resetKey])
	return current
}

/* ── Helpers ─────────────────────────────────────── */

const STATUS_ORDER: ProposalStatus[] = [
	'Draft',
	'Sent',
	'Viewed',
	'Replied',
	'Won',
	'Lost',
	'Suspended',
	'Closed',
]

const STATUS_COLOR: Record<ProposalStatus, string> = {
	Draft: '#f59e0b',
	Sent: '#0369a1',
	Viewed: '#7c3aed',
	Replied: '#16a34a',
	Suspended: '#c2410c',
	Closed: '#64748b',
	Won: '#15803d',
	Lost: '#dc2626',
}

const PERIOD_WORD: Record<RangeKey, string> = {
	today: 'Today',
	'7d': 'Last 7 days',
	'30d': 'Last 30 days',
	'90d': 'Last 90 days',
}

const winRate = (d?: { funnel: { sent: number; won: number } }): string => {
	if (!d || d.funnel.sent === 0) return '—'
	return `${Math.round((d.funnel.won / d.funnel.sent) * 1000) / 10}%`
}

const connectsPer = (connects: number, denom: number): string => {
	if (denom === 0) return '—'
	return Math.round(connects / denom).toLocaleString('en-US')
}

const percent = (num: number | undefined, denom: number | undefined): string => {
	if (!num || !denom || denom === 0) return '—'
	return `${Math.round((num / denom) * 1000) / 10}%`
}

/* ── Styled ────────────────────────────────────── */

const FiltersBarSpaced = styled(FiltersBarWrap)`
	margin-bottom: 22px;
`

const blockFadeUp = keyframes`
	from { opacity: 0; transform: translateY(10px); }
	to   { opacity: 1; transform: translateY(0); }
`

const StaggerPanel = styled.div`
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
	> *:nth-child(5) {
		animation-delay: 420ms;
	}
	> *:nth-child(6) {
		animation-delay: 510ms;
	}
	> *:nth-child(n + 7) {
		animation-delay: 600ms;
	}

	@media (prefers-reduced-motion: reduce) {
		> * {
			animation: none;
			opacity: 1;
		}
	}
`

const ViewToggle = styled.div`
	display: inline-flex;
	align-self: flex-start;
	padding: 3px;
	border-radius: 999px;
	background: rgba(15, 23, 42, 0.05);
	gap: 2px;
	margin-bottom: 18px;
`

const ViewPill = styled.button<{ $active: boolean }>`
	appearance: none;
	display: inline-flex;
	align-items: center;
	padding: 8px 18px;
	border: none;
	border-radius: 999px;
	cursor: pointer;
	font: inherit;
	font-size: 12.5px;
	font-weight: 700;
	letter-spacing: 0.1px;
	color: ${({ $active }) => ($active ? '#ffffff' : T.textSecondary)};
	background: ${({ $active }) => ($active ? T.textStrong : 'transparent')};
	transition:
		background 220ms ease,
		color 220ms ease;

	&:hover {
		color: ${({ $active }) => ($active ? '#ffffff' : T.textStrong)};
	}
`

const SecondRow = styled.div`
	flex-basis: 100%;
	display: flex;
	align-items: center;
	gap: 14px;
`

const RangeGroup = styled.div`
	display: inline-flex;
	align-items: flex-end;
	gap: 10px;
	align-self: flex-end;
	padding: 4px 10px;
	border: 1px dashed rgba(36, 30, 22, 0.14);
	border-radius: 14px;
`

const RangeDash = styled.span`
	align-self: flex-end;
	display: inline-flex;
	align-items: center;
	min-height: 42px;
	padding: 0 2px;
	color: #7d6e5d;
	font-family: 'JetBrains Mono', ui-monospace, monospace;
	font-size: 16px;
	font-weight: 700;
	line-height: 1;
	user-select: none;
`

const FilterSpacer = styled.div`
	flex: 1;
`

const PropHint = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 10px;
	pointer-events: none;
	align-self: center;
	color: #241e16;

	.row {
		display: inline-flex;
		align-items: baseline;
		gap: 8px;
	}
	.w {
		font-family: 'Caveat', 'Brush Script MT', cursive;
		font-weight: 700;
		font-size: 28px;
		line-height: 1;
		letter-spacing: 0.2px;
		color: #241e16;
	}
	.amber-wrap {
		position: relative;
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		padding-bottom: 4px;
	}
	.a {
		font-family: 'Caveat', 'Brush Script MT', cursive;
		font-weight: 700;
		font-size: 32px;
		line-height: 1;
		letter-spacing: 0.3px;
		color: #e85d2f;
	}
	.squiggle {
		display: block;
		width: 100%;
		max-width: 120px;
		margin-top: 2px;
		color: #e85d2f;
	}
	.stars {
		display: inline-flex;
		align-items: center;
		margin-left: 2px;
		color: #e85d2f;
	}

	@media (max-width: 900px) {
		display: none;
	}
`

/* ── Status / Type — variants A/B/C for owner to pick ──────── */

const StatusDistributionBlock = ({ d }: { d: ProposalAnalyticsResponse }) => {
	const total = d.total
	const maxCount = Math.max(1, ...STATUS_ORDER.map((s) => d.byStatus[s]))

	return (
		<KpiPanel>
			<KpiHeader>
				<span className='kpi-kicker'>Status distribution</span>
				<span className='kpi-period'>
					<span className='kpi-period-dot' aria-hidden='true' />
					{total.toLocaleString('en-US')} proposals
				</span>
			</KpiHeader>
			<ColumnChartWrap>
				{STATUS_ORDER.map((s) => {
					const count = d.byStatus[s]
					const share = total > 0 ? Math.round((count / total) * 100) : 0
					const height = maxCount > 0 ? (count / maxCount) * 100 : 0
					return (
						<ColumnCell key={s} style={{ '--tone': STATUS_COLOR[s] } as React.CSSProperties}>
							<span className='cc-num'>{count.toLocaleString('en-US')}</span>
							<div className='cc-bar-wrap'>
								<span className='cc-bar' style={{ height: `${height}%` }} />
							</div>
							<span className='cc-label'>{s}</span>
							<span className='cc-share'>{share}%</span>
						</ColumnCell>
					)
				})}
			</ColumnChartWrap>
		</KpiPanel>
	)
}

const TypeMixBlock = ({ d }: { d: ProposalAnalyticsResponse }) => {
	const total = d.total
	const types: Array<'Bid' | 'Invite' | 'DirectMessage'> = ['Bid', 'Invite', 'DirectMessage']
	const labelOf = (t: 'Bid' | 'Invite' | 'DirectMessage') =>
		t === 'DirectMessage' ? 'Direct message' : t

	return (
		<KpiPanel>
			<KpiHeader>
				<span className='kpi-kicker'>Type mix</span>
				<span className='kpi-period'>
					<span className='kpi-period-dot' aria-hidden='true' />
					Bid · Invite · Direct message
				</span>
			</KpiHeader>
			<GiantColWrap>
				{types.map((t) => {
					const count = d.byType[t]
					const share = total > 0 ? Math.round((count / total) * 100) : 0
					return (
						<GiantCol key={t}>
							<span className='gc-label'>{labelOf(t)}</span>
							<span className='gc-num'>{count.toLocaleString('en-US')}</span>
							<div className='gc-progress'>
								<div className='gc-track'>
									<span className='gc-fill' style={{ width: `${share}%` }}>
										<span className='gc-shimmer' />
									</span>
									{share > 0 && (
										<span className='gc-cursor' style={{ left: `${share}%` }} />
									)}
								</div>
								<span className='gc-share-pct'>{share}%</span>
							</div>
						</GiantCol>
					)
				})}
			</GiantColWrap>
		</KpiPanel>
	)
}

/* ── Type Giant columns — shimmer + cursor animations ───── */

const gcShimmer = keyframes`
	0%   { transform: translateX(-120%); opacity: 0; }
	4%   { opacity: 1; }
	26%  { transform: translateX(220%); opacity: 1; }
	30%  { opacity: 0; }
	100% { transform: translateX(220%); opacity: 0; }
`

const gcCursorPulse = keyframes`
	0%, 60%, 100% {
		box-shadow: 0 0 0 0 rgba(185, 28, 28, 0.35);
		transform: translate(-50%, -50%) scale(1);
	}
	20% {
		box-shadow: 0 0 0 5px transparent;
		transform: translate(-50%, -50%) scale(1.2);
	}
`

/* ── Status: Vertical columns (chosen variant) ──────────── */

const ColumnChartWrap = styled.div`
	padding: 22px 24px 24px;
	display: grid;
	grid-template-columns: repeat(8, 1fr);
	gap: 8px;
	align-items: end;
	min-height: 240px;

	@media (max-width: 720px) {
		grid-template-columns: repeat(4, 1fr);
	}
`

const ColumnCell = styled.div`
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 6px;
	min-height: 220px;
	justify-content: flex-end;

	.cc-num {
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 16px;
		font-weight: 800;
		color: ${T.textSecondary};
		letter-spacing: -0.25px;
		font-variant-numeric: tabular-nums;
	}
	.cc-bar-wrap {
		width: 100%;
		max-width: 48px;
		height: 150px;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		background: linear-gradient(180deg, rgba(15, 23, 42, 0.02) 0%, rgba(15, 23, 42, 0.05) 100%);
		border-radius: 10px 10px 4px 4px;
		padding: 4px;
	}
	.cc-bar {
		display: block;
		width: 100%;
		min-height: 2px;
		border-radius: 8px 8px 2px 2px;
		background: linear-gradient(
			180deg,
			color-mix(in srgb, var(--tone) 70%, white) 0%,
			var(--tone) 100%
		);
		box-shadow: 0 1px 2px color-mix(in srgb, var(--tone) 40%, transparent);
		transition: height 420ms ${T.ease};
	}
	.cc-label {
		font-size: 10.5px;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: ${T.textSecondary};
	}
	.cc-share {
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 16px;
		font-weight: 800;
		color: ${T.textSecondary};
		letter-spacing: -0.25px;
		font-variant-numeric: tabular-nums;
	}
`

/* ── Type: Giant columns (chosen variant) ───────────────── */

const GiantColWrap = styled.div`
	display: grid;
	grid-template-columns: repeat(3, 1fr);
	gap: 1px;
	background: ${T.divider};
	border-top: 1px solid ${T.divider};

	@media (max-width: 720px) {
		grid-template-columns: 1fr;
	}
`

const GiantCol = styled.div`
	background: ${T.cardBg};
	padding: 28px 28px 24px;
	display: flex;
	flex-direction: column;
	gap: 14px;

	.gc-label {
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 0.22em;
		text-transform: uppercase;
		color: ${T.textMuted};
	}
	.gc-num {
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 48px;
		font-weight: 800;
		color: ${T.textStrong};
		letter-spacing: -1.9px;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.gc-progress {
		display: flex;
		align-items: center;
		gap: 14px;
		margin-top: 6px;
	}
	.gc-track {
		flex: 1;
		position: relative;
		height: 6px;
		border-radius: 999px;
		background: rgba(15, 23, 42, 0.06);
		overflow: visible;
	}
	.gc-fill {
		position: relative;
		display: block;
		height: 100%;
		border-radius: 999px;
		background: #b91c1c;
		transition: width 480ms cubic-bezier(0.22, 1, 0.36, 1);
		overflow: hidden;
	}
	.gc-shimmer {
		position: absolute;
		top: 0;
		left: 0;
		width: 60%;
		height: 100%;
		background: linear-gradient(
			90deg,
			transparent 0%,
			rgba(255, 255, 255, 0.55) 50%,
			transparent 100%
		);
		animation: ${gcShimmer} 5.5s cubic-bezier(0.22, 1, 0.36, 1) infinite;
	}
	.gc-cursor {
		position: absolute;
		top: 50%;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: #b91c1c;
		border: 2px solid #ffffff;
		transform: translate(-50%, -50%);
		transition: left 480ms cubic-bezier(0.22, 1, 0.36, 1);
		animation: ${gcCursorPulse} 5.5s cubic-bezier(0.22, 1, 0.36, 1) infinite;
	}
	.gc-share-pct {
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 15px;
		font-weight: 800;
		color: ${T.textStrong};
		letter-spacing: -0.3px;
		font-variant-numeric: tabular-nums;
		min-width: 46px;
		text-align: right;
	}

	@media (prefers-reduced-motion: reduce) {
		.gc-shimmer {
			animation: none;
			display: none;
		}
		.gc-cursor {
			animation: none;
		}
	}
`

/* ── Boost spend split bar ────────────────────────────────── */

const SpendSplit = styled.div`
	padding: 18px 24px 20px;
	border-top: 1px solid ${T.divider};
	display: flex;
	flex-direction: column;
	gap: 10px;
`

const SpendTrack = styled.div`
	position: relative;
	display: flex;
	height: 12px;
	border-radius: 999px;
	background: ${T.divider};
	overflow: hidden;
	box-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.08);
`

const SpendSeg = styled.span`
	height: 100%;
	transition: width 420ms ${T.ease};
`

const SpendLegend = styled.div`
	display: flex;
	gap: 22px;
	flex-wrap: wrap;
	font-size: 12.5px;
	font-weight: 700;
	color: ${T.textStrong};

	.dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		display: inline-block;
		margin-right: 8px;
		vertical-align: middle;
	}
`

/* ── Boost ROI face-off ───────────────────────────────────── */

const RoiGrid = styled.div`
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 1px;
	background: ${T.divider};
	border-top: 1px solid ${T.divider};

	@media (max-width: 720px) {
		grid-template-columns: 1fr;
	}
`

const RoiCard = styled.div<{ $accent: string }>`
	background: ${T.cardBg};
	padding: 20px 24px 22px;
	display: flex;
	flex-direction: column;
	gap: 10px;
	border-top: 3px solid ${(p) => p.$accent};

	.roi-head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		margin-bottom: 4px;
	}
	.roi-kind {
		font-size: 12px;
		font-weight: 800;
		letter-spacing: 0.2em;
		text-transform: uppercase;
		color: ${(p) => p.$accent};
	}
	.roi-count {
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 12.5px;
		font-weight: 700;
		color: ${T.textSecondary};
		font-variant-numeric: tabular-nums;
	}
	.roi-row {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		padding: 8px 0;
		border-bottom: 1px dashed ${T.divider};
		font-size: 13.5px;
		color: ${T.textSecondary};

		&:last-child {
			border-bottom: none;
		}

		strong {
			font-family: 'JetBrains Mono', ui-monospace, monospace;
			font-size: 18px;
			font-weight: 800;
			color: ${T.textStrong};
			letter-spacing: -0.4px;
			font-variant-numeric: tabular-nums;
		}
	}
`

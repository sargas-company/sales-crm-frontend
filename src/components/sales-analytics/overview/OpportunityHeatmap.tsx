import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import SectionCard from '../_shared/SectionCard'
import { useGetOpportunityHeatmapQuery } from '../../../store/sales-analytics/salesAnalyticsApi'
import { useSalesFilters } from '../../../page/analytics/filters/useSalesFilters'
import SkeletonBlock from '../_shared/SkeletonBlock'
import ErrorState from '../_shared/ErrorState'
import EmptyState from '../_shared/EmptyState'
import { T } from '../_shared/tokens'
import {
	HeatmapChartWrap,
	HeatmapLegend,
	HeatmapSvg,
	Recommendations,
} from '../../../page/analytics/heatmap.styled'
import type { HeatmapDailyCell, HeatmapMetric } from '../../../store/sales-analytics/types/aggregates'
import { WEEKDAY_LABELS, partsInZone } from '../../../store/sales-analytics/utils/timezone'
import { DEFAULT_TIMEZONE } from '../../../store/sales-analytics/config'
import CellTooltip from './CellTooltip'
import MetricTabs from './MetricTabs'
import {
	CELL_GAP,
	CELL_H,
	CELL_W,
	DAILY_RIGHT_PAD,
	DATED_LEFT_PAD,
	LEFT_PAD,
	PERIOD_FRAME,
	PERIOD_INK,
	dailyCellSize,
	weekGridWidth,
} from './heatGrid'
import { heatColor, metricText, metricValue, numberColor } from './heatScale'
import { useCellTooltip } from './useCellTooltip'

const MONTH_SHORT = [
	'Jan',
	'Feb',
	'Mar',
	'Apr',
	'May',
	'Jun',
	'Jul',
	'Aug',
	'Sep',
	'Oct',
	'Nov',
	'Dec',
] as const

const parseIsoDate = (iso: string): { day: number; month: number } => {
	const parts = iso.split('-')
	return { day: parseInt(parts[2] ?? '0', 10), month: parseInt(parts[1] ?? '1', 10) }
}

const FULL_WEEKDAY_LABELS = [
	'Monday',
	'Tuesday',
	'Wednesday',
	'Thursday',
	'Friday',
	'Saturday',
	'Sunday',
] as const

const TOP_PAD = 26

interface HeatCountry {
	name: string
	count: number
}

/* ISO-2 → flag + full name. Falls back to the raw name when the
 * server stores free text that isn't a recognisable code (country
 * flags are the one approved emoji-as-data use per frontend-design
 * § Icons). "UK" is accepted as an alias for the ISO "GB". */
const REGION_NAMES =
	typeof Intl !== 'undefined' && 'DisplayNames' in Intl
		? new Intl.DisplayNames(['en'], { type: 'region' })
		: null

/* Build a reverse lookup "united states" → "US" once at module load.
 * Walks every 2-letter permutation through Intl.DisplayNames; invalid
 * codes bounce out via the try/catch. Costs a one-shot ~676 calls at
 * startup; the Map lookup afterwards is O(1). */
const NAME_TO_CODE: Map<string, string> = (() => {
	const map = new Map<string, string>()
	if (!REGION_NAMES) return map
	const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
	for (let i = 0; i < A.length; i++) {
		for (let j = 0; j < A.length; j++) {
			const code = A[i] + A[j]
			try {
				const name = REGION_NAMES.of(code)
				if (name && name !== code) {
					map.set(name.toLowerCase(), code)
				}
			} catch {
				/* invalid region code — skip */
			}
		}
	}
	/* Common aliases free-text often uses. */
	map.set('uk', 'GB')
	map.set('usa', 'US')
	map.set('u.s.', 'US')
	map.set('u.s.a.', 'US')
	map.set('america', 'US')
	map.set('united states of america', 'US')
	map.set('great britain', 'GB')
	return map
})()

const normalizeCountryCode = (raw: string): string | null => {
	const t = raw.trim()
	if (!t) return null
	const upper = t.toUpperCase()
	if (/^[A-Z]{2}$/.test(upper)) return upper === 'UK' ? 'GB' : upper
	return NAME_TO_CODE.get(t.toLowerCase()) ?? null
}

const flagEmoji = (code: string): string =>
	String.fromCodePoint(
		...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65),
	)

const prettyCountry = (name: string): { flag: string; label: string } => {
	const code = normalizeCountryCode(name)
	if (!code) return { flag: '', label: name }
	const full = REGION_NAMES?.of(code) ?? code
	return { flag: flagEmoji(code), label: full }
}

interface HeatCell {
	weekdayIndex: number
	hour: number
	total: number
	qualified: number
	hot: number
	qualifiedRate: number
	averageScore: number
	countries: HeatCountry[]
}

interface CellBox {
	x: number
	y: number
	w: number
	h: number
}

/* The number printed in a cell is the value its colour encodes. Hours
 * without posts stay blank, so "0" always means "posts came in, none
 * of them matched this metric". */
const cellNumber = (
	key: string,
	cell: HeatCell,
	metric: HeatmapMetric,
	max: number,
	box: CellBox
): JSX.Element | null => {
	if (cell.total === 0) return null
	const v = metricValue(cell, metric)
	return (
		<text
			key={key}
			className='heat-num'
			x={box.x + box.w / 2}
			y={box.y + box.h / 2}
			dy='0.35em'
			textAnchor='middle'
			fill={numberColor(v, max)}
			aria-hidden='true'
		>
			{metricText(v, metric)}
		</text>
	)
}

interface HeatRow {
	weekdayIndex: number
	label: string
}

const datedLabel = (weekdayIndex: number, day: number, month: number): string =>
	`${WEEKDAY_LABELS[weekdayIndex]} · ${String(day).padStart(2, '0')} ${MONTH_SHORT[month - 1] ?? ''}`

const WEEKDAY_ROWS: HeatRow[] = WEEKDAY_LABELS.map((label, weekdayIndex) => ({
	weekdayIndex,
	label,
}))

/* Seven days ending today, oldest first. Each weekday occurs once, so
 * its row can carry a date — otherwise, midweek, last week's Thursday
 * would sit below today and look like a day that hasn't come yet. */
const lastSevenDayRows = (timezone: string): HeatRow[] => {
	const [y, m, d] = partsInZone(new Date(), timezone).weekLabel.split('-').map(Number)
	return Array.from({ length: 7 }, (_, i) => {
		const date = new Date(Date.UTC(y, m - 1, d - 6 + i))
		const weekdayIndex = (date.getUTCDay() + 6) % 7
		return {
			weekdayIndex,
			label: datedLabel(weekdayIndex, date.getUTCDate(), date.getUTCMonth() + 1),
		}
	})
}

const HOUR_BANDS: { key: string; label: string; from: number; to: number }[] = [
	{ key: 'morning', label: 'Morning', from: 6, to: 12 },
	{ key: 'afternoon', label: 'Afternoon', from: 12, to: 18 },
	{ key: 'evening', label: 'Evening', from: 18, to: 24 },
	{ key: 'night', label: 'Night', from: 0, to: 6 },
]

const fmtHour = (h: number): string => `${String(h).padStart(2, '0')}:00`

interface Recommendation {
	key: string
	tone: 'blue' | 'purple' | 'amber'
	label: string
	primary: string
	hint: string
}

const buildRecommendations = (cells: HeatCell[]): Recommendation[] => {
	const activeCells = cells.filter((c) => c.total > 0)
	if (activeCells.length === 0) return []

	// 1. Peak slot: cell with highest qualified count (fallback to total)
	const peakCell = [...activeCells].sort((a, b) => {
		if (b.qualified !== a.qualified) return b.qualified - a.qualified
		return b.total - a.total
	})[0]

	// 2. Best weekday by qualified count
	const byWeekday = new Map<number, { qualified: number; total: number }>()
	for (const c of activeCells) {
		const cur = byWeekday.get(c.weekdayIndex) ?? { qualified: 0, total: 0 }
		byWeekday.set(c.weekdayIndex, {
			qualified: cur.qualified + c.qualified,
			total: cur.total + c.total,
		})
	}
	const bestWeekday = [...byWeekday.entries()].sort(
		(a, b) => b[1].qualified - a[1].qualified || b[1].total - a[1].total
	)[0]

	// 3. Best hour band by qualified rate (require some sample)
	const bandStats = HOUR_BANDS.map((band) => {
		let qualified = 0
		let total = 0
		for (const c of activeCells) {
			const h = c.hour
			const inBand =
				band.from <= band.to ? h >= band.from && h < band.to : h >= band.from || h < band.to
			if (inBand) {
				qualified += c.qualified
				total += c.total
			}
		}
		const rate = total > 0 ? Math.round((qualified / total) * 100) : 0
		return { ...band, qualified, total, rate }
	}).filter((b) => b.total > 0)
	const bestBand = [...bandStats].sort(
		(a, b) => b.rate - a.rate || b.qualified - a.qualified
	)[0]

	const recs: Recommendation[] = []

	if (peakCell) {
		recs.push({
			key: 'peak',
			tone: 'amber',
			label: 'Peak window',
			primary: `${FULL_WEEKDAY_LABELS[peakCell.weekdayIndex]} ${fmtHour(peakCell.hour)}–${fmtHour(
				(peakCell.hour + 1) % 24
			)}`,
			hint: `${peakCell.qualified} qualified · ${peakCell.total} total posts`,
		})
	}

	if (bestWeekday) {
		const [wd, stats] = bestWeekday
		recs.push({
			key: 'weekday',
			tone: 'blue',
			label: 'Strongest day',
			primary: `${FULL_WEEKDAY_LABELS[wd]}s`,
			hint: `${stats.qualified} qualified across ${stats.total} posts`,
		})
	}

	if (bestBand) {
		recs.push({
			key: 'band',
			tone: 'purple',
			label: 'Best time band',
			primary: `${bestBand.label} · ${fmtHour(bestBand.from)}–${
				bestBand.to === 24 ? '00:00' : fmtHour(bestBand.to)
			}`,
			hint: `${bestBand.rate}% qualification rate`,
		})
	}

	return recs
}

const OpportunityHeatmap = () => {
	const { filters } = useSalesFilters()
	const [metric, setMetric] = useState<HeatmapMetric>('qualified')
	const { hover, handleEnter, handleMove, handleLeave } = useCellTooltip<HeatCell>()
	const { data, isLoading, isError, refetch } = useGetOpportunityHeatmapQuery({
		filters,
		metric,
	})

	const todayWeekdayIndex = useMemo(
		() => partsInZone(new Date(), filters.timezone ?? DEFAULT_TIMEZONE).weekdayIndex,
		[filters.timezone]
	)
	const highlightRow = filters.dateRange === 'today' ? todayWeekdayIndex : null
	const isDailyView = filters.dateRange === '30d' && !!data?.dailyCells
	const isSevenDays = filters.dateRange === '7d'
	const weekRows = useMemo(
		() =>
			isSevenDays ? lastSevenDayRows(filters.timezone ?? DEFAULT_TIMEZONE) : WEEKDAY_ROWS,
		// `data` is a dependency so the dates roll over with a refetch after midnight.
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[isSevenDays, filters.timezone, data]
	)

	const dailyWrapRef = useRef<HTMLDivElement | null>(null)
	const [dailyWrapWidth, setDailyWrapWidth] = useState(0)
	useLayoutEffect(() => {
		const el = dailyWrapRef.current
		if (!el) return
		const measure = () => setDailyWrapWidth(el.clientWidth)
		measure()
		const ro = new ResizeObserver(measure)
		ro.observe(el)
		return () => ro.disconnect()
	}, [isDailyView])

	const recommendations = useMemo(
		() => (data ? buildRecommendations(data.cells) : []),
		[data]
	)

	const dailySvg = useMemo(() => {
		if (!data || !data.dailyCells || data.dailyCells.length === 0) return null
		const dailyMax = data.dailyMaxValue ?? 0
		const dayMap = new Map<string, HeatmapDailyCell[]>()
		for (const c of data.dailyCells) {
			const list = dayMap.get(c.date) ?? []
			list.push(c)
			dayMap.set(c.date, list)
		}
		const days = Array.from(dayMap.keys()).sort()
		const dailyLeftPad = DATED_LEFT_PAD
		const { cellW, cellH } = dailyCellSize(dailyWrapWidth)
		const width = dailyLeftPad + 24 * (cellW + CELL_GAP) + DAILY_RIGHT_PAD
		const height = TOP_PAD + days.length * (cellH + CELL_GAP) + 20
		const nodes: (JSX.Element | null)[] = []

		for (let h = 0; h < 24; h++) {
			if (h % 3 === 0) {
				nodes.push(
					<text
						key={`d-hx-${h}`}
						x={dailyLeftPad + h * (cellW + CELL_GAP) + cellW / 2}
						y={TOP_PAD - 8}
						textAnchor='middle'
						fontSize={11}
						fontWeight={600}
						fill={T.textSecondary}
					>
						{String(h).padStart(2, '0')}
					</text>
				)
			}
		}

		days.forEach((iso, rowIdx) => {
			const rowCells = dayMap.get(iso) ?? []
			const first = rowCells[0]
			if (!first) return
			const { day, month } = parseIsoDate(iso)
			const label = datedLabel(first.weekdayIndex, day, month)
			nodes.push(
				<text
					key={`d-wl-${iso}`}
					x={dailyLeftPad - 10}
					y={TOP_PAD + rowIdx * (cellH + CELL_GAP) + cellH * 0.65}
					textAnchor='end'
					fontSize={12}
					fontWeight={600}
					fill={T.textStrong}
				>
					{label}
				</text>
			)
			for (const cell of rowCells) {
				const v = metricValue(cell, metric)
				const isActive = cell.total > 0
				const x = dailyLeftPad + cell.hour * (cellW + CELL_GAP)
				const y = TOP_PAD + rowIdx * (cellH + CELL_GAP)
				nodes.push(
					<rect
						key={`d-c-${iso}-${cell.hour}`}
						className={`heat-cell ${isActive ? 'active' : ''}`}
						x={x}
						y={y}
						width={cellW}
						height={cellH}
						rx={4}
						ry={4}
						fill={heatColor(v, dailyMax)}
						tabIndex={isActive ? 0 : -1}
						role='img'
						aria-label={`${label} ${String(cell.hour).padStart(2, '0')}:00 · ${cell.total} posts, ${cell.qualified} qualified, ${cell.hot} hot, avg score ${cell.averageScore}, qualified rate ${cell.qualifiedRate}%`}
						onMouseEnter={isActive ? (e) => handleEnter(cell, e) : undefined}
						onMouseLeave={isActive ? handleLeave : undefined}
						onMouseMove={isActive ? handleMove : undefined}
					/>,
					cellNumber(`d-n-${iso}-${cell.hour}`, cell, metric, dailyMax, {
						x,
						y,
						w: cellW,
						h: cellH,
					})
				)
			}
		})
		return { nodes, width, height }
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [data, metric, dailyWrapWidth])

	const svg = useMemo(() => {
		if (!data) return null
		const leftPad = isSevenDays ? DATED_LEFT_PAD : LEFT_PAD
		const width = weekGridWidth(leftPad)
		const height = TOP_PAD + 7 * (CELL_H + CELL_GAP) + 20
		const nodes: (JSX.Element | null)[] = []

		if (highlightRow !== null) {
			nodes.push(
				<rect
					key='today-row-bg'
					x={leftPad - 6}
					y={TOP_PAD + highlightRow * (CELL_H + CELL_GAP) - 4}
					width={width - leftPad + 12}
					height={CELL_H + 8}
					{...PERIOD_FRAME}
				/>
			)
		}

		for (let h = 0; h < 24; h++) {
			if (h % 3 === 0) {
				nodes.push(
					<text
						key={`hx-${h}`}
						x={leftPad + h * (CELL_W + CELL_GAP) + CELL_W / 2}
						y={TOP_PAD - 8}
						textAnchor='middle'
						fontSize={11}
						fontWeight={600}
						fill={T.textSecondary}
					>
						{String(h).padStart(2, '0')}
					</text>
				)
			}
		}
		weekRows.forEach((row, w) => {
			const isHighlighted = row.weekdayIndex === highlightRow
			nodes.push(
				<text
					key={`wl-${w}`}
					x={leftPad - 10}
					y={TOP_PAD + w * (CELL_H + CELL_GAP) + CELL_H * 0.65}
					textAnchor='end'
					fontSize={12}
					fontWeight={isHighlighted ? 800 : 600}
					fill={isHighlighted ? PERIOD_INK : T.textStrong}
				>
					{row.label}
				</text>
			)
		})
		const rowOf = new Map(weekRows.map((row, i) => [row.weekdayIndex, i]))
		for (const cell of data.cells) {
			const v = metricValue(cell, metric)
			const isActive = cell.total > 0
			const dimmed = highlightRow !== null && cell.weekdayIndex !== highlightRow
			const x = leftPad + cell.hour * (CELL_W + CELL_GAP)
			const y = TOP_PAD + (rowOf.get(cell.weekdayIndex) ?? 0) * (CELL_H + CELL_GAP)
			nodes.push(
				<rect
					key={`c-${cell.weekdayIndex}-${cell.hour}`}
					className={`heat-cell ${isActive ? 'active' : ''}`}
					x={x}
					y={y}
					width={CELL_W}
					height={CELL_H}
					rx={4}
					ry={4}
					fill={heatColor(v, data.maxValue)}
					opacity={dimmed ? 0.35 : 1}
					tabIndex={isActive ? 0 : -1}
					role='img'
					aria-label={`${WEEKDAY_LABELS[cell.weekdayIndex]} ${String(cell.hour).padStart(
						2,
						'0'
					)}:00 · ${cell.total} posts, ${cell.qualified} qualified, ${cell.hot} hot, avg score ${cell.averageScore}, qualified rate ${cell.qualifiedRate}%`}
					onMouseEnter={isActive ? (e) => handleEnter(cell, e) : undefined}
					onMouseLeave={isActive ? handleLeave : undefined}
					onMouseMove={isActive ? handleMove : undefined}
				/>,
				cellNumber(`n-${cell.weekdayIndex}-${cell.hour}`, cell, metric, data.maxValue, {
					x,
					y,
					w: CELL_W,
					h: CELL_H,
				})
			)
		}
		return { nodes, width, height }
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [data, metric, highlightRow, weekRows, isSevenDays])

	return (
		<SectionCard
			title='Opportunity heatmap'
			action={
				<MetricTabs metric={metric} onChange={setMetric} label='Heatmap metric' />
			}
		>
			<HeatmapChartWrap>
				{isLoading || !data ? (
					<SkeletonBlock height={220} />
				) : isError ? (
					<ErrorState onRetry={() => refetch()} />
				) : data.sampleSize === 0 ? (
					<EmptyState
						title='No posts in this period yet'
						description='The heatmap will populate as job posts arrive.'
					/>
				) : (
					<>
						{isDailyView && dailySvg ? (
							<div
								ref={dailyWrapRef}
								style={{
									maxHeight: 520,
									overflowY: 'auto',
									overflowX: 'hidden',
								}}
							>
								<HeatmapSvg
									viewBox={`0 0 ${dailySvg.width} ${dailySvg.height}`}
									preserveAspectRatio='xMinYMin meet'
									role='figure'
									aria-label='Posts by day and hour heatmap'
									style={{
										width: dailySvg.width,
										height: dailySvg.height,
										maxWidth: 'none',
									}}
								>
									{dailySvg.nodes}
								</HeatmapSvg>
							</div>
						) : (
							<HeatmapSvg
								viewBox={`0 0 ${svg!.width} ${svg!.height}`}
								role='figure'
								aria-label='Posts by weekday and hour heatmap'
							>
								{svg!.nodes}
							</HeatmapSvg>
						)}
						<HeatmapLegend aria-hidden='true'>
							<span>Low</span>
							<span className='legend-bar' />
							<span>High</span>
						</HeatmapLegend>
						{recommendations.length > 0 && (
							<Recommendations>
								<div className='rec-term'>
									<div className='rec-term-head'>
										<span className='rec-term-dots'>
											<em className='r' />
											<em className='y' />
											<em className='g' />
										</span>
										<span className='rec-term-title'>intake-advisor ~ sales</span>
									</div>
									<div className='rec-term-body'>
										<div className='rec-term-line'>
											<span className='rec-term-prompt'>$</span>
											<span className='rec-term-cmd'>intake-advisor --today</span>
										</div>
										{recommendations.map((r) => (
											<div key={r.key} className='rec-term-row'>
												<span className='rec-term-tag'>
													{r.label.toUpperCase().replace(/\s/g, '_')}
												</span>
												<span className='rec-term-arrow'>→</span>
												<span className='rec-term-val'>{r.primary}</span>
												<span className='rec-term-hint'>{r.hint}</span>
											</div>
										))}
										<div className='rec-term-line'>
											<span className='rec-term-prompt'>$</span>
											<span className='rec-term-cursor' />
										</div>
									</div>
								</div>
							</Recommendations>
						)}
					</>
				)}
			</HeatmapChartWrap>

			{hover && (
				<CellTooltip
					x={hover.x}
					y={hover.y}
					title={WEEKDAY_LABELS[hover.cell.weekdayIndex]}
					aside={`${fmtHour(hover.cell.hour)}–${fmtHour((hover.cell.hour + 1) % 24)}`}
					values={hover.cell}
				>
					{hover.cell.countries && hover.cell.countries.length > 0 && (
						<div className='ht-countries'>
							<div className='ht-countries-head'>By country</div>
							<ul className='ht-countries-list'>
								{hover.cell.countries.slice(0, 10).map((c) => {
									const { flag, label } = prettyCountry(c.name)
									return (
										<li key={c.name}>
											<span className='ht-country-name'>
												{flag && <span className='ht-country-flag'>{flag}</span>}
												{label}
											</span>
											<span className='ht-country-count'>{c.count}</span>
										</li>
									)
								})}
								{hover.cell.countries.length > 10 && (
									<li className='ht-country-more'>
										+{hover.cell.countries.length - 10} more
									</li>
								)}
							</ul>
						</div>
					)}
				</CellTooltip>
			)}
		</SectionCard>
	)
}

export default OpportunityHeatmap

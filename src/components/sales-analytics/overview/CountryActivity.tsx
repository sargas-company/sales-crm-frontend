import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { T } from '../_shared/tokens'
import SectionCard from '../_shared/SectionCard'
import SkeletonBlock from '../_shared/SkeletonBlock'
import ErrorState from '../_shared/ErrorState'
import EmptyState from '../_shared/EmptyState'
import { useGetCountryActivityQuery } from '../../../store/sales-analytics/salesAnalyticsApi'
import { useSalesFilters } from '../../../page/analytics/filters/useSalesFilters'
import { HeatmapChartWrap, HeatmapLegend, HeatmapSvg } from '../../../page/analytics/heatmap.styled'
import { CountryBoard, CountryControls } from '../../../page/analytics/countryActivity.styled'
import type { SalesDateRangeKey } from '../../../store/sales-analytics/types/filters'
import type {
	CountryActivityRow,
	HeatmapMetric,
	HeatmapMetricValues,
} from '../../../store/sales-analytics/types/aggregates'
import { countryDisplayName, flagEmoji, locationIso2 } from '../../../utils/location'
import MetricTabs from './MetricTabs'
import TapeTabs from './TapeTabs'
import {
	CELL_GAP,
	CELL_H,
	CELL_W,
	DATED_LEFT_PAD,
	LEFT_PAD,
	PERIOD_FRAME,
	PERIOD_INK,
	dailyCellSize,
	weekGridWidth,
} from './heatGrid'
import { heatColor, metricText, metricValue, numberColor } from './heatScale'

interface Tally {
	total: number
	qualified: number
	hot: number
	scoreSum: number
	scored: number
}

interface Country {
	key: string
	name: string
	flag: string
	sum: Tally
	days: Map<string, Tally>
}

const UNKNOWN = 'Unknown'

type CountryLimit = '10' | '20' | '30' | 'all'
const LIMIT_OPTIONS: { key: CountryLimit; label: string }[] = [
	{ key: '10', label: 'Top 10' },
	{ key: '20', label: 'Top 20' },
	{ key: '30', label: 'Top 30' },
	{ key: 'all', label: 'All' },
]

/* Drawing units, multiplied by the scale like the cells themselves. */
const HEAD_H = 56
const SIDE_PAD = 6
const BOTTOM_PAD = 6
/* Extra room before a Monday, so the days read as weeks. */
const WEEK_GAP = 8
/* The date on top and the number in a cell share one size. */
const NUMBER_FONT = 12

/** Live width of an element; attach the returned setter as its ref. */
const useWidth = () => {
	const [el, setEl] = useState<HTMLElement | null>(null)
	const [width, setWidth] = useState(0)
	useLayoutEffect(() => {
		if (!el) return
		const measure = () => setWidth(el.offsetWidth)
		measure()
		const ro = new ResizeObserver(measure)
		ro.observe(el)
		return () => ro.disconnect()
	}, [el])
	return [setEl, width] as const
}

/* The cell the heatmap above shows for the same period and card width.
 * Its week grid is an SVG scaled to the card, its 30-day grid is 1:1. */
const cellFor = (range: SalesDateRangeKey, width: number) => {
	if (range === '30d') return { ...dailyCellSize(width), scale: 1 }
	const leftPad = range === '7d' ? DATED_LEFT_PAD : LEFT_PAD
	return { cellW: CELL_W, cellH: CELL_H, scale: width / weekGridWidth(leftPad) }
}

const daysAfter = (iso: string, count: number): string[] =>
	Array.from({ length: count }, (_, i) => {
		const date = new Date(`${iso}T00:00:00Z`)
		date.setUTCDate(date.getUTCDate() + i + 1)
		return date.toISOString().slice(0, 10)
	})

const emptyTally = (): Tally => ({ total: 0, qualified: 0, hot: 0, scoreSum: 0, scored: 0 })

const addTo = (tally: Tally, row: CountryActivityRow) => {
	tally.total += row.total
	tally.qualified += row.qualified
	tally.hot += row.hot
	tally.scoreSum += row.scoreSum
	tally.scored += row.scored
}

const toValues = (t: Tally): HeatmapMetricValues => ({
	total: t.total,
	qualified: t.qualified,
	hot: t.hot,
	qualifiedRate: t.total > 0 ? Math.round((t.qualified / t.total) * 100) : 0,
	averageScore: t.scored > 0 ? Math.round(t.scoreSum / t.scored) : 0,
})

/* "US", "USA" and "United States" end up in one row. */
const groupByCountry = (rows: CountryActivityRow[]): Country[] => {
	const byKey = new Map<string, Country>()
	for (const row of rows) {
		const iso2 = locationIso2(row.country)
		const name = (iso2 && countryDisplayName(iso2)) || row.country || UNKNOWN
		const key = iso2 ?? name.toLowerCase()
		let country = byKey.get(key)
		if (!country) {
			country = { key, name, flag: flagEmoji(iso2), sum: emptyTally(), days: new Map() }
			byKey.set(key, country)
		}
		const day = country.days.get(row.date) ?? emptyTally()
		addTo(day, row)
		country.days.set(row.date, day)
		addTo(country.sum, row)
	}
	return [...byKey.values()]
}

/* Most active first. The two ratio metrics keep the order by posts:
 * sorted by ratio, a country with a single good post would lead. */
const sortByActivity = (countries: Country[], metric: HeatmapMetric): Country[] => {
	const weight = (c: Country) =>
		metric === 'qualified' ? c.sum.qualified : metric === 'hot' ? c.sum.hot : c.sum.total
	return [...countries].sort(
		(a, b) =>
			Number(a.name === UNKNOWN) - Number(b.name === UNKNOWN) ||
			weight(b) - weight(a) ||
			b.sum.total - a.sum.total ||
			a.name.localeCompare(b.name)
	)
}

const isMonday = (iso: string): boolean => new Date(`${iso}T00:00:00Z`).getUTCDay() === 1

const dayParts = (iso: string) => {
	const date = new Date(`${iso}T00:00:00Z`)
	const part = (options: Intl.DateTimeFormatOptions) =>
		date.toLocaleDateString('en-US', { ...options, timeZone: 'UTC' })
	return {
		weekday: part({ weekday: 'short' }),
		day: iso.slice(8),
		month: part({ month: 'short' }),
	}
}

const CountryActivity = () => {
	const { filters } = useSalesFilters()
	const [metric, setMetric] = useState<HeatmapMetric>('all')
	const [limit, setLimit] = useState<CountryLimit>('10')
	const { data, isError, refetch } = useGetCountryActivityQuery(filters)

	const countries = useMemo(() => groupByCountry(data?.rows ?? []), [data])

	const [wrapRef, width] = useWidth()
	const [namesRef, namesWidth] = useWidth()
	const scrollRef = useRef<HTMLDivElement | null>(null)
	const fromEnd = useRef(0)

	const board = useMemo(() => {
		if (!data || width === 0) return null
		const { cellW: heatW, cellH, scale } = cellFor(filters.dateRange, width)
		// An average day, its share of the gap between weeks included.
		const heatStep = heatW + CELL_GAP + WEEK_GAP / 7
		const stepY = cellH + CELL_GAP
		const period = data.dates.length

		// Names take only their own width and the days take all the rest. Whole
		// columns rarely fit exactly, so each cell absorbs its share of the
		// difference: about a pixel, instead of an empty strip on one side.
		const free = (width - namesWidth) / scale
		const scrolls = period * heatStep > free - SIDE_PAD
		// The frame needs the wider margin. A scrolling table has no frame, and
		// one gap keeps the day before the visible ones fully out of sight.
		const sidePad = scrolls ? CELL_GAP : SIDE_PAD
		const visible = Math.max(1, Math.round((free - sidePad) / heatStep))
		const columns = Math.max(period, visible)
		const dates = [...data.dates, ...daysAfter(data.dates[period - 1], columns - period)]
		const framed = columns > period

		// The gap goes between two columns, so a leading Monday has none.
		const inView = scrolls ? dates.slice(-visible) : dates
		const gapsInView = inView.slice(1).filter(isMonday).length * WEEK_GAP
		const stepX = (free - sidePad - gapsInView) / inView.length
		const cellW = stepX - CELL_GAP
		let weekGaps = 0
		const xs = dates.map((date, col) => {
			if (col > 0 && isMonday(date)) weekGaps += WEEK_GAP
			return sidePad + col * stepX + weekGaps
		})

		const sorted = sortByActivity(countries, metric)
		const shown = limit === 'all' ? sorted : sorted.slice(0, Number(limit))
		const rows = shown.map((country) => ({
			country,
			cells: dates.map((date) => {
				const tally = country.days.get(date)
				return tally ? toValues(tally) : null
			}),
		}))
		const max = Math.max(
			0,
			...rows.flatMap((r) => r.cells.map((c) => (c ? metricValue(c, metric) : 0)))
		)

		const svgW = xs[columns - 1] + stepX
		const svgH = HEAD_H + rows.length * stepY + BOTTOM_PAD
		const nodes: (JSX.Element | null)[] = []

		if (framed) {
			const end = xs[period - 1] + cellW
			nodes.push(
				<rect
					key='period'
					x={sidePad - 4}
					y={HEAD_H - 4}
					// The right side runs inside the gap, or the next column covers it.
					width={end + Math.min(4, (xs[period] - end) / 2) - (sidePad - 4)}
					height={rows.length * stepY - CELL_GAP + 8}
					{...PERIOD_FRAME}
				/>
			)
		}

		dates.forEach((date, col) => {
			const { weekday, day, month } = dayParts(date)
			const inFrame = framed && col < period
			// Mondays are red everywhere, so the eye can split the days into weeks.
			const ink = isMonday(date) ? T.error : inFrame ? PERIOD_INK : null
			const x = xs[col] + cellW / 2
			nodes.push(
				<text
					key={`d-${date}`}
					textAnchor='middle'
					fontSize={11}
					fontWeight={600}
					fill={ink ?? T.textSecondary}
				>
					<tspan x={x} y={12}>
						{weekday}
					</tspan>
					<tspan
						x={x}
						y={28}
						fontSize={NUMBER_FONT}
						fontWeight={inFrame ? 800 : 700}
						fill={ink ?? T.textStrong}
					>
						{day}
					</tspan>
					<tspan x={x} y={42}>
						{month}
					</tspan>
				</text>
			)
		})

		rows.forEach(({ country, cells }, rowIdx) => {
			cells.forEach((cell, col) => {
				const value = cell ? metricValue(cell, metric) : 0
				const x = xs[col]
				const y = HEAD_H + rowIdx * stepY
				nodes.push(
					<rect
						key={`c-${country.key}-${dates[col]}`}
						className={`heat-cell ${cell ? 'active' : ''}`}
						x={x}
						y={y}
						width={cellW}
						height={cellH}
						rx={4}
						ry={4}
						fill={heatColor(value, max)}
						role={cell ? 'img' : undefined}
						aria-label={
							cell
								? `${country.name}, ${dates[col]}: ${cell.total} posts, ${cell.qualified} qualified, ${cell.hot} hot`
								: undefined
						}
					/>,
					cell && (
						<text
							key={`n-${country.key}-${dates[col]}`}
							className='heat-num'
							style={{ fontSize: NUMBER_FONT }}
							x={x + cellW / 2}
							y={y + cellH / 2}
							dy='0.35em'
							textAnchor='middle'
							fill={numberColor(value, max)}
							aria-hidden='true'
						>
							{metricText(value, metric)}
						</text>
					)
				)
			})
		})

		return (
			<CountryBoard
				$scale={scale}
				$scrolls={scrolls}
				$head={HEAD_H}
				$row={cellH}
				$gap={CELL_GAP}
			>
				<div className='ca-names' ref={namesRef}>
					{rows.map(({ country }) => (
						<div key={country.key} className='ca-country' title={country.name}>
							<span className='ca-flag' aria-hidden='true'>
								{country.flag}
							</span>
							<span className='ca-name'>{country.name}</span>
						</div>
					))}
				</div>
				<div
					className='ca-days'
					ref={scrollRef}
					onScroll={({ currentTarget: el }) => {
						fromEnd.current = el.scrollWidth - el.clientWidth - el.scrollLeft
					}}
				>
					<HeatmapSvg
						viewBox={`0 0 ${svgW} ${svgH}`}
						role='figure'
						aria-label='Posts by country and day'
						style={{
							width: svgW * scale,
							height: svgH * scale,
							maxWidth: 'none',
							display: 'block',
						}}
					>
						{nodes}
					</HeatmapSvg>
				</div>
			</CountryBoard>
		)
	}, [data, countries, metric, limit, width, namesRef, namesWidth, filters.dateRange])

	// Thirty full-size days are wider than the card: a new period opens at
	// today, not at the oldest day. Anything else that changes the layout,
	// such as a longer country name appearing, keeps the days in view.
	const period = data ? `${data.dates.length}:${data.dates[data.dates.length - 1]}` : ''
	useLayoutEffect(() => {
		fromEnd.current = 0
	}, [period])
	useLayoutEffect(() => {
		const el = scrollRef.current
		if (el) el.scrollLeft = el.scrollWidth - el.clientWidth - fromEnd.current
	}, [period, width, namesWidth])

	return (
		<SectionCard
			title='Country activity'
			action={
				<CountryControls>
					<TapeTabs<CountryLimit>
						options={LIMIT_OPTIONS}
						value={limit}
						onChange={setLimit}
						label='Number of countries'
					/>
					<MetricTabs metric={metric} onChange={setMetric} label='Country activity metric' />
				</CountryControls>
			}
		>
			<HeatmapChartWrap ref={wrapRef}>
				{isError ? (
					<ErrorState onRetry={() => refetch()} />
				) : !data ? (
					<SkeletonBlock height={220} />
				) : countries.length === 0 ? (
					<EmptyState
						title='No posts in this period yet'
						description='Countries will appear as job posts arrive.'
					/>
				) : (
					<>
						{board}
						<HeatmapLegend aria-hidden='true'>
							<span>Low</span>
							<span className='legend-bar' />
							<span>High</span>
						</HeatmapLegend>
					</>
				)}
			</HeatmapChartWrap>
		</SectionCard>
	)
}

export default CountryActivity

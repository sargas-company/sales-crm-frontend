import { T } from '../_shared/tokens'
import type {
	HeatmapMetric,
	HeatmapMetricValues,
} from '../../../store/sales-analytics/types/aggregates'

/* Colour scale and metric rules shared by the heatmap and the country
 * table, so equal values look equal in both. */

export const METRIC_OPTIONS: { key: HeatmapMetric; label: string }[] = [
	{ key: 'all', label: 'All' },
	{ key: 'qualified', label: 'Qualified 50+' },
	{ key: 'hot', label: 'Hot 75+' },
	{ key: 'qualifiedRate', label: 'Qual. rate' },
	{ key: 'averageScore', label: 'Avg score' },
]

export const metricValue = (cell: HeatmapMetricValues, metric: HeatmapMetric): number =>
	metric === 'all' ? cell.total : cell[metric]

export const metricText = (value: number, metric: HeatmapMetric): string =>
	metric === 'qualifiedRate' ? `${value}%` : String(value)

type Rgb = [number, number, number]
const HEAT_START: Rgb = [224, 242, 254]
const HEAT_END: Rgb = [3, 105, 161]

const heatRgb = (v: number, max: number): Rgb | null => {
	if (max <= 0 || v <= 0) return null
	const t = Math.min(1, v / max)
	return HEAT_START.map((from, i) => Math.round(from + (HEAT_END[i] - from) * t)) as Rgb
}

export const heatColor = (v: number, max: number): string => {
	const rgb = heatRgb(v, max)
	return rgb ? `rgb(${rgb.join(', ')})` : T.subtleBg
}

const NUMBER_DARK = '#04202f'
const NUMBER_LIGHT = '#ffffff'

/* Whichever ink reads better on the cell. 0.21 is the background
 * luminance where white and NUMBER_DARK have equal contrast. */
export const numberColor = (v: number, max: number): string => {
	const rgb = heatRgb(v, max)
	if (!rgb) return T.textSecondary
	const [r, g, b] = rgb.map((c) => {
		const s = c / 255
		return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
	})
	return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.21 ? NUMBER_DARK : NUMBER_LIGHT
}

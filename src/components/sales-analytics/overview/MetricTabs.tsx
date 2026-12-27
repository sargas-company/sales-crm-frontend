import { useLayoutEffect, useRef, useState } from 'react'
import { MetricSwitcher, MetricTapeIndicator } from '../../../page/analytics/heatmap.styled'
import type { HeatmapMetric } from '../../../store/sales-analytics/types/aggregates'
import { METRIC_OPTIONS } from './heatScale'

interface Props {
	metric: HeatmapMetric
	onChange: (metric: HeatmapMetric) => void
	label: string
}

const MetricTabs = ({ metric, onChange, label }: Props) => {
	// Sliding tape-indicator — mirrors the main SalesFiltersBar
	// behaviour so the filters share the same spring-ease motion.
	const ref = useRef<HTMLDivElement | null>(null)
	const [ind, setInd] = useState({ left: 0, width: 0, opacity: 0 })
	useLayoutEffect(() => {
		const el = ref.current?.querySelector<HTMLButtonElement>('[data-active="true"]')
		if (el) setInd({ left: el.offsetLeft, width: el.offsetWidth, opacity: 1 })
	}, [metric])

	return (
		<MetricSwitcher ref={ref} role='tablist' aria-label={label}>
			<MetricTapeIndicator
				style={{
					transform: `translateX(${ind.left}px) rotate(-1.2deg)`,
					width: `${ind.width}px`,
					opacity: ind.opacity,
				}}
			/>
			{METRIC_OPTIONS.map((opt) => (
				<button
					key={opt.key}
					type='button'
					role='tab'
					data-active={metric === opt.key || undefined}
					aria-selected={metric === opt.key}
					className={metric === opt.key ? 'active' : ''}
					onClick={() => onChange(opt.key)}
				>
					{opt.label}
				</button>
			))}
		</MetricSwitcher>
	)
}

export default MetricTabs

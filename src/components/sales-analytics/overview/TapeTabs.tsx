import { useLayoutEffect, useRef, useState } from 'react'
import { MetricSwitcher, MetricTapeIndicator } from '../../../page/analytics/heatmap.styled'

interface Props<TKey extends string> {
	options: readonly { key: TKey; label: string }[]
	value: TKey
	onChange: (key: TKey) => void
	label: string
}

const TapeTabs = <TKey extends string>({ options, value, onChange, label }: Props<TKey>) => {
	// Sliding tape-indicator — mirrors the main SalesFiltersBar
	// behaviour so the filters share the same spring-ease motion.
	const ref = useRef<HTMLDivElement | null>(null)
	const [ind, setInd] = useState({ left: 0, width: 0, opacity: 0 })
	useLayoutEffect(() => {
		const el = ref.current?.querySelector<HTMLButtonElement>('[data-active="true"]')
		if (el) setInd({ left: el.offsetLeft, width: el.offsetWidth, opacity: 1 })
	}, [value])

	return (
		<MetricSwitcher ref={ref} role='tablist' aria-label={label}>
			<MetricTapeIndicator
				style={{
					transform: `translateX(${ind.left}px) rotate(-1.2deg)`,
					width: `${ind.width}px`,
					opacity: ind.opacity,
				}}
			/>
			{options.map((opt) => (
				<button
					key={opt.key}
					type='button'
					role='tab'
					data-active={value === opt.key || undefined}
					aria-selected={value === opt.key}
					className={value === opt.key ? 'active' : ''}
					onClick={() => onChange(opt.key)}
				>
					{opt.label}
				</button>
			))}
		</MetricSwitcher>
	)
}

export default TapeTabs

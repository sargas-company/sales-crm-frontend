import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { HeatmapTooltip } from '../../../page/analytics/heatmap.styled'
import type { HeatmapMetricValues } from '../../../store/sales-analytics/types/aggregates'

const TOOLTIP_W = 240

interface Props {
	x: number
	y: number
	title: ReactNode
	aside: ReactNode
	values: HeatmapMetricValues
	children?: ReactNode
}

const CellTooltip = ({ x, y, title, aside, values, children }: Props) => {
	const flipX = x > window.innerWidth - TOOLTIP_W
	return createPortal(
		<HeatmapTooltip
			style={{
				left: flipX ? undefined : x + 14,
				right: flipX ? window.innerWidth - x + 14 : undefined,
				top: y + 14,
			}}
			role='tooltip'
		>
			<div className='ht-head'>
				<span className='ht-day'>{title}</span>
				<span className='ht-hours'>{aside}</span>
			</div>
			<div className='ht-total'>
				<span className='ht-total-num'>{values.total}</span>
				<span className='ht-total-label'>posts</span>
			</div>
			<div className='ht-grid'>
				<div className='ht-item'>
					<span className='ht-item-label'>Qualified 50+</span>
					<span className='ht-item-value'>{values.qualified}</span>
				</div>
				<div className='ht-item'>
					<span className='ht-item-label'>Hot 75+</span>
					<span className='ht-item-value'>{values.hot}</span>
				</div>
				<div className='ht-item'>
					<span className='ht-item-label'>Qual. rate</span>
					<span className='ht-item-value'>{values.qualifiedRate}%</span>
				</div>
				<div className='ht-item'>
					<span className='ht-item-label'>Avg score</span>
					<span className='ht-item-value'>{values.averageScore}</span>
				</div>
			</div>
			{children}
		</HeatmapTooltip>,
		document.body
	)
}

export default CellTooltip

import type { HeatmapMetric } from '../../../store/sales-analytics/types/aggregates'
import TapeTabs from './TapeTabs'
import { METRIC_OPTIONS } from './heatScale'

interface Props {
	metric: HeatmapMetric
	onChange: (metric: HeatmapMetric) => void
	label: string
}

const MetricTabs = ({ metric, onChange, label }: Props) => (
	<TapeTabs options={METRIC_OPTIONS} value={metric} onChange={onChange} label={label} />
)

export default MetricTabs

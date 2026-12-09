import { ProposalStatus } from '../../../store/proposals/types/definition'
import { Chip } from '../../../ui'

const statusColor: Record<ProposalStatus, string> = {
	Draft: 'warning',
	Sent: 'info',
	Viewed: '#9155FD',
	Replied: 'success',
	Suspended: '#ED6C02',
	Closed: '#64748B',
	Won: '#0F9D58',
	Lost: '#B00020',
}

const ProposalListItemStatus = ({ itemStatus }: { itemStatus: ProposalStatus }) => (
	<Chip
		label={itemStatus}
		skin='light'
		size='small'
		color={statusColor[itemStatus]}
		styles={{ color: '#000000' }}
	/>
)

export default ProposalListItemStatus

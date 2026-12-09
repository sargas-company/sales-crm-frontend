import { ProposalStatus } from '../../../store/proposals/types/definition'
import { Chip } from '../../../ui'

const statusColor: Record<ProposalStatus, string> = {
	Draft: 'warning',
	Sent: 'info',
	Viewed: '#9155FD',
	Replied: 'success',
	// Non-terminal "stuck" state — amber keeps it visually "warm but off".
	Suspended: '#ED6C02',
	// Terminal neutral — job closed by client.
	Closed: '#64748B',
	// Terminal positive — became a paying client.
	Won: '#0F9D58',
	// Terminal negative — proposal is dead.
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

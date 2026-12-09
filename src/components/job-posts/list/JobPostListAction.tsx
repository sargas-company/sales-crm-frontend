import { Link } from 'react-router-dom'
import Box from '../../box/Box'
import { IconButton } from '../../../ui'
import { DeleteOutline, RocketLaunchOutlined, VisibilityOutlined } from '@mui/icons-material'
import { Tooltip } from '@mui/material'

interface Props {
	jobPostId: string
	proposalId?: string | null
	onDelete: (id: string) => void
	onCreateProposal?: (id: string) => void
}

const JobPostListAction = ({ jobPostId, proposalId, onDelete, onCreateProposal }: Props) => (
	<Box display='flex'>
		<Tooltip title='Open job post'>
			<Link to={`/job-posts/preview/${jobPostId}`}>
				<IconButton varient='text' size={30} fontSize={21} contentOpacity={5}>
					<VisibilityOutlined />
				</IconButton>
			</Link>
		</Tooltip>
		{proposalId ? (
			<Tooltip title='View proposal'>
				<Link to={`/proposal/preview/${proposalId}`}>
					<IconButton varient='text' size={30} fontSize={21} contentOpacity={5}>
						<RocketLaunchOutlined />
					</IconButton>
				</Link>
			</Tooltip>
		) : onCreateProposal ? (
			<Tooltip title='Create proposal'>
				<IconButton
					varient='text'
					size={30}
					fontSize={21}
					contentOpacity={5}
					onClick={() => onCreateProposal(jobPostId)}
				>
					<RocketLaunchOutlined />
				</IconButton>
			</Tooltip>
		) : null}
		<Tooltip title='Delete'>
			<IconButton
				varient='text'
				size={30}
				fontSize={21}
				contentOpacity={5}
				onClick={() => onDelete(jobPostId)}
			>
				<DeleteOutline />
			</IconButton>
		</Tooltip>
	</Box>
)

export default JobPostListAction

import { Routes, Route, Navigate } from 'react-router-dom'
import PageNotFound from '../404/PageNotFound'
import ProposalList from './list/ProposalList.page'
import ProposalPreview from './preview/ProposalPreview'
import ConnectsCalculator from './calculator/ConnectsCalculator.page'
const Proposal = () => {
	return (
		<Routes>
			<Route path='/' element={<Navigate to='list' replace />} />
			<Route path='/list' element={<ProposalList />} />
			<Route path='/list/' element={<ProposalList />} />
			<Route path='/preview/:id' element={<ProposalPreview />} />
			<Route path='/calculator' element={<ConnectsCalculator />} />
			<Route path='/calculator/' element={<ConnectsCalculator />} />
			<Route path='*' element={<PageNotFound />} />
		</Routes>
	)
}
export default Proposal

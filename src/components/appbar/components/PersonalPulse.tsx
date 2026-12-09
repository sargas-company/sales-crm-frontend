import { useMemo } from 'react'
import { skipToken } from '@reduxjs/toolkit/query'
import styled from 'styled-components'
import {
	BoltRounded,
	LocalFireDepartmentRounded,
	ReplayRounded,
} from '@mui/icons-material'

import { useGetMeQuery } from '../../../store/auth/authApi'
import { useGetProposalAnalyticsQuery } from '../../../store/proposals/proposalsApi'

const DAILY_MIN = 3
const BIDS_PER_REPLY = 16

const PersonalPulse = () => {
	const { data: me } = useGetMeQuery()
	const { from, to } = useMemo(() => {
		const toD = new Date()
		const fromD = new Date(toD)
		fromD.setDate(fromD.getDate() - 30)
		return { from: fromD.toISOString(), to: toD.toISOString() }
	}, [])

	const canView = me?.permissions?.includes('proposals:view') ?? false

	const { data } = useGetProposalAnalyticsQuery(
		me?.id && canView ? { from, to, userId: me.id } : skipToken,
	)

	if (!canView) return null

	const daily = data?.personal.dailyBidCounts ?? []
	const todayIso = new Date().toISOString().slice(0, 10)
	const todayCount = daily.find((r) => r.date === todayIso)?.count ?? 0

	const streak = (() => {
		const byDate = new Map(daily.map((r) => [r.date, r.count]))
		let count = 0
		const cursor = new Date()
		for (let i = 0; i < 365; i++) {
			const iso = cursor.toISOString().slice(0, 10)
			const n = byDate.get(iso) ?? 0
			if (n >= DAILY_MIN) count += 1
			else if (i === 0) {
				// today grace period
			} else break
			cursor.setDate(cursor.getDate() - 1)
		}
		return count
	})()

	const bidsSinceReply = data?.personal.bidsSinceLastReply ?? 0
	const metToday = todayCount >= DAILY_MIN
	const loading = !data

	return (
		<Wrap aria-label='Proposals cadence snapshot'>
			<Stats>
				<Stat $tone={loading ? 'muted' : metToday ? 'ok' : 'warn'}>
					<BoltRounded sx={{ fontSize: 22 }} />
					<Val>
						{loading ? '—' : todayCount}
						<Unit>/{DAILY_MIN}</Unit>
					</Val>
					<Lbl>today</Lbl>
				</Stat>
				<Stat $tone={loading ? 'muted' : streak > 0 ? 'ok' : 'muted'}>
					<LocalFireDepartmentRounded sx={{ fontSize: 22 }} />
					<Val>{loading ? '—' : streak}</Val>
					<Lbl>streak</Lbl>
				</Stat>
				<Stat $tone={loading ? 'muted' : bidsSinceReply >= BIDS_PER_REPLY ? 'warn' : 'muted'}>
					<ReplayRounded sx={{ fontSize: 22 }} />
					<Val>
						{loading ? '—' : bidsSinceReply}
						<Unit>/{BIDS_PER_REPLY}</Unit>
					</Val>
					<Lbl>reply</Lbl>
				</Stat>
			</Stats>
			<BlockLbl>proposals</BlockLbl>
		</Wrap>
	)
}

export default PersonalPulse

const Wrap = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 14px;
	padding: 6px 4px;
	@media (max-width: 899px) {
		display: none;
	}
`

const Stats = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 22px;
`

const Stat = styled.div<{ $tone: 'ok' | 'warn' | 'muted' }>`
	display: inline-flex;
	align-items: center;
	gap: 6px;
	color: ${({ $tone }) =>
		$tone === 'ok'
			? 'rgb(3, 105, 161)'
			: $tone === 'warn'
				? 'rgb(190, 18, 60)'
				: 'rgba(15, 23, 42, 0.5)'};
	svg {
		color: #e85d2f;
	}
`

const BlockLbl = styled.span`
	font-size: 11px;
	font-weight: 800;
	letter-spacing: 0.18em;
	text-transform: uppercase;
	color: rgba(15, 23, 42, 0.45);
	padding-left: 12px;
	border-left: 1px solid rgba(15, 23, 42, 0.1);
`

const Val = styled.span`
	font-size: 19px;
	font-weight: 650;
	line-height: 1;
	color: rgb(15, 23, 42);
	font-variant-numeric: tabular-nums;
	letter-spacing: -0.01em;
`

const Unit = styled.span`
	font-size: 13px;
	font-weight: 500;
	color: rgba(15, 23, 42, 0.4);
	margin-left: 2px;
`

const Lbl = styled.span`
	font-size: 10px;
	font-weight: 700;
	letter-spacing: 0.14em;
	text-transform: uppercase;
	color: rgba(15, 23, 42, 0.45);
	margin-left: 2px;
`


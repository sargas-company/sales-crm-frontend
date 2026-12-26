import styled, { keyframes } from 'styled-components'

import { T } from '../../components/sales-analytics/_shared/tokens'
import { STATUS_META } from './statusMeta'

const ROWS = 3
const CELLS = 4
const FILLS = [
	STATUS_META.received,
	STATUS_META.in_transit,
	STATUS_META.received,
	STATUS_META.planned_invoice,
	STATUS_META.expected_later,
]

const EmptyMonth = ({ monthLabel }: { monthLabel: string }) => (
	<Wrap>
		<Sheet aria-hidden='true'>
			{Array.from({ length: ROWS }, (_, row) => (
				<Line key={row}>
					<Name $width={[84, 64, 74][row]} />
					{Array.from({ length: CELLS }, (_, cell) => {
						const index = row * CELLS + cell
						return (
							<Slot key={cell}>
								<Fill $color={FILLS[index % FILLS.length].color} $delay={index * 220} />
							</Slot>
						)
					})}
				</Line>
			))}
		</Sheet>
		<Title>No projects in {monthLabel} yet</Title>
		<Sub>Use Add project to pick the ones you’re tracking this month.</Sub>
	</Wrap>
)

export default EmptyMonth

const rise = keyframes`
	from { opacity: 0; transform: translateY(8px); }
	to   { opacity: 1; transform: translateY(0); }
`

const land = keyframes`
	0%, 4%    { opacity: 0; transform: translateY(-10px) scale(0.7); }
	12%, 68%  { opacity: 1; transform: translateY(0) scale(1); }
	80%, 100% { opacity: 0; transform: translateY(0) scale(1); }
`

/* Spans the grid but stays centred in the visible part of it when the
 * week columns scroll sideways (100cqw = the scroller's own width). */
const Wrap = styled.div`
	grid-column: 1 / -1;
	justify-self: start;
	position: sticky;
	left: 0;
	width: 100cqw;
	box-sizing: border-box;
	display: flex;
	flex-direction: column;
	align-items: center;
	padding: 52px 24px 56px;
	text-align: center;
	animation: ${rise} 320ms cubic-bezier(0.22, 1, 0.36, 1) both;

	@media (prefers-reduced-motion: reduce) {
		animation: none;
	}
`

const Sheet = styled.div`
	display: flex;
	flex-direction: column;
	gap: 10px;
	margin-bottom: 24px;
`

const Line = styled.div`
	display: grid;
	grid-template-columns: 96px repeat(${CELLS}, 52px);
	align-items: center;
	gap: 10px;
`

const Name = styled.span<{ $width: number }>`
	width: ${(p) => p.$width}px;
	height: 8px;
	border-radius: 999px;
	background: rgba(15, 23, 42, 0.1);
`

const Slot = styled.span`
	position: relative;
	height: 26px;
	border-radius: 8px;
	border: 1.5px dashed rgba(15, 23, 42, 0.14);
`

const Fill = styled.span<{ $color: string; $delay: number }>`
	position: absolute;
	inset: -1.5px;
	border-radius: 8px;
	background: ${(p) => p.$color};
	opacity: 0;
	animation: ${land} 5.6s cubic-bezier(0.22, 1, 0.36, 1) ${(p) => p.$delay}ms infinite;

	@media (prefers-reduced-motion: reduce) {
		animation: none;
	}
`

const Title = styled.p`
	margin: 0;
	font-family: 'Bricolage Grotesque', 'Inter', system-ui, sans-serif;
	font-size: 18px;
	font-weight: 700;
	letter-spacing: -0.4px;
	color: ${T.textStrong};
`

const Sub = styled.p`
	margin: 6px 0 0;
	font-size: 13px;
	line-height: 1.5;
	color: ${T.textSecondary};
`

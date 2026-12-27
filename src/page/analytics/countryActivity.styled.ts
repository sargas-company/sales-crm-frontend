import styled from 'styled-components'
import { T } from '../../components/sales-analytics/_shared/tokens'

/* Two switchers side by side; stacked when the card is too narrow. */
export const CountryControls = styled('div')`
	display: flex;
	align-items: center;
	gap: 12px;

	@media (max-width: 1240px) {
		flex-direction: column;
		align-items: flex-end;
		gap: 8px;
	}
`

interface BoardProps {
	$scale: number
	$scrolls: boolean
	$head: number
	$row: number
	$gap: number
}

/* Country names stay put on the left; the days are an SVG next to them
 * that scrolls sideways when it is wider than the card. Every size is in
 * the SVG's drawing units times the scale, so names and rows line up. */
export const CountryBoard = styled('div')<BoardProps>`
	display: flex;

	.ca-names {
		flex: 0 0 auto;
		padding-top: ${(p) => p.$head * p.$scale}px;
	}
	.ca-country {
		display: flex;
		align-items: center;
		gap: ${(p) => 5 * p.$scale}px;
		height: ${(p) => p.$row * p.$scale}px;
		margin-bottom: ${(p) => p.$gap * p.$scale}px;
		padding-right: ${(p) => 6 * p.$scale}px;
		font-size: ${(p) => 11.5 * p.$scale}px;
		font-weight: 500;
		color: ${T.textSecondary};
	}
	.ca-flag {
		flex: 0 0 ${(p) => 20 * p.$scale}px;
		font-size: ${(p) => 17 * p.$scale}px;
		line-height: 1;
	}
	.ca-name {
		max-width: ${(p) => 160 * p.$scale}px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.ca-days {
		flex: 1 1 0;
		min-width: 0;
		overflow-x: ${(p) => (p.$scrolls ? 'auto' : 'hidden')};
		overflow-y: hidden;
	}
`

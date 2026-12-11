import styled, { keyframes } from 'styled-components'

interface WidgetsSwitchProps {
	checked: boolean
	onToggle: () => void
	title?: string
	subtitle?: string
	ariaLabel?: string
}

const WidgetsSwitch = ({
	checked,
	onToggle,
	title = 'Widgets',
	subtitle = 'Dashboard snapshots',
	ariaLabel,
}: WidgetsSwitchProps) => (
	<Row
		type='button'
		role='switch'
		aria-checked={checked}
		aria-label={ariaLabel ?? `Toggle ${title}`}
		onClick={onToggle}
		className={checked ? 'is-on' : ''}
	>
		<Labels>
			<Title>{title}</Title>
			<Subtitle>{subtitle}</Subtitle>
		</Labels>
		<Pill>
			<MarkLeft aria-hidden='true'>|</MarkLeft>
			<MarkRight aria-hidden='true'>0</MarkRight>
			<Knob>
				<KnobInner />
			</Knob>
		</Pill>
	</Row>
)

export default WidgetsSwitch

const nudge = keyframes`
	0%   { transform: translateX(0); }
	40%  { transform: translateX(1.6px); }
	70%  { transform: translateX(-0.8px); }
	100% { transform: translateX(0); }
`

const Row = styled.button`
	display: inline-flex;
	align-items: center;
	gap: 14px;
	padding: 6px 10px 6px 12px;
	border: 0;
	background: transparent;
	cursor: pointer;
	border-radius: 14px;
	color: inherit;
	text-align: left;
`

const Labels = styled.span`
	display: inline-flex;
	flex-direction: column;
	gap: 2px;
	line-height: 1.15;
	white-space: nowrap;
`

const Title = styled.span`
	font-size: 14px;
	font-weight: 700;
	color: #0f172a;
	letter-spacing: -0.01em;
`

const Subtitle = styled.span`
	font-size: 11.5px;
	font-weight: 500;
	color: rgba(15, 23, 42, 0.55);
`

const Pill = styled.span`
	position: relative;
	display: inline-block;
	width: 48px;
	height: 26px;
	border-radius: 999px;
	background: rgba(15, 23, 42, 0.88);
	flex-shrink: 0;
	transition: background 240ms cubic-bezier(0.22, 1, 0.36, 1);

	.is-on & {
		background: #e85d2f;
	}
`

const Mark = styled.span`
	position: absolute;
	top: 50%;
	transform: translateY(-50%);
	font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
	font-size: 11px;
	font-weight: 800;
	line-height: 1;
	color: rgba(255, 255, 255, 0.82);
	z-index: 0;
	pointer-events: none;
`

const MarkLeft = styled(Mark)`
	left: 9px;
`

const MarkRight = styled(Mark)`
	right: 9px;
`

const Knob = styled.span`
	position: absolute;
	top: 3px;
	left: 3px;
	width: 20px;
	height: 20px;
	border-radius: 50%;
	background: #ffffff;
	box-shadow:
		0 1.5px 4px rgba(0, 0, 0, 0.22),
		0 0 0 0.5px rgba(0, 0, 0, 0.04);
	display: inline-flex;
	align-items: center;
	justify-content: center;
	z-index: 1;
	transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1);

	.is-on & {
		transform: translateX(22px);
	}
`

const KnobInner = styled.span`
	display: flex;
	width: 100%;
	height: 100%;
	align-items: center;
	justify-content: center;
	transform-origin: center;

	button:hover & {
		animation: ${nudge} 1.4s ease-in-out infinite;
	}

	@media (prefers-reduced-motion: reduce) {
		animation: none !important;
	}
`

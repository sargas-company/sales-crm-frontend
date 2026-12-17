import styled from 'styled-components'
import { formatDate } from '../../../utils/format'
import { formatDateTimeSec } from '../../../utils/formatDate'
import { T } from '../../../components/sales-analytics/_shared/tokens'
import type { UpworkChangeLogSection } from '../../../store/upwork/upworkApi'

/* 10-tone palette for change-log sections. Same geometry as
 * StatusPill. Shared between the change-log list and anywhere else
 * that renders a section tag (e.g. profile view recent changes). */
export const SECTION_PALETTE: Record<
	UpworkChangeLogSection,
	{ bg: string; fg: string }
> = {
	title: { bg: 'rgba(3, 105, 161, 0.12)', fg: '#0369a1' },
	overview: { bg: 'rgba(124, 58, 237, 0.10)', fg: '#6d28d9' },
	skills: { bg: 'rgba(34, 197, 94, 0.14)', fg: '#15803d' },
	portfolio: { bg: 'rgba(245, 158, 11, 0.16)', fg: '#a26608' },
	project_catalog: { bg: 'rgba(239, 68, 68, 0.12)', fg: '#b91c1c' },
	consultation: { bg: 'rgba(6, 182, 212, 0.14)', fg: '#0e7490' },
	certificate: { bg: 'rgba(99, 102, 241, 0.14)', fg: '#4338ca' },
	employment_history: { bg: 'rgba(244, 63, 94, 0.12)', fg: '#be123c' },
	other_experience: { bg: 'rgba(100, 116, 139, 0.12)', fg: '#64748b' },
}

export const SectionPill = styled.span<{ $section: UpworkChangeLogSection }>`
	display: inline-flex;
	align-items: center;
	padding: 4px 10px;
	border-radius: 999px;
	font-size: 11px;
	font-weight: 700;
	text-transform: uppercase;
	letter-spacing: 0.3px;
	white-space: nowrap;
	background: ${({ $section }) => SECTION_PALETTE[$section].bg};
	color: ${({ $section }) => SECTION_PALETTE[$section].fg};
`

/* ─── Date + time cell ───────────────────────────────────────────
 * Date pops (semi-bold slate), time trails in mono muted.
 * Mirrors the Leads / Projects / Clients list pattern 1-to-1. */
export const DateTimeCell = ({ iso }: { iso: string }) => {
	const d = new Date(iso)
	const timeStr = d.toLocaleTimeString('en-GB', {
		hour: '2-digit',
		minute: '2-digit',
	})
	return (
		<DateTimeWrap title={formatDateTimeSec(iso)}>
			<DatePart>{formatDate(iso, 'short')}</DatePart>
			<TimePart>{timeStr}</TimePart>
		</DateTimeWrap>
	)
}

/* ─── Date-only cell ─────────────────────────────────────────────
 * For fields that carry only a calendar date (stored as UTC-midnight
 * timestamps on the backend). Reads YYYY-MM-DD straight from the
 * ISO string so the day never drifts across timezones, and renders
 * dd/mm/yyyy — same visual weight as DateTimeCell's DatePart. */
export const DateOnlyCell = ({ iso }: { iso: string }) => {
	const ymd = typeof iso === 'string' ? iso.slice(0, 10) : ''
	const [y, m, d] = ymd.split('-')
	const display = y && m && d ? `${d}/${m}/${y}` : ''
	return (
		<DateTimeWrap title={display}>
			<DatePart>{display}</DatePart>
		</DateTimeWrap>
	)
}

/* ─── Journal date + real-log-time cell ──────────────────────────
 * For change-log and positions: `date` is the owner-picked journal
 * label (UTC-midnight, freely backdatable), `createdAt` is the real
 * logging moment. The date part is read from `date` (timezone-safe
 * via string slice, so a backdated Monday stays Monday), the time
 * part is the local HH:MM of `createdAt` — so a Wed 22:33 entry
 * labeled Monday reads "Monday · 22:33": the day it belongs to, the
 * clock when it actually went in. */
export const JournalDateTimeCell = ({
	dateIso,
	createdAtIso,
}: {
	dateIso: string
	createdAtIso: string
}) => {
	const ymd = typeof dateIso === 'string' ? dateIso.slice(0, 10) : ''
	const [y, m, d] = ymd.split('-')
	const dateDisplay = y && m && d ? `${d}/${m}/${y}` : ''
	const timeStr = new Date(createdAtIso).toLocaleTimeString('en-GB', {
		hour: '2-digit',
		minute: '2-digit',
	})
	return (
		<DateTimeWrap title={`${dateDisplay} · ${timeStr}`}>
			<DatePart>{dateDisplay}</DatePart>
			<TimePart>{timeStr}</TimePart>
		</DateTimeWrap>
	)
}

const DateTimeWrap = styled.span`
	display: inline-flex;
	align-items: baseline;
	gap: 8px;
	white-space: nowrap;
`
const DatePart = styled.span`
	font-size: 13.5px;
	font-weight: 600;
	color: #0f172a;
	letter-spacing: -0.1px;
`
const TimePart = styled.span`
	font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
	font-size: 11.5px;
	font-weight: 400;
	color: ${T.textMuted};
	font-variant-numeric: tabular-nums;
`

/* ─── Pills (uppercase, tracked) ─────────────────────────────────
 * One geometry across the module: 4/10 pad, 999px radius, 11px /
 * weight 700 / uppercase / letter-spacing 0.3px / no-wrap. */
export const StatusPill = styled.span<{ $tone?: 'success' | 'danger' | 'warn' | 'info' | 'muted' }>`
	display: inline-flex;
	align-items: center;
	padding: 4px 10px;
	border-radius: 999px;
	font-size: 11px;
	font-weight: 700;
	text-transform: uppercase;
	letter-spacing: 0.3px;
	white-space: nowrap;
	${({ $tone = 'info' }) => {
		switch ($tone) {
			case 'success':
				return `background: rgba(34, 197, 94, 0.14); color: #15803d;`
			case 'danger':
				return `background: rgba(239, 68, 68, 0.12); color: #b91c1c;`
			case 'warn':
				return `background: rgba(245, 158, 11, 0.16); color: #a26608;`
			case 'muted':
				return `background: rgba(100, 116, 139, 0.12); color: #64748b;`
			case 'info':
			default:
				return `background: rgba(3, 105, 161, 0.12); color: ${T.primary};`
		}
	}}
`

/* Category / section chip — a slightly softer purple-ish version so
 * it reads as a classification tag, not a status. */
export const CategoryPill = styled.span`
	display: inline-flex;
	align-items: center;
	padding: 4px 10px;
	border-radius: 999px;
	font-size: 11px;
	font-weight: 700;
	text-transform: uppercase;
	letter-spacing: 0.3px;
	white-space: nowrap;
	background: rgba(124, 58, 237, 0.1);
	color: #6d28d9;
`

/* Truncating single-line cell — wrap strong-text cells (names,
 * summaries, URLs) in this so they ellipsise instead of wrapping. */
export const Clip = styled.span<{ $max?: number }>`
	display: inline-block;
	max-width: ${({ $max }) => ($max ? `${$max}px` : '100%')};
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	vertical-align: bottom;
`

/* Monospace numeric cell. */
export const NumCell = styled.span`
	font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
	font-size: 13px;
	font-weight: 600;
	color: ${T.textStrong};
	font-variant-numeric: tabular-nums;
	white-space: nowrap;
`

/* Muted em-dash for empty cells. */
export const EmptyCell = styled.span`
	color: ${T.textMuted};
	font-size: 13px;
`

/* Dashed muted badge for empty cells — mirrors the Leads /
 * Clients / Projects / Employees pattern 1-to-1. Use with a short
 * lowercase label (`no url`, `no title`, `not set`, `shared`). */
export const EmptyBadge = styled.span`
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 4px 10px;
	border-radius: 999px;
	border: 1.5px dashed rgba(100, 116, 139, 0.4);
	background: rgba(100, 116, 139, 0.06);
	color: ${T.textSecondary};
	font-size: 11px;
	font-weight: 600;
	letter-spacing: 0.4px;
	text-transform: uppercase;
	white-space: nowrap;
	cursor: default;

	svg {
		font-size: 15px;
		opacity: 0.7;
	}
`

/* Frequency chip — pop a numeric value so it stands out from the
 * other mono cells. Softer when 0, strong indigo-tint otherwise. */
export const FreqChip = styled.span<{ $warm?: boolean }>`
	display: inline-flex;
	align-items: center;
	padding: 3px 10px;
	border-radius: 999px;
	font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
	font-size: 12px;
	font-weight: 700;
	letter-spacing: 0.2px;
	font-variant-numeric: tabular-nums;
	white-space: nowrap;
	background: ${(p) => (p.$warm ? 'rgba(217, 119, 6, 0.14)' : 'rgba(3, 105, 161, 0.1)')};
	color: ${(p) => (p.$warm ? '#a26608' : '#0369a1')};
`

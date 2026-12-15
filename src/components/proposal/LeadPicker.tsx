import { useEffect, useMemo, useRef, useState } from 'react'
import styled, { keyframes } from 'styled-components'
import {
	CloseRounded,
	PersonOffOutlined,
	PersonSearchRounded,
	SearchOutlined,
} from '@mui/icons-material'

import { SearchPill } from '../_shared/filters/freshPaperFilters'
import { useGetLeadListQuery } from '../../store/leads/leadsApi'

export interface LeadPickerLead {
	id: string
	number: number
	firstName: string | null
	lastName: string | null
	companyName: string | null
}

interface Props {
	value: LeadPickerLead | null
	onChange: (lead: LeadPickerLead | null) => void
	disabled?: boolean
	placeholder?: string
}

const EXIT_MS = 160

const displayName = (l: LeadPickerLead) => {
	const person = `${l.firstName ?? ''} ${l.lastName ?? ''}`.trim()
	return l.companyName || person || `Lead #${l.number}`
}

const LeadPicker = ({
	value,
	onChange,
	disabled,
	placeholder = 'Link a lead…',
}: Props) => {
	const [raw, setRaw] = useState('')
	const [debounced, setDebounced] = useState('')
	const [open, setOpen] = useState(false)
	const [exiting, setExiting] = useState(false)
	const rootRef = useRef<HTMLDivElement>(null)
	const inputRef = useRef<HTMLInputElement>(null)
	const openRef = useRef(false)

	useEffect(() => {
		openRef.current = open
	}, [open])

	useEffect(() => {
		const t = window.setTimeout(() => setDebounced(raw.trim()), 300)
		return () => window.clearTimeout(t)
	}, [raw])

	useEffect(() => {
		const onDown = (e: MouseEvent) => {
			if (!openRef.current) return
			if (!rootRef.current) return
			if (!rootRef.current.contains(e.target as Node)) closeDropdown()
		}
		document.addEventListener('mousedown', onDown)
		return () => document.removeEventListener('mousedown', onDown)
	}, [])

	const { data, isFetching } = useGetLeadListQuery(
		{
			page: 1,
			limit: 20,
			search: debounced || undefined,
			onlyUnlinked: true,
			sortBy: 'createdAt' as const,
			sortDirection: 'desc' as const,
		},
		{ skip: !open },
	)

	/* 3-dot wave loader with an 800 ms minimum visibility window —
	 * mirrors the file-manager global search so a near-instant
	 * response doesn't make the list flash in. */
	const [loaderVisible, setLoaderVisible] = useState(false)
	const loaderStartedRef = useRef<number | null>(null)
	useEffect(() => {
		if (!open) {
			setLoaderVisible(false)
			loaderStartedRef.current = null
			return
		}
		if (isFetching) {
			if (!loaderVisible) {
				setLoaderVisible(true)
				loaderStartedRef.current = performance.now()
			}
			return
		}
		if (!loaderVisible) return
		const started = loaderStartedRef.current ?? performance.now()
		const elapsed = performance.now() - started
		const remaining = Math.max(0, 800 - elapsed)
		const t = window.setTimeout(() => {
			setLoaderVisible(false)
			loaderStartedRef.current = null
		}, remaining)
		return () => window.clearTimeout(t)
	}, [open, isFetching, loaderVisible])

	const options = useMemo(() => data?.data ?? [], [data])
	const nothing = open && !loaderVisible && options.length === 0

	const closeDropdown = () => {
		if (!openRef.current) return
		setExiting(true)
		window.setTimeout(() => {
			setOpen(false)
			setExiting(false)
		}, EXIT_MS)
	}

	const openDropdown = () => {
		setOpen(true)
		setExiting(false)
	}

	const chooseLead = (lead: LeadPickerLead) => {
		onChange({
			id: lead.id,
			number: lead.number,
			firstName: lead.firstName ?? null,
			lastName: lead.lastName ?? null,
			companyName: lead.companyName ?? null,
		})
		closeDropdown()
		setRaw('')
		setDebounced('')
	}

	const clear = () => {
		onChange(null)
		setRaw('')
		setDebounced('')
	}

	const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
		if (e.key === 'Escape') {
			if (raw) {
				setRaw('')
				setDebounced('')
			} else {
				closeDropdown()
				inputRef.current?.blur()
			}
		}
	}

	return (
		<Root ref={rootRef}>
			{value ? (
				<SelectedChip $disabled={!!disabled}>
					<PersonSearchRounded sx={{ fontSize: 16 }} />
					<span className='num'>#{value.number}</span>
					<span className='nm'>{displayName(value)}</span>
					{disabled ? null : (
						<UnlinkBtn
							type='button'
							aria-label='Unlink lead'
							onClick={clear}
						>
							<CloseRounded sx={{ fontSize: 14 }} />
						</UnlinkBtn>
					)}
				</SelectedChip>
			) : (
				<Trigger
					type='button'
					disabled={disabled}
					onClick={openDropdown}
				>
					<PersonSearchRounded sx={{ fontSize: 16 }} />
					<span>{placeholder}</span>
				</Trigger>
			)}

			{!value && open ? (
				<Dropdown $exiting={exiting} role='listbox'>
					<SearchBar>
						<SearchPill>
							<SearchOutlined className='ico' />
							<input
								ref={inputRef}
								autoFocus
								type='text'
								placeholder='Search by name, company, email…'
								value={raw}
								onChange={(e) => setRaw(e.target.value)}
								onKeyDown={onKey}
								aria-label='Search leads'
							/>
						</SearchPill>
					</SearchBar>

					<ListBody>
						{loaderVisible ? (
							<LoaderBox>
								<Dot />
								<Dot />
								<Dot />
							</LoaderBox>
						) : nothing ? (
							<EmptyBox>
								<EmptyIcon>
									<PersonOffOutlined />
								</EmptyIcon>
								<EmptyTitle>
									{debounced ? 'No matches' : 'No unlinked leads yet'}
								</EmptyTitle>
								<EmptySub>
									{debounced ? (
										<>
											Nothing matches <strong>“{debounced}”</strong>. Try a
											shorter or different query.
										</>
									) : (
										'Every lead is already linked to a proposal.'
									)}
								</EmptySub>
							</EmptyBox>
						) : (
							options.map((l, idx) => (
								<OptionRow
									key={l.id}
									type='button'
									$delay={idx * 20}
									onClick={() =>
										chooseLead({
											id: l.id,
											number: l.number,
											firstName: l.firstName ?? null,
											lastName: l.lastName ?? null,
											companyName: l.companyName ?? null,
										})
									}
								>
									<span className='n'>#{l.number}</span>
									<span className='t'>
										{displayName({
											id: l.id,
											number: l.number,
											firstName: l.firstName ?? null,
											lastName: l.lastName ?? null,
											companyName: l.companyName ?? null,
										})}
									</span>
								</OptionRow>
							))
						)}
					</ListBody>

					<Hotkeys>
						<Hotkey>
							<kbd className='wide'>Esc</kbd>
							<span>Close</span>
						</Hotkey>
					</Hotkeys>
				</Dropdown>
			) : null}
		</Root>
	)
}

export default LeadPicker

/* ─── Animations ──────────────────────────────────────────────── */

const dropIn = keyframes`
	from { opacity: 0; transform: translateY(-6px) scale(0.98); }
	to   { opacity: 1; transform: translateY(0)    scale(1); }
`
const dropOut = keyframes`
	from { opacity: 1; transform: translateY(0)    scale(1); }
	to   { opacity: 0; transform: translateY(-4px) scale(0.98); }
`
const rowIn = keyframes`
	from { opacity: 0; transform: translateX(-4px); }
	to   { opacity: 1; transform: translateX(0); }
`
const stateFade = keyframes`
	from { opacity: 0; transform: translateY(6px); }
	to   { opacity: 1; transform: translateY(0); }
`
const dotWave = keyframes`
	0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
	30%           { transform: translateY(-8px); opacity: 1; }
`
const heroFloat = keyframes`
	0%, 100% { transform: translateY(0); }
	50%      { transform: translateY(-4px); }
`

/* ─── Shell ───────────────────────────────────────────────────── */

const Root = styled.div`
	position: relative;
	display: inline-flex;
	max-width: 100%;
`

const Trigger = styled.button`
	appearance: none;
	display: inline-flex;
	align-items: center;
	gap: 8px;
	padding: 8px 14px;
	border: 1px dashed rgba(15, 23, 42, 0.2);
	border-radius: 10px;
	background: #ffffff;
	color: rgba(15, 23, 42, 0.65);
	font-family: inherit;
	font-size: 13px;
	font-weight: 600;
	cursor: pointer;
	transition:
		border-color 160ms ease,
		color 160ms ease;

	&:hover:not(:disabled) {
		border-color: rgb(3, 105, 161);
		color: rgb(3, 105, 161);
	}
	&:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
`

const SelectedChip = styled.span<{ $disabled: boolean }>`
	display: inline-flex;
	align-items: center;
	gap: 8px;
	padding: 6px 10px 6px 12px;
	border-radius: 999px;
	background: rgba(14, 165, 233, 0.12);
	color: #0369a1;
	font-size: 13px;
	font-weight: 700;
	max-width: 100%;

	.num {
		color: rgba(3, 105, 161, 0.72);
		font-weight: 800;
	}
	.nm {
		color: #0f172a;
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 260px;
	}
	${({ $disabled }) => ($disabled ? 'opacity: 0.65;' : '')}
`

const UnlinkBtn = styled.button`
	appearance: none;
	display: grid;
	place-items: center;
	box-sizing: border-box;
	flex: 0 0 22px;
	width: 22px;
	min-width: 22px;
	max-width: 22px;
	height: 22px;
	min-height: 22px;
	max-height: 22px;
	aspect-ratio: 1 / 1;
	padding: 0;
	margin-left: 2px;
	border: 0;
	border-radius: 50%;
	background: rgba(3, 105, 161, 0.14);
	color: #0369a1;
	font: inherit;
	cursor: pointer;
	line-height: 0;
	transition: background 140ms ease;

	svg {
		display: block;
	}

	&:hover {
		background: rgba(3, 105, 161, 0.26);
	}
`

/* ─── Dropdown ────────────────────────────────────────────────── */

const Dropdown = styled.div<{ $exiting: boolean }>`
	position: absolute;
	top: calc(100% + 10px);
	left: 0;
	width: 440px;
	max-width: 92vw;
	height: 380px;
	background: #ffffff;
	border: 1px solid rgba(15, 23, 42, 0.08);
	border-radius: 16px;
	box-shadow:
		0 2px 4px rgba(15, 23, 42, 0.03),
		0 28px 72px rgba(15, 23, 42, 0.12);
	z-index: 50;
	overflow: hidden;
	display: flex;
	flex-direction: column;
	transform-origin: top left;
	animation: ${(p) => (p.$exiting ? dropOut : dropIn)}
		${(p) => (p.$exiting ? '160ms' : '220ms')}
		cubic-bezier(0.22, 1, 0.36, 1) both;
	will-change: transform, opacity;

	@media (prefers-reduced-motion: reduce) {
		animation: none;
	}
`

const SearchBar = styled.div`
	padding: 12px 14px 8px;

	/* The SearchPill from freshPaperFilters sets a 220px input width;
	 * we want it to fill the dropdown here. */
	> div {
		display: flex;
		width: 100%;
	}
	> div input {
		width: 100%;
	}
`

const ListBody = styled.div`
	flex: 1;
	overflow-y: auto;
	padding: 6px 0;
	display: flex;
	flex-direction: column;
	min-height: 0;
`

const OptionRow = styled.button<{ $delay: number }>`
	appearance: none;
	text-align: left;
	display: flex;
	align-items: center;
	gap: 12px;
	width: 100%;
	padding: 10px 20px;
	border: 0;
	background: transparent;
	color: #0f172a;
	font-family: inherit;
	font-size: 13.5px;
	cursor: pointer;
	animation: ${rowIn} 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
	animation-delay: ${(p) => p.$delay}ms;
	transition: background 120ms ease;

	.n {
		color: rgba(15, 23, 42, 0.5);
		font-weight: 800;
		font-size: 12.5px;
		flex: 0 0 auto;
	}
	.t {
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	&:hover {
		background: #f8fafc;
	}

	@media (prefers-reduced-motion: reduce) {
		animation: none;
	}
`

const LoaderBox = styled.div`
	flex: 1;
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 12px;
	animation: ${stateFade} 220ms cubic-bezier(0.22, 1, 0.36, 1) both;
`

const Dot = styled.span`
	width: 10px;
	height: 10px;
	border-radius: 50%;
	background: #94a3b8;
	animation: ${dotWave} 1.1s ease-in-out infinite;

	&:nth-child(2) {
		animation-delay: 0.14s;
	}
	&:nth-child(3) {
		animation-delay: 0.28s;
	}

	@media (prefers-reduced-motion: reduce) {
		animation: none;
	}
`

const EmptyBox = styled.div`
	flex: 1;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 12px;
	padding: 24px 24px 32px;
	text-align: center;
	animation: ${stateFade} 260ms cubic-bezier(0.22, 1, 0.36, 1) both;

	@media (prefers-reduced-motion: reduce) {
		animation: none;
	}
`

const EmptyIcon = styled.span`
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 64px;
	height: 64px;
	border-radius: 50%;
	background: #f1f5f9;
	color: #94a3b8;
	animation: ${heroFloat} 3.2s ease-in-out infinite;

	svg {
		font-size: 32px;
	}

	@media (prefers-reduced-motion: reduce) {
		animation: none;
	}
`

const EmptyTitle = styled.p`
	margin: 2px 0 0;
	font-family: 'Bricolage Grotesque', 'Inter', system-ui, sans-serif;
	font-size: 16px;
	font-weight: 700;
	letter-spacing: -0.3px;
	color: #0f172a;
`

const EmptySub = styled.p`
	margin: 0;
	font-size: 12.5px;
	font-weight: 500;
	line-height: 1.5;
	color: #64748b;
	max-width: 32ch;

	strong {
		color: #0f172a;
		font-weight: 700;
	}
`

const Hotkeys = styled.div`
	display: flex;
	align-items: center;
	gap: 16px;
	padding: 10px 16px;
	background: #f8fafc;
	border-top: 1px solid #f1f5f9;
`

const Hotkey = styled.div`
	display: inline-flex;
	align-items: center;
	gap: 8px;
	font-size: 13px;
	color: #475569;
	font-weight: 500;

	kbd {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 26px;
		height: 24px;
		padding: 0 6px;
		background: #ffffff;
		border: none;
		border-radius: 6px;
		font-family: inherit;
		font-size: 12px;
		color: #334155;
		box-shadow:
			0 1px 2px rgba(15, 23, 42, 0.06),
			0 1px 0 rgba(15, 23, 42, 0.04) inset;
	}
	kbd.wide {
		min-width: 36px;
	}
`

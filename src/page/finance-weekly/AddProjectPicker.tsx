import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AddRounded, DoneAllRounded, SearchOffRounded, SearchOutlined } from '@mui/icons-material'

import { SearchPill } from '../../components/_shared/filters/freshPaperFilters'
import { useToast } from '../../context/toast/ToastContext'
import {
	FinanceAvailableProject,
	useAddProjectToMonthMutation,
} from '../../store/finance-weekly/financeWeeklyApi'
import {
	ADD_MENU_EXIT_MS,
	AddProjectAnchor,
	AddProjectBtn,
	AddProjectDock,
	AddProjectMenu,
} from './financeWeekly.styled'

interface Props {
	monthId: string
	monthLabel: string
	projects: FinanceAvailableProject[]
	formatMoney: (value: string) => string
}

const MENU_WIDTH = 400
const MENU_MAX_HEIGHT = 380
const BORDER = 1
const GAP = 8
const PAD = 12
// Extra room required before returning below the button, so scrolling
// around the threshold doesn't send the menu back and forth.
const RETURN_SLACK = 32

interface MenuPosition {
	top: number
	left: number
	height?: number
	above: boolean
	lift: number
	glide: boolean
}

const UNPLACED: MenuPosition = { top: 0, left: 0, above: false, lift: 0, glide: false }

const savedLabel = (p: FinanceAvailableProject, formatMoney: Props['formatMoney']) =>
	Number(p.savedTotal) > 0
		? `${formatMoney(p.savedTotal)} saved`
		: `${p.savedCount} ${p.savedCount === 1 ? 'payment' : 'payments'} saved`

const AddProjectPicker = ({ monthId, monthLabel, projects, formatMoney }: Props) => {
	const [phase, setPhase] = useState<'closed' | 'open' | 'closing'>('closed')
	const open = phase === 'open'
	const mounted = phase !== 'closed'
	const [query, setQuery] = useState('')
	const [adding, setAdding] = useState<Set<string>>(new Set())
	const [pos, setPos] = useState<MenuPosition>(UNPLACED)
	const anchorRef = useRef<HTMLDivElement>(null)
	const menuRef = useRef<HTMLDivElement>(null)
	const contentRef = useRef<HTMLDivElement>(null)
	const inputRef = useRef<HTMLInputElement>(null)
	const [addProject] = useAddProjectToMonthMutation()
	const { showToast } = useToast()

	/* The page shell clips overflow, so on a short month an inline menu
	 * would be cut off: it lives in a portal and follows the button. The
	 * side is picked by the tallest the list has been since opening, so
	 * typing or adding a project never flips the menu. */
	useLayoutEffect(() => {
		const content = contentRef.current
		if (!mounted || !content) return
		let tallest = 0
		const place = () => {
			const rect = anchorRef.current?.getBoundingClientRect()
			if (!rect) return
			const height = content.offsetHeight + BORDER * 2
			tallest = Math.max(tallest, height)
			const top = rect.bottom + GAP
			const left = Math.max(PAD, rect.right - MENU_WIDTH)
			const roomBelow = window.innerHeight - PAD - top
			const roomAbove = rect.top - GAP - PAD
			setPos((prev) => {
				const needed = tallest + (prev.above ? RETURN_SLACK : 0)
				const next: MenuPosition = {
					top,
					left,
					height,
					above: roomBelow < needed && roomAbove >= tallest,
					lift: rect.height + GAP * 2,
					glide: prev.height !== undefined,
				}
				const same = (Object.keys(next) as Array<keyof MenuPosition>).every(
					(k) => next[k] === prev[k]
				)
				return same ? prev : next
			})
		}
		place()
		const observer = new ResizeObserver(place)
		observer.observe(content)
		window.addEventListener('resize', place)
		window.addEventListener('scroll', place, true)
		return () => {
			observer.disconnect()
			window.removeEventListener('resize', place)
			window.removeEventListener('scroll', place, true)
			setPos(UNPLACED)
		}
	}, [mounted])

	useEffect(() => {
		if (phase !== 'closing') return
		const timer = window.setTimeout(() => setPhase('closed'), ADD_MENU_EXIT_MS)
		return () => window.clearTimeout(timer)
	}, [phase])

	useEffect(() => {
		if (!open) return
		const onDown = (e: MouseEvent) => {
			const target = e.target as Node
			if (anchorRef.current?.contains(target) || menuRef.current?.contains(target)) return
			setPhase('closing')
		}
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') setPhase('closing')
		}
		document.addEventListener('mousedown', onDown)
		document.addEventListener('keydown', onKey)
		return () => {
			document.removeEventListener('mousedown', onDown)
			document.removeEventListener('keydown', onKey)
		}
	}, [open])

	// A row stays disabled until the refetched month stops offering it.
	useEffect(() => {
		setAdding((prev) => new Set([...prev].filter((id) => projects.some((p) => p.id === id))))
	}, [projects])

	const matches = useMemo(() => {
		const q = query.trim().toLowerCase()
		if (!q) return projects
		return projects.filter((p) => `${p.name} ${p.clientName ?? ''}`.toLowerCase().includes(q))
	}, [projects, query])

	const toggle = () => {
		if (open) {
			setPhase('closing')
			return
		}
		setQuery('')
		setPhase('open')
	}

	const add = async (project: FinanceAvailableProject) => {
		setAdding((prev) => new Set(prev).add(project.id))
		inputRef.current?.focus()
		inputRef.current?.select()
		try {
			await addProject({ monthId, projectId: project.id }).unwrap()
		} catch {
			setAdding((prev) => new Set([...prev].filter((id) => id !== project.id)))
			showToast(`Failed to add ${project.name}. Please try again.`, 'error')
		}
	}

	return (
		<AddProjectAnchor ref={anchorRef}>
			<AddProjectBtn
				type='button'
				$open={open}
				onClick={toggle}
				aria-expanded={open}
				title={`Add a project to ${monthLabel}`}
			>
				<AddRounded />
				Add project
			</AddProjectBtn>
			{mounted &&
				createPortal(
					<AddProjectDock
						ref={menuRef}
						$glide={pos.glide}
						style={{
							top: pos.top,
							left: pos.left,
							width: MENU_WIDTH,
							transform: `translateY(${pos.above ? `calc(-100% - ${pos.lift}px)` : '0px'})`,
						}}
					>
						<AddProjectMenu
							$closing={!open}
							$above={pos.above}
							style={{ height: pos.height }}
						>
							<div
								ref={contentRef}
								className='content'
								style={{ maxHeight: MENU_MAX_HEIGHT - BORDER * 2 }}
							>
								<div className='search'>
									<SearchPill>
										<SearchOutlined className='ico' />
										<input
											ref={inputRef}
											autoFocus
											type='text'
											placeholder='Search by project or client…'
											value={query}
											onChange={(e) => setQuery(e.target.value)}
											aria-label='Search projects'
										/>
									</SearchPill>
								</div>
								{matches.length > 0 ? (
									<div className='list'>
										{matches.map((p) => (
											<button
												key={p.id}
												type='button'
												className='row'
												disabled={adding.has(p.id)}
												onClick={() => add(p)}
											>
												<AddRounded />
												<span className='name' title={p.name}>
													{p.name}
													{p.clientName && (
														<span className='client'> · {p.clientName}</span>
													)}
												</span>
												{p.savedCount > 0 && (
													<span className='saved-tag'>
														{savedLabel(p, formatMoney)}
													</span>
												)}
												{p.status === 'archived' && (
													<span className='archived-tag'>archived</span>
												)}
											</button>
										))}
									</div>
								) : (
									<div className='empty'>
										<span className='empty-icon'>
											{projects.length ? <SearchOffRounded /> : <DoneAllRounded />}
										</span>
										<strong>
											{projects.length ? 'No matches' : 'Nothing left to add'}
										</strong>
										{projects.length
											? 'Try a shorter or different query.'
											: `Every project is already in ${monthLabel}.`}
									</div>
								)}
							</div>
						</AddProjectMenu>
					</AddProjectDock>,
					document.body
				)}
		</AddProjectAnchor>
	)
}

export default AddProjectPicker

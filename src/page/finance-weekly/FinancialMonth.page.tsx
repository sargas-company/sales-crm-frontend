import { ComponentProps, ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
	PaymentOutlined,
	ArrowBackRounded,
	ArrowForwardRounded,
	VisibilityOffOutlined,
	CalculateOutlined,
	CheckRounded,
	CloseRounded,
	DoneAllRounded,
} from '@mui/icons-material'

import ConfirmModal from '../../components/_shared/ConfirmModal'
import { ListPageShell } from '../../components/_shared/ListPageShell'
import { useToast } from '../../context/toast/ToastContext'
import {
	FinanceGridEntry,
	FinanceGridProject,
	PaymentStatus,
	useGetCurrentFiscalMonthQuery,
	useGetMonthOverviewQuery,
	useRemoveProjectFromMonthMutation,
} from '../../store/finance-weekly/financeWeeklyApi'

import {
	GridBodyCell,
	GridBodyFill,
	GridCard,
	GridCardHead,
	GridChart,
	GridFooterCell,
	GridFooterCorner,
	GridFooterTotal,
	GridHeaderCorner,
	GridHeaderTotal,
	GridHeaderWeek,
	GridProjectCell,
	GridRowTotalCell,
	GridScroller,
	HeaderRight,
	HeroBlock,
	HeroLabel,
	HeroLegend,
	HeroLegendCount,
	HeroLegendItem,
	HeroLegendLabel,
	HeroLegendValue,
	RowBody,
	MonthPeekBar,
	MonthPeekBtn,
	MonthPeekCenter,
	MonthPeekNameAnim,
	HeroInscription,
	HeroInsciMuted,
	HeroInsciAccent,
	HeroInsciSquiggle,
	HeroInsciDot,
	HeroTopRow,
	HeroValue,
	InsciAccent,
	InsciDot,
	InsciMuted,
	InsciSquiggle,
	Inscription,
	LegendInline,
	CalcToggleBtn,
	CalcBtnLabel,
	CalcPanel,
	CalcPanelStat,
	CalcPanelDivider,
	CalcPanelBtn,
	HeadRightCluster,
} from './financeWeekly.styled'
import { STATUS_META } from './statusMeta'
import AddProjectPicker from './AddProjectPicker'
import CellEditor from './CellEditor'
import EmptyMonth from './EmptyMonth'

const STATUS_ORDER: PaymentStatus[] = [
	'received',
	'in_transit',
	'expected_later',
	'planned_invoice',
]

const NO_AMOUNT_STATUSES = new Set<PaymentStatus>(['expected_later', 'no_work'])

const HERO_STATUSES: PaymentStatus[] = [
	'received',
	'in_transit',
	'expected_later',
	'planned_invoice',
]

function formatMoney(value: string | number | null | undefined): string {
	if (value === null || value === undefined) return '—'
	const num = typeof value === 'number' ? value : Number(value)
	if (Number.isNaN(num)) return '—'
	if (num === 0) return '$0'
	return num.toLocaleString('en-US', {
		style: 'currency',
		currency: 'USD',
		maximumFractionDigits: num % 1 === 0 ? 0 : 2,
	})
}

function formatShortDate(iso: string): string {
	return new Date(iso).toLocaleDateString('en-US', {
		day: 'numeric',
		month: 'short',
	})
}

function useCountUp(target: number, duration = 700, initial = 0): number {
	const [display, setDisplay] = useState<number>(initial)
	const rafRef = useRef<number | null>(null)
	const startRef = useRef<number | null>(null)
	const fromRef = useRef<number>(0)
	const displayRef = useRef<number>(initial)

	useEffect(() => {
		displayRef.current = display
	}, [display])

	useEffect(() => {
		if (displayRef.current === target) return
		const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
		if (reduce) {
			setDisplay(target)
			return
		}
		if (rafRef.current) cancelAnimationFrame(rafRef.current)
		fromRef.current = displayRef.current
		startRef.current = null
		const step = (ts: number) => {
			if (startRef.current === null) startRef.current = ts
			const elapsed = ts - startRef.current
			const t = Math.min(1, elapsed / duration)
			const eased = 1 - Math.pow(1 - t, 3)
			const current = fromRef.current + (target - fromRef.current) * eased
			setDisplay(current)
			if (t < 1) rafRef.current = requestAnimationFrame(step)
			else rafRef.current = null
		}
		rafRef.current = requestAnimationFrame(step)
		return () => {
			if (rafRef.current) cancelAnimationFrame(rafRef.current)
		}
	}, [target, duration])

	return display
}

const CountMoney = ({
	value,
	duration,
	initial,
}: {
	value: number
	duration?: number
	initial?: number
}) => {
	const v = useCountUp(value, duration, initial)
	return (
		<>
			{v.toLocaleString('en-US', {
				style: 'currency',
				currency: 'USD',
				minimumFractionDigits: 2,
				maximumFractionDigits: 2,
			})}
		</>
	)
}

/* Grid amounts start at their value and only count when it changes: a
 * full month holds dozens of them, and running every counter on load
 * stalled the table. */
const CountMoneyOptional = ({
	value,
	duration,
	fallback = '—',
}: {
	value: number | string | null | undefined
	duration?: number
	fallback?: string
}) => {
	if (value === null || value === undefined || value === '') return <>{fallback}</>
	const num = typeof value === 'number' ? value : Number(value)
	if (Number.isNaN(num)) return <>{fallback}</>
	return <CountMoney value={num} duration={duration} initial={num} />
}

interface EditorState {
	rect: DOMRect
	weekId: string
	weekLabel: string
	projectId: string
	projectName: string
	entry: FinanceGridEntry | null
}

interface GridRow {
	project: FinanceGridProject
	cells: Record<string, FinanceGridEntry | null>
}

interface RemovedRow extends GridRow {
	monthId: string
	monthLabel: string
	index: number
}

const ROW_EXIT_MS = 520

function sumCells(cells: GridRow['cells']): number {
	return Object.values(cells).reduce(
		(sum, e) => (e?.amount && e.status !== 'no_work' ? sum + Number(e.amount) : sum),
		0
	)
}

const RemoveDescription = ({ row }: { row: RemovedRow }) => {
	const count = Object.values(row.cells).filter((e) => e && e.status !== 'no_work').length
	const total = sumCells(row.cells)
	if (count === 0) {
		return (
			<>
				<strong>{row.project.name}</strong> will leave the {row.monthLabel} grid. You can add it
				back anytime.
			</>
		)
	}
	return (
		<>
			<strong>{row.project.name}</strong> and its {count} {count === 1 ? 'payment' : 'payments'}
			{total > 0 ? ` (${formatMoney(total)})` : ''} will leave the {row.monthLabel} grid, totals
			and analytics. Nothing is deleted: add the project back anytime and the payments return.
		</>
	)
}

/* `animate` is latched on mount: rows and cells that were there when the
 * month opened stay still, ones that appear later play their entrance. */
const Row = ({
	animate,
	leaving,
	children,
}: {
	animate: boolean
	leaving: boolean
	children: ReactNode
}) => {
	const [entering] = useState(animate)
	return (
		<RowBody $entering={entering} $leaving={leaving}>
			{children}
		</RowBody>
	)
}

const FilledCell = ({
	animate,
	...props
}: { animate: boolean } & ComponentProps<typeof GridBodyFill>) => {
	const [entering] = useState(animate)
	return <GridBodyFill {...props} $entering={entering} />
}

const FinancialMonthPage = () => {
	const { id } = useParams<{ id?: string }>()
	const navigate = useNavigate()
	const { data: currentMonth, isLoading: currentLoading } = useGetCurrentFiscalMonthQuery(
		undefined,
		{ skip: !!id }
	)

	const effectiveId = id ?? currentMonth?.id
	const { data, isLoading, isFetching } = useGetMonthOverviewQuery(effectiveId ?? '', {
		skip: !effectiveId,
	})
	const [editor, setEditor] = useState<EditorState | null>(null)
	const [navDir, setNavDir] = useState<'prev' | 'next' | null>(null)
	const [removing, setRemoving] = useState<RemovedRow | null>(null)
	const [leaving, setLeaving] = useState<(RemovedRow & { gone: boolean }) | null>(null)
	const leavingTimerRef = useRef<number | null>(null)
	const [removeProject, { isLoading: isRemoving }] = useRemoveProjectFromMonthMutation()
	const { showToast } = useToast()
	const [calcMode, setCalcModeState] = useState(false)
	const [selectedAmounts, setSelectedAmounts] = useState<Record<string, number>>({})

	const CALC_STORAGE_KEY = 'fw:calc:selected:v1'
	const CALC_MODE_STORAGE_KEY = 'fw:calc:mode:v1'

	useEffect(() => {
		try {
			const raw = window.localStorage.getItem(CALC_STORAGE_KEY)
			if (raw) {
				const parsed = JSON.parse(raw)
				if (parsed && typeof parsed === 'object') {
					const cleaned: Record<string, number> = {}
					for (const [k, v] of Object.entries(parsed)) {
						const n = Number(v)
						if (typeof k === 'string' && Number.isFinite(n)) cleaned[k] = n
					}
					setSelectedAmounts(cleaned)
				}
			}
			const mode = window.localStorage.getItem(CALC_MODE_STORAGE_KEY)
			if (mode === '1') setCalcModeState(true)
		} catch {
			/* ignore */
		}
	}, [])

	const setCalcMode = (next: boolean | ((prev: boolean) => boolean)) => {
		setCalcModeState((prev) => {
			const value = typeof next === 'function' ? next(prev) : next
			try {
				if (value) window.localStorage.setItem(CALC_MODE_STORAGE_KEY, '1')
				else window.localStorage.removeItem(CALC_MODE_STORAGE_KEY)
			} catch {
				/* ignore */
			}
			return value
		})
	}

	const persistSelection = (next: Record<string, number>) => {
		setSelectedAmounts(next)
		try {
			window.localStorage.setItem(CALC_STORAGE_KEY, JSON.stringify(next))
		} catch {
			/* ignore quota errors */
		}
	}

	const toggleCellSelection = (entryId: string, amount: number) => {
		const next = { ...selectedAmounts }
		if (next[entryId] !== undefined) delete next[entryId]
		else next[entryId] = amount
		persistSelection(next)
	}

	const clearSelection = () => persistSelection({})

	const selectionCount = Object.keys(selectedAmounts).length
	const selectionTotal = useMemo(
		() => Object.values(selectedAmounts).reduce((s, n) => s + n, 0),
		[selectedAmounts]
	)

	const shouldShowPanel = calcMode || selectionCount > 0
	const [panelMounted, setPanelMounted] = useState(false)
	const [panelLeaving, setPanelLeaving] = useState(false)
	const panelExitTimerRef = useRef<number | null>(null)

	useEffect(() => {
		if (shouldShowPanel) {
			if (panelExitTimerRef.current) {
				window.clearTimeout(panelExitTimerRef.current)
				panelExitTimerRef.current = null
			}
			setPanelLeaving(false)
			setPanelMounted(true)
		} else if (panelMounted) {
			setPanelLeaving(true)
			if (panelExitTimerRef.current) window.clearTimeout(panelExitTimerRef.current)
			panelExitTimerRef.current = window.setTimeout(() => {
				setPanelMounted(false)
				setPanelLeaving(false)
				panelExitTimerRef.current = null
			}, 380)
		}
	}, [shouldShowPanel, panelMounted])

	useEffect(() => {
		return () => {
			if (panelExitTimerRef.current) window.clearTimeout(panelExitTimerRef.current)
		}
	}, [])

	useEffect(() => {
		return () => {
			if (leavingTimerRef.current) window.clearTimeout(leavingTimerRef.current)
		}
	}, [])

	/* The refetch after a removal can land before or after the row's exit
	 * animation, so the row is drawn from a snapshot until the animation
	 * ends and then kept out until the fresh month arrives. */
	const rows = useMemo(() => {
		if (!data) return []
		const list: Array<GridRow & { leaving: boolean }> = data.projects.map((project) => ({
			project,
			cells: data.grid[project.id] ?? {},
			leaving: false,
		}))
		if (!leaving || leaving.monthId !== data.month.id) return list
		const rest = list.filter((r) => r.project.id !== leaving.project.id)
		if (!leaving.gone) {
			rest.splice(leaving.index, 0, {
				project: leaving.project,
				cells: leaving.cells,
				leaving: true,
			})
		}
		return rest
	}, [data, leaving])

	useEffect(() => {
		if (!leaving?.gone || !data) return
		const stillListed =
			data.month.id === leaving.monthId && data.projects.some((p) => p.id === leaving.project.id)
		if (!stillListed) setLeaving(null)
	}, [data, leaving])

	const handleRemove = async () => {
		if (!removing) return
		try {
			await removeProject({
				monthId: removing.monthId,
				projectId: removing.project.id,
			}).unwrap()
		} catch {
			showToast(`Failed to remove ${removing.project.name}. Please try again.`, 'error')
			return
		}
		const removedEntryIds = new Set(Object.values(removing.cells).map((e) => e?.id))
		persistSelection(
			Object.fromEntries(
				Object.entries(selectedAmounts).filter(([entryId]) => !removedEntryIds.has(entryId))
			)
		)
		setLeaving({ ...removing, gone: false })
		setRemoving(null)
		if (leavingTimerRef.current) window.clearTimeout(leavingTimerRef.current)
		leavingTimerRef.current = window.setTimeout(
			() => setLeaving((prev) => prev && { ...prev, gone: true }),
			ROW_EXIT_MS
		)
	}

	const [openedMonthId, setOpenedMonthId] = useState<string | null>(null)
	useEffect(() => {
		setOpenedMonthId(data?.month.id ?? null)
	}, [data?.month.id])

	const columnTotals = useMemo(() => {
		if (!data) return {}
		const totals: Record<string, number> = {}
		for (const week of data.weeks) totals[week.id] = 0
		for (const row of Object.values(data.grid)) {
			for (const [wid, entry] of Object.entries(row)) {
				if (entry?.amount && entry.status !== 'no_work') {
					totals[wid] += Number(entry.amount)
				}
			}
		}
		return totals
	}, [data])

	if ((!id && currentLoading) || isLoading || !data) {
		return (
			<ListPageShell
				crumbs={[{ label: 'Finances' }, { label: 'Payments · Grid', current: true }]}
				icon={<PaymentOutlined />}
				title='Weekly payments'
				subtitle='Loading fiscal month…'
			>
				<div />
			</ListPageShell>
		)
	}

	const heroTotalNumber = Number(data.kpi.total)
	const heroCount = HERO_STATUSES.reduce((sum, s) => sum + data.kpi.byStatus[s].count, 0)

	const openEditor = (
		e: React.MouseEvent<HTMLButtonElement>,
		weekId: string,
		weekLabel: string,
		projectId: string,
		projectName: string,
		entry: FinanceGridEntry | null
	) => {
		const rect = e.currentTarget.getBoundingClientRect()
		setEditor({ rect, weekId, weekLabel, projectId, projectName, entry })
	}

	const goPrev = () => {
		if (data.navigation.prev) {
			setNavDir('prev')
			navigate(`/finances/payments/month/${data.navigation.prev.id}`)
		}
	}
	const goNext = () => {
		if (data.navigation.next) {
			setNavDir('next')
			navigate(`/finances/payments/month/${data.navigation.next.id}`)
		}
	}
	const goToday = () => {
		setNavDir(null)
		navigate('/finances/payments')
	}

	return (
		<>
			<ListPageShell
				crumbs={[{ label: 'Finances' }, { label: 'Payments · Grid', current: true }]}
				icon={<PaymentOutlined />}
				title='Weekly payments'
				subtitle='Track incoming revenue by fiscal months with a 4-4-5 rotation. Click a cell to edit its status, amount and note.'
				action={
					<HeaderRight>
						<Inscription>
							<InsciMuted>Cash-in,</InsciMuted>{' '}
							<InsciAccent>
								week by week
								<InsciSquiggle
									viewBox='0 0 120 10'
									preserveAspectRatio='none'
									aria-hidden='true'
								>
									<path
										d='M2 6 Q 15 1, 30 6 T 60 6 T 90 6 T 118 6'
										fill='none'
										stroke='currentColor'
										strokeWidth='2.2'
										strokeLinecap='round'
									/>
								</InsciSquiggle>
							</InsciAccent>
							<InsciDot>.</InsciDot>
						</Inscription>
					</HeaderRight>
				}
			>
				<HeroBlock>
					<HeroTopRow>
						<div>
							<HeroLabel>Expected total · {heroCount} entries</HeroLabel>
							<HeroValue>
								<CountMoney value={heroTotalNumber} duration={800} />
							</HeroValue>
						</div>
						<HeroInscription>
							<HeroInsciMuted>Money</HeroInsciMuted>{' '}
							<HeroInsciAccent>
								in motion
								<HeroInsciSquiggle
									viewBox='0 0 120 10'
									preserveAspectRatio='none'
									aria-hidden='true'
								>
									<path
										d='M2 6 Q 15 1, 30 6 T 60 6 T 90 6 T 118 6'
										fill='none'
										stroke='currentColor'
										strokeWidth='2.2'
										strokeLinecap='round'
									/>
								</HeroInsciSquiggle>
							</HeroInsciAccent>
							<HeroInsciDot>.</HeroInsciDot>
						</HeroInscription>
					</HeroTopRow>
					<div
						style={{
							marginTop: 22,
							paddingTop: 20,
							borderTop: '1px solid rgba(255,255,255,0.18)',
							position: 'relative',
							zIndex: 1,
						}}
					>
						<MonthPeekBar>
							<MonthPeekBtn type='button' disabled={!data.navigation.prev} onClick={goPrev}>
								<span className='chev'>
									<ArrowBackRounded />
								</span>
								<MonthPeekNameAnim
									key={`prev-${data.navigation.prev?.id ?? 'none'}`}
									className='name'
								>
									{data.navigation.prev?.label ?? '—'}
								</MonthPeekNameAnim>
							</MonthPeekBtn>
							<MonthPeekCenter key={data.month.id} $dir={navDir}>
								<span className='label'>{data.month.label}</span>
								<span className='range'>
									{formatShortDate(data.month.startDate)} –{' '}
									{formatShortDate(data.month.endDate)}
								</span>
							</MonthPeekCenter>
							<MonthPeekBtn
								$right
								type='button'
								disabled={!data.navigation.next}
								onClick={goNext}
							>
								<span className='chev'>
									<ArrowForwardRounded />
								</span>
								<MonthPeekNameAnim
									key={`next-${data.navigation.next?.id ?? 'none'}`}
									className='name'
								>
									{data.navigation.next?.label ?? '—'}
								</MonthPeekNameAnim>
							</MonthPeekBtn>
						</MonthPeekBar>
					</div>
					<HeroLegend>
						{HERO_STATUSES.map((s) => {
							const meta = STATUS_META[s]
							const bucket = data.kpi.byStatus[s]
							return (
								<HeroLegendItem key={s}>
									<HeroLegendLabel>{meta.label}</HeroLegendLabel>
									<HeroLegendValue>
										<CountMoney value={Number(bucket.total)} />
									</HeroLegendValue>
									<HeroLegendCount>{bucket.count} entries</HeroLegendCount>
								</HeroLegendItem>
							)
						})}
					</HeroLegend>
				</HeroBlock>

				<GridCard>
					<GridCardHead>
						<div className='title-row'>
							<h3>Projects × Weeks</h3>
							<LegendInline>
								{STATUS_ORDER.map((s) => {
									const meta = STATUS_META[s]
									return (
										<span className='chip' key={s}>
											<span className='dot' style={{ ['--c' as string]: meta.color }} />
											{meta.label}
										</span>
									)
								})}
							</LegendInline>
						</div>
						<HeadRightCluster>
							<CalcToggleBtn
								type='button'
								$active={calcMode}
								$hasSelection={selectionCount > 0}
								onClick={() => setCalcMode((v) => !v)}
								title={calcMode ? 'Exit selection mode' : 'Select payments to sum them up'}
								aria-label={
									calcMode
										? 'Done — exit selection mode'
										: 'Calculate — start selecting payments'
								}
							>
								<CalculateOutlined />
								<CalcBtnLabel>
									<span className='sizer' aria-hidden='true'>
										Calculate
									</span>
									<span key={calcMode ? 'on' : 'off'} className='text'>
										{calcMode ? 'Done' : 'Calculate'}
									</span>
								</CalcBtnLabel>
								{selectionCount > 0 && (
									<span className='count-badge'>{selectionCount}</span>
								)}
							</CalcToggleBtn>
							<AddProjectPicker
								key={data.month.id}
								monthId={data.month.id}
								monthLabel={data.month.label}
								projects={data.availableProjects}
								formatMoney={formatMoney}
							/>
						</HeadRightCluster>
					</GridCardHead>
					{(() => {
						const today = new Date()
						today.setUTCHours(0, 0, 0, 0)
						const currentWeekId = data.weeks.find((w) => {
							const s = new Date(w.startDate)
							const e = new Date(w.endDate)
							return today >= s && today <= e
						})?.id
						const grandTotal = data.weeks.reduce((s, w) => s + (columnTotals[w.id] ?? 0), 0)
						const animate = openedMonthId === data.month.id
						const gridTemplate = `minmax(240px, 260px) repeat(${data.weeks.length}, minmax(128px, 1fr)) minmax(120px, 140px)`

						return (
							<GridScroller
								style={rows.length ? undefined : { containerType: 'inline-size' }}
							>
								<GridChart
									key={data.month.id}
									style={{ gridTemplateColumns: gridTemplate }}
								>
									<GridHeaderCorner>Project</GridHeaderCorner>
									{data.weeks.map((w) => (
										<GridHeaderWeek key={w.id} $current={w.id === currentWeekId}>
											<span className='wk'>Week {w.indexInMonth}</span>
											<span className='dates'>{w.label}</span>
										</GridHeaderWeek>
									))}
									<GridHeaderTotal>Month total</GridHeaderTotal>

									{rows.length === 0 && <EmptyMonth monthLabel={data.month.label} />}

									{rows.map(({ project: p, cells, leaving: isLeaving }, index) => {
										const rowSum = sumCells(cells)
										return (
											<Row key={p.id} animate={animate} leaving={isLeaving}>
												<GridProjectCell>
													<div className='body'>
														<span className='name'>{p.name}</span>
														{p.clientName && (
															<span className='client'>{p.clientName}</span>
														)}
													</div>
													<button
														type='button'
														className='hide-btn'
														onClick={() =>
															setRemoving({
																project: p,
																cells,
																index,
																monthId: data.month.id,
																monthLabel: data.month.label,
															})
														}
														aria-label={`Remove ${p.name} from ${data.month.label}`}
														title='Remove from this month'
													>
														<VisibilityOffOutlined />
													</button>
												</GridProjectCell>
												{data.weeks.map((w) => {
													const entry = cells[w.id] ?? null
													const meta = entry ? STATUS_META[entry.status] : null
													const hasMoney =
														!!entry &&
														!NO_AMOUNT_STATUSES.has(entry.status) &&
														entry.amount != null &&
														Number(entry.amount) > 0
													const isSelected = !!(
														entry && selectedAmounts[entry.id] !== undefined
													)
													return (
														<GridBodyCell key={w.id} $empty={!entry}>
															{entry && meta ? (
																<FilledCell
																	animate={animate}
																	$bg={meta.bg}
																	$fg={meta.fg}
																	$accent={meta.color}
																	$selected={isSelected}
																	data-cell-editor-anchor
																	disabled={calcMode && !hasMoney}
																	style={
																		calcMode && !hasMoney
																			? {
																					cursor: 'not-allowed',
																					opacity: 0.55,
																				}
																			: undefined
																	}
																	onClick={(e) => {
																		if (calcMode) {
																			if (hasMoney) {
																				toggleCellSelection(
																					entry.id,
																					Number(entry.amount)
																				)
																			}
																			return
																		}
																		openEditor(
																			e,
																			w.id,
																			w.label,
																			p.id,
																			p.name,
																			entry
																		)
																	}}
																>
																	{isSelected && (
																		<span
																			className='selection-check'
																			aria-hidden='true'
																		>
																			<CheckRounded />
																		</span>
																	)}
																	{!NO_AMOUNT_STATUSES.has(entry.status) && (
																		<span className='amt'>
																			<CountMoneyOptional value={entry.amount} />
																		</span>
																	)}
																	{entry.status !== 'expected_later' && (
																		<span className='st'>{meta.label}</span>
																	)}
																</FilledCell>
															) : (
																<button
																	type='button'
																	data-cell-editor-anchor
																	disabled={calcMode}
																	style={
																		calcMode
																			? {
																					cursor: 'not-allowed',
																					opacity: 0.45,
																				}
																			: undefined
																	}
																	onClick={(e) => {
																		if (calcMode) return
																		openEditor(
																			e,
																			w.id,
																			w.label,
																			p.id,
																			p.name,
																			null
																		)
																	}}
																>
																	<span className='placeholder'>+</span>
																</button>
															)}
														</GridBodyCell>
													)
												})}
												<GridRowTotalCell>
													<CountMoneyOptional value={rowSum} />
												</GridRowTotalCell>
											</Row>
										)
									})}

									{rows.length > 0 && (
										<>
											<GridFooterCorner>Week total</GridFooterCorner>
											{data.weeks.map((w) => (
												<GridFooterCell key={w.id} $current={w.id === currentWeekId}>
													<CountMoneyOptional value={columnTotals[w.id] ?? 0} />
												</GridFooterCell>
											))}
											<GridFooterTotal>
												<CountMoneyOptional value={grandTotal} />
											</GridFooterTotal>
										</>
									)}
								</GridChart>
							</GridScroller>
						)
					})()}
				</GridCard>
			</ListPageShell>

			{editor && !calcMode && (
				<CellEditor
					key={`${editor.weekId}-${editor.projectId}`}
					anchor={editor.rect}
					weekId={editor.weekId}
					weekLabel={editor.weekLabel}
					projectId={editor.projectId}
					projectName={editor.projectName}
					initial={editor.entry}
					onClose={() => setEditor(null)}
				/>
			)}

			{removing && (
				<ConfirmModal
					icon={<VisibilityOffOutlined />}
					iconTone='danger'
					title={`Remove from ${removing.monthLabel}?`}
					description={<RemoveDescription row={removing} />}
					confirmLabel='Remove'
					confirmLoadingLabel='Removing…'
					confirmColor='error'
					onClose={() => setRemoving(null)}
					onConfirm={handleRemove}
					isLoading={isRemoving}
				/>
			)}

			{panelMounted && (
				<CalcPanel $leaving={panelLeaving} role='status' aria-live='polite'>
					<CalcPanelStat>
						<span className='lbl'>Selected</span>
						<span className='val' key={`c-${selectionCount}`}>
							{selectionCount} {selectionCount === 1 ? 'payment' : 'payments'}
						</span>
					</CalcPanelStat>
					<CalcPanelDivider />
					<CalcPanelStat>
						<span className='lbl'>Total</span>
						<span className='val total'>
							<CountMoney value={selectionTotal} duration={420} />
						</span>
					</CalcPanelStat>
					<CalcPanelDivider />
					<CalcPanelBtn
						type='button'
						onClick={clearSelection}
						disabled={selectionCount === 0}
						title='Clear all selected payments'
					>
						<CloseRounded />
						Clear
					</CalcPanelBtn>
					{calcMode && (
						<CalcPanelBtn
							type='button'
							$variant='solid'
							onClick={() => setCalcMode(false)}
							title='Exit selection mode (selection is kept)'
						>
							<DoneAllRounded />
							Done
						</CalcPanelBtn>
					)}
					{!calcMode && selectionCount > 0 && (
						<CalcPanelBtn
							type='button'
							$variant='solid'
							onClick={() => setCalcMode(true)}
							title='Resume selection mode'
						>
							<CalculateOutlined />
							Resume
						</CalcPanelBtn>
					)}
				</CalcPanel>
			)}

			{isFetching && !editor && (
				<div
					style={{
						position: 'fixed',
						top: 12,
						right: 16,
						fontSize: 11,
						color: '#0369a1',
						fontWeight: 600,
						background: 'rgba(255,255,255,0.9)',
						padding: '4px 10px',
						borderRadius: 8,
						border: '1px solid #e0f2fe',
						zIndex: 100,
					}}
				>
					Refreshing…
				</div>
			)}
		</>
	)
}

export default FinancialMonthPage

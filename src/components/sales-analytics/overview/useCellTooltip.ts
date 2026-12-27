import { useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'

const TOOLTIP_DELAY_MS = 500

export interface CellHover<TCell> {
	cell: TCell
	x: number
	y: number
}

/* The tooltip opens only after the pointer has rested on one cell, so
 * sweeping across a grid stays calm. It opens where the pointer is by
 * then and does not follow it. The handlers may live in memoised nodes,
 * hence refs instead of state for the timer and pointer. */
export const useCellTooltip = <TCell>() => {
	const [hover, setHover] = useState<CellHover<TCell> | null>(null)
	const timer = useRef<number>()
	const pointer = useRef({ x: 0, y: 0 })
	useEffect(() => () => window.clearTimeout(timer.current), [])

	const handleMove = (e: MouseEvent) => {
		pointer.current = { x: e.clientX, y: e.clientY }
	}
	const handleEnter = (cell: TCell, e: MouseEvent) => {
		handleMove(e)
		window.clearTimeout(timer.current)
		timer.current = window.setTimeout(
			() => setHover({ cell, ...pointer.current }),
			TOOLTIP_DELAY_MS
		)
	}
	const handleLeave = () => {
		window.clearTimeout(timer.current)
		setHover(null)
	}
	return { hover, handleEnter, handleMove, handleLeave }
}

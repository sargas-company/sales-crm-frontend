/* Cell geometry of the heatmap. The country table draws with the same
 * numbers, so a cell is equally large in both blocks. */

export const CELL_W = 40
export const CELL_H = 32
export const CELL_GAP = 3
export const LEFT_PAD = 48
/* Row labels that carry a date ("Mon · 21 Dec") need more room. */
export const DATED_LEFT_PAD = 96
const HOURS = 24

/** Drawing width of the weekday × hour grid; the SVG scales it to the
 *  card, so on screen a cell is `CELL_W × card width / this`. */
export const weekGridWidth = (leftPad: number): number => leftPad + HOURS * (CELL_W + CELL_GAP)

export const DAILY_RIGHT_PAD = 4

/** Cell size of the 30-day grid, which is drawn 1:1 at `width`. */
export const dailyCellSize = (width: number): { cellW: number; cellH: number } => {
	const usableWidth = Math.max(0, width - DATED_LEFT_PAD - DAILY_RIGHT_PAD)
	const cellW =
		usableWidth > 0
			? Math.max(CELL_W, Math.floor((usableWidth - (HOURS - 1) * CELL_GAP) / HOURS))
			: CELL_W
	return { cellW, cellH: Math.min(cellW, Math.max(CELL_H, Math.round(cellW * 0.75))) }
}

/* Dashed frame around the selected day or days. */
export const PERIOD_FRAME = {
	rx: 8,
	ry: 8,
	fill: 'rgba(2, 132, 199, 0.06)',
	stroke: 'rgba(2, 132, 199, 0.28)',
	strokeWidth: 1,
	strokeDasharray: '4 4',
} as const
export const PERIOD_INK = '#0369a1'

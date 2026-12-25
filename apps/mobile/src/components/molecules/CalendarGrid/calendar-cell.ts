import type { ScreenLayoutKind } from '../../../lib/resolve-screen-layout'

/** 달력 한 칸의 배치 */
interface CalendarCellClasses {
  cell: string
  /** 금액 두 줄을 묶는 상자. 폰은 묶지 않아 없다 */
  amounts: string | null
  income: string
  expense: string
}

// 날짜 원이 24px 인데 그 안의 숫자는 12px 이라 아래로 빈 자리가 남는다. 그만큼 당기되 다 없애지는 않는다.
// 붙여 버리면 날짜와 금액이 한 줄로 뭉친다.
const PHONE_CELL: CalendarCellClasses = {
  cell: 'flex-1 items-center pb-1.5 pt-1',
  amounts: null,
  income: '-mt-0.5 w-full px-1 text-center text-9 leading-3 text-rise-ink',
  expense: 'w-full px-1 text-center text-9 leading-3 text-fall-ink',
}

const MID_CELL: CalendarCellClasses = {
  cell: 'min-w-0 flex-1 items-center gap-0.5 py-2',
  amounts: 'w-full',
  income: 'w-full px-1 text-center text-xs font-bold text-rise-ink',
  expense: 'w-full px-1 text-center text-xs font-bold text-fall-ink',
}

const WIDE_CELL: CalendarCellClasses = {
  cell: 'min-w-0 flex-1 flex-row items-start gap-1.5 py-2 pl-2 pr-2.5',
  amounts: 'min-w-0 flex-1',
  income: 'w-full text-right text-sm font-bold text-rise-ink',
  expense: 'w-full text-right text-sm font-bold text-fall-ink',
}

/** 화면 구간마다의 칸 배치. 중간 폭은 금액이 날짜 아래에, 넓은 폭은 날짜 오른쪽에 선다 */
export const CALENDAR_CELL: Readonly<Record<ScreenLayoutKind, CalendarCellClasses>> = {
  phone: PHONE_CELL,
  'side-rail': PHONE_CELL,
  mid: MID_CELL,
  wide: WIDE_CELL,
}

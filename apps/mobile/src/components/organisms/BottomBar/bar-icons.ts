/**
 * 하단바 칸의 아이콘 표. 바의 칸 그림(`BarGlyph`)과 앱 디자인 시스템의 브라우저 판이 같은 표를 읽는다.
 *
 * 아이콘 배럴만 가져오고 RN 은 가져오지 않는다. 브라우저 판이 이 표를 베끼지 않고 가져다 쓰기 때문이다.
 */
import {
  CalendarCheckIcon,
  CalendarClockIcon,
  CalendarIcon,
  MenuIcon,
  LayoutDashboardIcon,
  ListChecksIcon,
  ProfitIcon,
  SwordsIcon,
  TrendingUpIcon,
  BackpackIcon,
  WalletIcon,
  WrenchIcon,
} from '../../atoms/Icon'
import type { GroupId } from '@maple-routine/core/navigation/bar-groups'
import type { TabRouteName } from '../../../navigation/routes'

/**
 * 아이콘 선 굵기.
 *
 * 크기·간격·라벨은 클래스에 박혀 있는데 이것만 상수인 것은 `strokeWidth` 가 className 이
 * 아니라 프롭이기 때문이다. 항목 아이콘과 ← 가 같은 값을 써야 해서 이름을 준다.
 */
export const ICON_STROKE = 1.5

export type IconComponent = React.ComponentType<{
  className?: string
  color?: string
  fill?: string
  strokeWidth?: number
}>

/**
 * 그룹·하위가 쓰는 아이콘.
 *
 * 컨텐츠·보스·설정과 보스 수익은 앱이 이미 쓰던 그림 그대로다(보스 수익은 커스텀
 * `ProfitIcon`. 도메인 아이덴티티를 임의의 lucide 로 대체하지 않는다).
 */
export const ICONS: Readonly<Record<GroupId | TabRouteName, IconComponent>> = {
  today: LayoutDashboardIcon,
  schedule: CalendarCheckIcon,
  ledger: WalletIcon,
  utility: WrenchIcon,
  // 톱니바퀴는 더보기 머리로 옮겨 갔다. 같은 그림이 두 자리에 있으면 어느 쪽이 설정인지
  // 흐려진다. **자리표시자다** - 사용자가 고를 그림이 정해지면 바꾼다.
  settings: MenuIcon,
  Today: LayoutDashboardIcon,
  Content: ListChecksIcon,
  Boss: SwordsIcon,
  // 시각이 붙은 달력. 스케줄 그룹(`CalendarCheck`)과 한 식구로 읽히게 골랐다.
  Appointments: CalendarClockIcon,
  Profit: ProfitIcon,
  // 가계부 = 장부. 달력 계열(`CalendarCheck` = 스케줄러 그룹)과 겹치지 않게 골랐다.
  Cashbook: CalendarIcon,
  // 오르는 화살표. 기간을 모아 흐름을 보는 자리라 장부(달력)와 갈린다.
  Stats: TrendingUpIcon,
  // 사용자가 고른 그림을 따라 그린 채운 배낭. 꺼진 탭도 채운 모양이다(사용자 지정).
  Inventory: BackpackIcon,
  Utility: WrenchIcon,
  Settings: MenuIcon,
}

/**
 * 활성일 때 면으로 채우는 아이콘. 나머지는 선 그대로 둔다.
 *
 * 채우기가 통하는 것은 안쪽에 의미가 없는 그림뿐이다. fill 과 stroke 가 같은 색이라 안쪽에
 * 선이 있는 아이콘은 채우는 순간 그 선이 통째로 사라진다.
 *
 * 살아남는 것은 대시보드(사각 넷) · 렌치(실루엣 하나) · 검(칼날이 면으로 차고 손잡이 선은
 * 남는다). 무너지는 것은 톱니(가운데 구멍이 메워진다) · 달력·지갑(안쪽 체크·주머니를 잃는다) ·
 * 목록·장부(선뿐이라 채울 면이 없다) · 수익(`ProfitIcon` 은 열린 호로 그린 커스텀이라
 * `fill="none"` 이 규격이다).
 *
 * 아이콘 컴포넌트로 잡는 이유는 같은 그림이 두 자리에 쓰이기 때문이다(today 는 그룹과 페이지,
 * 렌치는 유틸리티 그룹과 페이지). 라우트 키로 잡으면 한쪽만 채워지는 사고가 난다.
 */
const FILLED_ICONS: ReadonlySet<IconComponent> = new Set([
  LayoutDashboardIcon,
  WrenchIcon,
  SwordsIcon,
  // 수익은 우리가 그린 아이콘이라 **채울 자리를 고를 수 있다** - 동전 두 개만 면이 되고 단을
  // 그리는 호는 선으로 남는다.
  //
  // 톱니(`GearIcon`)가 여기서 빠진 것은 그 그림이 하단 바를 떠나 더보기 머리로 갔기 때문이다.
  // 자리를 물려받은 `MenuIcon` 은 선 셋이라 채울 안쪽이 없다.
  ProfitIcon,
])

/** 활성 아이콘이 쓸 `fill`. 채우지 않는 그림은 `none` 그대로다. */
export function activeFill(Icon: IconComponent, active: boolean, accent: string): string {
  return active && FILLED_ICONS.has(Icon) ? accent : 'none'
}

/**
 * 웹 상단 바의 1차 · 2차 메뉴 표와, 주소로 지금 묶음과 칸을 찾는 함수.
 *
 * 묶음과 그 이름은 앱 하단 바(`BAR_GROUPS`)와 같다. 앱을 쓰던 사람이 같은 자리에서 찾게 하려는 것이다. 하위 칸은 웹이 다르다.
 * 거래 내역은 가계부 아래가 아니라 따로 페이지라 칸이 있다. 유틸리티 도구와 보스 관리는 앱에서 도구 목록 · 보스 화면 안의 하위
 * 화면이지만 웹은 2차 메뉴 칸으로 오간다. 인벤토리는 폭 1024 미만에서만 페이지이고 넓은 폭에서는 떠 있는 창이라, 그 칸은 넓은 폭의
 * 2차 메뉴에 보이지 않는다.
 *
 * 주소는 앱 경로 표(`ROUTE_TABLE`)의 `path` 를 쓴다. 저장소 루트의 `__tests__/web-routes.test.ts` 가 견준다.
 */
import { QUICK_LINK_NAMES } from '@maple-routine/core/features/quick-links/config'
import { groupById, type GroupId } from '@maple-routine/core/navigation/bar-groups'
import type { QuickLinkId } from '@maple-routine/core/types/quick-links'

export interface WebMenuSub {
  readonly label: string
  readonly path: string
  /** 폭 1024 미만에서만 페이지인 칸. 넓은 폭의 2차 메뉴가 숨긴다 */
  readonly narrowOnly?: true
}

export interface WebMenuGroup {
  readonly id: GroupId
  readonly label: string
  /** 1차 칸을 누르면 가는 주소. 하위가 있는 묶음은 첫 칸이고, 유틸리티는 도구 목록이다 */
  readonly path: string
  readonly subs: readonly WebMenuSub[]
  /** 비로그인에게 자물쇠로 보이는 묶음. 기기에 쌓인 기록을 보는 묶음이라 로그인해야 열린다 */
  readonly locked: boolean
}

/** 빠른 이동과 같은 이름을 쓴다. 같은 화면을 두 곳에서 다른 이름으로 부르지 않게 하려는 것이다 */
function sub(id: QuickLinkId, path: string): WebMenuSub {
  return { label: QUICK_LINK_NAMES[id].name, path }
}

function group(id: GroupId, path: string, subs: readonly WebMenuSub[], locked = false): WebMenuGroup {
  return { id, label: groupById(id).label, path, subs, locked }
}

export const WEB_MENU: readonly WebMenuGroup[] = [
  group('today', '/today', []),
  group(
    'schedule',
    '/appointments',
    [sub('appointments', '/appointments'), sub('content', '/content'), sub('boss', '/boss'), sub('boss-manage', '/boss/manage')],
    true,
  ),
  group(
    'ledger',
    '/profit',
    [
      sub('profit', '/profit'),
      sub('cashbook', '/cashbook'),
      sub('trade-history', '/cashbook/trades'),
      sub('stats', '/stats'),
      { ...sub('inventory', '/inventory'), narrowOnly: true },
    ],
    true,
  ),
  group('utility', '/utility', [
    sub('maspi', '/utility/maspi'),
    sub('item-split', '/utility/item-split'),
    sub('boss-profit-calculator', '/utility/boss-profit-calculator'),
  ]),
  group('settings', '/settings', []),
]

/** 주소가 그 경로이거나 그 아래인지. `/profitable` 이 `/profit` 에 걸리지 않게 마디 단위로 본다 */
function within(pathname: string, path: string): boolean {
  return pathname === path || pathname.startsWith(`${path}/`)
}

export interface MenuLocation {
  readonly group: WebMenuGroup | null
  readonly sub: WebMenuSub | null
}

/**
 * 주소가 속한 묶음과 2차 칸. 칸을 먼저 찾고 가장 긴 경로가 이긴다(`/cashbook/trades` 는 가계부가 아니라 거래 내역이다).
 * 맞는 칸이 없으면 묶음 주소로 묶음만 고른다. `/` 는 비로그인 홈이라 today 묶음으로 본다.
 */
export function locateMenu(pathname: string): MenuLocation {
  if (pathname === '/') return { group: WEB_MENU[0], sub: null }

  const subs = WEB_MENU.flatMap((candidate) => candidate.subs.map((item) => ({ group: candidate, sub: item })))
    .filter((entry) => within(pathname, entry.sub.path))
    .sort((a, b) => b.sub.path.length - a.sub.path.length)
  if (subs.length > 0) return subs[0]

  return { group: WEB_MENU.find((candidate) => within(pathname, candidate.path)) ?? null, sub: null }
}

export interface SubMenuRow {
  readonly group: WebMenuGroup
  /** 고른 2차 칸의 주소. 커서를 올려 펼친 다른 묶음이면 고른 칸이 없다 */
  readonly selected: string | null
}

/**
 * 상단 바 둘째 줄에 펼칠 2차 메뉴. 커서를 올린 묶음이 지금 묶음보다 앞서고, 2차가 없는 묶음이면 줄을 비운다(`null`).
 * 비로그인에게 잠긴 묶음은 열 수 없는 페이지라 커서를 올려도 펼치지 않는다.
 */
export function subMenuRow(location: MenuLocation, hovered: WebMenuGroup | null, signedIn: boolean): SubMenuRow | null {
  const opensHovered = hovered !== null && hovered !== location.group && (signedIn || !hovered.locked)
  const group = opensHovered ? hovered : location.group
  if (group === null || group.subs.length === 0) return null
  return { group, selected: opensHovered ? null : (location.sub?.path ?? null) }
}

/** 주소의 페이지 제목. 2차 칸이 있으면 그 이름, 없으면 묶음 이름이다. 메뉴에 없는 주소는 `null` */
export function menuTitle(pathname: string): string | null {
  const { group, sub } = locateMenu(pathname)
  return sub?.label ?? group?.label ?? null
}

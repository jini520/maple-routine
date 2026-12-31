import { BAR_GROUPS } from '@maple-routine/core/navigation/bar-groups'

import { locateMenu, subMenuRow, WEB_MENU, type WebMenuGroup } from '../menu'

const ids = (pathname: string) => {
  const { group, sub } = locateMenu(pathname)
  return [group?.id ?? null, sub?.path ?? null]
}

describe('웹 메뉴', () => {
  it('1차 메뉴는 앱 하단 바와 같은 묶음을 같은 차례로 둔다', () => {
    expect(WEB_MENU.map((group) => group.id)).toEqual(BAR_GROUPS.map((group) => group.id))
  })

  it('하위 페이지를 보면 그 묶음과 그 칸을 고른다', () => {
    expect(ids('/profit')).toEqual(['ledger', '/profit'])
    expect(ids('/cashbook/trades')).toEqual(['ledger', '/cashbook/trades'])
    expect(ids('/utility/maspi')).toEqual(['utility', '/utility/maspi'])
  })

  it('가계부 아래의 거래 내역은 가계부가 아니라 거래 내역 칸을 고른다', () => {
    expect(ids('/cashbook')).toEqual(['ledger', '/cashbook'])
    expect(ids('/cashbook/trades')).toEqual(['ledger', '/cashbook/trades'])
  })

  it('스케줄러 2차 칸은 보스 다음에 보스 관리가 서고, 보스 관리 페이지는 보스가 아니라 보스 관리 칸을 고른다', () => {
    const schedule = WEB_MENU.find((group) => group.id === 'schedule')
    expect(schedule?.subs.map((item) => item.label)).toEqual(['파티 스케줄', '컨텐츠', '보스', '보스 관리'])
    expect(ids('/boss')).toEqual(['schedule', '/boss'])
    expect(ids('/boss/manage')).toEqual(['schedule', '/boss/manage'])
  })

  // 넓은 폭의 인벤토리는 페이지가 아니라 떠 있는 창이라, 상단 바가 이 표시로 그 칸을 숨긴다.
  it('수입·지출의 마지막 칸은 인벤토리이고, 1024 미만에만 보이는 칸은 그것 하나다', () => {
    expect(WEB_MENU.find((group) => group.id === 'ledger')?.subs.map((item) => item.label)).toEqual(['보스 수입', '가계부', '거래 내역', '통계', '인벤토리'])
    expect(WEB_MENU.flatMap((group) => group.subs).filter((item) => item.narrowOnly).map((item) => item.path)).toEqual(['/inventory'])
    expect(ids('/inventory')).toEqual(['ledger', '/inventory'])
  })

  it('유틸리티 첫 페이지는 묶음만 고르고 칸은 고르지 않는다', () => {
    expect(ids('/utility')).toEqual(['utility', null])
  })

  it('비로그인 홈은 today 를 고른다', () => {
    expect(ids('/')).toEqual(['today', null])
    expect(ids('/today')).toEqual(['today', null])
  })

  it('더보기 아래 페이지는 더보기를 고른다', () => {
    expect(ids('/settings')).toEqual(['settings', null])
    expect(ids('/settings/app')).toEqual(['settings', null])
  })

  it('메뉴에 없는 주소는 아무 묶음도 고르지 않는다', () => {
    expect(ids('/auth/nexon')).toEqual([null, null])
    expect(ids('/profitable')).toEqual([null, null])
  })

  it('비로그인에게는 기록을 보는 묶음만 잠긴다', () => {
    expect(WEB_MENU.filter((group) => group.locked).map((group) => group.id)).toEqual(['schedule', 'ledger'])
  })
})

describe('2차 메뉴 줄', () => {
  const groupOf = (id: string) => WEB_MENU.find((group) => group.id === id) as WebMenuGroup
  const row = (pathname: string, hovered: string | null, signedIn = true) => {
    const shown = subMenuRow(locateMenu(pathname), hovered === null ? null : groupOf(hovered), signedIn)
    return shown === null ? null : [shown.group.id, shown.selected]
  }

  it('커서가 없으면 지금 묶음의 2차 메뉴를 펼치고 지금 칸을 고른다', () => {
    expect(row('/boss', null)).toEqual(['schedule', '/boss'])
    expect(row('/utility', null)).toEqual(['utility', null])
  })

  it('2차가 없는 묶음과 메뉴에 없는 주소는 줄을 비운다', () => {
    expect(row('/today', null)).toBeNull()
    expect(row('/settings/app', null)).toBeNull()
    expect(row('/auth/nexon', null)).toBeNull()
  })

  it('다른 묶음에 커서를 올리면 그 묶음으로 바꾸고 아무 칸도 고르지 않는다', () => {
    expect(row('/profit', 'schedule')).toEqual(['schedule', null])
    expect(row('/today', 'utility')).toEqual(['utility', null])
  })

  it('2차가 없는 묶음에 커서를 올리면 줄을 비운다', () => {
    expect(row('/profit', 'settings')).toBeNull()
  })

  it('지금 묶음에 커서를 올려도 지금 칸을 그대로 고른다', () => {
    expect(row('/cashbook/trades', 'ledger')).toEqual(['ledger', '/cashbook/trades'])
  })

  it('비로그인이 잠긴 묶음에 커서를 올려도 펼치지 않는다', () => {
    expect(row('/today', 'ledger', false)).toBeNull()
    expect(row('/utility/maspi', 'schedule', false)).toEqual(['utility', '/utility/maspi'])
  })
})

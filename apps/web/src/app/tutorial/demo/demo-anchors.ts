import { NOTICE_KIND_LABELS } from '@maple-routine/core/features/notice/notice-display'
import { DEMO_BOSS_KEY, DEMO_DROP_BOSS_KEY, DEMO_DROP_ITEM_KEY, DEMO_UNCLEARED_KEY } from '@maple-routine/core/features/tutorial/demo/bosses'
import { ADELE, KANG_EUNHO, demoNowOf } from '@maple-routine/core/features/tutorial/demo/characters'
import { demoSaleRecord } from '@maple-routine/core/features/tutorial/demo/loot'
import { DEMO_PARTY_BOSS, demoParties } from '@maple-routine/core/features/tutorial/demo/party'
import type { TutorialAnchor } from '@maple-routine/core/features/tutorial/steps'
import { bossNameOf } from '@maple-routine/core/lib/boss/bosses'
import { dropItemNameOf } from '@maple-routine/core/lib/drop/drop-items'

type Find = (demo: HTMLElement) => (Element | null | undefined)[]

const all = (demo: HTMLElement, selector: string): HTMLElement[] => [...demo.querySelectorAll<HTMLElement>(selector)]

/** 선택자로 찾는 곳 */
const at = (selector: string): Find => (demo) => all(demo, selector)

/** 글자로 찾는 버튼. 이름에 개수가 들어가는 버튼은 정규식으로 찾는다 */
const button = (text: string | RegExp, selector = 'button'): Find => (demo) =>
  all(demo, selector).filter(({ textContent }) => (typeof text === 'string' ? textContent === text : text.test(textContent ?? '')))

/** 폭 구간마다 다른 곳. 중간 폭은 따로 주지 않으면 넓은 폭과 같다 */
const byFrame = (phone: Find, wide: Find, mid: Find = wide): Find => (demo) => {
  const { frame } = demo.dataset
  return (frame === 'phone' ? phone : frame === 'mid' ? mid : wide)(demo)
}

/** 찾은 것을 감싼 요소 */
const around = (find: Find, selector: string): Find => (demo) => find(demo).map((element) => element?.closest(selector))

/** 게임 데이터의 보스 이름. 이 파일을 읽을 때는 표를 받기 전이라 찾을 때 부른다 */
const nameOf = (bossKey: string): string => bossNameOf(bossKey, '')

const manageParty: Find = (demo) => all(demo, `button[aria-label="${nameOf(DEMO_BOSS_KEY)} 파티 인원과 비율 변경"]`)

/** 보스 수입의 보스 줄 */
const profitRow = (bossKey: string): Find => (demo) =>
  all(demo, 'li[data-row="boss"]').filter((row) => row.querySelector(`button[aria-label^="${nameOf(bossKey)} "][aria-label$="드롭 아이템 관리"]`) !== null)

/** 메뉴 서랍에서 묶음 하나와 그 아래의 페이지 */
const drawerGroup = (path: string): Find => (demo) =>
  all(demo, 'nav[aria-label="전체 메뉴"] > ul > li').filter((group) => group.querySelector(`a[href="${path}"]`) !== null)

/** 위 메뉴 아래의 페이지 줄. 좁은 폭의 접는 줄(`foldedRow`)이 같은 이름으로 뒤에 숨어 있다 */
const pageRow = (group: string): Find => (demo) => all(demo, `nav[aria-label="${group} 메뉴"]`).slice(0, 1)
const foldedRow = (group: string): Find => (demo) => all(demo, `nav[aria-label="${group} 메뉴"]`).slice(1)

/** 찾은 것 안의 인벤토리 페이지 링크 */
const inventoryLinkIn = (find: Find): Find => (demo) => find(demo).map((row) => row?.querySelector('a[href="/inventory"]'))

const openMenu = at('button[aria-label="메뉴 열기"]')

/** 가계부의 떠 있는 ＋ */
const floatingAdd = at('button[aria-label="기록 추가"]')

const calculatorLink = 'a[href="/utility/boss-profit-calculator"]'

/** 튜토리얼이 가리키는 곳을 데모 화면에서 찾는 법. 실제 화면의 부품에는 튜토리얼을 위한 표시를 두지 않는다 */
const FIND: Readonly<Partial<Record<TutorialAnchor, Find>>> = {
  'boss-manage-row': around(manageParty, 'section > .grid > div'),
  'boss-manage-party': manageParty,
  'boss-manage-difficulty': (demo) => all(demo, `button[aria-label^="${nameOf(DEMO_BOSS_KEY)} 난이도 "][aria-expanded]`),
  'boss-manage-difficulty-other': (demo) => all(demo, '[role="radiogroup"] [role="radio"][aria-checked="false"]').slice(-1),
  'boss-manage-save': button('저장'),
  'party-size-plus': at('[role="dialog"] button[aria-label="하나 늘리기"]'),
  'party-size-apply': button('적용'),
  'boss-profit-card': byFrame(at(`button[aria-label="${KANG_EUNHO.name} 보스 수입"]`), at(`button[aria-label="${KANG_EUNHO.name} 보스 수입 보기"]`)),
  'boss-profit-row': profitRow(DEMO_BOSS_KEY),
  'boss-profit-change': (demo) => profitRow(DEMO_BOSS_KEY)(demo).map((row) => row?.querySelector('[data-party-summary]')),
  'boss-profit-uncleared': profitRow(DEMO_UNCLEARED_KEY),
  'boss-profit-drop-row': profitRow(DEMO_DROP_BOSS_KEY),
  'boss-profit-drop-add': (demo) => profitRow(DEMO_DROP_BOSS_KEY)(demo).map((row) => row?.querySelector('button[aria-label$="드롭 아이템 관리"] > span:last-child > span')),
  'drop-tile': (demo) => all(demo, `[role="dialog"] button[aria-label="${dropItemNameOf(DEMO_DROP_ITEM_KEY, '')}"]`),
  'boss-profit-manage': button('보스 관리'),
  'boss-profit-total': at('section[aria-label="총 수입"] > div:first-child'),
  'menu-open': openMenu,
  'menu-schedule': at('nav[aria-label="메뉴"] a[href="/appointments"]'),
  'schedule-pages': byFrame(drawerGroup('/appointments'), pageRow('스케줄러')),
  'ledger-pages': byFrame(drawerGroup('/profit'), pageRow('수입·지출')),
  'utility-pages': byFrame(drawerGroup('/utility'), pageRow('유틸리티')),
  'more-notices': (demo) => all(demo, `section[aria-label="${NOTICE_KIND_LABELS.app}"]`).map((column) => column.parentElement),
  'more-guides': (demo) => all(demo, 'section[aria-label="튜토리얼 다시 보기"]').map((column) => column.parentElement),
  'more-settings': at('header a[aria-label="설정"]'),
  'menu-utility': byFrame(openMenu, at('nav[aria-label="메뉴"] a[href="/utility"]')),
  'menu-calculator': byFrame(at(`nav[aria-label="전체 메뉴"] ${calculatorLink}`), at(`nav[aria-label="유틸리티 메뉴"] ${calculatorLink}`)),
  'menu-inventory': byFrame(inventoryLinkIn(foldedRow('수입·지출')), at('[data-inventory-toggle] button'), inventoryLinkIn(pageRow('수입·지출'))),
  'calculator-menu': at('button[aria-label="더 보기"]'),
  'calculator-import': button('스케줄러 데이터 가져오기'),
  'calculator-bosses': at(`section[aria-label="${KANG_EUNHO.name} 보스"]`),
  'calculator-character': (demo) => all(demo, `button[aria-label="${ADELE.name} 주간 수입 보기"], button[aria-label="Lv.${ADELE.level} ${ADELE.name}"]`),
  'calculator-total': at('section[aria-label="주간 보스 예상 수입"]'),
  'calculator-save': button('결과 저장'),
  'calculator-records': at('button[aria-label="계산 기록"]'),
  'calculator-record': (demo) => all(demo, '[role="dialog"] button[aria-label$=" 기록 열기"]').map((open) => open.parentElement),
  'party-add': at('button[aria-label="스케줄 추가"]'),
  'party-repeat': button(/^매주 반복/, '[role="menuitem"]'),
  'party-once': button(/^한 번만/, '[role="menuitem"]'),
  'party-weekly-time': button('매주 시간 정하기', '[role="checkbox"]'),
  'party-time-band': (demo) => all(demo, 'button[aria-label="시작 시각 고르기"]').map((start) => start.closest('div.items-stretch')),
  'party-boss-add': button('보스 추가'),
  'party-boss-tile': (demo) => all(demo, `button[aria-pressed][aria-label="${nameOf(DEMO_PARTY_BOSS.bossKey)}"]`),
  'party-boss-picked': at('button[aria-label$=" 난이도 변경 · 제거"]'),
  'party-boss-capsule': at('[role="dialog"][aria-label="난이도 고르기"]'),
  'party-boss-confirm': button(/^\d+개 추가$/),
  'party-boss-row': (demo) => all(demo, 'button[aria-label$=" 빼기"]').map((remove) => remove.parentElement),
  'party-time-button': at('button[aria-label^="파티 시간 정하기"]'),
  'party-time-row': at('[data-party-time-row]'),
  'party-occurrence': (demo) => {
    const { once, repeated } = demoParties(demoNowOf(new Date()))
    const cardOf = ({ timeKst }: typeof once) => all(demo, `button[aria-label="${timeKst} 스케줄 상세"]`)
    return cardOf(once).length > 0 ? cardOf(once) : cardOf(repeated)
  },
  'sheet-save': button(/^(저장|추가 완료 · \d+개)$/),
  'hunt-character': (demo) => all(demo, '[role="dialog"] button[aria-label="캐릭터 고르기"]').map((open) => open.parentElement),
  'hunt-ground': at('[role="dialog"] [role="group"][aria-label="지역과 사냥터"]'),
  'hunt-sojae': (demo) => all(demo, '[role="dialog"] [role="group"][aria-label="소재"]').map((stepper) => stepper.parentElement),
  'hunt-total': (demo) => all(demo, '[role="dialog"] p').filter(({ textContent }) => textContent?.startsWith('획득 메소')).map((line) => line.parentElement),
  'hunt-fragment': (demo) => all(demo, 'input[aria-label="솔 에르다 조각"]').map((input) => input.closest('label')?.parentElement),
  'cashbook-add': byFrame(floatingAdd, button('기록 추가'), floatingAdd),
  'cashbook-income': button(/^수입/, '[role="menuitem"]'),
  'cashbook-loot-sale': at('[data-cashbook-category="hunt_loot_sale"]'),
  'loot-price': around(at('input[aria-label="솔 에르다 조각 개당 가격"]'), 'label'),
  'cashbook-sale-row': (demo) => all(demo, `[data-ledger-row="${demoSaleRecord(new Date(), true).id}"]`),
  'inventory-fragment': at('ul[aria-label="칸"] button[aria-label^="솔 에르다 조각"]'),
  'inventory-sell': button('판매', '[role="menuitem"]'),
  'account-login': (demo) => all(demo, '[role="dialog"] button[aria-label="넥슨ID 로그인"]').map((login) => login.parentElement),
  'account-add': button('API 키 추가'),
  'account-added': around(button(/^API 키 1 계정 설정/), 'section'),
  'api-key-issue': button('openapi.nexon.com에서 확인', '[role="dialog"] a'),
  'api-key-input': (demo) => all(demo, '#api-key').map((input) => input.parentElement),
  'api-key-confirm': button('확인'),
}

/** 요소를 굴리는 가장 가까운 스크롤 영역. 화면에 붙은 창이나 바닥 고정 영역의 것은 뒤 페이지와 함께 구르지 않아 `null` 이다 */
export function scrollerOf(element: HTMLElement): HTMLElement | null {
  for (let node = element; getComputedStyle(node).position !== 'fixed' && node.parentElement !== null; node = node.parentElement) {
    const parent = node.parentElement
    if (parent.scrollHeight > parent.clientHeight && /auto|scroll/.test(getComputedStyle(parent).overflowY)) return parent
  }
  return null
}

/** 스크롤 영역에서 보이는 위아래 끝. 창에서 잰다. 바닥 고정 영역이 있는 페이지는 그 영역의 위까지다 */
export function seenSpanOf(scroller: HTMLElement): { readonly top: number; readonly bottom: number } {
  const { top, bottom } = scroller.getBoundingClientRect()
  const dock = scroller.querySelector('[data-bottom-dock]')
  return { top, bottom: dock === null ? bottom : Math.min(bottom, dock.getBoundingClientRect().top) }
}

/**
 * 데모 화면에서 그 이름으로 찾은 요소 전부. 제대로 그렸으면 하나다.
 *
 * @param demo `DemoScreen` 의 상자
 */
export function demoAnchorElements(demo: HTMLElement, anchor: TutorialAnchor): HTMLElement[] {
  return (FIND[anchor]?.(demo) ?? []).filter((element) => element instanceof HTMLElement)
}

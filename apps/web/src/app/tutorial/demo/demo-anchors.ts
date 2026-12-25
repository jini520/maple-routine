import { DEMO_BOSS_KEY, DEMO_UNCLEARED_KEY } from '@maple-routine/core/features/tutorial/demo/bosses'
import { ADELE, KANG_EUNHO } from '@maple-routine/core/features/tutorial/demo/characters'
import { demoSaleRecord } from '@maple-routine/core/features/tutorial/demo/loot'
import type { TutorialAnchor } from '@maple-routine/core/features/tutorial/steps'
import { bossNameOf } from '@maple-routine/core/lib/boss/bosses'

type Find = (demo: HTMLElement) => (Element | null | undefined)[]

const all = (demo: HTMLElement, selector: string): HTMLElement[] => [...demo.querySelectorAll<HTMLElement>(selector)]

/** 선택자로 찾는 곳 */
const at = (selector: string): Find => (demo) => all(demo, selector)

/** 글자로 찾는 버튼. 이름에 개수가 들어가는 버튼은 정규식으로 찾는다 */
const button = (text: string | RegExp, selector = 'button'): Find => (demo) =>
  all(demo, selector).filter(({ textContent }) => (typeof text === 'string' ? textContent === text : text.test(textContent ?? '')))

/** 좁은 폭의 데모에서만 다른 곳 */
const narrow = (phone: Find, wide: Find): Find => (demo) => (demo.dataset.frame === 'phone' ? phone : wide)(demo)

/** 찾은 것을 감싼 요소 */
const around = (find: Find, selector: string): Find => (demo) => find(demo).map((element) => element?.closest(selector))

/** 게임 데이터의 보스 이름. 이 파일을 읽을 때는 표를 받기 전이라 찾을 때 부른다 */
const nameOf = (bossKey: string): string => bossNameOf(bossKey, '')

const manageParty: Find = (demo) => all(demo, `button[aria-label="${nameOf(DEMO_BOSS_KEY)} 파티 인원과 비율 변경"]`)

/** 보스 수입의 보스 줄 */
const profitRow = (bossKey: string): Find => (demo) =>
  all(demo, 'li[data-row="boss"]').filter((row) => row.querySelector(`button[aria-label^="${nameOf(bossKey)} "][aria-label$="드롭 아이템 관리"]`) !== null)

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
  'boss-profit-card': at(`button[aria-label="${KANG_EUNHO.name} 보스 수입"]`),
  'boss-profit-row': profitRow(DEMO_BOSS_KEY),
  'boss-profit-change': (demo) => profitRow(DEMO_BOSS_KEY)(demo).map((row) => row?.querySelector('[data-party-summary]')),
  'boss-profit-uncleared': profitRow(DEMO_UNCLEARED_KEY),
  'boss-profit-manage': button('보스 관리'),
  'boss-profit-total': at('section[aria-label="총 수입"] > div:first-child'),
  'menu-utility': narrow(at('button[aria-label="메뉴 열기"]'), at('nav[aria-label="메뉴"] a[href="/utility"]')),
  'menu-calculator': narrow(at(`nav[aria-label="전체 메뉴"] ${calculatorLink}`), at(`nav[aria-label="유틸리티 메뉴"] ${calculatorLink}`)),
  'menu-inventory': at('[data-inventory-toggle] button'),
  'calculator-menu': at('button[aria-label="더 보기"]'),
  'calculator-import': button('스케줄러 데이터 가져오기'),
  'calculator-bosses': at(`section[aria-label="${KANG_EUNHO.name} 보스"]`),
  'calculator-character': (demo) => all(demo, `button[aria-label="${ADELE.name} 주간 수입 보기"], button[aria-label="Lv.${ADELE.level} ${ADELE.name}"]`),
  'calculator-total': at('section[aria-label="주간 보스 예상 수입"]'),
  'party-add': at('button[aria-label="스케줄 추가"]'),
  'party-repeat': button(/^매주 반복/, '[role="menuitem"]'),
  'party-weekly-time': button('매주 시간 정하기', '[role="checkbox"]'),
  'party-time-band': (demo) => all(demo, 'button[aria-label="시작 시각 고르기"]').map((start) => start.closest('div.items-stretch')),
  'party-boss-add': button('보스 추가'),
  'party-boss-tile': (demo) => all(demo, `button[aria-pressed][aria-label="${nameOf(DEMO_UNCLEARED_KEY)}"]`),
  'party-boss-confirm': button(/^\d+개 추가$/),
  'party-time-button': at('button[aria-label^="파티 시간 정하기"]'),
  'party-time-row': at('[data-party-time-row]'),
  'sheet-save': button('저장'),
  'hunt-fragment': (demo) => all(demo, 'input[aria-label="솔 에르다 조각"]').map((input) => input.closest('label')?.parentElement),
  'cashbook-add': button('기록 추가'),
  'cashbook-income': button(/^수입/, '[role="menuitem"]'),
  'cashbook-loot-sale': at('[data-cashbook-category="hunt_loot_sale"]'),
  'loot-price': around(at('input[aria-label="솔 에르다 조각 개당 가격"]'), 'label'),
  'cashbook-sale-row': (demo) => all(demo, `[data-ledger-row="${demoSaleRecord(new Date(), true).id}"]`),
  'inventory-fragment': at('ul[aria-label="칸"] button[aria-label^="솔 에르다 조각"]'),
  'inventory-sell': button('판매', '[role="menuitem"]'),
  'inventory-sale-form': at('[role="dialog"][aria-modal="true"]'),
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

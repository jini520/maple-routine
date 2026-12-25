import type { TutorialAnchor } from '@maple-routine/core/features/tutorial/steps'

const ATTRIBUTE = 'data-tutorial'

/**
 * 튜토리얼이 가리킬 요소에 펼쳐 넣는 속성.
 *
 * @param name `null` 이면 붙이지 않는다. 목록의 한 줄만 가리킬 때 나머지 줄이 준다
 * @example <button {...tutorialAnchor('party-add')} onClick={toggle}>
 */
export function tutorialAnchor(name: TutorialAnchor | null): { readonly [ATTRIBUTE]?: TutorialAnchor } {
  return name === null ? {} : { [ATTRIBUTE]: name }
}

/** 지금 보이는 그 이름의 요소. 가려 둔 페이지에 같은 이름이 있어도 보이는 것을 낸다 */
export function tutorialAnchorElement(name: TutorialAnchor): HTMLElement | null {
  return [...document.querySelectorAll<HTMLElement>(`[${ATTRIBUTE}='${name}']`)].find((element) => element.getClientRects().length > 0) ?? null
}

/** 누른 곳을 감싼 튜토리얼 요소와 그 이름 */
export function pressedTutorialAnchor(target: EventTarget | null): { readonly name: TutorialAnchor; readonly element: Element } | null {
  const element = target instanceof Element ? target.closest(`[${ATTRIBUTE}]`) : null
  return element === null ? null : { name: element.getAttribute(ATTRIBUTE) as TutorialAnchor, element }
}

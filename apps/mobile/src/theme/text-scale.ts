/**
 * 글자 배수를 화면에 거는 훅과 스코프. 배수 값은 core 의 `features/text-size/scale.ts` 가 든다.
 */
import { createContext, createElement, useContext, useSyncExternalStore, type ReactNode } from 'react'
import { getTextScale, subscribeTextScale } from '@maple-routine/core/features/text-size/scale'
import { capTextScale, TEXT_REFERENCE_WIDTH, TEXT_SIZE_SCALE } from '@maple-routine/core/lib/text-size'
import { useScreenLayout } from '../lib/screen-layout'

/** 안쪽 글자만 다른 배수로 그리는 자리. 없으면 `null` 이라 지금 배수를 쓴다. */
const ScopedTextScale = createContext<number | null>(null)

/**
 * 안쪽 글자에 지금 배수 대신 `scale` 을 곱하는 스코프. 글자 크기 페이지가 적용 전의 단계를 보여 줄 때 쓴다.
 *
 * @example <TextScaleScope scale={TEXT_SIZE_SCALE[draft]}>{page}</TextScaleScope>
 */
export function TextScaleScope(props: { scale: number; children: ReactNode }): React.JSX.Element {
  return createElement(ScopedTextScale.Provider, { value: props.scale }, props.children)
}

/** 가장 큰 단계에도 상한이 걸리지 않는 폭. 이보다 넓으면 폭이 달라도 배수가 같다. */
const UNCAPPED_WIDTH = TEXT_REFERENCE_WIDTH * Math.max(...Object.values(TEXT_SIZE_SCALE))

/**
 * 글자 크기에 곱할 배수. 고른 단계에 콘텐츠 폭으로 상한을 걸고, 단계나 상한이 바뀌면 다시 그리게 하는 훅.
 *
 * 오른쪽 레일 화면은 창 폭이 아니라 콘텐츠 폭으로 건다. 글자가 놓이는 폭이 콘텐츠 폭이다. 상한이 걸리는 폭까지만 본다. 태블릿은
 * 돌려도 상한이 걸리지 않아 글자를 다시 그리지 않는다.
 *
 * @param maxScale 칸이 px 로 고정된 글자의 상한. 화면이 넓어도 칸은 그대로라 넘친다
 */
export function useTextScale(maxScale = Infinity): number {
  const contentWidthPx = useScreenLayout((layout) => Math.min(layout.contentWidthPx, UNCAPPED_WIDTH))
  const scoped = useContext(ScopedTextScale)
  const current = useSyncExternalStore(subscribeTextScale, getTextScale)
  return Math.min(capTextScale(scoped ?? current, contentWidthPx), maxScale)
}

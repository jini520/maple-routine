/**
 * 고가 드롭 표시의 그림 수와 그림 뒤 빛. 앱 부품과 앱 디자인 시스템의 브라우저 판이 같은 값으로 그린다.
 *
 * RN 을 가져오지 않는 파일인 것은 브라우저 판이 이 값을 베끼지 않고 가져다 쓰기 때문이다.
 */
import { AURORA } from '@maple-routine/tokens/aurora'

/** 보이는 그림 수. 넘치면 나머지 개수를 `+N` 으로 적는다. */
export const MAX_ICONS = 3

/**
 * 그림 뒤의 거의 안 보이는 오로라 빛. 그림을 덮지 않을 만큼만 옅게 깐다.
 *
 * 지름은 그림(20)보다 커야 가장자리로 번져 보인다. 그림 상자의 왼쪽 위에서 `offset` 만큼 밖으로 나가 그림과 가운데가 같다.
 */
export const ICON_GLOW = {
  size: 30,
  offset: -5,
  stops: [
    { offset: '0%', color: AURORA.cyan, opacity: 0.18 },
    { offset: '50%', color: AURORA.lilac, opacity: 0.08 },
    { offset: '100%', color: AURORA.lilac, opacity: 0 },
  ],
} as const

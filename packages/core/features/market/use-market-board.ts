/**
 * MASPI 목록의 상태. 장비 · 소비를 고르고, 고른 목록을 기준가 차례로 낸다. 앱 목록 화면과 웹 페이지가 같이 쓴다.
 *
 * 둘 다 일반 거래권의 신뢰 시세라 월드는 고르지 않는다. 시세는 아이템을 key 로만 주므로, 이름을 찾을 아이템 표를 받기 전에는 받는 중으로 본다.
 */
import { useState } from 'react'

import type { MarketEntry } from '../../server/market'
import { useGameTable } from '../game-data/sync'
import { byPriceDesc } from './catalog'
import { useMarketItems } from './query'

export const MARKET_KINDS = ['장비', '소비'] as const
export type MarketKind = (typeof MARKET_KINDS)[number]

export interface MarketBoard {
  readonly kind: MarketKind
  readonly selectKind: (kind: MarketKind) => void
  /** 고른 목록. 기준가가 높은 차례다. `undefined` 는 아직 받는 중이다 */
  readonly entries: readonly MarketEntry[] | undefined
  /** 목록 값의 날짜. 아직 모르면 `null` */
  readonly date: string | null
}

/**
 * MASPI 목록의 상태 훅. 장비와 소비 목록은 한 응답에 함께 온다.
 *
 * @example const board = useMarketBoard()
 */
export function useMarketBoard(): MarketBoard {
  const [kind, setKind] = useState<MarketKind>('장비')
  const market = useMarketItems()
  // 웹은 게임 데이터를 페이지보다 늦게 받는다. 그 전에 줄을 세우면 이름 칸에 아이템 key 가 보인다.
  const hasNames = useGameTable('items').items.length > 0
  const entries =
    market === undefined || !hasNames ? undefined : ((kind === '장비' ? market?.equipment : market?.consumable) ?? []).slice().sort(byPriceDesc)

  return { kind, selectKind: setKind, entries, date: market?.date ?? null }
}

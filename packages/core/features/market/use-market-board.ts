/**
 * MASPI 목록의 상태. 장비 · 소비와 소비 월드를 고르고, 고른 목록을 기준가 차례로 낸다. 앱 목록 화면과 웹 페이지가 같이 쓴다.
 *
 * 장비는 일반 거래권의 신뢰 시세 하나라 고르는 것이 없다. 소비는 월드마다 따로라 월드를 고른다. 고르개의 처음 값은 대표 캐릭터의
 * 월드이고, 고른 월드는 기억하지 않는다.
 */
import { useState } from 'react'

import { getCurrentKstDateKey } from '../../lib/scheduler/reset-clock'
import type { WorldEntry } from '../../lib/world/worlds'
import type { MarketEntry } from '../../server/market'
import { useGameTable } from '../game-data/sync'
import { byPriceDesc, initialWorldKey, openWorlds } from './catalog'
import { useMarketItems } from './query'
import { useRepresentativeWorldKey } from './representative'

export const MARKET_KINDS = ['장비', '소비'] as const
export type MarketKind = (typeof MARKET_KINDS)[number]

/** 장비 시세는 일반 거래권 하나라 서버가 월드를 보지 않는다. 상세 쿼리가 월드마다 갈리지 않게 이 값으로 부른다 */
export const EQUIPMENT_SCOPE = 'general'

export interface MarketBoard {
  readonly kind: MarketKind
  readonly selectKind: (kind: MarketKind) => void
  /** 소비 월드 고르개의 월드. 지금 열린 월드를 게임 데이터 차례로 둔다 */
  readonly worlds: readonly WorldEntry[]
  /** 소비 월드. 고르기 전에는 대표 캐릭터의 월드이고, 월드 표가 비었으면 `null` 이다 */
  readonly world: string | null
  readonly selectWorld: (world: string) => void
  /** 고른 목록. 기준가가 높은 차례다. `undefined` 는 아직 받는 중이다 */
  readonly entries: readonly MarketEntry[] | undefined
  /** 줄의 상세 시세를 부를 월드. 장비는 `general` 이다 */
  readonly scope: string
  /** 목록 값의 날짜. 아직 모르면 `null` */
  readonly date: string | null
}

/**
 * MASPI 목록의 상태 훅. 목록 쿼리는 소비 월드로 부르고 장비 목록도 그 응답에 함께 온다.
 *
 * @example const board = useMarketBoard()
 */
export function useMarketBoard(): MarketBoard {
  const [kind, setKind] = useState<MarketKind>('장비')
  const [pickedWorld, setPickedWorld] = useState<string | null>(null)
  // 웹은 게임 데이터를 페이지보다 늦게 받는다. 월드 표가 바뀌면 다시 그려 고르개를 채운다.
  useGameTable('worlds')
  const worlds = openWorlds(getCurrentKstDateKey(new Date()))
  const representativeWorld = useRepresentativeWorldKey()
  // 고르기 전에는 대표 캐릭터의 프로필이 늦게 와도 따라간다.
  const world = pickedWorld ?? initialWorldKey(worlds, representativeWorld)
  const market = useMarketItems(world)
  const entries =
    market === undefined ? undefined : (kind === '장비' ? (market?.equipment ?? []) : (market?.consumable.items ?? [])).slice().sort(byPriceDesc)

  return {
    kind,
    selectKind: setKind,
    worlds,
    world,
    selectWorld: setPickedWorld,
    entries,
    scope: kind === '장비' ? EQUIPMENT_SCOPE : (world ?? EQUIPMENT_SCOPE),
    date: market?.date ?? null,
  }
}

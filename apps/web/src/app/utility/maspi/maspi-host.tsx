'use client'

import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useGameTable } from '@maple-routine/core/features/game-data/sync'
import type { MarketPeriod } from '@maple-routine/core/features/market/format'
import { useMarketItem, useMaspi } from '@maple-routine/core/features/market/query'
import { useMarketBoard } from '@maple-routine/core/features/market/use-market-board'
import { useState } from 'react'

import { MaspiBody, shownItemKey } from '../../../components/templates/MaspiBody'

/**
 * MASPI 페이지의 배선. 로그인 없이 연다. 목록의 상태는 앱과 같은 core 훅이 내고, 여기에는 오른쪽 상세의 아이템과 기간만 있다.
 *
 * 아이템 이름과 그림은 게임 데이터의 아이템 표에서 찾는다. 웹은 그 표를 페이지보다 늦게 받아서, 받으면 다시 그려 key 자리에 이름을 세운다.
 */
export function MaspiHost() {
  const faq = useFaqSheet('utility-maspi')
  const maspi = useMaspi()
  const board = useMarketBoard()
  useGameTable('items')
  useGameTable('assets')
  const [picked, setPicked] = useState<string | null>(null)
  // 아이템을 바꿔도 기간은 남는다. 같은 기간으로 아이템끼리 견주게 하려는 것이다.
  const [period, setPeriod] = useState<MarketPeriod>('30일')
  const selectedKey = shownItemKey(board.entries, picked)
  const detail = useMarketItem(selectedKey === null ? null : { itemKey: selectedKey, world: board.scope })

  return (
    <MaspiBody
      faq={faq}
      maspi={maspi}
      board={board}
      selectedKey={selectedKey}
      onSelect={setPicked}
      detail={detail}
      period={period}
      onPeriod={setPeriod}
    />
  )
}

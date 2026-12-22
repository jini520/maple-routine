'use client'

import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useGameTable } from '@maple-routine/core/features/game-data/sync'
import type { MarketPeriod } from '@maple-routine/core/features/market/format'
import { useMarketItem, useMaspi } from '@maple-routine/core/features/market/query'
import { useMarketBoard } from '@maple-routine/core/features/market/use-market-board'
import { useCallback, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import { MaspiBody, shownItemKey } from '../../../components/templates/MaspiBody'
import { useFrame } from '../../../frame/use-frame'
import { releasePageEntry, useBackClosesPage } from '../../../navigation/back-closes-page'

/**
 * MASPI 페이지의 배선. 로그인 없이 연다. 목록의 상태는 앱과 같은 core 훅이 내고, 여기에는 오른쪽 상세의 아이템과 기간만 있다.
 *
 * 그림 주소는 게임 데이터의 그림 표에서 찾는다. 웹은 그 표를 페이지보다 늦게 받아서, 받으면 다시 그려 그림을 세운다.
 *
 * 좁은 폭에서 줄을 누르면 그 아이템의 상세 페이지를 연다. 주소는 그대로이고 방문 기록을 하나 더해, 휴대폰의 뒤로 가기와 제목 줄의 ← 가
 * 모두 목록으로 돌아온다. 더하지 않으면 뒤로 가기가 MASPI 를 떠난다. 새로 고치면 목록이다.
 */
export function MaspiHost() {
  const faq = useFaqSheet('utility-maspi')
  const maspi = useMaspi()
  const board = useMarketBoard()
  useGameTable('assets')
  const [picked, setPicked] = useState<string | null>(null)
  // 아이템을 바꿔도 기간은 남는다. 같은 기간으로 아이템끼리 견주게 하려는 것이다.
  const [period, setPeriod] = useState<MarketPeriod>('30일')
  const selectedKey = shownItemKey(board.entries, picked)
  const detail = useMarketItem(selectedKey)
  const phone = useFrame() === 'phone'
  // 좁은 폭에서 연 상세 페이지. 폰을 가로로 돌려 중간 폭이 되어도 켜 두어, 더한 방문 기록 칸을 뒤로 가기가 걷으면 상세가 닫힌다.
  const [detailOpen, setDetailOpen] = useState(false)
  // 상세 페이지를 연 때의 목록 스크롤 위치. 목록으로 돌아오면 그 위치에서 보인다.
  const listScroll = useRef(0)
  const backToList = useCallback(() => {
    // 목록을 먼저 그려야 그 높이에서 연 때의 위치로 굴릴 수 있다.
    flushSync(() => setDetailOpen(false))
    window.scrollTo(0, listScroll.current)
  }, [])
  useBackClosesPage(detailOpen, backToList)

  const select = (itemKey: string) => {
    setPicked(itemKey)
    if (!phone) return
    listScroll.current = window.scrollY
    window.scrollTo(0, 0)
    setDetailOpen(true)
  }

  return (
    <MaspiBody
      faq={faq}
      maspi={maspi}
      board={board}
      selectedKey={selectedKey}
      onSelect={select}
      detail={detail}
      period={period}
      onPeriod={setPeriod}
      onBackToList={
        phone && detailOpen
          ? () => {
              releasePageEntry()
              backToList()
            }
          : undefined
      }
    />
  )
}

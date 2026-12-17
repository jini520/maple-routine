'use client'

import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { loadMesoUnits } from '@maple-routine/core/features/input-card/meso-unit'
import { copyTransfer, useItemSplit } from '@maple-routine/core/features/item-split/use-item-split'
import { useEffect, useState } from 'react'

import { ItemSplitBody } from '../../../components/templates/ItemSplitBody'

/** 계산기 상태를 든 본문. 앱과 같은 core 훅이 처음 값과 정산 금액을 낸다 */
function ItemSplitContent() {
  const faq = useFaqSheet('utility-item-split')
  const split = useItemSplit()
  return <ItemSplitBody faq={faq} split={split} onCopy={(transfer) => void copyTransfer(transfer)} />
}

/**
 * 판매 분배금 계산기의 배선. 로그인 없이 열고, 결과는 저장하지 않는다.
 *
 * 고른 단위는 부팅이 저장소에서 읽어 오는데, 이 페이지로 바로 들어오면 그 읽기가 첫 그림보다 늦다. 그래서 단위를 다 읽은 뒤 본문을 한 번
 * 다시 세워 기억한 단위로 연다. 다시 세우면 그 사이 친 값은 사라지지만, 읽기가 첫 그림 바로 뒤에 끝나서 칠 틈이 없다.
 */
export function ItemSplitHost() {
  const [unitsLoaded, setUnitsLoaded] = useState(false)
  useEffect(() => {
    let alive = true
    void loadMesoUnits().then(() => {
      if (alive) setUnitsLoaded(true)
    })
    return () => {
      alive = false
    }
  }, [])
  return <ItemSplitContent key={unitsLoaded ? 'loaded' : 'boot'} />
}

'use client'

import type { ReactNode } from 'react'

import type { FrameKind } from '../../frame/frame-boot'
import { useFrame } from '../../frame/use-frame'

/** 통계의 카드 여덟 */
export interface StatsCards {
  readonly net: ReactNode
  readonly trend: ReactNode
  readonly characters: ReactNode
  readonly income: ReactNode
  readonly bosses: ReactNode
  readonly expense: ReactNode
  readonly hunt: ReactNode
  readonly cumulative: ReactNode
}

/** 구간마다의 카드 차례. 좁음은 앱 `StatsScreen` 과 같다 */
const ORDER: Record<FrameKind, readonly (keyof StatsCards)[]> = {
  wide: ['net', 'trend', 'characters', 'income', 'bosses', 'expense', 'hunt', 'cumulative'],
  mid: ['net', 'trend', 'characters', 'income', 'expense', 'bosses', 'hunt', 'cumulative'],
  phone: ['net', 'trend', 'characters', 'income', 'expense', 'hunt', 'bosses', 'cumulative'],
}

const FULL = 'col-span-6 mid:col-span-full phone:col-span-1'
const HALF = 'col-span-3 mid:col-span-full phone:col-span-1'
const THIRD = 'col-span-2 mid:col-span-1 phone:col-span-1'

/** 카드마다의 폭. 넓음은 여섯 칸 가운데 몇 칸, 중간은 본문 전체 폭이거나 두 열의 한 칸이다 */
const SPAN: Record<keyof StatsCards, string> = {
  net: FULL,
  trend: HALF,
  characters: HALF,
  income: THIRD,
  bosses: 'col-span-4 mid:col-span-full phone:col-span-1',
  expense: THIRD,
  hunt: THIRD,
  cumulative: THIRD,
}

/**
 * 통계 카드 여덟의 배치. 넓은 폭은 네 줄(순수익 / 추이 | 캐릭터별 / 수입 내역 | 보스별 수입 두 배 폭 / 지출 내역 | 사냥 수입 | 누적
 * 순수익), 중간 폭은 도넛 둘과 사냥 수입 | 누적 순수익만 두 열, 좁은 폭은 앱처럼 한 줄에 하나다. 한 줄의 카드는 같은 높이로 늘어난다.
 *
 * 중간 폭의 두 열은 한 칸이 315 이상일 때만이다. 그보다 좁으면 도넛의 바깥 글자와 누적 시작 날짜가 옆의 글자와 겹친다. 읽는 동안의 막대
 * 자리도 이 격자에 놓아, 값이 들어올 때 카드가 움직이지 않는다.
 *
 * @example <StatsCardGrid cards={cards} />
 */
export function StatsCardGrid({ cards }: { readonly cards: StatsCards }) {
  // 카드마다 key 를 두어 구간이 바뀌어도 같은 카드가 옮겨 간다. 새로 만들면 카드에서 고른 보기가 처음으로 돌아간다.
  return (
    <div className="grid grid-cols-6 gap-4 mid:grid-cols-[repeat(auto-fit,minmax(315px,1fr))] phone:grid-cols-1 phone:gap-2">
      {ORDER[useFrame()].map((name) => (
        <div key={name} className={SPAN[name]}>
          {cards[name]}
        </div>
      ))}
    </div>
  )
}

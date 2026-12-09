/** 파티 인원 모달의 세그먼트 조각과 비율 씨앗. 앱 부품과 디자인 시스템의 브라우저 판이 함께 읽는 값 */
import { sharePercentText } from '@maple-routine/core/lib/boss/party-shares'

import type { PartyModalShares } from './PartySizeModal'

/**
 * 고를 수 있는 송금 수수료. `0%` 는 **경매장을 안 거치는 약속**이다(그때는 차액을 그대로 보낸다).
 *
 * 글자가 곧 값이다. `Segment` 가 문자열만 받아서 읽을 때 `%` 를 뗀다.
 */
export const FEE_OPTIONS = ['0%', '3%', '5%'] as const

/**
 * 비율로 갈아탈 때 놓이는 값. **`2 / 3`(66.667%)** 이다.
 *
 * 반반으로 두면 2인 균등과 한 메소도 안 다른 값이라, 비율을 켜 놓고 아무것도 안 고른
 * 상태가 켜기 전과 같아진다. 저장 칸에도 2 · 3 그대로 들어가 정확한 2/3 으로 센다.
 */
export const SEED_SHARES = { myShare: 2, sharesTotal: 3 }

/** 분배를 가르는 세 조각. 글자가 곧 상태다. */
export const SPLIT_OPTIONS = ['기본', '비율', '제외'] as const

/** 비율을 끄면 칸을 전부 비운다. 균등으로 되돌리는 방법은 이것 하나다. */
export const NO_SHARES: PartyModalShares = {
  crystalMyShare: null,
  crystalSharesTotal: null,
  splitFeePercent: null,
}

/** 칸에 적을 % 글자. 비율이 없으면 비율로 갈아탈 때 놓일 값이다. */
export function percentTextOf(shares: PartyModalShares): string {
  return sharePercentText(
    shares.crystalMyShare ?? SEED_SHARES.myShare,
    shares.crystalSharesTotal ?? SEED_SHARES.sharesTotal,
  )
}

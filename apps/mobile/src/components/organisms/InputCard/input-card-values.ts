/** 입력 카드의 치수 · 세그먼트 조각 · 비율 씨앗 · 수수료 글자. 앱 부품과 디자인 시스템의 브라우저 판이 함께 읽는 값 */
import { appImage, solErdaFragmentIcon } from '@maple-routine/core/lib/assets/asset-lookup'
import { sharePercentText } from '@maple-routine/core/lib/boss/party-shares'
import { MESO_UNITS, MESO_UNIT_LABELS } from '@maple-routine/core/lib/meso-input/meso-unit'
import type { ShadowLayer } from '@maple-routine/core/lib/shadow'
import type { FeeSeed, InputCardIcon, ShareSpec } from '@maple-routine/core/types/input-card'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import type { MesoUnit } from '@maple-routine/core/types/meso-unit'

/** 목록 한 줄의 높이. 목록 자리는 세 줄과 넷째 줄의 반이라, 넷째 줄이 반만 보여 목록이 스크롤된다는 것을 알린다. */
export const SUGGESTION_ROW_HEIGHT = 42
export const SUGGESTION_LIST_HEIGHT = SUGGESTION_ROW_HEIGHT * 3.5

/** 값 칸의 초점 표시. 테마색으로 둘레에 고르게 번지는 옅은 그림자. 아래로 밀면 위쪽 둘레가 비어 고른 표시가 안 된다. */
export const FOCUS_SHADOW: ShadowLayer = { opacity: 0.35, radius: 6, y: 0 }

/** 칩이 작아진 만큼 누를 자리를 위아래로 넓힌다. 시각 크기는 24 이고 실제 타깃은 40 이다. */
export const CHIP_HIT_SLOP = { top: 8, bottom: 8, left: 2, right: 2 }

/** 수수료 세그먼트의 조각. `없음` 은 요율을 비운 것 */
export const FEE_OPTIONS = ['없음', '3%', '5%'] as const

/** 분배 방식. `기본` 은 인원으로 균등하게 나누고 `비율` 은 내 비율과 합으로 나눈다. */
export const SPLIT_OPTIONS = ['기본', '비율'] as const

/** 비율을 아직 안 정한 기록이 `비율` 로 갈아탈 때 놓이는 값. 파티 모달과 같은 `2 : 1`(66.7%)이다. */
export const SEED_RATIO = { myShare: 2, sharesTotal: 3 }

/**
 * `비율` 칸의 씨앗. 내 비율이 1 이면 인원으로 균등하게 나눈 기록이라 비율을 정한 적이 없고,
 * 그 자리에는 `SEED_RATIO` 가 놓인다. 저장된 합을 그대로 쓰면 첫 화면이 `1/N`(33.3% 등)로 서서
 * 이미 고른 값처럼 읽힌다.
 */
export function ratioSeedOf(share: ShareSpec | undefined): { myShare: number; sharesTotal: number } {
  if (share === undefined || share.mode !== 'ratio') return SEED_RATIO
  return { myShare: share.myShare, sharesTotal: share.sharesTotal }
}

/** % 칸에 적을 글자. 비율을 셋째 자리까지 적는다(`2 / 3` → `66.667`). */
export function percentTextOf(ratio: { myShare: number; sharesTotal: number }): string {
  return sharePercentText(ratio.myShare, ratio.sharesTotal)
}

/** 수수료 줄 하나가 지금 쓰는 요율. 자동이면 그 등급 요율이고, 등급을 모르면 없음이다. */
export function feePercentNow(fee: FeeSeed, autoFee: { percent: number } | null): number | null {
  return fee.auto ? (autoFee?.percent ?? null) : fee.percent
}

/** 수수료 요약 줄의 요율 글자. 없으면 `없음` 이다. 세그먼트의 `없음` 과 같은 말이다. */
export function feeSummaryOf(fee: FeeSeed, autoFee: { percent: number } | null): string {
  const percent = feePercentNow(fee, autoFee)
  return percent === null ? '없음' : `${percent}%`
}

/** 요율에서 세그먼트 조각으로. 3 · 5 가 아니면 `없음` */
export function feeOptionOf(percent: number | null): (typeof FEE_OPTIONS)[number] {
  return percent === 3 ? '3%' : percent === 5 ? '5%' : '없음'
}

/** 세그먼트 조각에서 요율로. `없음` 은 `null` */
export function feePercentOf(option: (typeof FEE_OPTIONS)[number]): number | null {
  return option === '없음' ? null : Number(option.replace('%', ''))
}

/** 표식 이름에서 그림으로. 그림을 그대로 넘겼으면 그것이 답이다. 없는 그림은 없는 채로 둔다. */
export function iconSourceOf(icon: InputCardIcon | undefined): ImageAssetRef | null {
  if (icon === undefined) return null
  if (icon === 'meso') return appImage('meso_pouch')
  if (icon === 'fragment') return solErdaFragmentIcon()
  return icon
}

/** 세그먼트 글자에서 단위로. */
export const UNIT_BY_LABEL = Object.fromEntries(MESO_UNITS.map((unit) => [MESO_UNIT_LABELS[unit], unit])) as Record<
  string,
  MesoUnit
>
export const UNIT_OPTIONS = MESO_UNITS.map((unit) => MESO_UNIT_LABELS[unit])

/** 여러 줄 칸의 줄 높이. 칸 높이와 줄 수 셈이 이 값 하나를 봐야 줄이 안 잘린다. */
export const MULTILINE_LINE_HEIGHT = 22
/** 여러 줄 칸이 보이는 줄 수의 범위. 넷을 넘으면 카드가 키보드 위 공간을 넘어 화면 위로 나간다. */
export const MULTILINE_MIN_LINES = 3
export const MULTILINE_MAX_LINES = 4

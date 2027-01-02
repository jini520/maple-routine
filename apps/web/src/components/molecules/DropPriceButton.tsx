'use client'

import { Tag } from 'lucide-react'

import { useFrame } from '../../frame/use-frame'
import { CountBadge } from '../atoms/CountBadge'
import { FLOATING_BUTTON_ICON, FloatingButton } from '../atoms/FloatingButton'

/**
 * 아이템 가격 입력 창을 여는 버튼. 1024 미만은 앱의 `DropPriceFab` 처럼 떠 있고 안의 태그가 6초마다 흔들린다. 넓은 폭은 보스 수입 제목 줄의
 * 글자 버튼이다. 캐릭터가 많으면 레일 아래 버튼이 밀려 안 보여서다.
 *
 * 오른쪽 위에 보고 있는 주의 가격 미입력 건수가 선다. 모르는 수(`null`)와 0 은 배지를 세우지 않는다. 배지가 `9+` 여도 화면 읽기 도구는
 * 실제 수를 읽는다.
 *
 * @example <DropPriceButton unpriced={useUnpricedDropCount(periodKey)} onClick={open} />
 */
export function DropPriceButton({ unpriced, onClick }: { readonly unpriced: number | null; readonly onClick: () => void }) {
  const showsBadge = unpriced !== null && unpriced > 0
  const label = showsBadge ? `아이템 가격 입력, 미입력 ${unpriced}건` : '아이템 가격 입력'
  if (useFrame() !== 'wide') {
    return (
      <FloatingButton label={label} count={unpriced ?? 0} onClick={onClick}>
        {/* 축은 태그의 구멍(24 격자의 7.5, 7.5) 자리다. */}
        <Tag {...FLOATING_BUTTON_ICON} className="origin-[31%_31%] animate-tag-swing motion-reduce:animate-none" />
      </FloatingButton>
    )
  }
  return (
    <span className="relative flex shrink-0 pt-[3px] pr-[3px]">
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className="flex h-[30px] items-center gap-[5px] rounded-full bg-accent pr-[13px] pl-[11px] text-sm font-semibold whitespace-nowrap text-on-accent hover:brightness-95"
      >
        <Tag size={16} strokeWidth={2} aria-hidden="true" />
        아이템 가격 입력
      </button>
      {showsBadge ? <CountBadge count={unpriced} className="absolute -top-0.5 right-0" /> : null}
    </span>
  )
}

import { TOOL_CARDS } from '@maple-routine/core/constants/tool-cards'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { History, LogIn } from 'lucide-react'
import type { ReactNode } from 'react'

import { useFrame } from '../../frame/use-frame'
import { Spinner } from '../atoms/Spinner'
import { EmptyState } from '../molecules/EmptyState'
import { LoadingState } from '../molecules/LoadingState'
import { CharacterRailList } from '../organisms/CharacterRail'
import { PageTitleRow } from '../organisms/PageTitleRow'

/**
 * 본문의 상태.
 *
 * - `loading`: 로그인 · 캐릭터 · 기록을 읽는 동안
 * - `signedOut`: 로그인하지 않았다. 계산기는 추적하는 캐릭터의 보스로 세서 셀 것이 없다
 * - `noCharacter`: 추적하는 캐릭터가 없다
 * - `ready`: 합계 카드 · 캐릭터 카드 목록 · 보스 카드
 */
export type CalculatorBodyState = 'loading' | 'signedOut' | 'noCharacter' | 'ready'

/**
 * 주간 보스 수입 계산기의 본문. 제목 줄 아래 왼쪽 360 열(합계 카드 · 캐릭터 카드 목록)과 오른쪽 보스 카드다. `결과 저장` 은 앱의 바닥 고정 영역 대신 제목
 * 줄에 선다. 읽는 동안에는 `계산 기록` 만, 로그인 전에는 버튼 없이 제목만 둔다.
 *
 * 중간 폭은 위에서부터 합계 카드 · 옆으로 미는 초상화 레일 · 보스 카드다. 360 열을 두면 보스 카드가 396 이라 보스 줄 두 열이 들어가지
 * 않는다. 좁은 폭은 같은 차례에 바닥 고정 영역(`saveBar`)을 더한 앱 화면의 짜임이고, `결과 저장` 은 그 영역에만 선다. 제목 줄의
 * `계산 기록` 은 좁은 폭에서 글자를 숨긴 아이콘 원이다. 읽는 중의 구운 HTML 에도 서는 버튼이라 CSS 의 구간 변형으로 모양을 바꾼다.
 *
 * @example <BossProfitCalculatorBody faq={faq} state="ready" onOpenRecords={…} onSave={…} totalCard={…} characterCards={…} bossCard={…} saveBar={…} />
 */
export function BossProfitCalculatorBody({
  faq,
  state,
  onOpenRecords,
  onSave,
  saving = false,
  totalCard,
  characterCards,
  bossCard,
  saveBar,
}: {
  readonly faq: FaqSheetContent | null
  readonly state: CalculatorBodyState
  readonly onOpenRecords: () => void
  readonly onSave: () => void
  /** 결과 저장의 답을 기다리는 중. 제목 줄의 `결과 저장` 이 글자 대신 스피너를 그리고 눌리지 않는다 */
  readonly saving?: boolean
  /** `ready` 의 세 자리 */
  readonly totalCard?: ReactNode
  /** `CalculatorCharacterCard` 들. 목록(`ul`)은 여기서 감싼다 */
  readonly characterCards?: ReactNode
  readonly bossCard?: ReactNode
  /** 좁은 폭의 바닥 고정 영역(`CalculatorSaveBar`) */
  readonly saveBar?: ReactNode
}) {
  const frame = useFrame()
  let content: ReactNode
  if (state === 'loading') content = <LoadingState size="page" message="불러오고 있어요" />
  else if (state === 'signedOut')
    content = <EmptyState icon={LogIn} title="로그인하면 계산할 수 있어요" description="추적하는 캐릭터의 보스로 수입을 세요." radius={14} />
  else if (state === 'noCharacter')
    content = (
      <p className="rounded-[14px] bg-panel px-[22px] py-5 text-sm text-text-muted">
        캐릭터를 먼저 선택해주세요. 설정의 ‘캐릭터 관리’에서 추가할 수 있어요.
      </p>
    )
  else if (frame !== 'wide')
    content = (
      <div className="flex flex-col gap-4">
        {totalCard}
        <CharacterRailList label="캐릭터">{characterCards}</CharacterRailList>
        {bossCard}
        {frame === 'phone' ? saveBar : null}
      </div>
    )
  else
    content = (
      <div className="flex items-start gap-4">
        <div className="flex w-[360px] shrink-0 flex-col gap-4">
          {totalCard}
          <ul aria-label="캐릭터" className="flex flex-col gap-2.5">
            {characterCards}
          </ul>
        </div>
        {bossCard}
      </div>
    )

  return (
    <div className="flex flex-col gap-4 phone:px-4">
      <PageTitleRow title={TOOL_CARDS.bossProfit.name} faq={faq}>
        {state === 'signedOut' ? null : (
          <button
            type="button"
            aria-label="계산 기록"
            onClick={onOpenRecords}
            className="flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-field px-3.5 text-sm font-semibold text-text hover:bg-hover phone:w-9 phone:px-0"
          >
            <History size={16} strokeWidth={2} aria-hidden="true" className="phone:size-[18px]" />
            <span className="phone:hidden">계산 기록</span>
          </button>
        )}
        {state === 'ready' && frame !== 'phone' ? (
          <button
            type="button"
            disabled={saving}
            aria-busy={saving}
            onClick={onSave}
            className="relative flex h-9 shrink-0 items-center rounded-full bg-accent px-3.5 text-sm font-semibold text-on-accent hover:brightness-105"
          >
            {/* 글자를 지우면 버튼 폭이 바뀐다. 숨기기만 하고 자리를 둔다 */}
            <span className={saving ? 'invisible' : undefined}>결과 저장</span>
            {saving ? (
              <span className="absolute inset-0 flex items-center justify-center">
                <Spinner size={16} inButton />
              </span>
            ) : null}
          </button>
        ) : null}
      </PageTitleRow>
      {content}
    </div>
  )
}

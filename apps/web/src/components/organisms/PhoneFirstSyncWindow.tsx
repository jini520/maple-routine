'use client'

import { RefreshCw } from 'lucide-react'

import { Button } from '../atoms/Button'
import { InsetNote } from '../molecules/InsetRow'
import { ModalHeader } from '../molecules/ModalHeader'
import { ModalFrame } from './ModalFrame'

const TITLE = '휴대폰 앱에서 기록을 먼저 올려 주세요'

/** 휴대폰에서 할 일. 둘째 줄의 설명은 휴대폰의 처음 동기화 잠금 화면 설명과 같다. 사용자가 휴대폰에서 같은 글을 본다 */
const STEPS: readonly { title: string; description: string }[] = [
  { title: '휴대폰에서 메이플 루틴을 열어 주세요', description: '업데이트하라고 나오면 업데이트한 뒤 열어 주세요' },
  { title: '기록 동기화가 끝날 때까지 기다려 주세요', description: '처음 한 번만 해요. 끝나면 앱이 열려요' },
  { title: '이 창으로 돌아와 주세요', description: '기록이 동기화되면 이 창이 자동으로 넘어가요' },
]

/**
 * 휴대폰이 아직 기록을 올리지 않은 기존 사용자에게 캐릭터 설정 대신 세우는 480 창. 휴대폰에서 할 일을 번호 줄 셋으로 보인다.
 *
 * 캐릭터 설정처럼 마쳐야 넘어가는 창이라 X 도 뒤로도 없다. 나가는 길은 `휴대폰 없이 웹에서 시작하기` 다.
 *
 * @example
 * <PhoneFirstSyncWindow notYet={notYet} checking={checking} onRecheck={recheck} onStartWithoutPhone={startWithoutPhone} />
 */
export function PhoneFirstSyncWindow({
  notYet,
  checking,
  onRecheck,
  onStartWithoutPhone,
}: {
  /** `다시 확인` 을 눌렀는데 아직이다. 단추 위에 안쪽 안내를 띄운다 */
  readonly notYet: boolean
  /** 다시 묻는 중. `다시 확인` 이 대기한다 */
  readonly checking: boolean
  readonly onRecheck: () => void
  readonly onStartWithoutPhone: () => void
}) {
  return (
    <ModalFrame width={480} label={TITLE} className="gap-4 rounded-[28px] p-[22px]">
      <ModalHeader icon={RefreshCw} tone="accent" title={TITLE} description="앱에서 쓰던 기록이 아직 휴대폰에만 있어요" />
      <ol className="flex flex-col gap-1.5">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex items-start gap-2.5 rounded-[10px] bg-field px-3 py-2.5">
            <span
              aria-hidden="true"
              className="flex size-[18px] shrink-0 items-center justify-center rounded-full bg-accent-soft text-11 font-bold text-accent-ink"
            >
              {index + 1}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-xs font-bold text-text">{step.title}</span>
              <span className="text-xs break-keep text-text-muted">{step.description}</span>
            </span>
          </li>
        ))}
      </ol>
      {notYet ? (
        <InsetNote>아직 휴대폰의 기록이 올라오지 않았어요. 휴대폰 앱에서 동기화가 끝났는지 확인해 주세요.</InsetNote>
      ) : null}
      <Button variant="primary" onClick={onRecheck} busy={checking} className="w-full">
        다시 확인
      </Button>
      <button type="button" onClick={onStartWithoutPhone} className="self-center py-1 text-sm font-semibold text-text-muted">
        휴대폰 없이 웹에서 시작하기
      </button>
    </ModalFrame>
  )
}

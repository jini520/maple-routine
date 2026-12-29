/**
 * 지출 폼의 저장·삭제. 분류별 폼이 모두 같은 말을 하므로 한 자리에 두고, 앱 시트와 웹 창이 함께 쓴다.
 *
 * **던지면 시트를 지킨다**: 실패해도 안 닫고 저장 중 만 푼다. 무엇이 잘못됐는지는 화면이 띄운
 * 토스트가 말한다. 저장이 도는 동안 다시 못 누르게 막는 것도 여기다. 손입력은 두 번 눌리면
 * 행이 둘이 된다. 다른 기기 때문에 거절된 저장만 닫는다. 같은 입력을 다시 눌러도 같은 답이라 열어 두어도 저장할 수 없다.
 */
import { useState } from 'react'

import { isSaveRejected } from '../manual-save/run'
import type { SpendDraft, SpendSheetState } from './records'

export function useSpendSubmit(props: {
  onSave: (draft: SpendDraft, sheet?: SpendSheetState) => void | Promise<void>
  onDelete?: () => void | Promise<void>
  onClose: () => void
}): {
  /** 저장이든 삭제든 서버 답을 기다리는 중 */
  saving: boolean
  /** 그 가운데 삭제를 기다리는 중. 스피너를 주 버튼이 아니라 `삭제` 에 그린다 */
  removing: boolean
  submit: (...args: [draft: SpendDraft, sheet?: SpendSheetState]) => Promise<void>
  remove: () => Promise<void>
} {
  const [saving, setSaving] = useState(false)
  const [removing, setRemoving] = useState(false)

  async function submit(...args: [draft: SpendDraft, sheet?: SpendSheetState]): Promise<void> {
    if (saving) return
    setSaving(true)
    try {
      await props.onSave(...args)
    } catch (error) {
      if (!isSaveRejected(error)) {
        setSaving(false)
        return
      }
    }
    props.onClose()
  }

  async function remove(): Promise<void> {
    if (saving || props.onDelete === undefined) return
    setSaving(true)
    setRemoving(true)
    try {
      await props.onDelete()
    } catch (error) {
      if (!isSaveRejected(error)) {
        setSaving(false)
        setRemoving(false)
        return
      }
    }
    props.onClose()
  }

  return { saving, removing, submit, remove }
}

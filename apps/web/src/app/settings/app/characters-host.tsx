'use client'

import { useApiKeyNotice } from '@maple-routine/core/features/auth/use-api-key-notice'
import { useCharacterManage } from '@maple-routine/core/features/character-manage/use-character-manage'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import { useMvpAskStore } from '@maple-routine/core/features/mvp-grade/flow-store'
import { saveTrackedCharacters } from '@maple-routine/core/features/schedule-sync/save-tracked'
import { Users } from 'lucide-react'
import { useState } from 'react'

import { CharacterManageModal } from '../../../components/organisms/CharacterManageModal'
import { DeactivateMapleIdModal } from '../../../components/organisms/DeactivateMapleIdModal'
import { TaskProgressWindow } from '../../../components/organisms/TaskWindows'

/**
 * 캐릭터 관리 창과 저장. 앱의 캐릭터 관리 화면과 같은 core 훅 · 저장 순서다. 창이 열린 동안만 붙어 메이플 ID 목록을 그때 받는다.
 *
 * 저장하는 동안은 창 대신 진행 창이 선다. 새 캐릭터마다 넥슨을 불러 길어지기 때문이다. 목록과 대표는 한 요청으로 저장하고, 서버가 받지
 * 않으면 고른 것을 둔 채 창으로 돌아온다. 저장을 마치면 다른 메이플 ID 를 더했는지 재서 MVP 등급을 묻는다.
 *
 * 이번 저장으로 비활성화되는 메이플 ID 가 있으면 저장하기 전에 묻는다.
 *
 * @example {open ? <CharactersHost mapleId={null} onClose={close} /> : null}
 */
export function CharactersHost({
  mapleId,
  onClose,
}: {
  /** 고르개에 골라 둘 메이플 ID. 새 계정을 등록하고 왔을 때만 있다 */
  readonly mapleId: string | null
  readonly onClose: () => void
}) {
  const faq = useFaqSheet('settings-characters')
  const manage = useCharacterManage(mapleId)
  const [confirming, setConfirming] = useState(false)
  const [progress, setProgress] = useState<{ readonly done: number; readonly total: number } | null>(null)

  // 두 조회가 맞는 401 · 429 도 키 다시 입력 창으로 간다. 두 번 부르는 것은 훅이 값 하나를 지켜봐서고, 같은 알림을 두 번 띄우지는 않는다.
  useApiKeyNotice(manage.rosterError)
  useApiKeyNotice(manage.accountsError)

  const save = async () => {
    setConfirming(false)
    const ocids = manage.selectedOcids
    const representative = manage.representativeOcid
    setProgress({ done: 0, total: ocids.length })
    try {
      // 목록과 대표는 한 요청으로 저장된다.
      await saveTrackedCharacters(ocids, { representative, onProgress: (done, total) => setProgress({ done, total }) })
    } catch (error) {
      // 서버가 받지 않았다. 문구는 저장 쪽이 띄웠고, 고른 것을 둔 채 창에 남는다. 다른 기기 때문에 거절된 저장은 다시 눌러도 같은
      // 답이라 닫는다.
      setProgress(null)
      if (isSaveRejected(error)) onClose()
      return
    }
    setProgress(null)
    onClose()
    void useMvpAskStore.getState().evaluate(new Date())
  }

  if (progress !== null) {
    return <TaskProgressWindow icon={Users} title="캐릭터 정보를 저장하고 있어요" unit="개" done={progress.done} total={progress.total} />
  }
  return (
    <>
      <CharacterManageModal
        manage={manage}
        faq={faq}
        onSave={() => {
          if (manage.deactivatedBySave.length > 0) setConfirming(true)
          else void save()
        }}
        onClose={onClose}
      />
      {confirming ? (
        <DeactivateMapleIdModal
          accounts={manage.accounts.filter((account) => manage.deactivatedBySave.includes(account.accountId))}
          portraitByAccountId={manage.portraitByAccountId}
          onSave={() => void save()}
          onClose={() => setConfirming(false)}
        />
      ) : null}
    </>
  )
}

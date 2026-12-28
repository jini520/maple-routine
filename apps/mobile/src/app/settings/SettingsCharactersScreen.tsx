/**
 * 설정 하위 페이지 `캐릭터 관리`. 모달이 아니라 화면이다.
 *
 * **본문은 이 파일에 없다.** `CharacterManageBody` + `useCharacterManage` 가 갖고 온보딩 단계가 같은
 * 것을 쓴다. 여기 있는 것은 `←` + 제목 · 저장 바 · 저장 배선 셋이다.
 *
 * 지키는 것 셋.
 *
 * ① 고정되는 것은 **저장 버튼 하나**다. 두 층은 페이지와 함께 굴러간다. 이 화면은 스크롤이 길고
 *    저장은 어디까지 굴렸든 지금 할 수 있어야 하는 일이라 여기만 예외다.
 * ② **바 높이를 상수로 적지 않는다.** `onLayout` 으로 잰다. 손으로 적으면 글자 크기·안전영역이
 *    바뀌는 기기에서 마지막 행이 바 뒤로 숨는다.
 * ③ **목록과 대표는 한 요청으로 저장한다.** 저장 버튼 하나가 둘을 함께 바꾸므로 한쪽만 받아지는 일이 없어야 한다.
 *
 * 저장 로직을 새로 갖지 않는다. `saveTrackedCharacters` 한 벌에 목록과 대표의 저장 · 수동 모드 목록 채우기 ·
 * 더한 캐릭터만 넥슨에서 받기 · 진행률 보고가 들어 있다.
 */
import { useState } from 'react'
import { View, type ScrollView } from 'react-native'
import { useAnimatedRef } from 'react-native-reanimated'

import { saveTrackedCharacters } from '@maple-routine/core/features/schedule-sync/save-tracked'
import { useMvpAskStore } from '@maple-routine/core/features/mvp-grade/flow-store'
import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import { useApiKeyNotice } from '@maple-routine/core/features/auth/use-api-key-notice'

import { Button, Text, UsersIcon } from '../../components/atoms'
import { BackButton } from '../../components/molecules/BackButton/BackButton'
import { CharacterManageBody } from '../../components/organisms/CharacterManage/CharacterManageBody'
import { useCharacterManage } from '@maple-routine/core/features/character-manage/use-character-manage'
import { TaskProgressModal } from '../../components/organisms/TaskProgressModal/TaskProgressModal'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { SettingsActionBar } from './SettingsActionBar'
import { useSettingsNavigation } from '../../hooks/useSettingsNavigation'
import type { CharactersParams } from '../../navigation/routes'
import { DeactivateMapleIdModal } from './DeactivateMapleIdModal'
import { NexonMaintenanceBanner } from '../NexonMaintenanceBanner'

export function SettingsCharactersScreen(props: { route?: { params?: CharactersParams } }): React.JSX.Element {
  const faq = useFaqSheet('settings-characters')
  const navigation = useSettingsNavigation()
  const newMapleId = props.route?.params?.mapleId ?? null
  const manage = useCharacterManage(newMapleId)
  // 끌어서 순서를 바꾸는 동안 화면 가장자리에서 자동으로 굴러간다. 이 화면에는 고정 영역이
  // 없어 굴릴 것이 페이지 자신뿐이고, 그래서 그 ref 는 스크롤 뷰를 가진 화면의 것이다.
  // 컨트롤러에 실으면 그 객체가 ref 를 품어 읽는 자리마다 `react-hooks/refs` 에 걸린다.
  const scrollableRef = useAnimatedRef<ScrollView>()
  const [saveProgress, setSaveProgress] = useState<{ completed: number; total: number } | null>(null)
  /** 저장하면 비활성화되는 메이플 ID 가 있어 확인을 받는 중 */
  const [confirming, setConfirming] = useState(false)
  // 고정 바가 덮는 높이. 잰 값이 오기 전에는 0이라 마지막 행이 한 프레임 가려질 수 있지만, 그
  // 프레임은 바가 그려지는 바로 그 프레임이라 사용자가 스크롤을 시작하기 전이다.
  const [actionBarHeightPx, setActionBarHeightPx] = useState(0)

  // 두 조회가 맞는 401·429 도 키 재입력 진입점으로 간다.
  // 두 번 부르는 것은 두 겹이 아니다. 훅은 값 하나를 지켜보고, 멱등은 스토어 가드가 진다.
  useApiKeyNotice(manage.rosterError)
  useApiKeyNotice(manage.accountsError)

  const isSaveDisabled = !manage.isDirty || manage.selectedOcids.length === 0

  async function handleSave(): Promise<void> {
    const ocids = manage.selectedOcids
    const representative = manage.representativeOcid
    setSaveProgress({ completed: 0, total: ocids.length })
    try {
      // 목록과 대표는 한 요청으로 저장된다.
      await saveTrackedCharacters(ocids, {
        representative,
        onProgress: (completed, total) => setSaveProgress({ completed, total }),
      })
    } catch (error) {
      // 서버가 받지 않았다. 문구는 저장 쪽이 띄웠고, 고른 것을 둔 채 화면에 남는다. 다른 기기 때문에 거절된 저장은 다시 눌러도
      // 같은 답이라 나간다.
      setSaveProgress(null)
      if (isSaveRejected(error)) navigation.goBack()
      return
    }
    setSaveProgress(null)
    navigation.goBack()
    // 다른 메이플 ID 의 캐릭터를 더했으면 그 ID 의 등급을 바로 묻는다.
    void useMvpAskStore.getState().evaluate(new Date())
  }

  return (
    <View className="flex-1">
      <ScreenScroll
        hasTabBar={false}
        ref={scrollableRef}
        tracksScrollOffset
        header={
          <PageHeader>
            <PageHeaderTitleRow className="gap-2">
              <BackButton onPress={() => navigation.goBack()} />
              <View className="flex-row items-center">
                <Text className="text-lg font-bold text-text">캐릭터 관리</Text>
                <FaqButton sheet={faq} />
              </View>
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        <NexonMaintenanceBanner testID="characters-maintenance-banner" />
        {/* `screen-<라우트 이름>` 은 나머지 하위 페이지와 같은 관례다. */}
        <View
          className="gap-4 px-4 pb-4"
          testID="screen-SettingsCharacters"
          // 잰 바 높이만큼 콘텐츠 아래를 비운다. 안 그러면 마지막 행이 바 뒤에 영영 숨는다.
          style={{ paddingBottom: actionBarHeightPx }}
        >
          {/* 이 자리의 401·429 는 곧 키 입력 화면으로 옮겨간다(위 `useApiKeyNotice`). 그래서
              실패 문구도 그렇게 말하는 피커 어휘다. */}
          <CharacterManageBody manage={manage} scrollableRef={scrollableRef} place="picker" revealsAccountSelect={newMapleId !== null} />
        </View>
      </ScreenScroll>

      <SettingsActionBar testID="character-manage-action-bar" onHeight={setActionBarHeightPx}>
        <Button
          variant="primary"
          onPress={() => {
            if (manage.deactivatedBySave.length > 0) setConfirming(true)
            else void handleSave()
          }}
          disabled={isSaveDisabled}
          // CSS 의사 클래스가 없어 `disabled` 프롭과 이어지지
          // 않는다. 그대로 두면 비활성 버튼이 멀쩡한 색으로 보인다(피커와 같은 처방).
          className={`w-full items-center${isSaveDisabled ? ' opacity-50' : ''}`}
        >
          저장
        </Button>
      </SettingsActionBar>

      {confirming && (
        <DeactivateMapleIdModal
          accounts={manage.accounts.filter((account) => manage.deactivatedBySave.includes(account.accountId))}
          portraitByAccountId={manage.portraitByAccountId}
          onSave={() => {
            setConfirming(false)
            void handleSave()
          }}
          onClose={() => setConfirming(false)}
        />
      )}
      {saveProgress !== null && (
        <TaskProgressModal
          icon={UsersIcon}
          title="캐릭터 정보를 저장하고 있어요"
          unit="개"
          done={saveProgress.completed}
          total={saveProgress.total}
        />
      )}
    </View>
  )
}

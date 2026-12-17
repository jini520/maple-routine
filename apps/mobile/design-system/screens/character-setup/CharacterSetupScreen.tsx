/**
 * 캐릭터 설정 화면의 브라우저 판. 뒤로가기 · `자주 묻는 질문` 머리 줄, 제목 블록과 캐릭터 관리 본문, 바닥에 고정된 `계속하기` 의 화면.
 *
 * 앱은 본문의 상태를 core `useCharacterManage` 가 메이플 ID 목록 · 로스터 · 추적 목록에서 짓고, 대기 단계는 화면 안의 상태. 브라우저 판은
 * 데모 캐릭터 · 고른 것 · 대기 단계를 장면 값으로 받고, 본문의 상태는 캐릭터 관리 화면 판의 `characterManageOf` 로 짓는 것. 시드가 시작된
 * 단계(`seeding`)는 화면 전체가 대기 표시
 */
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'

import type { DemoCharacter } from '../../demo'
import { View } from '../../native'
import { Button } from '../../parts/atoms/Button'
import { Spinner } from '../../parts/atoms/Spinner'
import { Text } from '../../parts/atoms/Text'
import { CharacterManageBody } from '../../parts/organisms/CharacterManage'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { EntryScroll } from '../../parts/templates/EntryScroll'
import { characterManageOf } from '../settings/SettingsCharactersScreen'

/** 캐릭터 설정 장면 하나의 값. 앱의 `useCharacterManage` 와 화면의 대기 단계가 드는 값 */
export interface CharacterSetupScene {
  /** 메이플 ID 들의 캐릭터 전부. 캐릭터의 `mapleId` 가 소속 */
  readonly characters: readonly DemoCharacter[]
  /** 위 층(선택된 캐릭터)의 ocid. 위 층 차례 */
  readonly selectedOcids: readonly string[]
  /** 대표 캐릭터의 ocid. 대표가 없으면 `null` */
  readonly representativeOcid: string | null
  /** 캐릭터 추가 칸에서 연 메이플 ID */
  readonly selectedAccountId: string
  /** 대기 단계. `saving` 은 `계속하기` 의 대기 표시, `seeding` 은 화면 전체의 대기 표시. 없으면 `idle` */
  readonly phase?: 'idle' | 'saving' | 'seeding'
}

function noop(): void {}

/**
 * 캐릭터 설정 화면
 * @example <CharacterSetupScreen scene={{ characters: DEMO_CHARACTERS, selectedOcids: [ADELE.ocid, KANG_EUNHO.ocid], representativeOcid: ADELE.ocid, selectedAccountId: DEMO_MAPLE_ID }} />
 */
export function CharacterSetupScreen(props: { readonly scene: CharacterSetupScene }): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('settings-characters')
  const manage = characterManageOf(scene)
  const phase = scene.phase ?? 'idle'

  if (phase === 'seeding') {
    return (
      <View testID="screen-CharacterSetup" className="flex-1">
        <EntryScroll center>
          <View className="items-center gap-3" role="status" aria-busy>
            <Spinner size={32} />
            <Text className="text-sm text-text-muted">체크리스트를 준비하고 있어요</Text>
          </View>
        </EntryScroll>
      </View>
    )
  }

  const isSubmitDisabled = manage.selectedOcids.length === 0 || phase === 'saving'

  return (
    <View testID="screen-CharacterSetup" className="flex-1">
      <EntryScroll
        tracksScrollOffset
        onBack={noop}
        headerTrailing={<FaqButton sheet={faq} variant="text" />}
        footer={
          <Button
            variant="primary"
            disabled={isSubmitDisabled}
            busy={phase === 'saving'}
            onPress={noop}
            className={`w-full flex-row items-center justify-center${isSubmitDisabled ? ' opacity-50' : ''}`}
          >
            계속하기
          </Button>
        }
      >
        <View className="w-full gap-4">
          <View className="gap-1">
            <Text className="text-lg font-bold text-text">관리할 캐릭터를 선택해주세요</Text>
            <Text className="text-sm text-text-muted">
              선택한 캐릭터만 스케줄러 목록에 표시됩니다. 최소 한 개는 선택해주세요.
            </Text>
          </View>

          <CharacterManageBody manage={manage} place="characterSetup" onBackToSignIn={noop} />
        </View>
      </EntryScroll>
    </View>
  )
}

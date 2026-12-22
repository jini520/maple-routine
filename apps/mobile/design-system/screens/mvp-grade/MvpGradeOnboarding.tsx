/**
 * 온보딩의 MVP 등급 화면 둘(고르기 · 확인)의 브라우저 판. 카드와 체크박스는 today 위 모달과 같은 화면 판의 것.
 *
 * 앱은 물을 것과 메이플 ID 를 MVP 등급 묻기 스토어에서, 고르던 등급 · 적용 시작일 · 직접 바꾸기를 온보딩 초안 스토어에서 읽는다. 브라우저 판은
 * 두 화면이 같은 장면 값을 받아, 확인 화면이 고르기 화면에서 고른 등급과 적용 시작일을 그리는 것. 등급 · 날짜 · 체크박스를 눌러도 값은
 * 그대로
 */
import { historyFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { MvpAsk } from '@maple-routine/core/features/mvp-grade/ask'
import type { MvpAskAccount } from '@maple-routine/core/features/mvp-grade/flow-store'
import type { MvpGradeKey } from '@maple-routine/core/lib/mvp/grades'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'

import { useSceneNow } from '../../clock'
import { View } from '../../native'
import { Button } from '../../parts/atoms/Button'
import { Text } from '../../parts/atoms/Text'
import { LoadingState } from '../../parts/molecules/LoadingState'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { EntryScroll } from '../../parts/templates/EntryScroll'
import { MvpConfirmCard, MvpPickCard, MvpWeeklyOffRow } from './MvpGradeCards'

/** 온보딩 MVP 등급 장면 하나의 값. 고르기와 확인 화면이 같은 값을 받는 것 */
export interface MvpGradeOnboardingScene {
  /** 물을 것. 앱은 MVP 등급 묻기 스토어의 `ask`. `null` 이거나 주간 확인이면 고르기 화면이 불러오는 중 */
  readonly ask: MvpAsk | null
  /** 물을 메이플 ID 들. 앱은 MVP 등급 묻기 스토어의 `accounts`. 비면 고르기 화면이 불러오는 중 */
  readonly accounts: readonly MvpAskAccount[]
  /** 메이플 ID 마다 고른 등급. 앱은 온보딩 초안 스토어의 `grades`. 없는 ID 는 일반 */
  readonly grades: Readonly<Record<string, MvpGradeKey>>
  /** 메이플 ID 마다 적용 시작일(`YYYY-MM-DD`). 앱은 온보딩 초안 스토어의 `starts`. 없는 ID 는 장면 시각의 오늘 */
  readonly starts: Readonly<Record<string, string>>
  /** `앞으로 등급은 직접 바꿀게요` 를 골랐나. 앱은 온보딩 초안 스토어의 `weeklyOff` */
  readonly weeklyOff: boolean
  /** 확인 다음에 기록 시작일 단계가 서나. 앱은 진입 스토어의 `asksDataStartDate` 이고, 서면 확인 화면의 버튼이 `다음` 이다 */
  readonly asksDataStartDate: boolean
}

const START_LABEL = '적용 시작일'

function noop(): void {}

function Heading(props: { title: string; description: string }): React.JSX.Element {
  return (
    <View className="gap-1">
      <Text className="text-lg font-bold text-text">{props.title}</Text>
      <Text className="text-sm text-text-muted">{props.description}</Text>
    </View>
  )
}

/** 장면 시각의 한국 날짜(`YYYY-MM-DD`). 앱의 `getCurrentKstDateKey(new Date())` 자리의 값 */
function useSceneToday(): string {
  return getCurrentKstDateKey(new Date(useSceneNow()))
}

/**
 * MVP 등급 고르기 화면
 * @example <MvpGradePickScreen scene={{ ask, accounts, grades: { [DEMO_MAPLE_ID]: 'black' }, starts: {}, weeklyOff: false, asksDataStartDate: true }} />
 */
export function MvpGradePickScreen(props: { readonly scene: MvpGradeOnboardingScene }): React.JSX.Element {
  const faq = useFaqSheet('settings-mvp-grade')
  const { ask, accounts, grades, starts } = props.scene
  const today = useSceneToday()

  const ready = ask !== null && ask.kind !== 'weekly' && accounts.length > 0

  return (
    <View testID="screen-MvpGradePick" className="flex-1">
      <EntryScroll
        onBack={noop}
        headerTrailing={<FaqButton sheet={faq} variant="text" />}
        footer={
          <Button
            variant="primary"
            disabled={!ready}
            onPress={noop}
            className={`w-full flex-row items-center justify-center${ready ? '' : ' opacity-50'}`}
          >
            다음
          </Button>
        }
      >
        <View className="w-full gap-4">
          <Heading title="MVP 등급을 알려주세요" description="고른 캐릭터의 메이플 ID마다 골라 주세요. 고르지 않으면 일반으로 계산해요." />
          {!ready ? (
            <LoadingState size="page" message="불러오고 있어요" />
          ) : (
            accounts.map((account) => (
              <MvpPickCard
                key={account.accountId}
                account={account}
                grade={grades[account.accountId] ?? 'normal'}
                onGrade={noop}
                start={starts[account.accountId] ?? today}
                startLabel={START_LABEL}
                floorDate={historyFloorDateKey(today)}
                today={today}
                onStart={noop}
              />
            ))
          )}
        </View>
      </EntryScroll>
    </View>
  )
}

/**
 * MVP 등급 확인 화면
 * @example <MvpGradeConfirmScreen scene={{ ask, accounts, grades: { [DEMO_MAPLE_ID]: 'black' }, starts: {}, weeklyOff: false, asksDataStartDate: true }} />
 */
export function MvpGradeConfirmScreen(props: { readonly scene: MvpGradeOnboardingScene }): React.JSX.Element {
  const faq = useFaqSheet('mvp-grade-confirm')
  const { accounts, grades, starts, weeklyOff } = props.scene
  const today = useSceneToday()

  return (
    <View testID="screen-MvpGradeConfirm" className="flex-1">
      <EntryScroll
        onBack={noop}
        headerTrailing={<FaqButton sheet={faq} variant="text" />}
        footer={
          <Button variant="primary" onPress={noop} className="w-full flex-row items-center justify-center">
            {props.scene.asksDataStartDate ? '다음' : '시작하기'}
          </Button>
        }
      >
        <View className="w-full gap-4">
          <Heading title="이 등급이 맞나요?" description="경매장 수수료와 스타포스 비용을 이 등급으로 계산해요." />
          {accounts.map((account) => (
            <MvpConfirmCard
              key={account.accountId}
              account={account}
              grade={grades[account.accountId] ?? 'normal'}
              start={starts[account.accountId] ?? today}
              startLabel={START_LABEL}
            />
          ))}
          <MvpWeeklyOffRow checked={weeklyOff} onChange={noop} />
        </View>
      </EntryScroll>
    </View>
  )
}

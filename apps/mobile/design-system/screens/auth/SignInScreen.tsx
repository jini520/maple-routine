/**
 * 로그인 화면의 브라우저 판. 왼쪽 위에 `자주 묻는 질문`, 오른쪽 위에 `문의 · 버그 제보` 글자 버튼이 마주 선다. 잎과 이름 묶음 · 안내 두 줄 아래
 * 넥슨 로그인이 서고, 화면 맨 아래에 `API 키로 시작하기` 글자 버튼이 선다. 넥슨 로그인 입구가 꺼져 있으면 넥슨 버튼 자리에 `API 키로 로그인` 이
 * 선다. 버튼은 일을 하지 않는다.
 *
 * 앱은 문의 모달 · 경고 모달 · 키 입력 시트를 누를 때 열고, 이전 기기 안내 카드는 처음 동기화 안내 스토어에서 읽는다. 브라우저 판은 둘 다 장면
 * 값으로 받는다. 키 입력 시트의 입력칸은 저장된 키가 없는 장면이라 비어 있다
 */
import { NEXON_LOGIN_ENABLED } from '@maple-routine/core/features/auth/nexon-login-enabled'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { SPLASH_LEAF_PATH, SPLASH_LEAF_VIEW_BOX } from '@maple-routine/tokens/splash-leaf'
import { WORDMARK_EM_HEIGHT, WORDMARK_GLYPHS, WORDMARK_UNITS_PER_EM } from '@maple-routine/tokens/splash-wordmark'

import { Pressable, View } from '../../native'
import { Button } from '../../parts/atoms/Button'
import { Text } from '../../parts/atoms/Text'
import { ApiKeyLoginButton } from '../../parts/molecules/ApiKeyLoginButton'
import { NexonLoginButton } from '../../parts/molecules/NexonLoginButton'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { EntryScroll } from '../../parts/templates/EntryScroll'
import { FirstSyncGuide, type FirstSyncGuideScene } from '../server-sync/FirstSyncGuide'
import { ContactModal } from '../settings/ContactModal'
import { ApiKeySheet } from './ApiKeySheet'
import { ApiKeyWarningModal } from './ApiKeyWarningModal'
import { DataUtilLoginLink } from './DataUtilLoginLink'

/** 로그인 장면 하나의 값 */
export interface SignInScene {
  /** 장면이 여는 창. `contact` 는 `문의 · 버그 제보` 를 누르면 뜨는 모달, `apiKeyWarning` 은 `API 키로 시작하기` 를 누르면 뜨는 경고, `apiKeySheet` 는 키 입력 상단 시트 */
  readonly overlay?: 'contact' | 'apiKeyWarning' | 'apiKeySheet'
  /** 이전 기기 안내 카드의 값. 앱의 처음 동기화 안내 스토어가 드는 것이다. 없으면 세우지 않는다 */
  readonly firstSyncGuide?: FirstSyncGuideScene
}

/** 이름 글자 크기. 잎 높이(117%)와 획 윤곽선(em 의 1000 분의 18)은 스플래시와 같아야 두 화면의 이름이 같은 글자로 보인다 */
const NAME_PX = 34
const LEAF_PX = Math.round(NAME_PX * 1.17)
const WORDMARK_STROKE_UNITS = 18

const GLYPH_OFFSETS = WORDMARK_GLYPHS.map((_, index) =>
  WORDMARK_GLYPHS.slice(0, index).reduce((sum, glyph) => sum + glyph.advance, 0),
)
const WORDMARK_ADVANCE = WORDMARK_GLYPHS.reduce((sum, glyph) => sum + glyph.advance, 0)

function noop(): void {}

/**
 * 스플래시의 잎과 이름 묶음. 이름은 서체 윤곽을 그린 그림이라 글자 크기 설정을 따르지 않는다
 * @example <NameLockup />
 */
export function NameLockup(): React.JSX.Element {
  return (
    <View accessible role="img" aria-label="메이플 루틴" className="flex-row items-center gap-1.5">
      <svg width={(LEAF_PX * 127) / 130} height={LEAF_PX} viewBox={SPLASH_LEAF_VIEW_BOX} className="text-primary">
        <path d={SPLASH_LEAF_PATH} fill="currentColor" />
      </svg>
      <svg
        width={(NAME_PX * WORDMARK_ADVANCE) / WORDMARK_UNITS_PER_EM}
        height={NAME_PX}
        viewBox={`0 0 ${WORDMARK_ADVANCE} ${WORDMARK_EM_HEIGHT}`}
        className="text-text"
      >
        {WORDMARK_GLYPHS.map((glyph, index) =>
          glyph.path === '' ? null : (
            <path
              key={glyph.char}
              d={glyph.path}
              transform={`translate(${GLYPH_OFFSETS[index]} 0)`}
              fill="currentColor"
              stroke="currentColor"
              strokeWidth={WORDMARK_STROKE_UNITS}
              strokeLinejoin="round"
            />
          ),
        )}
      </svg>
    </View>
  )
}

/**
 * 로그인 화면
 * @example <SignInScreen scene={{ overlay: 'apiKeySheet' }} />
 */
export function SignInScreen(props: { readonly scene: SignInScene }): React.JSX.Element {
  const faq = useFaqSheet('sign-in')
  const { overlay, firstSyncGuide } = props.scene

  return (
    <View testID="screen-SignIn" className="flex-1">
      <EntryScroll>
        {/* 스크롤 내용 안에 띄워 내용과 함께 굴러간다 */}
        <View className="absolute left-4 top-0">
          <FaqButton sheet={faq} variant="text" />
        </View>
        <View className="absolute right-4 top-0">
          <Button variant="text" onPress={noop}>
            문의 · 버그 제보
          </Button>
        </View>
        <View className="flex-1">
          <View className="flex-1 justify-center gap-8 px-2">
            <View className="items-center gap-16">
              <NameLockup />
              {/* 두 줄이 한 문장이라 사이를 안 벌린다. 줄은 손으로 나눈다 */}
              <View>
                <Text className="text-center text-sm text-text-muted">
                  넥슨 Open API의 메이플스토리 스케줄러와 강화 기록을
                </Text>
                <Text className="text-center text-sm text-text-muted">
                  {NEXON_LOGIN_ENABLED ? '불러오려면 넥슨 로그인이 필요해요.' : '불러오려면 API 키 입력이 필요해요.'}
                </Text>
              </View>
            </View>

            {NEXON_LOGIN_ENABLED ? (
              <View className="gap-3">
                <NexonLoginButton onPress={noop} />
                <DataUtilLoginLink />
              </View>
            ) : (
              <ApiKeyLoginButton onPress={noop} />
            )}
          </View>

          {NEXON_LOGIN_ENABLED && (
            <Pressable role="button" onPress={noop} className="self-center px-3 py-2">
              <Text className="text-xs text-text-muted">API 키로 시작하기</Text>
            </Pressable>
          )}
        </View>
      </EntryScroll>

      {overlay === 'contact' && <ContactModal onClose={noop} />}
      {overlay === 'apiKeyWarning' && <ApiKeyWarningModal onClose={noop} onNexonLogin={noop} onContinueWithApiKey={noop} />}
      {overlay === 'apiKeySheet' && <ApiKeySheet isSubmitting={false} onSubmit={noop} onClose={noop} />}
      {firstSyncGuide !== undefined && <FirstSyncGuide scene={firstSyncGuide} />}
    </View>
  )
}

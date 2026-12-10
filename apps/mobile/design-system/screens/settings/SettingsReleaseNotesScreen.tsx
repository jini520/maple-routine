/**
 * 설정 하위 페이지 `개발 노트` 의 브라우저 판. 앱 번들의 버전별 변경 목록(core `RELEASE_NOTES`)을 버전 카드마다 카테고리로 묶어 그린다.
 *
 * 앱은 도는 앱 버전을 라이브 업데이트 스토어에서 읽는다. 브라우저 판은 그 버전을 장면 값으로 받아 `사용 중` 배지를 단다
 */
import { RELEASE_NOTES, RELEASE_NOTE_CATEGORY_LABELS, RELEASE_NOTE_CATEGORY_ORDER } from '@maple-routine/core/constants/release-notes'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { baseAppVersion } from '@maple-routine/core/lib/app-version'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { View } from '../../native'
import { Badge } from '../../parts/atoms/Badge'
import { Card } from '../../parts/atoms/Card'
import { FileTextIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { EmptyState } from '../../parts/molecules/EmptyState'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'

/** 개발 노트 장면 하나의 값 */
export interface SettingsReleaseNotesScene {
  /** 도는 앱 버전(`x.y.z` 나 `x.y.z+n`). 같은 버전의 노트에 `사용 중` 배지가 붙는다 */
  readonly runningVersion: string
}

function noop(): void {}

/**
 * 개발 노트 화면
 * @example <SettingsReleaseNotesScreen scene={{ runningVersion: '1.0.14' }} />
 */
export function SettingsReleaseNotesScreen(props: { readonly scene: SettingsReleaseNotesScene }): React.JSX.Element {
  const faq = useFaqSheet('settings-release-notes')
  const runningVersion = props.scene.runningVersion

  return (
    <ScreenScroll
      hasTabBar={false}
      header={
        <PageHeader>
          <PageHeaderTitleRow className="gap-2">
            <BackButton onPress={noop} />
            <View className="flex-row items-center">
              <Text className="text-lg font-bold text-text">개발 노트</Text>
              <FaqButton sheet={faq} />
            </View>
          </PageHeaderTitleRow>
        </PageHeader>
      }
    >
      <View className="gap-3 px-4 pb-4" testID="screen-SettingsReleaseNotes">
        {RELEASE_NOTES.length === 0 ? (
          <EmptyState icon={FileTextIcon} title="아직 기록된 변경 내역이 없습니다" />
        ) : (
          RELEASE_NOTES.map((note) => (
            <Card key={note.version} testID="release-note" className="gap-1.5 px-2 pb-2 pt-3.5">
              <View className="flex-row items-center gap-2 px-2 pb-1">
                <Text testID="release-note-version" style={TABULAR_NUMS} className="text-sm font-semibold text-text">
                  {note.version}
                </Text>
                {note.version === baseAppVersion(runningVersion) && <Badge variant="primary">사용 중</Badge>}
                <Text style={TABULAR_NUMS} className="ml-auto text-xs text-text-disabled">
                  {note.date}
                </Text>
              </View>

              {RELEASE_NOTE_CATEGORY_ORDER.map((category) => {
                const items = note.items.filter((item) => item.category === category)
                if (items.length === 0) return null

                return (
                  <View key={category} testID="release-note-group" className="gap-1 rounded-[10px] bg-card-inset px-3 py-2.5">
                    <Text className="text-11 font-bold text-text-muted">{RELEASE_NOTE_CATEGORY_LABELS[category]}</Text>
                    <View className="gap-2">
                      {items.map((item) => (
                        <View key={item.text} className="flex-row gap-2">
                          <Text aria-hidden className="text-sm text-text-disabled">
                            ·
                          </Text>
                          <View className="min-w-0 flex-1 gap-1">
                            <Text className="text-sm text-text-muted">{item.text}</Text>
                            {item.requiresStoreUpdate === true && (
                              <View className="flex-row">
                                <Badge variant="third">스토어 업데이트 필요</Badge>
                              </View>
                            )}
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>
                )
              })}
            </Card>
          ))
        )}
      </View>
    </ScreenScroll>
  )
}

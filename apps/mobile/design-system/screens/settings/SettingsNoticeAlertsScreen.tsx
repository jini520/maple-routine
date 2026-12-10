/**
 * 알림 설정 페이지의 브라우저 판. 전체 스위치, 못 켠 이유 · 권한 안내 카드, 소식 알림 다섯과 스케줄러 알림이다.
 *
 * 앱은 구독 · 권한 · 파티 알림 · 미완료 스케줄 알림 · 정확한 알람 권한을 스토어에서 읽는다. 브라우저 판은 그 값을 장면 값으로 받고, 전체 스위치와
 * 안내 카드는 앱과 같은 식으로 그 값에서 낸다. 스위치와 `기기 설정` 은 일을 하지 않는다
 */
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { anySubscribed, NOTICE_TOPICS } from '@maple-routine/core/features/notice/topics'
import type { ExactAlarmSetting } from '@maple-routine/core/native/ports'
import type { NoticeSubscriptions } from '@maple-routine/core/types/notice'

import { SETTINGS_CARD_CLASS, SETTINGS_NOTE_CELL_CLASS, SETTINGS_SWITCH_ROW_CLASS } from '../../../src/app/settings/row-class'
import { Pressable, View } from '../../native'
import { Button } from '../../parts/atoms/Button'
import { Card } from '../../parts/atoms/Card'
import { Switch } from '../../parts/atoms/Switch'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'

/** 알림 설정 장면 하나의 값. 앱의 소식 · 파티 알림 · 미완료 스케줄 알림 · 정확한 알람 스토어가 드는 것이다 */
export interface SettingsNoticeAlertsScene {
  /** 소식 분류마다 켰나. 앱이 누른 값(`pending`)을 덮어 그린 구독이다 */
  readonly subscriptions: NoticeSubscriptions
  readonly partyAlarmOn: boolean
  readonly scheduleAlertOn: boolean
  /** 켜려다 기기 권한에 막혔나 */
  readonly blockedByPermission: boolean
  /** 기기 알림 권한. 아직 못 읽었으면 `null` */
  readonly permissionGranted: boolean | null
  /** 정확한 알람 권한. 아직 못 읽었으면 `null` */
  readonly exactAlarm: ExactAlarmSetting | null
  /** 스위치를 못 켠 이유. 없으면 그 카드가 서지 않는다 */
  readonly failure?: string | null
}

/** 아직 못 만든 알림. 스위치 자리에 `준비 중` 이 선다 */
const SCHEDULER_ALERTS: readonly { key: string; label: string }[] = [{ key: 'weekly-summary', label: '주간 결산 알림' }]

function noop(): void {}

/** 구역 이름. 서버가 쏘는 것과 기기가 띄우는 것을 가른다 */
function SectionLabel(props: { children: string }): React.JSX.Element {
  return <Text className="px-2 text-11 font-bold text-text-disabled">{props.children}</Text>
}

/**
 * 알림 설정 페이지
 * @example <SettingsNoticeAlertsScreen scene={scene} />
 */
export function SettingsNoticeAlertsScreen(props: { readonly scene: SettingsNoticeAlertsScene }): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('settings-notice-alerts')
  const shown = scene.subscriptions
  const { partyAlarmOn, scheduleAlertOn } = scene
  const failure = scene.failure ?? null
  const on = anySubscribed(shown) || partyAlarmOn || scheduleAlertOn
  const deviceBlocked = scene.blockedByPermission || (scene.permissionGranted === false && on)
  const alarmLate = scene.exactAlarm === 'disabled' && (partyAlarmOn || scheduleAlertOn) && !deviceBlocked

  return (
    <ScreenScroll
      hasTabBar={false}
      header={
        <PageHeader>
          <PageHeaderTitleRow className="justify-between">
            <View className="flex-row items-center gap-2">
              <BackButton onPress={noop} />
              <View className="flex-row items-center">
                <Text className="text-lg font-bold text-text">알림 설정</Text>
                <FaqButton sheet={faq} />
              </View>
            </View>
            <Button variant="text" size="sm" aria-label="OS 알림 설정 열기" onPress={noop}>
              기기 설정
            </Button>
          </PageHeaderTitleRow>
        </PageHeader>
      }
    >
      <View className="gap-3 px-4 pb-4" testID="screen-SettingsNoticeAlerts">
        <Card className={SETTINGS_CARD_CLASS}>
          <View className={SETTINGS_SWITCH_ROW_CLASS}>
            <Text className="shrink text-sm font-semibold text-text">알림 받기</Text>
            <Switch on={on} label="알림 받기" className="ml-auto" onToggle={noop} />
          </View>
        </Card>

        {failure !== null && (
          <Card className={SETTINGS_CARD_CLASS}>
            <View className={SETTINGS_NOTE_CELL_CLASS}>
              <Text className="text-sm font-bold text-error-ink">알림을 켜지 못했어요</Text>
              <Text className="text-xs text-text-disabled">{failure}</Text>
            </View>
          </Card>
        )}

        {deviceBlocked && (
          <Card className={SETTINGS_CARD_CLASS}>
            <Pressable role="button" aria-label="알림 권한 설정 열기" onPress={noop} className={SETTINGS_NOTE_CELL_CLASS}>
              <Text className="text-sm font-bold text-error-ink">기기에서 알림이 꺼져 있어요</Text>
              <Text className="text-xs text-text-disabled">
                눌러서 설정을 열고 이 앱의 알림을 켜 주세요
              </Text>
            </Pressable>
          </Card>
        )}

        {alarmLate && (
          <Card className={SETTINGS_CARD_CLASS}>
            <Pressable role="button" aria-label="알람 권한 설정 열기" onPress={noop} className={SETTINGS_NOTE_CELL_CLASS}>
              <Text className="text-sm font-bold text-error-ink">알림이 늦게 올 수 있어요</Text>
              <Text className="text-xs text-text-disabled">눌러서 ‘알람 및 리마인더’를 허용해 주세요</Text>
            </Pressable>
          </Card>
        )}

        {on && <SectionLabel>일반</SectionLabel>}
        {on && (
          <Card className={SETTINGS_CARD_CLASS}>
            {NOTICE_TOPICS.map((topic) => (
              <View key={topic.key} className={SETTINGS_SWITCH_ROW_CLASS}>
                <Text className="shrink text-sm font-semibold text-text">{topic.label}</Text>
                <Switch on={shown[topic.key]} label={`${topic.label} 알림`} className="ml-auto" onToggle={noop} />
              </View>
            ))}
          </Card>
        )}

        {on && <SectionLabel>스케줄러</SectionLabel>}
        {on && (
          <Card className={SETTINGS_CARD_CLASS}>
            <View className={SETTINGS_SWITCH_ROW_CLASS}>
              <Text className="shrink text-sm font-semibold text-text">파티 스케줄 알림</Text>
              <Switch on={partyAlarmOn} label="파티 스케줄 알림" className="ml-auto" onToggle={noop} />
            </View>
            <View className={SETTINGS_SWITCH_ROW_CLASS}>
              <Text className="shrink text-sm font-semibold text-text">미완료 스케줄 알림</Text>
              <Switch on={scheduleAlertOn} label="미완료 스케줄 알림" className="ml-auto" onToggle={noop} />
            </View>
            {SCHEDULER_ALERTS.map((alert) => (
              <View key={alert.key} className="flex-row items-center rounded-[10px] bg-card-inset p-3.5">
                <Text className="shrink text-sm text-text-disabled">{alert.label}</Text>
                <Text className="ml-auto shrink-0 text-xs text-text-disabled">준비 중</Text>
              </View>
            ))}
          </Card>
        )}
      </View>
    </ScreenScroll>
  )
}

/**
 * 앱 전역 에러 바운더리 organism 의 브라우저 판. 렌더 중 예외가 나면 자식 대신 폴백(아이콘 · 제목 · 짧은 설명 · `다시 시작`)을 그린다
 *
 * 카드는 한 번 그린 글이라 던져서 폴백을 띄울 수 없어, 브라우저 판에만 있는 `initialError` 로 폴백 장면을 연다. 브라우저에는 스플래시가 없어
 * 앱이 폴백을 띄울 때 하는 스플래시 내리기는 하지 않는다
 */
import { Component, type ComponentProps, type ReactNode } from 'react'

import type { ErrorBoundary as AppErrorBoundary } from '../../../src/components/organisms/ErrorBoundary/ErrorBoundary'
import { FALLBACK_COPY } from '../../../src/components/organisms/ErrorBoundary/fallback-copy'
import { View } from '../../native'
import { Button } from '../atoms/Button'
import { AlertTriangleIcon, RotateCcwIcon } from '../atoms/Icon'
import { Text } from '../atoms/Text'

type ErrorBoundaryProps = ComponentProps<typeof AppErrorBoundary> & {
  /** 처음부터 폴백을 그린다 */
  initialError?: boolean
}

interface ErrorBoundaryState {
  hasError: boolean
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: this.props.initialError === true }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children
    }

    return (
      <View testID="error-boundary-fallback" role="alert" className="flex-1 items-center justify-center gap-4 bg-bg px-6">
        <AlertTriangleIcon className="h-10 w-10 text-error-ink" strokeWidth={1.75} aria-hidden />

        <View className="gap-1">
          <Text className="text-center text-sm font-bold text-text">{FALLBACK_COPY.title}</Text>
          <Text className="max-w-[260px] text-center text-xs text-text-muted">{FALLBACK_COPY.description}</Text>
        </View>

        <Button
          variant="primary"
          onPress={this.props.onRestart}
          className="w-full max-w-[260px] flex-row items-center justify-center gap-2"
        >
          <RotateCcwIcon className="h-4 w-4 text-on-primary" strokeWidth={2} aria-hidden />
          {FALLBACK_COPY.restart}
        </Button>
      </View>
    )
  }
}

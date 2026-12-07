import { Component, type ReactNode } from 'react';

type Props = { onError: () => void; children: ReactNode };
type State = { hasError: boolean };

/** 3D 코드의 에러를 받아 2D로 바꾼다. 예약 화면은 그대로 둔다 (절대 규칙 8). */
export class SceneErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  override componentDidCatch() {
    this.props.onError();
  }

  override render() {
    return this.state.hasError ? null : this.props.children;
  }
}

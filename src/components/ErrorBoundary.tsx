import { Component, type ErrorInfo, type ReactNode } from 'react'
import { RefreshCw, ArrowLeft } from 'lucide-react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ui-error]', error, info.componentStack)
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <div className="grid min-h-screen place-items-center bg-paper px-6 text-ink">
        <div className="max-w-md rounded-[16px] border border-line bg-surface p-8">
          <div className="eyebrow text-brand">Something went wrong</div>
          <h1 className="mt-3 font-display text-[2.2rem] leading-tight">This screen tripped on an unexpected error.</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Your saved workspace data on the server is safe. Reload to try again, or return to the website.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-brand px-4 text-[13px] font-medium text-white dark:text-[#06130c]"
            >
              <RefreshCw className="size-3.5" /> Reload
            </button>
            <a
              href="/"
              className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-line bg-surface px-4 text-[13px] font-medium text-ink"
            >
              <ArrowLeft className="size-3.5" /> Back to website
            </a>
          </div>
        </div>
      </div>
    )
  }
}

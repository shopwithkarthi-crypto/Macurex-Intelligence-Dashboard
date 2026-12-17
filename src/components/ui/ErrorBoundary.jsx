import { Component } from 'react'
import { RotateCcw, TriangleAlert } from 'lucide-react'

/** Keeps one failing module from taking down the whole demo. */
export class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidUpdate(prev) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null })
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-3 rounded-[6px] border border-line bg-surface p-8 text-center">
        <TriangleAlert size={22} className="text-warn" />
        <div>
          <p className="text-[14px] font-semibold text-ink">This module could not be displayed</p>
          <p className="mt-1 text-[12.5px] text-ink-2">The other modules still work. Reload this one, or switch filters and try again.</p>
        </div>
        <button
          type="button"
          onClick={() => this.setState({ error: null })}
          className="inline-flex h-8 items-center gap-1.5 rounded-[5px] border border-line px-3 text-[12.5px] font-medium text-ink hover:border-line-strong hover:bg-surface-2"
        >
          <RotateCcw size={13} />
          Reload module
        </button>
      </div>
    )
  }
}

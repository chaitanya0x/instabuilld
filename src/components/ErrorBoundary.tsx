import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#090d22] px-6 text-center text-white">
          <h1 className="font-display text-2xl font-semibold">Something went wrong</h1>
          <p className="mt-2 max-w-md text-sm text-zinc-400">
            Please refresh the page to load the latest version of Instant Cuts.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-brand-gradient mt-6 cursor-pointer rounded-full px-6 py-2.5 text-sm font-semibold text-white"
          >
            Refresh Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

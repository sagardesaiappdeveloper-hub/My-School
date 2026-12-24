import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected error',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Magic Moment runtime error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#110920] px-6 py-10 text-center text-[#FAF5E9]">
          <div className="w-full max-w-md rounded-2xl border border-[#E5B84B]/40 bg-[#1A0F30] p-6 shadow-2xl">
            <h1 className="font-display text-2xl font-semibold text-[#F7E19C]">
              Magic Moment
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#FAF5E9]">
              अ‍ॅप उघडताना तांत्रिक अडचण आली. कृपया पुन्हा लोड करा.
            </p>
            <p className="mt-1 text-xs text-[#C7BBD6]">
              Something went wrong while loading the app. Please reload the page.
            </p>
            {this.state.errorMessage && (
              <p className="mt-3 rounded-lg border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-left text-[11px] font-mono text-rose-200 break-words">
                {this.state.errorMessage.slice(0, 220)}
              </p>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="gold-button mt-5 w-full rounded-lg px-4 py-2.5 text-sm font-semibold cursor-pointer"
            >
              पुन्हा लोड करा / Reload
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

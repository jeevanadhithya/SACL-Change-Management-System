import React from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
  onGoHome?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error && error.message
        ? error.message
        : 'An unexpected error occurred while displaying this view.';
    return { hasError: true, errorMessage: message };
  }

  componentDidCatch(error: unknown) {
    // Keep console diagnostic for engineers without crashing the UI shell
    console.error('UI ErrorBoundary caught an error:', error);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  private handleHome = () => {
    this.setState({ hasError: false, errorMessage: '' });
    if (this.props.onGoHome) {
      this.props.onGoHome();
    } else {
      window.location.reload();
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="surface-card max-w-2xl mx-auto my-8 p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6 text-[#D97706]" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-[#171717]">
            {this.props.fallbackTitle || 'Unable to display this section'}
          </h2>
          <p className="text-sm text-[#606770] max-w-md mx-auto">
            {this.state.errorMessage ||
              'Some form data could not be rendered. Try reloading this view or return to the dashboard.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={this.handleRetry}
            className="btn-primary"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Retry View</span>
          </button>
          <button
            type="button"
            onClick={this.handleHome}
            className="btn-secondary"
          >
            <Home className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </button>
        </div>
      </div>
    );
  }
}

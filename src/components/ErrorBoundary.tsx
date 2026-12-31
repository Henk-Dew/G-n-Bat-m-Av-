import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Beklenmeyen bir hata oluştu.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#0f1722] p-6">
          <div className="app-surface max-w-md w-full rounded-2xl p-6 text-center">
            <h1 className="font-display text-3xl font-bold text-red-400">
              Bir Hata Oluştu
            </h1>
            <p className="text-sm text-slate-300 mt-2 break-words">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="app-btn mt-5 min-h-[46px] rounded-xl bg-amber-500 text-slate-950 px-6 text-sm font-bold cursor-pointer"
            >
              Yeniden Yükle
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

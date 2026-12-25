import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let readable = 'Terjadi kendala saat menampilkan halaman.';
    if (error.message.includes('Missing or insufficient permissions')) {
      readable = 'Akses ditolak oleh aturan keamanan database. Pastikan Anda masuk dengan akun Panitia atau Admin.';
    } else if (error.message.includes('Quota exceeded')) {
      readable = 'Batas kuota harian database tercapai. Silakan coba kembali besok.';
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-surface border border-line rounded-2xl p-8 text-center">
            <AlertTriangle className="w-10 h-10 text-danger mx-auto mb-4" />
            <h1 className="text-xl font-semibold text-ink mb-2">Halaman Mengalami Kendala</h1>
            <p className="text-sm text-ink-muted mb-6 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-ink text-white text-sm font-medium hover:bg-ink/90 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

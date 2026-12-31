import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        onClick={() => void install()}
        className="app-btn min-h-[44px] px-3.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-md"
      >
        <Download className="w-4 h-4" />
        Uygulamayı Kur
      </button>
    );
  }

  return (
    <>
      <button
        onClick={() => setShowGuide(true)}
        className="app-btn min-h-[44px] px-3.5 rounded-xl bg-slate-900/80 border border-white/15 text-slate-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        title="Ana ekrana ekle"
      >
        <Smartphone className="w-4 h-4 text-amber-400" />
        <span className="hidden sm:inline">Android’e Kur</span>
        <span className="sm:hidden">Kur</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Uygulamayı Telefona Kur"
        >
          <div className="app-surface w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl p-5 pb-safe">
            <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-4 sm:hidden" />
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-2xl font-bold text-white">
                {isIOS ? 'iPhone / iPad’e Ekle' : 'Android’e Uygulama Olarak Kur'}
              </h3>
              <button
                onClick={() => setShowGuide(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-300 hover:bg-white/10 cursor-pointer"
                aria-label="Kapat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {isIOS ? (
              <ol className="text-sm text-slate-200 space-y-2 list-decimal list-inside leading-relaxed">
                <li>Safari alt çubuğundaki <strong>Paylaş</strong> simgesine dokunun.</li>
                <li>Aşağı kaydırıp <strong>Ana Ekrana Ekle</strong> seçeneğini seçin.</li>
                <li>Sağ üstten <strong>Ekle</strong> diyerek tam ekran uygulama olarak açın.</li>
              </ol>
            ) : (
              <ol className="text-sm text-slate-200 space-y-2 list-decimal list-inside leading-relaxed">
                <li>Chrome sağ üst köşesindeki <strong>⋮ (Menü)</strong> simgesine dokunun.</li>
                <li><strong>Ana ekrana ekle</strong> veya <strong>Uygulamayı yükle</strong> seçeneğine dokunun.</li>
                <li>Onaylayın; Günbatımı Avı tam ekran Android uygulaması gibi açılacaktır.</li>
              </ol>
            )}
            <button
              onClick={() => setShowGuide(false)}
              className="app-btn mt-5 w-full min-h-[48px] rounded-xl bg-amber-500 text-slate-950 font-semibold text-sm cursor-pointer"
            >
              Anladım
            </button>
          </div>
        </div>
      )}
    </>
  );
}

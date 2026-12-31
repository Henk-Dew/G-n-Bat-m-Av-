import { useEffect, useState, useCallback } from 'react';
import { Trash2, X, LogIn, LogOut, RefreshCw } from 'lucide-react';
import { User } from 'firebase/auth';
import { GameMode, LeaderboardEntry } from '../types';
import { WEAPON_MAP } from '../game/constants';
import {
  fetchLeaderboard,
  deleteLeaderboardEntry,
  signInWithGoogle,
  signOutUser,
} from '../firebase';

interface LeaderboardModalProps {
  user: User | null;
  onClose: () => void;
}

export function LeaderboardModal({ user, onClose }: LeaderboardModalProps) {
  const [filter, setFilter] = useState<'all' | GameMode>('all');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const load = useCallback(async (selected: 'all' | GameMode) => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchLeaderboard(selected);
      setEntries(list);
    } catch (err) {
      setError(
        err instanceof Error && err.message.includes('PERMISSION_DENIED')
          ? 'Liderlik tablosu erişim izni reddedildi.'
          : 'Liderlik tablosu yüklenemedi. Lütfen tekrar deneyin.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(filter);
  }, [filter, load]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch {
      setError('Google girişi tamamlanamadı.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleDelete = async (entryId: string) => {
    try {
      await deleteLeaderboardEntry(entryId);
      setEntries((prev) => prev.filter((item) => item.id !== entryId));
    } catch {
      setError('Kayıt silinemedi.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Çevrimiçi Liderlik Tablosu"
    >
      <div className="app-surface w-full sm:max-w-3xl max-h-[90vh] rounded-t-3xl sm:rounded-2xl flex flex-col">
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mt-3 sm:hidden" />
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
              Liderlik Tablosu
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
              Tüm cihazlardan kaydedilen en yüksek çevrimiçi skorlar
            </p>
          </div>
          <button
            onClick={onClose}
            className="app-btn min-h-[44px] min-w-[44px] rounded-xl bg-white/10 text-white flex items-center justify-center cursor-pointer"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-3 border-b border-white/10 bg-slate-900/60">
          <div className="flex items-center gap-1.5">
            {([
              { id: 'all', label: 'Tümü' },
              { id: 'solo', label: 'Tek Kişilik' },
              { id: 'versus', label: '2 Kişilik' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`app-btn min-h-[40px] px-3 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-white/10 text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
            <button
              onClick={() => void load(filter)}
              className="app-btn min-h-[40px] min-w-[40px] rounded-xl bg-white/10 text-white flex items-center justify-center cursor-pointer"
              title="Yenile"
              aria-label="Yenile"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <span className="text-xs font-medium text-emerald-400 truncate max-w-[140px]">
                  {user.displayName || user.email}
                </span>
                <button
                  onClick={() => void signOutUser()}
                  className="app-btn min-h-[40px] px-3 rounded-xl bg-white/10 text-slate-100 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Çıkış
                </button>
              </>
            ) : (
              <button
                onClick={() => void handleSignIn()}
                disabled={authBusy}
                className="app-btn min-h-[40px] px-3.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                Skor Kaydetmek İçin Giriş
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto app-scroll px-5 py-3 pb-safe">
          {error && (
            <div className="mb-3 p-3 rounded-xl border border-red-400/50 bg-red-950/60 text-red-200 text-xs sm:text-sm">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-12 text-center text-sm text-amber-300">
              Skorlar yükleniyor...
            </div>
          ) : entries.length === 0 ? (
            <div className="py-12 text-center">
              <div className="font-display text-2xl font-bold text-white">
                Henüz kayıtlı skor yok
              </div>
              <p className="text-sm text-slate-400 mt-1">
                İlk yüksek skoru sen kaydet!
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[11px] font-semibold text-slate-400">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-2">Oyuncu</th>
                  <th className="py-2 pr-2">Puan</th>
                  <th className="py-2 pr-2 hidden sm:table-cell">Mod</th>
                  <th className="py-2 pr-2 hidden sm:table-cell">İsabet</th>
                  <th className="py-2 pr-2 hidden md:table-cell">Silah</th>
                  <th className="py-2 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry, idx) => {
                  const isMine = user?.uid === entry.playerUid;
                  return (
                    <tr
                      key={entry.id}
                      className={`border-b border-white/5 text-sm ${
                        idx === 0
                          ? 'text-amber-300 font-semibold'
                          : isMine
                            ? 'text-emerald-300'
                            : 'text-slate-100'
                      }`}
                    >
                      <td className="py-3 pr-2 font-mono-num">{idx + 1}</td>
                      <td className="py-3 pr-2 truncate max-w-[140px]">
                        {entry.playerName}
                      </td>
                      <td className="py-3 pr-2 font-mono-num font-bold">
                        {entry.score}
                      </td>
                      <td className="py-3 pr-2 text-xs text-slate-400 hidden sm:table-cell whitespace-nowrap">
                        {entry.mode === 'versus' ? '2 Kişi' : 'Solo'} · {entry.durationSec}s
                      </td>
                      <td className="py-3 pr-2 font-mono-num text-xs hidden sm:table-cell">
                        %{entry.accuracy}
                      </td>
                      <td className="py-3 pr-2 text-xs text-slate-300 hidden md:table-cell whitespace-nowrap">
                        {WEAPON_MAP[entry.topWeapon]?.shortName || 'Tabanca'}
                      </td>
                      <td className="py-3 text-right">
                        {isMine && (
                          <button
                            onClick={() => void handleDelete(entry.id)}
                            className="p-2 rounded-lg text-red-400 hover:bg-red-500/15 cursor-pointer"
                            title="Kaydı sil"
                            aria-label="Kaydı sil"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

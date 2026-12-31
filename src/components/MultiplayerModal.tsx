import { useState } from 'react';
import { Copy, Check, X, Users, LogOut } from 'lucide-react';
import { DurationSec, RoomState } from '../types';
import { DURATION_OPTIONS } from '../game/constants';

interface MultiplayerModalProps {
  nickname: string;
  onNicknameChange: (name: string) => void;
  durationSec: DurationSec;
  onDurationChange: (sec: DurationSec) => void;
  room: RoomState | null;
  playerId: string | null;
  error: string | null;
  notice: string | null;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onSetRoomDuration: (sec: DurationSec) => void;
  onToggleReady: (ready: boolean) => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

export function MultiplayerModal({
  nickname,
  onNicknameChange,
  durationSec,
  onDurationChange,
  room,
  playerId,
  error,
  notice,
  onCreateRoom,
  onJoinRoom,
  onSetRoomDuration,
  onToggleReady,
  onLeaveRoom,
  onClose,
}: MultiplayerModalProps) {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const isHost = room?.hostId === playerId;
  const selfPlayer = room?.players.find((p) => p.id === playerId) || null;
  const opponent = room?.players.find((p) => p.id !== playerId) || null;

  const copyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="2 Kişilik Canlı Oda"
    >
      <div className="app-surface w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl flex flex-col">
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mt-3 sm:hidden" />
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2 leading-tight">
              <Users className="w-5 h-5 text-amber-400" />
              2 Kişilik Oda
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
              Oda kodu ile iki telefonu canlı eşleştirin ve yarışın.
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

        <div className="p-5 pb-safe flex flex-col gap-4">
          {error && (
            <div className="p-3 rounded-xl border border-red-400/50 bg-red-950/60 text-red-200 text-xs sm:text-sm">
              {error}
            </div>
          )}
          {notice && (
            <div className="p-3 rounded-xl border border-emerald-400/50 bg-emerald-950/60 text-emerald-200 text-xs sm:text-sm">
              {notice}
            </div>
          )}

          {!room ? (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Avcı Adı
                </label>
                <input
                  type="text"
                  maxLength={18}
                  value={nickname}
                  onChange={(e) => onNicknameChange(e.target.value)}
                  placeholder="Örn: KartalAvcı"
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-950/80 border border-white/15 focus:border-amber-400 focus:outline-none text-sm text-white"
                />
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-300 mb-1.5">
                  Maç Süresi
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {DURATION_OPTIONS.map((sec) => (
                    <button
                      key={sec}
                      onClick={() => onDurationChange(sec)}
                      className={`app-btn min-h-[44px] rounded-xl text-xs font-bold cursor-pointer ${
                        durationSec === sec
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-white/10 text-slate-200'
                      }`}
                    >
                      {sec} sn
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={onCreateRoom}
                className="app-btn min-h-[48px] rounded-xl bg-orange-500 text-slate-950 text-sm font-bold cursor-pointer"
              >
                Yeni Oda Kur
              </button>

              <div className="border-t border-white/10 pt-4 flex flex-col gap-2">
                <label className="block text-xs font-semibold text-emerald-400">
                  Oda Kodu ile Katıl
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={4}
                    value={joinCode}
                    onChange={(e) =>
                      setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                    }
                    placeholder="ABCD"
                    className="flex-1 min-h-[48px] px-3 rounded-xl bg-slate-950/80 border border-white/15 focus:border-emerald-400 focus:outline-none font-mono-num tracking-[0.25em] text-lg font-bold text-center text-amber-300 uppercase"
                  />
                  <button
                    onClick={() => onJoinRoom(joinCode)}
                    className="app-btn min-h-[48px] rounded-xl bg-emerald-500 text-slate-950 px-5 text-sm font-bold cursor-pointer whitespace-nowrap"
                  >
                    Katıl
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="p-4 rounded-2xl bg-slate-950/75 border border-amber-400/50 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-amber-400">
                    Oda Kodu (diğer cihazla paylaş)
                  </div>
                  <div className="font-mono-num text-3xl font-bold tracking-[0.22em] text-white mt-0.5">
                    {room.code}
                  </div>
                </div>
                <button
                  onClick={() => void copyCode()}
                  className="app-btn min-h-[44px] px-3.5 rounded-xl bg-white/10 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  {copied ? 'Kopyalandı' : 'Kopyala'}
                </button>
              </div>

              {isHost && room.phase === 'waiting' && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-300">Süre:</span>
                  <div className="flex items-center gap-1.5">
                    {DURATION_OPTIONS.map((sec) => (
                      <button
                        key={sec}
                        onClick={() => onSetRoomDuration(sec)}
                        className={`app-btn min-h-[40px] px-3 rounded-xl text-xs font-bold cursor-pointer ${
                          room.durationSec === sec
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-white/10 text-slate-200'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-emerald-950/35 border border-emerald-400/50">
                  <div className="text-[11px] font-semibold text-emerald-400">Sen</div>
                  <div className="font-display text-xl font-bold text-white truncate mt-0.5">
                    {selfPlayer?.name || nickname}
                  </div>
                  <div className="text-xs text-slate-300">
                    {selfPlayer?.ready ? 'Hazır ✓' : 'Hazırlanıyor'}
                  </div>
                </div>
                <div
                  className={`p-3.5 rounded-2xl border ${
                    opponent && opponent.connected
                      ? 'bg-orange-950/35 border-orange-400/50'
                      : 'bg-slate-950/40 border-dashed border-white/20'
                  }`}
                >
                  <div className="text-[11px] font-semibold text-orange-400">Rakip</div>
                  {opponent && opponent.connected ? (
                    <>
                      <div className="font-display text-xl font-bold text-white truncate mt-0.5">
                        {opponent.name}
                      </div>
                      <div className="text-xs text-slate-300">
                        {opponent.ready ? 'Hazır ✓' : 'Bekleniyor'}
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-slate-400 mt-1.5">
                      2. cihaz bekleniyor...
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => onToggleReady(!selfPlayer?.ready)}
                  disabled={!opponent || !opponent.connected}
                  className={`app-btn flex-1 min-h-[48px] rounded-xl text-xs sm:text-sm font-bold cursor-pointer ${
                    selfPlayer?.ready
                      ? 'bg-white/15 text-white'
                      : 'bg-emerald-500 text-slate-950'
                  }`}
                >
                  {selfPlayer?.ready ? 'Hazırı İptal Et' : 'Hazırım · Maçı Başlat'}
                </button>
                <button
                  onClick={onLeaveRoom}
                  className="app-btn min-h-[48px] rounded-xl bg-red-600/90 text-white px-4 text-xs font-semibold cursor-pointer flex items-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" />
                  Ayrıl
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

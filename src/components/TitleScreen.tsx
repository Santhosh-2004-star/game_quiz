import React, { useEffect, useState } from 'react';
import {
  Award,
  Cloud,
  CloudOff,
  Download,
  FilePlus2,
  LogIn,
  LogOut,
  Play,
  RefreshCw,
  Shield,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CATEGORIES, CURRENT_SEASON, getSeasonTier } from '../data/catalog';
import { CategoryId, PlayerProfile, SharedChallenge } from '../types/game';
import { PlayerAvatar } from './PlayerAvatar';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface TitleScreenProps {
  profile: PlayerProfile;
  selectedCategory: CategoryId;
  onSelectCategory: (cat: CategoryId) => void;
  onStartMatch: (category: CategoryId) => void;
  onOpenLeaderboard: () => void;
  onOpenArmory: () => void;
  onOpenGuilds: () => void;
  onOpenCustomQuizzes: () => void;
  hasOpenModal?: boolean;
  onJoinChallengeCode: (code: string) => void;
  activeChallenge: SharedChallenge | null;
  onClearChallenge: () => void;
  isOnline: boolean;
  pendingSyncCount: number;
  isSyncing: boolean;
  onSyncNow: () => void;
  isSignedIn: boolean;
  userEmail: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  profile,
  selectedCategory,
  onSelectCategory,
  onStartMatch,
  onOpenLeaderboard,
  onOpenArmory,
  onOpenGuilds,
  onOpenCustomQuizzes,
  hasOpenModal = false,
  onJoinChallengeCode,
  activeChallenge,
  onClearChallenge,
  isOnline,
  pendingSyncCount,
  isSyncing,
  onSyncNow,
  isSignedIn,
  userEmail,
  onSignIn,
  onSignOut,
  isMuted,
  onToggleMute,
}) => {
  const [challengeInput, setChallengeInput] = useState('');
  const [showChallengeInput, setShowChallengeInput] = useState(false);
  const [backdropFailed, setBackdropFailed] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSHint, setShowIOSHint] = useState(false);

  const tierInfo = getSeasonTier(profile.seasonScore);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (hasOpenModal) return;
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA' ||
        document.activeElement?.tagName === 'SELECT'
      ) {
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStartMatch(activeChallenge ? activeChallenge.category : selectedCategory);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasOpenModal, onStartMatch, selectedCategory, activeChallenge]);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#0C111D] text-slate-100 flex flex-col justify-between">
      {/* Illustrated Key-Art Backdrop */}
      <div className="absolute inset-0 pointer-events-none select-none">
        {!backdropFailed ? (
          <img
            src="/src/assets/images/arena_backdrop_1796042070122.jpg"
            alt="Lorebound nocturnal observatory arena"
            referrerPolicy="no-referrer"
            onError={() => setBackdropFailed(true)}
            className="w-full h-full object-cover object-right opacity-75"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#0C111D] via-[#131D33] to-[#1A243D]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0C111D] via-[#0C111D]/88 to-[#0C111D]/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0C111D] via-transparent to-[#0C111D]/60" />
      </div>

      {/* Perimeter Game HUD Top Strip (Unobstructed, No Website Navbar) */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 px-6 pt-5 pb-2 max-w-[1380px] w-full mx-auto">
        {/* Left: Connectivity & Cloud Sync Status */}
        <div className="flex items-center gap-3 text-xs text-slate-300">
          <div className="flex items-center gap-2 bg-[#151C2C]/90 border border-slate-800 px-3 py-1.5 rounded-lg">
            {isOnline ? (
              <Cloud className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <CloudOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            )}
            <span className="whitespace-nowrap font-medium">
              {isOnline ? 'Online' : 'Offline Mode'}
            </span>
            {pendingSyncCount > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="font-mono-num text-amber-400 whitespace-nowrap">
                  {pendingSyncCount} queued
                </span>
              </>
            )}
          </div>

          {isOnline && isSignedIn && pendingSyncCount > 0 && (
            <button
              onClick={onSyncNow}
              disabled={isSyncing}
              className="flex items-center gap-1.5 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              {isSyncing ? 'Syncing' : 'Sync Now'}
            </button>
          )}
        </div>

        {/* Right: Audio, PWA Install & Account */}
        <div className="flex items-center gap-2.5">
          {!isInstalled && isInstallable && (
            <button
              onClick={install}
              className="flex items-center gap-1.5 bg-[#151C2C]/90 hover:bg-slate-800 border border-slate-700 text-slate-200 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              Install App
            </button>
          )}
          {!isInstalled && !isInstallable && isIOS && (
            <button
              onClick={() => setShowIOSHint((v) => !v)}
              className="flex items-center gap-1.5 bg-[#151C2C]/90 hover:bg-slate-800 border border-slate-700 text-slate-200 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              Install
            </button>
          )}

          <button
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            className="flex items-center justify-center w-9 h-9 bg-[#151C2C]/90 hover:bg-slate-800 border border-slate-700 text-slate-300 rounded-lg transition-colors shrink-0"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {isSignedIn ? (
            <button
              onClick={onSignOut}
              title={userEmail || 'Signed in'}
              className="flex items-center gap-2 bg-[#151C2C]/90 hover:bg-slate-800 border border-slate-700 text-slate-200 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <span className="max-w-[120px] truncate">{profile.displayName}</span>
              <LogOut className="w-3.5 h-3.5 text-slate-400" />
            </button>
          ) : (
            <button
              onClick={onSignIn}
              disabled={!isOnline}
              className="flex items-center gap-1.5 bg-[#151C2C]/90 hover:bg-slate-800 disabled:opacity-50 border border-amber-500/40 text-amber-300 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In to Sync
            </button>
          )}
        </div>
      </div>

      {showIOSHint && (
        <div className="relative z-20 mx-auto max-w-md bg-[#151C2C] border border-slate-700 rounded-lg px-4 py-2.5 text-xs text-slate-300">
          Tap Safari’s Share icon, then choose Add to Home Screen to install Lorebound offline.
        </div>
      )}

      {/* Main Title Arena Content (Left Calm Space Anchor + Category Selector) */}
      <div className="relative z-10 flex-1 flex items-center max-w-[1380px] w-full mx-auto px-6 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 w-full items-center">
          {/* Left Column: Bespoke SVG Lockup, Player Card & Primary Start CTA */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3">
              <div className="text-xs font-medium text-amber-400 tracking-wide">
                {CURRENT_SEASON.name} · {CURRENT_SEASON.endsLabel}
              </div>

              {/* Bespoke Inline SVG Title Lockup */}
              <svg
                viewBox="0 0 460 76"
                className="w-full max-w-[430px] h-auto"
                role="img"
                aria-label="Lorebound"
              >
                <defs>
                  <linearGradient id="loreGold" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FDE68A" />
                    <stop offset="55%" stopColor="#F59E0B" />
                    <stop offset="100%" stopColor="#D97706" />
                  </linearGradient>
                </defs>
                <path
                  d="M28 12L46 22V41C46 53 38 61 28 65C18 61 10 53 10 41V22L28 12Z"
                  fill="#151C2C"
                  stroke="url(#loreGold)"
                  strokeWidth="2.5"
                />
                <path
                  d="M23 26V47H35"
                  fill="none"
                  stroke="#F8FAFC"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="35" cy="26" r="2.8" fill="#F59E0B" />
                <text
                  x="64"
                  y="52"
                  fill="#F8FAFC"
                  fontFamily="Fraunces, Georgia, serif"
                  fontSize="46"
                  fontWeight="700"
                  letterSpacing="2"
                >
                  LOREBOUND
                </text>
              </svg>

              <p className="text-sm sm:text-base text-slate-300 max-w-lg leading-relaxed">
                Compete across six knowledge realms, unlock custom character skins, climb seasonal leaderboards, and conquer guild challenges—online or offline.
              </p>
            </div>

            {/* Active Friend Challenge Banner (if launched from shared link/code) */}
            {activeChallenge && (
              <div className="bg-[#151C2C]/95 border border-amber-500/50 rounded-xl p-4 flex items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="text-xs font-semibold text-amber-400">
                    Friend Challenge Active
                    {activeChallenge.customQuizTitle ? ` · ${activeChallenge.customQuizTitle}` : ''}
                  </div>
                  <div className="text-sm text-slate-100">
                    {activeChallenge.creatorScore > 0 ? (
                      <>
                        Beat <span className="font-semibold">{activeChallenge.creatorName}</span>’s score of{' '}
                        <span className="font-mono-num font-bold text-amber-300">
                          {activeChallenge.creatorScore.toLocaleString()}
                        </span>
                      </>
                    ) : (
                      <>
                        Open duel from <span className="font-semibold">{activeChallenge.creatorName}</span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  onClick={onClearChallenge}
                  className="text-xs text-slate-400 hover:text-slate-200 px-2.5 py-1.5 rounded-lg border border-slate-700 whitespace-nowrap shrink-0"
                >
                  Clear
                </button>
              </div>
            )}

            {/* Player Summary Strip */}
            <div className="bg-[#151C2C]/90 border border-slate-800 rounded-xl p-4 flex items-center justify-between gap-4 max-w-xl">
              <div className="flex items-center gap-3.5 min-w-0">
                <PlayerAvatar skinId={profile.equippedSkinId} size="lg" />
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-100 truncate">
                      {profile.displayName}
                    </span>
                    {profile.guildTag && (
                      <span className="text-xs font-mono-num text-amber-400 shrink-0">
                        [{profile.guildTag}]
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span style={{ color: tierInfo.current.accentHex }} className="font-medium">
                      {tierInfo.current.name}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num text-slate-300">
                      {profile.seasonScore.toLocaleString()} Season Pts
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">
                      {profile.bestStreak} Best Streak
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={onOpenArmory}
                className="px-3.5 py-2 bg-[#1E293B] hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Customize
              </button>
            </div>

            {/* Primary Start CTA + Secondary Arena Hub Buttons */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() =>
                  onStartMatch(activeChallenge ? activeChallenge.category : selectedCategory)
                }
                className="flex items-center gap-2.5 px-7 py-3.5 bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-bold text-base rounded-xl shadow-lg shadow-amber-500/20 transition-all whitespace-nowrap shrink-0"
              >
                <Play className="w-5 h-5 fill-current" />
                {activeChallenge ? 'Accept Challenge' : 'Start Match'}
              </button>

              <button
                onClick={onOpenCustomQuizzes}
                className="flex items-center gap-2 px-4 py-3.5 bg-[#151C2C]/90 hover:bg-[#1E293B] border border-slate-700 text-slate-100 font-medium text-sm rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <FilePlus2 className="w-4 h-4 text-amber-400" />
                Custom Quizzes
              </button>

              <button
                onClick={onOpenLeaderboard}
                className="flex items-center gap-2 px-4 py-3.5 bg-[#151C2C]/90 hover:bg-[#1E293B] border border-slate-700 text-slate-100 font-medium text-sm rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <Trophy className="w-4 h-4 text-amber-400" />
                Leaderboards
              </button>

              <button
                onClick={onOpenArmory}
                className="flex items-center gap-2 px-4 py-3.5 bg-[#151C2C]/90 hover:bg-[#1E293B] border border-slate-700 text-slate-100 font-medium text-sm rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <Award className="w-4 h-4 text-sky-400" />
                Skins & Badges
              </button>

              <button
                onClick={onOpenGuilds}
                className="flex items-center gap-2 px-4 py-3.5 bg-[#151C2C]/90 hover:bg-[#1E293B] border border-slate-700 text-slate-100 font-medium text-sm rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <Users className="w-4 h-4 text-emerald-400" />
                Guilds & Challenges
              </button>
            </div>

            {/* Enter Friend Challenge Code */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {!showChallengeInput ? (
                <button
                  onClick={() => setShowChallengeInput(true)}
                  className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-amber-300 transition-colors"
                >
                  <Swords className="w-3.5 h-3.5" />
                  Have a Friend Challenge code?
                </button>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (challengeInput.trim()) {
                      onJoinChallengeCode(challengeInput.trim());
                      setChallengeInput('');
                    }
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={challengeInput}
                    onChange={(e) => setChallengeInput(e.target.value)}
                    placeholder="Enter code (e.g. ch_...)"
                    className="bg-[#151C2C] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500 w-48"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-lg whitespace-nowrap"
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowChallengeInput(false)}
                    className="px-2 py-1.5 text-xs text-slate-400 hover:text-slate-200"
                  >
                    Cancel
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Right Column: Quiz Category Selection Grid */}
          <div className="lg:col-span-6">
            <div className="bg-[#151C2C]/85 border border-slate-800/90 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-100">Select Realm</h2>
                  <p className="text-xs text-slate-400">
                    10 timed questions · Speed & streak multipliers · Works offline
                  </p>
                </div>
                {profile.guildName && (
                  <div className="text-right text-xs text-slate-400 hidden sm:block">
                    <div className="flex items-center justify-end gap-1 text-emerald-400 font-medium">
                      <Shield className="w-3.5 h-3.5" />
                      {profile.guildName}
                    </div>
                    <div>Matches boost guild challenge</div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CATEGORIES.map((cat) => {
                  const isActive =
                    (activeChallenge ? activeChallenge.category : selectedCategory) === cat.id;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => {
                        if (activeChallenge) onClearChallenge();
                        onSelectCategory(cat.id);
                      }}
                      className={`text-left p-3.5 rounded-xl border transition-all min-h-[68px] flex flex-col justify-between ${
                        isActive
                          ? 'bg-[#1E293B] border-amber-500/80 shadow-sm'
                          : 'bg-[#0C111D]/70 border-slate-800 hover:border-slate-700 hover:bg-[#151C2C]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-slate-100 truncate">
                          {cat.name}
                        </span>
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: cat.accentColor }}
                        />
                      </div>
                      <span className="text-xs text-slate-400 truncate mt-1">{cat.tagline}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Flat Control-Hint Footer Line */}
      <div className="relative z-10 px-6 pb-4 text-center text-xs text-slate-400">
        Enter Start Match · 1–4 Answer · Space Next · Esc Pause
      </div>
    </div>
  );
};

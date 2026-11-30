import React, { useEffect, useState } from 'react';
import { Award, CloudOff, Crown, Trophy, X } from 'lucide-react';
import { CATEGORIES, CURRENT_SEASON, SEASON_TIERS } from '../data/catalog';
import { fetchLeaderboard, fetchSeasonTopPlayers } from '../services/syncEngine';
import { CategoryId, LeaderboardEntry, PlayerProfile } from '../types/game';
import { PlayerAvatar } from './PlayerAvatar';

interface LeaderboardModalProps {
  profile: PlayerProfile;
  isSignedIn: boolean;
  isOnline: boolean;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  profile,
  isSignedIn,
  isOnline,
  onClose,
}) => {
  const [tab, setTab] = useState<'scores' | 'season' | 'rewards'>('scores');
  const [categoryFilter, setCategoryFilter] = useState<CategoryId | 'all'>('all');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [seasonPlayers, setSeasonPlayers] = useState<PlayerProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);

    if (tab === 'scores') {
      fetchLeaderboard(categoryFilter, isSignedIn)
        .then((rows) => {
          if (active) setEntries(rows);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else if (tab === 'season') {
      fetchSeasonTopPlayers(isSignedIn)
        .then((rows) => {
          if (active) setSeasonPlayers(rows);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      setLoading(false);
    }

    return () => {
      active = false;
    };
  }, [tab, categoryFilter, isSignedIn, isOnline]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 sm:p-6">
      <div className="bg-[#151C2C] border border-slate-800 rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden animate-pop">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-slate-50 flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              Global Scoreboard
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {CURRENT_SEASON.name} · {CURRENT_SEASON.endsLabel}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close leaderboard"
            className="w-9 h-9 rounded-lg bg-[#0C111D] border border-slate-800 hover:border-slate-700 flex items-center justify-center text-slate-400 hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 pt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#0C111D] border border-slate-800 rounded-xl">
            <button
              onClick={() => setTab('scores')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                tab === 'scores'
                  ? 'bg-[#1E293B] text-amber-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Top Match Runs
            </button>
            <button
              onClick={() => setTab('season')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                tab === 'season'
                  ? 'bg-[#1E293B] text-amber-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Seasonal Standings
            </button>
            <button
              onClick={() => setTab('rewards')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                tab === 'rewards'
                  ? 'bg-[#1E293B] text-amber-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Seasonal Rewards
            </button>
          </div>

          {tab === 'scores' && (
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as CategoryId | 'all')}
              className="bg-[#0C111D] border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
            >
              <option value="all">All Realms</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Offline / Guest Notice */}
        {(!isSignedIn || !isOnline) && tab !== 'rewards' && (
          <div className="mx-6 mt-3 px-3.5 py-2 rounded-lg bg-[#0C111D] border border-slate-800 text-xs text-slate-300 flex items-center gap-2">
            <CloudOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            {!isOnline
              ? 'Offline Mode — Showing locally cached high scores.'
              : 'Sign in with Google on the title screen to view and compete on the live global cloud scoreboard.'}
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-2.5">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-400">Loading standings...</div>
          ) : tab === 'scores' ? (
            entries.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400">
                No scores recorded in this realm yet. Play a match to claim the top rank!
              </div>
            ) : (
              entries.map((entry, idx) => {
                const catName =
                  CATEGORIES.find((c) => c.id === entry.category)?.name || entry.category;
                const isSelf = entry.uid === profile.uid;
                return (
                  <div
                    key={entry.id}
                    className={`flex items-center justify-between gap-4 p-3 rounded-xl border ${
                      isSelf
                        ? 'bg-amber-500/10 border-amber-500/40'
                        : 'bg-[#0C111D] border-slate-800/80'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 text-center font-mono-num text-sm font-bold shrink-0 ${
                          idx === 0
                            ? 'text-amber-400'
                            : idx === 1
                            ? 'text-slate-200'
                            : idx === 2
                            ? 'text-amber-700'
                            : 'text-slate-500'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <PlayerAvatar skinId={entry.skinId} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-100 truncate">
                          <span className="truncate">{entry.displayName}</span>
                          {entry.guildTag && (
                            <span className="font-mono-num text-xs text-amber-400">
                              [{entry.guildTag}]
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400 truncate">
                          {catName} · {entry.accuracy}% accuracy · {entry.maxStreak}x streak
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono-num font-bold text-sm text-amber-400">
                        {entry.score.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {entry.isOfflineLocal ? 'Local' : 'Cloud'}
                      </div>
                    </div>
                  </div>
                );
              })
            )
          ) : tab === 'season' ? (
            seasonPlayers.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400">
                {isSignedIn
                  ? 'No seasonal standings published yet.'
                  : 'Sign in with Google to load live Season 1 rankings.'}
              </div>
            ) : (
              seasonPlayers.map((p, idx) => (
                <div
                  key={p.uid}
                  className={`flex items-center justify-between gap-4 p-3 rounded-xl border ${
                    p.uid === profile.uid
                      ? 'bg-amber-500/10 border-amber-500/40'
                      : 'bg-[#0C111D] border-slate-800/80'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 text-center font-mono-num text-sm font-bold text-slate-300 shrink-0">
                      #{idx + 1}
                    </span>
                    <PlayerAvatar skinId={p.equippedSkinId} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-100 truncate">
                        {p.displayName}
                      </div>
                      <div className="text-xs text-slate-400">
                        {p.gamesPlayed} matches · {p.perfectRounds} perfect · {p.bestStreak}x best streak
                      </div>
                    </div>
                  </div>
                  <div className="font-mono-num font-bold text-sm text-sky-400 shrink-0">
                    {p.seasonScore.toLocaleString()} pts
                  </div>
                </div>
              ))
            )
          ) : (
            <div className="space-y-3">
              <div className="bg-[#0C111D] border border-slate-800 rounded-xl p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-400">Your Season 1 Total</div>
                  <div className="font-mono-num text-xl font-bold text-amber-400">
                    {profile.seasonScore.toLocaleString()} pts
                  </div>
                </div>
                <Crown className="w-7 h-7 text-amber-400" />
              </div>

              {SEASON_TIERS.map((tier) => {
                const reached = profile.seasonScore >= tier.minSeasonScore;
                return (
                  <div
                    key={tier.id}
                    className={`p-4 rounded-xl border flex items-center justify-between gap-4 ${
                      reached
                        ? 'bg-emerald-500/10 border-emerald-500/40'
                        : 'bg-[#0C111D] border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-9 h-9 rounded-lg bg-[#151C2C] border border-slate-700 flex items-center justify-center shrink-0"
                        style={{ color: tier.accentHex }}
                      >
                        <Award className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-100">{tier.name}</div>
                        <div className="text-xs text-slate-400">Reward: {tier.rewardLabel}</div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono-num text-xs font-semibold text-slate-200">
                        {tier.minSeasonScore.toLocaleString()} pts
                      </div>
                      <div
                        className={`text-[11px] font-medium ${
                          reached ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        {reached ? 'Unlocked' : 'Locked'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { Award, RotateCcw, Share2, Shield, Sparkles, Swords, Trophy } from 'lucide-react';
import { BADGES, CATEGORIES, CHARACTER_SKINS, CURRENT_SEASON, getSeasonTier } from '../data/catalog';
import { MatchResult, PlayerProfile } from '../types/game';
import { BadgeIcon, PlayerAvatar } from './PlayerAvatar';

interface RoundSummaryModalProps {
  profile: PlayerProfile;
  result: MatchResult;
  onPlayAgain: () => void;
  onReturnToMenu: () => void;
  onShareMatch: () => void;
  isOnline: boolean;
}

export const RoundSummaryModal: React.FC<RoundSummaryModalProps> = ({
  profile,
  result,
  onPlayAgain,
  onReturnToMenu,
  onShareMatch,
  isOnline,
}) => {
  const categoryMeta = CATEGORIES.find((c) => c.id === result.category) || CATEGORIES[0];
  const tierInfo = getSeasonTier(profile.seasonScore);
  const unlockedSkinObjects = CHARACTER_SKINS.filter((s) =>
    result.newlyUnlockedSkins.includes(s.id)
  );
  const unlockedBadgeObjects = BADGES.filter((b) =>
    result.newlyUnlockedBadges.includes(b.id)
  );

  const beatFriend =
    result.challengeCreatorScore !== undefined && result.score > result.challengeCreatorScore;

  return (
    <div className="min-h-screen w-full bg-[#0C111D] text-slate-100 flex items-center justify-center p-5">
      <div className="max-w-xl w-full bg-[#151C2C] border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 animate-pop">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-amber-400">
              {result.customQuizTitle || (result.category === 'custom' ? 'Custom Quiz' : categoryMeta.name)} · Match Complete
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-50">
              {result.accuracy === 100
                ? 'Flawless Victory'
                : result.accuracy >= 70
                ? 'Strong Showing'
                : 'Round Complete'}
            </h2>
          </div>
          <PlayerAvatar skinId={profile.equippedSkinId} size="lg" />
        </div>

        {/* Friend Challenge Result Banner */}
        {result.challengeCreatorName && result.challengeCreatorScore !== undefined && (
          <div
            className={`p-4 rounded-xl border flex items-center justify-between gap-4 ${
              beatFriend
                ? 'bg-emerald-500/10 border-emerald-500/50'
                : 'bg-[#0C111D] border-slate-800'
            }`}
          >
            <div className="flex items-center gap-3">
              <Swords
                className={`w-5 h-5 shrink-0 ${
                  beatFriend ? 'text-emerald-400' : 'text-amber-400'
                }`}
              />
              <div className="text-sm">
                <div className="font-semibold text-slate-100">
                  {result.challengeCreatorScore === 0
                    ? `Challenge set against ${result.challengeCreatorName}!`
                    : beatFriend
                    ? `You defeated ${result.challengeCreatorName}!`
                    : `${result.challengeCreatorName} still holds the lead`}
                </div>
                <div className="text-xs text-slate-400">
                  {result.challengeCreatorScore === 0 ? (
                    <>
                      Your benchmark:{' '}
                      <span className="font-mono-num text-slate-200">
                        {result.score.toLocaleString()}
                      </span>
                    </>
                  ) : (
                    <>
                      Target score:{' '}
                      <span className="font-mono-num text-slate-200">
                        {result.challengeCreatorScore.toLocaleString()}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Primary Metrics */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-[#0C111D] border border-slate-800 rounded-xl p-3.5">
            <div className="text-xs text-slate-400">Final Score</div>
            <div className="font-mono-num text-xl sm:text-2xl font-bold text-amber-400 mt-0.5">
              {result.score.toLocaleString()}
            </div>
          </div>
          <div className="bg-[#0C111D] border border-slate-800 rounded-xl p-3.5">
            <div className="text-xs text-slate-400">Accuracy</div>
            <div className="font-mono-num text-xl sm:text-2xl font-bold text-emerald-400 mt-0.5">
              {result.accuracy}%
            </div>
          </div>
          <div className="bg-[#0C111D] border border-slate-800 rounded-xl p-3.5">
            <div className="text-xs text-slate-400">Best Streak</div>
            <div className="font-mono-num text-xl sm:text-2xl font-bold text-sky-400 mt-0.5">
              {result.maxStreak}x
            </div>
          </div>
        </div>

        {/* Newly Unlocked Rewards */}
        {(unlockedSkinObjects.length > 0 || unlockedBadgeObjects.length > 0) && (
          <div className="bg-[#0C111D] border border-amber-500/40 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
              <Sparkles className="w-4 h-4" />
              New Rewards Unlocked
            </div>
            <div className="space-y-2.5">
              {unlockedSkinObjects.map((skin) => (
                <div key={skin.id} className="flex items-center gap-3">
                  <PlayerAvatar skinId={skin.id} size="sm" />
                  <div className="text-xs">
                    <div className="font-semibold text-slate-100">{skin.name} Skin</div>
                    <div className="text-slate-400">{skin.title}</div>
                  </div>
                </div>
              ))}
              {unlockedBadgeObjects.map((badge) => (
                <div key={badge.id} className="flex items-center gap-3">
                  <div
                    className="w-9 h-9 rounded-lg bg-[#151C2C] border border-slate-700 flex items-center justify-center shrink-0"
                    style={{ color: badge.accentHex }}
                  >
                    <BadgeIcon badgeId={badge.id} className="w-4 h-4" />
                  </div>
                  <div className="text-xs">
                    <div className="font-semibold text-slate-100">{badge.name} Badge</div>
                    <div className="text-slate-400">{badge.description}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Season Progression & Guild Contribution */}
        <div className="space-y-3 bg-[#0C111D] border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium text-slate-200">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              {CURRENT_SEASON.name} ·{' '}
              <span style={{ color: tierInfo.current.accentHex }}>{tierInfo.current.name}</span>
            </span>
            <span className="font-mono-num text-slate-400">
              {profile.seasonScore.toLocaleString()}
              {tierInfo.next ? ` / ${tierInfo.next.minSeasonScore.toLocaleString()}` : ' MAX'}
            </span>
          </div>
          <div className="h-2 bg-[#151C2C] rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-500 transition-transform duration-300"
              style={{
                transform: `scaleX(${tierInfo.progressPct / 100})`,
                transformOrigin: 'left center',
              }}
            />
          </div>
          {profile.guildName && (
            <div className="flex items-center justify-between text-xs text-emerald-400 pt-1 border-t border-slate-800/80">
              <span className="flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" />
                {profile.guildName} Challenge Contribution
              </span>
              <span className="font-mono-num font-semibold">
                +{result.score.toLocaleString()} pts
              </span>
            </div>
          )}
          {!isOnline && (
            <div className="text-[11px] text-amber-400 pt-1">
              Saved offline — queued for cloud synchronization on reconnect.
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={onPlayAgain}
            className="flex-1 min-w-[140px] py-3 px-5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            Play Again
          </button>

          <button
            onClick={onShareMatch}
            className="py-3 px-5 bg-[#1E293B] hover:bg-slate-700 border border-slate-700 text-slate-100 font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Share2 className="w-4 h-4 text-sky-400" />
            Share Challenge
          </button>

          <button
            onClick={onReturnToMenu}
            className="py-3 px-4 bg-[#0C111D] hover:bg-slate-800 border border-slate-800 text-slate-300 font-medium text-sm rounded-xl flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Award className="w-4 h-4 hidden" />
            Menu
          </button>
        </div>
      </div>
    </div>
  );
};

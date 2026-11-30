import React, { useEffect, useState } from 'react';
import { Check, Copy, Share2, Swords, X } from 'lucide-react';
import { CATEGORIES } from '../data/catalog';
import { auth } from '../firebase';
import { createSharedChallenge } from '../services/syncEngine';
import { CategoryId, PlayerProfile, SharedChallenge } from '../types/game';
import { PlayerAvatar } from './PlayerAvatar';

export interface ShareChallengeTarget {
  category: CategoryId;
  seed: string;
  score: number;
  accuracy?: number;
  maxStreak?: number;
  customQuizId?: string;
  customQuizTitle?: string;
}

interface ShareModalProps {
  profile: PlayerProfile;
  target: ShareChallengeTarget;
  isOnline: boolean;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  profile,
  target,
  isOnline,
  onClose,
}) => {
  const [challenge, setChallenge] = useState<SharedChallenge | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedType, setCopiedType] = useState<'link' | 'card' | null>(null);

  useEffect(() => {
    let active = true;
    createSharedChallenge(auth.currentUser, profile, {
      category: target.category,
      seed: target.seed,
      score: target.score,
      customQuizId: target.customQuizId,
      customQuizTitle: target.customQuizTitle,
    })
      .then((created) => {
        if (active) setChallenge(created);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile, target]);

  const categoryName =
    target.customQuizTitle ||
    (target.category === 'custom'
      ? 'Custom Quiz'
      : CATEGORIES.find((c) => c.id === target.category)?.name || target.category);

  const shareUrl = challenge
    ? `${window.location.origin}/?challenge=${challenge.challengeId}`
    : window.location.origin;

  const isScoredMatch = target.score > 0;
  const shareSummaryText = challenge
    ? isScoredMatch
      ? `I scored ${target.score.toLocaleString()} pts (${target.accuracy ?? 0}% accuracy, ${target.maxStreak ?? 0}x streak) in ${categoryName} on Lorebound! Try my exact question seed (${challenge.challengeId}) and beat my score: ${shareUrl}`
      : `I challenge you to ${categoryName} on Lorebound! Accept my challenge code (${challenge.challengeId}) and set the score to beat: ${shareUrl}`
    : '';

  const copyText = async (text: string, type: 'link' | 'card') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share && shareSummaryText) {
      try {
        await navigator.share({
          title: 'Lorebound Friend Challenge',
          text: shareSummaryText,
          url: shareUrl,
        });
      } catch {
        // User cancelled share sheet
      }
    } else if (shareSummaryText) {
      copyText(shareSummaryText, 'card');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 sm:p-6">
      <div className="bg-[#151C2C] border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-5 animate-pop">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-slate-50 flex items-center gap-2">
            <Swords className="w-5 h-5 text-amber-400" />
            Challenge Friends
          </h2>
          <button
            onClick={onClose}
            aria-label="Close share modal"
            className="w-8 h-8 rounded-lg bg-[#0C111D] border border-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Visual Score Card */}
        <div className="bg-[#0C111D] border border-amber-500/40 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <PlayerAvatar skinId={profile.equippedSkinId} size="md" />
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-100 truncate">{profile.displayName}</div>
                <div className="text-xs text-slate-400 truncate">{categoryName}</div>
              </div>
            </div>
            <div className="text-right shrink-0">
              {isScoredMatch ? (
                <>
                  <div className="font-mono-num text-xl font-bold text-amber-400">
                    {target.score.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono-num">
                    {target.accuracy ?? 0}% · {target.maxStreak ?? 0}x streak
                  </div>
                </>
              ) : (
                <>
                  <div className="text-sm font-bold text-amber-400">Open Duel</div>
                  <div className="text-[11px] text-slate-400">Shared seed</div>
                </>
              )}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span>Challenge Code</span>
            <span className="font-mono text-slate-200">
              {loading ? 'Generating...' : challenge?.challengeId}
            </span>
          </div>
        </div>

        {!isOnline && (
          <p className="text-xs text-amber-400">
            You are offline. Sign in online to publish live cloud challenge links for friends.
          </p>
        )}

        {/* Share Buttons */}
        <div className="space-y-2.5">
          <button
            onClick={handleNativeShare}
            disabled={loading}
            className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors"
          >
            <Share2 className="w-4 h-4" />
            {copiedType === 'card' ? 'Challenge Summary Copied' : 'Share Challenge Card'}
          </button>

          <button
            onClick={() => copyText(shareUrl, 'link')}
            disabled={loading}
            className="w-full py-2.5 px-4 bg-[#0C111D] hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium text-xs rounded-xl flex items-center justify-center gap-2 transition-colors"
          >
            {copiedType === 'link' ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                Challenge Link Copied
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-slate-400" />
                Copy Direct Challenge Link
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

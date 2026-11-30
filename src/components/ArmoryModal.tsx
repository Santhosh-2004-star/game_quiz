import React, { useState } from 'react';
import { Award, Check, Lock, Sparkles, X } from 'lucide-react';
import { BADGES, CHARACTER_SKINS } from '../data/catalog';
import { PlayerProfile } from '../types/game';
import { BadgeIcon, PlayerAvatar } from './PlayerAvatar';

interface ArmoryModalProps {
  profile: PlayerProfile;
  onUpdateCosmetics: (updates: {
    displayName?: string;
    equippedSkinId?: string;
    equippedBadgeId?: string;
  }) => void;
  onClose: () => void;
}

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  profile,
  onUpdateCosmetics,
  onClose,
}) => {
  const [nameInput, setNameInput] = useState(profile.displayName);
  const [nameSaved, setNameSaved] = useState(false);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim();
    if (cleaned.length >= 2) {
      onUpdateCosmetics({ displayName: cleaned });
      setNameSaved(true);
      setTimeout(() => setNameSaved(false), 1600);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 sm:p-6">
      <div className="bg-[#151C2C] border border-slate-800 rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden animate-pop">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-slate-50 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              Skins & Badges
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Unlock custom character portraits and crests through high scores, streaks, and seasonal play.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close skins and badges"
            className="w-9 h-9 rounded-lg bg-[#0C111D] border border-slate-800 hover:border-slate-700 flex items-center justify-center text-slate-400 hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Display Name & Equipped Preview */}
          <div className="bg-[#0C111D] border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <PlayerAvatar skinId={profile.equippedSkinId} size="lg" />
              <div>
                <div className="text-xs text-slate-400">Active Identity</div>
                <div className="text-base font-bold text-slate-100">{profile.displayName}</div>
                <div className="text-xs text-slate-400 mt-0.5 font-mono-num">
                  {profile.unlockedSkins.length}/{CHARACTER_SKINS.length} Skins ·{' '}
                  {profile.unlockedBadges.length}/{BADGES.length} Badges
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveName} className="flex items-center gap-2">
              <input
                type="text"
                minLength={2}
                maxLength={32}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Display name"
                className="bg-[#151C2C] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500 w-44"
              />
              <button
                type="submit"
                className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-lg whitespace-nowrap"
              >
                {nameSaved ? 'Saved' : 'Save Name'}
              </button>
            </form>
          </div>

          {/* Character Skins Grid */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-200">Character Skins</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CHARACTER_SKINS.map((skin) => {
                const isUnlocked = profile.unlockedSkins.includes(skin.id);
                const isEquipped = profile.equippedSkinId === skin.id;

                return (
                  <div
                    key={skin.id}
                    className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                      isEquipped
                        ? 'bg-[#1E293B] border-amber-500/70'
                        : isUnlocked
                        ? 'bg-[#0C111D] border-slate-800'
                        : 'bg-[#0C111D]/60 border-slate-800/60 opacity-75'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayerAvatar skinId={skin.id} size="md" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-100 truncate">
                          {skin.name}
                        </div>
                        <div className="text-xs text-slate-400">
                          {skin.rarity} · {skin.title}
                        </div>
                        {!isUnlocked && (
                          <div className="text-[11px] text-amber-400/90 mt-1">
                            {skin.unlockRequirement}
                          </div>
                        )}
                      </div>
                    </div>

                    {isUnlocked ? (
                      <button
                        onClick={() => onUpdateCosmetics({ equippedSkinId: skin.id })}
                        disabled={isEquipped}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 whitespace-nowrap ${
                          isEquipped
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-[#151C2C] hover:bg-slate-800 text-slate-200 border border-slate-700'
                        }`}
                      >
                        {isEquipped ? 'Equipped' : 'Equip'}
                      </button>
                    ) : (
                      <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Collectible Badges Grid */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              <Award className="w-4 h-4 text-sky-400" />
              Achievement Badges
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {BADGES.map((badge) => {
                const isUnlocked = profile.unlockedBadges.includes(badge.id);
                const isEquipped = profile.equippedBadgeId === badge.id;

                return (
                  <button
                    key={badge.id}
                    disabled={!isUnlocked}
                    onClick={() => onUpdateCosmetics({ equippedBadgeId: badge.id })}
                    className={`p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                      isEquipped
                        ? 'bg-[#1E293B] border-amber-500/70'
                        : isUnlocked
                        ? 'bg-[#0C111D] hover:bg-[#151C2C] border-slate-800'
                        : 'bg-[#0C111D]/50 border-slate-800/50 opacity-55 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-9 h-9 rounded-lg bg-[#151C2C] border border-slate-700 flex items-center justify-center shrink-0"
                        style={{ color: isUnlocked ? badge.accentHex : '#64748B' }}
                      >
                        <BadgeIcon badgeId={badge.id} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100 truncate">
                          {badge.name}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {badge.description}
                        </div>
                      </div>
                    </div>

                    {isEquipped ? (
                      <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : !isUnlocked ? (
                      <Lock className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { Award, Compass, Crown, Flame, Shield, Sparkles, Star, Zap } from 'lucide-react';
import { CHARACTER_SKINS, GUILD_EMBLEMS } from '../data/catalog';

interface PlayerAvatarProps {
  skinId: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<PlayerAvatarProps['size']>, string> = {
  sm: 'w-9 h-9 rounded-lg',
  md: 'w-12 h-12 rounded-xl',
  lg: 'w-16 h-16 rounded-xl',
  xl: 'w-24 h-24 rounded-2xl',
};

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  skinId,
  size = 'md',
  className = '',
}) => {
  const skin = CHARACTER_SKINS.find((s) => s.id === skinId) || CHARACTER_SKINS[0];
  const [imgFailed, setImgFailed] = useState(false);

  const showSvgFallback = !skin.imageUrl || imgFailed;

  return (
    <div
      className={`relative overflow-hidden shrink-0 border border-slate-700/80 bg-[#151C2C] flex items-center justify-center ${SIZE_CLASSES[size]} ${className}`}
      style={{ boxShadow: `inset 0 0 0 1px ${skin.accentHex}33` }}
    >
      {!showSvgFallback && skin.imageUrl ? (
        <img
          src={skin.imageUrl}
          alt={skin.name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : skin.id === 'obsidian_warden' ? (
        <svg viewBox="0 0 64 64" className="w-full h-full bg-[#121629]" aria-label={skin.name}>
          <rect width="64" height="64" fill="#121629" />
          <path
            d="M32 10L50 20V35C50 45 42 52 32 55C22 52 14 45 14 35V20L32 10Z"
            fill="#1E1B4B"
            stroke="#A78BFA"
            strokeWidth="2.5"
          />
          <path d="M32 18L41 25L32 45L23 25L32 18Z" fill="#A78BFA" fillOpacity="0.85" />
          <circle cx="32" cy="27" r="3.5" fill="#0C111D" />
        </svg>
      ) : skin.id === 'celestial_oracle' ? (
        <svg viewBox="0 0 64 64" className="w-full h-full bg-[#1C1224]" aria-label={skin.name}>
          <rect width="64" height="64" fill="#1C1224" />
          <circle cx="32" cy="32" r="20" fill="none" stroke="#FB7185" strokeWidth="2" strokeDasharray="4 3" />
          <circle cx="32" cy="32" r="12" fill="#881337" stroke="#FDA4AF" strokeWidth="2" />
          <path d="M32 14L35 28L49 32L35 36L32 50L29 36L15 32L29 28Z" fill="#FECDD3" />
        </svg>
      ) : (
        <div
          className="w-full h-full flex items-center justify-center"
          style={{
            background: `radial-gradient(circle at 30% 30%, ${skin.accentHex}35, #0C111D)`,
          }}
        >
          <Crown className="w-1/2 h-1/2" style={{ color: skin.accentHex }} />
        </div>
      )}
    </div>
  );
};

export const BadgeIcon: React.FC<{ badgeId: string; className?: string }> = ({
  badgeId,
  className = 'w-4 h-4',
}) => {
  switch (badgeId) {
    case 'first_spark':
      return <Zap className={className} />;
    case 'streak_five':
      return <Flame className={className} />;
    case 'flawless_ten':
      return <Crown className={className} />;
    case 'high_scorer':
      return <Star className={className} />;
    case 'guild_vanguard':
      return <Shield className={className} />;
    case 'season_silver':
    case 'season_gold':
      return <Award className={className} />;
    default:
      return <Sparkles className={className} />;
  }
};

export const GuildEmblemIcon: React.FC<{
  emblemId: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ emblemId, size = 'md' }) => {
  const emblem = GUILD_EMBLEMS.find((e) => e.id === emblemId) || GUILD_EMBLEMS[0];
  const dims =
    size === 'sm' ? 'w-8 h-8 rounded-lg' : size === 'lg' ? 'w-14 h-14 rounded-xl' : 'w-10 h-10 rounded-lg';
  const iconSize = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-7 h-7' : 'w-5 h-5';

  return (
    <div
      className={`${dims} shrink-0 flex items-center justify-center border border-slate-700 bg-[#151C2C]`}
      style={{ color: emblem.color }}
    >
      {emblem.id === 'astrolabe' && <Sparkles className={iconSize} />}
      {emblem.id === 'owl' && <Award className={iconSize} />}
      {emblem.id === 'phoenix' && <Flame className={iconSize} />}
      {emblem.id === 'compass' && <Compass className={iconSize} />}
      {emblem.id === 'citadel' && <Shield className={iconSize} />}
    </div>
  );
};

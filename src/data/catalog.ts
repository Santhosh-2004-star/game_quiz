import { BadgeMeta, CategoryMeta, CharacterSkin, SeasonTier } from '../types/game';

export const CURRENT_SEASON = {
  id: 'season_1_solstice',
  name: 'Season 1 · Winter Solstice',
  endsLabel: 'Ends Dec 31, 2026',
  guildChallengeTitle: 'Solstice Knowledge Drive',
  guildChallengeDescription: 'Earn collective match points as a guild to complete milestone tiers.',
  guildChallengeTarget: 5000,
};

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'mixed',
    name: 'Grand Arena',
    tagline: 'All 6 knowledge realms shuffled',
    accentColor: '#F59E0B',
  },
  {
    id: 'daily',
    name: 'Daily Challenge',
    tagline: 'Same global seed for all players today',
    accentColor: '#10B981',
  },
  {
    id: 'science',
    name: 'Science & Cosmos',
    tagline: 'Physics, biology, astronomy, chemistry',
    accentColor: '#38BDF8',
  },
  {
    id: 'history',
    name: 'World History',
    tagline: 'Empires, revolutions, artifacts',
    accentColor: '#F59E0B',
  },
  {
    id: 'tech',
    name: 'Tech & Computing',
    tagline: 'Algorithms, hardware, pioneers',
    accentColor: '#34D399',
  },
  {
    id: 'cinema',
    name: 'Cinema & Arts',
    tagline: 'Film craft, architecture, music',
    accentColor: '#FB7185',
  },
  {
    id: 'geography',
    name: 'Geography & Wonders',
    tagline: 'Capitals, oceans, landmarks',
    accentColor: '#60A5FA',
  },
  {
    id: 'myth',
    name: 'Myth & Literature',
    tagline: 'Epics, folklore, classic prose',
    accentColor: '#C084FC',
  },
];

export const CHARACTER_SKINS: CharacterSkin[] = [
  {
    id: 'aether_scholar',
    name: 'Aether Scholar',
    title: 'Keeper of Brass Astrolabes',
    rarity: 'Starter',
    imageUrl: '/src/assets/images/skin_aether_scholar_1796042069260.jpg',
    accentHex: '#60A5FA',
    unlockRequirement: 'Unlocked by default for all initiates.',
    checkUnlock: () => true,
  },
  {
    id: 'chrono_tactician',
    name: 'Chrono Tactician',
    title: 'Master of Split-Second Recall',
    rarity: 'Rare',
    imageUrl: '/src/assets/images/skin_chrono_tactician_1796042070108.jpg',
    accentHex: '#10B981',
    unlockRequirement: 'Reach a 5-answer streak or 1,500+ total points.',
    checkUnlock: (p) => p.bestStreak >= 5 || p.totalScore >= 1500,
  },
  {
    id: 'frost_archivist',
    name: 'Frost Archivist',
    title: 'Season 1 Solstice Chronicler',
    rarity: 'Seasonal',
    imageUrl: '/src/assets/images/skin_frost_archivist_1796042070634.jpg',
    accentHex: '#38BDF8',
    unlockRequirement: 'Reach Season Silver Tier (2,500 Seasonal Pts) or play 3 matches.',
    checkUnlock: (p) => p.seasonScore >= 2500 || p.gamesPlayed >= 3,
  },
  {
    id: 'solar_sovereign',
    name: 'Solar Sovereign',
    title: 'Crown of the Unbroken Mind',
    rarity: 'Epic',
    imageUrl: '/src/assets/images/skin_solar_sovereign_1796042070053.jpg',
    accentHex: '#F59E0B',
    unlockRequirement: 'Complete a Perfect 10/10 round or reach 6,000 total points.',
    checkUnlock: (p) => p.perfectRounds >= 1 || p.totalScore >= 6000,
  },
  {
    id: 'obsidian_warden',
    name: 'Obsidian Warden',
    title: 'Sworn Vanguard of the Guilds',
    rarity: 'Rare',
    accentHex: '#A78BFA',
    unlockRequirement: 'Join or found a Guild and complete a match.',
    checkUnlock: (p) => Boolean(p.guildId) && p.gamesPlayed >= 1,
  },
  {
    id: 'celestial_oracle',
    name: 'Celestial Oracle',
    title: 'Grandmaster of the Solstice',
    rarity: 'Seasonal',
    accentHex: '#FB7185',
    unlockRequirement: 'Reach Season Gold Tier (8,000 Seasonal Pts).',
    checkUnlock: (p) => p.seasonScore >= 8000,
  },
];

export const BADGES: BadgeMeta[] = [
  {
    id: 'first_spark',
    name: 'First Spark',
    description: 'Complete your first Lorebound match.',
    accentHex: '#F59E0B',
    checkUnlock: (p) => p.gamesPlayed >= 1,
  },
  {
    id: 'streak_five',
    name: 'Chain Reaction',
    description: 'Answer 5 questions in a row correctly.',
    accentHex: '#10B981',
    checkUnlock: (p, m) => p.bestStreak >= 5 || (m?.maxStreak ?? 0) >= 5,
  },
  {
    id: 'flawless_ten',
    name: 'Flawless Decathlon',
    description: 'Score 10/10 accuracy in any match.',
    accentHex: '#FBBF24',
    checkUnlock: (p, m) => p.perfectRounds >= 1 || (m?.accuracy ?? 0) === 100,
  },
  {
    id: 'high_scorer',
    name: 'Arena Prodigy',
    description: 'Score 2,200+ points in a single match.',
    accentHex: '#38BDF8',
    checkUnlock: (_p, m) => (m?.score ?? 0) >= 2200,
  },
  {
    id: 'guild_vanguard',
    name: 'Guild Vanguard',
    description: 'Represent an active guild in the arena.',
    accentHex: '#A78BFA',
    checkUnlock: (p) => Boolean(p.guildId),
  },
  {
    id: 'season_silver',
    name: 'Solstice Silver',
    description: 'Reach 2,500 Seasonal Points in Season 1.',
    accentHex: '#94A3B8',
    checkUnlock: (p) => p.seasonScore >= 2500,
  },
  {
    id: 'season_gold',
    name: 'Solstice Gold',
    description: 'Reach 8,000 Seasonal Points in Season 1.',
    accentHex: '#F59E0B',
    checkUnlock: (p) => p.seasonScore >= 8000,
  },
  {
    id: 'veteran_ten',
    name: 'Tireless Chronicler',
    description: 'Complete 10 matches across any realms.',
    accentHex: '#FB7185',
    checkUnlock: (p) => p.gamesPlayed >= 10,
  },
];

export const SEASON_TIERS: SeasonTier[] = [
  {
    id: 'bronze',
    name: 'Bronze Initiate',
    minSeasonScore: 0,
    rewardLabel: 'Aether Scholar Skin',
    accentHex: '#CD7F32',
  },
  {
    id: 'silver',
    name: 'Silver Archivist',
    minSeasonScore: 2500,
    rewardLabel: 'Frost Archivist Skin + Silver Crest',
    accentHex: '#94A3B8',
  },
  {
    id: 'gold',
    name: 'Gold Sovereign',
    minSeasonScore: 8000,
    rewardLabel: 'Celestial Oracle Skin + Gold Crest',
    accentHex: '#F59E0B',
  },
  {
    id: 'obsidian',
    name: 'Obsidian Luminary',
    minSeasonScore: 18000,
    rewardLabel: 'Obsidian Title Frame',
    accentHex: '#A78BFA',
  },
  {
    id: 'grandmaster',
    name: 'Grandmaster',
    minSeasonScore: 35000,
    rewardLabel: 'Solstice Crown Emblem',
    accentHex: '#38BDF8',
  },
];

export const GUILD_EMBLEMS = [
  { id: 'astrolabe', name: 'Astrolabe', color: '#F59E0B' },
  { id: 'owl', name: 'Vigil Owl', color: '#38BDF8' },
  { id: 'phoenix', name: 'Solar Crest', color: '#FB7185' },
  { id: 'compass', name: 'Wayfinder', color: '#10B981' },
  { id: 'citadel', name: 'Citadel', color: '#A78BFA' },
];

export function getSeasonTier(seasonScore: number): {
  current: SeasonTier;
  next: SeasonTier | null;
  progressPct: number;
} {
  let current = SEASON_TIERS[0];
  let next: SeasonTier | null = SEASON_TIERS[1];

  for (let i = 0; i < SEASON_TIERS.length; i++) {
    if (seasonScore >= SEASON_TIERS[i].minSeasonScore) {
      current = SEASON_TIERS[i];
      next = SEASON_TIERS[i + 1] ?? null;
    }
  }

  if (!next) {
    return { current, next: null, progressPct: 100 };
  }

  const span = next.minSeasonScore - current.minSeasonScore;
  const gained = seasonScore - current.minSeasonScore;
  const progressPct = Math.min(100, Math.max(0, Math.round((gained / span) * 100)));

  return { current, next, progressPct };
}

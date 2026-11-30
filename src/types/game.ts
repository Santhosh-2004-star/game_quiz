export type CoreCategoryId =
  | 'science'
  | 'history'
  | 'cinema'
  | 'tech'
  | 'geography'
  | 'myth';

export type CategoryId = CoreCategoryId | 'daily' | 'mixed' | 'custom';

export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'ROUND_SUMMARY'
  | 'GAME_OVER';

export interface Question {
  id: string;
  category: CoreCategoryId;
  difficulty: 1 | 2 | 3;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export interface CustomQuizQuestion {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  difficulty: 1 | 2 | 3;
  explanation: string;
}

export interface CustomQuiz {
  quizId: string;
  creatorUid: string;
  creatorName: string;
  title: string;
  category: CategoryId;
  questionCount: number;
  questions: CustomQuizQuestion[];
  plays: number;
  visibility: 'public';
  isLocalOnly?: boolean;
}

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  tagline: string;
  accentColor: string;
}

export interface CharacterSkin {
  id: string;
  name: string;
  title: string;
  rarity: 'Starter' | 'Rare' | 'Epic' | 'Seasonal';
  imageUrl?: string;
  accentHex: string;
  unlockRequirement: string;
  checkUnlock: (stats: PlayerProfile) => boolean;
}

export interface BadgeMeta {
  id: string;
  name: string;
  description: string;
  accentHex: string;
  checkUnlock: (stats: PlayerProfile, lastMatch?: MatchResult) => boolean;
}

export interface SeasonTier {
  id: string;
  name: string;
  minSeasonScore: number;
  rewardLabel: string;
  accentHex: string;
}

export interface PlayerProfile {
  uid: string;
  displayName: string;
  equippedSkinId: string;
  equippedBadgeId: string;
  unlockedSkins: string[];
  unlockedBadges: string[];
  totalScore: number;
  seasonScore: number;
  gamesPlayed: number;
  bestStreak: number;
  perfectRounds: number;
  guildId: string;
  guildTag: string;
  guildName: string;
  visibility: 'public';
}

export interface LeaderboardEntry {
  id: string;
  uid: string;
  displayName: string;
  category: CategoryId;
  seasonId: string;
  score: number;
  accuracy: number;
  maxStreak: number;
  skinId: string;
  badgeId: string;
  guildTag: string;
  visibility: 'public';
  createdAtMs: number;
  isOfflineLocal?: boolean;
}

export interface Guild {
  guildId: string;
  name: string;
  tag: string;
  motto: string;
  emblemId: string;
  leaderUid: string;
  memberCount: number;
  totalPoints: number;
  challengeProgress: number;
  challengeCompletedCount: number;
  visibility: 'public';
}

export interface GuildMember {
  uid: string;
  displayName: string;
  role: 'leader' | 'member';
  contributedPoints: number;
  skinId: string;
}

export interface SharedChallenge {
  challengeId: string;
  creatorUid: string;
  creatorName: string;
  creatorSkinId: string;
  creatorScore: number;
  category: CategoryId;
  seed: string;
  customQuizId: string;
  customQuizTitle: string;
  bestChallengerName: string;
  bestChallengerScore: number;
  attempts: number;
  visibility: 'public';
}

export interface MatchResult {
  matchId: string;
  category: CategoryId;
  seed: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  accuracy: number;
  maxStreak: number;
  newlyUnlockedSkins: string[];
  newlyUnlockedBadges: string[];
  playedAtMs: number;
  challengeId?: string;
  challengeCreatorName?: string;
  challengeCreatorScore?: number;
  customQuizId?: string;
  customQuizTitle?: string;
}

export type PendingSyncAction =
  | {
      id: string;
      type: 'SUBMIT_MATCH';
      createdAtMs: number;
      payload: {
        entryId: string;
        category: CategoryId;
        seasonId: string;
        score: number;
        accuracy: number;
        maxStreak: number;
        isPerfect: boolean;
        skinId: string;
        badgeId: string;
        guildId: string;
        guildTag: string;
        challengeId?: string;
        customQuizId?: string;
      };
    }
  | {
      id: string;
      type: 'SYNC_COSMETICS';
      createdAtMs: number;
      payload: {
        displayName: string;
        equippedSkinId: string;
        equippedBadgeId: string;
      };
    }
  | {
      id: string;
      type: 'SAVE_CUSTOM_QUIZ';
      createdAtMs: number;
      payload: {
        quiz: CustomQuiz;
      };
    };

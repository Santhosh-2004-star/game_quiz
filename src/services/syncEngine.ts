import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { BADGES, CHARACTER_SKINS, CURRENT_SEASON } from '../data/catalog';
import {
  CategoryId,
  CustomQuiz,
  CustomQuizQuestion,
  Guild,
  GuildMember,
  LeaderboardEntry,
  MatchResult,
  PendingSyncAction,
  PlayerProfile,
  SharedChallenge,
} from '../types/game';

const PROFILE_STORAGE_KEY = 'lorebound_profile_v1';
const QUEUE_STORAGE_KEY = 'lorebound_sync_queue_v1';
const LOCAL_LEADERBOARD_KEY = 'lorebound_local_leaderboard_v1';
const CUSTOM_QUIZZES_KEY = 'lorebound_custom_quizzes_v1';

export function sanitizeDisplayName(raw: string | null | undefined): string {
  const trimmed = (raw || '').trim().replace(/\s+/g, ' ').slice(0, 32);
  return trimmed.length >= 2 ? trimmed : 'Scholar';
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return cleaned || 'id_default';
}

export function createDefaultProfile(uid = 'offline_player', displayName = 'Offline Scholar'): PlayerProfile {
  return {
    uid,
    displayName: sanitizeDisplayName(displayName),
    equippedSkinId: 'aether_scholar',
    equippedBadgeId: 'first_spark',
    unlockedSkins: ['aether_scholar'],
    unlockedBadges: [],
    totalScore: 0,
    seasonScore: 0,
    gamesPlayed: 0,
    bestStreak: 0,
    perfectRounds: 0,
    guildId: '',
    guildTag: '',
    guildName: '',
    visibility: 'public',
  };
}

export function loadLocalProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return {
      ...createDefaultProfile(),
      ...parsed,
      unlockedSkins: Array.isArray(parsed.unlockedSkins) && parsed.unlockedSkins.length > 0
        ? parsed.unlockedSkins.slice(0, 20)
        : ['aether_scholar'],
      unlockedBadges: Array.isArray(parsed.unlockedBadges)
        ? parsed.unlockedBadges.slice(0, 30)
        : [],
    };
  } catch {
    return createDefaultProfile();
  }
}

export function saveLocalProfile(profile: PlayerProfile): void {
  localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
}

export function loadPendingQueue(): PendingSyncAction[] {
  try {
    const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePendingQueue(queue: PendingSyncAction[]): void {
  localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
}

export function loadLocalLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_LEADERBOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalLeaderboardEntry(entry: LeaderboardEntry): void {
  const existing = loadLocalLeaderboard();
  const next = [entry, ...existing.filter((e) => e.id !== entry.id)]
    .sort((a, b) => b.score - a.score)
    .slice(0, 60);
  localStorage.setItem(LOCAL_LEADERBOARD_KEY, JSON.stringify(next));
}

export function evaluateUnlocks(
  profile: PlayerProfile,
  lastMatch?: MatchResult
): {
  updatedProfile: PlayerProfile;
  newlyUnlockedSkins: string[];
  newlyUnlockedBadges: string[];
} {
  const unlockedSkins = new Set(profile.unlockedSkins);
  const unlockedBadges = new Set(profile.unlockedBadges);
  const newlyUnlockedSkins: string[] = [];
  const newlyUnlockedBadges: string[] = [];

  for (const skin of CHARACTER_SKINS) {
    if (!unlockedSkins.has(skin.id) && skin.checkUnlock(profile)) {
      unlockedSkins.add(skin.id);
      newlyUnlockedSkins.push(skin.id);
    }
  }

  for (const badge of BADGES) {
    if (!unlockedBadges.has(badge.id) && badge.checkUnlock(profile, lastMatch)) {
      unlockedBadges.add(badge.id);
      newlyUnlockedBadges.push(badge.id);
    }
  }

  const updatedProfile: PlayerProfile = {
    ...profile,
    unlockedSkins: Array.from(unlockedSkins).slice(0, 20),
    unlockedBadges: Array.from(unlockedBadges).slice(0, 30),
  };

  return { updatedProfile, newlyUnlockedSkins, newlyUnlockedBadges };
}

export function recordMatchOfflineFirst(
  currentProfile: PlayerProfile,
  params: {
    category: CategoryId;
    seed: string;
    score: number;
    correctCount: number;
    totalQuestions: number;
    maxStreak: number;
    challengeId?: string;
    challengeCreatorName?: string;
    challengeCreatorScore?: number;
    customQuizId?: string;
    customQuizTitle?: string;
  }
): {
  nextProfile: PlayerProfile;
  result: MatchResult;
  queuedCount: number;
} {
  const accuracy = Math.round((params.correctCount / Math.max(1, params.totalQuestions)) * 100);
  const isPerfect = params.correctCount === params.totalQuestions && params.totalQuestions > 0;
  const clampedScore = Math.max(0, Math.min(50000, Math.round(params.score)));

  const draftProfile: PlayerProfile = {
    ...currentProfile,
    totalScore: currentProfile.totalScore + clampedScore,
    seasonScore: currentProfile.seasonScore + clampedScore,
    gamesPlayed: currentProfile.gamesPlayed + 1,
    bestStreak: Math.max(currentProfile.bestStreak, params.maxStreak),
    perfectRounds: currentProfile.perfectRounds + (isPerfect ? 1 : 0),
  };

  const matchId = `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const prelimResult: MatchResult = {
    matchId,
    category: params.category,
    seed: params.seed,
    score: clampedScore,
    correctCount: params.correctCount,
    totalQuestions: params.totalQuestions,
    accuracy,
    maxStreak: params.maxStreak,
    newlyUnlockedSkins: [],
    newlyUnlockedBadges: [],
    playedAtMs: Date.now(),
    challengeId: params.challengeId,
    challengeCreatorName: params.challengeCreatorName,
    challengeCreatorScore: params.challengeCreatorScore,
    customQuizId: params.customQuizId,
    customQuizTitle: params.customQuizTitle,
  };

  const { updatedProfile, newlyUnlockedSkins, newlyUnlockedBadges } = evaluateUnlocks(
    draftProfile,
    prelimResult
  );

  prelimResult.newlyUnlockedSkins = newlyUnlockedSkins;
  prelimResult.newlyUnlockedBadges = newlyUnlockedBadges;

  saveLocalProfile(updatedProfile);

  // Record locally so offline leaderboard always reflects user's own runs immediately
  saveLocalLeaderboardEntry({
    id: matchId,
    uid: updatedProfile.uid,
    displayName: updatedProfile.displayName,
    category: params.category,
    seasonId: CURRENT_SEASON.id,
    score: clampedScore,
    accuracy,
    maxStreak: params.maxStreak,
    skinId: updatedProfile.equippedSkinId,
    badgeId: updatedProfile.equippedBadgeId || 'first_spark',
    guildTag: updatedProfile.guildTag || '',
    visibility: 'public',
    createdAtMs: Date.now(),
    isOfflineLocal: true,
  });

  // Queue for cloud sync
  const queue = loadPendingQueue();
  queue.push({
    id: matchId,
    type: 'SUBMIT_MATCH',
    createdAtMs: Date.now(),
    payload: {
      entryId: matchId,
      category: params.category,
      seasonId: CURRENT_SEASON.id,
      score: clampedScore,
      accuracy,
      maxStreak: params.maxStreak,
      isPerfect,
      skinId: updatedProfile.equippedSkinId,
      badgeId: updatedProfile.equippedBadgeId || 'first_spark',
      guildId: updatedProfile.guildId,
      guildTag: updatedProfile.guildTag,
      challengeId: params.challengeId,
      customQuizId: params.customQuizId,
    },
  });
  savePendingQueue(queue);

  return {
    nextProfile: updatedProfile,
    result: prelimResult,
    queuedCount: queue.length,
  };
}

export async function ensureCloudUserProfile(
  user: User,
  localProfile: PlayerProfile
): Promise<PlayerProfile> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    const baseName = sanitizeDisplayName(
      localProfile.uid === user.uid && localProfile.displayName
        ? localProfile.displayName
        : user.displayName || 'Scholar'
    );

    if (!snap.exists()) {
      const initial: PlayerProfile = {
        ...localProfile,
        uid: user.uid,
        displayName: baseName,
      };
      const evaluated = evaluateUnlocks(initial).updatedProfile;

      await setDoc(userRef, {
        uid: evaluated.uid,
        displayName: evaluated.displayName,
        equippedSkinId: sanitizeId(evaluated.equippedSkinId),
        equippedBadgeId: sanitizeId(evaluated.equippedBadgeId || 'first_spark'),
        unlockedSkins: evaluated.unlockedSkins.slice(0, 20),
        unlockedBadges: evaluated.unlockedBadges.slice(0, 30),
        totalScore: evaluated.totalScore,
        seasonScore: evaluated.seasonScore,
        gamesPlayed: evaluated.gamesPlayed,
        bestStreak: evaluated.bestStreak,
        perfectRounds: evaluated.perfectRounds,
        guildId: evaluated.guildId ? sanitizeId(evaluated.guildId) : '',
        visibility: 'public',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      saveLocalProfile(evaluated);
      return evaluated;
    }

    const remote = snap.data();
    let guildTag = localProfile.guildTag;
    let guildName = localProfile.guildName;
    const guildId = typeof remote.guildId === 'string' ? remote.guildId : '';

    if (guildId) {
      try {
        const gSnap = await getDoc(doc(db, 'guilds', guildId));
        if (gSnap.exists()) {
          guildTag = gSnap.data().tag || '';
          guildName = gSnap.data().name || '';
        }
      } catch {
        // Ignore transient offline guild lookup
      }
    } else {
      guildTag = '';
      guildName = '';
    }

    // Merge local offline progress with cloud profile if local played offline before sign-in
    const isSameUser = localProfile.uid === user.uid || localProfile.uid === 'offline_player';
    const mergedSkins = Array.from(
      new Set([
        ...(Array.isArray(remote.unlockedSkins) ? remote.unlockedSkins : ['aether_scholar']),
        ...(isSameUser ? localProfile.unlockedSkins : []),
      ])
    ).slice(0, 20);

    const mergedBadges = Array.from(
      new Set([
        ...(Array.isArray(remote.unlockedBadges) ? remote.unlockedBadges : []),
        ...(isSameUser ? localProfile.unlockedBadges : []),
      ])
    ).slice(0, 30);

    const merged: PlayerProfile = {
      uid: user.uid,
      displayName: sanitizeDisplayName(remote.displayName || baseName),
      equippedSkinId: remote.equippedSkinId || localProfile.equippedSkinId || 'aether_scholar',
      equippedBadgeId: remote.equippedBadgeId || localProfile.equippedBadgeId || 'first_spark',
      unlockedSkins: mergedSkins,
      unlockedBadges: mergedBadges,
      totalScore: Math.max(Number(remote.totalScore || 0), isSameUser && localProfile.uid === 'offline_player' ? localProfile.totalScore : 0),
      seasonScore: Math.max(Number(remote.seasonScore || 0), isSameUser && localProfile.uid === 'offline_player' ? localProfile.seasonScore : 0),
      gamesPlayed: Math.max(Number(remote.gamesPlayed || 0), isSameUser && localProfile.uid === 'offline_player' ? localProfile.gamesPlayed : 0),
      bestStreak: Math.max(Number(remote.bestStreak || 0), isSameUser ? localProfile.bestStreak : 0),
      perfectRounds: Math.max(Number(remote.perfectRounds || 0), isSameUser ? localProfile.perfectRounds : 0),
      guildId,
      guildTag,
      guildName,
      visibility: 'public',
    };

    const evaluated = evaluateUnlocks(merged).updatedProfile;
    saveLocalProfile(evaluated);
    return evaluated;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }
}

export async function flushSyncQueue(
  user: User,
  profile: PlayerProfile
): Promise<{ syncedCount: number; updatedProfile: PlayerProfile }> {
  const queue = loadPendingQueue();
  if (queue.length === 0) {
    return { syncedCount: 0, updatedProfile: profile };
  }

  let syncedCount = 0;
  const remaining: PendingSyncAction[] = [];

  for (const item of queue) {
    try {
      if (item.type === 'SUBMIT_MATCH') {
        const { entryId, category, seasonId, score, accuracy, maxStreak, skinId, badgeId, guildId, guildTag, challengeId, customQuizId } =
          item.payload;
        const entryRef = doc(db, 'leaderboard', sanitizeId(entryId));
        const existingEntry = await getDoc(entryRef);

        const batch = writeBatch(db);
        if (!existingEntry.exists()) {
          batch.set(entryRef, {
            uid: user.uid,
            displayName: sanitizeDisplayName(profile.displayName),
            category,
            seasonId,
            score: Math.max(0, Math.min(50000, score)),
            accuracy: Math.max(0, Math.min(100, accuracy)),
            maxStreak: Math.max(0, Math.min(50, maxStreak)),
            skinId: sanitizeId(skinId),
            badgeId: sanitizeId(badgeId || 'first_spark'),
            guildTag: (guildTag || '').slice(0, 6),
            visibility: 'public',
            createdAt: serverTimestamp(),
          });
        }

        // Update user profile snapshot in Firestore
        const userRef = doc(db, 'users', user.uid);
        batch.update(userRef, {
          displayName: sanitizeDisplayName(profile.displayName),
          equippedSkinId: sanitizeId(profile.equippedSkinId),
          equippedBadgeId: sanitizeId(profile.equippedBadgeId || 'first_spark'),
          unlockedSkins: profile.unlockedSkins.slice(0, 20),
          unlockedBadges: profile.unlockedBadges.slice(0, 30),
          totalScore: profile.totalScore,
          seasonScore: profile.seasonScore,
          gamesPlayed: profile.gamesPlayed,
          bestStreak: profile.bestStreak,
          perfectRounds: profile.perfectRounds,
          guildId: profile.guildId ? sanitizeId(profile.guildId) : '',
          updatedAt: serverTimestamp(),
        });

        // Update Guild & Member contribution if player is in a guild
        const targetGuildId = guildId || profile.guildId;
        if (targetGuildId) {
          const gRef = doc(db, 'guilds', sanitizeId(targetGuildId));
          const mRef = doc(db, 'guilds', sanitizeId(targetGuildId), 'members', user.uid);
          const [gSnap, mSnap] = await Promise.all([getDoc(gRef), getDoc(mRef)]);
          if (gSnap.exists() && mSnap.exists()) {
            const gData = gSnap.data();
            const mData = mSnap.data();
            const rawProgress = Number(gData.challengeProgress || 0) + score;
            const target = CURRENT_SEASON.guildChallengeTarget;
            const completedDelta = rawProgress >= target ? 1 : 0;
            const nextProgress = rawProgress >= target ? rawProgress - target : rawProgress;

            batch.update(gRef, {
              totalPoints: Number(gData.totalPoints || 0) + score,
              challengeProgress: nextProgress,
              challengeCompletedCount: Number(gData.challengeCompletedCount || 0) + completedDelta,
              updatedAt: serverTimestamp(),
            });
            batch.update(mRef, {
              displayName: sanitizeDisplayName(profile.displayName),
              contributedPoints: Number(mData.contributedPoints || 0) + score,
              skinId: sanitizeId(profile.equippedSkinId),
              updatedAt: serverTimestamp(),
            });
          }
        }

        // Update Shared Friend Challenge if this match was played from a shared challenge
        if (challengeId) {
          const chRef = doc(db, 'challenges', sanitizeId(challengeId));
          const chSnap = await getDoc(chRef);
          if (chSnap.exists()) {
            const chData = chSnap.data();
            const prevBest = Number(chData.bestChallengerScore || 0);
            const beatsBest = score >= prevBest;
            batch.update(chRef, {
              bestChallengerName: beatsBest
                ? sanitizeDisplayName(profile.displayName)
                : chData.bestChallengerName || '',
              bestChallengerScore: beatsBest ? score : prevBest,
              attempts: Number(chData.attempts || 0) + 1,
              updatedAt: serverTimestamp(),
            });
          }
        }

        // Increment Custom Quiz play counter if played from a cloud custom quiz
        if (customQuizId) {
          const qRef = doc(db, 'customQuizzes', sanitizeId(customQuizId));
          const qSnap = await getDoc(qRef);
          if (qSnap.exists()) {
            const qData = qSnap.data();
            batch.update(qRef, {
              plays: Number(qData.plays || 0) + 1,
              updatedAt: serverTimestamp(),
            });
          }
        }

        await batch.commit();
        syncedCount++;
      } else if (item.type === 'SYNC_COSMETICS') {
        const userRef = doc(db, 'users', user.uid);
        const batch = writeBatch(db);
        batch.update(userRef, {
          displayName: sanitizeDisplayName(item.payload.displayName),
          equippedSkinId: sanitizeId(item.payload.equippedSkinId),
          equippedBadgeId: sanitizeId(item.payload.equippedBadgeId || 'first_spark'),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        syncedCount++;
      } else if (item.type === 'SAVE_CUSTOM_QUIZ') {
        await writeCustomQuizToFirestore(user, profile, item.payload.quiz);
        syncedCount++;
      }
    } catch (err) {
      // If offline or transient error, keep in queue; if permission error, surface via handleFirestoreError
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('Missing or insufficient permissions') || msg.includes('PERMISSION_DENIED')) {
        handleFirestoreError(err, OperationType.WRITE, 'syncQueue');
      }
      remaining.push(item);
    }
  }

  savePendingQueue(remaining);
  return { syncedCount, updatedProfile: profile };
}

export async function updateCosmeticsOfflineFirst(
  user: User | null,
  profile: PlayerProfile,
  updates: { displayName?: string; equippedSkinId?: string; equippedBadgeId?: string }
): Promise<PlayerProfile> {
  const next: PlayerProfile = {
    ...profile,
    displayName: updates.displayName ? sanitizeDisplayName(updates.displayName) : profile.displayName,
    equippedSkinId: updates.equippedSkinId || profile.equippedSkinId,
    equippedBadgeId: updates.equippedBadgeId || profile.equippedBadgeId,
  };
  saveLocalProfile(next);

  const queue = loadPendingQueue();
  queue.push({
    id: `cos_${Date.now().toString(36)}`,
    type: 'SYNC_COSMETICS',
    createdAtMs: Date.now(),
    payload: {
      displayName: next.displayName,
      equippedSkinId: next.equippedSkinId,
      equippedBadgeId: next.equippedBadgeId,
    },
  });
  savePendingQueue(queue);

  if (user && navigator.onLine) {
    await flushSyncQueue(user, next);
  }
  return next;
}

export async function fetchLeaderboard(
  category: CategoryId | 'all',
  isAuthenticated: boolean
): Promise<LeaderboardEntry[]> {
  const local = loadLocalLeaderboard();
  const filteredLocal =
    category === 'all' ? local : local.filter((entry) => entry.category === category);

  if (!isAuthenticated || !navigator.onLine) {
    return filteredLocal.slice(0, 30);
  }

  const colRef = collection(db, 'leaderboard');
  try {
    const q =
      category === 'all'
        ? query(
            colRef,
            where('visibility', '==', 'public'),
            orderBy('score', 'desc'),
            limit(30)
          )
        : query(
            colRef,
            where('visibility', '==', 'public'),
            where('category', '==', category),
            orderBy('score', 'desc'),
            limit(30)
          );

    const snap = await getDocs(q);
    const remoteEntries: LeaderboardEntry[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: data.uid,
        displayName: data.displayName,
        category: data.category,
        seasonId: data.seasonId,
        score: Number(data.score || 0),
        accuracy: Number(data.accuracy || 0),
        maxStreak: Number(data.maxStreak || 0),
        skinId: data.skinId || 'aether_scholar',
        badgeId: data.badgeId || 'first_spark',
        guildTag: data.guildTag || '',
        visibility: 'public',
        createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
      };
    });

    // Merge unsynced local entries
    const remoteIds = new Set(remoteEntries.map((r) => r.id));
    const unsyncedLocal = filteredLocal.filter((l) => !remoteIds.has(l.id));
    return [...remoteEntries, ...unsyncedLocal]
      .sort((a, b) => b.score - a.score)
      .slice(0, 30);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'leaderboard');
  }
}

export async function fetchSeasonTopPlayers(isAuthenticated: boolean): Promise<PlayerProfile[]> {
  if (!isAuthenticated || !navigator.onLine) {
    return [];
  }
  try {
    const q = query(
      collection(db, 'users'),
      where('visibility', '==', 'public'),
      orderBy('seasonScore', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const r = d.data();
      return {
        uid: r.uid,
        displayName: r.displayName,
        equippedSkinId: r.equippedSkinId || 'aether_scholar',
        equippedBadgeId: r.equippedBadgeId || 'first_spark',
        unlockedSkins: r.unlockedSkins || ['aether_scholar'],
        unlockedBadges: r.unlockedBadges || [],
        totalScore: Number(r.totalScore || 0),
        seasonScore: Number(r.seasonScore || 0),
        gamesPlayed: Number(r.gamesPlayed || 0),
        bestStreak: Number(r.bestStreak || 0),
        perfectRounds: Number(r.perfectRounds || 0),
        guildId: r.guildId || '',
        guildTag: '',
        guildName: '',
        visibility: 'public',
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function fetchGuilds(isAuthenticated: boolean): Promise<Guild[]> {
  if (!isAuthenticated || !navigator.onLine) return [];
  try {
    const q = query(
      collection(db, 'guilds'),
      where('visibility', '==', 'public'),
      orderBy('totalPoints', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const g = d.data();
      return {
        guildId: g.guildId,
        name: g.name,
        tag: g.tag,
        motto: g.motto,
        emblemId: g.emblemId,
        leaderUid: g.leaderUid,
        memberCount: Number(g.memberCount || 1),
        totalPoints: Number(g.totalPoints || 0),
        challengeProgress: Number(g.challengeProgress || 0),
        challengeCompletedCount: Number(g.challengeCompletedCount || 0),
        visibility: 'public',
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'guilds');
  }
}

export async function fetchGuildMembers(guildId: string): Promise<GuildMember[]> {
  const path = `guilds/${guildId}/members`;
  try {
    const q = query(
      collection(db, 'guilds', sanitizeId(guildId), 'members'),
      where('role', 'in', ['leader', 'member']),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const m = d.data();
        return {
          uid: m.uid,
          displayName: m.displayName,
          role: m.role,
          contributedPoints: Number(m.contributedPoints || 0),
          skinId: m.skinId || 'aether_scholar',
        };
      })
      .sort((a, b) => b.contributedPoints - a.contributedPoints);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createGuild(
  user: User,
  profile: PlayerProfile,
  input: { name: string; tag: string; motto: string; emblemId: string }
): Promise<{ guild: Guild; updatedProfile: PlayerProfile }> {
  const guildId = sanitizeId(`g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const cleanName = input.name.trim().slice(0, 32);
  const cleanTag = input.tag.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  const cleanMotto = input.motto.trim().slice(0, 100);
  const cleanEmblem = sanitizeId(input.emblemId);

  const guildRef = doc(db, 'guilds', guildId);
  const memberRef = doc(db, 'guilds', guildId, 'members', user.uid);
  const userRef = doc(db, 'users', user.uid);

  const batch = writeBatch(db);
  batch.set(guildRef, {
    guildId,
    name: cleanName,
    tag: cleanTag,
    motto: cleanMotto,
    emblemId: cleanEmblem,
    leaderUid: user.uid,
    memberCount: 1,
    totalPoints: 0,
    challengeProgress: 0,
    challengeCompletedCount: 0,
    visibility: 'public',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(memberRef, {
    uid: user.uid,
    displayName: sanitizeDisplayName(profile.displayName),
    role: 'leader',
    contributedPoints: 0,
    skinId: sanitizeId(profile.equippedSkinId),
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const draftProfile: PlayerProfile = {
    ...profile,
    guildId,
    guildTag: cleanTag,
    guildName: cleanName,
  };
  const evaluated = evaluateUnlocks(draftProfile).updatedProfile;

  batch.update(userRef, {
    guildId,
    unlockedSkins: evaluated.unlockedSkins.slice(0, 20),
    unlockedBadges: evaluated.unlockedBadges.slice(0, 30),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    saveLocalProfile(evaluated);
    return {
      guild: {
        guildId,
        name: cleanName,
        tag: cleanTag,
        motto: cleanMotto,
        emblemId: cleanEmblem,
        leaderUid: user.uid,
        memberCount: 1,
        totalPoints: 0,
        challengeProgress: 0,
        challengeCompletedCount: 0,
        visibility: 'public',
      },
      updatedProfile: evaluated,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `guilds/${guildId}`);
  }
}

export async function joinGuild(
  user: User,
  profile: PlayerProfile,
  guild: Guild
): Promise<PlayerProfile> {
  const guildRef = doc(db, 'guilds', guild.guildId);
  const memberRef = doc(db, 'guilds', guild.guildId, 'members', user.uid);
  const userRef = doc(db, 'users', user.uid);

  const batch = writeBatch(db);
  batch.update(guildRef, {
    memberCount: guild.memberCount + 1,
    updatedAt: serverTimestamp(),
  });
  batch.set(memberRef, {
    uid: user.uid,
    displayName: sanitizeDisplayName(profile.displayName),
    role: 'member',
    contributedPoints: 0,
    skinId: sanitizeId(profile.equippedSkinId),
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const draftProfile: PlayerProfile = {
    ...profile,
    guildId: guild.guildId,
    guildTag: guild.tag,
    guildName: guild.name,
  };
  const evaluated = evaluateUnlocks(draftProfile).updatedProfile;

  batch.update(userRef, {
    guildId: guild.guildId,
    unlockedSkins: evaluated.unlockedSkins.slice(0, 20),
    unlockedBadges: evaluated.unlockedBadges.slice(0, 30),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    saveLocalProfile(evaluated);
    return evaluated;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `guilds/${guild.guildId}`);
  }
}

export async function leaveGuild(
  user: User,
  profile: PlayerProfile,
  guild: Guild
): Promise<PlayerProfile> {
  const guildRef = doc(db, 'guilds', guild.guildId);
  const memberRef = doc(db, 'guilds', guild.guildId, 'members', user.uid);
  const userRef = doc(db, 'users', user.uid);

  const batch = writeBatch(db);
  batch.update(guildRef, {
    memberCount: Math.max(1, guild.memberCount - 1),
    updatedAt: serverTimestamp(),
  });
  batch.delete(memberRef);
  batch.update(userRef, {
    guildId: '',
    updatedAt: serverTimestamp(),
  });

  const updatedProfile: PlayerProfile = {
    ...profile,
    guildId: '',
    guildTag: '',
    guildName: '',
  };

  try {
    await batch.commit();
    saveLocalProfile(updatedProfile);
    return updatedProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `guilds/${guild.guildId}`);
  }
}

export async function createSharedChallenge(
  user: User | null,
  profile: PlayerProfile,
  input: {
    category: CategoryId;
    seed: string;
    score: number;
    customQuizId?: string;
    customQuizTitle?: string;
  }
): Promise<SharedChallenge> {
  const challengeId = sanitizeId(`ch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  const challenge: SharedChallenge = {
    challengeId,
    creatorUid: user?.uid || 'offline_player',
    creatorName: sanitizeDisplayName(profile.displayName),
    creatorSkinId: sanitizeId(profile.equippedSkinId),
    creatorScore: Math.max(0, Math.min(50000, Math.round(input.score))),
    category: input.category,
    seed: sanitizeId(input.seed).slice(0, 32),
    customQuizId: input.customQuizId ? sanitizeId(input.customQuizId) : '',
    customQuizTitle: (input.customQuizTitle || '').trim().slice(0, 60),
    bestChallengerName: '',
    bestChallengerScore: 0,
    attempts: 0,
    visibility: 'public',
  };

  if (user && navigator.onLine) {
    try {
      await setDoc(doc(db, 'challenges', challengeId), {
        ...challenge,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `challenges/${challengeId}`);
    }
  }

  return challenge;
}

export async function fetchSharedChallenge(challengeId: string): Promise<SharedChallenge | null> {
  const cleanId = sanitizeId(challengeId);
  try {
    const snap = await getDoc(doc(db, 'challenges', cleanId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      challengeId: d.challengeId,
      creatorUid: d.creatorUid,
      creatorName: d.creatorName,
      creatorSkinId: d.creatorSkinId,
      creatorScore: Number(d.creatorScore || 0),
      category: d.category,
      seed: d.seed,
      customQuizId: d.customQuizId || '',
      customQuizTitle: d.customQuizTitle || '',
      bestChallengerName: d.bestChallengerName || '',
      bestChallengerScore: Number(d.bestChallengerScore || 0),
      attempts: Number(d.attempts || 0),
      visibility: 'public',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `challenges/${cleanId}`);
  }
}

export async function fetchRecentChallenges(isAuthenticated: boolean): Promise<SharedChallenge[]> {
  if (!isAuthenticated || !navigator.onLine) return [];
  try {
    const q = query(
      collection(db, 'challenges'),
      where('visibility', '==', 'public'),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        challengeId: d.challengeId,
        creatorUid: d.creatorUid,
        creatorName: d.creatorName,
        creatorSkinId: d.creatorSkinId,
        creatorScore: Number(d.creatorScore || 0),
        category: d.category,
        seed: d.seed,
        customQuizId: d.customQuizId || '',
        customQuizTitle: d.customQuizTitle || '',
        bestChallengerName: d.bestChallengerName || '',
        bestChallengerScore: Number(d.bestChallengerScore || 0),
        attempts: Number(d.attempts || 0),
        visibility: 'public',
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'challenges');
  }
}

// --- Custom Player-Created Quiz Packs (Offline-First + Cloud Sync) ---

export function loadLocalCustomQuizzes(): CustomQuiz[] {
  try {
    const raw = localStorage.getItem(CUSTOM_QUIZZES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalCustomQuizzes(quizzes: CustomQuiz[]): void {
  localStorage.setItem(CUSTOM_QUIZZES_KEY, JSON.stringify(quizzes));
}

function sanitizeCustomQuestions(raw: CustomQuizQuestion[]): CustomQuizQuestion[] {
  return raw.slice(0, 15).map((q, idx) => {
    const cleanOpts: [string, string, string, string] = [
      (q.options[0] || '').trim().slice(0, 120) || 'Option A',
      (q.options[1] || '').trim().slice(0, 120) || 'Option B',
      (q.options[2] || '').trim().slice(0, 120) || 'Option C',
      (q.options[3] || '').trim().slice(0, 120) || 'Option D',
    ];
    const diff = q.difficulty === 1 || q.difficulty === 2 || q.difficulty === 3 ? q.difficulty : 1;
    const correct =
      q.correctIndex === 0 || q.correctIndex === 1 || q.correctIndex === 2 || q.correctIndex === 3
        ? q.correctIndex
        : 0;
    return {
      id: sanitizeId(q.id || `cq_${idx + 1}`),
      prompt: (q.prompt || '').trim().slice(0, 240),
      options: cleanOpts,
      correctIndex: correct,
      difficulty: diff,
      explanation: (q.explanation || '').trim().slice(0, 240),
    };
  });
}

async function writeCustomQuizToFirestore(
  user: User,
  profile: PlayerProfile,
  quiz: CustomQuiz
): Promise<void> {
  const cleanId = sanitizeId(quiz.quizId);
  const quizRef = doc(db, 'customQuizzes', cleanId);
  const existing = await getDoc(quizRef);
  const cleanQuestions = sanitizeCustomQuestions(quiz.questions);
  const cleanTitle = quiz.title.trim().slice(0, 60);
  const cleanCat = quiz.category === 'daily' ? 'custom' : quiz.category;

  if (!existing.exists()) {
    await setDoc(quizRef, {
      quizId: cleanId,
      creatorUid: user.uid,
      creatorName: sanitizeDisplayName(profile.displayName),
      title: cleanTitle,
      category: cleanCat,
      questionCount: cleanQuestions.length,
      questions: cleanQuestions,
      plays: 0,
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    const batch = writeBatch(db);
    batch.update(quizRef, {
      creatorName: sanitizeDisplayName(profile.displayName),
      title: cleanTitle,
      category: cleanCat,
      questionCount: cleanQuestions.length,
      questions: cleanQuestions,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  }
}

export async function saveCustomQuizOfflineFirst(
  user: User | null,
  profile: PlayerProfile,
  input: {
    quizId?: string;
    title: string;
    category: CategoryId;
    questions: CustomQuizQuestion[];
  }
): Promise<CustomQuiz> {
  const quizId = sanitizeId(
    input.quizId || `qz_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
  );
  const cleanQuestions = sanitizeCustomQuestions(input.questions);
  const cleanTitle = input.title.trim().slice(0, 60);
  const cleanCat: CategoryId = input.category === 'daily' ? 'custom' : input.category;

  const existingLocal = loadLocalCustomQuizzes();
  const prev = existingLocal.find((q) => q.quizId === quizId);

  const savedQuiz: CustomQuiz = {
    quizId,
    creatorUid: user?.uid || profile.uid || 'offline_player',
    creatorName: sanitizeDisplayName(profile.displayName),
    title: cleanTitle,
    category: cleanCat,
    questionCount: cleanQuestions.length,
    questions: cleanQuestions,
    plays: prev?.plays ?? 0,
    visibility: 'public',
    isLocalOnly: !(user && navigator.onLine),
  };

  const nextLocal = [savedQuiz, ...existingLocal.filter((q) => q.quizId !== quizId)];
  saveLocalCustomQuizzes(nextLocal);

  if (user && navigator.onLine) {
    try {
      await writeCustomQuizToFirestore(user, profile, savedQuiz);
      savedQuiz.isLocalOnly = false;
      saveLocalCustomQuizzes([savedQuiz, ...existingLocal.filter((q) => q.quizId !== quizId)]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('Missing or insufficient permissions') || msg.includes('PERMISSION_DENIED')) {
        handleFirestoreError(err, OperationType.WRITE, `customQuizzes/${quizId}`);
      }
      const queue = loadPendingQueue();
      queue.push({
        id: `quiz_${quizId}_${Date.now().toString(36)}`,
        type: 'SAVE_CUSTOM_QUIZ',
        createdAtMs: Date.now(),
        payload: { quiz: savedQuiz },
      });
      savePendingQueue(queue);
    }
  } else {
    const queue = loadPendingQueue();
    queue.push({
      id: `quiz_${quizId}_${Date.now().toString(36)}`,
      type: 'SAVE_CUSTOM_QUIZ',
      createdAtMs: Date.now(),
      payload: { quiz: savedQuiz },
    });
    savePendingQueue(queue);
  }

  return savedQuiz;
}

export async function deleteCustomQuizOfflineFirst(
  user: User | null,
  quizId: string
): Promise<void> {
  const cleanId = sanitizeId(quizId);
  const remaining = loadLocalCustomQuizzes().filter((q) => q.quizId !== cleanId);
  saveLocalCustomQuizzes(remaining);

  if (user && navigator.onLine) {
    try {
      await deleteDoc(doc(db, 'customQuizzes', cleanId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `customQuizzes/${cleanId}`);
    }
  }
}

export async function fetchCustomQuizzes(isAuthenticated: boolean): Promise<CustomQuiz[]> {
  const local = loadLocalCustomQuizzes();
  if (!isAuthenticated || !navigator.onLine) {
    return local;
  }
  try {
    const q = query(
      collection(db, 'customQuizzes'),
      where('visibility', '==', 'public'),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    const remote: CustomQuiz[] = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        quizId: d.quizId,
        creatorUid: d.creatorUid,
        creatorName: d.creatorName,
        title: d.title,
        category: d.category,
        questionCount: Number(d.questionCount || 0),
        questions: Array.isArray(d.questions) ? d.questions : [],
        plays: Number(d.plays || 0),
        visibility: 'public',
      };
    });
    const remoteIds = new Set(remote.map((r) => r.quizId));
    const localUnsynced = local.filter((l) => !remoteIds.has(l.quizId));
    return [...localUnsynced, ...remote];
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'customQuizzes');
  }
}

export async function fetchCustomQuizById(quizId: string): Promise<CustomQuiz | null> {
  const cleanId = sanitizeId(quizId);
  const localMatch = loadLocalCustomQuizzes().find((q) => q.quizId === cleanId);
  if (!navigator.onLine) return localMatch || null;

  try {
    const snap = await getDoc(doc(db, 'customQuizzes', cleanId));
    if (!snap.exists()) return localMatch || null;
    const d = snap.data();
    return {
      quizId: d.quizId,
      creatorUid: d.creatorUid,
      creatorName: d.creatorName,
      title: d.title,
      category: d.category,
      questionCount: Number(d.questionCount || 0),
      questions: Array.isArray(d.questions) ? d.questions : [],
      plays: Number(d.plays || 0),
      visibility: 'public',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `customQuizzes/${cleanId}`);
  }
}


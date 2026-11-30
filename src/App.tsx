import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { ArmoryModal } from './components/ArmoryModal';
import {
  createCategoryChallengePayload,
  CustomQuizModal,
} from './components/CustomQuizModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GuildsModal } from './components/GuildsModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { QuizArena } from './components/QuizArena';
import { RoundSummaryModal } from './components/RoundSummaryModal';
import { ShareChallengeTarget, ShareModal } from './components/ShareModal';
import { TitleScreen } from './components/TitleScreen';
import {
  buildQuestionsFromCustomQuiz,
  createRandomSeed,
  getTodayDailySeed,
  selectMatchQuestions,
} from './data/questions';
import { auth, signInWithGoogle, signOutUser } from './firebase';
import {
  createDefaultProfile,
  ensureCloudUserProfile,
  fetchCustomQuizById,
  fetchSharedChallenge,
  flushSyncQueue,
  loadLocalProfile,
  loadPendingQueue,
  recordMatchOfflineFirst,
  saveLocalProfile,
  updateCosmeticsOfflineFirst,
} from './services/syncEngine';
import {
  CategoryId,
  CustomQuiz,
  GameState,
  MatchResult,
  PlayerProfile,
  Question,
  SharedChallenge,
} from './types/game';
import { soundEngine } from './utils/audio';

function AppShell() {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>('mixed');
  const [profile, setProfile] = useState<PlayerProfile>(() => loadLocalProfile());
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(
    () => loadPendingQueue().length
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [isMuted, setIsMuted] = useState<boolean>(() => soundEngine.isMuted());

  // Match session state
  const [matchQuestions, setMatchQuestions] = useState<Question[]>([]);
  const [activeSeed, setActiveSeed] = useState<string>('');
  const [activeMatchCategory, setActiveMatchCategory] = useState<CategoryId>('mixed');
  const [activeCustomQuiz, setActiveCustomQuiz] = useState<CustomQuiz | null>(null);
  const [lastMatchResult, setLastMatchResult] = useState<MatchResult | null>(null);
  const [activeChallenge, setActiveChallenge] = useState<SharedChallenge | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareChallengeTarget | null>(null);

  // Focused overlay modals on Title/Summary
  const [activeModal, setActiveModal] = useState<
    'leaderboard' | 'armory' | 'guilds' | 'share' | 'custom' | null
  >(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const performCloudSync = useCallback(
    async (user: User, activeProfile: PlayerProfile) => {
      if (!navigator.onLine) return;
      setIsSyncing(true);
      try {
        const res = await flushSyncQueue(user, activeProfile);
        setPendingSyncCount(loadPendingQueue().length);
        if (res.syncedCount > 0) {
          showToast(`Synced ${res.syncedCount} offline item${res.syncedCount > 1 ? 's' : ''} to cloud.`);
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [showToast]
  );

  // Online / Offline connectivity listeners
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (auth.currentUser) {
        performCloudSync(auth.currentUser, loadLocalProfile());
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      showToast('Offline Mode — Progress will sync automatically when reconnected.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [performCloudSync, showToast]);

  // Firebase Auth state listener + automatic cloud profile hydration & sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        const local = loadLocalProfile();
        const syncedProfile = await ensureCloudUserProfile(user, local);
        setProfile(syncedProfile);
        await performCloudSync(user, syncedProfile);
      }
    });
    return () => unsub();
  }, [performCloudSync]);

  const loadChallengeIntoArena = useCallback(
    async (found: SharedChallenge) => {
      if (found.customQuizId) {
        const customQuiz = await fetchCustomQuizById(found.customQuizId);
        if (!customQuiz) {
          showToast('The custom quiz for this challenge is not available yet.');
          return;
        }
        setActiveCustomQuiz(customQuiz);
      } else {
        setActiveCustomQuiz(null);
      }
      setActiveChallenge(found);
      setSelectedCategory(found.category);
      if (found.creatorScore > 0) {
        showToast(`Challenge loaded: beat ${found.creatorName}'s ${found.creatorScore} pts!`);
      } else {
        showToast(`Open challenge loaded from ${found.creatorName}!`);
      }
    },
    [showToast]
  );

  // Deep-link ?challenge=<id> handler
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const challengeParam = params.get('challenge');
    if (challengeParam && currentUser && isOnline) {
      fetchSharedChallenge(challengeParam).then((found) => {
        if (found) {
          loadChallengeIntoArena(found);
        }
      });
    }
  }, [currentUser, isOnline, loadChallengeIntoArena]);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sign-in cancelled.');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    const freshOffline = createDefaultProfile();
    saveLocalProfile(freshOffline);
    setProfile(freshOffline);
    showToast('Signed out. Playing in local offline mode.');
  };

  const handleJoinChallengeCode = async (code: string) => {
    if (!currentUser || !isOnline) {
      showToast('Sign in online to fetch friend challenge seeds.');
      return;
    }
    const found = await fetchSharedChallenge(code);
    if (!found) {
      showToast('Challenge code not found.');
      return;
    }
    await loadChallengeIntoArena(found);
  };

  const handleStartMatch = useCallback(
    (categoryToPlay: CategoryId) => {
      soundEngine.playSelect();
      const seed = activeChallenge
        ? activeChallenge.seed
        : categoryToPlay === 'daily'
        ? getTodayDailySeed()
        : createRandomSeed();

      if (activeCustomQuiz && (!activeChallenge || activeChallenge.customQuizId === activeCustomQuiz.quizId)) {
        const customQuestions = buildQuestionsFromCustomQuiz(activeCustomQuiz, seed);
        setActiveSeed(seed);
        setActiveMatchCategory(activeCustomQuiz.category);
        setMatchQuestions(customQuestions);
        setGameState('PLAYING');
        return;
      }

      setActiveCustomQuiz(null);
      const questions = selectMatchQuestions(categoryToPlay, seed, 10);
      setActiveSeed(seed);
      setActiveMatchCategory(categoryToPlay);
      setMatchQuestions(questions);
      setGameState('PLAYING');
    },
    [activeChallenge, activeCustomQuiz]
  );

  const handlePlayCustomQuiz = useCallback((quiz: CustomQuiz) => {
    soundEngine.playSelect();
    const seed = createRandomSeed();
    const customQuestions = buildQuestionsFromCustomQuiz(quiz, seed);
    setActiveChallenge(null);
    setActiveCustomQuiz(quiz);
    setActiveSeed(seed);
    setActiveMatchCategory(quiz.category);
    setMatchQuestions(customQuestions);
    setGameState('PLAYING');
  }, []);

  const handleCompleteMatch = useCallback(
    (summary: { score: number; correctCount: number; maxStreak: number }) => {
      const { nextProfile, result, queuedCount } = recordMatchOfflineFirst(profile, {
        category: activeMatchCategory,
        seed: activeSeed,
        score: summary.score,
        correctCount: summary.correctCount,
        totalQuestions: matchQuestions.length,
        maxStreak: summary.maxStreak,
        challengeId: activeChallenge?.challengeId,
        challengeCreatorName: activeChallenge?.creatorName,
        challengeCreatorScore: activeChallenge?.creatorScore,
        customQuizId: activeCustomQuiz?.quizId,
        customQuizTitle: activeCustomQuiz?.title,
      });

      setProfile(nextProfile);
      setLastMatchResult(result);
      setPendingSyncCount(queuedCount);
      setGameState('ROUND_SUMMARY');

      if (result.newlyUnlockedSkins.length > 0 || result.newlyUnlockedBadges.length > 0) {
        soundEngine.playUnlock();
      }

      if (currentUser && navigator.onLine) {
        performCloudSync(currentUser, nextProfile);
      }
    },
    [
      profile,
      activeMatchCategory,
      activeSeed,
      matchQuestions.length,
      activeChallenge,
      activeCustomQuiz,
      currentUser,
      performCloudSync,
    ]
  );

  const handleUpdateCosmetics = async (updates: {
    displayName?: string;
    equippedSkinId?: string;
    equippedBadgeId?: string;
  }) => {
    const next = await updateCosmeticsOfflineFirst(currentUser, profile, updates);
    setProfile(next);
    setPendingSyncCount(loadPendingQueue().length);
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    soundEngine.setMuted(next);
    setIsMuted(next);
  };

  return (
    <div className="min-h-screen bg-[#0C111D] text-slate-100">
      {gameState === 'TITLE_MENU' && (
        <TitleScreen
          profile={profile}
          selectedCategory={selectedCategory}
          onSelectCategory={(cat) => {
            setActiveCustomQuiz(null);
            setSelectedCategory(cat);
          }}
          onStartMatch={handleStartMatch}
          onOpenLeaderboard={() => setActiveModal('leaderboard')}
          onOpenArmory={() => setActiveModal('armory')}
          onOpenGuilds={() => setActiveModal('guilds')}
          onOpenCustomQuizzes={() => setActiveModal('custom')}
          hasOpenModal={activeModal !== null}
          onJoinChallengeCode={handleJoinChallengeCode}
          activeChallenge={activeChallenge}
          onClearChallenge={() => {
            setActiveChallenge(null);
            setActiveCustomQuiz(null);
          }}
          isOnline={isOnline}
          pendingSyncCount={pendingSyncCount}
          isSyncing={isSyncing}
          onSyncNow={() => currentUser && performCloudSync(currentUser, profile)}
          isSignedIn={Boolean(currentUser)}
          userEmail={currentUser?.email ?? null}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
        />
      )}

      {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
        <QuizArena
          profile={profile}
          category={activeMatchCategory}
          customTitle={activeCustomQuiz?.title}
          questions={matchQuestions}
          isPaused={gameState === 'PAUSED'}
          onTogglePause={() =>
            setGameState((prev) => (prev === 'PLAYING' ? 'PAUSED' : 'PLAYING'))
          }
          onQuitToMenu={() => setGameState('TITLE_MENU')}
          onCompleteMatch={handleCompleteMatch}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
        />
      )}

      {(gameState === 'ROUND_SUMMARY' || gameState === 'GAME_OVER') && lastMatchResult && (
        <RoundSummaryModal
          profile={profile}
          result={lastMatchResult}
          onPlayAgain={() => handleStartMatch(activeMatchCategory)}
          onReturnToMenu={() => {
            setActiveChallenge(null);
            setActiveCustomQuiz(null);
            setGameState('TITLE_MENU');
          }}
          onShareMatch={() => {
            setShareTarget({
              category: lastMatchResult.category,
              seed: lastMatchResult.seed,
              score: lastMatchResult.score,
              accuracy: lastMatchResult.accuracy,
              maxStreak: lastMatchResult.maxStreak,
              customQuizId: lastMatchResult.customQuizId,
              customQuizTitle: lastMatchResult.customQuizTitle,
            });
            setActiveModal('share');
          }}
          isOnline={isOnline}
        />
      )}

      {activeModal === 'leaderboard' && (
        <LeaderboardModal
          profile={profile}
          isSignedIn={Boolean(currentUser)}
          isOnline={isOnline}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'armory' && (
        <ArmoryModal
          profile={profile}
          onUpdateCosmetics={handleUpdateCosmetics}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'guilds' && (
        <GuildsModal
          profile={profile}
          isSignedIn={Boolean(currentUser)}
          isOnline={isOnline}
          onProfileChange={setProfile}
          onSignIn={handleSignIn}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'custom' && (
        <CustomQuizModal
          profile={profile}
          isSignedIn={Boolean(currentUser)}
          isOnline={isOnline}
          onPlayCustomQuiz={handlePlayCustomQuiz}
          onChallengeFromCustomQuiz={(quiz) => {
            setShareTarget({
              category: quiz.category,
              seed: createRandomSeed(),
              score: 0,
              customQuizId: quiz.quizId,
              customQuizTitle: quiz.title,
            });
            setActiveModal('share');
          }}
          onChallengeFromCategory={(category) => {
            setShareTarget(createCategoryChallengePayload(category));
            setActiveModal('share');
          }}
          onAcceptChallenge={(ch) => {
            loadChallengeIntoArena(ch);
          }}
          onJoinChallengeCode={handleJoinChallengeCode}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'share' && shareTarget && (
        <ShareModal
          profile={profile}
          target={shareTarget}
          isOnline={isOnline}
          onClose={() => {
            setActiveModal(null);
            setShareTarget(null);
          }}
        />
      )}

      {/* Non-intrusive Status Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#151C2C] border border-amber-500/40 text-slate-100 text-xs font-medium px-4 py-2.5 rounded-xl shadow-lg animate-pop">
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}

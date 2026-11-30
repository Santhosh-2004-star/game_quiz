import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Flame,
  Pause,
  Play,
  Scissors,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CATEGORIES } from '../data/catalog';
import { CategoryId, PlayerProfile, Question } from '../types/game';
import { soundEngine } from '../utils/audio';
import { PlayerAvatar } from './PlayerAvatar';

interface QuizArenaProps {
  profile: PlayerProfile;
  category: CategoryId;
  customTitle?: string;
  questions: Question[];
  isPaused: boolean;
  onTogglePause: () => void;
  onQuitToMenu: () => void;
  onCompleteMatch: (summary: {
    score: number;
    correctCount: number;
    maxStreak: number;
  }) => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

const QUESTION_DURATION_SEC = 18;

export const QuizArena: React.FC<QuizArenaProps> = ({
  profile,
  category,
  customTitle,
  questions,
  isPaused,
  onTogglePause,
  onQuitToMenu,
  onCompleteMatch,
  isMuted,
  onToggleMute,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [shakeWrong, setShakeWrong] = useState(false);
  const [scorePopup, setScorePopup] = useState<string | null>(null);

  // Lifelines (1 use each per match)
  const [usedFiftyFifty, setUsedFiftyFifty] = useState(false);
  const [eliminatedIndices, setEliminatedIndices] = useState<number[]>([]);
  const [usedFreeze, setUsedFreeze] = useState(false);
  const [isFrozen, setIsFrozen] = useState(false);
  const [usedDouble, setUsedDouble] = useState(false);
  const [doubleActive, setDoubleActive] = useState(false);

  // Smooth 60fps countdown timer
  const [timeLeft, setTimeLeft] = useState(QUESTION_DURATION_SEC);
  const lastFrameRef = useRef<number | null>(null);
  const lastTickSecRef = useRef<number>(QUESTION_DURATION_SEC);

  const currentQuestion = questions[currentIndex];
  const categoryMeta = CATEGORIES.find((c) => c.id === category) || CATEGORIES[0];
  const questionCategoryMeta =
    CATEGORIES.find((c) => c.id === currentQuestion?.category) || categoryMeta;

  const advanceQuestion = useCallback(() => {
    if (currentIndex + 1 >= questions.length) {
      soundEngine.playVictory();
      onCompleteMatch({ score, correctCount, maxStreak });
      return;
    }
    setCurrentIndex((i) => i + 1);
    setSelectedIndex(null);
    setRevealed(false);
    setShakeWrong(false);
    setScorePopup(null);
    setEliminatedIndices([]);
    setIsFrozen(false);
    setDoubleActive(false);
    setTimeLeft(QUESTION_DURATION_SEC);
    lastTickSecRef.current = QUESTION_DURATION_SEC;
    lastFrameRef.current = null;
  }, [currentIndex, questions.length, onCompleteMatch, score, correctCount, maxStreak]);

  const submitAnswer = useCallback(
    (optionIdx: number) => {
      if (revealed || isPaused || !currentQuestion) return;
      if (optionIdx >= 0 && eliminatedIndices.includes(optionIdx)) return;

      setSelectedIndex(optionIdx);
      setRevealed(true);

      const isCorrect = optionIdx === currentQuestion.correctIndex;
      if (isCorrect) {
        const nextStreak = streak + 1;
        const speedBonus = Math.round(timeLeft * 12);
        const streakBonus = Math.min(nextStreak - 1, 6) * 40;
        const basePoints = 150 + currentQuestion.difficulty * 30;
        const multiplier = doubleActive ? 2 : 1;
        const gained = (basePoints + speedBonus + streakBonus) * multiplier;

        setScore((s) => s + gained);
        setStreak(nextStreak);
        setMaxStreak((m) => Math.max(m, nextStreak));
        setCorrectCount((c) => c + 1);
        setScorePopup(`+${gained}`);
        soundEngine.playCorrect(nextStreak);
      } else {
        setStreak(0);
        setShakeWrong(true);
        setScorePopup(optionIdx === -1 ? 'Time Up' : 'Missed');
        soundEngine.playWrong();
      }
    },
    [revealed, isPaused, currentQuestion, eliminatedIndices, streak, timeLeft, doubleActive]
  );

  // 60fps requestAnimationFrame timer loop with delta clamping (<= 0.05s)
  useEffect(() => {
    if (revealed || isPaused || isFrozen) {
      lastFrameRef.current = null;
      return;
    }

    let rafId = 0;
    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const rawDt = (now - lastFrameRef.current) / 1000;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);
      lastFrameRef.current = now;

      setTimeLeft((prev) => {
        const next = Math.max(0, prev - dt);
        const ceilSec = Math.ceil(next);
        if (ceilSec <= 3 && ceilSec > 0 && ceilSec < lastTickSecRef.current) {
          lastTickSecRef.current = ceilSec;
          soundEngine.playTick();
        }
        if (next <= 0) {
          submitAnswer(-1);
          return 0;
        }
        return next;
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [revealed, isPaused, isFrozen, submitAnswer]);

  // Keyboard shortcuts (1-4 Answer, Space/Enter Next, Esc Pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onTogglePause();
        return;
      }
      if (isPaused) return;

      if (!revealed) {
        if (['1', '2', '3', '4'].includes(e.key)) {
          e.preventDefault();
          submitAnswer(Number(e.key) - 1);
        }
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        advanceQuestion();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPaused, revealed, onTogglePause, submitAnswer, advanceQuestion]);

  const handleFiftyFifty = () => {
    if (usedFiftyFifty || revealed || isPaused || !currentQuestion) return;
    const wrongIndices = [0, 1, 2, 3].filter((i) => i !== currentQuestion.correctIndex);
    // Deterministically remove two wrong options
    const toRemove = wrongIndices.slice(0, 2);
    setEliminatedIndices(toRemove);
    setUsedFiftyFifty(true);
    soundEngine.playLifeline();
  };

  const handleFreeze = () => {
    if (usedFreeze || revealed || isPaused) return;
    setIsFrozen(true);
    setUsedFreeze(true);
    soundEngine.playLifeline();
  };

  const handleDouble = () => {
    if (usedDouble || revealed || isPaused) return;
    setDoubleActive(true);
    setUsedDouble(true);
    soundEngine.playLifeline();
  };

  if (!currentQuestion) return null;

  const timerPct = Math.max(0, Math.min(100, (timeLeft / QUESTION_DURATION_SEC) * 100));
  const timerColor =
    isFrozen ? 'bg-sky-400' : timeLeft <= 4 ? 'bg-rose-500' : 'bg-amber-500';

  return (
    <div className="min-h-screen w-full bg-[#0C111D] text-slate-100 flex flex-col justify-between relative overflow-hidden">
      {/* Subtle Ambient Vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 25%, rgba(245, 158, 11, 0.06), transparent 60%)',
        }}
      />

      {/* Top HUD Perimeter Cluster (Low-Occlusion) */}
      <div className="relative z-10 max-w-4xl w-full mx-auto px-5 pt-5 pb-2">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <PlayerAvatar skinId={profile.equippedSkinId} size="sm" />
            <div className="text-xs">
              <div className="font-semibold text-slate-100 flex items-center gap-1.5">
                <span>{customTitle || (category === 'custom' ? 'Custom Quiz' : categoryMeta.name)}</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="font-mono-num text-slate-300">
                  {currentIndex + 1}/{questions.length}
                </span>
              </div>
              <div className="text-slate-400">
                {customTitle
                  ? 'Custom Quiz Pack'
                  : category === 'custom'
                  ? 'Custom Topic'
                  : questionCategoryMeta.name}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-4 text-right">
              <div>
                <div className="text-[11px] text-slate-400">Streak</div>
                <div className="font-mono-num font-bold text-sm text-emerald-400 flex items-center justify-end gap-1">
                  <Flame className="w-3.5 h-3.5" />
                  {streak}x
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Score</div>
                <div className="font-mono-num font-bold text-base text-amber-400">
                  {score.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={onToggleMute}
                aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                className="w-9 h-9 flex items-center justify-center rounded-lg bg-[#151C2C] border border-slate-800 hover:border-slate-700 text-slate-300"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                onClick={onTogglePause}
                aria-label="Pause match"
                className="w-9 h-9 flex items-center justify-center rounded-lg bg-[#151C2C] border border-slate-800 hover:border-slate-700 text-slate-300"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* 60fps Timer Bar */}
        <div className="mt-4 flex items-center gap-3">
          <div className="flex-1 h-2 bg-[#151C2C] rounded-full overflow-hidden border border-slate-800">
            <div
              className={`h-full transition-colors ${timerColor}`}
              style={{
                transform: `scaleX(${timerPct / 100})`,
                transformOrigin: 'left center',
              }}
            />
          </div>
          <div className="flex items-center gap-1 font-mono-num text-xs text-slate-300 w-12 justify-end">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            {isFrozen ? 'ICE' : `${Math.ceil(timeLeft)}s`}
          </div>
        </div>
      </div>

      {/* Main Unobstructed Playfield (>= 85% Open) */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-5 py-4">
        <div className={`max-w-3xl w-full space-y-6 ${shakeWrong ? 'animate-shake' : ''}`}>
          {/* Question Header */}
          <div className="bg-[#151C2C] border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-3 relative">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                Difficulty {currentQuestion.difficulty === 1 ? 'Initiate' : currentQuestion.difficulty === 2 ? 'Adept' : 'Master'}
              </span>
              {scorePopup && (
                <span
                  className={`font-mono-num font-bold text-sm animate-pop ${
                    selectedIndex === currentQuestion.correctIndex
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }`}
                >
                  {scorePopup}
                </span>
              )}
            </div>

            <h2 className="text-xl sm:text-2xl font-semibold text-slate-50 leading-snug text-balance">
              {currentQuestion.prompt}
            </h2>
          </div>

          {/* 4 Tactile Answer Tiles (>= 56px touch height) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentQuestion.options.map((optionText, idx) => {
              const isEliminated = eliminatedIndices.includes(idx);
              const isSelected = selectedIndex === idx;
              const isCorrect = idx === currentQuestion.correctIndex;

              let tileClass =
                'bg-[#151C2C] border-slate-800 hover:border-amber-500/60 hover:bg-[#1E293B] text-slate-100';

              if (isEliminated) {
                tileClass =
                  'bg-[#0C111D]/40 border-slate-800/40 text-slate-600 opacity-35 pointer-events-none';
              } else if (revealed) {
                if (isCorrect) {
                  tileClass =
                    'bg-emerald-500/15 border-emerald-500 text-emerald-100';
                } else if (isSelected) {
                  tileClass = 'bg-rose-500/15 border-rose-500 text-rose-100';
                } else {
                  tileClass = 'bg-[#151C2C]/60 border-slate-800/70 text-slate-500';
                }
              }

              return (
                <button
                  key={idx}
                  disabled={revealed || isEliminated || isPaused}
                  onClick={() => submitAnswer(idx)}
                  className={`min-h-[60px] p-4 rounded-xl border text-left transition-all flex items-center justify-between gap-3 active:scale-[0.99] ${tileClass}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-[#0C111D] border border-slate-700 font-mono-num text-xs font-semibold flex items-center justify-center shrink-0 text-slate-300">
                      {idx + 1}
                    </span>
                    <span className="text-sm sm:text-base font-medium leading-snug">
                      {optionText}
                    </span>
                  </div>

                  {revealed && isCorrect && (
                    <Check className="w-5 h-5 text-emerald-400 shrink-0" />
                  )}
                  {revealed && isSelected && !isCorrect && (
                    <X className="w-5 h-5 text-rose-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Post-Answer Explanation + Next Button OR Lifelines Bar */}
          {revealed ? (
            <div className="bg-[#151C2C] border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-pop">
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {currentQuestion.explanation}
              </p>
              <button
                onClick={advanceQuestion}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {currentIndex + 1 >= questions.length ? 'Finish Match' : 'Next Question'}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                <button
                  onClick={handleFiftyFifty}
                  disabled={usedFiftyFifty}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#151C2C] hover:bg-[#1E293B] disabled:opacity-40 border border-slate-800 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
                >
                  <Scissors className="w-3.5 h-3.5 text-amber-400" />
                  50/50
                </button>
                <button
                  onClick={handleFreeze}
                  disabled={usedFreeze}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#151C2C] hover:bg-[#1E293B] disabled:opacity-40 border border-slate-800 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
                >
                  <Snowflake className="w-3.5 h-3.5 text-sky-400" />
                  Freeze Timer
                </button>
                <button
                  onClick={handleDouble}
                  disabled={usedDouble}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                    doubleActive
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                      : 'bg-[#151C2C] hover:bg-[#1E293B] disabled:opacity-40 border-slate-800 text-slate-200'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  {doubleActive ? '2x Active' : '2x Points'}
                </button>
              </div>

              <span className="text-xs text-slate-500">
                1–4 Answer · Esc Pause
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Pause Modal */}
      {isPaused && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-5">
          <div className="bg-[#151C2C] border border-slate-800 rounded-2xl p-6 max-w-sm w-full space-y-5 animate-pop">
            <div className="space-y-1">
              <h3 className="text-xl font-semibold text-slate-100">Match Paused</h3>
              <p className="text-xs text-slate-400">
                Question {currentIndex + 1} of {questions.length} · Current Score{' '}
                <span className="font-mono-num text-amber-400">{score.toLocaleString()}</span>
              </p>
            </div>
            <div className="space-y-2.5">
              <button
                onClick={onTogglePause}
                className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                Resume Match
              </button>
              <button
                onClick={onQuitToMenu}
                className="w-full py-2.5 px-4 bg-[#0C111D] hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium rounded-lg transition-colors"
              >
                Quit to Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

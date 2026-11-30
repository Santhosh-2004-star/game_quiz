import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Edit3,
  FilePlus2,
  Play,
  Plus,
  Share2,
  Swords,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORIES } from '../data/catalog';
import { createRandomSeed } from '../data/questions';
import { auth } from '../firebase';
import {
  deleteCustomQuizOfflineFirst,
  fetchCustomQuizzes,
  fetchRecentChallenges,
  saveCustomQuizOfflineFirst,
} from '../services/syncEngine';
import {
  CategoryId,
  CustomQuiz,
  CustomQuizQuestion,
  PlayerProfile,
  SharedChallenge,
} from '../types/game';
import { PlayerAvatar } from './PlayerAvatar';

interface CustomQuizModalProps {
  profile: PlayerProfile;
  isSignedIn: boolean;
  isOnline: boolean;
  onPlayCustomQuiz: (quiz: CustomQuiz) => void;
  onChallengeFromCustomQuiz: (quiz: CustomQuiz) => void;
  onChallengeFromCategory: (category: CategoryId) => void;
  onAcceptChallenge: (challenge: SharedChallenge) => void;
  onJoinChallengeCode: (code: string) => void;
  onClose: () => void;
}

function createBlankQuestion(idx: number): CustomQuizQuestion {
  return {
    id: `cq_${Date.now().toString(36)}_${idx}`,
    prompt: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    difficulty: 1,
    explanation: '',
  };
}

export const CustomQuizModal: React.FC<CustomQuizModalProps> = ({
  profile,
  isSignedIn,
  isOnline,
  onPlayCustomQuiz,
  onChallengeFromCustomQuiz,
  onChallengeFromCategory,
  onAcceptChallenge,
  onJoinChallengeCode,
  onClose,
}) => {
  const [tab, setTab] = useState<'quizzes' | 'challenges'>('quizzes');
  const [quizzes, setQuizzes] = useState<CustomQuiz[]>([]);
  const [challenges, setChallenges] = useState<SharedChallenge[]>([]);
  const [loading, setLoading] = useState(true);

  // Builder state
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [isBuilding, setIsBuilding] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CategoryId>('custom');
  const [questions, setQuestions] = useState<CustomQuizQuestion[]>([
    createBlankQuestion(1),
    createBlankQuestion(2),
    createBlankQuestion(3),
  ]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Quick challenge state
  const [challengeCategory, setChallengeCategory] = useState<CategoryId>('mixed');
  const [codeInput, setCodeInput] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [qList, cList] = await Promise.all([
        fetchCustomQuizzes(isSignedIn),
        fetchRecentChallenges(isSignedIn),
      ]);
      setQuizzes(qList);
      setChallenges(cList);
    } finally {
      setLoading(false);
    }
  }, [isSignedIn]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const startNewQuiz = () => {
    setEditingQuizId(null);
    setTitle('');
    setCategory('custom');
    setQuestions([createBlankQuestion(1), createBlankQuestion(2), createBlankQuestion(3)]);
    setFormError('');
    setIsBuilding(true);
  };

  const startEditQuiz = (quiz: CustomQuiz) => {
    setEditingQuizId(quiz.quizId);
    setTitle(quiz.title);
    setCategory(quiz.category);
    setQuestions(
      quiz.questions.map((q) => ({
        ...q,
        options: [...q.options] as [string, string, string, string],
      }))
    );
    setFormError('');
    setIsBuilding(true);
  };

  const updateQuestionField = (
    idx: number,
    patch: Partial<CustomQuizQuestion>
  ) => {
    setQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, ...patch } : q))
    );
  };

  const updateOption = (qIdx: number, optIdx: number, val: string) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOpts = [...q.options] as [string, string, string, string];
        nextOpts[optIdx] = val;
        return { ...q, options: nextOpts };
      })
    );
  };

  const handleSaveQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (title.trim().length < 3) {
      setFormError('Quiz title must be at least 3 characters.');
      return;
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (q.prompt.trim().length < 3) {
        setFormError(`Question ${i + 1} needs a prompt (at least 3 characters).`);
        return;
      }
      if (q.options.some((o) => o.trim().length === 0)) {
        setFormError(`Question ${i + 1} must have all 4 answer options filled in.`);
        return;
      }
    }

    setSaving(true);
    try {
      await saveCustomQuizOfflineFirst(auth.currentUser, profile, {
        quizId: editingQuizId || undefined,
        title: title.trim(),
        category,
        questions,
      });
      setIsBuilding(false);
      await loadAll();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save custom quiz.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteQuiz = async (quizId: string) => {
    await deleteCustomQuizOfflineFirst(auth.currentUser, quizId);
    await loadAll();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 sm:p-6">
      <div className="bg-[#151C2C] border border-slate-800 rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-pop">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-slate-50 flex items-center gap-2">
              <FilePlus2 className="w-5 h-5 text-amber-400" />
              Custom Quizzes & Friend Challenges
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Build your own trivia packs, play offline or online, and challenge friends head-to-head.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close custom quizzes"
            className="w-9 h-9 rounded-lg bg-[#0C111D] border border-slate-800 hover:border-slate-700 flex items-center justify-center text-slate-400 hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 pt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#0C111D] border border-slate-800 rounded-xl">
            <button
              onClick={() => {
                setTab('quizzes');
                setIsBuilding(false);
              }}
              className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                tab === 'quizzes'
                  ? 'bg-[#1E293B] text-amber-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Custom Quizzes ({quizzes.length})
            </button>
            <button
              onClick={() => {
                setTab('challenges');
                setIsBuilding(false);
              }}
              className={`px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                tab === 'challenges'
                  ? 'bg-[#1E293B] text-amber-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Friend Challenges
            </button>
          </div>

          {tab === 'quizzes' && !isBuilding && (
            <button
              onClick={startNewQuiz}
              className="flex items-center gap-1.5 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Create Custom Quiz
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {tab === 'quizzes' && isBuilding ? (
            <form onSubmit={handleSaveQuiz} className="space-y-5">
              {formError && (
                <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#0C111D] border border-slate-800 rounded-xl p-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-400 mb-1">Quiz Title</label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={60}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Space Exploration Trivia"
                    className="w-full bg-[#151C2C] border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Topic Realm</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CategoryId)}
                    className="w-full bg-[#151C2C] border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    <option value="custom">Custom Topic</option>
                    {CATEGORIES.filter((c) => c.id !== 'daily').map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Question Editors */}
              <div className="space-y-4">
                {questions.map((q, qIdx) => (
                  <div
                    key={q.id}
                    className="bg-[#0C111D] border border-slate-800 rounded-xl p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-amber-400">
                        Question {qIdx + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        <select
                          value={q.difficulty}
                          onChange={(e) =>
                            updateQuestionField(qIdx, {
                              difficulty: Number(e.target.value) as 1 | 2 | 3,
                            })
                          }
                          className="bg-[#151C2C] border border-slate-700 rounded-md px-2 py-1 text-xs text-slate-200"
                        >
                          <option value={1}>Initiate</option>
                          <option value={2}>Adept</option>
                          <option value={3}>Master</option>
                        </select>
                        {questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setQuestions((prev) => prev.filter((_, i) => i !== qIdx))
                            }
                            aria-label={`Remove question ${qIdx + 1}`}
                            className="p-1.5 text-slate-400 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <input
                      type="text"
                      required
                      maxLength={240}
                      value={q.prompt}
                      onChange={(e) => updateQuestionField(qIdx, { prompt: e.target.value })}
                      placeholder="Write your question prompt..."
                      className="w-full bg-[#151C2C] border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {q.options.map((opt, optIdx) => {
                        const isCorrect = q.correctIndex === optIdx;
                        return (
                          <div key={optIdx} className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateQuestionField(qIdx, {
                                  correctIndex: optIdx as 0 | 1 | 2 | 3,
                                })
                              }
                              title="Mark as correct answer"
                              className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                                isCorrect
                                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                                  : 'bg-[#151C2C] border-slate-700 text-slate-500 hover:text-slate-300'
                              }`}
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <input
                              type="text"
                              required
                              maxLength={120}
                              value={opt}
                              onChange={(e) => updateOption(qIdx, optIdx, e.target.value)}
                              placeholder={`Option ${optIdx + 1}${isCorrect ? ' (Correct)' : ''}`}
                              className={`flex-1 bg-[#151C2C] border rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none ${
                                isCorrect
                                  ? 'border-emerald-500/60'
                                  : 'border-slate-700 focus:border-amber-500'
                              }`}
                            />
                          </div>
                        );
                      })}
                    </div>

                    <input
                      type="text"
                      maxLength={240}
                      value={q.explanation}
                      onChange={(e) =>
                        updateQuestionField(qIdx, { explanation: e.target.value })
                      }
                      placeholder="Optional explanation shown after answering..."
                      className="w-full bg-[#151C2C] border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  disabled={questions.length >= 15}
                  onClick={() =>
                    setQuestions((prev) => [...prev, createBlankQuestion(prev.length + 1)])
                  }
                  className="flex items-center gap-1.5 px-4 py-2 bg-[#0C111D] hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-xs font-semibold text-slate-200 rounded-lg"
                >
                  <Plus className="w-4 h-4 text-amber-400" />
                  Add Question ({questions.length}/15)
                </button>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsBuilding(false)}
                    className="px-4 py-2 bg-[#0C111D] hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-300 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg"
                  >
                    {saving ? 'Saving...' : 'Save Quiz Pack'}
                  </button>
                </div>
              </div>
            </form>
          ) : tab === 'quizzes' ? (
            loading ? (
              <div className="py-12 text-center text-sm text-slate-400">
                Loading custom quizzes...
              </div>
            ) : quizzes.length === 0 ? (
              <div className="bg-[#0C111D] border border-slate-800 rounded-xl p-8 text-center space-y-3">
                <p className="text-sm text-slate-300">
                  No custom quizzes yet. Create your first trivia pack to play solo or challenge friends!
                </p>
                <button
                  onClick={startNewQuiz}
                  className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-lg"
                >
                  Create Your First Quiz
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {quizzes.map((quiz) => {
                  const isOwner =
                    quiz.creatorUid === profile.uid || quiz.creatorUid === 'offline_player';
                  const catLabel =
                    quiz.category === 'custom'
                      ? 'Custom Topic'
                      : CATEGORIES.find((c) => c.id === quiz.category)?.name || quiz.category;

                  return (
                    <div
                      key={quiz.quizId}
                      className="bg-[#0C111D] border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-bold text-slate-100 leading-snug">
                            {quiz.title}
                          </h3>
                          {isOwner && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={() => startEditQuiz(quiz)}
                                aria-label="Edit custom quiz"
                                className="p-1.5 rounded-md text-slate-400 hover:text-amber-400 hover:bg-slate-800"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteQuiz(quiz.quizId)}
                                aria-label="Delete custom quiz"
                                className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="text-xs text-slate-400">
                          {catLabel} · {quiz.questionCount} questions · By {quiz.creatorName}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono-num">
                          {quiz.plays} plays {quiz.isLocalOnly ? '· Queued for sync' : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            onPlayCustomQuiz(quiz);
                            onClose();
                          }}
                          className="flex-1 py-2 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-lg flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          Play Now
                        </button>
                        <button
                          onClick={() => onChallengeFromCustomQuiz(quiz)}
                          className="py-2 px-3 bg-[#151C2C] hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-xs rounded-lg flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          <Share2 className="w-3.5 h-3.5 text-sky-400" />
                          Challenge Friend
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            /* Friend Challenges Tab */
            <div className="space-y-5">
              {/* Instant Challenge Generator */}
              <div className="bg-[#0C111D] border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    Send an Open Realm Challenge
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Generate a shared match seed link for any realm and dare friends to top your score.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={challengeCategory}
                    onChange={(e) => setChallengeCategory(e.target.value as CategoryId)}
                    className="bg-[#151C2C] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => onChallengeFromCategory(challengeCategory)}
                    className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-lg flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    Create Link
                  </button>
                </div>
              </div>

              {/* Join by Code */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (codeInput.trim()) {
                    onJoinChallengeCode(codeInput.trim());
                    setCodeInput('');
                    onClose();
                  }
                }}
                className="bg-[#0C111D] border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="text-xs text-slate-300">
                  Have a Challenge Code from a friend? Paste it to launch their exact quiz seed.
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    placeholder="ch_..."
                    className="bg-[#151C2C] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-500 w-44"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 bg-[#1E293B] hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-100 rounded-lg"
                  >
                    Accept
                  </button>
                </div>
              </form>

              {/* Recent Challenges Feed */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold text-slate-200">Recent Friend Challenges</h3>
                {!isSignedIn || !isOnline ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    Sign in online to browse active friend challenges from the cloud.
                  </div>
                ) : challenges.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    No active challenges published yet. Create one above!
                  </div>
                ) : (
                  challenges.map((ch) => {
                    const label =
                      ch.customQuizTitle ||
                      CATEGORIES.find((c) => c.id === ch.category)?.name ||
                      ch.category;
                    return (
                      <div
                        key={ch.challengeId}
                        className="bg-[#0C111D] border border-slate-800 rounded-xl p-3.5 flex items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <PlayerAvatar skinId={ch.creatorSkinId} size="sm" />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-100 truncate">
                              {ch.creatorName} · {label}
                            </div>
                            <div className="text-xs text-slate-400 font-mono-num">
                              Target: {ch.creatorScore.toLocaleString()} pts · {ch.attempts} attempts
                              {ch.bestChallengerName
                                ? ` · Best: ${ch.bestChallengerName} (${ch.bestChallengerScore.toLocaleString()})`
                                : ''}
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            onAcceptChallenge(ch);
                            onClose();
                          }}
                          className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-lg whitespace-nowrap shrink-0"
                        >
                          Accept
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export function createCategoryChallengePayload(category: CategoryId) {
  return {
    category,
    seed: createRandomSeed(),
    score: 0,
  };
}

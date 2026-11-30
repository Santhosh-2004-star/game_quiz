import React, { useCallback, useEffect, useState } from 'react';
import { CloudOff, Plus, Shield, Trophy, Users, X } from 'lucide-react';
import { CURRENT_SEASON, GUILD_EMBLEMS } from '../data/catalog';
import {
  createGuild,
  fetchGuildMembers,
  fetchGuilds,
  joinGuild,
  leaveGuild,
} from '../services/syncEngine';
import { auth } from '../firebase';
import { Guild, GuildMember, PlayerProfile } from '../types/game';
import { GuildEmblemIcon, PlayerAvatar } from './PlayerAvatar';

interface GuildsModalProps {
  profile: PlayerProfile;
  isSignedIn: boolean;
  isOnline: boolean;
  onProfileChange: (next: PlayerProfile) => void;
  onSignIn: () => void;
  onClose: () => void;
}

export const GuildsModal: React.FC<GuildsModalProps> = ({
  profile,
  isSignedIn,
  isOnline,
  onProfileChange,
  onSignIn,
  onClose,
}) => {
  const [guilds, setGuilds] = useState<Guild[]>([]);
  const [members, setMembers] = useState<GuildMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [motto, setMotto] = useState('');
  const [emblemId, setEmblemId] = useState(GUILD_EMBLEMS[0].id);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchGuilds(isSignedIn);
      setGuilds(list);
      if (profile.guildId && isSignedIn && isOnline) {
        const roster = await fetchGuildMembers(profile.guildId);
        setMembers(roster);
      } else {
        setMembers([]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load guilds.');
    } finally {
      setLoading(false);
    }
  }, [isSignedIn, isOnline, profile.guildId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeGuild = guilds.find((g) => g.guildId === profile.guildId) || null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    setErrorMsg('');
    if (name.trim().length < 3) {
      setErrorMsg('Guild name must be at least 3 characters.');
      return;
    }
    const cleanTag = tag.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleanTag.length < 2 || cleanTag.length > 5) {
      setErrorMsg('Guild tag must be 2–5 alphanumeric characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createGuild(auth.currentUser, profile, {
        name,
        tag: cleanTag,
        motto: motto || 'Seek knowledge together.',
        emblemId,
      });
      onProfileChange(res.updatedProfile);
      setCreating(false);
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create guild.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoin = async (guild: Guild) => {
    if (!auth.currentUser) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const next = await joinGuild(auth.currentUser, profile, guild);
      onProfileChange(next);
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not join guild.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLeave = async (guild: Guild) => {
    if (!auth.currentUser) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const next = await leaveGuild(auth.currentUser, profile, guild);
      onProfileChange(next);
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not leave guild.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 sm:p-6">
      <div className="bg-[#151C2C] border border-slate-800 rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden animate-pop">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-slate-50 flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-400" />
              Guilds & Team Challenges
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Collaborate on {CURRENT_SEASON.guildChallengeTitle} and climb the Guild Rankings.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close guilds"
            className="w-9 h-9 rounded-lg bg-[#0C111D] border border-slate-800 hover:border-slate-700 flex items-center justify-center text-slate-400 hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {!isSignedIn || !isOnline ? (
            <div className="bg-[#0C111D] border border-slate-800 rounded-xl p-6 text-center space-y-4">
              <CloudOff className="w-8 h-8 text-amber-400 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-slate-100">
                  {!isOnline ? 'Guilds Require Connectivity' : 'Sign In to Join a Guild'}
                </h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  {!isOnline
                    ? 'You can keep playing matches offline—your points will contribute to your guild automatically once you reconnect.'
                    : 'Sign in with Google to create or join a guild, contribute to team challenges, and appear on the guild leaderboard.'}
                </p>
              </div>
              {isOnline && !isSignedIn && (
                <button
                  onClick={onSignIn}
                  className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-lg"
                >
                  Sign In with Google
                </button>
              )}
            </div>
          ) : (
            <>
              {errorMsg && (
                <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
                  {errorMsg}
                </div>
              )}

              {/* Active Guild & Team Challenge Card */}
              {activeGuild ? (
                <div className="bg-[#0C111D] border border-emerald-500/40 rounded-xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <GuildEmblemIcon emblemId={activeGuild.emblemId} size="lg" />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-bold text-slate-50">
                            {activeGuild.name}
                          </span>
                          <span className="font-mono-num text-xs text-amber-400">
                            [{activeGuild.tag}]
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">{activeGuild.motto}</p>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="font-mono-num text-lg font-bold text-emerald-400">
                        {activeGuild.totalPoints.toLocaleString()} pts
                      </div>
                      <div className="text-xs text-slate-400">
                        {activeGuild.memberCount} / 50 members
                      </div>
                    </div>
                  </div>

                  {/* Active Team Challenge Progress */}
                  <div className="bg-[#151C2C] border border-slate-800 rounded-xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-100 flex items-center gap-1.5">
                        <Trophy className="w-3.5 h-3.5 text-amber-400" />
                        Team Challenge: {CURRENT_SEASON.guildChallengeTitle}
                      </span>
                      <span className="font-mono-num text-amber-400">
                        Tier {activeGuild.challengeCompletedCount + 1} ·{' '}
                        {activeGuild.challengeProgress.toLocaleString()} /{' '}
                        {CURRENT_SEASON.guildChallengeTarget.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-2.5 bg-[#0C111D] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-transform duration-300"
                        style={{
                          transform: `scaleX(${Math.min(
                            1,
                            activeGuild.challengeProgress / CURRENT_SEASON.guildChallengeTarget
                          )})`,
                          transformOrigin: 'left center',
                        }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Every match completed by guild members adds points toward the collective milestone.
                    </p>
                  </div>

                  {/* Guild Roster */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-slate-300">Member Roster</h4>
                      {activeGuild.leaderUid !== profile.uid && (
                        <button
                          onClick={() => handleLeave(activeGuild)}
                          disabled={submitting}
                          className="text-xs text-rose-400 hover:text-rose-300"
                        >
                          Leave Guild
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {members.map((m) => (
                        <div
                          key={m.uid}
                          className="flex items-center justify-between gap-2 bg-[#151C2C] border border-slate-800 rounded-lg px-3 py-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <PlayerAvatar skinId={m.skinId} size="sm" />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-100 truncate">
                                {m.displayName}
                              </div>
                              <div className="text-[11px] text-slate-400 capitalize">{m.role}</div>
                            </div>
                          </div>
                          <span className="font-mono-num text-xs text-emerald-400 shrink-0">
                            {m.contributedPoints.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-4 bg-[#0C111D] border border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-300">
                    You are not currently in a guild. Join an existing guild below or found your own.
                  </div>
                  <button
                    onClick={() => setCreating((v) => !v)}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-lg whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {creating ? 'Cancel' : 'Create Guild'}
                  </button>
                </div>
              )}

              {/* Create Guild Form */}
              {creating && !activeGuild && (
                <form
                  onSubmit={handleCreate}
                  className="bg-[#0C111D] border border-amber-500/40 rounded-xl p-4 space-y-4"
                >
                  <h3 className="text-sm font-semibold text-slate-100">Found a New Guild</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-slate-400 mb-1">Guild Name</label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        maxLength={32}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Astrolabe Vanguard"
                        className="w-full bg-[#151C2C] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Tag (2–5 chars)</label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={5}
                        value={tag}
                        onChange={(e) => setTag(e.target.value.toUpperCase())}
                        placeholder="ASTRO"
                        className="w-full bg-[#151C2C] border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-slate-100 uppercase focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Motto</label>
                    <input
                      type="text"
                      maxLength={100}
                      value={motto}
                      onChange={(e) => setMotto(e.target.value)}
                      placeholder="Seek truth across every realm."
                      className="w-full bg-[#151C2C] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      {GUILD_EMBLEMS.map((e) => (
                        <button
                          key={e.id}
                          type="button"
                          onClick={() => setEmblemId(e.id)}
                          className={`p-1 rounded-lg border transition-colors ${
                            emblemId === e.id
                              ? 'border-amber-500 bg-[#1E293B]'
                              : 'border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <GuildEmblemIcon emblemId={e.id} size="sm" />
                        </button>
                      ))}
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded-lg"
                    >
                      {submitting ? 'Creating...' : 'Confirm Guild'}
                    </button>
                  </div>
                </form>
              )}

              {/* Guild Directory & Standings */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-amber-400" />
                  Guild Standings
                </h3>
                {loading ? (
                  <div className="py-8 text-center text-xs text-slate-400">Loading guilds...</div>
                ) : guilds.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    No guilds founded yet. Be the first to create a guild!
                  </div>
                ) : (
                  guilds.map((g, idx) => {
                    const isMember = g.guildId === profile.guildId;
                    return (
                      <div
                        key={g.guildId}
                        className="bg-[#0C111D] border border-slate-800 rounded-xl p-3.5 flex items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono-num text-xs font-bold text-slate-500 w-5 text-center">
                            #{idx + 1}
                          </span>
                          <GuildEmblemIcon emblemId={g.emblemId} size="md" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-100 truncate">
                              <span className="truncate">{g.name}</span>
                              <span className="font-mono-num text-xs text-amber-400">
                                [{g.tag}]
                              </span>
                            </div>
                            <div className="text-xs text-slate-400 truncate">
                              {g.memberCount} members · {g.challengeCompletedCount} challenges cleared
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono-num text-sm font-bold text-emerald-400">
                            {g.totalPoints.toLocaleString()}
                          </span>
                          {!profile.guildId && (
                            <button
                              onClick={() => handleJoin(g)}
                              disabled={submitting || g.memberCount >= 50}
                              className="px-3 py-1.5 bg-[#151C2C] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-100 rounded-lg"
                            >
                              Join
                            </button>
                          )}
                          {isMember && (
                            <span className="text-xs font-semibold text-emerald-400">Joined</span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

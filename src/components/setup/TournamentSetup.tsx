import { useState, useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { useTournamentStore } from '../../store/tournamentStore';
import { ChevronLeft, ChevronRight, Plus, X, Check } from 'lucide-react';
import type { Gender, TournamentFormat, ScoringMode, MexicanoPairingRule } from '../../types';

const AVATAR_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899',
  '#14b8a6', '#f59e0b', '#84cc16', '#6366f1',
];

const FORMAT_OPTIONS: { id: TournamentFormat; label: string; desc: string }[] = [
  { id: 'americano', label: 'Americano', desc: 'Pre-generated schedule, rotating partners' },
  { id: 'mexicano', label: 'Mexicano', desc: 'Dynamic matchmaking by standings' },
  { id: 'mixed', label: 'Mixed', desc: 'Balanced male/female teams' },
  { id: 'team', label: 'Team', desc: 'Fixed pairs, round-robin' },
];

interface PlayerEntry {
  id: string;
  name: string;
  gender?: Gender;
  avatarColor: string;
}

interface SetupState {
  name: string;
  format: TournamentFormat;
  courtsCount: number;
  totalRounds: number;
  mexicanoPairingRule: MexicanoPairingRule;
  players: PlayerEntry[];
  scoringMode: ScoringMode;
  targetPoints: number;
  roundDurationSec: number;
}

function Stepper({
  value,
  min,
  max,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center gap-4">
      <button
        onClick={() => onChange(Math.max(min, value - 1))}
        className="w-12 h-12 rounded-xl bg-slate-700 flex items-center justify-center text-white text-2xl active:bg-slate-600 select-none"
      >
        −
      </button>
      <span className="text-2xl font-bold w-10 text-center">{value}</span>
      <button
        onClick={() => onChange(Math.min(max, value + 1))}
        className="w-12 h-12 rounded-xl bg-slate-700 flex items-center justify-center text-white text-2xl active:bg-slate-600 select-none"
      >
        +
      </button>
    </div>
  );
}

export function TournamentSetup({
  onStart,
  onCancel,
}: {
  onStart: () => void;
  onCancel: () => void;
}) {
  const [step, setStep] = useState(0);
  const { createTournament, startTournament, setActiveTournament } = useTournamentStore();
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const [state, setState] = useState<SetupState>({
    name: '',
    format: 'americano',
    courtsCount: 1,
    totalRounds: 7,
    mexicanoPairingRule: 'balanced',
    players: Array.from({ length: 4 }, (_, i) => ({
      id: crypto.randomUUID(),
      name: '',
      avatarColor: AVATAR_COLORS[i],
    })),
    scoringMode: 'points',
    targetPoints: 21,
    roundDurationSec: 720,
  });

  const addPlayer = () => {
    const color = AVATAR_COLORS[state.players.length % AVATAR_COLORS.length];
    setState(s => ({
      ...s,
      players: [...s.players, { id: crypto.randomUUID(), name: '', avatarColor: color }],
    }));
    setTimeout(() => inputRefs.current[state.players.length]?.focus(), 50);
  };

  const removePlayer = (id: string) => {
    setState(s => ({ ...s, players: s.players.filter(p => p.id !== id) }));
  };

  const handlePlayerKey = (e: KeyboardEvent<HTMLInputElement>, idx: number) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (idx === state.players.length - 1) addPlayer();
      else inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleStart = () => {
    const validPlayers = state.players
      .filter(p => p.name.trim())
      .map(p => ({ ...p, name: p.name.trim(), groupIds: [] }));
    const id = createTournament({
      name: state.name.trim() || 'Tournament',
      date: new Date().toISOString(),
      format: state.format,
      scoringMode: state.scoringMode,
      targetPoints: state.targetPoints,
      roundDurationSec: state.roundDurationSec,
      courtsCount: state.courtsCount,
      mexicanoPairingRule: state.mexicanoPairingRule,
      totalRounds: state.totalRounds,
      players: validPlayers,
    });
    startTournament(id);
    setActiveTournament(id);
    onStart();
  };

  const validPlayers = state.players.filter(p => p.name.trim());
  const isMixed = state.format === 'mixed';
  const maleCount = validPlayers.filter(p => p.gender === 'M').length;
  const femaleCount = validPlayers.filter(p => p.gender === 'F').length;
  const unsetCount = validPlayers.length - maleCount - femaleCount;
  const mixedReady = unsetCount === 0 && maleCount >= 2 && femaleCount >= 2;
  const mixedCourts = Math.floor(Math.min(maleCount, femaleCount) / 2);

  const setGender = (id: string, gender: Gender) => {
    setState(s => ({
      ...s,
      players: s.players.map(p => (p.id === id ? { ...p, gender } : p)),
    }));
  };

  const canNext = () => {
    if (step === 0) return state.name.trim().length > 0;
    if (step === 1) return validPlayers.length >= 4 && (!isMixed || mixedReady);
    return true;
  };

  const steps = ['Setup', 'Players', 'Scoring', 'Review'];

  return (
    <div className="p-4 flex flex-col min-h-screen">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6 pt-2">
        <button
          onClick={step === 0 ? onCancel : () => setStep(s => s - 1)}
          className="p-2.5 rounded-xl bg-slate-800"
        >
          <ChevronLeft size={20} />
        </button>
        <div className="flex-1">
          <div className="flex gap-1 mb-1">
            {steps.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  i <= step ? 'bg-sky-500' : 'bg-slate-700'
                }`}
              />
            ))}
          </div>
          <p className="text-sm text-slate-400">
            Step {step + 1} of {steps.length}: {steps[step]}
          </p>
        </div>
      </div>

      {/* Step 0: Basic Setup */}
      {step === 0 && (
        <div className="space-y-6 flex-1">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Tournament Name
            </label>
            <input
              autoFocus
              value={state.name}
              onChange={e => setState(s => ({ ...s, name: e.target.value }))}
              onKeyDown={e => e.key === 'Enter' && canNext() && setStep(1)}
              placeholder="Sunday Americano"
              className="w-full bg-slate-800 rounded-xl px-4 py-3.5 text-white placeholder-slate-500 text-lg outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Format</label>
            <div className="grid grid-cols-2 gap-2">
              {FORMAT_OPTIONS.map(opt => (
                <button
                  key={opt.id}
                  onClick={() => setState(s => ({ ...s, format: opt.id }))}
                  className={`p-3.5 rounded-xl text-left border-2 transition-colors ${
                    state.format === opt.id
                      ? 'border-sky-500 bg-sky-500/10'
                      : 'border-slate-700 bg-slate-800'
                  }`}
                >
                  <div className="font-semibold text-white">{opt.label}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-between items-center bg-slate-800 rounded-xl p-4">
            <div>
              <div className="font-medium text-white">Courts</div>
              <div className="text-sm text-slate-400">Number of courts</div>
            </div>
            <Stepper
              value={state.courtsCount}
              min={1}
              max={10}
              onChange={v => setState(s => ({ ...s, courtsCount: v }))}
            />
          </div>

          <div className="flex justify-between items-center bg-slate-800 rounded-xl p-4">
            <div>
              <div className="font-medium text-white">Rounds</div>
              <div className="text-sm text-slate-400">Total rounds to play</div>
            </div>
            <Stepper
              value={state.totalRounds}
              min={1}
              max={20}
              onChange={v => setState(s => ({ ...s, totalRounds: v }))}
            />
          </div>

          {state.format === 'mexicano' && (
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Pairing Rule
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['balanced', 'competitive'] as MexicanoPairingRule[]).map(r => (
                  <button
                    key={r}
                    onClick={() => setState(s => ({ ...s, mexicanoPairingRule: r }))}
                    className={`p-3.5 rounded-xl border-2 transition-colors ${
                      state.mexicanoPairingRule === r
                        ? 'border-sky-500 bg-sky-500/10'
                        : 'border-slate-700 bg-slate-800'
                    }`}
                  >
                    <div className="font-medium text-white capitalize">{r}</div>
                    <div className="text-xs text-slate-400">
                      {r === 'balanced' ? '#1+#4 vs #2+#3' : '#1+#3 vs #2+#4'}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Step 1: Players */}
      {step === 1 && (
        <div className="flex-1 space-y-3">
          <p className="text-slate-400 text-sm">
            Add at least 4 players. Press Enter to add quickly.
            {isMixed && ' Mark each player as male (M) or female (F).'}
          </p>
          <div className="space-y-2">
            {state.players.map((player, idx) => (
              <div key={player.id} className="flex items-center gap-2">
                <div
                  className="w-9 h-9 rounded-full shrink-0 border-2 border-slate-700"
                  style={{ backgroundColor: player.avatarColor }}
                />
                <input
                  ref={el => {
                    inputRefs.current[idx] = el;
                  }}
                  value={player.name}
                  onChange={e =>
                    setState(s => ({
                      ...s,
                      players: s.players.map((p, i) =>
                        i === idx ? { ...p, name: e.target.value } : p
                      ),
                    }))
                  }
                  onKeyDown={e => handlePlayerKey(e, idx)}
                  placeholder={`Player ${idx + 1}`}
                  className="flex-1 min-w-0 bg-slate-800 rounded-xl px-4 py-3 text-white placeholder-slate-500 outline-none focus:ring-2 focus:ring-sky-500"
                />
                {isMixed && (
                  <div className="flex gap-1 shrink-0">
                    {(['M', 'F'] as Gender[]).map(g => (
                      <button
                        key={g}
                        type="button"
                        aria-label={`${player.name.trim() || `Player ${idx + 1}`}: ${g === 'M' ? 'male' : 'female'}`}
                        aria-pressed={player.gender === g}
                        onClick={() => setGender(player.id, g)}
                        className={`w-10 h-12 rounded-xl font-bold transition-colors ${
                          player.gender !== g
                            ? 'bg-slate-800 text-slate-400'
                            : g === 'M'
                              ? 'bg-sky-500 text-white'
                              : 'bg-pink-500 text-white'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                )}
                {state.players.length > 4 && (
                  <button
                    onClick={() => removePlayer(player.id)}
                    className="p-2 text-slate-500 hover:text-red-400 transition-colors"
                  >
                    <X size={18} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <button
            onClick={addPlayer}
            className="w-full py-3.5 border-2 border-dashed border-slate-600 rounded-xl text-slate-400 flex items-center justify-center gap-2 hover:border-sky-500 hover:text-sky-400 transition-colors"
          >
            <Plus size={18} /> Add Player
          </button>
          <p className="text-xs text-slate-500 text-center">
            {validPlayers.length} player{validPlayers.length !== 1 ? 's' : ''} added
            {validPlayers.length < 4 ? ` (need ${4 - validPlayers.length} more)` : ''}
          </p>
          {isMixed && (
            <p className="text-xs text-slate-500 text-center">
              {maleCount} male, {femaleCount} female
              {unsetCount > 0 && `, ${unsetCount} not set`}
              {(maleCount < 2 || femaleCount < 2) && ' (need at least 2 of each)'}
              {mixedReady &&
                mixedCourts < state.courtsCount &&
                `. Only enough for ${mixedCourts} of ${state.courtsCount} courts`}
            </p>
          )}
        </div>
      )}

      {/* Step 2: Scoring */}
      {step === 2 && (
        <div className="flex-1 space-y-6">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-3">
              Scoring Mode
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['points', 'timed'] as ScoringMode[]).map(mode => (
                <button
                  key={mode}
                  onClick={() => setState(s => ({ ...s, scoringMode: mode }))}
                  className={`p-4 rounded-xl border-2 transition-colors ${
                    state.scoringMode === mode
                      ? 'border-sky-500 bg-sky-500/10'
                      : 'border-slate-700 bg-slate-800'
                  }`}
                >
                  <div className="font-semibold text-white">
                    {mode === 'points' ? 'Point Based' : 'Timed'}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {mode === 'points'
                      ? 'First to target wins'
                      : 'Play for fixed duration'}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {state.scoringMode === 'points' && (
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-3">
                Target Points
              </label>
              <div className="grid grid-cols-4 gap-2 mb-3">
                {[16, 21, 24, 32].map(pts => (
                  <button
                    key={pts}
                    onClick={() => setState(s => ({ ...s, targetPoints: pts }))}
                    className={`py-3.5 rounded-xl font-bold text-lg transition-colors ${
                      state.targetPoints === pts
                        ? 'bg-sky-500 text-white'
                        : 'bg-slate-800 text-slate-300 active:bg-slate-700'
                    }`}
                  >
                    {pts}
                  </button>
                ))}
              </div>
              <input
                type="number"
                value={state.targetPoints}
                onChange={e =>
                  setState(s => ({
                    ...s,
                    targetPoints: Math.max(1, Math.min(99, parseInt(e.target.value) || 21)),
                  }))
                }
                className="w-full bg-slate-800 rounded-xl px-4 py-3 text-white text-center text-xl outline-none focus:ring-2 focus:ring-sky-500"
                min={1}
                max={99}
              />
            </div>
          )}

          {state.scoringMode === 'timed' && (
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-3">
                Round Duration
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[600, 720, 900].map(secs => (
                  <button
                    key={secs}
                    onClick={() => setState(s => ({ ...s, roundDurationSec: secs }))}
                    className={`py-3.5 rounded-xl font-bold transition-colors ${
                      state.roundDurationSec === secs
                        ? 'bg-sky-500 text-white'
                        : 'bg-slate-800 text-slate-300 active:bg-slate-700'
                    }`}
                  >
                    {secs / 60} min
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Step 3: Review */}
      {step === 3 && (
        <div className="flex-1 space-y-4">
          <div className="bg-slate-800 rounded-2xl p-4 space-y-3 divide-y divide-slate-700">
            {[
              ['Name', state.name || 'Tournament'],
              ['Format', state.format.charAt(0).toUpperCase() + state.format.slice(1)],
              ['Courts', String(state.courtsCount)],
              ['Rounds', String(state.totalRounds)],
              [
                'Scoring',
                state.scoringMode === 'points'
                  ? `${state.targetPoints} points`
                  : `${state.roundDurationSec / 60} min`,
              ],
              [
                'Players',
                isMixed
                  ? `${validPlayers.length} (${maleCount} male, ${femaleCount} female)`
                  : String(validPlayers.length),
              ],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between pt-3 first:pt-0">
                <span className="text-slate-400">{label}</span>
                <span className="font-medium text-white">{value}</span>
              </div>
            ))}
          </div>

          <div className="bg-slate-800 rounded-2xl p-4">
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
              Players
            </div>
            <div className="flex flex-wrap gap-2">
              {validPlayers.map(p => (
                <div
                  key={p.id}
                  className="flex items-center gap-2 bg-slate-700 rounded-full px-3 py-1.5"
                >
                  <div
                    className="w-4 h-4 rounded-full"
                    style={{ backgroundColor: p.avatarColor }}
                  />
                  <span className="text-sm font-medium text-white">{p.name}</span>
                  {isMixed && <span className="text-xs text-slate-400">{p.gender}</span>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Nav Buttons */}
      <div className="mt-6 pb-2">
        {step < steps.length - 1 ? (
          <button
            onClick={() => setStep(s => s + 1)}
            disabled={!canNext()}
            className="w-full bg-sky-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-bold py-4 rounded-2xl flex items-center justify-center gap-2 text-lg transition-colors"
          >
            Next <ChevronRight size={20} />
          </button>
        ) : (
          <button
            onClick={handleStart}
            className="w-full bg-lime-500 hover:bg-lime-400 active:bg-lime-600 text-white font-bold py-4 rounded-2xl flex items-center justify-center gap-2 text-lg transition-colors shadow-lg shadow-lime-500/25"
          >
            <Check size={22} /> Start Tournament
          </button>
        )}
      </div>
    </div>
  );
}

import { useState, useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { useTournamentStore } from '../../store/tournamentStore';
import { ChevronLeft, ChevronRight, Plus, X, Check } from 'lucide-react';
import { SegmentedControl } from '../ui/SegmentedControl';
import type { Gender, TournamentFormat, ScoringMode, MexicanoPairingRule } from '../../types';

const AVATAR_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899',
  '#14b8a6', '#f59e0b', '#84cc16', '#6366f1',
];

interface FormatOption { id: TournamentFormat; label: string; desc: string }
const FORMAT_OPTIONS: FormatOption[] = [
  { id: 'americano', label: 'Americano', desc: 'Pre-generated schedule, rotating partners' },
  { id: 'mexicano',  label: 'Mexicano',  desc: 'Dynamic matchmaking by standings'         },
  { id: 'mixed',     label: 'Mixed',     desc: 'Balanced male / female teams'              },
  { id: 'team',      label: 'Team',      desc: 'Fixed pairs, round-robin'                  },
];

interface PlayerEntry { id: string; name: string; gender?: Gender; avatarColor: string }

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

function Stepper({ value, min, max, onChange }: {
  value: number; min: number; max: number; onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <button
        onClick={() => onChange(Math.max(min, value - 1))}
        className="w-8 h-8 rounded-full bg-ios-blue/15 text-ios-blue font-bold text-lg flex items-center justify-center active:bg-ios-blue/25 transition-colors select-none"
      >
        −
      </button>
      <span className="text-[17px] font-semibold text-ios-l1 w-8 text-center font-tabular">
        {value}
      </span>
      <button
        onClick={() => onChange(Math.min(max, value + 1))}
        className="w-8 h-8 rounded-full bg-ios-blue/15 text-ios-blue font-bold text-lg flex items-center justify-center active:bg-ios-blue/25 transition-colors select-none"
      >
        +
      </button>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-semibold text-ios-l2 uppercase tracking-wider px-4 mb-1.5">
      {children}
    </p>
  );
}

function GroupedCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-4 bg-ios-card rounded-2xl overflow-hidden divide-y divide-ios-sep">
      {children}
    </div>
  );
}

export function TournamentSetup({ onStart, onCancel }: {
  onStart: () => void; onCancel: () => void;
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
      id: crypto.randomUUID(), name: '', avatarColor: AVATAR_COLORS[i],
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

  const removePlayer = (id: string) =>
    setState(s => ({ ...s, players: s.players.filter(p => p.id !== id) }));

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
  const isMixed     = state.format === 'mixed';
  const maleCount   = validPlayers.filter(p => p.gender === 'M').length;
  const femaleCount = validPlayers.filter(p => p.gender === 'F').length;
  const unsetCount  = validPlayers.length - maleCount - femaleCount;
  const mixedReady  = unsetCount === 0 && maleCount >= 2 && femaleCount >= 2;
  const mixedCourts = Math.floor(Math.min(maleCount, femaleCount) / 2);

  const setGender = (id: string, gender: Gender) =>
    setState(s => ({
      ...s,
      players: s.players.map(p => (p.id === id ? { ...p, gender } : p)),
    }));

  const canNext = () => {
    if (step === 0) return state.name.trim().length > 0;
    if (step === 1) return validPlayers.length >= 4 && (!isMixed || mixedReady);
    return true;
  };

  const steps = ['Setup', 'Players', 'Scoring', 'Review'];

  return (
    <div className="flex flex-col min-h-[100dvh]">
      {/* Nav header */}
      <div className="flex items-center px-2 pt-14 pb-2">
        <button
          onClick={step === 0 ? onCancel : () => setStep(s => s - 1)}
          className="flex items-center gap-0.5 text-ios-blue px-2 py-2 active:opacity-60 transition-opacity"
        >
          <ChevronLeft size={20} strokeWidth={2} />
          <span className="text-[17px]">{step === 0 ? 'Cancel' : steps[step - 1]}</span>
        </button>

        {/* Step dots */}
        <div className="flex-1 flex justify-center gap-1.5">
          {steps.map((_, i) => (
            <div
              key={i}
              className={`rounded-full transition-all duration-300 ${
                i === step
                  ? 'w-4 h-1.5 bg-ios-blue'
                  : i < step
                  ? 'w-1.5 h-1.5 bg-ios-blue/40'
                  : 'w-1.5 h-1.5 bg-ios-surface'
              }`}
            />
          ))}
        </div>

        <div className="w-24" /> {/* balance */}
      </div>

      {/* Page title */}
      <div className="px-4 pb-6 pt-2">
        <h1 className="text-[28px] font-bold tracking-tight text-ios-l1">{steps[step]}</h1>
      </div>

      {/* ── Step 0: Basic Setup ── */}
      {step === 0 && (
        <div className="flex-1 space-y-6 pb-8">
          <div>
            <SectionLabel>Tournament Name</SectionLabel>
            <div className="mx-4 bg-ios-card rounded-2xl overflow-hidden">
              <input
                autoFocus
                value={state.name}
                onChange={e => setState(s => ({ ...s, name: e.target.value }))}
                onKeyDown={e => e.key === 'Enter' && canNext() && setStep(1)}
                placeholder="Sunday Americano"
                className="w-full bg-transparent px-4 py-3.5 text-ios-l1 placeholder-ios-l4 text-[17px] outline-none"
              />
            </div>
          </div>

          <div>
            <SectionLabel>Format</SectionLabel>
            <div className="mx-4 bg-ios-card rounded-2xl overflow-hidden divide-y divide-ios-sep">
              {FORMAT_OPTIONS.map(opt => (
                <button
                  key={opt.id}
                  onClick={() => setState(s => ({ ...s, format: opt.id }))}
                  className="w-full flex items-center justify-between px-4 py-3.5 active:bg-white/[0.04] transition-colors text-left"
                >
                  <div>
                    <p className="font-medium text-ios-l1">{opt.label}</p>
                    <p className="text-sm text-ios-l2 mt-0.5">{opt.desc}</p>
                  </div>
                  {state.format === opt.id && (
                    <Check size={18} strokeWidth={2.5} className="text-ios-blue shrink-0" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div>
            <SectionLabel>Configuration</SectionLabel>
            <GroupedCard>
              <div className="flex items-center justify-between px-4 py-3.5">
                <div>
                  <p className="font-medium text-ios-l1">Courts</p>
                  <p className="text-sm text-ios-l2">Playing simultaneously</p>
                </div>
                <Stepper value={state.courtsCount} min={1} max={10} onChange={v => setState(s => ({ ...s, courtsCount: v }))} />
              </div>
              <div className="flex items-center justify-between px-4 py-3.5">
                <div>
                  <p className="font-medium text-ios-l1">Rounds</p>
                  <p className="text-sm text-ios-l2">Total rounds to play</p>
                </div>
                <Stepper value={state.totalRounds} min={1} max={20} onChange={v => setState(s => ({ ...s, totalRounds: v }))} />
              </div>
            </GroupedCard>
          </div>

          {state.format === 'mexicano' && (
            <div>
              <SectionLabel>Pairing Rule</SectionLabel>
              <div className="px-4">
                <SegmentedControl
                  options={[
                    { id: 'balanced',    label: 'Balanced (#1+#4 vs #2+#3)'    },
                    { id: 'competitive', label: 'Competitive (#1+#3 vs #2+#4)' },
                  ]}
                  value={state.mexicanoPairingRule}
                  onChange={v => setState(s => ({ ...s, mexicanoPairingRule: v as MexicanoPairingRule }))}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Step 1: Players ── */}
      {step === 1 && (
        <div className="flex-1 pb-8 space-y-6">
          <div>
            <SectionLabel>
              Players · {validPlayers.length}
              {validPlayers.length < 4 && ` (need ${4 - validPlayers.length} more)`}
            </SectionLabel>
            <div className="mx-4 bg-ios-card rounded-2xl overflow-hidden divide-y divide-ios-sep">
              {state.players.map((player, idx) => (
                <div key={player.id} className="flex items-center gap-3 px-4 py-2.5">
                  <div
                    className="w-8 h-8 rounded-full shrink-0"
                    style={{ backgroundColor: player.avatarColor }}
                  />
                  <input
                    ref={el => { inputRefs.current[idx] = el; }}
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
                    className="flex-1 min-w-0 bg-transparent text-ios-l1 placeholder-ios-l4 text-[17px] outline-none"
                  />
                  {isMixed && (
                    <div className="flex gap-1 shrink-0">
                      {(['M', 'F'] as Gender[]).map(g => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setGender(player.id, g)}
                          className={`w-9 h-9 rounded-full text-sm font-semibold transition-colors ${
                            player.gender === g
                              ? g === 'M'
                                ? 'bg-ios-blue text-white'
                                : 'bg-[#FF2D55] text-white'
                              : 'bg-ios-surface text-ios-l2'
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
                      className="p-1 text-ios-l4 active:text-ios-red transition-colors shrink-0"
                    >
                      <X size={16} strokeWidth={1.75} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={addPlayer}
            className="mx-4 w-[calc(100%-2rem)] flex items-center gap-2 px-4 py-3 bg-ios-card rounded-2xl text-ios-blue active:opacity-60 transition-opacity"
          >
            <Plus size={18} strokeWidth={2} />
            <span className="font-medium text-[17px]">Add Player</span>
          </button>

          {isMixed && (
            <p className="text-xs text-ios-l2 text-center px-4">
              {maleCount} male · {femaleCount} female
              {unsetCount > 0 && ` · ${unsetCount} not set`}
              {(maleCount < 2 || femaleCount < 2) && ' · need at least 2 of each'}
              {mixedReady && mixedCourts < state.courtsCount &&
                ` · enough for ${mixedCourts} of ${state.courtsCount} courts`}
            </p>
          )}
        </div>
      )}

      {/* ── Step 2: Scoring ── */}
      {step === 2 && (
        <div className="flex-1 pb-8 space-y-6">
          <div>
            <SectionLabel>Mode</SectionLabel>
            <div className="px-4">
              <SegmentedControl
                options={[
                  { id: 'points', label: 'Point Based' },
                  { id: 'timed',  label: 'Timed'       },
                ]}
                value={state.scoringMode}
                onChange={v => setState(s => ({ ...s, scoringMode: v as ScoringMode }))}
              />
            </div>
          </div>

          {state.scoringMode === 'points' && (
            <div>
              <SectionLabel>Target Points</SectionLabel>
              <div className="px-4 grid grid-cols-4 gap-2 mb-3">
                {[16, 21, 24, 32].map(pts => (
                  <button
                    key={pts}
                    onClick={() => setState(s => ({ ...s, targetPoints: pts }))}
                    className={`py-3.5 rounded-2xl font-semibold text-[17px] transition-colors font-tabular ${
                      state.targetPoints === pts
                        ? 'bg-ios-blue text-white'
                        : 'bg-ios-card text-ios-l1 active:bg-ios-surface'
                    }`}
                  >
                    {pts}
                  </button>
                ))}
              </div>
              <div className="mx-4 bg-ios-card rounded-2xl overflow-hidden">
                <input
                  type="number"
                  value={state.targetPoints}
                  onChange={e =>
                    setState(s => ({
                      ...s,
                      targetPoints: Math.max(1, Math.min(99, parseInt(e.target.value) || 21)),
                    }))
                  }
                  className="w-full bg-transparent px-4 py-3.5 text-ios-l1 text-center text-[17px] outline-none font-tabular"
                  min={1}
                  max={99}
                />
              </div>
            </div>
          )}

          {state.scoringMode === 'timed' && (
            <div>
              <SectionLabel>Round Duration</SectionLabel>
              <div className="px-4 grid grid-cols-3 gap-2">
                {[600, 720, 900].map(secs => (
                  <button
                    key={secs}
                    onClick={() => setState(s => ({ ...s, roundDurationSec: secs }))}
                    className={`py-3.5 rounded-2xl font-semibold text-[17px] transition-colors ${
                      state.roundDurationSec === secs
                        ? 'bg-ios-blue text-white'
                        : 'bg-ios-card text-ios-l1 active:bg-ios-surface'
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

      {/* ── Step 3: Review ── */}
      {step === 3 && (
        <div className="flex-1 pb-8 space-y-6">
          <div>
            <SectionLabel>Summary</SectionLabel>
            <GroupedCard>
              {[
                ['Name',    state.name || 'Tournament'],
                ['Format',  state.format.charAt(0).toUpperCase() + state.format.slice(1)],
                ['Courts',  String(state.courtsCount)],
                ['Rounds',  String(state.totalRounds)],
                ['Scoring', state.scoringMode === 'points' ? `${state.targetPoints} pts` : `${state.roundDurationSec / 60} min`],
                ['Players', isMixed ? `${validPlayers.length} (${maleCount}M · ${femaleCount}F)` : String(validPlayers.length)],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between px-4 py-3.5">
                  <span className="text-ios-l2">{label}</span>
                  <span className="font-medium text-ios-l1">{value}</span>
                </div>
              ))}
            </GroupedCard>
          </div>

          <div>
            <SectionLabel>Players</SectionLabel>
            <div className="px-4 flex flex-wrap gap-2">
              {validPlayers.map(p => (
                <div
                  key={p.id}
                  className="flex items-center gap-2 bg-ios-card rounded-full px-3 py-1.5"
                >
                  <div className="w-4 h-4 rounded-full" style={{ backgroundColor: p.avatarColor }} />
                  <span className="text-sm font-medium text-ios-l1">{p.name}</span>
                  {isMixed && <span className="text-xs text-ios-l2">{p.gender}</span>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bottom action */}
      <div className="px-4 pb-8 pt-2">
        {step < steps.length - 1 ? (
          <button
            onClick={() => setStep(s => s + 1)}
            disabled={!canNext()}
            className="w-full bg-ios-blue disabled:bg-ios-surface disabled:text-ios-l3 text-white font-semibold py-4 rounded-2xl flex items-center justify-center gap-2 text-[17px] transition-colors active:scale-[0.98] duration-150"
          >
            Continue <ChevronRight size={18} strokeWidth={2} />
          </button>
        ) : (
          <button
            onClick={handleStart}
            className="w-full bg-ios-green text-white font-semibold py-4 rounded-2xl flex items-center justify-center gap-2 text-[17px] transition-colors active:scale-[0.98] duration-150"
          >
            <Check size={20} strokeWidth={2.5} /> Start Tournament
          </button>
        )}
      </div>
    </div>
  );
}

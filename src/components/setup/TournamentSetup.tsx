import { useState, useRef } from 'react';
import type { KeyboardEvent, ReactNode, CSSProperties } from 'react';
import { useTournamentStore } from '../../store/tournamentStore';
import { ChevronLeft, ChevronRight, Plus, X, Check } from 'lucide-react';
import { SegmentedControl } from '../ui/SegmentedControl';
import type { Gender, TournamentFormat, ScoringMode, MexicanoPairingRule } from '../../types';
import { getLevelTier } from '../../engine/levels';

const AVATAR_COLORS = [
  '#ef4444','#f97316','#eab308','#22c55e',
  '#06b6d4','#3b82f6','#8b5cf6','#ec4899',
  '#14b8a6','#f59e0b','#84cc16','#6366f1',
];

interface FormatOption { id: TournamentFormat; label: string; desc: string }
const FORMAT_OPTIONS: FormatOption[] = [
  { id: 'americano', label: 'Americano', desc: 'Pre-generated schedule, rotating partners' },
  { id: 'mexicano',  label: 'Mexicano',  desc: 'Dynamic matchmaking by standings'         },
  { id: 'mixed',     label: 'Mixed',     desc: 'Balanced male / female teams'              },
  { id: 'team',      label: 'Team',      desc: 'Fixed pairs, round-robin'                  },
];

interface PlayerEntry { id: string; name: string; gender?: Gender; avatarColor: string; playtomicLevel: number }
interface SetupState {
  name: string; format: TournamentFormat; courtsCount: number; totalRounds: number;
  mexicanoPairingRule: MexicanoPairingRule; players: PlayerEntry[];
  scoringMode: ScoringMode; targetPoints: number; roundDurationSec: number;
  balanceByLevel: boolean; genderOffset: number;
}

const glassCard: CSSProperties = {
  background: 'rgba(255,255,255,0.06)',
  backdropFilter: 'blur(40px) saturate(1.5)',
  WebkitBackdropFilter: 'blur(40px) saturate(1.5)',
  border: '1px solid rgba(255,255,255,0.14)',
  borderRadius: '20px',
  boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.22), 0 12px 32px -8px rgba(0,0,0,0.65)',
};

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-semibold text-ios-l2 uppercase tracking-wider px-4 mb-2">
      {children}
    </p>
  );
}

function GlassCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`mx-4 overflow-hidden ${className}`} style={glassCard}>
      {children}
    </div>
  );
}

function Stepper({ value, min, max, onChange }: {
  value: number; min: number; max: number; onChange: (v: number) => void;
}) {
  const btnStyle: CSSProperties = {
    background: 'rgba(255,255,255,0.09)',
    border: '1px solid rgba(255,255,255,0.18)',
    boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.28)',
    borderRadius: '9999px',
  };
  return (
    <div className="flex items-center gap-3">
      <button
        onClick={() => onChange(Math.max(min, value - 1))}
        className="w-8 h-8 flex items-center justify-center text-white font-bold text-lg active:opacity-60 transition-opacity select-none"
        style={btnStyle}
      >−</button>
      <span className="text-[17px] font-semibold text-ios-l1 w-8 text-center font-tabular">{value}</span>
      <button
        onClick={() => onChange(Math.min(max, value + 1))}
        className="w-8 h-8 flex items-center justify-center text-white font-bold text-lg active:opacity-60 transition-opacity select-none"
        style={btnStyle}
      >+</button>
    </div>
  );
}

export function TournamentSetup({ onStart, onCancel }: { onStart: () => void; onCancel: () => void }) {
  const [step, setStep] = useState(0);
  const { createTournament, startTournament, setActiveTournament } = useTournamentStore();
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const [state, setState] = useState<SetupState>({
    name: '', format: 'americano', courtsCount: 1, totalRounds: 7,
    mexicanoPairingRule: 'balanced',
    players: Array.from({ length: 4 }, (_, i) => ({
      id: crypto.randomUUID(), name: '', avatarColor: AVATAR_COLORS[i], playtomicLevel: 3.0,
    })),
    scoringMode: 'points', targetPoints: 21, roundDurationSec: 720,
    balanceByLevel: false, genderOffset: 0.5,
  });

  const addPlayer = () => {
    const color = AVATAR_COLORS[state.players.length % AVATAR_COLORS.length];
    setState(s => ({ ...s, players: [...s.players, { id: crypto.randomUUID(), name: '', avatarColor: color, playtomicLevel: 3.0 }] }));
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
      .map(p => ({ ...p, name: p.name.trim(), groupIds: [], playtomicLevel: p.playtomicLevel ?? 3.0 }));
    const id = createTournament({
      name: state.name.trim() || 'Tournament', date: new Date().toISOString(),
      format: state.format, scoringMode: state.scoringMode,
      targetPoints: state.targetPoints, roundDurationSec: state.roundDurationSec,
      courtsCount: state.courtsCount, mexicanoPairingRule: state.mexicanoPairingRule,
      totalRounds: state.totalRounds, players: validPlayers,
      balanceByLevel: state.balanceByLevel, genderOffset: state.genderOffset,
    });
    startTournament(id); setActiveTournament(id); onStart();
  };

  const validPlayers  = state.players.filter(p => p.name.trim());
  const isMixed       = state.format === 'mixed';
  const maleCount     = validPlayers.filter(p => p.gender === 'M').length;
  const femaleCount   = validPlayers.filter(p => p.gender === 'F').length;
  const unsetCount    = validPlayers.length - maleCount - femaleCount;
  const mixedReady    = unsetCount === 0 && maleCount >= 2 && femaleCount >= 2;
  const mixedCourts   = Math.floor(Math.min(maleCount, femaleCount) / 2);
  const showBalance   = state.format === 'mexicano' || state.courtsCount >= 2;
  const setGender     = (id: string, gender: Gender) =>
    setState(s => ({ ...s, players: s.players.map(p => p.id === id ? { ...p, gender } : p) }));
  const canNext = () => {
    if (step === 0) return state.name.trim().length > 0;
    if (step === 1) return validPlayers.length >= 4 && (!isMixed || mixedReady);
    return true;
  };

  const steps = ['Setup', 'Players', 'Scoring', 'Review'];

  return (
    <div className="flex flex-col h-full overflow-y-auto overscroll-none">
      {/* Nav */}
      <div className="flex items-center px-2 pt-14 pb-2">
        <button
          onClick={step === 0 ? onCancel : () => setStep(s => s - 1)}
          className="glass-pill flex items-center gap-0.5 px-3 py-2 text-white active:scale-[0.95] transition-transform duration-150"
        >
          <ChevronLeft size={18} strokeWidth={2} />
          <span className="text-[15px] font-medium">{step === 0 ? 'Cancel' : steps[step - 1]}</span>
        </button>
        {/* Progress dots */}
        <div className="flex-1 flex justify-center gap-1.5">
          {steps.map((_, i) => (
            <div key={i} className={`rounded-full transition-all duration-300 ${
              i === step ? 'w-4 h-1.5 bg-ios-blue' : i < step ? 'w-1.5 h-1.5 bg-ios-blue/40' : 'w-1.5 h-1.5 bg-white/20'
            }`} />
          ))}
        </div>
        <div className="w-24" />
      </div>

      <div className="px-4 pb-5 pt-2">
        <h1 className="text-[28px] font-bold tracking-tight text-ios-l1">{steps[step]}</h1>
      </div>

      {/* ── Step 0: Setup ── */}
      {step === 0 && (
        <div className="flex-1 space-y-5 pb-8">
          <div>
            <SectionLabel>Tournament Name</SectionLabel>
            <GlassCard>
              <input autoFocus value={state.name}
                onChange={e => setState(s => ({ ...s, name: e.target.value }))}
                onKeyDown={e => e.key === 'Enter' && canNext() && setStep(1)}
                placeholder="Sunday Americano"
                className="w-full bg-transparent px-4 py-3.5 text-ios-l1 placeholder-ios-l4 text-[17px] outline-none"
              />
            </GlassCard>
          </div>

          <div>
            <SectionLabel>Format</SectionLabel>
            <GlassCard>
              {FORMAT_OPTIONS.map((opt, i) => (
                <div key={opt.id}>
                  {i > 0 && <div className="mx-4 h-px bg-white/[0.08]" />}
                  <button
                    onClick={() => setState(s => ({ ...s, format: opt.id }))}
                    className="w-full flex items-center justify-between px-4 py-3.5 text-left transition-all duration-150 active:bg-white/[0.04]"
                    style={state.format === opt.id ? { background: 'rgba(10,132,255,0.15)' } : {}}
                  >
                    <div>
                      <p className="font-medium text-ios-l1">{opt.label}</p>
                      <p className="text-sm text-ios-l2 mt-0.5">{opt.desc}</p>
                    </div>
                    {state.format === opt.id && (
                      <Check size={18} strokeWidth={2.5} className="text-ios-blue shrink-0" />
                    )}
                  </button>
                </div>
              ))}
            </GlassCard>
          </div>

          <div>
            <SectionLabel>Configuration</SectionLabel>
            <GlassCard>
              <div className="flex items-center justify-between px-4 py-3.5">
                <div>
                  <p className="font-medium text-ios-l1">Courts</p>
                  <p className="text-sm text-ios-l2">Playing simultaneously</p>
                </div>
                <Stepper value={state.courtsCount} min={1} max={10} onChange={v => setState(s => ({ ...s, courtsCount: v }))} />
              </div>
              <div className="mx-4 h-px bg-white/[0.08]" />
              <div className="flex items-center justify-between px-4 py-3.5">
                <div>
                  <p className="font-medium text-ios-l1">Rounds</p>
                  <p className="text-sm text-ios-l2">Total rounds to play</p>
                </div>
                <Stepper value={state.totalRounds} min={1} max={20} onChange={v => setState(s => ({ ...s, totalRounds: v }))} />
              </div>
              {showBalance && (
                <>
                  <div className="mx-4 h-px bg-white/[0.08]" />
                  <div className="flex items-center justify-between px-4 py-3.5">
                    <div>
                      <p className="font-medium text-ios-l1">Balance by Playtomic Level</p>
                      <p className="text-sm text-ios-l2">Seeding and court matching based on 1.0–7.0 rating</p>
                    </div>
                    <button
                      onClick={() => setState(s => ({ ...s, balanceByLevel: !s.balanceByLevel }))}
                      className="relative inline-flex h-[31px] w-[51px] shrink-0 items-center rounded-full p-[2px] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                      style={{ background: state.balanceByLevel ? '#0A84FF' : 'rgba(255,255,255,0.16)' }}
                    >
                      <span
                        className="pointer-events-none block h-[27px] w-[27px] rounded-full bg-white shadow-sm transition-transform duration-200"
                        style={{ transform: state.balanceByLevel ? 'translateX(20px)' : 'translateX(0px)' }}
                      />
                    </button>
                  </div>
                  {state.balanceByLevel && (
                    <>
                      <div className="mx-4 h-px bg-white/[0.08]" />
                      <div className="flex items-center justify-between px-4 py-3.5">
                        <div>
                          <p className="font-medium text-ios-l1">Gender Pace Offset</p>
                          <p className="text-sm text-ios-l2">Adjusts mixed-gender court balancing only</p>
                        </div>
                        <SegmentedControl
                          options={[
                            { id: '0',   label: 'Off' },
                            { id: '0.5', label: '0.5' },
                            { id: '1',   label: '1.0' },
                          ]}
                          value={String(state.genderOffset)}
                          onChange={v => setState(s => ({ ...s, genderOffset: parseFloat(v) }))}
                          compact
                        />
                      </div>
                    </>
                  )}
                </>
              )}
            </GlassCard>
          </div>

          {state.format === 'mexicano' && (
            <div>
              <SectionLabel>Pairing Rule</SectionLabel>
              <div className="px-4">
                <SegmentedControl
                  options={[
                    { id: 'balanced',    label: 'Balanced (#1+#4)' },
                    { id: 'competitive', label: 'Competitive (#1+#3)' },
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
        <div className="flex-1 pb-8 space-y-5">
          <div>
            <SectionLabel>
              Players · {validPlayers.length}
              {validPlayers.length < 4 && ` (need ${4 - validPlayers.length} more)`}
            </SectionLabel>
            {state.balanceByLevel && (
              <div className="flex flex-wrap gap-1.5 px-4 mb-2">
                {[
                  { label: 'Beginner', color: '#8E8E93', range: '1.0-1.9' },
                  { label: 'Inter',    color: '#32D2C9', range: '2.0-3.4' },
                  { label: 'Advanced', color: '#0A84FF', range: '3.5-4.4' },
                  { label: 'High Adv', color: '#BF5AF2', range: '4.5-5.4' },
                  { label: 'Expert',   color: '#FFD60A', range: '5.5-7.0' },
                ].map(t => (
                  <span key={t.label} className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ color: t.color, background: t.color + '20', border: `1px solid ${t.color}40` }}>
                    {t.label} {t.range}
                  </span>
                ))}
              </div>
            )}
            <GlassCard>
              {state.players.map((player, idx) => (
                <div key={player.id}>
                  {idx > 0 && <div className="mx-4 h-px bg-white/[0.08]" />}
                  <div className="flex items-center gap-3 px-4 py-2.5">
                    <div className="w-8 h-8 rounded-full shrink-0" style={{ backgroundColor: player.avatarColor }} />
                    <input
                      ref={el => { inputRefs.current[idx] = el; }}
                      value={player.name}
                      onChange={e => setState(s => ({
                        ...s, players: s.players.map((p, i) => i === idx ? { ...p, name: e.target.value } : p),
                      }))}
                      onKeyDown={e => handlePlayerKey(e, idx)}
                      placeholder={`Player ${idx + 1}`}
                      className="flex-1 min-w-0 bg-transparent text-ios-l1 placeholder-ios-l4 text-[17px] outline-none"
                    />
                    {(isMixed || state.balanceByLevel) && (
                      <div className="flex gap-1 shrink-0">
                        {(['M', 'F'] as Gender[]).map(g => (
                          <button key={g} type="button" onClick={() => setGender(player.id, g)}
                            className="w-9 h-9 rounded-full text-sm font-semibold transition-all duration-150 active:scale-[0.93]"
                            style={
                              player.gender === g
                                ? g === 'M'
                                  ? { background: 'rgba(10,132,255,0.85)', border: '1px solid rgba(255,255,255,0.20)', color: '#fff' }
                                  : { background: 'rgba(255,45,85,0.85)',  border: '1px solid rgba(255,255,255,0.20)', color: '#fff' }
                                : { background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)', color: '#8E8E93' }
                            }
                          >{g}</button>
                        ))}
                      </div>
                    )}
                    {state.balanceByLevel && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => setState(s => ({
                            ...s,
                            players: s.players.map((p, i) =>
                              i === idx ? { ...p, playtomicLevel: Math.max(1.0, parseFloat((p.playtomicLevel - 0.5).toFixed(1))) } : p
                            ),
                          }))}
                          className="w-7 h-7 flex items-center justify-center text-white text-sm font-bold rounded-full active:opacity-60 transition-opacity select-none"
                          style={{ background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.18)', boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.28)' }}
                        >−</button>
                        <span
                          className="text-sm font-semibold w-8 text-center font-tabular"
                          style={{ color: getLevelTier(player.playtomicLevel).color }}
                        >{player.playtomicLevel.toFixed(1)}</span>
                        <button
                          onClick={() => setState(s => ({
                            ...s,
                            players: s.players.map((p, i) =>
                              i === idx ? { ...p, playtomicLevel: Math.min(7.0, parseFloat((p.playtomicLevel + 0.5).toFixed(1))) } : p
                            ),
                          }))}
                          className="w-7 h-7 flex items-center justify-center text-white text-sm font-bold rounded-full active:opacity-60 transition-opacity select-none"
                          style={{ background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.18)', boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.28)' }}
                        >+</button>
                      </div>
                    )}
                    {state.players.length > 4 && (
                      <button onClick={() => removePlayer(player.id)}
                        className="p-1 text-ios-l4 active:text-ios-red transition-colors shrink-0">
                        <X size={16} strokeWidth={1.75} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </GlassCard>
          </div>

          <button onClick={addPlayer}
            className="mx-4 w-[calc(100%-2rem)] flex items-center gap-2 px-4 py-3.5 text-white active:opacity-60 transition-opacity"
            style={glassCard}
          >
            <Plus size={18} strokeWidth={2} />
            <span className="font-medium text-[17px]">Add Player</span>
          </button>

          {isMixed && (
            <p className="text-xs text-ios-l2 text-center px-4">
              {maleCount} male · {femaleCount} female
              {unsetCount > 0 && ` · ${unsetCount} not set`}
              {(maleCount < 2 || femaleCount < 2) && ' · need at least 2 of each'}
              {mixedReady && mixedCourts < state.courtsCount && ` · enough for ${mixedCourts} of ${state.courtsCount} courts`}
            </p>
          )}
        </div>
      )}

      {/* ── Step 2: Scoring ── */}
      {step === 2 && (
        <div className="flex-1 pb-8 space-y-5">
          <div>
            <SectionLabel>Mode</SectionLabel>
            <div className="px-4">
              <SegmentedControl
                options={[{ id: 'points', label: 'Point Based' }, { id: 'timed', label: 'Timed' }]}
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
                  <button key={pts} onClick={() => setState(s => ({ ...s, targetPoints: pts }))}
                    className="py-3.5 font-semibold text-[17px] font-tabular transition-all duration-150 active:scale-[0.95]"
                    style={
                      state.targetPoints === pts
                        ? { background: 'rgba(10,132,255,0.85)', border: '1px solid rgba(255,255,255,0.25)', borderRadius: '14px',
                            boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.40)', color: '#fff' }
                        : { background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.10)', borderRadius: '14px',
                            color: '#fff' }
                    }
                  >{pts}</button>
                ))}
              </div>
              <GlassCard>
                <input type="number" value={state.targetPoints}
                  onChange={e => setState(s => ({ ...s, targetPoints: Math.max(1, Math.min(99, parseInt(e.target.value) || 21)) }))}
                  className="w-full bg-transparent px-4 py-3.5 text-ios-l1 text-center text-[17px] outline-none font-tabular"
                  min={1} max={99}
                />
              </GlassCard>
            </div>
          )}

          {state.scoringMode === 'timed' && (
            <div>
              <SectionLabel>Round Duration</SectionLabel>
              <div className="px-4 grid grid-cols-3 gap-2">
                {[600, 720, 900].map(secs => (
                  <button key={secs} onClick={() => setState(s => ({ ...s, roundDurationSec: secs }))}
                    className="py-3.5 font-semibold text-[17px] transition-all duration-150 active:scale-[0.95]"
                    style={
                      state.roundDurationSec === secs
                        ? { background: 'rgba(10,132,255,0.85)', border: '1px solid rgba(255,255,255,0.25)', borderRadius: '14px',
                            boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.40)', color: '#fff' }
                        : { background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.10)', borderRadius: '14px',
                            color: '#fff' }
                    }
                  >{secs / 60} min</button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Step 3: Review ── */}
      {step === 3 && (
        <div className="flex-1 pb-8 space-y-5">
          <div>
            <SectionLabel>Summary</SectionLabel>
            <GlassCard>
              {[
                ['Name',    state.name || 'Tournament'],
                ['Format',  state.format.charAt(0).toUpperCase() + state.format.slice(1)],
                ['Courts',  String(state.courtsCount)],
                ['Rounds',  String(state.totalRounds)],
                ['Scoring', state.scoringMode === 'points' ? `${state.targetPoints} pts` : `${state.roundDurationSec / 60} min`],
                ['Players', isMixed ? `${validPlayers.length} (${maleCount}M · ${femaleCount}F)` : String(validPlayers.length)],
              ].map(([label, value], i) => (
                <div key={label}>
                  {i > 0 && <div className="mx-4 h-px bg-white/[0.08]" />}
                  <div className="flex items-center justify-between px-4 py-3.5">
                    <span className="text-ios-l2">{label}</span>
                    <span className="font-medium text-ios-l1">{value}</span>
                  </div>
                </div>
              ))}
            </GlassCard>
          </div>
          <div>
            <SectionLabel>Players</SectionLabel>
            <div className="px-4 flex flex-wrap gap-2">
              {validPlayers.map(p => (
                <div key={p.id} className="flex items-center gap-2 px-3 py-1.5 rounded-full"
                  style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)' }}>
                  <div className="w-4 h-4 rounded-full" style={{ backgroundColor: p.avatarColor }} />
                  <span className="text-sm font-medium text-ios-l1">{p.name}</span>
                  {isMixed && <span className="text-xs text-ios-l2">{p.gender}</span>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Sticky bottom action */}
      <div className="px-4 pb-10 pt-2 shrink-0">
        {step < steps.length - 1 ? (
          <button
            onClick={() => setStep(s => s + 1)}
            disabled={!canNext()}
            className="w-full font-semibold py-4 flex items-center justify-center gap-2 text-[17px] transition-all duration-150 active:scale-[0.97]"
            style={canNext()
              ? { background: 'rgba(10,132,255,0.90)', backdropFilter: 'blur(24px) saturate(1.8)',
                  WebkitBackdropFilter: 'blur(24px) saturate(1.8)', border: '1px solid rgba(255,255,255,0.30)',
                  borderRadius: '9999px', color: '#fff',
                  boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.45), 0 8px 24px -4px rgba(10,132,255,0.5)' }
              : { background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.10)',
                  borderRadius: '9999px', color: 'rgba(255,255,255,0.35)' }
            }
          >
            Continue <ChevronRight size={18} strokeWidth={2} />
          </button>
        ) : (
          <button onClick={handleStart}
            className="glass-btn-green w-full text-white font-semibold py-4 flex items-center justify-center gap-2 text-[17px] transition-all duration-150 active:scale-[0.97]"
          >
            <Check size={20} strokeWidth={2.5} /> Start Tournament
          </button>
        )}
      </div>
    </div>
  );
}

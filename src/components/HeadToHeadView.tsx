import { useState, useMemo, type CSSProperties } from 'react';
import type { Tournament, Player } from '../types';
import { computeHeadToHead } from '../engine/headToHead';
import { SegmentedControl } from './ui/SegmentedControl';
import { X, ArrowLeftRight, Search } from 'lucide-react';

interface Props {
  tournaments: Tournament[];
  allPlayers: Player[];
  initialPlayerAId?: string;
  onClose: () => void;
}

type Mode = 'against' | 'together';

// ─── Inline-style constants matching the design system ───────────────────────

const GLASS_CARD: CSSProperties = {
  background: 'rgba(255,255,255,0.06)',
  backdropFilter: 'blur(40px) saturate(1.5)',
  WebkitBackdropFilter: 'blur(40px) saturate(1.5)',
  border: '1px solid rgba(255,255,255,0.14)',
  borderRadius: '24px',
  boxShadow:
    'inset 0 1px 0 0 rgba(255,255,255,0.22), 0 12px 32px -8px rgba(0,0,0,0.65)',
};

const GLASS_PILL: CSSProperties = {
  background: 'rgba(255,255,255,0.09)',
  backdropFilter: 'blur(24px) saturate(1.8)',
  WebkitBackdropFilter: 'blur(24px) saturate(1.8)',
  border: '1px solid rgba(255,255,255,0.18)',
  borderRadius: '9999px',
  boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.28)',
};

const GLASS_TRACK: CSSProperties = {
  background: 'rgba(255,255,255,0.08)',
  border: '1px solid rgba(255,255,255,0.10)',
  borderRadius: '9999px',
  overflow: 'hidden',
};

// ─── Sub-components ──────────────────────────────────────────────────────────

function StatCell({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div
      style={{
        ...GLASS_CARD,
        borderRadius: '16px',
        padding: '14px 12px',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          fontSize: '22px',
          fontWeight: 700,
          color: '#FFFFFF',
          fontVariantNumeric: 'tabular-nums',
          lineHeight: 1.1,
        }}
      >
        {value}
      </div>
      {sub && (
        <div style={{ fontSize: '11px', color: '#8E8E93', marginTop: '2px' }}>
          {sub}
        </div>
      )}
      <div style={{ fontSize: '11px', color: '#636366', marginTop: '4px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {label}
      </div>
    </div>
  );
}

function ResultBadge({ result }: { result: 'W' | 'L' | 'D' }) {
  const color =
    result === 'W'
      ? 'rgba(48,209,88,1)'
      : result === 'L'
      ? 'rgba(255,69,58,1)'
      : 'rgba(142,142,147,1)';
  const bg =
    result === 'W'
      ? 'rgba(48,209,88,0.15)'
      : result === 'L'
      ? 'rgba(255,69,58,0.15)'
      : 'rgba(142,142,147,0.12)';
  const border =
    result === 'W'
      ? 'rgba(48,209,88,0.30)'
      : result === 'L'
      ? 'rgba(255,69,58,0.30)'
      : 'rgba(142,142,147,0.22)';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '28px',
        height: '28px',
        borderRadius: '9999px',
        background: bg,
        border: `1px solid ${border}`,
        color,
        fontSize: '12px',
        fontWeight: 700,
        flexShrink: 0,
      }}
    >
      {result}
    </span>
  );
}

// ─── Player Picker Bottom Sheet ───────────────────────────────────────────────

function PlayerPickerSheet({
  players,
  excludeId,
  onSelect,
  onClose,
}: {
  players: Player[];
  excludeId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? players.filter(p => p.name.toLowerCase().includes(q))
      : players;
  }, [players, query]);

  return (
    <>
      {/* Backdrop */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.5)',
          zIndex: 40,
        }}
        onClick={onClose}
      />

      {/* Sheet */}
      <div
        style={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          maxWidth: '512px',
          margin: '0 auto',
          zIndex: 50,
          background: 'rgba(20,20,22,0.96)',
          backdropFilter: 'blur(60px) saturate(1.8)',
          WebkitBackdropFilter: 'blur(60px) saturate(1.8)',
          borderTop: '1px solid rgba(255,255,255,0.18)',
          borderRadius: '28px 28px 0 0',
          boxShadow:
            '0 -8px 40px rgba(0,0,0,0.6), inset 0 1px 0 0 rgba(255,255,255,0.22)',
          maxHeight: '70dvh',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Drag handle */}
        <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 4px' }}>
          <div
            style={{
              width: '36px',
              height: '4px',
              borderRadius: '9999px',
              background: 'rgba(255,255,255,0.20)',
            }}
          />
        </div>

        {/* Search */}
        <div style={{ padding: '8px 16px 12px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: '12px',
              padding: '10px 12px',
            }}
          >
            <Search size={16} color="#636366" />
            <input
              autoFocus
              type="text"
              placeholder="Search players…"
              value={query}
              onChange={e => setQuery(e.target.value)}
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                outline: 'none',
                color: '#FFFFFF',
                fontSize: '15px',
              }}
            />
          </div>
        </div>

        {/* List */}
        <div style={{ overflowY: 'auto', padding: '0 16px 32px' }}>
          {filtered.length === 0 ? (
            <p style={{ color: '#636366', textAlign: 'center', padding: '24px 0', fontSize: '15px' }}>
              No players found
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {filtered.map(p => {
                const isExcluded = p.id === excludeId;
                return (
                  <button
                    key={p.id}
                    onClick={() => !isExcluded && onSelect(p.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '12px 14px',
                      borderRadius: '14px',
                      border: '1px solid rgba(255,255,255,0.08)',
                      background: 'rgba(255,255,255,0.05)',
                      cursor: isExcluded ? 'not-allowed' : 'pointer',
                      opacity: isExcluded ? 0.4 : 1,
                      width: '100%',
                      textAlign: 'left',
                    }}
                  >
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '9999px',
                        background: p.avatarColor,
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ color: '#FFFFFF', fontSize: '15px', fontWeight: 500 }}>
                      {p.name}
                    </span>
                    {isExcluded && (
                      <span style={{ marginLeft: 'auto', fontSize: '12px', color: '#636366' }}>
                        Already selected
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function HeadToHeadView({ tournaments, allPlayers, initialPlayerAId, onClose }: Props) {
  const [playerAId, setPlayerAId] = useState<string | null>(initialPlayerAId ?? null);
  const [playerBId, setPlayerBId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('against');
  const [pickerOpen, setPickerOpen] = useState<'A' | 'B' | null>(null);

  const pName = (id: string | null) =>
    id ? (allPlayers.find(p => p.id === id)?.name ?? id) : null;
  const pColor = (id: string | null) =>
    id ? (allPlayers.find(p => p.id === id)?.avatarColor ?? '#888') : '#444';

  const stats = useMemo(() => {
    if (!playerAId || !playerBId) return null;
    return computeHeadToHead(tournaments, playerAId, playerBId);
  }, [tournaments, playerAId, playerBId]);

  const handlePickerSelect = (slot: 'A' | 'B', id: string) => {
    if (slot === 'A') {
      if (id === playerBId) {
        // Swap
        setPlayerBId(playerAId);
        setPlayerAId(id);
      } else {
        setPlayerAId(id);
      }
    } else {
      if (id === playerAId) {
        // Swap
        setPlayerAId(playerBId);
        setPlayerBId(id);
      } else {
        setPlayerBId(id);
      }
    }
    setPickerOpen(null);
  };

  const swapPlayers = () => {
    setPlayerAId(playerBId);
    setPlayerBId(playerAId);
  };

  const nameA = pName(playerAId);
  const nameB = pName(playerBId);
  const colorA = pColor(playerAId);
  const colorB = pColor(playerBId);

  const opp = stats?.asOpponents;
  const par = stats?.asPartners;

  const noMatches =
    stats !== null &&
    ((mode === 'against' && opp!.matchesPlayed === 0) ||
      (mode === 'together' && par!.matchesPlayed === 0));

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: '#0B0C0E',
        zIndex: 30,
        display: 'flex',
        flexDirection: 'column',
        maxWidth: '512px',
        margin: '0 auto',
        overflowY: 'auto',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '56px 16px 12px',
          backdropFilter: 'blur(40px) saturate(1.5)',
          WebkitBackdropFilter: 'blur(40px) saturate(1.5)',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          background: 'rgba(11,12,14,0.85)',
          flexShrink: 0,
          position: 'sticky',
          top: 0,
          zIndex: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <h1 style={{ fontSize: '20px', fontWeight: 700, color: '#FFFFFF', letterSpacing: '-0.4px' }}>
            Head-to-Head
          </h1>
          <button
            onClick={onClose}
            style={{
              ...GLASS_PILL,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '32px',
              height: '32px',
              padding: 0,
              cursor: 'pointer',
            }}
          >
            <X size={16} color="#8E8E93" />
          </button>
        </div>

        {/* Player pickers */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
          {/* Picker A */}
          <button
            onClick={() => setPickerOpen('A')}
            style={{
              ...GLASS_PILL,
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 12px',
              cursor: 'pointer',
              textAlign: 'left',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: '24px',
                height: '24px',
                borderRadius: '9999px',
                background: nameA ? colorA : 'rgba(255,255,255,0.15)',
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontSize: '14px',
                fontWeight: 600,
                color: nameA ? '#0A84FF' : '#636366',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {nameA ?? 'Player A'}
            </span>
          </button>

          {/* Swap */}
          <button
            onClick={swapPlayers}
            style={{
              ...GLASS_PILL,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '36px',
              height: '36px',
              padding: 0,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <ArrowLeftRight size={15} color="#8E8E93" />
          </button>

          {/* Picker B */}
          <button
            onClick={() => setPickerOpen('B')}
            style={{
              ...GLASS_PILL,
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 12px',
              cursor: 'pointer',
              textAlign: 'left',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: '24px',
                height: '24px',
                borderRadius: '9999px',
                background: nameB ? colorB : 'rgba(255,255,255,0.15)',
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontSize: '14px',
                fontWeight: 600,
                color: nameB ? '#FFFFFF' : '#636366',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {nameB ?? 'Player B'}
            </span>
          </button>
        </div>

        {/* Mode segmented control */}
        <SegmentedControl
          options={[
            { id: 'against', label: 'Against' },
            { id: 'together', label: 'Together' },
          ]}
          value={mode}
          onChange={v => setMode(v as Mode)}
        />
      </div>

      {/* Content */}
      <div style={{ flex: 1, padding: '16px', paddingBottom: '40px' }}>
        {/* Empty: no players selected */}
        {(!playerAId || !playerBId) && (
          <div
            style={{
              ...GLASS_CARD,
              padding: '40px 24px',
              textAlign: 'center',
              marginTop: '24px',
            }}
          >
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '9999px',
                background: 'rgba(10,132,255,0.12)',
                border: '1px solid rgba(10,132,255,0.22)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
                fontSize: '28px',
              }}
            >
              ⚔️
            </div>
            <p style={{ fontWeight: 600, color: '#FFFFFF', fontSize: '17px', marginBottom: '6px' }}>
              Select two players
            </p>
            <p style={{ color: '#8E8E93', fontSize: '14px' }}>
              Choose Player A and Player B to see their head-to-head stats
            </p>
          </div>
        )}

        {/* Empty: players selected but no matches */}
        {stats !== null && noMatches && (
          <div
            style={{
              ...GLASS_CARD,
              padding: '40px 24px',
              textAlign: 'center',
              marginTop: '24px',
            }}
          >
            <div
              style={{
                fontSize: '40px',
                marginBottom: '12px',
              }}
            >
              🎾
            </div>
            <p style={{ fontWeight: 600, color: '#FFFFFF', fontSize: '17px', marginBottom: '6px' }}>
              No matches found
            </p>
            <p style={{ color: '#8E8E93', fontSize: '14px' }}>
              {nameA} and {nameB} haven&apos;t played {mode === 'against' ? 'against each other' : 'as partners'} yet
            </p>
          </div>
        )}

        {/* Against mode */}
        {stats !== null && mode === 'against' && opp!.matchesPlayed > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {/* Tug of war */}
            <div style={{ ...GLASS_CARD, padding: '20px' }}>
              {/* Names */}
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
                  <div
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '9999px',
                      background: colorA,
                      flexShrink: 0,
                    }}
                  />
                  <span
                    style={{
                      fontSize: '14px',
                      fontWeight: 700,
                      color: '#0A84FF',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {nameA}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, justifyContent: 'flex-end' }}>
                  <span
                    style={{
                      fontSize: '14px',
                      fontWeight: 700,
                      color: '#FFFFFF',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {nameB}
                  </span>
                  <div
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '9999px',
                      background: colorB,
                      flexShrink: 0,
                    }}
                  />
                </div>
              </div>

              {/* Win counts */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                <span
                  style={{
                    fontSize: '48px',
                    fontWeight: 900,
                    color: '#0A84FF',
                    fontVariantNumeric: 'tabular-nums',
                    lineHeight: 1,
                  }}
                >
                  {opp!.winsA}
                </span>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '11px', color: '#636366', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Wins
                  </div>
                </div>
                <span
                  style={{
                    fontSize: '48px',
                    fontWeight: 900,
                    color: '#FFFFFF',
                    fontVariantNumeric: 'tabular-nums',
                    lineHeight: 1,
                  }}
                >
                  {opp!.winsB}
                </span>
              </div>

              {/* Tug bar */}
              <div style={{ ...GLASS_TRACK, height: '8px', marginBottom: '8px' }}>
                {opp!.matchesPlayed > 0 && (
                  <div
                    style={{
                      height: '100%',
                      width: `${(opp!.winsA / opp!.matchesPlayed) * 100}%`,
                      background: '#0A84FF',
                      borderRadius: '9999px',
                      transition: 'width 0.4s ease',
                    }}
                  />
                )}
              </div>

              {/* Draws */}
              <div style={{ textAlign: 'center' }}>
                <span style={{ fontSize: '12px', color: '#8E8E93' }}>
                  {opp!.draws} draw{opp!.draws !== 1 ? 's' : ''} · {opp!.matchesPlayed} total
                </span>
              </div>
            </div>

            {/* 2×2 stat grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <StatCell
                label="Win Rate"
                value={`${opp!.winRateA}%`}
                sub={`${nameA?.split(' ')[0]}`}
              />
              <StatCell
                label="Avg Diff"
                value={
                  opp!.avgPointDiffA > 0
                    ? `+${opp!.avgPointDiffA.toFixed(1)}`
                    : opp!.avgPointDiffA.toFixed(1)
                }
                sub={`${nameA?.split(' ')[0]}`}
              />
              <StatCell
                label="Total Pts"
                value={`${opp!.pointsForA}–${opp!.pointsForB}`}
              />
              <StatCell
                label="Streak"
                value={
                  opp!.currentStreak.count === 0
                    ? '—'
                    : `${opp!.currentStreak.count}W`
                }
                sub={
                  opp!.currentStreak.player === 'A'
                    ? nameA?.split(' ')[0]
                    : opp!.currentStreak.player === 'B'
                    ? nameB?.split(' ')[0]
                    : undefined
                }
              />
            </div>

            {/* Recent match log */}
            {opp!.recentMatches.length > 0 && (
              <div style={{ ...GLASS_CARD, overflow: 'hidden', padding: 0 }}>
                <div style={{ padding: '12px 16px 8px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: '#636366', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Recent Matches
                  </span>
                </div>
                {opp!.recentMatches.map((m, i) => (
                  <div key={i}>
                    {i > 0 && (
                      <div style={{ height: '1px', background: 'rgba(255,255,255,0.08)', margin: '0 16px' }} />
                    )}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        padding: '10px 16px',
                        gap: '12px',
                      }}
                    >
                      {/* Left: tournament + round */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p
                          style={{
                            fontSize: '13px',
                            fontWeight: 500,
                            color: '#FFFFFF',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {m.tournamentName}
                        </p>
                        <p style={{ fontSize: '11px', color: '#8E8E93', marginTop: '2px' }}>
                          Round {m.roundNumber} · w/ {m.partnerAName} vs {m.partnerBName}
                        </p>
                      </div>

                      {/* Center: score */}
                      <div style={{ textAlign: 'center', flexShrink: 0 }}>
                        <span
                          style={{
                            fontSize: '17px',
                            fontWeight: 700,
                            color: '#FFFFFF',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {m.scoreA}–{m.scoreB}
                        </span>
                      </div>

                      {/* Right: W/L/D badge */}
                      <ResultBadge result={m.resultForA} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Together mode */}
        {stats !== null && mode === 'together' && par!.matchesPlayed > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {/* Header card */}
            <div style={{ ...GLASS_CARD, padding: '20px', textAlign: 'center' }}>
              <p style={{ fontSize: '14px', color: '#8E8E93', marginBottom: '4px' }}>
                {nameA} & {nameB}
              </p>
              <p style={{ fontSize: '12px', color: '#636366' }}>
                {par!.matchesPlayed} match{par!.matchesPlayed !== 1 ? 'es' : ''} as partners
              </p>
            </div>

            {/* 2×2 stat grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <StatCell label="Win Rate" value={`${par!.winRate}%`} />
              <StatCell label="Matches" value={`${par!.wins}W ${par!.losses}L`} />
              <StatCell label="Avg Points" value={par!.avgPointsScored.toFixed(1)} />
              <StatCell
                label="Avg Diff"
                value={
                  par!.avgPointDiff > 0
                    ? `+${par!.avgPointDiff.toFixed(1)}`
                    : par!.avgPointDiff.toFixed(1)
                }
              />
            </div>

            {/* Recent match log */}
            {par!.recentMatches.length > 0 && (
              <div style={{ ...GLASS_CARD, overflow: 'hidden', padding: 0 }}>
                <div style={{ padding: '12px 16px 8px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: '#636366', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Recent Matches
                  </span>
                </div>
                {par!.recentMatches.map((m, i) => (
                  <div key={i}>
                    {i > 0 && (
                      <div style={{ height: '1px', background: 'rgba(255,255,255,0.08)', margin: '0 16px' }} />
                    )}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        padding: '10px 16px',
                        gap: '12px',
                      }}
                    >
                      {/* Left */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p
                          style={{
                            fontSize: '13px',
                            fontWeight: 500,
                            color: '#FFFFFF',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {m.tournamentName}
                        </p>
                        <p style={{ fontSize: '11px', color: '#8E8E93', marginTop: '2px' }}>
                          Round {m.roundNumber} · vs {m.opponents[0]} & {m.opponents[1]}
                        </p>
                      </div>

                      {/* Score */}
                      <div style={{ textAlign: 'center', flexShrink: 0 }}>
                        <span
                          style={{
                            fontSize: '17px',
                            fontWeight: 700,
                            color: '#FFFFFF',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {m.scoreFor}–{m.scoreAgainst}
                        </span>
                      </div>

                      {/* Badge */}
                      <ResultBadge result={m.result} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Picker sheets */}
      {pickerOpen === 'A' && (
        <PlayerPickerSheet
          players={allPlayers}
          excludeId={playerBId}
          onSelect={id => handlePickerSelect('A', id)}
          onClose={() => setPickerOpen(null)}
        />
      )}
      {pickerOpen === 'B' && (
        <PlayerPickerSheet
          players={allPlayers}
          excludeId={playerAId}
          onSelect={id => handlePickerSelect('B', id)}
          onClose={() => setPickerOpen(null)}
        />
      )}
    </div>
  );
}

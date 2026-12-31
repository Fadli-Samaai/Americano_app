import { useState } from 'react';
import { useTournamentStore } from '../../store/tournamentStore';
import { Check, X } from 'lucide-react';
import type { Tournament, Match } from '../../types';

export function ScoreInput({
  tournament,
  roundNum,
  match,
  onClose,
}: {
  tournament: Tournament;
  roundNum: number;
  match: Match;
  onClose: () => void;
}) {
  const { updateScore } = useTournamentStore();
  const isPoints = tournament.scoringMode === 'points';
  const target = tournament.targetPoints;
  const [scoreA, setScoreA] = useState<number>(match.scoreA ?? 0);
  const [scoreBManual, setScoreBManual] = useState<number>(match.scoreB ?? 0);

  const scoreB = isPoints ? target - scoreA : scoreBManual;

  const pName = (id: string) =>
    tournament.players.find(p => p.id === id)?.name ?? id;
  const pColor = (id: string) =>
    tournament.players.find(p => p.id === id)?.avatarColor ?? '#888';

  const handleSave = () => {
    updateScore(tournament.id, roundNum, match.id, scoreA, scoreB);
    onClose();
  };

  const maxScore = isPoints ? target : 32;

  const ScoreGrid = ({
    value,
    onChange,
  }: {
    value: number;
    onChange: (v: number) => void;
  }) => (
    <div className="grid grid-cols-5 gap-2">
      {Array.from({ length: maxScore + 1 }, (_, i) => (
        <button
          key={i}
          onClick={() => onChange(i)}
          className={`h-12 rounded-xl font-bold text-base transition-all ${
            i === value
              ? 'bg-sky-500 text-white scale-105 shadow-lg shadow-sky-500/30'
              : 'bg-slate-700 text-slate-200 active:bg-slate-600'
          }`}
        >
          {i}
        </button>
      ))}
    </div>
  );

  return (
    <div className="p-4 space-y-5">
      <div className="flex items-center justify-between pt-2">
        <h2 className="text-xl font-bold text-white">
          Court {match.courtNumber}
        </h2>
        <button onClick={onClose} className="p-2.5 rounded-xl bg-slate-800">
          <X size={20} />
        </button>
      </div>

      {/* Team A */}
      <div className="bg-slate-800 rounded-2xl p-4">
        <div className="flex items-center gap-3 mb-4 flex-wrap">
          {match.teamA.map(id => (
            <div key={id} className="flex items-center gap-2">
              <div
                className="w-5 h-5 rounded-full"
                style={{ backgroundColor: pColor(id) }}
              />
              <span className="font-semibold text-white">{pName(id)}</span>
            </div>
          ))}
        </div>
        <div className="text-center text-6xl font-black text-lime-400 mb-4 leading-none">
          {scoreA}
        </div>
        <ScoreGrid value={scoreA} onChange={setScoreA} />
      </div>

      {/* Team B */}
      <div className="bg-slate-800 rounded-2xl p-4">
        <div className="flex items-center gap-3 mb-4 flex-wrap">
          {match.teamB.map(id => (
            <div key={id} className="flex items-center gap-2">
              <div
                className="w-5 h-5 rounded-full"
                style={{ backgroundColor: pColor(id) }}
              />
              <span className="font-semibold text-white">{pName(id)}</span>
            </div>
          ))}
        </div>
        <div className="text-center text-6xl font-black text-lime-400 mb-4 leading-none">
          {scoreB}
        </div>
        {isPoints ? (
          <p className="text-center text-slate-500 text-sm">
            Auto-calculated: {target} − {scoreA} = {scoreB}
          </p>
        ) : (
          <ScoreGrid value={scoreBManual} onChange={setScoreBManual} />
        )}
      </div>

      <button
        onClick={handleSave}
        className="w-full bg-lime-500 hover:bg-lime-400 active:bg-lime-600 text-white font-bold py-4 rounded-2xl text-lg flex items-center justify-center gap-2 shadow-lg shadow-lime-500/25"
      >
        <Check size={22} /> Save Score
      </button>
    </div>
  );
}

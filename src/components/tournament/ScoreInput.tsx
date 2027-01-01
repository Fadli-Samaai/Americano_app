import { useState } from 'react';
import { useTournamentStore } from '../../store/tournamentStore';
import { Check } from 'lucide-react';
import type { Tournament, Match } from '../../types';

export function ScoreInput({ tournament, roundNum, match, onClose }: {
  tournament: Tournament;
  roundNum: number;
  match: Match;
  onClose: () => void;
}) {
  const { updateScore } = useTournamentStore();
  const isPoints = tournament.scoringMode === 'points';
  const target   = tournament.targetPoints;

  const [scoreA,      setScoreA]      = useState<number>(match.scoreA ?? 0);
  const [scoreBManual, setScoreBManual] = useState<number>(match.scoreB ?? 0);
  const scoreB = isPoints ? target - scoreA : scoreBManual;

  const pName  = (id: string) => tournament.players.find(p => p.id === id)?.name  ?? id;
  const pColor = (id: string) => tournament.players.find(p => p.id === id)?.avatarColor ?? '#888';

  const handleSave = () => {
    updateScore(tournament.id, roundNum, match.id, scoreA, scoreB);
    onClose();
  };

  const maxScore = isPoints ? target : 32;

  const ScoreGrid = ({ value, onChange }: { value: number; onChange: (v: number) => void }) => (
    <div className="grid grid-cols-5 gap-2">
      {Array.from({ length: maxScore + 1 }, (_, i) => (
        <button
          key={i}
          onClick={() => onChange(i)}
          className={`h-12 rounded-xl font-semibold text-[17px] font-tabular transition-all duration-150 active:scale-[0.94] ${
            i === value
              ? 'bg-ios-blue text-white'
              : 'bg-ios-surface text-ios-l1 active:bg-ios-elevated'
          }`}
        >
          {i}
        </button>
      ))}
    </div>
  );

  const TeamBlock = ({
    team,
    score,
    isAuto,
    onScoreChange,
  }: {
    team: [string, string];
    score: number;
    isAuto: boolean;
    onScoreChange?: (v: number) => void;
  }) => (
    <div className="bg-ios-card rounded-2xl p-4 space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        {team.map(id => (
          <div key={id} className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-full" style={{ backgroundColor: pColor(id) }} />
            <span className="font-medium text-ios-l1 text-[15px]">{pName(id)}</span>
          </div>
        ))}
      </div>

      <div className={`text-center text-[64px] font-bold leading-none font-tabular ${
        isAuto ? 'text-ios-l2' : 'text-ios-l1'
      }`}>
        {score}
      </div>

      {isAuto ? (
        <p className="text-center text-xs text-ios-l3">
          {target} − {target - score} = {score}
        </p>
      ) : onScoreChange ? (
        <ScoreGrid value={score} onChange={onScoreChange} />
      ) : null}
    </div>
  );

  return (
    <>
      {/* Grabber */}
      <div className="w-9 h-1 rounded-full bg-white/20 mx-auto mt-3 mb-1" />

      <div className="px-4 pb-6 space-y-3">
        <div className="flex items-center justify-between py-2">
          <p className="text-xs font-semibold text-ios-l2 uppercase tracking-wider">
            Court {match.courtNumber}
          </p>
          <button
            onClick={onClose}
            className="text-ios-blue text-[15px] font-medium active:opacity-60"
          >
            Cancel
          </button>
        </div>

        <TeamBlock
          team={match.teamA}
          score={scoreA}
          isAuto={false}
          onScoreChange={setScoreA}
        />

        <TeamBlock
          team={match.teamB}
          score={scoreB}
          isAuto={isPoints}
          onScoreChange={isPoints ? undefined : setScoreBManual}
        />

        <button
          onClick={handleSave}
          className="w-full bg-ios-green text-white font-semibold py-4 rounded-2xl flex items-center justify-center gap-2 text-[17px] active:scale-[0.98] transition-transform duration-150"
        >
          <Check size={20} strokeWidth={2.5} /> Save Score
        </button>
      </div>
    </>
  );
}

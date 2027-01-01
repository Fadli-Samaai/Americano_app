// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { HistoryScreen } from './HistoryScreen';
import type { Tournament } from '../types';

const mockDeleteTournament = vi.fn();
let mockTournaments: Tournament[] = [];

vi.mock('../store/tournamentStore', () => ({
  useTournamentStore: () => ({
    tournaments: mockTournaments,
    deleteTournament: mockDeleteTournament,
  }),
}));

function makeTournament(overrides: Partial<Tournament> = {}): Tournament {
  return {
    id: 'T1',
    name: 'Champions Cup',
    date: new Date().toISOString(),
    format: 'americano',
    scoringMode: 'points',
    targetPoints: 21,
    roundDurationSec: 720,
    courtsCount: 1,
    mexicanoPairingRule: 'balanced',
    status: 'completed',
    players: [],
    rounds: [],
    totalRounds: 7,
    balanceByLevel: false,
    genderOffset: 0.5,
    ...overrides,
  };
}

beforeEach(() => {
  mockTournaments = [];
  mockDeleteTournament.mockClear();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});

describe('HistoryScreen', () => {
  it('renders the History title', () => {
    render(<HistoryScreen onHeadToHead={vi.fn()} />);
    expect(screen.getByText('History')).toBeInTheDocument();
  });

  it('shows the "Head-to-Head" button', () => {
    render(<HistoryScreen onHeadToHead={vi.fn()} />);
    expect(screen.getByRole('button', { name: /head-to-head/i })).toBeInTheDocument();
  });

  it('"Head-to-Head" button calls onHeadToHead', () => {
    const onH2H = vi.fn();
    render(<HistoryScreen onHeadToHead={onH2H} />);
    fireEvent.click(screen.getByRole('button', { name: /head-to-head/i }));
    expect(onH2H).toHaveBeenCalledOnce();
  });

  it('shows empty state when no completed tournaments', () => {
    render(<HistoryScreen onHeadToHead={vi.fn()} />);
    expect(screen.getByText('No completed tournaments')).toBeInTheDocument();
    expect(screen.getByText(/finish a tournament to see it here/i)).toBeInTheDocument();
  });

  it('shows a completed tournament name', () => {
    mockTournaments = [makeTournament({ name: 'Champions Cup' })];
    render(<HistoryScreen onHeadToHead={vi.fn()} />);
    expect(screen.getByText('Champions Cup')).toBeInTheDocument();
  });

  it('shows tournament meta (format, players, rounds)', () => {
    mockTournaments = [makeTournament({ format: 'mexicano', players: [{id:'p1',name:'A',avatarColor:'#fff',groupIds:[],playtomicLevel:3}], totalRounds: 5 })];
    render(<HistoryScreen onHeadToHead={vi.fn()} />);
    expect(screen.getByText(/mexicano/i)).toBeInTheDocument();
    expect(screen.getByText(/1 players/i)).toBeInTheDocument();
    expect(screen.getByText(/5 rounds/i)).toBeInTheDocument();
  });

  it('delete button calls deleteTournament after confirmation', () => {
    mockTournaments = [makeTournament({ id: 'T1' })];
    render(<HistoryScreen onHeadToHead={vi.fn()} />);
    // Trash button is the only icon button inside the list row
    const trashBtn = screen.getByRole('button', { name: '' });
    fireEvent.click(trashBtn);
    expect(window.confirm).toHaveBeenCalled();
    expect(mockDeleteTournament).toHaveBeenCalledWith('T1');
  });

  it('does NOT delete if user cancels confirmation', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    mockTournaments = [makeTournament({ id: 'T1' })];
    render(<HistoryScreen onHeadToHead={vi.fn()} />);
    const trashBtn = screen.getByRole('button', { name: '' });
    fireEvent.click(trashBtn);
    expect(mockDeleteTournament).not.toHaveBeenCalled();
  });
});

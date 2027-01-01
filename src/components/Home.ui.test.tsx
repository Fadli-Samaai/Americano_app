// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Home } from './Home';
import type { Tournament } from '../types';

// ── Store mock ──────────────────────────────────────────────────────────────
const mockDeleteTournament = vi.fn();
const mockEndTournament = vi.fn();
const mockSetActiveTournament = vi.fn();

let mockTournaments: Tournament[] = [];

vi.mock('../store/tournamentStore', () => ({
  useTournamentStore: () => ({
    tournaments: mockTournaments,
    deleteTournament: mockDeleteTournament,
    endTournament: mockEndTournament,
    setActiveTournament: mockSetActiveTournament,
  }),
}));

// ── Helpers ─────────────────────────────────────────────────────────────────
function makeTournament(overrides: Partial<Tournament> = {}): Tournament {
  return {
    id: 'T1',
    name: 'Sunday Americano',
    date: new Date().toISOString(),
    format: 'americano',
    scoringMode: 'points',
    targetPoints: 21,
    roundDurationSec: 720,
    courtsCount: 1,
    mexicanoPairingRule: 'balanced',
    status: 'active',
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
  mockEndTournament.mockClear();
  mockSetActiveTournament.mockClear();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});

// ── Tests ────────────────────────────────────────────────────────────────────
describe('Home screen', () => {
  it('renders the app title', () => {
    render(<Home onNewTournament={vi.fn()} onResume={vi.fn()} />);
    expect(screen.getByText("Let's Play")).toBeInTheDocument();
    expect(screen.getByText('Americano')).toBeInTheDocument();
  });

  it('shows the "New Tournament" button', () => {
    render(<Home onNewTournament={vi.fn()} onResume={vi.fn()} />);
    expect(screen.getByRole('button', { name: /new tournament/i })).toBeInTheDocument();
  });

  it('"New Tournament" button calls onNewTournament', () => {
    const onNew = vi.fn();
    render(<Home onNewTournament={onNew} onResume={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /new tournament/i }));
    expect(onNew).toHaveBeenCalledOnce();
  });

  it('shows empty state when there are no tournaments', () => {
    render(<Home onNewTournament={vi.fn()} onResume={vi.fn()} />);
    expect(screen.getByText('No tournaments yet')).toBeInTheDocument();
    expect(screen.getByText(/tap new tournament to get started/i)).toBeInTheDocument();
  });

  it('shows a live tournament with its name and "Live" badge', () => {
    mockTournaments = [makeTournament({ name: 'Sunday Americano', status: 'active' })];
    render(<Home onNewTournament={vi.fn()} onResume={vi.fn()} />);
    expect(screen.getByText('Sunday Americano')).toBeInTheDocument();
    // "Live" appears as both the section label and the status badge
    expect(screen.getAllByText('Live').length).toBeGreaterThanOrEqual(2);
  });

  it('shows End and Delete buttons on a live tournament', () => {
    mockTournaments = [makeTournament({ status: 'active' })];
    render(<Home onNewTournament={vi.fn()} onResume={vi.fn()} />);
    // End = FlagTriangleRight icon button, Delete = Trash2 icon button
    // Both are icon-only, so query by their container role
    const buttons = screen.getAllByRole('button');
    // New Tournament + resume row + end + delete = at least 4 buttons
    expect(buttons.length).toBeGreaterThanOrEqual(4);
  });

  it('End button calls endTournament after confirmation', () => {
    mockTournaments = [makeTournament({ id: 'T1', status: 'active' })];
    render(<Home onNewTournament={vi.fn()} onResume={vi.fn()} />);
    // The end button is the one that calls endTournament via confirm
    // Find all buttons and click the flag (End) one — it is 3rd button
    // (New Tournament, resume, End, Delete)
    const allButtons = screen.getAllByRole('button');
    // End button is after the resume button (index 2)
    fireEvent.click(allButtons[2]);
    expect(window.confirm).toHaveBeenCalled();
    expect(mockEndTournament).toHaveBeenCalledWith('T1');
  });

  it('Delete button calls deleteTournament after confirmation', () => {
    mockTournaments = [makeTournament({ id: 'T1', status: 'active' })];
    render(<Home onNewTournament={vi.fn()} onResume={vi.fn()} />);
    const allButtons = screen.getAllByRole('button');
    // Delete button is index 3
    fireEvent.click(allButtons[3]);
    expect(window.confirm).toHaveBeenCalled();
    expect(mockDeleteTournament).toHaveBeenCalledWith('T1');
  });

  it('does NOT call endTournament if user cancels confirmation', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    mockTournaments = [makeTournament({ id: 'T1', status: 'active' })];
    render(<Home onNewTournament={vi.fn()} onResume={vi.fn()} />);
    const allButtons = screen.getAllByRole('button');
    fireEvent.click(allButtons[2]);
    expect(mockEndTournament).not.toHaveBeenCalled();
  });

  it('shows completed tournament with "Done" badge in Recent section', () => {
    mockTournaments = [makeTournament({ name: 'Old Cup', status: 'completed' })];
    render(<Home onNewTournament={vi.fn()} onResume={vi.fn()} />);
    expect(screen.getByText('Old Cup')).toBeInTheDocument();
    expect(screen.getByText('Done')).toBeInTheDocument();
    expect(screen.getByText(/recent/i)).toBeInTheDocument();
  });

  it('resume button on live tournament calls onResume and setActiveTournament', () => {
    mockTournaments = [makeTournament({ id: 'T1', status: 'active' })];
    const onResume = vi.fn();
    render(<Home onNewTournament={vi.fn()} onResume={onResume} />);
    // Resume is the first button inside the row (the flex-1 clickable area)
    const allButtons = screen.getAllByRole('button');
    fireEvent.click(allButtons[1]); // index 0 = New Tournament, index 1 = resume
    expect(mockSetActiveTournament).toHaveBeenCalledWith('T1');
    expect(onResume).toHaveBeenCalledOnce();
  });
});

// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TournamentSetup } from './TournamentSetup';

const mockCreateTournament = vi.fn(() => 'T1');
const mockStartTournament = vi.fn();
const mockSetActiveTournament = vi.fn();

vi.mock('../../store/tournamentStore', () => ({
  useTournamentStore: () => ({
    createTournament: mockCreateTournament,
    startTournament: mockStartTournament,
    setActiveTournament: mockSetActiveTournament,
  }),
}));

beforeEach(() => {
  mockCreateTournament.mockClear();
  mockStartTournament.mockClear();
  mockSetActiveTournament.mockClear();
});

describe('TournamentSetup wizard', () => {
  it('renders the Setup step title', () => {
    render(<TournamentSetup onStart={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByText('Setup')).toBeInTheDocument();
  });

  it('shows "Cancel" back button on step 0', () => {
    render(<TournamentSetup onStart={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
  });

  it('"Cancel" calls onCancel', () => {
    const onCancel = vi.fn();
    render(<TournamentSetup onStart={vi.fn()} onCancel={onCancel} />);
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('Continue button is disabled when tournament name is empty', () => {
    render(<TournamentSetup onStart={vi.fn()} onCancel={vi.fn()} />);
    const continueBtn = screen.getByRole('button', { name: /continue/i });
    expect(continueBtn).toBeDisabled();
  });

  it('Continue button is enabled after typing a tournament name', () => {
    render(<TournamentSetup onStart={vi.fn()} onCancel={vi.fn()} />);
    const input = screen.getByPlaceholderText(/sunday americano/i);
    fireEvent.change(input, { target: { value: 'My Cup' } });
    const continueBtn = screen.getByRole('button', { name: /continue/i });
    expect(continueBtn).not.toBeDisabled();
  });

  it('advances to the Players step after clicking Continue', () => {
    render(<TournamentSetup onStart={vi.fn()} onCancel={vi.fn()} />);
    const input = screen.getByPlaceholderText(/sunday americano/i);
    fireEvent.change(input, { target: { value: 'My Cup' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByText('Players')).toBeInTheDocument();
  });

  it('shows the "< Setup" back button on step 1', () => {
    render(<TournamentSetup onStart={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText(/sunday americano/i), { target: { value: 'X' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByRole('button', { name: /setup/i })).toBeInTheDocument();
  });

  it('"< Setup" on step 1 goes back to step 0', () => {
    render(<TournamentSetup onStart={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText(/sunday americano/i), { target: { value: 'X' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    fireEvent.click(screen.getByRole('button', { name: /setup/i }));
    expect(screen.getByText('Setup')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/sunday americano/i)).toBeInTheDocument();
  });

  it('shows four format options (Americano, Mexicano, Mixed, Team)', () => {
    render(<TournamentSetup onStart={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByText('Americano')).toBeInTheDocument();
    expect(screen.getByText('Mexicano')).toBeInTheDocument();
    expect(screen.getByText('Mixed')).toBeInTheDocument();
    expect(screen.getByText('Team')).toBeInTheDocument();
  });

  it('shows Balance toggle when Mexicano format is selected', () => {
    render(<TournamentSetup onStart={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByText('Mexicano'));
    expect(screen.getByText('Balance by Playtomic Level')).toBeInTheDocument();
  });

  it('Balance toggle is hidden for Americano with 1 court (default)', () => {
    render(<TournamentSetup onStart={vi.fn()} onCancel={vi.fn()} />);
    // Default is Americano + 1 court → should NOT show balance toggle
    expect(screen.queryByText('Balance by Playtomic Level')).not.toBeInTheDocument();
  });

  it('shows Gender Pace Offset control after enabling Balance toggle', () => {
    render(<TournamentSetup onStart={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByText('Mexicano'));
    // Find and click the toggle switch
    const toggle = screen.getByRole('button', { name: '' });
    // The toggle is after the Balance label; click the first unnamed button in the balance row
    const allBtns = screen.getAllByRole('button');
    // Find the toggle: it's the one right after "Balance by Playtomic Level"
    const balanceSection = screen.getByText('Balance by Playtomic Level').closest('div');
    const toggleBtn = balanceSection?.parentElement?.querySelector('button') as HTMLElement;
    if (toggleBtn) fireEvent.click(toggleBtn);
    expect(screen.getByText('Gender Pace Offset')).toBeInTheDocument();
  });

  it('shows player input fields on the Players step', () => {
    render(<TournamentSetup onStart={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText(/sunday americano/i), { target: { value: 'X' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByPlaceholderText('Player 1')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Player 2')).toBeInTheDocument();
  });

  it('"Add Player" button adds a new player row', () => {
    render(<TournamentSetup onStart={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText(/sunday americano/i), { target: { value: 'X' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    fireEvent.click(screen.getByRole('button', { name: /add player/i }));
    expect(screen.getByPlaceholderText('Player 5')).toBeInTheDocument();
  });

  it('Continue on Players step is disabled with fewer than 4 named players', () => {
    render(<TournamentSetup onStart={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText(/sunday americano/i), { target: { value: 'X' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    // No names entered → disabled
    expect(screen.getByRole('button', { name: /continue/i })).toBeDisabled();
  });

  it('Continue on Players step is enabled with 4 named players', () => {
    render(<TournamentSetup onStart={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText(/sunday americano/i), { target: { value: 'X' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    ['Player 1','Player 2','Player 3','Player 4'].forEach((placeholder, i) => {
      fireEvent.change(screen.getByPlaceholderText(`Player ${i + 1}`), { target: { value: `P${i + 1}` } });
    });
    expect(screen.getByRole('button', { name: /continue/i })).not.toBeDisabled();
  });
});

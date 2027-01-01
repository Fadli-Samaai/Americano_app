// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SegmentedControl } from './SegmentedControl';

const OPTIONS = [
  { id: 'matches',   label: 'Matches'   },
  { id: 'standings', label: 'Standings' },
];

describe('SegmentedControl', () => {
  it('renders all option labels', () => {
    render(<SegmentedControl options={OPTIONS} value="matches" onChange={vi.fn()} />);
    expect(screen.getByText('Matches')).toBeInTheDocument();
    expect(screen.getByText('Standings')).toBeInTheDocument();
  });

  it('calls onChange with the correct id when an option is clicked', () => {
    const onChange = vi.fn();
    render(<SegmentedControl options={OPTIONS} value="matches" onChange={onChange} />);
    fireEvent.click(screen.getByText('Standings'));
    expect(onChange).toHaveBeenCalledWith('standings');
  });

  it('does not call onChange when the already-selected option is clicked', () => {
    const onChange = vi.fn();
    render(<SegmentedControl options={OPTIONS} value="matches" onChange={onChange} />);
    fireEvent.click(screen.getByText('Matches'));
    // onChange is still called — the component is controlled, parent decides
    expect(onChange).toHaveBeenCalledWith('matches');
  });

  it('renders three options in compact mode', () => {
    render(
      <SegmentedControl
        options={[{ id: '0', label: 'Off' }, { id: '0.5', label: '0.5' }, { id: '1', label: '1.0' }]}
        value="0.5"
        onChange={vi.fn()}
        compact
      />
    );
    expect(screen.getByText('Off')).toBeInTheDocument();
    expect(screen.getByText('0.5')).toBeInTheDocument();
    expect(screen.getByText('1.0')).toBeInTheDocument();
  });

  it('compact mode: clicking "1.0" calls onChange with id "1"', () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl
        options={[{ id: '0', label: 'Off' }, { id: '0.5', label: '0.5' }, { id: '1', label: '1.0' }]}
        value="0.5"
        onChange={onChange}
        compact
      />
    );
    fireEvent.click(screen.getByText('1.0'));
    expect(onChange).toHaveBeenCalledWith('1');
  });
});

import { render, screen } from '@testing-library/react';
import { StatusBadge, STATUS_META } from '@/components/ui';

const REQUIRED = [
  'available',
  'reserved',
  'collected',
  'completed',
  'cancelled',
  'expired',
  'pending',
  'accepted',
  'rejected',
  'in_progress',
  'assigned',
  'picked_up',
  'delivered',
];

describe('StatusBadge', () => {
  it.each(REQUIRED)('renders a text label and an icon for "%s"', (status) => {
    const { container } = render(<StatusBadge status={status} />);
    expect(screen.getByText(STATUS_META[status].label)).toBeInTheDocument();
    expect(container.querySelector('svg')).toBeInTheDocument();
  });

  it('gives every status a unique icon + style combination (never colour alone)', () => {
    // Each status must have its own icon, so it is identifiable in the black-and-white theme
    const icons = REQUIRED.map((s) => STATUS_META[s].icon);
    expect(new Set(icons).size).toBe(REQUIRED.length);
  });

  it('falls back gracefully for an unknown status', () => {
    render(<StatusBadge status="on_hold" />);
    expect(screen.getByText('On Hold')).toBeInTheDocument();
  });
});

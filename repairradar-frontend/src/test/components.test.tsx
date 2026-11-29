import { describe, it, expect } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { PriorityBadge, StatusBadge, CategoryBadge } from '@/components/ui/AppBadge';

describe('UI Primitives and State Components', () => {
  it('renders EmptyState without fake data', () => {
    render(
      <EmptyState
        title="No work orders available"
        description="Assigned orders will appear here once dispatched."
      />
    );
    expect(screen.getByText('No work orders available')).toBeInTheDocument();
    expect(screen.getByText('Assigned orders will appear here once dispatched.')).toBeInTheDocument();
  });

  it('renders ErrorState with retry button', () => {
    let retried = false;
    render(
      <ErrorState
        message="Failed to connect to backend service"
        onRetry={() => {
          retried = true;
        }}
      />
    );
    expect(screen.getByText('Failed to connect to backend service')).toBeInTheDocument();
    const retryBtn = screen.getByRole('button', { name: /retry/i });
    expect(retryBtn).toBeInTheDocument();
    retryBtn.click();
    expect(retried).toBe(true);
  });

  it('renders PriorityBadge correctly for critical, high, medium, low', () => {
    const { rerender } = render(<PriorityBadge priority="critical" />);
    expect(screen.getByText(/critical/i)).toBeInTheDocument();

    rerender(<PriorityBadge priority="high" />);
    expect(screen.getByText(/high/i)).toBeInTheDocument();

    rerender(<PriorityBadge priority="medium" />);
    expect(screen.getByText(/medium/i)).toBeInTheDocument();

    rerender(<PriorityBadge priority="low" />);
    expect(screen.getByText(/low/i)).toBeInTheDocument();
  });

  it('renders StatusBadge with human-readable labels', () => {
    const { rerender } = render(<StatusBadge status="in_progress" />);
    expect(screen.getByText(/in progress/i)).toBeInTheDocument();

    rerender(<StatusBadge status="resolved" />);
    expect(screen.getByText(/resolved/i)).toBeInTheDocument();

    rerender(<StatusBadge status="closed" />);
    expect(screen.getByText(/closed/i)).toBeInTheDocument();
  });

  it('renders CategoryBadge with industrial classifications', () => {
    const { rerender } = render(<CategoryBadge category="hydraulic" />);
    expect(screen.getByText(/hydraulic/i)).toBeInTheDocument();

    rerender(<CategoryBadge category="electrical" />);
    expect(screen.getByText(/electrical/i)).toBeInTheDocument();

    rerender(<CategoryBadge category="mechanical" />);
    expect(screen.getByText(/mechanical/i)).toBeInTheDocument();
  });
});

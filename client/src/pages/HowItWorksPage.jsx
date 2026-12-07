import { Link } from 'react-router-dom';
import { STEPS } from '@/features/public/content';
import { Button, Card, StatusBadge } from '@/components/ui';

const LIFECYCLES = [
  {
    title: 'Donation',
    statuses: ['draft', 'available', 'reserved', 'collected', 'completed'],
    note: 'A listing can also be cancelled by the donor, or expire automatically after its use-by time.',
  },
  {
    title: 'Request',
    statuses: ['pending', 'accepted', 'in_progress', 'completed'],
    note: 'The donor can reject a pending request; the recipient can cancel while it is pending.',
  },
  {
    title: 'Delivery',
    statuses: ['assigned', 'picked_up', 'delivered'],
    note: 'A volunteer can cancel a task before pickup, and it returns to the open pool.',
  },
];

export default function HowItWorksPage() {
  return (
    <div className="container-page max-w-5xl py-12">
      <h1 className="text-3xl">How it works</h1>
      <p className="mt-3 max-w-2xl text-lg text-fg-muted">
        Three roles, one shared timeline. Every step is recorded, so donors, recipients and volunteers always see
        the same status.
      </p>

      <ol className="mt-10 space-y-6">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <Card as="article" className="flex gap-5 p-6">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-xl font-bold text-accent-fg">
                {i + 1}
              </span>
              <div>
                <h2 className="flex items-center gap-2 text-xl">
                  <s.icon aria-hidden="true" className="h-5 w-5 text-fg-muted" />
                  {s.title}
                </h2>
                <p className="mt-2 text-fg-muted">{s.text}</p>
              </div>
            </Card>
          </li>
        ))}
      </ol>

      <h2 className="mt-14 text-2xl">Status at every step</h2>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {LIFECYCLES.map((l) => (
          <Card key={l.title} as="article" className="p-5">
            <h3 className="text-lg">{l.title}</h3>
            <ol className="mt-3 flex flex-wrap items-center gap-2" aria-label={`${l.title} status order`}>
              {l.statuses.map((s, i) => (
                <li key={s} className="flex items-center gap-2">
                  <StatusBadge status={s} />
                  {i < l.statuses.length - 1 && <span aria-hidden="true">→</span>}
                </li>
              ))}
            </ol>
            <p className="mt-3 text-sm text-fg-muted">{l.note}</p>
          </Card>
        ))}
      </div>

      <div className="mt-12 flex flex-wrap gap-3">
        <Button as={Link} to="/register?role=donor">
          Donate food
        </Button>
        <Button as={Link} to="/register?role=recipient" variant="secondary">
          Register your NGO
        </Button>
        <Button as={Link} to="/register?role=volunteer" variant="ghost">
          Volunteer
        </Button>
      </div>
    </div>
  );
}

import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Building2, ChevronDown, Package, Utensils } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { FAQ, ROLE_CARDS, STEPS } from '@/features/public/content';
import { publicApi } from '@/services/publicApi';
import { formatNumber } from '@/lib/utils';
import { Button, Card, Skeleton } from '@/components/ui';

function useCtaTargets() {
  const { isAuthenticated, role } = useAuth();
  if (isAuthenticated && role === 'donor') return { donate: '/donor/donations/new', find: '/donor' };
  if (isAuthenticated && role === 'recipient') return { donate: '/recipient', find: '/recipient/browse' };
  if (isAuthenticated) return { donate: `/${role}`, find: `/${role}` };
  return { donate: '/register?role=donor', find: '/register?role=recipient' };
}

function ImpactStats() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['public', 'stats'],
    queryFn: publicApi.stats,
    staleTime: 5 * 60 * 1000,
    retry: 0,
  });

  const items = [
    { label: 'Meals redistributed', value: data?.mealsRedistributed, icon: Utensils },
    { label: 'Active donations', value: data?.activeDonations, icon: Package },
    { label: 'Partner NGOs', value: data?.partnerNgos, icon: Building2 },
  ];

  return (
    <section aria-labelledby="impact-heading" className="border-y border-border bg-surface">
      <div className="container-page py-12">
        <h2 id="impact-heading" className="text-center text-2xl">
          Live impact
        </h2>
        {isError ? (
          <p className="mt-4 text-center text-sm text-fg-muted">
            Live figures are unavailable right now. Every listing, request and delivery on the platform is counted here.
          </p>
        ) : (
          <dl className="mt-8 grid gap-4 sm:grid-cols-3">
            {items.map(({ label, value, icon: Icon }) => (
              <div key={label} className="flex flex-col-reverse rounded-lg border border-border bg-bg p-6 text-center">
                <dt className="mt-1 text-sm text-fg-muted">{label}</dt>
                <dd className="text-4xl font-bold tabular-nums">
                  <Icon aria-hidden="true" className="mx-auto mb-2 h-6 w-6 text-accent" />
                  {isLoading ? <Skeleton className="mx-auto h-10 w-24" /> : formatNumber(value)}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  );
}

export default function LandingPage() {
  const cta = useCtaTargets();

  return (
    <>
      {/* Hero */}
      <section className="container-page grid items-center gap-10 py-16 lg:grid-cols-2 lg:py-24">
        <div>
          <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-sm text-fg-muted">
            <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
            Geo-aware surplus food network
          </p>
          <h1 className="text-3xl sm:text-4xl">Turn surplus food into meals, not waste.</h1>
          <p className="mt-4 max-w-xl text-lg text-fg-muted">
            FoodShare connects restaurants, hotels, hostels, events and households with NGOs nearby, and with
            volunteers who move the food the last mile.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button as={Link} to={cta.donate} size="lg">
              <Utensils aria-hidden="true" className="h-5 w-5" />
              Donate food
            </Button>
            <Button as={Link} to={cta.find} size="lg" variant="secondary">
              Find food nearby
              <ArrowRight aria-hidden="true" className="h-5 w-5" />
            </Button>
          </div>
        </div>
        <div aria-hidden="true" className="relative hidden lg:block">
          <div className="space-y-4">
            {STEPS.map((s, i) => (
              <Card key={s.title} as="div" className={i === 1 ? 'ml-12 flex gap-4 p-5' : 'flex gap-4 p-5'}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-soft">
                  <s.icon className="h-5 w-5 text-accent" />
                </span>
                <div>
                  <p className="font-semibold">{s.title}</p>
                  <p className="mt-1 line-clamp-2 text-sm text-fg-muted">{s.text}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section aria-labelledby="how-heading" className="container-page py-12">
        <h2 id="how-heading" className="text-center text-2xl">
          How it works
        </h2>
        <ol className="mt-8 grid gap-6 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <Card as="article" className="h-full p-6">
                <div className="mb-4 flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-lg font-bold text-accent-fg">
                    {i + 1}
                  </span>
                  <s.icon aria-hidden="true" className="h-6 w-6 text-fg-muted" />
                </div>
                <h3 className="text-lg">{s.title}</h3>
                <p className="mt-2 text-sm text-fg-muted">{s.text}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <ImpactStats />

      {/* Role cards */}
      <section aria-labelledby="roles-heading" className="container-page py-16">
        <h2 id="roles-heading" className="text-center text-2xl">
          Choose how you help
        </h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {ROLE_CARDS.map((r) => (
            <Card key={r.role} as="article" className="flex flex-col p-6">
              <r.icon aria-hidden="true" className="mb-3 h-8 w-8 text-accent" />
              <h3 className="text-xl">{r.title}</h3>
              <p className="mt-2 text-sm text-fg-muted">{r.text}</p>
              <ul className="mt-4 flex-1 list-inside list-disc space-y-1 text-sm">
                {r.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
              <Button as={Link} to={`/register?role=${r.role}`} variant="secondary" className="mt-6">
                {r.cta}
              </Button>
            </Card>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="faq-heading" className="container-page max-w-3xl pb-16">
        <h2 id="faq-heading" className="text-center text-2xl">
          Frequently asked questions
        </h2>
        <div className="mt-8 divide-y divide-border rounded-lg border border-border bg-surface">
          {FAQ.map((f) => (
            <details key={f.q} className="group px-5">
              <summary className="flex min-h-touch cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium [&::-webkit-details-marker]:hidden">
                {f.q}
                <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <p className="pb-4 text-sm text-fg-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-accent text-accent-fg">
        <div className="container-page flex flex-col items-center gap-4 py-12 text-center">
          <h2 className="text-2xl text-accent-fg">Have food to share, or people to feed?</h2>
          <p className="max-w-xl opacity-90">Join in a couple of minutes. It is free for everyone.</p>
          <Button as={Link} to="/register" variant="secondary" size="lg">
            Create your account
          </Button>
        </div>
      </section>
    </>
  );
}

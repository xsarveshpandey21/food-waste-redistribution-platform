import { Link } from 'react-router-dom';
import { Lock, MapPinned, ShieldAlert, Timer } from 'lucide-react';
import { FOOD_SAFETY_DISCLAIMER } from '@/lib/constants';
import { Button, Card } from '@/components/ui';

const PRINCIPLES = [
  {
    icon: MapPinned,
    title: 'Nearby first',
    text: 'Listings are matched by distance, so food travels the shortest route while it is still fresh.',
  },
  {
    icon: Timer,
    title: 'Time-aware',
    text: 'Every listing has a use-by deadline. Expired listings are closed automatically.',
  },
  {
    icon: Lock,
    title: 'Private by default',
    text: 'Exact addresses and phone numbers are shared only after a donor approves a request.',
  },
];

export default function AboutPage() {
  return (
    <div className="container-page max-w-4xl py-12">
      <h1 className="text-3xl">About FoodShare</h1>
      <p className="mt-4 text-lg text-fg-muted">
        Large amounts of edible food are thrown away every day by restaurants, hotels, hostels, caterers and
        households, while shelters and community kitchens nearby struggle to feed everyone. FoodShare is a
        coordination platform that closes that gap.
      </p>
      <p className="mt-4 text-fg-muted">
        Donors publish surplus food with a pickup point and a use-by time. NGOs and recipient organisations find
        listings near them and request what they can use. Donors approve requests, and volunteers handle pickup and
        delivery, updating the status at each step so everyone knows where the food is. Administrators moderate the
        platform and handle complaints.
      </p>

      <h2 className="mt-12 text-2xl">Principles</h2>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {PRINCIPLES.map((p) => (
          <Card key={p.title} as="article" className="p-5">
            <p.icon aria-hidden="true" className="mb-3 h-6 w-6 text-accent" />
            <h3 className="text-lg">{p.title}</h3>
            <p className="mt-1 text-sm text-fg-muted">{p.text}</p>
          </Card>
        ))}
      </div>

      <Card as="section" aria-labelledby="safety-heading" className="mt-12 p-6">
        <h2 id="safety-heading" className="flex items-center gap-2 text-xl">
          <ShieldAlert aria-hidden="true" className="h-6 w-6" />
          What FoodShare does not do
        </h2>
        <p className="mt-3 text-fg-muted">{FOOD_SAFETY_DISCLAIMER}</p>
        <p className="mt-3 text-fg-muted">
          FoodShare does not run a delivery fleet, perform lab testing or provide legal certification. It coordinates
          and tracks redistribution between people and organisations who choose to take part.
        </p>
      </Card>

      <div className="mt-12 flex flex-wrap gap-3">
        <Button as={Link} to="/register">
          Join FoodShare
        </Button>
        <Button as={Link} to="/how-it-works" variant="secondary">
          See how it works
        </Button>
      </div>
    </div>
  );
}

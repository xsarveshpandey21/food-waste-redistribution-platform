import { Building2, Truck, Utensils, MapPin, CheckCircle2 } from 'lucide-react';

export const STEPS = [
  {
    icon: Utensils,
    title: 'Donors list surplus food',
    text: 'Restaurants, hotels, hostels, events and households post what is left over, how much, and until when it is good, with a pickup point on the map.',
  },
  {
    icon: MapPin,
    title: 'NGOs find and request it',
    text: 'Recipient organisations see listings near them, filter by distance and category, and request the quantity they can use. The donor approves.',
  },
  {
    icon: CheckCircle2,
    title: 'Volunteers deliver it',
    text: 'A volunteer accepts the pickup (or the NGO collects it), updates the status at each step, and the recipient confirms receipt.',
  },
];

export const ROLE_CARDS = [
  {
    role: 'donor',
    icon: Utensils,
    title: 'Donor',
    text: 'Restaurants, caterers, hostels, event organisers and households with food to spare.',
    points: ['Post a listing in a minute', 'Approve who receives it', 'Track every pickup'],
    cta: 'Join as a donor',
  },
  {
    role: 'recipient',
    icon: Building2,
    title: 'NGO / Recipient',
    text: 'Shelters, community kitchens and organisations that feed people.',
    points: ['Find food near you', 'Request what you can use', 'Choose self-pickup or delivery'],
    cta: 'Join as an NGO',
  },
  {
    role: 'volunteer',
    icon: Truck,
    title: 'Volunteer',
    text: 'People with a little time and a way to get around.',
    points: ['See pickups near you', 'Accept a task', 'Update status as you go'],
    cta: 'Join as a volunteer',
  },
];

export const FAQ = [
  {
    q: 'Does FoodShare check that food is safe to eat?',
    a: 'No. FoodShare coordinates redistribution only and does not certify food safety. Donors should only list food that is fit to eat, stored properly and within its use-by time, and recipients should check food on receipt.',
  },
  {
    q: 'Who can see my address and phone number?',
    a: 'Before a request is approved, others see only an approximate area. Exact pickup address and phone number are shared with the recipient and the assigned volunteer after the donor approves a request.',
  },
  {
    q: 'What happens when a listing passes its use-by time?',
    a: 'It is automatically marked as expired and can no longer be requested.',
  },
  {
    q: 'Can an NGO collect food itself instead of waiting for a volunteer?',
    a: 'Yes. After approval, the recipient can choose self-pickup, or leave the task open for a volunteer to accept.',
  },
  {
    q: 'Does it cost anything?',
    a: 'No. The platform is free for donors, recipients and volunteers.',
  },
];

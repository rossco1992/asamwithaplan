/**
 * Demo-only event type catalog. Shared fields (date, location, headcount, vibe)
 * stay the same shape; each type supplies its own questions, milestones, and copy.
 * Production never imports this for API/DB behavior.
 */

import type { MilestoneTemplate } from '@/lib/demo/templates';
import { MILESTONE_TEMPLATES as WEDDING_MILESTONES } from '@/lib/demo/templates';

export type DemoEventTypeId = 'wedding' | 'birthday' | 'baby_shower';

export interface DemoTimelineWeek {
  weekLabel: string;
  phase: string;
  tasks: { title: string; priority: 'urgent' | 'this-week' | 'upcoming' }[];
}

export interface DemoStyleOption {
  value: string;
  label: string;
  desc: string;
}

export interface DemoEventCopy {
  /** Noun for the plan: wedding, birthday, baby shower */
  eventNoun: string;
  dateLabel: string;
  dateHintSet: string;
  dateHintChange: string;
  countdownPast: string;
  mapA11y: string;
  mapStart: string;
  mapFinish: string;
  mapStartA11y: string;
  mapStartIcon: 'diamond-outline' | 'sparkles-outline';
  mapFinishIcon: 'heart' | 'flag' | 'gift';
  collaborator: string;
  collaborators: string;
  inviteCta: string;
  joinHeading: string;
  joinSubheading: string;
  joinBack: string;
  shareInvite: (code: string) => string;
  leaveConfirm: string;
  removeConfirm: (name: string) => string;
  sizeLabel: string;
  sizePlaceholder: string;
  styleLabel: string;
  guestsMeta: (count: number, style: string) => string;
}

export interface DemoEventTypeConfig {
  id: DemoEventTypeId;
  label: string;
  shortLabel: string;
  blurb: string;
  /** Ionicons name for the picker card */
  icon: 'heart-outline' | 'balloon-outline' | 'gift-outline';
  onboarding: {
    heading: string;
    subheading: string;
    showHonoree: boolean;
    honoreeLabel: string;
    honoreePlaceholder: string;
    styleOptions: DemoStyleOption[];
  };
  copy: DemoEventCopy;
  milestones: readonly MilestoneTemplate[];
  sampleTimeline: DemoTimelineWeek[];
}

const BIRTHDAY_MILESTONES: readonly MilestoneTemplate[] = [
  {
    key: 'set-budget',
    title: 'Set a party budget',
    offsetWeeks: 12,
    tasks: ['Agree on a total spend', 'Decide who chips in', 'Pick your top three priorities'],
  },
  {
    key: 'guest-list',
    title: 'Draft the guest list',
    offsetWeeks: 10,
    tasks: ['List who to invite', 'Settle a headcount', 'Collect contact details'],
  },
  {
    key: 'book-venue',
    title: 'Book the venue',
    offsetWeeks: 9,
    tasks: ['Shortlist two or three spots', 'Check the date and capacity', 'Reserve and pay the deposit'],
  },
  {
    key: 'theme-decor',
    title: 'Pick a theme and decor',
    offsetWeeks: 8,
    tasks: ['Choose a theme or color story', 'Order balloons and tableware', 'Plan a photo moment'],
  },
  {
    key: 'food-drink',
    title: 'Plan food and drinks',
    offsetWeeks: 7,
    tasks: ['Decide catering vs DIY', 'Confirm dietary needs', 'Order cake or dessert'],
  },
  {
    key: 'invitations',
    title: 'Send invitations',
    offsetWeeks: 6,
    tasks: ['Write the invite', 'Send digital or print', 'Set an RSVP date'],
  },
  {
    key: 'entertainment',
    title: 'Book entertainment',
    offsetWeeks: 5,
    tasks: ['Playlist, DJ, or activity', 'Confirm timing', 'Share a contact for the day'],
  },
  {
    key: 'gifts-favors',
    title: 'Arrange gifts and favors',
    offsetWeeks: 3,
    tasks: ['Decide on a gift list or registry', 'Order party favors if any', 'Set up a gift table plan'],
  },
  {
    key: 'final-headcount',
    title: 'Confirm the final headcount',
    offsetWeeks: 2,
    tasks: ['Chase missing RSVPs', 'Tell the venue or caterer'],
  },
  {
    key: 'day-of-run',
    title: 'Share the day-of run sheet',
    offsetWeeks: 1,
    tasks: ['Write arrival and cake timing', 'Assign helpers', 'Pack a day-of kit'],
  },
];

const BABY_SHOWER_MILESTONES: readonly MilestoneTemplate[] = [
  {
    key: 'set-budget',
    title: 'Set a shower budget',
    offsetWeeks: 14,
    tasks: ['Agree on a spend', 'Split costs with co-hosts', 'Note must-haves vs nice-to-haves'],
  },
  {
    key: 'guest-list',
    title: 'Build the guest list',
    offsetWeeks: 12,
    tasks: ['Ask the parents who to include', 'Settle a headcount', 'Collect addresses'],
  },
  {
    key: 'book-venue',
    title: 'Book the space',
    offsetWeeks: 11,
    tasks: ['Home, restaurant, or hall', 'Confirm date and capacity', 'Reserve if needed'],
  },
  {
    key: 'registry',
    title: 'Set up the baby registry',
    offsetWeeks: 10,
    tasks: ['Help pick stores or sites', 'Share the registry link', 'Keep a thank-you list ready'],
  },
  {
    key: 'theme-decor',
    title: 'Choose theme and decor',
    offsetWeeks: 9,
    tasks: ['Pick a theme', 'Order balloons and banners', 'Plan a gift table'],
  },
  {
    key: 'invitations',
    title: 'Send shower invitations',
    offsetWeeks: 8,
    tasks: ['Write the invite', 'Include registry details', 'Set an RSVP date'],
  },
  {
    key: 'menu',
    title: 'Plan the menu',
    offsetWeeks: 6,
    tasks: ['Brunch, tea, or bites', 'Note dietary needs', 'Order cake or cupcakes'],
  },
  {
    key: 'games-activities',
    title: 'Plan games and activities',
    offsetWeeks: 5,
    tasks: ['Pick two or three games', 'Gather prizes', 'Assign a host for each'],
  },
  {
    key: 'final-headcount',
    title: 'Confirm the final headcount',
    offsetWeeks: 2,
    tasks: ['Chase RSVPs', 'Adjust food and seating'],
  },
  {
    key: 'day-of-run',
    title: 'Share the shower run of show',
    offsetWeeks: 1,
    tasks: ['Arrival, games, gifts, cake', 'Assign helpers', 'Pack cards and pens for thank-yous'],
  },
];

const WEDDING_SAMPLE: DemoTimelineWeek[] = [
  {
    weekLabel: 'This week',
    phase: 'Getting started',
    tasks: [
      { title: 'Confirm your venue shortlist', priority: 'urgent' },
      { title: 'Share the plan with your partner', priority: 'this-week' },
      { title: 'Sketch a rough budget together', priority: 'this-week' },
    ],
  },
  {
    weekLabel: 'Next week',
    phase: 'Vendors',
    tasks: [
      { title: 'Request photographer quotes', priority: 'upcoming' },
      { title: 'Tour your top two venues', priority: 'upcoming' },
    ],
  },
  {
    weekLabel: 'In 3 weeks',
    phase: 'Guests',
    tasks: [
      { title: 'Draft the guest list together', priority: 'upcoming' },
      { title: 'Collect mailing addresses', priority: 'upcoming' },
    ],
  },
];

const BIRTHDAY_SAMPLE: DemoTimelineWeek[] = [
  {
    weekLabel: 'This week',
    phase: 'Getting started',
    tasks: [
      { title: 'Lock a date that works for the guest of honor', priority: 'urgent' },
      { title: 'Share the plan with a co-host', priority: 'this-week' },
      { title: 'Set a rough budget', priority: 'this-week' },
    ],
  },
  {
    weekLabel: 'Next week',
    phase: 'Party pieces',
    tasks: [
      { title: 'Shortlist venues or home setup', priority: 'upcoming' },
      { title: 'Start the guest list', priority: 'upcoming' },
    ],
  },
  {
    weekLabel: 'In 3 weeks',
    phase: 'Details',
    tasks: [
      { title: 'Order cake and decor', priority: 'upcoming' },
      { title: 'Send invitations', priority: 'upcoming' },
    ],
  },
];

const BABY_SHOWER_SAMPLE: DemoTimelineWeek[] = [
  {
    weekLabel: 'This week',
    phase: 'Getting started',
    tasks: [
      { title: 'Confirm a date with the parents', priority: 'urgent' },
      { title: 'Invite a co-host to the plan', priority: 'this-week' },
      { title: 'Sketch a shower budget', priority: 'this-week' },
    ],
  },
  {
    weekLabel: 'Next week',
    phase: 'Registry & space',
    tasks: [
      { title: 'Help set up the baby registry', priority: 'upcoming' },
      { title: 'Book or clear the shower space', priority: 'upcoming' },
    ],
  },
  {
    weekLabel: 'In 3 weeks',
    phase: 'Guests',
    tasks: [
      { title: 'Send shower invitations', priority: 'upcoming' },
      { title: 'Pick two shower games', priority: 'upcoming' },
    ],
  },
];

export const DEMO_EVENT_TYPES: Record<DemoEventTypeId, DemoEventTypeConfig> = {
  wedding: {
    id: 'wedding',
    label: 'Wedding',
    shortLabel: 'Wedding',
    blurb: 'From engaged to "I do" — venues, vendors, and the big day.',
    icon: 'heart-outline',
    onboarding: {
      heading: 'Tell Sam about\nyour wedding.',
      subheading: 'A few details is all she needs to build your week-by-week plan.',
      showHonoree: false,
      honoreeLabel: '',
      honoreePlaceholder: '',
      styleOptions: [
        { value: 'intimate', label: 'Intimate', desc: 'Under 50 guests' },
        { value: 'standard', label: 'Standard', desc: '50–150 guests' },
        { value: 'large', label: 'Large affair', desc: '150+ guests' },
      ],
    },
    copy: {
      eventNoun: 'wedding',
      dateLabel: 'Wedding date',
      dateHintSet: 'Set the wedding date',
      dateHintChange: 'Change the wedding date',
      countdownPast: 'Married!',
      mapA11y: 'Your journey to the wedding day',
      mapStart: 'Engaged',
      mapFinish: 'Wedding day',
      mapStartA11y: 'Engaged, where your journey started',
      mapStartIcon: 'diamond-outline',
      mapFinishIcon: 'heart',
      collaborator: 'partner',
      collaborators: 'partners',
      inviteCta: 'Invite your partner',
      joinHeading: "Join your partner's plan",
      joinSubheading: 'Enter the 8-character code they shared with you.',
      joinBack: 'Start our own plan',
      shareInvite: (code) => `Join our wedding plan on A Sam with a plan. Code: ${code}`,
      leaveConfirm: "You'll lose access to this wedding plan. Your partner keeps everything.",
      removeConfirm: (name) =>
        `${name} will lose access to this wedding plan. You keep everything, and you can invite them again.`,
      sizeLabel: 'Estimated guest count',
      sizePlaceholder: 'e.g. 120',
      styleLabel: 'Wedding style',
      guestsMeta: (count, style) => `${count} guests · ${style}`,
    },
    milestones: WEDDING_MILESTONES,
    sampleTimeline: WEDDING_SAMPLE,
  },
  birthday: {
    id: 'birthday',
    label: 'Birthday',
    shortLabel: 'Birthday',
    blurb: 'A celebration with guests, cake, and a clear run of show.',
    icon: 'balloon-outline',
    onboarding: {
      heading: 'Tell Sam about\nthis birthday.',
      subheading: "She's building a party plan — date, guest list, and day-of details.",
      showHonoree: true,
      honoreeLabel: 'Guest of honor',
      honoreePlaceholder: 'e.g. Maya',
      styleOptions: [
        { value: 'casual', label: 'Casual', desc: 'Hangout or park picnic' },
        { value: 'dinner', label: 'Dinner', desc: 'Restaurant or seated meal' },
        { value: 'party', label: 'Big party', desc: 'Venue, music, full setup' },
      ],
    },
    copy: {
      eventNoun: 'birthday',
      dateLabel: 'Party date',
      dateHintSet: 'Set the party date',
      dateHintChange: 'Change the party date',
      countdownPast: "It's party time!",
      mapA11y: 'Your journey to the birthday party',
      mapStart: "Let's plan",
      mapFinish: 'Party day',
      mapStartA11y: 'Where planning started',
      mapStartIcon: 'sparkles-outline',
      mapFinishIcon: 'flag',
      collaborator: 'co-host',
      collaborators: 'co-hosts',
      inviteCta: 'Invite a co-host',
      joinHeading: "Join a co-host's plan",
      joinSubheading: 'Enter the 8-character code they shared with you.',
      joinBack: 'Start your own plan',
      shareInvite: (code) => `Join our birthday plan on A Sam with a plan. Code: ${code}`,
      leaveConfirm: "You'll lose access to this birthday plan. Your co-host keeps everything.",
      removeConfirm: (name) =>
        `${name} will lose access to this birthday plan. You keep everything, and you can invite them again.`,
      sizeLabel: 'Estimated guest count',
      sizePlaceholder: 'e.g. 25',
      styleLabel: 'Party vibe',
      guestsMeta: (count, style) => `${count} guests · ${style}`,
    },
    milestones: BIRTHDAY_MILESTONES,
    sampleTimeline: BIRTHDAY_SAMPLE,
  },
  baby_shower: {
    id: 'baby_shower',
    label: 'Baby shower',
    shortLabel: 'Shower',
    blurb: 'Host a shower with registry, games, and a gentle guest list.',
    icon: 'gift-outline',
    onboarding: {
      heading: 'Tell Sam about\nthis baby shower.',
      subheading: "She's mapping hosts, registry, invites, and shower-day flow.",
      showHonoree: true,
      honoreeLabel: "Who's expecting",
      honoreePlaceholder: 'e.g. Jordan',
      styleOptions: [
        { value: 'brunch', label: 'Brunch', desc: 'Morning bites and coffee' },
        { value: 'tea', label: 'Afternoon tea', desc: 'Sweets and soft games' },
        { value: 'evening', label: 'Evening', desc: 'Later gathering, open house' },
      ],
    },
    copy: {
      eventNoun: 'baby shower',
      dateLabel: 'Shower date',
      dateHintSet: 'Set the shower date',
      dateHintChange: 'Change the shower date',
      countdownPast: 'Shower day!',
      mapA11y: 'Your journey to the baby shower',
      mapStart: 'Planning starts',
      mapFinish: 'Shower day',
      mapStartA11y: 'Where shower planning started',
      mapStartIcon: 'sparkles-outline',
      mapFinishIcon: 'gift',
      collaborator: 'co-host',
      collaborators: 'co-hosts',
      inviteCta: 'Invite a co-host',
      joinHeading: "Join a co-host's plan",
      joinSubheading: 'Enter the 8-character code they shared with you.',
      joinBack: 'Start your own plan',
      shareInvite: (code) => `Join our baby shower plan on A Sam with a plan. Code: ${code}`,
      leaveConfirm: "You'll lose access to this baby shower plan. Your co-host keeps everything.",
      removeConfirm: (name) =>
        `${name} will lose access to this baby shower plan. You keep everything, and you can invite them again.`,
      sizeLabel: 'Estimated guest count',
      sizePlaceholder: 'e.g. 30',
      styleLabel: 'Shower style',
      guestsMeta: (count, style) => `${count} guests · ${style}`,
    },
    milestones: BABY_SHOWER_MILESTONES,
    sampleTimeline: BABY_SHOWER_SAMPLE,
  },
};

export const DEMO_EVENT_TYPE_LIST: DemoEventTypeId[] = ['wedding', 'birthday', 'baby_shower'];

export function isDemoEventTypeId(value: unknown): value is DemoEventTypeId {
  return value === 'wedding' || value === 'birthday' || value === 'baby_shower';
}

export function getDemoEventType(id: DemoEventTypeId | string | undefined | null): DemoEventTypeConfig {
  if (id && isDemoEventTypeId(id)) return DEMO_EVENT_TYPES[id];
  return DEMO_EVENT_TYPES.wedding;
}

import { stories } from './friend-stories.mjs';
import { conversationStories } from './conversation-stories.mjs';

export const articleSituations = [
  ['start', 'Боюсь начать разговор'],
  ['new-group', 'Я в новой компании'],
  ['invite', 'Хочу пригласить кого-то встретиться'],
  ['stay-in-touch', 'Хочу сохранить дружбу'],
];

export const friendTags = [
  ['object', 'Вещь'],
  ['plant', 'Растение'],
  ['make-together', 'Сделать вместе'],
  ['conversation', 'Повод заговорить'],
];

// Tags from different filters can share a meaning and a marker color.
export const cardTagGroups = [
  { title: 'Кто рядом', tone: 'sun', tags: ['object', 'plant'] },
  { title: 'Совместные планы', tone: 'leaf', tags: ['make-together', 'invite'] },
  { title: 'Разговор', tone: 'sky', tags: ['conversation', 'start'] },
  { title: 'Дружба и компания', tone: 'rose', tags: ['new-group', 'stay-in-touch'] },
];

// Cards follow the filter order, regardless of how each story was tagged.
export const tagLabels = new Map([...articleSituations, ...friendTags]);
const tagOrder = [...tagLabels.keys()];

const classification = {
  'first-words': ['start'],
  'new-company': ['new-group', 'start'],
  'invite-someone': ['invite'],
  'keep-in-touch': ['stay-in-touch', 'invite'],
  frog: ['object', 'conversation'],
  'frog-question': ['start', 'new-group'],
  'coat-pockets': ['stay-in-touch'],
  weekend: ['invite', 'stay-in-touch'],
  'object-friend': ['object', 'conversation'],
  stone: ['object', 'conversation'],
  'alarm-clock': ['object', 'make-together'],
  seashell: ['object', 'conversation'],
  matchbox: ['object', 'make-together'],
  'pocket-cloud': ['make-together', 'conversation'],
  sock: ['object', 'make-together'],
};

const conversationSlugs = new Set(conversationStories.map(({ slug }) => slug));
const articles = stories
  .filter(({ kind }) => kind === 'article')
  .sort((a, b) => Number(conversationSlugs.has(b.slug)) - Number(conversationSlugs.has(a.slug)));

export const materials = [
  ...articles,
  ...stories.filter(({ kind }) => kind !== 'article'),
  {
    kind: 'friend', slug: 'oxalis', file: 'oxalis.html', title: 'Кислица треугольная',
    lead: 'Что заметить в листьях кислицы и как устроить ей место у окна.',
    cover: ['plant-review/oxalis-768.webp', 768, 768, ''],
    tags: ['plant', 'conversation'],
  },
].map((story) => ({
  ...story,
  tags: (story.tags ?? classification[story.slug] ?? [])
    .toSorted((a, b) => tagOrder.indexOf(a) - tagOrder.indexOf(b)),
  href: story.file ?? `stories/${story.slug}.html`,
}));

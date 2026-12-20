// Keep goal IDs stable when editing titles, labels or icons. Keep archived goals here.
// Optional startsOn is the first active logical date, and archivedFrom is the first inactive
// logical date, both as YYYY-MM-DD. Omit a date to leave that end of the range open.
export const goals = [
  {
    id: 'english',
    title: 'Английский язык',
    labels: ['Ничего', 'Больше получаса', 'Больше часа'],
    accent: '#d8b8ff',
    iconBackground: '#352448',
    icon: 'M12 5a8 8 0 0 0-5-2H2v17h5a8 8 0 0 1 5 2 8 8 0 0 1 5-2h5V3h-5a8 8 0 0 0-5 2Zm0 0v17M6 8h3m6 0h3',
  },
  {
    id: 'sport',
    title: 'Спорт',
    labels: ['Ничего', 'Больше получаса', 'Больше часа'],
    accent: '#ffbc90',
    iconBackground: '#442b33',
    icon: 'M2 9v6m4-9v12m12-12v12m4-9v6M6 12h12',
  },
  {
    id: 'relationships',
    title: 'Отношения',
    labels: ['Ничего', 'Немного постарался', 'Хорошо постарался'],
    accent: '#ffa8c7',
    iconBackground: '#47283d',
    icon: 'M20.8 4.7a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1 7.8 7.3 7.8-7.3 1-1a5.5 5.5 0 0 0 0-7.8Z',
  },
  {
    id: 'nutrition',
    title: 'Питание',
    labels: ['Ничего', 'Немного сдерживался', 'Всё под контролем'],
    accent: '#b8e4b7',
    iconBackground: '#283833',
    icon: 'M21 3C10 3 4 7 4 14c0 3 2 5 5 5 7 0 12-6 12-16ZM3 22 14 11',
  },
];

export function isGoalActive(goal, day) {
  return (!goal.startsOn || goal.startsOn <= day) && (!goal.archivedFrom || day < goal.archivedFrom);
}

export function reviewIcon(path) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
}

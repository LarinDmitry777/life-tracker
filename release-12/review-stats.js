import { dateKey, shiftDays } from './schedule.js';
import { goals, isGoalActive, reviewIcon } from './review-goals.js';
import { isReviewLevel, levelTones } from './review-tracking.js';

const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const periods = {
  month: { caption: 'Баллы за месяц', previous: 'Предыдущий месяц', next: 'Следующий месяц' },
  week: { caption: 'Баллы за неделю', previous: 'Предыдущая неделя', next: 'Следующая неделя' },
  day: { caption: 'Баллы за день', previous: 'Предыдущий день', next: 'Следующий день' },
};
const levelLegend = ['Ничего', 'Чуть-чуть', 'Хорошо'];
const monthFormat = new Intl.DateTimeFormat('ru-RU', { month: 'long' });
const weekFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });
const weekAndYearFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
const dayFormat = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
const fullDate = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const pointsFormat = new Intl.NumberFormat('ru-RU');

function mondayIndex(date) {
  return (date.getDay() + 6) % 7;
}

function monthStart(date, offset = 0) {
  const start = new Date(date);
  start.setMonth(date.getMonth() + offset, 1);
  return start;
}

function periodDays(view, date) {
  if (view === 'day') return [date];
  if (view === 'week') {
    const monday = shiftDays(date, -mondayIndex(date));
    return weekdays.map((_, index) => shiftDays(monday, index));
  }
  const start = monthStart(date);
  const length = shiftDays(monthStart(date, 1), -1).getDate();
  return Array.from({ length }, (_, index) => shiftDays(start, index));
}

function movePeriod(view, date, offset) {
  if (view === 'month') {
    const start = monthStart(date, offset);
    const length = shiftDays(monthStart(start, 1), -1).getDate();
    return shiftDays(start, Math.min(date.getDate(), length) - 1);
  }
  return shiftDays(date, offset * (view === 'week' ? 7 : 1));
}

function periodTitle(view, days, today) {
  const first = days[0].date;
  const last = days.at(-1).date;
  let title;
  if (view === 'month') title = `${monthFormat.format(first)} ${first.getFullYear()}`;
  else if (view === 'week') {
    const sameYear = first.getFullYear() === today.getFullYear() && last.getFullYear() === today.getFullYear();
    title = (sameYear ? weekFormat : weekAndYearFormat).formatRange(first, last);
  } else {
    title = (first.getFullYear() === today.getFullYear() ? dayFormat : fullDate).format(first);
  }
  return title[0].toLocaleUpperCase('ru') + title.slice(1);
}

function readDay(key, state, todayKey, currentGoalIds) {
  const isFuture = key > todayKey;
  const choices = isFuture ? undefined : state.dayReviews?.[key];
  const hasDefaults = !isFuture && state.dayReviewStartedOn && key >= state.dayReviewStartedOn;
  const marks = new Map();
  let score;
  for (const goal of goals) {
    if (!isGoalActive(goal, key) || (currentGoalIds && !currentGoalIds.has(goal.id))) continue;
    const level = choices?.[goal.id];
    const mark = isReviewLevel(level) ? level : hasDefaults ? 0 : undefined;
    marks.set(goal.id, mark);
    if (mark !== undefined) score = (score ?? 0) + mark / 2;
  }
  return { marks, score };
}

function numberText(points) {
  return points === undefined ? '—' : pointsFormat.format(points);
}

function monthScale(state, today, currentGoalIds) {
  const todayKey = dateKey(today);
  const reviews = state.dayReviews ?? {};
  const counts = new Map();
  let dayCount = 0;

  function countScore(key) {
    const { score } = readDay(key, state, todayKey, currentGoalIds);
    if (score === undefined) return;
    counts.set(score, (counts.get(score) ?? 0) + 1);
    dayCount++;
  }

  Object.keys(reviews).forEach(countScore);
  if (state.dayReviewStartedOn) {
    for (let date = new Date(`${state.dayReviewStartedOn}T12:00:00`); date <= today; date = shiftDays(date, 1)) {
      const key = dateKey(date);
      if (!Object.hasOwn(reviews, key)) countScore(key);
    }
  }

  const scores = [...counts.keys()].sort((a, b) => a - b);
  const tones = new Map();
  const ranges = new Map();
  let lowerCount = 0;
  for (const score of scores) {
    const count = counts.get(score);
    // Use the middle rank of tied scores. Anchor the lowest and highest
    // scores to their respective colors when the history distinguishes them.
    const rank = (lowerCount + count / 2) / dayCount;
    let tone = 'high';
    if (dayCount >= 3 && score !== scores.at(-1)) {
      if (score === scores[0] || rank <= 0.33) tone = 'zero';
      else if (rank < 0.67) tone = 'middle';
    }
    tones.set(score, tone);
    ranges.set(tone, [ranges.get(tone)?.[0] ?? score, score]);
    lowerCount += count;
  }
  const legend = [...ranges].map(([tone, [min, max]]) => ({
    tone,
    label: min === max ? numberText(min) : `${numberText(min)}–${numberText(max)}`,
  }));
  return { tones, legend };
}

function node(tag, className = '', text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function goalIcon(goal) {
  const icon = node('span', 'review-card-icon');
  icon.style.setProperty('--goal-accent', goal.accent);
  icon.style.setProperty('--goal-icon-background', goal.iconBackground);
  icon.innerHTML = reviewIcon(goal.icon);
  return icon;
}

function dateButton(day, drillDown, todayKey) {
  const button = node('button');
  button.type = 'button';
  button.dataset.date = day.key;
  const score = day.score === undefined ? emptyDayText(day) : `Баллы ${numberText(day.score)}`;
  button.setAttribute('aria-label', `${fullDate.format(day.date)}. ${score}`);
  if (day.key === todayKey) button.setAttribute('aria-current', 'date');
  button.addEventListener('click', () => drillDown(day.date));
  return button;
}

function emptyDayText(day) {
  return day.marks.size ? 'Без отметки' : 'Нет активных целей';
}

function eligibleGoals(days) {
  return goals.filter(({ id }) => days.some(({ marks }) => marks.has(id)));
}

function monthGrid(days, selectedKey, todayKey, drillDown, tones) {
  const grid = node('div', 'stats-month');
  for (const weekday of weekdays) grid.append(node('span', 'stats-weekday', weekday));
  for (const day of days) {
    const button = dateButton(day, drillDown, todayKey);
    button.className = 'stats-month-day';
    button.dataset.tone = tones.get(day.score) ?? 'missing';
    if (day === days[0]) button.style.gridColumnStart = mondayIndex(day.date) + 1;
    if (day.key === selectedKey) button.classList.add('is-selected');
    button.append(node('span', 'stats-date-number', day.date.getDate()), node('strong', 'stats-day-score', numberText(day.score)));
    grid.append(button);
  }
  return grid;
}

function weekMatrix(days, visibleGoals, selectedKey, todayKey, drillDown) {
  const frame = node('div', 'stats-week');
  const table = node('table');
  table.setAttribute('aria-label', 'Отметки за неделю');
  const head = table.createTHead().insertRow();
  const goalsHeading = node('th');
  goalsHeading.scope = 'col';
  goalsHeading.append(node('span', 'visually-hidden', 'Цель'));
  head.append(goalsHeading);
  for (const [index, day] of days.entries()) {
    const header = node('th');
    header.scope = 'col';
    if (day.key === selectedKey) header.className = 'is-selected';
    const button = dateButton(day, drillDown, todayKey);
    button.append(node('span', 'stats-weekday', weekdays[index]), node('strong', '', day.date.getDate()));
    header.append(button);
    head.append(header);
  }

  const body = table.createTBody();
  for (const goal of visibleGoals) {
    const row = body.insertRow();
    const heading = node('th', 'stats-week-goal');
    heading.scope = 'row';
    const label = node('span');
    label.append(goalIcon(goal), node('span', 'stats-goal-name', goal.title));
    heading.append(label);
    row.append(heading);
    for (const day of days) {
      const cell = row.insertCell();
      if (day.key === selectedKey) cell.className = 'is-selected';
      const active = day.marks.has(goal.id);
      const level = day.marks.get(goal.id);
      const points = level === undefined ? undefined : level / 2;
      const badge = node('span', 'stats-mark', active ? numberText(points) : '×');
      badge.dataset.tone = active ? levelTones[level] ?? 'missing' : 'inactive';
      badge.setAttribute('aria-hidden', 'true');
      let description = 'Цель не активна';
      if (active) description = level === undefined ? 'Без отметки' : `${goal.labels[level]}. Баллы ${numberText(points)}`;
      cell.append(badge, node('span', 'visually-hidden', description));
    }
  }

  const totals = table.createTFoot().insertRow();
  const totalsHeading = node('th', '', 'Баллы');
  totalsHeading.scope = 'row';
  totals.append(totalsHeading);
  for (const day of days) {
    const cell = totals.insertCell();
    if (day.key === selectedKey) cell.className = 'is-selected';
    if (day.score === undefined) {
      const dash = node('span', '', '—');
      dash.setAttribute('aria-hidden', 'true');
      cell.append(dash, node('span', 'visually-hidden', emptyDayText(day)));
    } else cell.textContent = numberText(day.score);
  }
  frame.append(table);
  return frame;
}

function dayCards(day, visibleGoals) {
  const cards = node('div', 'stats-cards');
  for (const goal of visibleGoals) {
    const level = day.marks.get(goal.id);
    const card = node('div', 'review-card stats-card');
    card.dataset.tone = levelTones[level] ?? 'missing';
    const copy = node('div', 'stats-card-copy');
    copy.append(node('h3', '', goal.title), node('p', 'stats-answer', goal.labels[level] ?? 'Без отметки'));
    const badge = node('span', 'stats-mark', numberText(level === undefined ? undefined : level / 2));
    if (level === undefined) badge.setAttribute('aria-hidden', 'true');
    card.append(goalIcon(goal), copy, badge);
    cards.append(card);
  }
  return cards;
}

export function initReviewStats(screen) {
  const viewButtons = [...screen.querySelectorAll('[data-view]')];
  const previous = screen.querySelector('.stats-previous');
  const next = screen.querySelector('.stats-next');
  const title = screen.querySelector('#stats-period-title');
  const amount = screen.querySelector('#stats-total-points');
  const caption = screen.querySelector('#stats-total-caption');
  const detail = screen.querySelector('#stats-detail');
  const legend = screen.querySelector('#stats-legend');
  const currentOnly = screen.querySelector('#stats-current-goals');
  let view = 'month';
  let selectedDate;
  let today;
  let state;

  function drillDown(date) {
    selectedDate = date;
    view = 'day';
    render(state, today);
    title.focus({ preventScroll: true });
  }

  function render(nextState, logicalToday) {
    if (screen.hidden) return;
    state = nextState;
    today = logicalToday;
    const date = selectedDate ?? today;
    const selectedKey = dateKey(date);
    const todayKey = dateKey(today);
    const currentGoalIds = currentOnly.checked
      ? new Set(goals.filter((goal) => isGoalActive(goal, todayKey)).map(({ id }) => id))
      : undefined;
    const days = periodDays(view, date).map((date) => {
      const key = dateKey(date);
      return { date, key, ...readDay(key, state, todayKey, currentGoalIds) };
    });
    const visibleGoals = eligibleGoals(days);
    const period = periods[view];

    viewButtons.forEach((button) => button.setAttribute('aria-pressed', button.dataset.view === view));
    previous.setAttribute('aria-label', period.previous);
    next.setAttribute('aria-label', period.next);
    title.textContent = periodTitle(view, days, today);
    const scoredDays = days.filter(({ score }) => score !== undefined);
    const total = scoredDays.length ? scoredDays.reduce((sum, { score }) => sum + score, 0) : undefined;
    amount.textContent = numberText(total);
    const emptyText = visibleGoals.length ? 'Без отметки' : 'Нет активных целей';
    caption.textContent = total === undefined ? `${period.caption} · ${emptyText}` : period.caption;

    const focusedDate = detail.contains(document.activeElement) && document.activeElement.dataset.date;
    const scale = view === 'month' ? monthScale(state, today, currentGoalIds) : undefined;
    let content;
    if (scale) content = monthGrid(days, selectedKey, todayKey, drillDown, scale.tones);
    else if (view === 'week') content = weekMatrix(days, visibleGoals, selectedKey, todayKey, drillDown);
    else content = dayCards(days[0], visibleGoals);
    detail.replaceChildren(content);
    if (focusedDate) detail.querySelector(`[data-date="${focusedDate}"]`)?.focus({ preventScroll: true });

    const labels = scale?.legend ?? levelLegend.map((label, index) => ({ label, tone: levelTones[index] }));
    const items = [...labels, { label: 'Без отметки', tone: 'missing' }].map(({ label, tone }) => {
      const item = node('li');
      item.dataset.tone = tone;
      item.append(node('span', 'stats-legend-swatch'), label);
      return item;
    });
    if (view === 'week' && days.some(({ marks }) => marks.size < visibleGoals.length)) {
      const inactive = node('li');
      const symbol = node('span', 'stats-mark', '×');
      symbol.dataset.tone = 'inactive';
      symbol.setAttribute('aria-hidden', 'true');
      inactive.append(symbol, 'Цель не активна');
      items.push(inactive);
    }
    legend.classList.toggle('is-month-legend', view === 'month');
    legend.replaceChildren(...items);
  }

  function open(day, nextState, logicalToday) {
    view = 'month';
    selectedDate = day ? new Date(`${day}T12:00:00`) : undefined;
    render(nextState, logicalToday);
  }

  function move(offset) {
    selectedDate = movePeriod(view, selectedDate ?? today, offset);
    render(state, today);
  }

  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  currentOnly.addEventListener('change', () => render(state, today));
  viewButtons.forEach((button) => button.addEventListener('click', () => {
    if (view === button.dataset.view) return;
    view = button.dataset.view;
    render(state, today);
  }));
  return { open, render };
}

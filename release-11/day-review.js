import { dateKey, logicalDate, shiftDays } from './schedule.js';
import { goals, isGoalActive, reviewIcon } from './review-goals.js';
import { isReviewLevel, levelTones } from './review-tracking.js';

const shortDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });
const fullDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });

export function initDayReview(saveChoice) {
  const dateLabel = document.querySelector('#review-day');
  const previous = document.querySelector('#review-previous-day');
  const next = document.querySelector('#review-next-day');
  const todayButton = document.querySelector('#review-today');
  const status = document.querySelector('#review-progress-status');
  const progress = document.querySelector('#review-progress');
  const goalList = document.querySelector('#review-goals');
  const noGoals = document.querySelector('#review-no-goals');
  let pastDay;
  let reviews;

  const cards = goals.map((goal) => {
    const { id, title, labels, accent, iconBackground, icon: goalIcon } = goal;
    const card = document.createElement('section');
    const titleId = `review-goal-${id}`;
    card.className = 'review-card';
    card.style.setProperty('--goal-accent', accent);
    card.style.setProperty('--goal-icon-background', iconBackground);
    card.setAttribute('aria-labelledby', titleId);
    card.innerHTML = `
      <header class="review-card-heading">
        <span class="review-card-icon">${reviewIcon(goalIcon)}</span>
        <h2 id="${titleId}"></h2>
        <span class="review-card-check" hidden>${reviewIcon('m4 12 5 5L20 6')}</span>
      </header>
      <div class="review-levels" role="radiogroup" aria-labelledby="${titleId}"></div>`;
    card.querySelector('h2').textContent = title;
    const check = card.querySelector('.review-card-check');
    const levelList = card.querySelector('.review-levels');
    const inputs = labels.map((label, level) => {
      const option = document.createElement('label');
      option.className = 'review-option';
      const input = document.createElement('input');
      input.className = 'visually-hidden';
      input.type = 'radio';
      input.name = titleId;
      const caption = document.createElement('span');
      caption.textContent = label;
      option.append(input, caption);
      levelList.append(option);
      function recordChoice(implicitZeroOnly = false) {
        const now = new Date();
        const day = dateLabel.dateTime;
        if (implicitZeroOnly && isReviewLevel(reviews?.[day]?.[id])) return;
        if (isGoalActive(goal, day)) saveChoice(day, id, level, now);
        else render(reviews, logicalDate(now));
      }

      input.addEventListener('change', () => recordChoice());
      if (level === 0) {
        // A tap on an already selected default radio does not dispatch change.
        input.addEventListener('click', () => recordChoice(true));
      }
      return input;
    });
    goalList.append(card);
    const segment = document.createElement('span');
    progress.append(segment);
    return { goal, card, inputs, check, segment };
  });

  function render(dayReviews, today = logicalDate()) {
    reviews = dayReviews;
    const todayKey = dateKey(today);
    // Keep an explicitly selected past day open as the current day rolls over.
    if (pastDay && pastDay >= todayKey) pastDay = undefined;
    const day = pastDay ?? todayKey;
    const date = pastDay ? new Date(`${day}T12:00:00`) : today;
    const formatter = date.getFullYear() === today.getFullYear() ? shortDate : fullDate;
    const relativeDay = day === todayKey ? 'Сегодня'
      : day === dateKey(shiftDays(today, -1)) ? 'Вчера'
      : day === dateKey(shiftDays(today, -2)) ? 'Позавчера' : '';
    const formattedDate = formatter.format(date);
    const label = relativeDay ? `${relativeDay}, ${formattedDate}` : formattedDate;
    dateLabel.dateTime = day;
    if (dateLabel.textContent !== label) dateLabel.textContent = label;
    if (!pastDay && (document.activeElement === next || document.activeElement === todayButton)) {
      previous.focus({ preventScroll: true });
    }
    next.disabled = !pastDay;
    todayButton.hidden = !pastDay;

    const choices = reviews?.[day];
    let activeCount = 0;
    let positiveCount = 0;
    for (const { goal, card, inputs, check, segment } of cards) {
      const active = isGoalActive(goal, day);
      card.hidden = !active;
      segment.hidden = !active;
      if (!active) continue;
      activeCount++;
      const saved = choices?.[goal.id];
      const level = isReviewLevel(saved) ? saved : 0;
      card.dataset.tone = levelTones[level];
      inputs.forEach((input, index) => { input.checked = level === index; });
      check.hidden = level === 0;
      if (!check.hidden) positiveCount++;
    }
    cards.filter(({ segment }) => !segment.hidden).forEach(({ segment }, index) => {
      segment.classList.toggle('is-marked', index < positiveCount);
    });
    noGoals.hidden = activeCount > 0;
    status.hidden = !activeCount;
    progress.hidden = !activeCount;
    const message = `Выше нуля ${positiveCount} из ${activeCount}`;
    if (status.textContent !== message) status.textContent = message;
  }

  function move(offset) {
    const today = logicalDate();
    const date = new Date(`${dateLabel.dateTime}T12:00:00`);
    const day = dateKey(shiftDays(date, offset));
    pastDay = day < dateKey(today) ? day : undefined;
    render(reviews, today);
  }

  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  todayButton.addEventListener('click', () => {
    pastDay = undefined;
    render(reviews);
  });

  return { render, getSelectedDay: () => pastDay };
}

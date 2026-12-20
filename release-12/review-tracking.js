export const levelTones = ['zero', 'middle', 'high'];

export function isReviewLevel(level) {
  return Number.isInteger(level) && level >= 0 && level <= 2;
}

export function withReviewStart(state, firstVisitDay) {
  return state.dayReviewStartedOn ? state : { ...state, dayReviewStartedOn: firstVisitDay };
}

export function withInferredReviewStart(state) {
  if (state.dayReviewStartedOn) return state;

  let firstRecordedDay;
  for (const [day, choices] of Object.entries(state.dayReviews ?? {})) {
    if ((!firstRecordedDay || day < firstRecordedDay) && Object.values(choices ?? {}).some(isReviewLevel)) {
      firstRecordedDay = day;
    }
  }
  return firstRecordedDay ? withReviewStart(state, firstRecordedDay) : state;
}

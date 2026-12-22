export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function normalizeAnswer(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[.,!?¡¿;:()'"“”‘’]/g, "")
    .replace(/\s+/g, " ");
}

export function langCodeToBcp47(courseCode: string): string {
  switch (courseCode) {
    case "es":
      return "es-ES";
    case "en":
      return "en-US";
    case "fr":
      return "fr-FR";
    case "zh":
      return "zh-CN";
    case "ha":
      return "ha-NG";
    case "dje":
      return "fr-NE";
    default:
      return "en-US";
  }
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function computeUpdatedStreak(
  currentStreak: number,
  longestStreak: number,
  lastActiveDate: string | null,
  referenceDate: string = todayIsoDate()
): { current_streak: number; longest_streak: number; last_active_date: string } {
  if (!lastActiveDate) {
    return {
      current_streak: 1,
      longest_streak: Math.max(longestStreak, 1),
      last_active_date: referenceDate,
    };
  }

  if (lastActiveDate === referenceDate) {
    const safeStreak = Math.max(currentStreak, 1);
    return {
      current_streak: safeStreak,
      longest_streak: Math.max(longestStreak, safeStreak),
      last_active_date: referenceDate,
    };
  }

  const last = new Date(`${lastActiveDate}T00:00:00Z`);
  const ref = new Date(`${referenceDate}T00:00:00Z`);
  const diffDays = Math.round((ref.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 1) {
    const next = currentStreak + 1;
    return {
      current_streak: next,
      longest_streak: Math.max(longestStreak, next),
      last_active_date: referenceDate,
    };
  }

  if (diffDays < 0) {
    return {
      current_streak: currentStreak,
      longest_streak: longestStreak,
      last_active_date: lastActiveDate,
    };
  }

  return {
    current_streak: 1,
    longest_streak: Math.max(longestStreak, 1),
    last_active_date: referenceDate,
  };
}

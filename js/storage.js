const KEY = "jornada-do-pincel-save-v1";

export function loadProgress() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || "{}");

    return {
      unlocked: Math.min(200, Math.max(1, Number(data.unlocked) || 1)),
      completed: Array.isArray(data.completed)
        ? data.completed.filter((number) => Number.isInteger(number) && number >= 1 && number <= 200)
        : [],
      sound: data.sound !== false,
    };
  } catch {
    return { unlocked: 1, completed: [], sound: true };
  }
}

export function saveProgress(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

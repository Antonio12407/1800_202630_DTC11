// src/badges.js
// Profile badges. Add a new badge by adding one entry to BADGES.
//   completed - how many quizzes the user has completed
//   perfect   - how many of those were scored 100%
// Each badge counts one stat towards a goal; it's earned when the
// stat reaches the goal. `unit` labels the progress, e.g. "2 / 3 quizzes".

const BADGES = [
  {
    id: "first-quiz",
    icon: "bi-patch-check-fill",
    name: "First Quiz",
    description: "Complete 1 quiz",
    stat: "completed",
    goal: 1,
    unit: "quiz",
  },
  {
    id: "three-quizzes",
    icon: "bi-trophy-fill",
    name: "Quiz Regular",
    description: "Complete 3 quizzes",
    stat: "completed",
    goal: 3,
    unit: "quizzes",
  },
  {
    id: "perfect-score",
    icon: "bi-star-fill",
    name: "Perfect Score",
    description: "Score 100% on a quiz",
    stat: "perfect",
    goal: 1,
    unit: "perfect score",
  },
];

// Every badge with its progress:
//   { ...badge, current, goal, earned }
// `current` is capped at the goal (e.g. 5 quizzes shows as 3 / 3).
export function getBadges(stats) {
  return BADGES.map(function (badge) {
    // The user's number for this badge's stat (e.g. quizzes completed).
    const value = Number(stats[badge.stat]) || 0;
    return {
      ...badge,
      // Progress shown as "current / goal", never past the goal.
      current: Math.min(value, badge.goal),
      // Earned once the stat reaches the goal.
      earned: value >= badge.goal,
    };
  });
}

// The round badge icon, shared by the profile page (renderBadges below)
// and the progress screen (progress.js), so both always match.
// Earned badges show their own icon; locked ones show a padlock.
// Its colours come from badges.css (.badge-item.earned / .locked).
export function createBadgeCircle(badge) {
  const circle = document.createElement("div");
  circle.className = "badge-circle";
  const icon = document.createElement("i");
  icon.className = "bi " + (badge.earned ? badge.icon : "bi-lock-fill");
  // The icon is decoration only; screen readers read the name instead.
  icon.setAttribute("aria-hidden", "true");
  circle.appendChild(icon);
  return circle;
}

// Draw the badges on the profile page, three side by side:
//      [icon]       [icon]       [icon]
//    First Quiz  Quiz Regular  Perfect Score
//    description  description  description
//      Earned       Locked       Locked
// `container` is the #badge-list element; `badges` comes from getBadges.
export function renderBadges(container, badges) {
  // Remove what was there before (the "Loading badges..." text).
  container.replaceChildren();

  badges.forEach(function (badge) {
    // col-4 = a third of the row (Bootstrap's 12-column grid).
    const col = document.createElement("div");
    col.className = "col-4";

    // "earned" / "locked" picks the colours in badges.css.
    const item = document.createElement("div");
    item.className = "badge-item " + (badge.earned ? "earned" : "locked");

    const circle = createBadgeCircle(badge);

    const name = document.createElement("p");
    name.className = "badge-name";
    name.textContent = badge.name;

    const description = document.createElement("p");
    description.className = "badge-description";
    description.textContent = badge.description;

    const status = document.createElement("p");
    status.className = "badge-status";
    status.textContent = badge.earned ? "Earned" : "Locked";

    // Put it together: column > item > (circle, name, description, status)
    item.append(circle, name, description, status);
    col.appendChild(item);
    container.appendChild(col);
  });
}
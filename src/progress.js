// src/progress.js
// -------------------------------------------------------------
// Runs on progress.html, which opens after Continue on the results
// screen. Shows the user's updated daily streak and their progress
// towards each badge (from badges.js), plus a Back to Home button.
//
// Page flow at the end of a quiz:
//   quiz.html -> results.html (score) -> Continue -> progress.html (this)
//
// Each badge is shown as a row:
//   [circle icon]  Badge name                "2 / 3 quizzes"
//                  Short description
//                  [=======-----]  progress bar
// -------------------------------------------------------------

import { onAuthReady } from "/src/authentication.js";
import { getStreakData } from "/src/streak.js";
import { getCompletedQuizCount, getPerfectQuizCount } from "/src/quizHistory.js";
import { getBadges, createBadgeCircle } from "/src/badges.js";

// The parts of progress.html this script fills in.
const streakEl = document.getElementById("progress-streak");          // the number
const unitEl = document.getElementById("progress-streak-unit");       // "day" / "days"
const noteEl = document.getElementById("progress-streak-note");       // message under it
const listEl = document.getElementById("progress-badges");            // the badge list

// Build one badge row (an <li>) for the list.
// `badge` comes from getBadges() in badges.js:
//   { name, description, icon, goal, unit, current, earned }
function renderBadgeRow(badge) {
  // The row itself. "earned" / "locked" changes its colours (progress.css).
  const row = document.createElement("li");
  row.className = "progress-badge " + (badge.earned ? "earned" : "locked");

  // The same badge circle as the profile page (createBadgeCircle in
  // badges.js). The "badge-item earned/locked" wrapper picks its colours.
  const item = document.createElement("div");
  item.className = "badge-item " + (badge.earned ? "earned" : "locked");
  item.appendChild(createBadgeCircle(badge));

  // Everything to the right of the circle.
  const info = document.createElement("div");
  info.className = "progress-badge-info";

  // Top line: name on the left, count on the right.
  const top = document.createElement("div");
  top.className = "progress-badge-top";

  const name = document.createElement("p");
  name.className = "progress-badge-name";
  name.textContent = badge.name;

  // "Earned!" once done, otherwise e.g. "2 / 3 quizzes".
  const count = document.createElement("p");
  count.className = "progress-badge-count";
  count.textContent = badge.earned
    ? "Earned!"
    : badge.current + " / " + badge.goal + " " + badge.unit;

  top.append(name, count);

  const description = document.createElement("p");
  description.className = "progress-badge-description";
  description.textContent = badge.description;

  // Progress bar (Bootstrap's .progress): the inner bar's width is the
  // percentage done, e.g. 2 of 3 -> 67%. The role and aria-* attributes
  // let screen readers announce the progress too.
  const percent = Math.round((badge.current / badge.goal) * 100);
  const bar = document.createElement("div");
  bar.className = "progress";
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-label", badge.name + " progress");
  bar.setAttribute("aria-valuemin", "0");
  bar.setAttribute("aria-valuemax", String(badge.goal));
  bar.setAttribute("aria-valuenow", String(badge.current));
  const fill = document.createElement("div");
  fill.className = "progress-bar";
  fill.style.width = percent + "%";
  bar.appendChild(fill);

  // Put it together: <li> [circle] [info: top, description, bar] </li>
  info.append(top, description, bar);
  row.append(item, info);
  return row;
}

// Runs once Firebase knows who is logged in (`user` is null if nobody).
onAuthReady(async function (user) {
  // The progress screen needs a logged-in user.
  if (!user) {
    location.href = "login.html";
    return;
  }

  // Daily streak (already updated when the quiz was completed).
  // Its own try/catch, so a streak error doesn't stop the badges loading.
  try {
    const { currentStreak, completedToday } = await getStreakData(user);
    streakEl.textContent = currentStreak;
    unitEl.textContent = currentStreak === 1 ? "day" : "days";
    noteEl.textContent = completedToday
      ? "Nice work! Come back tomorrow to keep it going."
      : "Take today's quiz to keep your streak going.";
  } catch (error) {
    console.error("Could not load streak:", error);
    noteEl.textContent = "Couldn't load your streak. Please refresh and try again.";
  }

  // Progress towards each badge, from the user's quiz history.
  try {
    // Promise.all asks Firestore for both counts at the same time
    // instead of one after the other, so the page loads faster.
    const [completed, perfect] = await Promise.all([
      getCompletedQuizCount(user),
      getPerfectQuizCount(user),
    ]);

    // Replace the "Loading your progress..." line with one row per badge.
    // The ... spreads the array of rows into separate arguments.
    listEl.replaceChildren(
      ...getBadges({ completed, perfect }).map(renderBadgeRow)
    );
  } catch (error) {
    console.error("Could not load badge progress:", error);
    document.getElementById("progress-status").textContent =
      "Couldn't load your badges. Please refresh and try again.";
  }
});

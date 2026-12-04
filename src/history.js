// src/history.js
// Runs on history.html. Loads the logged-in user's completed
// quizzes from Firestore and lists them, newest first.

import { onAuthReady } from "/src/authentication.js";
import { getQuizHistory } from "/src/quizHistory.js";

// The list of quiz cards, and the line used for "Loading..." / errors.
const listEl = document.getElementById("history-list");
const statusEl = document.getElementById("history-status");

// The date and time a quiz was finished, e.g. "November 24, 2026 at 3:45 PM".
// completedAt is the exact time Firestore saved it. Very old entries
// might not have it, so fall back to the saved day ("2026-11-24").
function formatDate(entry) {
  if (entry.completedAt) {
    return entry.completedAt.toLocaleString("en-US", {
      dateStyle: "long",
      timeStyle: "short",
    });
  }
  return entry.completedDate; // fallback: YYYY-MM-DD
}

// One quiz in the list. Each entry is a real link to its breakdown, so
// it can be tapped, clicked, or opened with the keyboard, and it shows
// a "View breakdown" label and a chevron so people know it opens.
function renderEntry(entry) {
  const item = document.createElement("li");

  // The link carries the entry's id in the address, so the detail page
  // knows which quiz to show. encodeURIComponent makes the id safe to
  // put in a URL.
  const link = document.createElement("a");
  link.className = "history-item";
  link.href = "history-detail.html?id=" + encodeURIComponent(entry.id);

  // Left side of the card: date, score, "View breakdown".
  const info = document.createElement("div");
  const date = document.createElement("div");
  date.className = "history-date";
  date.textContent = formatDate(entry);
  const score = document.createElement("div");
  score.className = "history-score";
  score.textContent = entry.score + " / " + entry.total + " correct";
  // "View breakdown" label, so people know the card opens.
  const cta = document.createElement("div");
  cta.className = "history-cta";
  cta.textContent = "View breakdown";
  info.append(date, score, cta);

  // Right side of the card: the percentage, then a › chevron.
  const side = document.createElement("div");
  side.className = "history-side";

  const badge = document.createElement("span");
  badge.className = "history-percent";
  badge.textContent = entry.percentage + "%";

  // Decorative arrow (hidden from screen readers; the link says enough).
  const chevron = document.createElement("i");
  chevron.className = "bi bi-chevron-right history-chevron";
  chevron.setAttribute("aria-hidden", "true");

  // Put the pieces together: <li><a> info | % › </a></li>
  side.append(badge, chevron);
  link.append(info, side);
  item.appendChild(link);
  return item;
}

// Runs once Firebase knows who is logged in (`user` is null if nobody).
onAuthReady(async function (user) {
  // Quiz history belongs to a logged-in user.
  if (!user) {
    location.href = "login.html";
    return;
  }

  try {
    // Every saved quiz, newest first (see getQuizHistory in quizHistory.js).
    const history = await getQuizHistory(user);
    listEl.replaceChildren();

    // Nothing yet: say so, and show the "Start today's quiz" button
    // (hidden in history.html with Bootstrap's d-none class).
    if (history.length === 0) {
      statusEl.textContent =
        "No quizzes completed yet. Take today's quiz and your results will show up here.";
      document.getElementById("start-link").classList.remove("d-none");
      return;
    }

    // Clear "Loading your history..." and add one card per quiz.
    statusEl.textContent = "";
    history.forEach(function (entry) {
      listEl.appendChild(renderEntry(entry));
    });
  } catch (error) {
    console.error("Could not load quiz history:", error);
    statusEl.textContent =
      "Could not load your quiz history. Please refresh and try again.";
  }
});
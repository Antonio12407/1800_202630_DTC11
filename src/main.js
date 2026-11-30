// src/main.js
// -------------------------------------------------------------
// Runs on main.html (the dashboard). Once Firebase reports the
// logged-in user, it shows their name and streak, and sets the quiz
// button: Start Quiz, Continue Quiz (started but not finished), or
// Completed Today with a Quiz History button beside it.
// This is the only script that changes the button, so they can't
// overwrite each other.
// -------------------------------------------------------------

import { onAuthReady } from "/src/authentication.js";
import { getStreakData } from "/src/streak.js";

const nameEl = document.getElementById("name-goes-here");
const streakEl = document.getElementById("streak-count");
const startBtn = document.getElementById("start-quiz");

// Keep Start Quiz disabled until the saved completion date is checked.
startBtn.disabled = true;

// Start Quiz goes to the first question.
startBtn.addEventListener("click", function () {
  location.href = "quiz.html";
});

// The "Quiz History" button shown beside "Completed Today".
const buttonRow = startBtn.parentElement;
const buttonRowClass = buttonRow.className;
let historyBtn = null;

function showHistoryButton() {
  if (historyBtn) return; // already there (the page re-checks often)

  // Put the two buttons side by side (even on phones).
  buttonRow.className = "d-flex flex-wrap justify-content-center gap-2";

  historyBtn = document.createElement("a");
  historyBtn.href = "history.html";
  historyBtn.className = "btn btn-outline-success btn-lg px-4";
  historyBtn.textContent = "Quiz History";
  buttonRow.appendChild(historyBtn);
}

function hideHistoryButton() {
  if (!historyBtn) return;
  historyBtn.remove();
  historyBtn = null;
  buttonRow.className = buttonRowClass;
}

// Show the button as finished for today, with Quiz History beside it.
function lockStartButton() {
  startBtn.textContent = "Completed Today";
  startBtn.classList.replace("btn-outline-success", "btn-secondary");
  startBtn.disabled = true;
  showHistoryButton();
}

// Show the button as ready (e.g. a new day started while the page was open).
// "Continue Quiz" if today's quiz was started but not finished.
function unlockStartButton(quizInProgress) {
  startBtn.textContent = quizInProgress ? "Continue Quiz" : "Start Quiz";
  startBtn.classList.replace("btn-secondary", "btn-outline-success");
  startBtn.disabled = false;
  hideHistoryButton();
}

let currentUser = null;

// Load the streak and today's status from Firestore and show them.
// getStreakData also resets (and saves) the streak to 0 if a day was missed.
async function refreshStreak() {
  if (!currentUser) return;

  try {
    const { currentStreak, completedToday, quizInProgress } =
      await getStreakData(currentUser);
    if (streakEl) {
      streakEl.textContent = currentStreak;
    }

    // One quiz per day: the saved date decides, so this works
    // across tabs and devices and unlocks again tomorrow.
    if (completedToday) {
      lockStartButton();
    } else {
      unlockStartButton(quizInProgress);
    }
  } catch (error) {
    // Don't block the quiz if Firestore can't be reached;
    // submitting still won't count the same day twice.
    console.error("Could not load streak:", error);
    startBtn.disabled = false;
  }
}

onAuthReady(function (user) {
  // Logged-out users go back to the landing page.
  if (!user) {
    location.href = "index.html";
    return;
  }

  currentUser = user;

  // Use email if the user has no display name.
  nameEl.textContent = user.displayName || user.email;

  refreshStreak();
});

// The streak depends on today's date, so re-check it whenever the user
// comes back to this page. Otherwise a tab left open overnight, or a page
// restored with the Back button, keeps showing yesterday's streak.
window.addEventListener("pageshow", function (event) {
  if (event.persisted) refreshStreak();
});

document.addEventListener("visibilitychange", function () {
  if (document.visibilityState === "visible") refreshStreak();
});

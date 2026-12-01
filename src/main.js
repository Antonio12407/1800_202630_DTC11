// src/main.js
// -------------------------------------------------------------
// Runs on main.html (the dashboard / home page for logged-in users).
// Once Firebase reports the logged-in user, it:
//   1. shows "Welcome, <name>!"
//   2. sets the quiz button to one of three states:
//        Start Quiz       today's quiz hasn't been started
//        Continue Quiz    today's quiz was started but not finished
//        Completed Today  today's quiz is done (button disabled), with
//                         a "Quiz History" button added beside it
// This is the only script that changes the button, so they can't
// overwrite each other. (It used to be three scripts, and whichever
// finished loading last won, so "Continue Quiz" sometimes flipped
// back to "Start Quiz".)
// -------------------------------------------------------------

import { onAuthReady } from "/src/authentication.js";
import { getStreakData } from "/src/streak.js";

// The parts of main.html this script fills in.
const nameEl = document.getElementById("name-goes-here");
const startBtn = document.getElementById("start-quiz");

// Keep Start Quiz disabled until the saved completion date is checked,
// so nobody can start a quiz they've already finished today.
startBtn.disabled = true;

// Start Quiz goes to the first question. (For "Continue Quiz" the
// quiz page itself jumps to the saved question: see quizProgress.js.)
startBtn.addEventListener("click", function () {
  location.href = "quiz.html";
});

// The "Quiz History" button shown beside "Completed Today".
// buttonRow is the element around the Start Quiz button. Its original
// class is saved so it can be put back if the history button goes away.
const buttonRow = startBtn.parentElement;
const buttonRowClass = buttonRow.className;
// The history button once it's on the page, or null while it isn't.
let historyBtn = null;

// Add the Quiz History button (only once, even if called again).
function showHistoryButton() {
  if (historyBtn) return; // already there (the page re-checks often)

  // Put the two buttons side by side (even on phones).
  buttonRow.className = "d-flex flex-wrap justify-content-center gap-2";

  // A link styled as a button, matching Start Quiz.
  historyBtn = document.createElement("a");
  historyBtn.href = "history.html";
  historyBtn.className = "btn btn-outline-success btn-lg px-4";
  historyBtn.textContent = "Quiz History";
  buttonRow.appendChild(historyBtn);
}

// Remove the Quiz History button and restore the original layout,
// e.g. when a new day starts while the page is still open.
function hideHistoryButton() {
  if (!historyBtn) return;
  historyBtn.remove();
  historyBtn = null;
  buttonRow.className = buttonRowClass;
}

// Show the button as finished for today, with Quiz History beside it.
// btn-secondary is Bootstrap's grey button, so it looks unavailable.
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

// The logged-in user, saved once Firebase reports them, so
// refreshStreak() can be called again later (see the bottom of the file).
let currentUser = null;

// Load today's quiz status from Firestore and set the button to match.
// getStreakData also resets (and saves) the streak to 0 if a day was missed.
async function refreshStreak() {
  // Firebase hasn't reported the user yet: nothing to load.
  if (!currentUser) return;

  try {
    const { completedToday, quizInProgress } =
      await getStreakData(currentUser);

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

// Runs once Firebase knows whether someone is logged in (and again if
// that changes). `user` is the logged-in user, or null if nobody is.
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
// "pageshow" with event.persisted = the browser restored the page from
// its back/forward cache instead of loading it fresh.
window.addEventListener("pageshow", function (event) {
  if (event.persisted) refreshStreak();
});

// "visibilitychange" fires when the user switches back to this tab.
document.addEventListener("visibilitychange", function () {
  if (document.visibilityState === "visible") refreshStreak();
});

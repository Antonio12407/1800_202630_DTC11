// src/saveHistory.js
// Add-on for results.html. Waits until results.js has scored and
// displayed the quiz, then saves that result (score, completion date,
// and the selected answers) to Firestore (users/{uid}/quizHistory).
// The Quiz History page and the badges are built from these entries.
//
// Continue opens the progress screen, which counts quizzes from this
// history, so Continue waits for the save to finish first (up to a few
// seconds, so a slow connection never traps the user here).

import { onAuthReady } from "/src/authentication.js";
import { saveQuizResult } from "/src/quizHistory.js";
import { resultsReady } from "/src/results.js";

const statusEl = document.getElementById("status");
const continueLink = document.getElementById("continue-link");

// Resolves once saving has finished, failed, or been skipped.
// A Promise is a value that arrives later. Here we keep its `resolve`
// function as markSaveDone, so we can say "done" from inside the save
// code below, and the Continue button can `await saveDone`.
let markSaveDone;
const saveDone = new Promise(function (resolve) {
  markSaveDone = resolve;
});

// Runs once Firebase knows who is logged in (`user` is null if nobody).
onAuthReady(async function (user) {
  try {
    if (!user) return; // results.js handles the signed-out case

    // Wait for results.js to finish scoring.
    const result = await resultsReady;
    if (!result) return; // results.js already showed the error

    // Save it. (saveQuizResult skips it if this quiz was already saved
    // today, e.g. if the user refreshes the results page.)
    await saveQuizResult(user, result);
  } catch (error) {
    console.error("Could not save quiz history:", error);
    if (statusEl) {
      statusEl.textContent =
        "Your results are shown, but they could not be saved to your history.";
    }
  } finally {
    // "finally" runs whether the save worked, failed or was skipped,
    // so Continue is never left waiting forever.
    markSaveDone();
  }
});

// Longest Continue will wait for the save before moving on anyway.
const MAX_WAIT_MS = 4000;

// Continue: wait until this quiz is saved (so the progress screen
// counts it), then go to the progress screen.
// The ?. means "only if the link exists on the page".
continueLink?.addEventListener("click", async function (event) {
  // Stop the link from opening straight away.
  event.preventDefault();

  // Show that something is happening, and block a second click.
  continueLink.setAttribute("aria-disabled", "true");
  continueLink.textContent = "Saving...";

  // Whichever comes first: the save finishing, or the time limit.
  await Promise.race([
    saveDone,
    new Promise(function (resolve) {
      setTimeout(resolve, MAX_WAIT_MS);
    }),
  ]);

  // Now open the link's page (progress.html).
  location.href = continueLink.href;
});

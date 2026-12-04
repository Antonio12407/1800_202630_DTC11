// src/profile.js
// -------------------------------------------------------------
// Runs on profile.html. Shows the logged-in user's:
//   - name and email
//   - number of quizzes completed
//   - current streak, with a "Share my streak" button that copies a
//     short message to the clipboard (e.g. to paste in a group chat)
//   - badges (earned or locked)
// The Log out button is here too (not in the navbar).
// -------------------------------------------------------------

import { onAuthReady, logoutUser } from "./authentication.js";
import { getStreakData } from "./streak.js";
import { copyWithPopup } from "./clipboard.js";
import { getCompletedQuizCount, getPerfectQuizCount } from "./quizHistory.js";
import { getBadges, renderBadges } from "./badges.js";

// Profile page elements, filled in once the user's data loads.
const nameEl = document.getElementById("profile-name");
const quizCountEl = document.getElementById("profile-quiz-count");
const emailEl = document.getElementById("profile-email");
const streakEl = document.getElementById("profile-streak");
const unitEl = document.getElementById("profile-streak-unit");
const shareBtn = document.getElementById("share-streak");
const logoutBtn = document.getElementById("logout-button");
const logoutStatusEl = document.getElementById("logout-status");
const badgeListEl = document.getElementById("badge-list");

// The streak shown on the page, kept here so the Share button can use it.
let currentStreak = 0;
// True while logging out. Logging out makes Firebase report "no user",
// which would normally send the user to the login page (see the bottom
// of this file); this flag stops that so logoutUser() can go home instead.
let loggingOut = false;

// Log out: signs out of Firebase, then logoutUser() goes to index.html.
logoutBtn.addEventListener("click", async function () {
  loggingOut = true;
  logoutBtn.disabled = true; // stop double clicks
  logoutStatusEl.textContent = "";

  try {
    await logoutUser();
  } catch (error) {
    // Something went wrong (e.g. no internet): let the user try again.
    console.error("Could not log out:", error);
    loggingOut = false;
    logoutBtn.disabled = false;
    logoutStatusEl.textContent = "Couldn't log out. Please try again.";
  }
});

// The text that gets copied, e.g. "I'm on a 5-day streak on Quaggle!"
// A streak of 0 gets a friendlier message instead of "a 0-day streak".
function shareMessage(streak) {
  if (streak === 0) {
    return "I'm starting my Quaggle streak!";
  }

  return "I'm on a " + streak + "-day streak on Quaggle!";
}

// Share my streak: copy the message, then show a pop-up saying whether
// it worked (copyWithPopup in clipboard.js; the pop-up library,
// SweetAlert2, is loaded in profile.html).
shareBtn.addEventListener("click", function () {
  copyWithPopup(
    shareMessage(currentStreak),
    "Your streak is ready to share!",
    "Couldn't copy your streak. Please try again."
  );
});

// Runs once Firebase knows who is logged in (`user` is null if nobody).
onAuthReady(async function (user) {
  // The profile belongs to a logged-in user. (While logging out,
  // logoutUser() handles the redirect to index.html instead.)
  if (!user) {
    if (!loggingOut) location.href = "login.html";
    return;
  }

  // Name and email come straight from the Firebase login.
  nameEl.textContent = user.displayName || "Quaggle user";
  emailEl.textContent = user.email || "";

  try {
    // Same streak as the dashboard (0 if a day was missed).
    // `currentStreak: streak` renames the value to avoid clashing with
    // the currentStreak variable above.
    const { currentStreak: streak } = await getStreakData(user);
    currentStreak = streak;
  } catch (error) {
    // Keep showing 0 rather than breaking the whole page.
    console.error("Could not load streak:", error);
  }

  streakEl.textContent = currentStreak;
  unitEl.textContent = currentStreak === 1 ? "day" : "days";
  // The Share button starts disabled in the HTML; turn it on now that
  // there's a streak to share.
  shareBtn.disabled = false;

  // Two counts from the user's quiz history, asked for at the same time:
  //   completed  quizzes completed (shown on the page, and for badges)
  //   perfect    quizzes scored 100% (for the Perfect Score badge)
  // Promise.allSettled waits for both and reports each one separately
  // ("fulfilled" with a value, or "rejected" with an error), so one
  // failing doesn't stop the other from showing.
  const [completedResult, perfectResult] = await Promise.allSettled([
    getCompletedQuizCount(user),
    getPerfectQuizCount(user),
  ]);

  if (completedResult.status === "fulfilled") {
    quizCountEl.textContent = completedResult.value;
  } else {
    // Show a dash rather than a wrong number if the count can't load.
    console.error("Could not load quiz count:", completedResult.reason);
    quizCountEl.textContent = "–";
  }

  // Badges need both counts.
  if (completedResult.status === "fulfilled" && perfectResult.status === "fulfilled") {
    // getBadges works out which are earned; renderBadges draws them.
    renderBadges(
      badgeListEl,
      getBadges({
        completed: completedResult.value,
        perfect: perfectResult.value,
      })
    );
  } else {
    console.error("Could not load badges:", perfectResult.reason || completedResult.reason);
    badgeListEl.textContent = "Couldn't load your badges. Please refresh and try again.";
  }
});

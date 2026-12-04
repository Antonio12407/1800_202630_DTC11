// src/streak.js
// -------------------------------------------------------------
// The daily quiz streak: how many days in a row the user has
// completed the daily quiz.
//
// It is stored on each user's own Firestore document:
//   users/{uid} -> {
//     currentStreak: number        e.g. 4 (days in a row)
//     lastQuizDate:  "YYYY-MM-DD"  the last day a quiz was finished
//     quizProgress:  { date, query } a quiz in progress (quizProgress.js)
//   }
//
// Rules:
//   - Finishing the quiz on the day after the last one adds 1.
//   - Finishing it the same day again doesn't count twice.
//   - Missing a whole calendar day resets the streak to 0.
//
// All dates are the user's LOCAL calendar day (their own clock), so
// "today" means today where the user is, not in UTC.
//
// Used by: main.js (home page), profile.js, progress.js and quiz.js.
// -------------------------------------------------------------

import { db } from "./firebaseConfig.js";
import { doc, getDoc, setDoc } from "firebase/firestore";

// Today's date as text in YYYY-MM-DD format, e.g. "2026-11-30".
// This format is easy to store and compare: two dates are the same
// day exactly when their strings are equal.
export function getTodayDate() {
  const today = new Date();

  const year = today.getFullYear();
  // getMonth() counts from 0 (January = 0), so add 1. padStart adds a
  // leading zero so March is "03", not "3".
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return year + "-" + month + "-" + day;
}

// Whole days since 1970-01-01 for a "YYYY-MM-DD" date, e.g.
// "2026-11-30" -> 20787. It goes up by exactly 1 each day, so it's
// used both to count days between dates (below) and to pick the daily
// quiz (quizzes.js).
// The date is treated as UTC midnight, so a daylight-saving change
// (a 23- or 25-hour day) can't shift the result.
export function dayNumber(dateString) {
  // "2026-11-30" -> [2026, 11, 30]. Date.UTC counts months from 0
  // (January = 0), hence the "- 1".
  const [year, month, day] = dateString.split("-").map(Number);
  // Milliseconds since 1970 divided by milliseconds in one day.
  return Math.floor(Date.UTC(year, month - 1, day) / (1000 * 60 * 60 * 24));
}

// How many calendar days apart two YYYY-MM-DD dates are, e.g.
// daysBetween("2026-11-29", "2026-11-30") is 1.
function daysBetween(firstDate, secondDate) {
  return dayNumber(secondDate) - dayNumber(firstDate);
}

// Read the user's saved streak fields from Firestore.
// A brand-new user may not have them yet, so each one gets a safe
// default (streak 0, no last quiz, no quiz in progress).
// Also returns `userRef` (the document's location) so the caller can
// write back to the same document without building it again.
async function loadStreak(user) {
  // Streaks are saved per user, so there must be a logged-in user.
  if (!user) {
    throw new Error("Please sign in first.");
  }

  // The user's document: users/{their user id}.
  const userRef = doc(db, "users", user.uid);
  // .data() is undefined if the document doesn't exist, so fall back
  // to an empty object and let the defaults below fill in.
  const data = (await getDoc(userRef)).data() || {};

  return {
    userRef: userRef,
    currentStreak: data.currentStreak || 0,
    lastQuizDate: data.lastQuizDate || "",
    quizProgress: data.quizProgress || null, // saved by quizProgress.js
  };
}

// Called by quiz.js when the user answers the last question.
// Updates the streak and today's completion date in Firestore, and
// returns the new streak number.
export async function recordQuizCompletion(user) {
  const { userRef, currentStreak, lastQuizDate } = await loadStreak(user);
  const today = getTodayDate();

  // A quiz was already completed today: don't count it twice.
  if (lastQuizDate === today) {
    return currentStreak;
  }

  // Last quiz was yesterday: the streak continues, so add 1.
  // Anything else (first quiz ever, or a gap of 2+ days): start at 1.
  const completedYesterday = lastQuizDate !== "" && daysBetween(lastQuizDate, today) === 1;
  const newStreak = completedYesterday ? currentStreak + 1 : 1;

  // Save both fields. { merge: true } only changes these two fields and
  // keeps the rest of the user's document (name, email, ...) as it is.
  await setDoc(
    userRef,
    {
      currentStreak: newStreak,
      lastQuizDate: today,
    },
    { merge: true }
  );

  return newStreak;
}

// Called whenever a page needs to show the streak (home, profile,
// progress) and by checkDailyQuizLimit below.
// Returns:
//   currentStreak   the streak to show (0 if a day was missed)
//   completedToday  true if today's quiz is already done
//   quizInProgress  true if today's quiz was started but not finished
//                   (the home page then says "Continue Quiz")
// If a whole day was missed, the reset to 0 is also saved to Firestore.
export async function getStreakData(user) {
  const { userRef, currentStreak, lastQuizDate, quizProgress } = await loadStreak(user);
  const today = getTodayDate();

  // The streak is only alive if the last quiz was today or yesterday.
  // A gap of 2+ days means at least one whole day had no quiz.
  // (lastQuizDate is "" for a user who has never finished a quiz.)
  const missedDay = lastQuizDate !== "" && daysBetween(lastQuizDate, today) > 1;

  if (missedDay && currentStreak !== 0) {
    // Save the reset so Firestore matches what the user sees.
    // Only writes once: after this the stored streak is already 0,
    // so the condition above is false on later visits.
    try {
      await setDoc(userRef, { currentStreak: 0 }, { merge: true });
    } catch (error) {
      // Still show 0; the reset will be saved on the next load.
      console.error("Could not save streak reset:", error);
    }
  }

  const completedToday = lastQuizDate === today;

  return {
    currentStreak: missedDay ? 0 : currentStreak,
    completedToday: completedToday,
    // In progress = not finished today, AND quizProgress.js saved a
    // spot in a quiz today (its `query` is the quiz page's URL
    // settings, e.g. "question=3&answer1=..."). Boolean(...) turns the
    // result into a plain true/false.
    quizInProgress:
      !completedToday && Boolean(quizProgress && quizProgress.date === today && quizProgress.query),
  };
}

// Called by the quiz page once Firebase reports
// the user. Enforces one quiz per day using the saved completion date,
// so it can't be skipped by opening a quiz page directly, in a new tab,
// or on another device.
export async function checkDailyQuizLimit(user) {
  // The quiz is saved per user, so it needs a login.
  if (!user) {
    location.href = "login.html";
    return;
  }

  try {
    const { completedToday } = await getStreakData(user);

    // Today's quiz is already done: back to the dashboard,
    // which shows "Completed Today". location.replace (instead of
    // location.href) means the Back button won't return to the quiz.
    if (completedToday) {
      location.replace("main.html");
    }
  } catch (error) {
    // If Firestore can't be reached, let the user keep going;
    // submitting still won't count the same day twice.
    console.error("Could not check today's quiz:", error);
  }
}

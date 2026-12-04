// src/quizHistory.js
// -------------------------------------------------------------
// Saves and reads the user's quiz history in Firestore. Every finished
// quiz is one document in the user's own "quizHistory" subcollection:
//
//   users/{uid}/quizHistory/{date}_{quizId}  e.g. "2026-11-24_abc123"
//     quizId         which quiz it was
//     score, total   e.g. 4 and 5
//     percentage     e.g. 80
//     answers        what the user picked for each question
//     completedDate  "YYYY-MM-DD" (the user's local day)
//     completedAt    the exact time, set by Firestore's server
//
// Used by: saveHistory.js (saves after the results page), history.js
// and historyDetail.js (Quiz History pages), profile.js and
// progress.js (quiz counts for the badges).
// -------------------------------------------------------------

import { db } from "./firebaseConfig.js";
import {
  collection,
  doc,
  getDoc,
  setDoc,
  getDocs,
  query,
  orderBy,
  where,
  serverTimestamp,
  getCountFromServer,
} from "firebase/firestore";
import { getTodayDate } from "./streak.js";

// Save one finished quiz. The second argument is the result from
// results.js; `answers = []` means "an empty list if none was given".
// Returns true if it was saved, or false if this quiz was already
// saved today (e.g. the user refreshed the results page).
export async function saveQuizResult(user, { quizId, score, total, answers = [] }) {
  if (!user) {
    throw new Error("Please sign in first.");
  }

  // The entry's id is today's date + the quiz id, so the same quiz on
  // the same day always gets the same id and can't be saved twice.
  const completedDate = getTodayDate();
  const entryRef = doc(
    db,
    "users",
    user.uid,
    "quizHistory",
    completedDate + "_" + quizId
  );

  // Already saved: keep the first result.
  if ((await getDoc(entryRef)).exists()) {
    return false;
  }

  // Create the entry. percentage is rounded to a whole number; the
  // "total > 0" check avoids dividing by zero.
  await setDoc(entryRef, {
    quizId: quizId,
    score: score,
    total: total,
    percentage: total > 0 ? Math.round((score / total) * 100) : 0,
    // Each answer the user picked, with the correct answer and whether
    // they got it right (shown later on the quiz result page).
    answers: answers.map(function (answer) {
      return {
        questionNumber: answer.questionNumber,
        question: answer.question,
        selected: answer.selected,
        selectedText: answer.selectedText,
        correctAnswer: answer.correctAnswer,
        isCorrect: answer.isCorrect,
      };
    }),
    completedDate: completedDate,
    // serverTimestamp() = "now" according to Firestore's own clock, so
    // the time is right even if the user's device clock is wrong.
    completedAt: serverTimestamp(),
  });

  return true;
}

// How many quizzes the user has completed (one history entry per quiz).
// Asks Firestore for just the count, without downloading every entry.
// getCountFromServer is cheaper and faster than getDocs here: Firestore
// counts the documents itself and sends back a single number.
// Used by the profile page and the progress screen (for the badges).
export async function getCompletedQuizCount(user) {
  if (!user) {
    throw new Error("Please sign in first.");
  }

  const snapshot = await getCountFromServer(
    collection(db, "users", user.uid, "quizHistory")
  );
  return snapshot.data().count;
}

// How many of those quizzes were scored 100% (for the "Perfect Score"
// badge). Same idea as above, but where(...) only counts the history
// entries whose percentage is exactly 100.
export async function getPerfectQuizCount(user) {
  if (!user) {
    throw new Error("Please sign in first.");
  }

  const snapshot = await getCountFromServer(
    query(
      collection(db, "users", user.uid, "quizHistory"),
      where("percentage", "==", 100)
    )
  );
  return snapshot.data().count;
}

// Every saved quiz for the Quiz History page, newest first:
//   [{ id, score, total, percentage, completedDate, completedAt }, ...]
export async function getQuizHistory(user) {
  if (!user) {
    throw new Error("Please sign in first.");
  }

  // orderBy("completedAt", "desc") = sorted by finish time, newest first.
  const historyQuery = query(
    collection(db, "users", user.uid, "quizHistory"),
    orderBy("completedAt", "desc")
  );
  const snapshot = await getDocs(historyQuery);

  // Turn each Firestore document into a plain object. completedAt is a
  // Firestore Timestamp; .toDate() makes it a normal JavaScript Date.
  return snapshot.docs.map(function (entry) {
    const data = entry.data();
    return {
      id: entry.id,
      score: data.score,
      total: data.total,
      percentage: data.percentage,
      completedDate: data.completedDate,
      completedAt: data.completedAt ? data.completedAt.toDate() : null,
    };
  });
}

// One saved quiz, with the user's answers, for the Quiz Result page
// (historyDetail.js). Returns null if there's no entry with that id.
export async function getQuizHistoryEntry(user, entryId) {
  if (!user) {
    throw new Error("Please sign in first.");
  }

  // Read users/{uid}/quizHistory/{entryId}.
  const entrySnap = await getDoc(
    doc(db, "users", user.uid, "quizHistory", entryId)
  );

  if (!entrySnap.exists()) {
    return null;
  }

  const data = entrySnap.data();
  return {
    id: entrySnap.id,
    quizId: data.quizId,
    score: data.score,
    total: data.total,
    percentage: data.percentage,
    answers: data.answers || [],
    completedDate: data.completedDate,
  };
}
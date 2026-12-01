// src/quizHistory.js
// -------------------------------------------------------------
// Quiz history, stored in Firestore (not in the browser):
//   users/{uid}/quizHistory/{YYYY-MM-DD_quizId}
// Each entry holds the score, the date, and every answer the user picked.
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

// Save one finished quiz. The id is "date_quizId", so saving the same
// quiz twice on one day can't create a duplicate.
// Returns true if saved, false if it was already saved.
export async function saveQuizResult(user, { quizId, score, total, answers = [] }) {
  if (!user) {
    throw new Error("Please sign in first.");
  }

  const completedDate = getTodayDate();
  const entryRef = doc(
    db,
    "users",
    user.uid,
    "quizHistory",
    completedDate + "_" + quizId
  );

  // Keep the first result if one already exists.
  if ((await getDoc(entryRef)).exists()) {
    return false;
  }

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
    completedAt: serverTimestamp(), // set by Firestore, used for sorting
  });

  return true;
}

// How many quizzes the user has completed (one history entry per quiz).
// Asks Firestore for just the count, without downloading every entry.
export async function getCompletedQuizCount(user) {
  if (!user) {
    throw new Error("Please sign in first.");
  }

  const snapshot = await getCountFromServer(
    collection(db, "users", user.uid, "quizHistory")
  );
  return snapshot.data().count;
}

// How many quizzes the user finished with a perfect score (100%).
// Used by the "Perfect Score" badge.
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

// The user's whole history for the list page, newest first.
export async function getQuizHistory(user) {
  if (!user) {
    throw new Error("Please sign in first.");
  }

  const historyQuery = query(
    collection(db, "users", user.uid, "quizHistory"),
    orderBy("completedAt", "desc")
  );
  const snapshot = await getDocs(historyQuery);

  return snapshot.docs.map(function (entry) {
    const data = entry.data();
    return {
      id: entry.id,
      score: data.score,
      total: data.total,
      percentage: data.percentage,
      completedDate: data.completedDate,
      // Turn the Firestore timestamp into a normal JavaScript date.
      completedAt: data.completedAt ? data.completedAt.toDate() : null,
    };
  });
}

// One saved quiz for the detail page, read directly by its id.
// Returns null if it doesn't exist.
export async function getQuizHistoryEntry(user, entryId) {
  if (!user) {
    throw new Error("Please sign in first.");
  }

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
    answers: data.answers || [], // older entries were saved without answers
    completedDate: data.completedDate,
  };
}
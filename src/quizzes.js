// src/quizzes.js
// -------------------------------------------------------------
// Loads quizzes from Firestore and picks which one is "today's quiz".
// Used by quiz.js (to show the questions), results.js (to score the
// answers) and historyDetail.js (to show past answers).
//
// Quizzes are added by hand in the Firebase console, no code needed:
//
//   Quizzes/{auto id}                     a quiz (fields optional, see below)
//   Quizzes/{auto id}/question/{auto id}  one question:
//     details      the question text            (string)
//     M_C          the options { A, B, C, D }   (map of strings)
//     answer       the correct letter, e.g. "B" (string)
//     img          image URL, or ""             (string)
//     explanation  why the answer is right      (string)
//
// Optional quiz fields:
//   title          a name for the quiz                       (string)
//   order          its place in the daily rotation: 1, 2, 3  (number)
//   questionOrder  question ids in display order             (array)
//
// The quizzes take turns by day. Quizzes with an `order` come first,
// sorted by it; the rest follow, sorted by id. Without questionOrder,
// questions are shown sorted by id (the same order on every page).
//
// Why everything is sorted: Firestore doesn't promise to return
// documents in any particular order. Sorting the same way everywhere
// means every page and every device agrees on which quiz is today's
// and which question is "question 3".
// -------------------------------------------------------------

import { db } from "./firebaseConfig.js";
import { collection, doc, getDoc, getDocs } from "firebase/firestore";
// getTodayDate: today as "YYYY-MM-DD"; dayNumber: that date as a day
// count that goes up by 1 each day (both in streak.js).
import { getTodayDate, dayNumber } from "./streak.js";

// Sort helper: compares two Firestore documents by their id, so the
// order is the same on every page. Returns -1, 1 or 0 as sort() expects.
function byId(a, b) {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

// The id of today's quiz.
// The quizzes are put in a fixed order, then the day number picks one:
// with 3 quizzes, day 0 -> quiz 1, day 1 -> quiz 2, day 2 -> quiz 3,
// day 3 -> quiz 1 again, and so on. Everyone gets the same quiz on the
// same day, and a new one appears at midnight.
export async function getTodaysQuizId() {
  // Every document in the Quizzes collection.
  const snapshot = await getDocs(collection(db, "Quizzes"));

  if (snapshot.empty) {
    throw new Error("No quizzes found. Add one to the Quizzes collection in Firestore.");
  }

  // Quizzes with an `order` number first (by that number), then the rest by id.
  // slice() makes a copy so we never re-order Firestore's own list.
  const quizzes = snapshot.docs.slice().sort(function (a, b) {
    const orderA = a.data().order;
    const orderB = b.data().order;
    const hasA = typeof orderA === "number";
    const hasB = typeof orderB === "number";

    // Both have an order: smaller number first.
    if (hasA && hasB && orderA !== orderB) return orderA - orderB;
    // Only one has an order: that one goes first.
    if (hasA !== hasB) return hasA ? -1 : 1;
    // Neither (or the same order): fall back to the id.
    return byId(a, b);
  });

  // % (remainder) wraps the day number around the number of quizzes,
  // giving a position from 0 to quizzes.length - 1.
  const index = dayNumber(getTodayDate()) % quizzes.length;
  return quizzes[index].id;
}

// One quiz with its questions in display order:
//   { id, title, questions: [{ id, details, M_C, answer, img, explanation }, ...] }
// Throws an error (shown on the page by the caller) if the quiz is
// missing or has no questions.
export async function getQuiz(quizId) {
  // The quiz document itself (for its title and questionOrder).
  const quizSnapshot = await getDoc(doc(db, "Quizzes", quizId));

  if (!quizSnapshot.exists()) {
    throw new Error("Quiz not found.");
  }

  const quiz = quizSnapshot.data();
  // Its questions live in a "question" subcollection under the quiz.
  const questionsSnapshot = await getDocs(collection(db, "Quizzes", quizId, "question"));

  if (questionsSnapshot.empty) {
    throw new Error("This quiz has no questions yet.");
  }

  // Turn each Firestore document into a plain object that also keeps
  // its id ({ id, details, M_C, ... }), then sort them by id.
  const questions = questionsSnapshot.docs
    .map(function (questionDoc) {
      return { id: questionDoc.id, ...questionDoc.data() };
    })
    .sort(byId);

  // If the quiz lists its questions in order, follow that list
  // (questions missing from it go last, still sorted by id).
  const order = Array.isArray(quiz.questionOrder) ? quiz.questionOrder : [];
  if (order.length > 0) {
    // A question's place in questionOrder; questions not in the list
    // get a number past the end, so they sort after all listed ones.
    function position(question) {
      const index = order.indexOf(question.id);
      return index === -1 ? order.length : index;
    }
    // Sort by that place; ties (both unlisted) fall back to the id.
    questions.sort(function (a, b) {
      return position(a) - position(b) || byId(a, b);
    });
  }

  return {
    id: quizId,
    title: quiz.title || "",
    questions: questions,
  };
}

// src/historyDetail.js
// -------------------------------------------------------------
// Runs on history-detail.html ("Quiz Result"), which opens when the
// user taps a quiz on the Quiz History page.
//
// The page address says which quiz to show, e.g.
//   history-detail.html?id=2026-11-24_abc123
// (the id of the entry in users/{uid}/quizHistory, made by
// quizHistory.js as "<date>_<quiz id>").
//
// It shows the date, the score, and one card per question:
//   Question 2 - Incorrect
//   <the question text>
//   Your answer: B. ...
//   Correct answer: C. ...      (only for wrong answers)
// -------------------------------------------------------------

import { onAuthReady } from "/src/authentication.js";
import { getQuizHistoryEntry } from "/src/quizHistory.js";
import { getQuiz } from "/src/quizzes.js";

const dateEl = document.getElementById("detail-date");
const statusEl = document.getElementById("detail-status");
const listEl = document.getElementById("answer-list");

// The history entry's id from the page address (?id=...).
const quizId = new URLSearchParams(window.location.search).get("id");

// Runs once Firebase knows who is logged in (`user` is null if nobody).
onAuthReady(async function (user) {
  // Quiz history belongs to a logged-in user.
  if (!user) {
    location.href = "login.html";
    return;
  }

  try {
    // The saved result: { quizId, score, total, percentage, answers, completedDate }
    const quiz = await getQuizHistoryEntry(user, quizId);

    // No entry with that id (e.g. a mistyped or old link).
    if (quiz === null) {
      statusEl.textContent = "Quiz not found.";
      return;
    }

    // "2026-11-24" -> "November 24, 2026" (same format as the home page)
    const [year, month, day] = quiz.completedDate.split("-").map(Number);
    dateEl.textContent = new Date(year, month - 1, day).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    // e.g. "4 / 5 correct (80%)"
    statusEl.textContent =
      quiz.score + " / " + quiz.total + " correct (" + quiz.percentage + "%)";

    // Quizzes taken before answers were saved only have the score.
    if (quiz.answers.length === 0) {
      statusEl.textContent += " - Detailed answers were not saved for this quiz.";
    }

    // Load the original quiz too, to show the full text of the correct
    // answer (the history only stores its letter). If that fails, the
    // page still works and just shows the letter.
    let questions = [];
    try {
      questions = (await getQuiz(quiz.quizId)).questions;
    } catch (error) {
      console.error("Could not load the original quiz:", error);
    }

    // One card per answered question.
    for (let i = 0; i < quiz.answers.length; i++) {
      // { questionNumber, question, selected, selectedText, correctAnswer, isCorrect }
      const answer = quiz.answers[i];

      const item = document.createElement("li");
      const title = document.createElement("strong");
      const questionText = document.createElement("p");
      const yourAnswer = document.createElement("p");

      // "correct" / "incorrect" gives the card its green or red left
      // border (styles/history.css).
      if (answer.isCorrect) {
        item.className = "answer-card correct";
        title.textContent = "Question " + answer.questionNumber + " - Correct";
      } else {
        item.className = "answer-card incorrect";
        title.textContent = "Question " + answer.questionNumber + " - Incorrect";
      }

      questionText.textContent = answer.question;
      yourAnswer.textContent = "Your answer: " + answer.selectedText;

      item.appendChild(title);
      item.appendChild(questionText);
      item.appendChild(yourAnswer);

      // For wrong answers, also show the right one.
      if (!answer.isCorrect) {
        // The same question in the original quiz (question 1 = index 0).
        const original = questions[answer.questionNumber - 1];
        // Just the letter (e.g. "C") unless the full text can be found.
        let correctText = answer.correctAnswer;

        // M_C holds the option texts, e.g. M_C["C"] = "Check the date".
        if (original && original.M_C && original.M_C[answer.correctAnswer]) {
          correctText = answer.correctAnswer + ". " + original.M_C[answer.correctAnswer];
        }

        const rightAnswer = document.createElement("p");
        rightAnswer.textContent = "Correct answer: " + correctText;
        item.appendChild(rightAnswer);
      }

      listEl.appendChild(item);
    }
  } catch (error) {
    // e.g. no internet: say so instead of a page stuck on "Loading...".
    console.error("Could not load quiz:", error);
    statusEl.textContent = "Could not load this quiz. Please try again.";
  }
});
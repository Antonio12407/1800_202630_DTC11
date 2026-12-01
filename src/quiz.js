// src/quiz.js
// -------------------------------------------------------------
// Runs on quiz.html and shows ONE question at a time.
//
// How the quiz moves between questions: there is no saved state on the
// page. Instead, everything is kept in the page address (URL), and
// answering a question reloads quiz.html with the next question number
// and the answer added, e.g.
//   quiz.html?quiz=abc123&total=5&question=3&answer1=B. ...&answer2=A. ...
// This means a refresh never loses progress, and quizProgress.js can
// save the address so "Continue Quiz" brings the user back here.
//
// After each answer a pop-up explains whether it was right
// (answerBreakdown.js). After the last question the quiz is recorded
// as completed (streak.js) and the user goes to results.html.
// -------------------------------------------------------------

import { onAuthReady } from "./authentication.js";
import { checkDailyQuizLimit, recordQuizCompletion } from "./streak.js";
import { getTodaysQuizId, getQuiz } from "./quizzes.js";
import { showAnswerBreakdown } from "./answerBreakdown.js";

// One quiz per day: redirects if today's quiz is already done
// (or to login if signed out). Uses the saved Firestore date.
// `userReady` resolves with the logged-in user, needed to save the
// quiz as completed after the last question.
// (Wrapping onAuthReady in a Promise lets the answer buttons below
// simply `await userReady` instead of tracking the user themselves.)
const userReady = new Promise(function (resolve) {
    onAuthReady(function (user) {
        checkDailyQuizLimit(user);
        resolve(user);
    });
});

// Load the quiz, show the current question, and set up the answer
// buttons. Any error (no internet, quiz missing) is shown on the page.
async function loadQuiz() {
    // The four answer buttons in quiz.html (A, B, C, D in that order).
    const answerButtons = document.querySelectorAll(".answer-button");

    try {
        // The URL carries the quiz state between pages:
        //   quiz=<quiz id>, total=<question count>, answer1, answer2, ...
        const parameters = new URLSearchParams(window.location.search);

        // Keep the quiz the user started, even if midnight passes;
        // otherwise start today's quiz.
        const quizId = parameters.get("quiz") || await getTodaysQuizId();
        const quiz = await getQuiz(quizId);
        const questions = quiz.questions;

        // Remember the quiz id and question count in the URL for the
        // next pages (the next question, and results.html).
        parameters.set("quiz", quizId);
        parameters.set("total", String(questions.length));

        // Which question to show. A missing or out-of-range number
        // (e.g. a fresh start, or an edited URL) starts at question 1.
        let questionNumber = Number(parameters.get("question"));

        if (!questionNumber || questionNumber < 1 ||
            questionNumber > questions.length) {
            questionNumber = 1;
        }

        // Get the current question. Arrays start at 0, so question 1
        // is questions[0].
        const question = questions[questionNumber - 1];

        // Display the question number and text.
        document.getElementById("question-title").textContent =
            "Question " + questionNumber;

        document.getElementById("question-description").textContent =
            question.details;

        // Display an image only if the question has one
        // (the box is hidden by default in quiz.html).
        const questionImage = document.querySelector(".image-placeholder");

        if (questionImage && question.img) {
            questionImage.style.backgroundImage =
                "url('" + question.img + "')";
            questionImage.style.backgroundSize = "cover";
            questionImage.style.backgroundPosition = "center";
            questionImage.hidden = false;
        }

        // Display the four multiple-choice answers.
        const letters = ["A", "B", "C", "D"];

        answerButtons.forEach(function (button, index) {
            const letter = letters[index];

            button.textContent =
                letter + ". " + question.M_C[letter];
        });

        // Show the previously selected answer (e.g. after the Back
        // button) with an outline. aria-pressed tells screen readers
        // which button is the chosen one.
        const savedAnswer = parameters.get("answer" + questionNumber);

        answerButtons.forEach(function (button) {
            if (button.textContent.trim() === savedAnswer) {
                button.setAttribute("aria-pressed", "true");
                button.style.outline = "3px solid #8A5A3A";
            } else {
                button.setAttribute("aria-pressed", "false");
                button.style.outline = "";
            }
        });

        // When an answer is selected: show the breakdown pop-up (right or
        // wrong, and why), then move to the next question.
        answerButtons.forEach(function (button, index) {
            button.addEventListener("click", async function () {

                // Keep the user's selected answer in the URL, e.g.
                // answer2 = "B. The address ends in .co". results.js
                // reads these to score the quiz.
                parameters.set(
                    "answer" + questionNumber,
                    button.textContent.trim()
                );

                // No double answers while the pop-up is open.
                answerButtons.forEach(function (other) {
                    other.disabled = true;
                });

                const isLastQuestion = questionNumber >= questions.length;

                // Show the "Correct! / Not quite" pop-up and wait until
                // the user closes it. letters[index] is the letter of
                // the button that was clicked.
                try {
                    await showAnswerBreakdown(question, letters[index], isLastQuestion);
                } catch (error) {
                    // Never block the quiz because the pop-up failed.
                    console.error("Could not show answer breakdown:", error);
                }

                if (!isLastQuestion) {
                    // Move to the next question: reload quiz.html with
                    // question = the next number (answers so far kept).
                    parameters.set(
                        "question",
                        String(questionNumber + 1)
                    );

                    window.location.href =
                        "quiz.html?" + parameters.toString();
                    return;
                }

                // Last question: the quiz is complete. Save it (streak and
                // today's completion date), then go straight to the results.
                try {
                    const user = await userReady;
                    await recordQuizCompletion(user);

                    // Pass the selected answers (answer1, answer2, ...) along
                    // so the results page can score them and save them to
                    // quiz history.
                    parameters.delete("question");
                    window.location.href =
                        "results.html?" + parameters.toString();
                } catch (error) {
                    console.error("Could not save quiz completion:", error);

                    // Let the user try again by picking their answer again.
                    answerButtons.forEach(function (other) {
                        other.disabled = false;
                    });

                    // Explain the problem in a pop-up (or a plain browser
                    // alert if the SweetAlert2 library didn't load).
                    const message = "Could not save your progress. Please pick your answer again to retry.";
                    if (window.Swal) {
                        window.Swal.fire({ icon: "error", title: "Something went wrong", text: message });
                    } else {
                        alert(message);
                    }
                }
            });
        });

        // Display the quiz progress as "2 / 5" with one segment per
        // question: done (answered), current, and upcoming.
        // e.g. on question 3 of 5:  [done][done][current][upcoming][upcoming]
        // The colours for each class are in styles/quiz.css.
        const total = questions.length;
        const progress = document.getElementById("quiz-progress");

        // Clear any old segments, then add one <span> per question.
        progress.replaceChildren();
        for (let number = 1; number <= total; number++) {
            const segment = document.createElement("span");
            segment.className = "quiz-progress-segment " +
                (number < questionNumber ? "done"
                    : number === questionNumber ? "current" : "upcoming");
            progress.appendChild(segment);
        }

        // Screen readers announce the progress as "Question 2 of 5".
        progress.setAttribute("aria-valuemax", String(total));
        progress.setAttribute("aria-valuenow", String(questionNumber));
        progress.setAttribute("aria-valuetext",
            "Question " + questionNumber + " of " + total);

        // The "2 / 5" pill next to the segments.
        document.getElementById("progress-label").textContent =
            questionNumber + " / " + total;

    } catch (error) {
        // Something went wrong loading the quiz: show the error in place
        // of the question and disable the buttons so nothing breaks.
        console.error("Error loading quiz:", error);

        document.getElementById("question-title").textContent =
            "Unable to load quiz";

        document.getElementById("question-description").textContent =
            error.message;

        answerButtons.forEach(function (button) {
            button.disabled = true;
        });
    }
}

// Start as soon as the page loads.
loadQuiz();

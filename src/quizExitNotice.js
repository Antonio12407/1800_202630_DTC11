// src/quizExitNotice.js
// -------------------------------------------------------------
// Runs on quiz.html. If the user leaves the quiz part-way through
// (by tapping Home, Profile or Settings in the navbar), show a pop-up
// like the others in the app telling them their progress is saved,
// then take them where they tapped.
//
// Progress is saved by quizProgress.js once at least one question has
// been answered (the answers are in the URL: answer1, answer2, ...),
// so the pop-up only appears then. On the home page, Start Quiz then
// says "Continue Quiz" (continueQuiz.js).
//
// Browsers don't allow custom pop-ups when closing the tab or pressing
// Back, so this covers leaving through the navbar.
// -------------------------------------------------------------

const parameters = new URLSearchParams(window.location.search);

// True once the user has answered at least one question.
function hasProgress() {
  for (const key of parameters.keys()) {
    if (/^answer\d+$/.test(key)) return true;
  }
  return false;
}

document.addEventListener("click", async function (event) {
  const link = event.target.closest("site-navbar a[href]");
  if (!link) return;

  const href = link.getAttribute("href");
  if (!href || href === "#") return;            // e.g. the logo
  if (!hasProgress() || !window.Swal) return;   // nothing saved yet: just go

  event.preventDefault();

  await window.Swal.fire({
    icon: "success",
    title: "Your progress is saved",
    text: "Pick up where you left off any time with Continue Quiz on the home page.",
    confirmButtonText: "OK",
    confirmButtonColor: "#3E2415",
    timer: 3000,
    timerProgressBar: true
  });

  location.href = link.href;
});

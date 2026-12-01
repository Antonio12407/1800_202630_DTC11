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
// says "Continue Quiz" (main.js).
//
// Browsers don't allow custom pop-ups when closing the tab or pressing
// Back, so this covers leaving through the navbar.
// -------------------------------------------------------------

// The settings in the page address (quiz, question, answer1, ...).
const parameters = new URLSearchParams(window.location.search);

// True once the user has answered at least one question, i.e. the URL
// has a setting named "answer" followed by a number (answer1, answer2...).
function hasProgress() {
  for (const key of parameters.keys()) {
    if (/^answer\d+$/.test(key)) return true;
  }
  return false;
}

// One click listener on the whole page catches clicks on any navbar
// link. (The navbar is drawn by site-navbar.js, so listening on the
// document works even though the links are added after this runs.)
document.addEventListener("click", async function (event) {
  // closest() finds the navbar link that was clicked, even if the click
  // landed on its icon or label inside it. null = not a navbar link.
  const link = event.target.closest("site-navbar a[href]");
  if (!link) return;

  const href = link.getAttribute("href");
  if (!href || href === "#") return;            // e.g. the logo
  if (!hasProgress() || !window.Swal) return;   // nothing saved yet: just go

  // Stop the link opening straight away, so the pop-up can show first.
  event.preventDefault();

  // Wait for the pop-up: it closes on OK or by itself after 3 seconds
  // (the bar along the bottom shows the time left).
  await window.Swal.fire({
    icon: "success",
    title: "Your progress is saved",
    text: "Pick up where you left off any time with Continue Quiz on the home page.",
    confirmButtonText: "OK",
    confirmButtonColor: "#3E2415",
    timer: 3000,
    timerProgressBar: true
  });

  // Then go where the user tapped.
  location.href = link.href;
});

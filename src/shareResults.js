
// src/shareResults.js
// -------------------------------------------------------------
// Copies quiz results to the clipboard and displays a popup.
// -------------------------------------------------------------

import { resultsReady } from "./results.js";
import { copyWithPopup } from "./clipboard.js";

// The "Share results" button on results.html.
const shareBtn = document.getElementById("share-score");

// Wait for the quiz results to finish loading.
const result = await resultsReady;

if (result) {
  // Enable the Share button once the results are available.
  shareBtn.disabled = false;

  shareBtn.addEventListener("click", function () {
    // Create a message with the user's quiz score.
    const message =
      "I scored " + result.score + "/" + result.total +
      " on today's Quaggle quiz!";

    // Copy the message and show the "Copied" (or "Copy failed") pop-up.
    copyWithPopup(
      message,
      "Your quiz results are ready to share!",
      "Couldn't copy your results. Please try again."
    );
  });
}


// src/shareResults.js
// -------------------------------------------------------------
// Copies quiz results to the clipboard and displays a popup.
// -------------------------------------------------------------

import { resultsReady } from "./results.js";
import { copyToClipboard } from "./clipboard.js";

// The "Share results" button on results.html.
const shareBtn = document.getElementById("share-score");

// Wait for the quiz results to finish loading.
const result = await resultsReady;

if (result) {
  // Enable the Share button once the results are available.
  shareBtn.disabled = false;

  shareBtn.addEventListener("click", async function () {
    // Create a message with the user's quiz score.
    const message =
      "I scored " + result.score + "/" + result.total +
      " on today's Quaggle quiz!";

    try {
      // Copy the message to the clipboard.
      await copyToClipboard(message);

      // Show a success popup that closes automatically after 2 seconds.
      await Swal.fire({
        icon: "success",
        title: "Copied to clipboard!",
        text: "Your quiz results are ready to share!",
        timer: 2000,
        showConfirmButton: false
      });

    } catch (error) {
      // Log the error and show a popup if copying fails.
      console.error("Could not copy results:", error);

      await Swal.fire({
        icon: "error",
        title: "Copy failed",
        text: "Couldn't copy your results. Please try again.",
        confirmButtonText: "OK"
      });
    }
  });
}

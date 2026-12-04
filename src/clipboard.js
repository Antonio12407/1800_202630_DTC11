// src/clipboard.js
// -------------------------------------------------------------
// Shared helper for the "Share" buttons (profile page, results page).
// -------------------------------------------------------------

// Copy text to the clipboard. Uses the Clipboard API, with a fallback
// for browsers or pages where it isn't available (e.g. plain http).
// Throws if the text could not be copied.
export async function copyToClipboard(text) {
  // The modern way. Browsers only allow it on secure pages (https, or
  // localhost while developing), hence the isSecureContext check.
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  // Fallback (older browsers / plain http): put the text in a hidden
  // text box, select it, and run the browser's old "copy" command.
  // position: fixed + opacity 0 keep it invisible and stop the page
  // from scrolling to it; readonly stops phones opening the keyboard.
  const textArea = document.createElement("textarea");
  textArea.value = text;
  textArea.setAttribute("readonly", "");
  textArea.style.position = "fixed";
  textArea.style.opacity = "0";
  document.body.appendChild(textArea);
  textArea.select();

  // execCommand returns false if the browser blocked the copy.
  // Remove the hidden text box either way.
  const copied = document.execCommand("copy");
  textArea.remove();

  if (!copied) {
    throw new Error("Copy command was blocked.");
  }
}

// Copy text and tell the user whether it worked, with the same pop-ups
// on every Share button:
//   success: "Copied to clipboard!" + successText, closes after 2 seconds
//   failure: "Copy failed" + failureText, with an OK button
// Uses SweetAlert2 (window.Swal), which the page must load.
// e.g. copyWithPopup("I'm on a 5-day streak!", "Your streak is ready to share!",
//                    "Couldn't copy your streak. Please try again.");
export async function copyWithPopup(text, successText, failureText) {
  try {
    await copyToClipboard(text);

    await window.Swal.fire({
      icon: "success",
      title: "Copied to clipboard!",
      text: successText,
      timer: 2000,
      showConfirmButton: false,
    });
  } catch (error) {
    console.error("Could not copy:", error);

    await window.Swal.fire({
      icon: "error",
      title: "Copy failed",
      text: failureText,
      confirmButtonText: "OK",
    });
  }
}

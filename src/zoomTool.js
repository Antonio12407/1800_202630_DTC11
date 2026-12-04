// src/zoomTool.js
// -------------------------------------------------------------
// Zooms the question text in and out by changing its font size.
// -------------------------------------------------------------

// Set the minimum, maximum and increment for the zoom level.
const MIN = 0.8; // 80%
const MAX = 2.0; // 200%
const STEP = 0.1; // 10%

// Get the question text, zoom buttons and percentage label.
const textElements = document.querySelectorAll("#question-description");
const zoomIn = document.getElementById("zoom-in-btn");
const zoomOut = document.getElementById("zoom-out-btn");
const label = document.getElementById("zoom-label");

// Start at the original font size (100%).
let scale = 1;

// Apply the current zoom level to the question text.
function applyZoom() {
  for (const el of textElements) {
    // Reset the font size before scaling to prevent cumulative resizing.
    el.style.fontSize = "";
    // e.g. 16px * 1.2 = "19.2px". parseFloat turns "16px" into 16.
    el.style.fontSize = `${parseFloat(getComputedStyle(el).fontSize) * scale}px`;
  }

  // Update the displayed zoom percentage.
  label.textContent = `${Math.round(scale * 100)}%`;

  // Disable the zoom buttons when their respective limits are reached.
  zoomOut.disabled = scale <= MIN;
  zoomIn.disabled = scale >= MAX;
}

// Adjust the zoom level without exceeding the minimum or maximum.
function change(delta) {
  scale = Math.min(MAX, Math.max(MIN, Math.round((scale + delta) * 10) / 10));
  applyZoom();
}

// Increase or decrease the zoom level when a button is clicked.
zoomIn.addEventListener("click", function () {
  change(STEP);
});
zoomOut.addEventListener("click", function () {
  change(-STEP);
});

// Apply the initial zoom level when the page loads.
applyZoom();
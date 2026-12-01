// src/settings.js
// -------------------------------------------------------------
// Runs on settings.html. Lets the user change their username and
// log out. The username is saved in two places: Firebase
// Authentication (used for the display name) and the user's
// Firestore document (read by the profile and dashboard).
// -------------------------------------------------------------

import { db } from "./firebaseConfig.js";
import { onAuthReady, authErrorMessage, logoutUser } from "./authentication.js";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { updateProfile } from "firebase/auth";

// The logged-in user, filled in once Firebase knows who it is.
let currentUser = null;

// True while logging out, so we don't also redirect to the login page.
let loggingOut = false;

// ---- Step 1: fill the form when the page opens ----
onAuthReady(async function (user) {
  // Logged-out visitors go to the login page. (If the user just pressed
  // Log out, logoutUser() already sends them to the home page.)
  if (!user) {
    if (!loggingOut) location.href = "login.html";
    return;
  }

  currentUser = user;
  const nameInput = document.getElementById("nameInput");

  // Show the login name straight away, then the saved name if there is one.
  nameInput.value = user.displayName || "";

  try {
    const userDoc = await getDoc(doc(db, "users", user.uid));
    const data = userDoc.data() || {};
    if (data.name) nameInput.value = data.name;
  } catch (error) {
    console.error("Could not load profile:", error);
    showMessage("Couldn't load your profile. Please refresh and try again.", true);
  }
});

// ---- Step 2: the Edit button unlocks the form ----
function enableEdit() {
  document.getElementById("nameInput").disabled = false;
  document.getElementById("saveBtn").disabled = false;
  document.getElementById("nameInput").focus();
}

document.getElementById("editBtn").addEventListener("click", enableEdit);

// Show a green (success) or red (error) message above the form.
function showMessage(text, isError) {
  const alertBox = document.getElementById("profileAlert");
  alertBox.textContent = text;
  alertBox.className = isError ? "alert alert-danger" : "alert alert-success";
}

// ---- Step 3: the Save button writes the new username ----
async function saveProfile(event) {
  event.preventDefault(); // stop the page from reloading

  const newName = document.getElementById("nameInput").value.trim();

  // An empty name isn't allowed.
  if (newName === "") {
    showMessage("Please enter a username.", true);
    return;
  }

  // Nothing to save if the name is the same as before.
  if (newName === currentUser.displayName) {
    showMessage("Nothing changed.", false);
    return;
  }

  try {
    // Save the name in Firebase Authentication...
    await updateProfile(currentUser, { displayName: newName });

    // ...and on the user's Firestore document. merge: true also works
    // if the document doesn't exist yet (updateDoc would fail there).
    await setDoc(doc(db, "users", currentUser.uid), { name: newName }, { merge: true });

    // Lock the form again and show a confirmation.
    document.getElementById("nameInput").disabled = true;
    document.getElementById("saveBtn").disabled = true;
    showMessage("Username saved!", false);
  } catch (error) {
    console.error("Could not save username:", error);
    showMessage(authErrorMessage(error), true);
  }
}

document.getElementById("profileForm").addEventListener("submit", saveProfile);

// ---- Log out button ----
const logoutBtn = document.getElementById("logout-button");
const logoutStatus = document.getElementById("logout-status");

logoutBtn.addEventListener("click", async function () {
  loggingOut = true;
  logoutBtn.disabled = true; // prevent double clicks

  try {
    await logoutUser(); // signs out, then goes to index.html
  } catch (error) {
    // Let the user try again if signing out failed.
    console.error("Could not log out:", error);
    loggingOut = false;
    logoutBtn.disabled = false;
    logoutStatus.textContent = "Couldn't log out. Please try again.";
  }
});
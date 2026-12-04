// src/settings.js
// -------------------------------------------------------------
// Runs on settings.html. Lets the logged-in user:
//   - change their username (Edit -> type -> Save)
//   - log out
//
// The username is saved in two places, so every page shows the same:
//   1. the Firebase login profile (user.displayName), used by the
//      navbar, home page and profile page
//   2. the user's Firestore document (users/{uid}.name)
// -------------------------------------------------------------

import { db } from "./firebaseConfig.js";
import { onAuthReady, authErrorMessage, logoutUser } from "./authentication.js";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { updateProfile } from "firebase/auth";

// The logged-in user, saved once Firebase reports them, so the Save
// button (further down) knows whose name to change.
let currentUser = null;
// True while logging out. Logging out makes Firebase report "no user",
// which would normally send the user to the login page (just below);
// this flag stops that so logoutUser() can go to the home page instead.
let loggingOut = false;

// Runs once Firebase knows who is logged in (`user` is null if nobody).
onAuthReady(async function (user) {
  // Settings needs a logged-in user.
  if (!user) {
    if (!loggingOut) location.href = "login.html";
    return;
  }

  currentUser = user;
  const nameInput = document.getElementById("nameInput");

  // Show the login name straight away, then the saved name if there is one.
  nameInput.value = user.displayName || "";

  try {
    // Read users/{uid} from Firestore. .data() is undefined if the
    // document doesn't exist, so fall back to an empty object.
    const userDoc = await getDoc(doc(db, "users", user.uid));
    const data = userDoc.data() || {};
    if (data.name) nameInput.value = data.name;
  } catch (error) {
    console.error("Could not load profile:", error);
    showMessage("Couldn't load your profile. Please refresh and try again.", true);
  }
});

// Edit: unlock the username box and the Save button (both start
// disabled in settings.html), and put the cursor in the box.
function enableEdit() {
  document.getElementById("nameInput").disabled = false;
  document.getElementById("saveBtn").disabled = false;
  document.getElementById("nameInput").focus();
}

document.getElementById("editBtn").addEventListener("click", enableEdit);

// Show a message above the form in a Bootstrap alert box:
// red (alert-danger) for errors, green (alert-success) otherwise.
// Setting className also removes "d-none", which hid the empty box.
function showMessage(text, isError) {
  const alertBox = document.getElementById("profileAlert");
  alertBox.textContent = text;
  alertBox.className = isError ? "alert alert-danger" : "alert alert-success";
}

// Save: runs when the form is submitted (the Save button, or Enter in
// the username box).
async function saveProfile(event) {
  // Stop the browser's default form submit, which would reload the page.
  event.preventDefault();

  // The new name without spaces at either end.
  const newName = document.getElementById("nameInput").value.trim();

  if (newName === "") {
    showMessage("Please enter a username.", true);
    return;
  }

  if (newName === currentUser.displayName) {
    showMessage("Nothing changed.", false);
    return;
  }

  try {
    // Change the name on the Firebase login profile...
    await updateProfile(currentUser, { displayName: newName });

    // ...and on the user's Firestore document. merge: true also works
    // if the document doesn't exist yet (updateDoc would fail there).
    await setDoc(doc(db, "users", currentUser.uid), { name: newName }, { merge: true });

    // Lock the form again and show a confirmation
    document.getElementById("nameInput").disabled = true;
    document.getElementById("saveBtn").disabled = true;
    showMessage("Username saved!", false);
  } catch (error) {
    // authErrorMessage turns Firebase's error codes into short,
    // friendly messages (see authentication.js).
    console.error("Could not save username:", error);
    showMessage(authErrorMessage(error), true);
  }
}

document.getElementById("profileForm").addEventListener("submit", saveProfile);

// Log out button and the line under it for error messages.
const logoutBtn = document.getElementById("logout-button");
const logoutStatus = document.getElementById("logout-status");

// Log out: signs out of Firebase, then logoutUser() goes to index.html.
logoutBtn.addEventListener("click", async function () {
  loggingOut = true;
  logoutBtn.disabled = true;

  try {
    await logoutUser();
  } catch (error) {
    // Something went wrong (e.g. no internet): let the user try again.
    console.error("Could not log out:", error);
    loggingOut = false;
    logoutBtn.disabled = false;
    logoutStatus.textContent = "Couldn't log out. Please try again.";
  }
});
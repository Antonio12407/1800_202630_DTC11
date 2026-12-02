import { onAuthReady } from "/src/authentication.js";  // Our function to get authenticated user
// Import the logo so Vite copies it into the build and gives us its
// final URL. A plain "./images/..." path inside this JS string isn't
// seen by Vite, so the logo was missing on the hosted site.
import logoUrl from "/images/quagga_logo.png";

// Which navbar tab each page belongs to (page filename without ".html").
// "" is the site root ("/"), which serves index.html.
// highlightCurrentTab() (below) looks up the current page here and
// highlights that tab, e.g. on history.html the Profile tab lights up,
// because Quiz History is opened from the profile page.
// To add a new page to a tab, add one line here.
const TAB_FOR_PAGE = {
    "": "home",
    "index": "home",
    "main": "home",
    // The quiz flow (quiz, results, progress) isn't a navbar tab, so no
    // tab is highlighted there.
    "profile": "profile",
    "history": "profile",
    "history-detail": "profile",
    "login": "profile",
    "settings": "settings",
};

// The shared navbar, written once here and used on every page by
// putting <site-navbar></site-navbar> in the HTML. This is a "custom
// element" (a Web Component): the browser runs this class for every
// <site-navbar> tag it finds (see customElements.define at the bottom).
//
// It draws two navbars, and CSS shows only one at a time:
//   - desktop (768px and wider): a bar along the top with the logo
//   - phones: a bar along the bottom with three big icons
class SiteNavbar extends HTMLElement {
    // Runs when the browser creates the <site-navbar> element.
    // super() must come first: it sets up the normal HTML element.
    constructor() {
        super();
        this.renderNavbar();
        this.updateProfileLinks();
        this.highlightCurrentTab();
    }

    // Fill the element with the navbar HTML.
    // Bootstrap classes used below:
    //   d-none d-md-block  hidden on phones, shown from 768px up (top bar)
    //   d-md-none          shown on phones only (bottom bar)
    //   fixed-top / fixed-bottom  stuck to the top / bottom of the screen
    //   bg-secondary-subtle       the navbar background (recoloured beige
    //                             in colors.css)
    // data-tab="..." marks which tab a link is, for highlightCurrentTab().
    // data-label="..." repeats the label for the CSS in colors.css that
    // stops the text shifting when it turns bold.
    // ${logoUrl} inserts the logo's address imported at the top.
    renderNavbar() {
        this.innerHTML = `
            <!--- Top Navbar Section starts --->
            <nav class="navbar bg-secondary-subtle fixed-top d-none d-md-block px-2">
            <div class="container-fluid">

                <!-- Left side: logo + app name, then Home -->
                <div class="d-flex align-items-center gap-4">
                    <a class="navbar-brand d-flex align-items-center gap-3 m-0" href="#">
                        <img src="${logoUrl}" alt="Quaggle logo" width="80" height="62">
                        <span class="fw-bold"
                            style="font-family: 'Bricolage Grotesque', Helvetica, sans-serif; font-size: 34px; letter-spacing: -1px;">Quaggle</span>
                    </a>

                    <a href="main.html" data-tab="home" class="text-dark text-decoration-none d-flex align-items-center gap-2 mx-2">
                        <i class="bi bi-house-fill fs-1" aria-hidden="true"></i>
                        <span class="fs-5 nav-label" data-label="Home">Home</span>
                    </a>
                </div>

                <!-- Right side: Profile and Settings -->
                <div class="d-flex align-items-center gap-4">
                    <a href="profile.html" data-tab="profile" class="profile-link text-dark text-decoration-none d-flex align-items-center gap-2">
                        <span class="fs-5 nav-label" data-label="Profile">Profile</span>
                        <i class="bi bi-person-circle fs-1" aria-hidden="true"></i>
                    </a>

                    <a href="settings.html" data-tab="settings" class="text-dark text-decoration-none d-flex align-items-center gap-2">
                        <span class="fs-5 nav-label" data-label="Settings">Settings</span>
                        <i class="bi bi-gear-fill fs-1" aria-hidden="true"></i>
                    </a>
                </div>

            </div>
        </nav>
        <!--- Top Navbar Section ends --->

        <!-- Bottom Navbar Section starts -->
        <nav class="navbar bg-secondary-subtle fixed-bottom d-md-none">
            <div class="container-fluid flex-nowrap gap-3">

                <a href="main.html" data-tab="home" class="text-dark text-decoration-none text-center flex-fill">
                    <i class="bi bi-house-fill fs-1" aria-hidden="true"></i>
                    <small class="d-block">Home</small>
                </a>

                <a href="profile.html" data-tab="profile" class="profile-link text-dark text-decoration-none text-center flex-fill">
                    <i class="bi bi-person-circle fs-1" aria-hidden="true"></i>
                    <small class="d-block">Profile</small>
                </a>

                <a href="settings.html" data-tab="settings" class="text-dark text-decoration-none text-center flex-fill">
                    <i class="bi bi-gear-fill fs-1" aria-hidden="true"></i>
                    <small class="d-block">Settings</small>
                </a>

            </div>
        </nav>
        <!-- Bottom Navbar Section ends -->
        `;
    }

    /**
     * The navbar always shows Profile (there is no Log in / Log out here:
     * Log in is on the home page, Log out is on the profile page).
     * When logged out, Profile goes straight to the login page.
     * Updates automatically when the user's login status changes.
     */
    updateProfileLinks() {
        const profileLinks = this.querySelectorAll(".profile-link"); // desktop + mobile

        onAuthReady(function (user) {
            // Logged in: Profile opens the profile page.
            // Logged out: Profile opens the login page instead.
            profileLinks.forEach(function (link) {
                link.href = user ? "profile.html" : "login.html";
            });
        });
    }

    /**
     * Highlights the tab for the current page in both navbars (class
     * "active" + aria-current="page"). Matches on data-tab, not href,
     * because the Profile link's href changes when the user is logged out.
     * Pages not in TAB_FOR_PAGE highlight nothing.
     */
    highlightCurrentTab() {
        // The current page's file name, e.g. "/history.html" -> "history.html".
        const fileName = location.pathname.split("/").pop().toLowerCase();
        // Drop the ".html" ending: "history.html" -> "history".
        const page = fileName.replace(/\.html$/, "");
        // Look up its tab, e.g. "history" -> "profile".
        const tab = TAB_FOR_PAGE[page];

        // Not a tab page (e.g. the quiz): leave every tab plain.
        if (!tab) return;

        // Highlight that tab in BOTH navbars (desktop top bar and phone
        // bottom bar). The look comes from ".navbar a.active" in colors.css;
        // aria-current="page" tells screen readers "you are here".
        this.querySelectorAll('a[data-tab="' + tab + '"]').forEach(function (link) {
            link.classList.add("active");
            link.setAttribute("aria-current", "page");
        });
    }
}

// Tell the browser: every <site-navbar> tag should use the class above.
customElements.define('site-navbar', SiteNavbar);

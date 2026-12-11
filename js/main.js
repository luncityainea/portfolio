/** Public site entry point. */
import { initChrome } from "./ui.js";
import { initProjects } from "./projects.js";
import { initBlog } from "./blog.js";
import { initBooks } from "./books.js";
import { initTimeline } from "./timeline.js";
import "./pwa.js";

initChrome();

Promise.allSettled([initProjects(), initBlog(), initBooks(), initTimeline()]).then((results) => {
  results.forEach((result) => {
    if (result.status === "rejected") {
      console.error("[main] A page section failed to initialise:", result.reason);
    }
  });
  document.documentElement.classList.add("is-ready");
});

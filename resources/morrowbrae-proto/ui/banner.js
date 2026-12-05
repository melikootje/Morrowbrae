// Runs inside the web view. Talks to client/main.js through callEvent and window events.
/* global callEvent */

(function () {
  const SHOW_MS = 8000;
  const banner = document.getElementById("banner");
  const title = document.getElementById("title");
  const body = document.getElementById("body");
  let hideTimer = null;

  window.addEventListener("banner:show", (event) => {
    const data = event.detail || {};
    title.textContent = String(data.title || ""); // textContent, never innerHTML
    body.textContent = String(data.body || "");
    banner.hidden = false;
    requestAnimationFrame(() => banner.classList.add("visible"));
    callEvent("banner:shown", JSON.stringify({ title: title.textContent }));

    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      banner.classList.remove("visible");
      setTimeout(() => { banner.hidden = true; }, 450);
    }, SHOW_MS);
  });

  callEvent("banner:ready", null);
})();

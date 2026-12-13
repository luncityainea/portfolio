/** Contact — email, form and social links. */
import { profile } from "../data.js";
import { escapeHtml, icon, notify } from "./shared.js";

function localTime() {
  try {
    return new Intl.DateTimeFormat("en", {
      timeZone: profile.timezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat("en", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date());
  }
}

function render(api) {
  api.content.innerHTML = `
    <div class="dx-scroll dx-contact">
      <header class="dx-contact__hero">
        <div>
          <p class="dx-eyebrow">Contact</p>
          <h1>Have a hard problem?</h1>
          <p class="dx-contact__lead">
            I'm open to research collaborations, systems and security consulting, and the
            occasional ambitious side project. Email is the fastest route.
          </p>
          <div class="dx-contact__email">
            <a href="mailto:${profile.email}">${icon("contact")} ${profile.email}</a>
            <button type="button" class="dx-icon-btn" data-copy-email aria-label="Copy email address" title="Copy email">${icon("copy")}</button>
          </div>
          <div class="dx-contact__socials">
            <a class="dx-social" href="${profile.github}" target="_blank" rel="noopener noreferrer">
              <span>${icon("github")}</span><strong>GitHub</strong><small>luncityainea</small>
            </a>
            <a class="dx-social" href="${profile.linkedin}" target="_blank" rel="noopener noreferrer">
              <span>${icon("linkedin")}</span><strong>LinkedIn</strong><small>luncity Ainea</small>
            </a>
            <a class="dx-social" href="mailto:${profile.email}">
              <span>${icon("contact")}</span><strong>Email</strong><small>${profile.email}</small>
            </a>
          </div>
        </div>

        <aside class="dx-contact__status">
          <div class="dx-panel">
            <span class="dx-pill dx-pill--live"><span class="dx-pill__dot"></span>${escapeHtml(profile.availability)}</span>
            <dl class="dx-facts dx-facts--compact">
              <div class="dx-fact"><dt>Base</dt><dd>${escapeHtml(profile.location)}</dd></div>
              <div class="dx-fact"><dt>Local time</dt><dd data-local-time>${localTime()}</dd></div>
              <div class="dx-fact"><dt>Timezone</dt><dd>${escapeHtml(profile.timezone)}</dd></div>
              <div class="dx-fact"><dt>Reply</dt><dd>Usually within two days</dd></div>
            </dl>
          </div>
          <div class="dx-panel dx-contact__note">
            ${icon("sparkles")}
            <p>Building something in systems, ML tooling or security? Include the constraint that makes it hard — that is the interesting part.</p>
          </div>
        </aside>
      </header>

      <section class="dx-panel dx-contact__form-panel">
        <header class="dx-panel__head">
          <span class="dx-panel__icon">${icon("contact")}</span>
          <div><h2>Send a message</h2><p>This opens your email client. Nothing is stored on a server.</p></div>
        </header>
        <form class="dx-form" id="desktop-contact-form">
          <div class="dx-field">
            <label for="dx-contact-name">Name</label>
            <input id="dx-contact-name" name="name" type="text" autocomplete="name" placeholder="Ada Lovelace" required />
          </div>
          <div class="dx-field">
            <label for="dx-contact-email">Email</label>
            <input id="dx-contact-email" name="email" type="email" autocomplete="email" placeholder="ada@example.com" required />
          </div>
          <div class="dx-field dx-field--full">
            <label for="dx-contact-message">Message</label>
            <textarea id="dx-contact-message" name="message" rows="5" placeholder="What are you building? A sentence or two is plenty." required></textarea>
          </div>
          <div class="dx-field dx-field--full dx-form__actions">
            <button class="dx-btn dx-btn--primary" type="submit">${icon("external")} Send message</button>
            <span class="dx-muted">Opens <strong>${profile.email}</strong> in your mail app.</span>
          </div>
          <p class="dx-form__status" role="status" hidden></p>
        </form>
      </section>
    </div>`;

  const form = api.content.querySelector("#desktop-contact-form");
  const status = api.content.querySelector(".dx-form__status");

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const name = form.elements.namedItem("name")?.value.trim() || "Someone";
    const email = form.elements.namedItem("email")?.value.trim() || "";
    const message = form.elements.namedItem("message")?.value.trim() || "";
    const subject = encodeURIComponent(`Portfolio inquiry from ${name}`);
    const body = encodeURIComponent(`${message}\n\n—\n${name}\n${email}`);
    window.location.href = `mailto:${profile.email}?subject=${subject}&body=${body}`;
    if (status) {
      status.hidden = false;
      status.textContent = "Opening your email client… if nothing happens, copy the address above.";
    }
  });

  const copy = api.content.querySelector("[data-copy-email]");
  copy?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
    } catch {
      const area = document.createElement("textarea");
      area.value = profile.email;
      document.body.append(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    copy.innerHTML = icon("check");
    notify("Email address copied.", "success");
    window.setTimeout(() => (copy.innerHTML = icon("copy")), 1800);
  });

  const timeNode = api.content.querySelector("[data-local-time]");
  const timer = window.setInterval(() => {
    if (timeNode?.isConnected) timeNode.textContent = localTime();
  }, 30000);
  api.destroy = () => window.clearInterval(timer);
}

export default {
  id: "contact",
  title: "Contact",
  icon: "contact",
  defaultSize: { width: 900, height: 660 },
  minSize: { width: 460, height: 380 },
  mount(api) {
    render(api);
    api.onData = () => {};
    api.navigate = () => {};
  },
};

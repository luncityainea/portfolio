/** Terminal — an interactive shell over the portfolio data. */
import { findProject, profile, skillGroups } from "../data.js";
import { formatDate } from "../../utils.js";
import { escapeHtml, icon } from "./shared.js";

const HELP = [
  ["help", "Show this command list"],
  ["about", "Who I am, in a paragraph"],
  ["projects [filter]", "List projects (optionally filtered)"],
  ["blog [count]", "List recent essays"],
  ["books [count]", "List books on the shelf"],
  ["skills", "Languages, systems, ML and security"],
  ["contact", "Email, GitHub and LinkedIn"],
  ["open <project>", "Open a project in VS Code"],
  ["resume", "Open the résumé app"],
  ["typing", "Open the Luntyping trainer"],
  ["kanban", "Open the Lunkanban board"],
  ["scan", "Open the LunScan file converter"],
  ["snake", "Play Nokia 3310 Snake"],
  ["theme [dark|light]", "Switch the desktop theme"],
  ["date", "Show the current date and time"],
  ["clear", "Clear the terminal"],
];

const promptHtml = `<span class="dx-term__user">visitor@luncity</span><span class="dx-term__path">~</span><span class="dx-term__chev">❯</span>`;

export default {
  id: "terminal",
  title: "Terminal",
  icon: "terminal",
  defaultSize: { width: 820, height: 540 },
  minSize: { width: 420, height: 300 },
  mount(api) {
    const state = {
      lines: [],
      history: [],
      historyIndex: 0,
    };
    api.state = state;

    const print = (html, cls = "") => {
      state.lines.push({ html, cls });
    };

    print(
      `<span class="t-green">luncity desktop</span> <span class="t-dim">— portfolio shell</span>`,
      "dx-term__line--boot",
    );
    print(
      `<span class="t-dim">Type</span> <button type="button" class="dx-term__cmd" data-run="help">help</button> <span class="t-dim">to see what this machine can do.</span>`,
      "dx-term__line--boot",
    );
    print("");

    const data = () => api.data || {};

    const commands = {
      help() {
        print(
          `<span class="t-brass">Available commands</span>`,
          "dx-term__line--accent",
        );
        HELP.forEach(([command, description]) => {
          print(
            `<span class="dx-term__help-row"><span class="t-green">${escapeHtml(command)}</span><span class="t-dim">${escapeHtml(description)}</span></span>`,
          );
        });
      },

      about() {
        print(`<span class="t-brass">${escapeHtml(profile.fullName)}</span> <span class="t-dim">(${escapeHtml(profile.name)})</span>`);
        print(`${escapeHtml(profile.role)} · ${escapeHtml(profile.location)}`);
        print("");
        profile.bio.forEach((paragraph) => print(escapeHtml(paragraph)));
        print("");
        profile.facts.forEach(([label, value]) => {
          print(`<span class="t-green">${escapeHtml(label).padEnd(10)}</span> <span class="t-dim">${escapeHtml(value)}</span>`);
        });
      },

      projects(arg = "") {
        const items = data().projects;
        if (!items?.length) return print(`<span class="t-yellow">Projects are still loading. Try again in a moment.</span>`);
        const query = arg.trim().toLowerCase();
        const filtered = query
          ? items.filter((project) =>
              `${project.title} ${project.slug} ${project.category} ${project.tech.join(" ")}`
                .toLowerCase()
                .includes(query),
            )
          : items;
        if (!filtered.length) {
          return print(`<span class="t-yellow">No project matches “${escapeHtml(arg)}”.</span>`);
        }
        print(`<span class="t-brass">${filtered.length} project${filtered.length === 1 ? "" : "s"}</span><span class="t-dim">${query ? ` matching “${escapeHtml(arg)}”` : ""}</span>`);
        filtered.forEach((project) => {
          print(
            `<span class="t-green">${escapeHtml(project.slug).padEnd(20)}</span> <span class="t-white">${escapeHtml(project.title)}</span> <span class="t-dim">· ${escapeHtml(project.category)}</span>`,
          );
          print(`<span class="t-dim">  ${escapeHtml(project.summary)}</span>`);
        });
        print(`<span class="t-dim">Run</span> <button type="button" class="dx-term__cmd" data-run="open ${escapeHtml(filtered[0].slug)}">open ${escapeHtml(filtered[0].slug)}</button> <span class="t-dim">to open the first one.</span>`);
      },

      blog(arg = "") {
        const items = data().posts;
        if (!items?.length) return print(`<span class="t-yellow">Essays are still loading.</span>`);
        const limit = Number.parseInt(arg, 10) || items.length;
        items.slice(0, limit).forEach((post) => {
          print(
            `<span class="t-green">${escapeHtml(post.slug).padEnd(32)}</span> <span class="t-white">${escapeHtml(post.title)}</span>`,
          );
          print(
            `<span class="t-dim">  ${formatDate(post.publishedAt)} · ${post.readTime} min · ${escapeHtml(post.tags.join(", "))}</span>`,
          );
        });
        print(`<span class="t-dim">Open the</span> <button type="button" class="dx-term__cmd" data-run="open-blog">blog app</button> <span class="t-dim">for the reader.</span>`);
      },

      books(arg = "") {
        const items = data().books;
        if (!items?.length) return print(`<span class="t-yellow">Books are still loading.</span>`);
        const limit = Number.parseInt(arg, 10) || items.length;
        items.slice(0, limit).forEach((book) => {
          print(
            `<span class="t-green">${escapeHtml(book.slug).padEnd(28)}</span> <span class="t-white">${escapeHtml(book.title)}</span> <span class="t-dim">· ${escapeHtml(book.author)}</span>`,
          );
        });
        print(`<span class="t-dim">Open the</span> <button type="button" class="dx-term__cmd" data-run="open-books">books app</button> <span class="t-dim">for descriptions and retailers.</span>`);
      },

      skills() {
        skillGroups.forEach((group) => {
          print(
            `<span class="t-brass">${escapeHtml(group.title)}</span> <span class="t-dim">·</span> <span class="t-white">${group.items.map(escapeHtml).join(", ")}</span>`,
          );
        });
      },

      contact() {
        print(`<span class="t-brass">Email</span>   <a class="dx-term__link" href="mailto:${profile.email}">${profile.email}</a>`);
        print(`<span class="t-brass">GitHub</span>  <a class="dx-term__link" href="${profile.github}" target="_blank" rel="noopener noreferrer">${profile.github}</a>`);
        print(`<span class="t-brass">LinkedIn</span> <a class="dx-term__link" href="${profile.linkedin}" target="_blank" rel="noopener noreferrer">${profile.linkedin}</a>`);
        print(`<span class="t-dim">${escapeHtml(profile.availability)} · ${escapeHtml(profile.location)}</span>`);
      },

      open(arg = "") {
        const query = arg.trim();
        if (!query) return print(`<span class="t-yellow">Usage: open &lt;project-name&gt;</span>`);
        const items = data().projects || [];
        const project = findProject(data(), query) || items.find(
          (item) =>
            item.slug.toLowerCase() === query.toLowerCase() ||
            item.title.toLowerCase() === query.toLowerCase() ||
            item.title.toLowerCase().includes(query.toLowerCase()),
        );
        if (!project) {
          print(`<span class="t-red">Project “${escapeHtml(query)}” not found.</span>`);
          return commands.projects();
        }
        print(`<span class="t-green">Opening</span> ${escapeHtml(project.title)} <span class="t-dim">in Visual Studio Code…</span>`);
        api.manager.open("code", { route: { app: "code", project: project.slug }, focus: true });
      },

      resume() {
        print(`<span class="t-green">Opening résumé…</span>`);
        api.manager.open("resume", { focus: true });
      },

      typing() {
        print(`<span class="t-green">Opening</span> Luntyping <span class="t-dim">— warm up those fingers.</span>`);
        api.manager.open("typing", { focus: true });
      },

      kanban() {
        print(`<span class="t-green">Opening</span> Lunkanban <span class="t-dim">— pin your work.</span>`);
        api.manager.open("kanban", { focus: true });
      },

      scan() {
        print(`<span class="t-green">Opening</span> LunScan <span class="t-dim">— convert files locally.</span>`);
        api.manager.open("scan", { focus: true });
      },

      snake() {
        print(`<span class="t-green">Opening</span> Snake <span class="t-dim">— press 5 to start.</span>`);
        api.manager.open("snake", { focus: true });
      },

      theme(arg = "") {
        const requested = arg.trim().toLowerCase();
        let theme = requested;
        if (theme !== "dark" && theme !== "light") {
          theme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
        }
        document.dispatchEvent(new CustomEvent("desktop:theme", { detail: { theme } }));
        print(`<span class="t-green">Theme</span> switched to <span class="t-white">${theme}</span>.`);
      },

      date() {
        print(
          new Intl.DateTimeFormat("en", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            timeZoneName: "short",
          }).format(new Date()),
        );
      },

      whoami() {
        print(`<span class="t-green">visitor</span> <span class="t-dim">— exploring the luncity desktop</span>`);
      },

      sudo() {
        print(`<span class="t-yellow">Nice try.</span> <span class="t-dim">This portfolio is read-only.</span>`);
      },

      clear() {
        state.lines = [];
      },

      openblog() {
        api.manager.open("blog", { focus: true });
      },

      openbooks() {
        api.manager.open("books", { focus: true });
      },
    };

    const aliases = {
      "open-blog": "openblog",
      "open-books": "openbooks",
      ls: "projects",
      posts: "blog",
      me: "about",
      social: "contact",
      cls: "clear",
    };

    const run = (raw) => {
      const input = raw.trim();
      print(
        `<span class="dx-term__echo">${promptHtml}<span class="t-white">${escapeHtml(input)}</span></span>`,
        "dx-term__line--echo",
      );
      if (!input) return;
      state.history.push(input);
      state.historyIndex = state.history.length;

      const [nameRaw, ...rest] = input.split(/\s+/);
      const name = nameRaw.toLowerCase();
      const arg = rest.join(" ");
      const key = aliases[name] || name;
      const command = commands[key];

      if (command) {
        command(arg);
      } else if (name === "echo") {
        print(escapeHtml(arg));
      } else if (name === "exit") {
        api.close();
      } else {
        print(
          `<span class="t-red">command not found: ${escapeHtml(nameRaw)}</span> <span class="t-dim">— try</span> <button type="button" class="dx-term__cmd" data-run="help">help</button>`,
        );
      }
      print("");
      paint();
    };

    const paint = () => {
      const scroll = api.content.querySelector("[data-term-scroll]");
      if (scroll) scroll.innerHTML = state.lines
        .map((line) => `<div class="dx-term__line ${line.cls}">${line.html || "&nbsp;"}</div>`)
        .join("");
      const viewport = api.content.querySelector("[data-term-viewport]");
      if (viewport) viewport.scrollTop = viewport.scrollHeight;
    };

    const renderShell = () => {
      const scrollTop =
        api.content.querySelector("[data-term-viewport]")?.scrollTop || 0;
      api.content.innerHTML = `
        <div class="dx-term">
          <div class="dx-term__viewport" data-term-viewport>
            <div class="dx-term__scroll" data-term-scroll></div>
            <form class="dx-term__form" data-term-form autocomplete="off">
              ${promptHtml}
              <input class="dx-term__input" data-term-input type="text" spellcheck="false" autocapitalize="off" aria-label="Terminal command" placeholder="type a command…" />
            </form>
          </div>
        </div>`;
      paint();
      const viewport = api.content.querySelector("[data-term-viewport]");
      if (viewport) viewport.scrollTop = Math.max(0, scrollTop);

      const form = api.content.querySelector("[data-term-form]");
      const input = api.content.querySelector("[data-term-input]");

      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const value = input.value;
        input.value = "";
        run(value);
        input.focus();
      });

      input.addEventListener("keydown", (event) => {
        if (event.key === "ArrowUp") {
          event.preventDefault();
          if (!state.history.length) return;
          state.historyIndex = Math.max(0, state.historyIndex - 1);
          input.value = state.history[state.historyIndex] || "";
          input.setSelectionRange(input.value.length, input.value.length);
        } else if (event.key === "ArrowDown") {
          event.preventDefault();
          state.historyIndex = Math.min(state.history.length, state.historyIndex + 1);
          input.value = state.history[state.historyIndex] || "";
        } else if (event.key === "Tab") {
          event.preventDefault();
          complete(input);
        } else if (event.key === "c" && event.ctrlKey) {
          event.preventDefault();
          print(`<span class="dx-term__echo">${promptHtml}<span class="t-white">${escapeHtml(input.value)}</span></span><span class="t-red">^C</span>`);
          input.value = "";
          print("");
        } else if (event.key === "l" && event.ctrlKey) {
          event.preventDefault();
          state.lines = [];
          paint();
        }
      });

      api.content.querySelector(".dx-term").addEventListener("pointerdown", (event) => {
        if (!event.target.closest("a, button")) {
          window.setTimeout(() => input.focus(), 0);
        }
      });

      api.content.querySelector("[data-term-scroll]").addEventListener("click", (event) => {
        const command = event.target.closest("[data-run]");
        if (!command) return;
        run(command.dataset.run);
        input.focus();
      });

      input.focus();
    };

    const complete = (input) => {
      const value = input.value;
      const match = value.match(/^(\S*)$/);
      if (match) {
        const names = Object.keys(commands).filter((key) => !key.startsWith("open") || key === "open");
        const hits = names.filter((name) => name.startsWith(value.toLowerCase()));
        if (hits.length === 1) input.value = `${hits[0]} `;
        else if (hits.length > 1) {
          print(`<span class="t-dim">${hits.join("  ")}</span>`);
          paint();
        }
        return;
      }
      if (/^open\s/i.test(value)) {
        const query = value.replace(/^open\s/i, "").toLowerCase();
        const hits = (data().projects || [])
          .map((project) => project.slug)
          .filter((slug) => slug.startsWith(query));
        if (hits.length === 1) input.value = `open ${hits[0]}`;
        else if (hits.length > 1) {
          print(`<span class="t-dim">${hits.join("  ")}</span>`);
          paint();
        }
      }
    };

    renderShell();
    api.onData = () => {
      // Keep the terminal mounted; data is read lazily by commands.
    };
    api.navigate = () => {
      api.content.querySelector("[data-term-input]")?.focus();
    };
  },
};

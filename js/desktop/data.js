/**
 * Desktop data layer. Reuses the public API so Firestore, demo content and the
 * offline cache all keep working exactly as they do on the classic pages.
 */
import { getBooks, getProjects, getPublishedPosts, getTimeline } from "../api.js";
import {
  sampleBooks,
  samplePosts,
  sampleProjects,
  sampleTimeline,
} from "../data/sample.js";
import { readingTime } from "../utils.js";

export const profile = {
  name: "luncity Ainea",
  fullName: "Ainea James Alung'au",
  handle: "luncity",
  role: "Computer Scientist",
  focus: "Software engineering & systems",
  location: "Nairobi, Kenya",
  timezone: "Africa/Nairobi",
  email: "luncityainea@gmail.com",
  availability: "Open to research & engineering roles",
  resume: "/assets/resume.pdf",
  resumeName: "Ainea-James-Alungau-Resume.pdf",
  github: "https://github.com/luncityainea",
  linkedin: "https://www.linkedin.com/in/luncity-ainea-326a62344/",
  site: "https://luncity.web.app",
  bio: [
    "I'm Ainea James Alung'au — luncity online — a computer scientist based in Nairobi. My work centres on software engineering and software development: turning ambiguous problems into clean, maintainable systems that ship and stay correct.",
    "I studied computer science at Tharaka University, where I learned to reason carefully about data structures and algorithms. These days I split my time between building production software, independent research, writing, and crafting small tools that make hard things legible.",
    "I care about interfaces that respect attention, code that is easy to change, and documentation that tells you what will break. When I'm not at a keyboard I'm solving puzzles or learning something new about systems.",
  ],
  facts: [
    ["role", "computer scientist"],
    ["base", "Nairobi, Kenya"],
    ["focus", "software engineering"],
    ["status", "open to work"],
    ["reading", "Designing Data-Intensive Applications"],
    ["learning", "Rust, deeply"],
  ],
};

export const skillGroups = [
  {
    title: "Languages",
    icon: "code",
    items: ["Rust", "Go", "TypeScript", "Python", "C", "SQL"],
  },
  {
    title: "Systems",
    icon: "cpu",
    items: ["Linux", "Kubernetes", "gRPC", "etcd", "PostgreSQL", "Redis"],
  },
  {
    title: "ML & data",
    icon: "sparkles",
    items: ["PyTorch", "NumPy", "Hugging Face", "Lean 4", "Eval tooling"],
  },
  {
    title: "Security & web",
    icon: "shield",
    items: ["WebCrypto", "eBPF", "Firebase rules", "Vanilla JS", "CSS", "a11y"],
  },
];

export const fallbackTimeline = sampleTimeline;

let dataPromise = null;

/** Immediate first paint: the bundled portfolio content, normalized. */
export function sampleDesktopData() {
  return {
    projects: sampleProjects.map((project) => ({
      ...project,
      liveUrl: project.liveUrl || "",
      repoUrl: project.repoUrl || "",
      coverImage: project.coverImage || "",
    })),
    posts: samplePosts
      .filter((post) => post.published)
      .map((post) => ({
        ...post,
        readTime: post.readTime || readingTime(post.content || ""),
      })),
    books: sampleBooks.map((book) => ({
      ...book,
      coverImageUrl: book.coverImageUrl || book.coverImage || "",
      retailers: Array.isArray(book.retailers) ? book.retailers : [],
    })),
    timeline: fallbackTimeline,
    demo: true,
    errors: {},
  };
}

async function loadAll() {
  const [projectsResult, postsResult, booksResult, timelineResult] =
    await Promise.allSettled([
      getProjects(),
      getPublishedPosts(),
      getBooks(),
      getTimeline(),
    ]);

  const settle = (result, key = "items") => {
    if (result.status !== "fulfilled") {
      console.error("[desktop] Data request failed:", result.reason);
      return { items: [], error: result.reason, demo: false };
    }
    return result.value;
  };

  const projects = settle(projectsResult);
  const posts = settle(postsResult);
  const books = settle(booksResult);
  const timeline = settle(timelineResult, "entries");

  const timelineEntries =
    timeline.entries?.length > 0 ? timeline.entries : fallbackTimeline;

  // A configured but unseeded Firestore returns empty collections. The desktop
  // still ships the portfolio's written content so the experience is never a
  // blank shell; it is clearly marked as demo data where the UI supports it.
  const samples = sampleDesktopData();
  const demoProjects = projects.items?.length ? projects.items : samples.projects;
  const demoPosts = posts.items?.length ? posts.items : samples.posts;
  const demoBooks = books.items?.length ? books.items : samples.books;

  const usedFallback =
    !projects.items?.length || !posts.items?.length || !books.items?.length;

  return {
    projects: demoProjects,
    posts: demoPosts,
    books: demoBooks,
    timeline: timelineEntries,
    demo:
      usedFallback ||
      Boolean(projects.demo || posts.demo || books.demo),
    errors: {
      projects: projects.error || null,
      posts: posts.error || null,
      books: books.error || null,
      timeline: timeline.error || null,
    },
  };
}

export function loadDesktopData() {
  if (!dataPromise) dataPromise = loadAll();
  return dataPromise;
}

export function featuredProjects(data) {
  const featured = data.projects.filter((project) => project.featured);
  return (featured.length ? featured : data.projects).slice(0, 4);
}

export function findProject(data, slug) {
  if (!slug) return null;
  return (
    data.projects.find(
      (project) => project.slug === slug || project.id === slug,
    ) || null
  );
}

export function findPost(data, slug) {
  if (!slug) return null;
  return data.posts.find((post) => post.slug === slug) || null;
}

export function findBook(data, slug) {
  if (!slug) return null;
  return data.books.find((book) => book.slug === slug) || null;
}

const PROJECT_CATEGORY_GROUPS = {
  all: () => true,
  web: (project) => project.category === "Web",
  "systems-ai": (project) =>
    project.category === "Systems" || project.category === "AI/ML",
  "open-source": (project) => Boolean(project.repoUrl),
};

export function projectsForGroup(data, group = "all") {
  const filter = PROJECT_CATEGORY_GROUPS[group] || PROJECT_CATEGORY_GROUPS.all;
  return data.projects.filter(filter);
}

/** Flat index used by the Start menu, taskbar search and terminal. */
export function buildSearchIndex(data) {
  const items = [];

  const apps = [
    ["about", "About Me", "Bio, skills and experience", "about"],
    ["projects", "Projects", "File Explorer · selected work", "explorer"],
    ["code", "Visual Studio Code", "Code & project viewer", "vscode"],
    ["blog", "Writing", "Essays from the workbench", "blog"],
    ["books", "Books", "Independent books and retailers", "books"],
    ["terminal", "Terminal", "Interactive command line", "terminal"],
    ["resume", "Résumé", "CV and PDF download", "resume"],
    ["contact", "Contact", "Email and social links", "contact"],
    ["typing", "Luntyping", "Precision typing trainer and lessons", "typing"],
    ["kanban", "Lunkanban", "Corkboard Kanban with swimlanes and flow analytics", "kanban"],
    ["scan", "LunScan", "Privacy-first local file converter", "scan"],
    ["snake", "Snake", "Nokia 3310 snake game", "snake"],
  ];

  apps.forEach(([id, title, subtitle, iconName]) => {
    items.push({
      type: "app",
      id,
      title,
      subtitle,
      icon: iconName,
      keywords: `${title} ${subtitle} app`,
      route: { app: id },
    });
  });

  data.projects.forEach((project) => {
    items.push({
      type: "project",
      id: project.slug,
      title: project.title,
      subtitle: `${project.category} · ${project.tech.slice(0, 3).join(" · ")}`,
      icon: "vscode",
      keywords: `${project.title} ${project.summary} ${project.category} ${project.tech.join(" ")} project`,
      route: { app: "code", project: project.slug },
    });
  });

  data.posts.forEach((post) => {
    items.push({
      type: "post",
      id: post.slug,
      title: post.title,
      subtitle: `${post.readTime} min read · ${post.tags.slice(0, 2).join(" · ")}`,
      icon: "blog",
      keywords: `${post.title} ${post.summary} ${post.tags.join(" ")} essay blog writing`,
      route: { app: "blog", post: post.slug },
    });
  });

  data.books.forEach((book) => {
    items.push({
      type: "book",
      id: book.slug,
      title: book.title,
      subtitle: `${book.author} · ${book.tags.slice(0, 2).join(" · ")}`,
      icon: "books",
      keywords: `${book.title} ${book.shortDescription} ${book.tags.join(" ")} book`,
      route: { app: "books", book: book.slug },
    });
  });

  skillGroups.forEach((group) => {
    group.items.forEach((skill) => {
      items.push({
        type: "skill",
        id: skill,
        title: skill,
        subtitle: `${group.title} · skill`,
        icon: group.icon,
        keywords: `${skill} ${group.title} skill technology`,
        route: { app: "about" },
      });
    });
  });

  items.push(
    {
      type: "external",
      id: "github",
      title: "GitHub",
      subtitle: "github.com/luncityainea",
      icon: "github",
      keywords: "github source code repository external",
      href: profile.github,
    },
    {
      type: "external",
      id: "linkedin",
      title: "LinkedIn",
      subtitle: "linkedin.com/in/luncity-ainea",
      icon: "linkedin",
      keywords: "linkedin work profile external",
      href: profile.linkedin,
    },
    {
      type: "external",
      id: "email",
      title: profile.email,
      subtitle: "Send an email",
      icon: "contact",
      keywords: `email contact mail ${profile.email}`,
      href: `mailto:${profile.email}`,
    },
  );

  return items;
}

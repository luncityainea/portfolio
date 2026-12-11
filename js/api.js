/**
 * Data access layer.
 *
 * Public reads fall back to the sample content when Firebase is not configured
 * yet. Every write goes through Firestore/Storage and throws a readable error
 * when the backend is unavailable.
 */
import { firebaseReady, isFirebaseConfigured } from "./firebase.js";
import { sampleBooks, samplePosts, sampleProjects, sampleTimeline } from "./data/sample.js";
import { byNewest, readingTime, slugify, toDate } from "./utils.js";

export const isDemoMode = !isFirebaseConfigured;

async function context() {
  const fb = await firebaseReady;
  if (!fb) {
    throw new Error(
      "Firebase is not configured. Add your project keys to js/firebase-config.js and deploy the security rules.",
    );
  }
  return fb;
}

function normalizeProject(id, data = {}) {
  return {
    id,
    title: data.title || "Untitled project",
    slug: data.slug || id,
    summary: data.summary || "",
    description: data.description || "",
    category: data.category || "Web",
    tech: Array.isArray(data.tech) ? data.tech : [],
    liveUrl: data.liveUrl || "",
    repoUrl: data.repoUrl || "",
    coverImage: data.coverImage || "",
    featured: Boolean(data.featured),
    order: Number.isFinite(data.order) ? data.order : 100,
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
  };
}

function normalizePost(id, data = {}) {
  const content = data.content || "";
  return {
    id,
    title: data.title || "Untitled post",
    slug: data.slug || id,
    summary: data.summary || "",
    content,
    tags: Array.isArray(data.tags) ? data.tags : [],
    coverImage: data.coverImage || "",
    published: Boolean(data.published),
    publishedAt: data.publishedAt || null,
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
    author: data.author || "luncity Ainea",
    readTime: readingTime(content),
  };
}

const sortProjects = (items) =>
  [...items].sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return a.title.localeCompare(b.title);
  });

const publishedOnly = (post) => post.published;

function normalizeBook(id, data = {}) {
  const retailers = Array.isArray(data.retailers) ? data.retailers : [];
  return {
    id,
    title: data.title || "Untitled book",
    slug: data.slug || id,
    author: data.author || "luncity Ainea",
    coverImageUrl: data.coverImageUrl || data.coverImage || "",
    shortDescription: data.shortDescription || "",
    longDescription: data.longDescription || "",
    publishedDate: data.publishedDate || "",
    tags: Array.isArray(data.tags) ? data.tags : [],
    retailers: retailers
      .map((retailer) => ({
        name: String(retailer?.name || "").trim(),
        url: String(retailer?.url || "").trim(),
      }))
      .filter((retailer) => retailer.name && retailer.url),
    featured: Boolean(data.featured),
    order: Number.isFinite(data.order) ? data.order : 100,
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
  };
}

const sortBooks = (items) =>
  [...items].sort((a, b) => {
    const dateA = toDate(a.publishedDate)?.getTime() || 0;
    const dateB = toDate(b.publishedDate)?.getTime() || 0;
    if (dateA !== dateB) return dateB - dateA;
    if (a.order !== b.order) return a.order - b.order;
    return a.title.localeCompare(b.title);
  });

function normalizeTimelineEntry(entry = {}) {
  return {
    date: String(entry.date || "").trim(),
    role: String(entry.role || "").trim(),
    organisation: String(entry.organisation || "").trim(),
    description: String(entry.description || "").trim(),
    location: String(entry.location || "").trim(),
  };
}

const cleanTimeline = (entries) =>
  (Array.isArray(entries) ? entries : [])
    .map(normalizeTimelineEntry)
    .filter((entry) => entry.role || entry.date);

const TIMELINE_DOC = ["content", "timeline"];

/* -------------------------------------------------------------------------- */
/* Public reads                                                               */
/* -------------------------------------------------------------------------- */

export async function getProjects() {
  if (isDemoMode) return { items: sampleProjects.map((p) => ({ ...p })), demo: true };

  const fb = await firebaseReady;
  if (!fb) {
    return { items: sampleProjects.map((p) => ({ ...p })), demo: true, error: true };
  }

  try {
    const snapshot = await fb.fs.getDocs(fb.fs.collection(fb.db, "projects"));
    const items = snapshot.docs.map((doc) => normalizeProject(doc.id, doc.data()));
    return { items: sortProjects(items), demo: false };
  } catch (error) {
    console.error("[api] Failed to load projects:", error);
    return { items: [], demo: false, error };
  }
}

export async function getPublishedPosts() {
  if (isDemoMode) {
    const items = samplePosts
      .filter(publishedOnly)
      .map((p) => normalizePost(p.id, p))
      .sort((a, b) => byNewest(a, b));
    return { items, demo: true };
  }

  const fb = await firebaseReady;
  if (!fb) {
    const items = samplePosts
      .filter(publishedOnly)
      .map((p) => normalizePost(p.id, p))
      .sort((a, b) => byNewest(a, b));
    return { items, demo: true, error: true };
  }

  try {
    const q = fb.fs.query(
      fb.fs.collection(fb.db, "posts"),
      fb.fs.where("published", "==", true),
      fb.fs.orderBy("publishedAt", "desc"),
    );
    const snapshot = await fb.fs.getDocs(q);
    const items = snapshot.docs.map((doc) => normalizePost(doc.id, doc.data()));
    return { items, demo: false };
  } catch (error) {
    console.error("[api] Failed to load posts:", error);
    return { items: [], demo: false, error };
  }
}

export async function getPostBySlug(slug) {
  const { items } = await getPublishedPosts();
  return items.find((post) => post.slug === slug) || null;
}

export async function getBooks() {
  if (isDemoMode) {
    return { items: sortBooks(sampleBooks.map((b) => normalizeBook(b.id, b))), demo: true };
  }

  const fb = await firebaseReady;
  if (!fb) {
    return {
      items: sortBooks(sampleBooks.map((b) => normalizeBook(b.id, b))),
      demo: true,
      error: true,
    };
  }

  try {
    const snapshot = await fb.fs.getDocs(fb.fs.collection(fb.db, "books"));
    const items = snapshot.docs.map((doc) => normalizeBook(doc.id, doc.data()));
    return { items: sortBooks(items), demo: false };
  } catch (error) {
    console.error("[api] Failed to load books:", error);
    return { items: [], demo: false, error };
  }
}

export async function getBookBySlug(slug) {
  const { items, demo } = await getBooks();
  return { book: items.find((book) => book.slug === slug) || null, demo };
}

/**
 * The homepage timeline. `saved` is false until an admin has imported the
 * built-in entries, which lets the static markup in index.html stay in place
 * as a no-JavaScript fallback.
 */
export async function getTimeline() {
  if (isDemoMode) {
    return { entries: cleanTimeline(sampleTimeline), demo: true, saved: false };
  }

  const fb = await firebaseReady;
  if (!fb) {
    return {
      entries: cleanTimeline(sampleTimeline),
      demo: true,
      saved: false,
      error: true,
    };
  }

  try {
    const snapshot = await fb.fs.getDoc(fb.fs.doc(fb.db, ...TIMELINE_DOC));
    if (!snapshot.exists()) {
      return { entries: [], demo: false, saved: false };
    }
    const data = snapshot.data() || {};
    return { entries: cleanTimeline(data.entries), demo: false, saved: true };
  } catch (error) {
    console.error("[api] Failed to load the timeline:", error);
    return { entries: [], demo: false, saved: false, error };
  }
}

/* -------------------------------------------------------------------------- */
/* Admin reads                                                                */
/* -------------------------------------------------------------------------- */

export async function getAllProjects() {
  const fb = await context();
  const snapshot = await fb.fs.getDocs(fb.fs.collection(fb.db, "projects"));
  return sortProjects(
    snapshot.docs.map((doc) => normalizeProject(doc.id, doc.data())),
  );
}

export async function getAllPosts() {
  const fb = await context();
  const snapshot = await fb.fs.getDocs(fb.fs.collection(fb.db, "posts"));
  return snapshot.docs
    .map((doc) => normalizePost(doc.id, doc.data()))
    .sort((a, b) => byNewest(a, b, ["updatedAt", "publishedAt", "createdAt"]));
}

export async function isSlugTaken(collection, slug, excludeId = "") {
  const fb = await context();
  const q = fb.fs.query(
    fb.fs.collection(fb.db, collection),
    fb.fs.where("slug", "==", slug),
  );
  const snapshot = await fb.fs.getDocs(q);
  return snapshot.docs.some((doc) => doc.id !== excludeId);
}

/* -------------------------------------------------------------------------- */
/* Timeline                                                                   */
/* -------------------------------------------------------------------------- */

export async function getTimelineForAdmin() {
  const fb = await context();
  const snapshot = await fb.fs.getDoc(fb.fs.doc(fb.db, ...TIMELINE_DOC));
  if (!snapshot.exists()) return { entries: [], saved: false };
  const data = snapshot.data() || {};
  return { entries: cleanTimeline(data.entries), saved: true };
}

/** Replace the whole ordered list. Returns the normalised entries. */
export async function saveTimeline(entries) {
  const fb = await context();
  const clean = cleanTimeline(entries);
  await fb.fs.setDoc(fb.fs.doc(fb.db, ...TIMELINE_DOC), {
    entries: clean,
    updatedAt: fb.fs.serverTimestamp(),
  });
  return clean;
}

/* -------------------------------------------------------------------------- */
/* Project writes                                                             */
/* -------------------------------------------------------------------------- */

export async function createProject(payload) {
  const fb = await context();
  const doc = await fb.fs.addDoc(fb.fs.collection(fb.db, "projects"), {
    ...payload,
    createdAt: fb.fs.serverTimestamp(),
    updatedAt: fb.fs.serverTimestamp(),
  });
  return doc.id;
}

export async function updateProject(id, payload) {
  const fb = await context();
  await fb.fs.updateDoc(fb.fs.doc(fb.db, "projects", id), {
    ...payload,
    updatedAt: fb.fs.serverTimestamp(),
  });
  return id;
}

export async function deleteProject(id) {
  const fb = await context();
  await fb.fs.deleteDoc(fb.fs.doc(fb.db, "projects", id));
}

/* -------------------------------------------------------------------------- */
/* Post writes                                                                */
/* -------------------------------------------------------------------------- */

export async function createPost(payload) {
  const fb = await context();
  const data = {
    ...payload,
    published: Boolean(payload.published),
    publishedAt: payload.published ? fb.fs.serverTimestamp() : null,
    createdAt: fb.fs.serverTimestamp(),
    updatedAt: fb.fs.serverTimestamp(),
  };
  const doc = await fb.fs.addDoc(fb.fs.collection(fb.db, "posts"), data);
  return doc.id;
}

export async function updatePost(id, payload, { wasPublished = false } = {}) {
  const fb = await context();
  const data = {
    ...payload,
    published: Boolean(payload.published),
    updatedAt: fb.fs.serverTimestamp(),
  };

  // Keep the original publication date when a published post is edited;
  // stamp it the first time a draft is published.
  if (payload.published && !wasPublished) {
    data.publishedAt = fb.fs.serverTimestamp();
  }
  if (!payload.published && wasPublished) {
    data.publishedAt = null;
  }

  await fb.fs.updateDoc(fb.fs.doc(fb.db, "posts", id), data);
  return id;
}

export async function deletePost(id) {
  const fb = await context();
  await fb.fs.deleteDoc(fb.fs.doc(fb.db, "posts", id));
}

/* -------------------------------------------------------------------------- */
/* Book writes                                                                */
/* -------------------------------------------------------------------------- */

export async function getAllBooks() {
  const fb = await context();
  const snapshot = await fb.fs.getDocs(fb.fs.collection(fb.db, "books"));
  return sortBooks(snapshot.docs.map((doc) => normalizeBook(doc.id, doc.data())));
}

export async function createBook(payload) {
  const fb = await context();
  const doc = await fb.fs.addDoc(fb.fs.collection(fb.db, "books"), {
    ...payload,
    createdAt: fb.fs.serverTimestamp(),
    updatedAt: fb.fs.serverTimestamp(),
  });
  return doc.id;
}

export async function updateBook(id, payload) {
  const fb = await context();
  await fb.fs.updateDoc(fb.fs.doc(fb.db, "books", id), {
    ...payload,
    updatedAt: fb.fs.serverTimestamp(),
  });
  return id;
}

export async function deleteBook(id) {
  const fb = await context();
  await fb.fs.deleteDoc(fb.fs.doc(fb.db, "books", id));
}

/* -------------------------------------------------------------------------- */
/* Storage                                                                    */
/* -------------------------------------------------------------------------- */

export async function uploadImage(file, { folder = "covers", onProgress } = {}) {
  const fb = await context();

  if (!file.type.startsWith("image/")) {
    throw new Error("Only image files are allowed.");
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error("Images must be smaller than 8 MB.");
  }

  const extension = (file.name.split(".").pop() || "jpg").toLowerCase();
  const base = slugify(file.name.replace(/\.[^.]+$/, "")) || "image";
  const path = `${folder}/${Date.now()}-${base}.${extension}`;
  const ref = fb.st.ref(fb.storage, path);

  const task = fb.st.uploadBytesResumable(ref, file, {
    contentType: file.type,
    cacheControl: "public,max-age=31536000,immutable",
  });

  await new Promise((resolve, reject) => {
    task.on(
      "state_changed",
      (snapshot) => {
        if (!onProgress) return;
        const percent = snapshot.totalBytes
          ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
          : 0;
        onProgress(percent);
      },
      reject,
      resolve,
    );
  });

  return fb.st.getDownloadURL(ref);
}

/* -------------------------------------------------------------------------- */
/* Starter content                                                            */
/* -------------------------------------------------------------------------- */

/** Import the sample projects/posts into an empty Firestore database. */
export async function seedSampleContent() {
  const fb = await context();
  const { fs, db } = fb;
  const batch = fs.writeBatch(db);
  const now = fs.Timestamp.now();

  for (const project of sampleProjects) {
    const { id, ...data } = project;
    batch.set(fs.doc(db, "projects", id), {
      ...data,
      createdAt: fs.Timestamp.fromDate(toDate(project.createdAt) || now.toDate()),
      updatedAt: now,
    });
  }

  for (const post of samplePosts) {
    const { id, readTime, ...data } = post;
    batch.set(fs.doc(db, "posts", id), {
      ...data,
      publishedAt: fs.Timestamp.fromDate(toDate(post.publishedAt) || now.toDate()),
      createdAt: fs.Timestamp.fromDate(toDate(post.createdAt) || now.toDate()),
      updatedAt: now,
      seeded: true,
    });
  }

  for (const book of sampleBooks) {
    const { id, ...data } = book;
    batch.set(fs.doc(db, "books", id), {
      ...data,
      createdAt: now,
      updatedAt: now,
    });
  }

  await batch.commit();
  return {
    projects: sampleProjects.length,
    posts: samplePosts.length,
    books: sampleBooks.length,
  };
}

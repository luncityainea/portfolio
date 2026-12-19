/**
 * Demo content used when Firebase has not been configured yet.
 * Once the real config is in place these are ignored — except that an admin
 * can optionally import them as a starting point from the dashboard.
 */

export const sampleProjects = [
  {
    id: "luntyping",
    title: "Luntyping",
    slug: "luntyping",
    category: "Web",
    summary:
      "A precision typing trainer and installable PWA for building speed with honest feedback.",
    description:
      "Luntyping is a multipage typing application with a live dashboard, a structured 23-lesson curriculum, a timed test console, and a custom-text practice mode. It measures WPM, accuracy, streaks and weak keys in real time, keeps progress and test history in the browser, and runs fully offline as a PWA. The app is available on this site at /typing/ and can be opened from the desktop as its own window.",
    tech: ["Vanilla JS", "PWA", "Service Workers", "Firebase Hosting"],
    repoUrl: "https://github.com/luncityainea/luntyping",
    liveUrl: "https://luncity.web.app/typing/",
    coverImage: "/assets/projects/luntyping.svg",
    featured: true,
    order: 1,
  },
  {
    id: "lunkanban",
    title: "Lunkanban",
    slug: "lunkanban",
    category: "Web",
    summary:
      "A skeuomorphic corkboard Kanban board with WIP limits, swimlanes and flow analytics — saved locally and usable offline.",
    description:
      "Lunkanban is a tactile Kanban board styled like a pinned corkboard. Cards can be dragged between columns, focused with the keyboard, filtered by assignee, label, due state and blockers, and viewed as priority, assignee or category swimlanes. A daily snapshot powers cumulative-flow and lead/cycle-time analytics, while JSON export and import keep the board portable. Everything lives in the browser under localStorage[\"lunkanban_\"] — no account, no backend. It is an installable PWA available from this site's desktop as a launchable app.",
    tech: ["Vanilla JS", "PWA", "Drag & Drop", "Canvas", "Service Workers", "Firebase Hosting"],
    liveUrl: "https://lunkanban.web.app",
    coverImage: "/assets/projects/lunkanban.svg",
    featured: true,
    order: 2,
  },
  {
    id: "lunscan",
    title: "LunScan",
    slug: "lunscan",
    category: "Web",
    summary:
      "A privacy-first, offline file converter that runs 100% in the browser — styled like a desktop scanner-printer.",
    description:
      "LunScan converts files locally with no uploads and no server-side processing. Drop images, PDFs, DOCX, TXT, Markdown, JSON or CSV into the paper tray and export to formats like PDF, PNG, JPG, DOCX, TXT and JSON. The skeuomorphic hardware UI includes a status display, progress meter, format presets and sound effects, and it works offline as an installable PWA. It is available from this site's desktop as a launchable app.",
    tech: ["Vanilla JS", "PWA", "File Conversion", "Canvas", "Service Workers", "Firebase Hosting"],
    liveUrl: "https://lunscan-app.web.app",
    coverImage: "/assets/projects/lunscan.svg",
    featured: true,
    order: 3,
  },
  {
    id: "nokia-3310-snake",
    title: "Nokia 3310 Snake",
    slug: "nokia-3310-snake",
    category: "Web",
    summary:
      "A faithful Nokia 3310 Snake recreation — playable in the browser with the original keypad feel.",
    description:
      "A browser-based recreation of the classic Snake game on a Nokia 3310 phone UI. Play with the on-screen keypad or keyboard controls, chase the high score, and enjoy the retro LCD look and feel. Built as a lightweight static web app and hosted on Firebase.",
    tech: ["Vanilla JS", "Canvas", "CSS", "Firebase Hosting"],
    repoUrl: "https://github.com/luncityainea/nokia-3310-snake",
    liveUrl: "https://nokia3310-snake.web.app",
    coverImage: "/assets/projects/snake.svg",
    featured: false,
    order: 4,
  },
];

export const samplePosts = [
  {
    id: "lock-free-ring-buffer-rust",
    title: "Writing a lock-free ring buffer in Rust",
    slug: "lock-free-ring-buffer-rust",
    summary:
      "A single-producer, single-consumer queue is the easiest place to learn atomics — and the easiest place to get memory ordering subtly wrong. Here is the version I trust, with the benchmarks.",
    tags: ["Rust", "Systems", "Concurrency"],
    coverImage: "/assets/posts/ring-buffer.svg",
    published: true,
    publishedAt: "2026-11-18T09:00:00.000Z",
    createdAt: "2026-11-12T09:00:00.000Z",
    updatedAt: "2026-11-18T09:00:00.000Z",
    author: "luncity Ainea",
    content: `# Writing a lock-free ring buffer in Rust

Every metrics pipeline I have built eventually hits the same wall: the producer emits samples faster than the consumer can serialise them, and a \`Mutex<VecDeque>\` becomes the loudest thing in the flame graph.

A ring buffer is the obvious shape of the answer. The interesting part is the word *lock-free*: it is not a property you get by deleting a mutex, it is a contract about what other threads are allowed to assume.

## The constraint

I only need one producer and one consumer. That is a much smaller problem than the general MPMC queue, and it is worth being honest about it, because the SPSC design is where the clean invariants live.

The buffer keeps:

- a fixed array of \`MaybeUninit<T>\` slots,
- a **head** index owned by the producer,
- a **tail** index owned by the consumer.

The producer writes to \`head % capacity\` and then publishes \`head + 1\`. The consumer reads \`tail % capacity\` and then publishes \`tail + 1\`. Neither index is ever modified by both sides, so there is no compare-and-swap loop and no ABA problem.

## The memory ordering that matters

The non-obvious rule is that the **data write must happen before the index store becomes visible**. On weakly ordered CPUs, a plain store to the slot and a release store to the index are not automatically ordered without help.

~~~rust
use std::cell::UnsafeCell;
use std::mem::MaybeUninit;
use std::sync::atomic::{AtomicUsize, Ordering};

pub struct RingBuffer<T> {
    slots: Box<[UnsafeCell<MaybeUninit<T>>]>,
    mask: usize,
    head: AtomicUsize, // producer only
    tail: AtomicUsize, // consumer only
}

unsafe impl<T: Send> Send for RingBuffer<T> {}
unsafe impl<T: Send> Sync for RingBuffer<T> {}

impl<T> RingBuffer<T> {
    pub fn new(capacity: usize) -> Self {
        assert!(capacity.is_power_of_two());
        let slots = (0..capacity)
            .map(|_| UnsafeCell::new(MaybeUninit::uninit()))
            .collect::<Vec<_>>()
            .into_boxed_slice();

        Self {
            slots,
            mask: capacity - 1,
            head: AtomicUsize::new(0),
            tail: AtomicUsize::new(0),
        }
    }

    /// Returns the value back if the buffer is full.
    pub fn push(&self, value: T) -> Result<(), T> {
        let head = self.head.load(Ordering::Relaxed);
        let tail = self.tail.load(Ordering::Acquire);

        if head.wrapping_sub(tail) >= self.mask + 1 {
            return Err(value);
        }

        // SAFETY: only the producer writes this slot, and the buffer is not
        // full, so the slot is no longer referenced by the consumer.
        unsafe {
            (*self.slots[head & self.mask].get()).write(value);
        }

        // Release publishes the slot write to the consumer.
        self.head.store(head.wrapping_add(1), Ordering::Release);
        Ok(())
    }
}
~~~

The consumer is the mirror image: an acquire load of \`head\`, a read of the slot, then a release store of \`tail\`. Relaxed loads are enough for the index each side owns; acquire/release is only needed on the *other* side's index.

> The rule of thumb: relaxed for what you own, acquire when you observe someone else, release when you publish.

## Measuring it honestly

I benchmarked three versions with a producer pushing 64-byte structs and a consumer that only reads them, on a Ryzen 7 with 32 GB of RAM. Each number is the median of five runs.

| Implementation | Throughput | p99 latency |
| --- | ---: | ---: |
| Mutex + VecDeque | 8.4 M ops/s | 410 ns |
| SPSC, relaxed everything | 41.9 M ops/s | 92 ns |
| SPSC, correct ordering | 38.7 M ops/s | 96 ns |

Relaxed indexing is *faster* on x86 and completely unsound. Do not take the free win. The correct version is still more than four times the mutex version, and it does not degrade under contention because there is no contention.

## What I would change

The capacity must be a power of two for the mask trick. That is fine for a metrics buffer and annoying for a general-purpose library. If I were shipping this to a wider audience I would probably drop the mask, keep the modulo, and add a bounded MPMC variant behind a feature flag.

Two more details worth stealing:

1. **Drop the elements on drop.** I omitted it above for space, but a buffer that leaks every \`T\` is a buffer nobody should use.
2. **Add a \`try_pop\` that returns \`None\` on empty**, and a blocking wrapper on top with a condvar. Keep the lock-free core small and obvious.

The full implementation, including tests that run under Miri and ThreadSanitizer, is in the repository.`,
  },
  {
    id: "measuring-what-transformers-forget",
    title: "Measuring what transformers forget",
    slug: "measuring-what-transformers-forget",
    summary:
      "A small, reproducible probe for factual recall across layers. The headline result was boring; the failure modes were not.",
    tags: ["AI/ML", "Interpretability", "Evaluation"],
    coverImage: "/assets/posts/transformers-forget.svg",
    published: true,
    publishedAt: "2026-10-06T09:00:00.000Z",
    createdAt: "2026-09-28T09:00:00.000Z",
    updatedAt: "2026-10-06T09:00:00.000Z",
    author: "luncity Ainea",
    content: `# Measuring what transformers forget

I wanted a cheap way to answer a practical question: **at which layer does a model stop being able to recover a fact it clearly knew one layer earlier?**

The internet has no shortage of attention heatmaps. What I wanted was an intervention: replace a hidden state at layer L with the state from layer L + 1 and see whether the answer survives.

## The probe

The setup is deliberately small. Take 400 factual prompts with single-token answers, run the model once with activation caching, then for each layer patch one position at a time.

~~~python
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

model = AutoModelForCausalLM.from_pretrained(
    "mistralai/Mistral-7B-v0.1",
    torch_dtype=torch.bfloat16,
    device_map="auto",
)
tok = AutoTokenizer.from_pretrained(model.config.name_or_path)

def run_with_patch(prompt, source_layer, target_layer, position=-1):
    """Run the prompt, but overwrite target_layer's output at one position
    with the cached activation from source_layer."""
    ...
~~~

The patched tensor has to be inserted at the right point in the residual stream. Getting this wrong is the single most common way these experiments produce beautiful, meaningless results — you end up patching a value that is immediately overwritten by the next RMSNorm.

## What I found

On a set of capital-city facts, the answer token was linearly decodable from the residual stream at layer 8. Ablating that direction at layer 8 dropped next-token accuracy from 94% to 11%. So far, so unsurprising.

The interesting part was the **recovery**. Patching the layer-12 state back to the layer-8 state restored only 62% of the accuracy. The model had not merely failed to store the fact — it had overwritten the retrieval path. Late layers were confidently generating a plausible-sounding answer that had nothing to do with the earlier representation.

That distinction matters for anyone building on top of these models:

- If a fact is *absent*, retrieval augmentation is the right fix.
- If a fact is *overwritten*, adding context may make things worse, because the model is already committed.

## Three failure modes

1. **Prompt sensitivity.** Changing "The capital of France is" to "France's capital city is" moved the peak decodability by two layers. Any interpretability claim without a paraphrase sweep is fragile.
2. **Tokenisation confounds.** Multi-token answers ("New York City") show up as a sequence of partial states. Averaging over them hides the interesting bit.
3. **The probe learns the dataset.** A linear classifier trained on the same 400 prompts gets suspiciously high held-out accuracy. Split by *entity*, not by prompt, or you are measuring memorisation of your own test set.

## What I would do next

The obvious extension is causal tracing with noise instead of clean patches — the "corrupt the subject, restore the state" setup from Meng et al. It is more work but harder to fool yourself with.

The less obvious extension is to stop treating layers as the unit. The residual stream is a shared bus, and the interesting object may be a subspace that persists across many layers. I have started logging per-layer cosine similarity of the answer direction; the curves look less like a staircase and more like a series of overlapping plateaus.

Code and prompts are in the repository. If you rerun this, please paraphrase the prompts first. I wish I had.`,
  },
  {
    id: "threat-modeling-for-solo-developers",
    title: "Threat modelling for solo developers",
    slug: "threat-modeling-for-solo-developers",
    summary:
      "You do not need a two-day workshop. You need one afternoon, a list of assets and the courage to write down what you are not defending.",
    tags: ["Security", "Engineering"],
    coverImage: "/assets/posts/threat-modeling.svg",
    published: true,
    publishedAt: "2026-08-27T09:00:00.000Z",
    createdAt: "2026-08-20T09:00:00.000Z",
    updatedAt: "2026-08-27T09:00:00.000Z",
    author: "luncity Ainea",
    content: `# Threat modelling for solo developers

Most threat-modelling advice is written for organisations with a security team, a facilitator and a wall of sticky notes. If you are one person shipping a side project, that process is not going to happen. Here is the version that fits in an afternoon.

## Start with what you would hate to lose

Not "the database". Assets are concrete: a user's email address, an admin session, the ability to send email from your domain, the integrity of a published post. Write them down. Ten is plenty.

For a project like this portfolio the list is short:

- **Admin access** — the ability to publish, delete and upload.
- **Reader trust** — nobody should get malware from a link you posted.
- **Personal data** — email addresses from the contact form, if you store them.
- **Availability** — the site should not be a free host for someone else's traffic.

## Draw the boundaries

Every place where data crosses from one trust level to another is a boundary. For a static site with Firebase the boundaries are refreshingly few:

| Boundary | What crosses it | Who could attack it |
| --- | --- | --- |
| Browser → Firebase Auth | Credentials, ID token | Credential stuffing, phishing |
| Browser → Firestore | Queries, writes | Anyone with the config |
| Browser → Storage | Uploads, image URLs | Anyone with the config |
| Your laptop → Firebase | Deploy credentials | Malware, leaked CI secrets |

That table is the whole model. Notice that it does not include "attacker breaks TLS" — if that is in scope you need a different document and a different career.

## Ask four questions per boundary

I use a trimmed STRIDE: **spoof, tamper, leak, deny**. Four questions, not six categories, because I will actually finish four.

1. **Spoof** — Can someone pretend to be the admin? Answer here: no, unless they have the password or a session token. So: strong password, 2FA, short session lifetime.
2. **Tamper** — Can a reader write a post? Answer: only if the rules are wrong. This is why \`allow write: if request.auth != null\` is not enough — any account would qualify. Restrict by UID or email.
3. **Leak** — Can a reader list drafts? Firestore rules are not filters: a query for all posts fails unless every matching document is readable. Make sure the public query is constrained to \`published == true\`.
4. **Deny** — Can someone burn your quota? Uploads are the expensive path. Cap file size and content type in Storage rules, not only in the browser.

## Write down what you are not defending

This is the part people skip, and it is the most useful part. Explicit non-goals let you stop feeling vaguely guilty:

- No defence against a compromised admin laptop. The rules limit blast radius, not intent.
- No WAF. Firebase Hosting handles the boring parts; a custom WAF is out of scope for a portfolio.
- No protection against a malicious reader sharing a public URL. That is the point of publishing.

## The rules are the product

A security model that lives in a document drifts. A security model that lives in \`firestore.rules\` gets tested every time someone deploys.

~~~javascript
match /posts/{postId} {
  allow read: if resource.data.published == true || isAdmin();
  allow create, update, delete: if isAdmin();
}
~~~

The important word is **or**. If you forget the admin branch, your own dashboard will silently stop being able to read drafts, and you will "fix" it by making everything public. Test both paths.

## A checklist you can finish

- [x] Admin allowlist matches the rules file
- [x] Public queries are constrained to published documents
- [x] Upload size and content type are enforced server-side
- [x] Deploy credentials are not in the repository
- [x] Non-goals are written down

One afternoon. No sticky notes required.`,
  },
  {
    id: "css-that-scales-without-a-framework",
    title: "CSS that scales without a framework",
    slug: "css-that-scales-without-a-framework",
    summary:
      "Custom properties, cascade layers and container queries cover most of what a utility framework was doing for me — with less markup and no build step.",
    tags: ["Web", "CSS", "Architecture"],
    coverImage: "/assets/posts/css-scales.svg",
    published: true,
    publishedAt: "2026-06-14T09:00:00.000Z",
    createdAt: "2026-06-02T09:00:00.000Z",
    updatedAt: "2026-06-14T09:00:00.000Z",
    author: "luncity Ainea",
    content: `# CSS that scales without a framework

I like utility frameworks. I have shipped products with them and I will probably do it again. But this site needed maybe 1,200 lines of CSS, and pulling in a build pipeline to generate class names felt like renting a truck to move a chair.

Here is the setup I landed on. It is boring in the way that infrastructure should be boring.

## Tokens are the API

Everything starts with custom properties. Not because variables are fashionable, but because they let one component change appearance without knowing why.

~~~css
:root {
  --bg: #0a0c0f;
  --surface: #11151b;
  --text: #e8ebf0;
  --muted: #8b95a5;
  --accent: #7ee787;
  --border: #242b36;
  --radius: 14px;
  --space-section: clamp(4rem, 9vw, 7rem);
}

[data-theme="light"] {
  --bg: #f7f7f5;
  --surface: #ffffff;
  --text: #16181d;
  --muted: #5d646e;
  --accent: #0f7a3d;
  --border: #e3e5e1;
}
~~~

Two rules keep this honest:

- Components only use semantic tokens (\`--surface\`, \`--text\`), never raw hex values.
- A theme is a remapping of tokens, not a separate stylesheet.

The light theme on this site is literally a \`data-theme\` attribute and about fifteen lines of CSS.

## Layers, not specificity wars

Cascade layers gave me the thing I missed from preprocessors: an explicit order of intent.

~~~css
@layer reset, base, layout, components, utilities;
~~~

Reset loses to base. Base loses to components. A utility can always win, which is what you want. The practical effect is that I stopped writing \`!important\` and stopped adding \`.card .card-body .card-title\` to win a fight I started.

My component selectors stay at one class:

~~~css
@layer components {
  .card { … }
  .card__title { … }
  .tag { … }
}
~~~

## Container queries changed the media query budget

The project grid used to need three breakpoints and a prayer. Now the card asks its container how much room it has:

~~~css
.project-grid {
  container-type: inline-size;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1.25rem;
}

@container (min-width: 720px) {
  .project-card { flex-direction: row; }
}
~~~

The card works in the homepage grid, in the admin preview and in a future sidebar without knowing anything about the viewport. That is the actual scaling problem — not "how do I name a class", but "how does this component behave in a context I have not seen yet".

## What still needs JavaScript

Two things, and neither wants a framework:

1. **Theme persistence.** A sixteen-line module reads localStorage, sets \`document.documentElement.dataset.theme\`, and updates the toggle's \`aria-pressed\`.
2. **Filtering.** The project filter toggles \`hidden\` on cards and updates the URL. That is a \`for\` loop.

Everything else — the mobile menu, the scroll reveal, the copy button — is progressive enhancement. With JavaScript disabled the content is still there and still readable.

## When I would reach for a framework again

If a team has ten engineers, design handoff, and a marketing site that changes weekly, utilities and a component library earn their keep. The failure mode is not utility CSS; it is adopting it before you have a design system and then mistaking class soup for one.

For a personal site, the whole stylesheet is smaller than the config file of the last framework I used. That is the scale I need.`,
  },
];

export const sampleBooks = [];

/**
 * The experience & education list shown in the homepage About section.
 * The same markup ships in index.html as a no-JavaScript fallback; this copy
 * is what the studio imports the first time the timeline is edited.
 */
export const sampleTimeline = [
  {
    date: "2023 — present",
    role: "Independent researcher & engineer",
    organisation: "",
    description:
      "Building Helios and AttnScope, writing books, and taking on systems and security consulting.",
    location: "Nairobi",
  },
  {
    date: "2021 — 2023",
    role: "Systems engineer",
    organisation: "Nordlicht Labs",
    description:
      "Owned event ingestion at 2.1B events/day; cut p99 latency by 38% and halved reconciliation incidents.",
    location: "Berlin",
  },
  {
    date: "2019 — 2021",
    role: "M.Sc. Computer Science",
    organisation: "TU Berlin",
    description:
      "Thesis on scheduling flexible workloads under intermittent carbon constraints.",
    location: "Berlin",
  },
  {
    date: "2015 — 2019",
    role: "B.Sc. Computer Science",
    organisation: "Tharaka University",
    description:
      "First-class honours. Dissertation on memory reclamation for concurrent queues.",
    location: "Kenya",
  },
];

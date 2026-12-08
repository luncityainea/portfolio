/**
 * Everything personal lives here. Change it once and the public pages,
 * meta tags and mailto links follow.
 */
export const site = {
  name: "luncity Ainea",
  firstName: "luncity",
  role: "Computer Scientist",
  focus: "software engineering",
  email: "luncityainea@gmail.com",
  location: "Nairobi, Kenya",
  availability: "Open to research & engineering roles",
  resume: "/assets/resume.pdf",
  github: "https://github.com/luncityaninea",
  linkedin: "https://www.linkedin.com/in/luncity-ainea-326a62344/",
  instagram: "https://instagram.com/luncity.ainea",
  facebook: "https://facebook.com/LuncityAinea",
  scholar: "https://scholar.google.com/",
  url: "https://luncity.web.app",
};

export const categories = ["Systems", "AI/ML", "Web", "Security"];

export const nav = [
  { label: "Work", href: "/#work" },
  { label: "Books", href: "/books.html" },
  { label: "Writing", href: "/blog.html" },
  { label: "About", href: "/#about" },
  { label: "Contact", href: "/#contact" },
];

export const socials = [
  { label: "GitHub", href: site.github, icon: "github" },
  { label: "LinkedIn", href: site.linkedin, icon: "linkedin" },
  { label: "Google Scholar", href: site.scholar, icon: "scholar" },
  { label: "Instagram", href: site.instagram, icon: "instagram" },
  { label: "Facebook", href: site.facebook, icon: "facebook" },
  { label: "Email", href: `mailto:${site.email}`, icon: "mail" },
];

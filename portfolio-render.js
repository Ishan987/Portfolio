(function () {
  const STORAGE_KEY = "jugraj_portfolio_data_v1";

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function mergeDefaults(defaults, overrides) {
    if (!overrides || typeof overrides !== "object") return deepClone(defaults);
    if (Array.isArray(defaults)) {
      return Array.isArray(overrides) ? deepClone(overrides) : deepClone(defaults);
    }
    const result = {};
    const keys = new Set([...Object.keys(defaults), ...Object.keys(overrides)]);
    keys.forEach((key) => {
      if (!(key in defaults)) {
        result[key] = deepClone(overrides[key]);
      } else if (!(key in overrides) || overrides[key] === undefined) {
        result[key] = deepClone(defaults[key]);
      } else if (
        defaults[key] &&
        typeof defaults[key] === "object" &&
        !Array.isArray(defaults[key]) &&
        overrides[key] &&
        typeof overrides[key] === "object" &&
        !Array.isArray(overrides[key])
      ) {
        result[key] = mergeDefaults(defaults[key], overrides[key]);
      } else {
        result[key] = deepClone(overrides[key]);
      }
    });
    return result;
  }

  function getPortfolioData() {
    const defaults = window.PORTFOLIO_DEFAULT_DATA || {};
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return deepClone(defaults);
      const parsed = JSON.parse(raw);
      return mergeDefaults(defaults, parsed);
    } catch {
      return deepClone(defaults);
    }
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(url, fallback = "#") {
    const trimmed = String(url ?? "").trim();
    if (!trimmed) return fallback;
    if (
      trimmed.startsWith("https://") ||
      trimmed.startsWith("http://") ||
      trimmed.startsWith("mailto:") ||
      trimmed.startsWith("tel:") ||
      trimmed.startsWith("data:image/") ||
      /^[a-zA-Z0-9_./#-]+$/.test(trimmed)
    ) {
      return escapeHtml(trimmed);
    }
    return fallback;
  }

  const SKILL_ICONS = {
    code: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg>',
    grid: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"></rect><line x1="3" y1="9" x2="21" y2="9"></line><line x1="9" y1="21" x2="9" y2="9"></line></svg>',
    gear: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>',
    cube: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path></svg>',
    award: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="7"></circle><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"></polyline></svg>'
  };

  function renderBrandAndFooter(data) {
    const brandMarkEl = document.querySelector(".brand-mark");
    const brandNameEl = document.querySelector(".brand span:last-child");
    if (brandMarkEl) brandMarkEl.textContent = data.site.brandMark || "JS";
    if (brandNameEl) brandNameEl.textContent = data.site.brandName || "Jugraj Singh";

    const footerCopy = document.querySelector("[data-footer-text]");
    if (footerCopy) {
      footerCopy.textContent = data.site.footerText || "";
    }
  }

  function renderHero(data, container) {
    const hero = data.home.hero;
    const snapshot = data.home.snapshot;
    const itemsHtml = (snapshot.items || [])
      .map(
        (item) => `
        <div class="snapshot-item">
          <dt>${escapeHtml(item.label)}</dt>
          <dd>${escapeHtml(item.value)}${item.subtext ? `<br /><span>${escapeHtml(item.subtext)}</span>` : ""}</dd>
        </div>`
      )
      .join("");

    container.innerHTML = `
      <div class="container hero-grid">
        <div class="hero-photo-col">
          <div class="passport-photo-wrap">
            <img src="${safeUrl(hero.photo, "assets/profile-photo.jpg")}" alt="${escapeHtml(hero.name)}" class="passport-photo" />
          </div>
        </div>
        <div class="hero-content">
          <div class="role-pill">${escapeHtml(hero.rolePill)}</div>
          <h1>${escapeHtml(hero.name)}</h1>
          <p class="hero-summary">${escapeHtml(hero.summary)}</p>
          <div class="hero-actions">
            <a href="contact.html" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                <polyline points="22,6 12,13 2,6"></polyline>
              </svg>
              ${escapeHtml(hero.contactBtnLabel || "Contact Me")}
            </a>
            <a href="${safeUrl(hero.linkedinUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/>
              </svg>
              LinkedIn
            </a>
            <a href="${safeUrl(hero.githubUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                <path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2z"/>
              </svg>
              GitHub
            </a>
          </div>
        </div>

        <aside class="profile-snapshot" aria-label="Profile overview">
          <div class="snapshot-header">${escapeHtml(snapshot.header)}</div>
          <dl class="snapshot-list">${itemsHtml}</dl>
        </aside>
      </div>`;
  }

  function renderAbout(data, container, isSubpage) {
    const about = data.about;
    const HeadingTag = isSubpage ? "h1" : "h2";
    const paragraphsHtml = (about.paragraphs || [])
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join("");
    const pillarsHtml = (about.pillars || [])
      .map(
        (pillar) => `
        <div class="pillar-card">
          <h3>${escapeHtml(pillar.title)}</h3>
          <p>${escapeHtml(pillar.description)}</p>
        </div>`
      )
      .join("");

    container.innerHTML = `
      <div class="container">
        ${isSubpage ? '<a href="index.html" class="back-home-link">&larr; Full Portfolio</a>' : ""}
        <div class="section-heading">
          <span class="section-kicker">${escapeHtml(about.kicker)}</span>
          <${HeadingTag} class="section-title">${escapeHtml(about.title)}</${HeadingTag}>
        </div>
        <div class="about-grid">
          <div class="card about-card">${paragraphsHtml}</div>
          <div class="pillars-grid">${pillarsHtml}</div>
        </div>
      </div>`;
  }

  function renderExperience(data, container, isSubpage) {
    const exp = data.experience;
    const HeadingTag = isSubpage ? "h1" : "h2";
    const cardsHtml = (exp.items || [])
      .map((item) => {
        const bulletsHtml = (item.bullets || [])
          .map(
            (b) => `
            <li>
              ${b.label ? `<strong>${escapeHtml(b.label)}:</strong> ` : ""}${escapeHtml(b.text)}
            </li>`
          )
          .join("");
        const subtitle = [item.company, item.location].filter(Boolean).join(" · ");
        return `
          <article class="card experience-card">
            <div class="card-header">
              <div>
                <h3>${escapeHtml(item.role)}</h3>
                ${subtitle ? `<p class="subtitle">${escapeHtml(subtitle)}</p>` : ""}
              </div>
              ${item.period ? `<span class="date-badge">${escapeHtml(item.period)}</span>` : ""}
            </div>
            <ul class="structured-list">${bulletsHtml}</ul>
          </article>`;
      })
      .join("");

    container.innerHTML = `
      <div class="container">
        ${isSubpage ? '<a href="index.html" class="back-home-link">&larr; Full Portfolio</a>' : ""}
        <div class="section-heading">
          <span class="section-kicker">${escapeHtml(exp.kicker)}</span>
          <${HeadingTag} class="section-title">${escapeHtml(exp.title)}</${HeadingTag}>
        </div>
        <div class="stack-list">${cardsHtml}</div>
      </div>`;
  }

  function renderProjects(data, container, isSubpage) {
    const proj = data.projects;
    const HeadingTag = isSubpage ? "h1" : "h2";
    const cardsHtml = (proj.items || [])
      .map((item) => {
        const bulletsHtml = (item.bullets || [])
          .map(
            (b) => `
            <li>
              ${b.label ? `<strong>${escapeHtml(b.label)}:</strong> ` : ""}${escapeHtml(b.text)}
            </li>`
          )
          .join("");
        const tagsHtml = (item.tags || [])
          .map((t) => `<span class="tag">${escapeHtml(t)}</span>`)
          .join("");
        return `
          <article class="card project-card">
            <div class="project-top">
              <div>
                <div class="project-meta-row">
                  ${item.highlightBadge ? `<span class="badge-highlight">${escapeHtml(item.highlightBadge)}</span>` : ""}
                  ${item.category ? `<span class="project-type">${escapeHtml(item.category)}</span>` : ""}
                </div>
                <h3>${escapeHtml(item.title)}</h3>
              </div>
              ${
                item.repoUrl
                  ? `<a href="${safeUrl(item.repoUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">
                      <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
                        <path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2z"/>
                      </svg>
                      ${escapeHtml(item.repoLabel || "View Repository")}
                    </a>`
                  : ""
              }
            </div>
            <ul class="structured-list">${bulletsHtml}</ul>
            ${tagsHtml ? `<div class="tag-row">${tagsHtml}</div>` : ""}
          </article>`;
      })
      .join("");

    container.innerHTML = `
      <div class="container">
        ${isSubpage ? '<a href="index.html" class="back-home-link">&larr; Full Portfolio</a>' : ""}
        <div class="section-heading">
          <span class="section-kicker">${escapeHtml(proj.kicker)}</span>
          <${HeadingTag} class="section-title">${escapeHtml(proj.title)}</${HeadingTag}>
        </div>
        <div class="stack-list">${cardsHtml}</div>
      </div>`;
  }

  function renderSkills(data, container, isSubpage) {
    const skills = data.skills;
    const HeadingTag = isSubpage ? "h1" : "h2";
    const cardsHtml = (skills.categories || [])
      .map((cat) => {
        const iconSvg = SKILL_ICONS[cat.icon] || SKILL_ICONS.code;
        const tagsHtml = (cat.skills || [])
          .map((s) => `<span class="tag">${escapeHtml(s)}</span>`)
          .join("");
        return `
          <div class="card skill-group">
            <div class="skill-group-header">
              <span class="skill-icon" aria-hidden="true">${iconSvg}</span>
              <h3>${escapeHtml(cat.title)}</h3>
            </div>
            <div class="tag-row">${tagsHtml}</div>
          </div>`;
      })
      .join("");

    container.innerHTML = `
      <div class="container">
        ${isSubpage ? '<a href="index.html" class="back-home-link">&larr; Full Portfolio</a>' : ""}
        <div class="section-heading">
          <span class="section-kicker">${escapeHtml(skills.kicker)}</span>
          <${HeadingTag} class="section-title">${escapeHtml(skills.title)}</${HeadingTag}>
        </div>
        <div class="skills-grid">${cardsHtml}</div>
      </div>`;
  }

  function renderEducation(data, container, isSubpage) {
    const edu = data.education;
    const HeadingTag = isSubpage ? "h1" : "h2";
    const cardsHtml = (edu.items || [])
      .map(
        (item) => `
        <article class="card edu-card">
          <div class="edu-top">
            ${item.year ? `<span class="date-badge">${escapeHtml(item.year)}</span>` : ""}
            ${item.grade ? `<span class="grade-pill">${escapeHtml(item.grade)}</span>` : ""}
          </div>
          <h3>${escapeHtml(item.degree)}</h3>
          <p class="subtitle">${escapeHtml(item.institution)}</p>
        </article>`
      )
      .join("");

    container.innerHTML = `
      <div class="container">
        ${isSubpage ? '<a href="index.html" class="back-home-link">&larr; Full Portfolio</a>' : ""}
        <div class="section-heading">
          <span class="section-kicker">${escapeHtml(edu.kicker)}</span>
          <${HeadingTag} class="section-title">${escapeHtml(edu.title)}</${HeadingTag}>
        </div>
        <div class="education-grid">${cardsHtml}</div>
      </div>`;
  }

  function renderCertifications(data, container, isSubpage) {
    const certData = data.certifications || {};
    const certs = certData.certifications || [];
    const achievements = certData.achievements || [];
    const hasItems = certs.length > 0 || achievements.length > 0;

    if (!isSubpage && !hasItems) {
      container.style.display = "none";
      return;
    }
    container.style.display = "";

    const HeadingTag = isSubpage ? "h1" : "h2";

    const certsHtml = certs.length
      ? `
        <div class="credentials-block">
          <h3 class="credentials-subtitle">${escapeHtml(certData.certsHeading || "Certifications")}</h3>
          <div class="credentials-grid">
            ${certs
              .map(
                (c) => `
                <article class="card credential-card">
                  <div class="credential-top">
                    <span class="skill-icon" aria-hidden="true">${SKILL_ICONS.award}</span>
                    ${c.date ? `<span class="date-badge">${escapeHtml(c.date)}</span>` : ""}
                  </div>
                  <h4>${escapeHtml(c.title)}</h4>
                  ${c.issuer ? `<p class="subtitle">${escapeHtml(c.issuer)}</p>` : ""}
                  ${c.credentialId ? `<p class="credential-id">Credential ID: ${escapeHtml(c.credentialId)}</p>` : ""}
                  ${c.description ? `<p class="credential-desc">${escapeHtml(c.description)}</p>` : ""}
                  ${
                    c.url
                      ? `<a href="${safeUrl(c.url)}" target="_blank" rel="noopener noreferrer" class="credential-link">Verify Credential &rarr;</a>`
                      : ""
                  }
                </article>`
              )
              .join("")}
          </div>
        </div>`
      : "";

    const achievementsHtml = achievements.length
      ? `
        <div class="credentials-block">
          <h3 class="credentials-subtitle">${escapeHtml(certData.achievementsHeading || "Other Achievements")}</h3>
          <div class="credentials-grid">
            ${achievements
              .map(
                (a) => `
                <article class="card credential-card">
                  <div class="credential-top">
                    ${a.category ? `<span class="badge-highlight">${escapeHtml(a.category)}</span>` : `<span class="skill-icon" aria-hidden="true">${SKILL_ICONS.award}</span>`}
                    ${a.date ? `<span class="date-badge">${escapeHtml(a.date)}</span>` : ""}
                  </div>
                  <h4>${escapeHtml(a.title)}</h4>
                  ${a.description ? `<p class="credential-desc">${escapeHtml(a.description)}</p>` : ""}
                  ${
                    a.url
                      ? `<a href="${safeUrl(a.url)}" target="_blank" rel="noopener noreferrer" class="credential-link">View Details &rarr;</a>`
                      : ""
                  }
                </article>`
              )
              .join("")}
          </div>
        </div>`
      : "";

    const emptyHtml = !hasItems
      ? `
        <div class="card empty-state-card">
          <h3>Certifications &amp; Achievements</h3>
          <p>Credentials and achievements will be listed here soon.</p>
        </div>`
      : "";

    container.innerHTML = `
      <div class="container">
        ${isSubpage ? '<a href="index.html" class="back-home-link">&larr; Full Portfolio</a>' : ""}
        <div class="section-heading">
          <span class="section-kicker">${escapeHtml(certData.kicker || "Credentials & Honors")}</span>
          <${HeadingTag} class="section-title">${escapeHtml(certData.title || "Certifications & Achievements")}</${HeadingTag}>
        </div>
        ${emptyHtml}
        ${certsHtml}
        ${achievementsHtml}
      </div>`;
  }

  function renderContact(data, container, isSubpage) {
    const contact = data.contact;
    const HeadingTag = isSubpage ? "h1" : "h2";

    container.innerHTML = `
      <div class="container">
        ${isSubpage ? '<a href="index.html" class="back-home-link">&larr; Full Portfolio</a>' : ""}
        <div class="contact-banner">
          <div class="contact-banner-intro">
            <span class="section-kicker kicker-light">${escapeHtml(contact.kicker)}</span>
            <${HeadingTag}>${escapeHtml(contact.heading)}</${HeadingTag}>
            <p>${escapeHtml(contact.description)}</p>
          </div>

          <div class="contact-grid">
            <div class="contact-box">
              <span class="contact-label">Email</span>
              <div class="contact-value">
                <a href="mailto:${escapeHtml(contact.email)}" target="_blank" rel="noopener noreferrer">${escapeHtml(contact.email)}</a>
                <button type="button" class="copy-btn" data-copy="${escapeHtml(contact.email)}">Copy</button>
              </div>
            </div>

            <div class="contact-box">
              <span class="contact-label">Phone</span>
              <div class="contact-value">
                <a href="${safeUrl(contact.phoneHref || `tel:${contact.phoneDisplay}`)}" target="_blank" rel="noopener noreferrer">${escapeHtml(contact.phoneDisplay)}</a>
              </div>
            </div>

            <div class="contact-box">
              <span class="contact-label">LinkedIn</span>
              <div class="contact-value">
                <a href="${safeUrl(contact.linkedinUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(contact.linkedinDisplay)}</a>
              </div>
            </div>

            <div class="contact-box">
              <span class="contact-label">GitHub</span>
              <div class="contact-value">
                <a href="${safeUrl(contact.githubUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(contact.githubDisplay)}</a>
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  function bindCopyButtons() {
    document.querySelectorAll(".copy-btn").forEach((button) => {
      if (button.dataset.bound === "true") return;
      button.dataset.bound = "true";
      button.addEventListener("click", async () => {
        const value = button.getAttribute("data-copy");
        if (!value) return;

        try {
          await navigator.clipboard.writeText(value);
          const originalText = button.textContent;
          button.textContent = "Copied";
          setTimeout(() => {
            button.textContent = originalText;
          }, 1500);
        } catch {
          button.textContent = "Failed";
        }
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const data = getPortfolioData();
    const isHome = Boolean(document.querySelector("[data-render='hero']"));

    if (isHome && data.site.homeTitle) {
      document.title = data.site.homeTitle;
    }

    renderBrandAndFooter(data);

    const visibility = data.home.sectionsVisible || {};

    const renderMap = {
      hero: (el) => renderHero(data, el),
      about: (el) => renderAbout(data, el, !isHome),
      experience: (el) => renderExperience(data, el, !isHome),
      projects: (el) => renderProjects(data, el, !isHome),
      skills: (el) => renderSkills(data, el, !isHome),
      education: (el) => renderEducation(data, el, !isHome),
      certifications: (el) => renderCertifications(data, el, !isHome),
      contact: (el) => renderContact(data, el, !isHome)
    };

    document.querySelectorAll("[data-render]").forEach((el) => {
      const key = el.getAttribute("data-render");
      if (!key || !renderMap[key]) return;

      if (isHome && key !== "hero" && visibility[key] === false) {
        el.style.display = "none";
        return;
      }

      renderMap[key](el);
    });

    bindCopyButtons();
  });

  window.PortfolioStore = {
    STORAGE_KEY,
    getPortfolioData,
    mergeDefaults,
    deepClone
  };
})();

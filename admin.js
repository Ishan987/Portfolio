document.addEventListener("DOMContentLoaded", () => {
  const { STORAGE_KEY, getPortfolioData, mergeDefaults, deepClone } = window.PortfolioStore;
  const SESSION_AUTH_KEY = "jugraj_admin_auth_hash";

  let state = getPortfolioData();
  let isDirty = Boolean(localStorage.getItem(STORAGE_KEY));
  let isAppInitialized = false;

  const authGateEl = document.getElementById("admin-auth-gate");
  const authFormEl = document.getElementById("auth-login-form");
  const authPasscodeInput = document.getElementById("auth-passcode-input");
  const authErrorEl = document.getElementById("auth-error");
  const adminAppEl = document.getElementById("admin-app");

  const statusPill = document.getElementById("save-status");
  const toastEl = document.getElementById("toast");
  const codePreviewEl = document.getElementById("generated-code-preview");
  const photoPreviewEl = document.getElementById("hero-photo-preview");

  async function sha256Hex(message) {
    if (window.crypto && window.crypto.subtle && typeof TextEncoder !== "undefined") {
      const data = new TextEncoder().encode(message);
      const hashBuffer = await window.crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
    throw new Error("Web Crypto API unavailable in this browser context.");
  }

  function getExpectedPasscodeHash() {
    return (
      (state.site && state.site.adminPasscodeHash) ||
      (window.PORTFOLIO_DEFAULT_DATA &&
        window.PORTFOLIO_DEFAULT_DATA.site &&
        window.PORTFOLIO_DEFAULT_DATA.site.adminPasscodeHash) ||
      ""
    );
  }

  function unlockAdmin() {
    authGateEl.classList.add("hidden");
    adminAppEl.classList.remove("hidden");
    if (!isAppInitialized) {
      isAppInitialized = true;
      renderAll();
      setStatus(isDirty ? "saved" : "default");
    }
  }

  function lockAdmin() {
    sessionStorage.removeItem(SESSION_AUTH_KEY);
    adminAppEl.classList.add("hidden");
    authGateEl.classList.remove("hidden");
    authErrorEl.classList.add("hidden");
    authPasscodeInput.value = "";
    authPasscodeInput.focus();
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      toastEl.classList.remove("show");
    }, 2200);
  }

  function setStatus(mode) {
    statusPill.classList.remove("dirty", "saved");
    if (mode === "dirty") {
      isDirty = true;
      statusPill.textContent = "Unsaved Changes";
      statusPill.classList.add("dirty");
    } else if (mode === "saved") {
      isDirty = false;
      statusPill.textContent = "Saved to Browser Preview";
      statusPill.classList.add("saved");
    } else {
      isDirty = false;
      statusPill.textContent = "Loaded Default Code";
    }
    updateCodePreview();
  }

  function getByPath(obj, path) {
    return path.split(".").reduce((acc, part) => (acc ? acc[part] : undefined), obj);
  }

  function setByPath(obj, path, value) {
    const parts = path.split(".");
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!cur[parts[i]] || typeof cur[parts[i]] !== "object") {
        cur[parts[i]] = {};
      }
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
  }

  function escapeAttr(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function generateDataJsString() {
    return `window.PORTFOLIO_DEFAULT_DATA = ${JSON.stringify(state, null, 2)};\n`;
  }

  function updateCodePreview() {
    if (codePreviewEl) {
      codePreviewEl.value = generateDataJsString();
    }
  }

  function saveToBrowser() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      setStatus("saved");
      showToast("Saved! Refresh your portfolio tabs to see changes.");
    } catch {
      showToast("Could not save to localStorage (photo may be too large).");
    }
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function moveItem(arr, index, delta) {
    const next = index + delta;
    if (next < 0 || next >= arr.length) return false;
    const temp = arr[index];
    arr[index] = arr[next];
    arr[next] = temp;
    return true;
  }

  /* Tab Switching */
  function activateTab(tabName) {
    document.querySelectorAll(".sidebar-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    document.querySelectorAll(".admin-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.dataset.panel === tabName);
    });
    if (tabName === "publish") {
      updateCodePreview();
    }
  }

  document.querySelectorAll(".sidebar-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      activateTab(btn.dataset.tab);
      history.replaceState(null, "", `#${btn.dataset.tab}`);
    });
  });

  const initialHash = window.location.hash.replace("#", "");
  if (initialHash && document.querySelector(`.sidebar-tab[data-tab="${initialHash}"]`)) {
    activateTab(initialHash);
  }

  /* Simple Field Bindings */
  function hydrateSimpleFields() {
    document.querySelectorAll("[data-bind]").forEach((el) => {
      const val = getByPath(state, el.dataset.bind);
      el.value = val ?? "";
    });
    document.querySelectorAll("[data-bind-bool]").forEach((el) => {
      const val = getByPath(state, el.dataset.bindBool);
      el.checked = val !== false;
    });
    if (photoPreviewEl) {
      photoPreviewEl.src = state.home.hero.photo || "assets/profile-photo.jpg";
    }
  }

  document.querySelectorAll("[data-bind]").forEach((el) => {
    el.addEventListener("input", () => {
      setByPath(state, el.dataset.bind, el.value);
      if (el.dataset.bind === "home.hero.photo" && photoPreviewEl) {
        photoPreviewEl.src = el.value || "assets/profile-photo.jpg";
      }
      setStatus("dirty");
    });
  });

  document.querySelectorAll("[data-bind-bool]").forEach((el) => {
    el.addEventListener("change", () => {
      setByPath(state, el.dataset.bindBool, el.checked);
      setStatus("dirty");
    });
  });

  /* Photo Upload (Resized to max 600px JPEG for clean storage) */
  const photoUploadInput = document.getElementById("hero-photo-upload");
  if (photoUploadInput) {
    photoUploadInput.addEventListener("change", (event) => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 560;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
          state.home.hero.photo = dataUrl;
          document.getElementById("hero-photo-path").value = dataUrl;
          photoPreviewEl.src = dataUrl;
          setStatus("dirty");
          showToast("Photo loaded! Click Save Preview to apply.");
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* Repeater Header Helper */
  function repeaterControls(index, total, label) {
    return `
      <div class="repeater-item-header">
        <span class="repeater-item-title">${label} #${index + 1}</span>
        <div class="repeater-actions">
          <button type="button" class="btn btn-outline btn-sm" data-act="up" ${index === 0 ? "disabled" : ""}>&uarr;</button>
          <button type="button" class="btn btn-outline btn-sm" data-act="down" ${index === total - 1 ? "disabled" : ""}>&darr;</button>
          <button type="button" class="btn btn-danger btn-sm" data-act="remove">Remove</button>
        </div>
      </div>`;
  }

  function wireRepeaterActions(container, arr, renderFn) {
    container.querySelectorAll(".repeater-item").forEach((itemEl) => {
      const idx = Number(itemEl.dataset.index);
      itemEl.querySelector("[data-act='up']")?.addEventListener("click", () => {
        if (moveItem(arr, idx, -1)) {
          setStatus("dirty");
          renderFn();
        }
      });
      itemEl.querySelector("[data-act='down']")?.addEventListener("click", () => {
        if (moveItem(arr, idx, 1)) {
          setStatus("dirty");
          renderFn();
        }
      });
      itemEl.querySelector("[data-act='remove']")?.addEventListener("click", () => {
        arr.splice(idx, 1);
        setStatus("dirty");
        renderFn();
      });
    });
  }

  /* 1. Snapshot Rows */
  function renderSnapshotList() {
    const container = document.getElementById("snapshot-items-list");
    const items = state.home.snapshot.items;
    if (!items.length) {
      container.innerHTML = '<div class="empty-repeater">No snapshot rows yet. Click "+ Add Row" above.</div>';
      return;
    }
    container.innerHTML = items
      .map(
        (item, i) => `
      <div class="repeater-item" data-index="${i}">
        ${repeaterControls(i, items.length, "Snapshot Row")}
        <div class="form-grid-2">
          <div class="field">
            <label>Label</label>
            <input type="text" data-field="label" value="${escapeAttr(item.label)}" />
          </div>
          <div class="field">
            <label>Value</label>
            <input type="text" data-field="value" value="${escapeAttr(item.value)}" />
          </div>
          <div class="field field-full">
            <label>Subtext (optional)</label>
            <input type="text" data-field="subtext" value="${escapeAttr(item.subtext)}" />
          </div>
        </div>
      </div>`
      )
      .join("");

    wireRepeaterActions(container, items, renderSnapshotList);
    container.querySelectorAll("[data-field]").forEach((input) => {
      const idx = Number(input.closest(".repeater-item").dataset.index);
      input.addEventListener("input", () => {
        items[idx][input.dataset.field] = input.value;
        setStatus("dirty");
      });
    });
  }

  document.getElementById("btn-add-snapshot").addEventListener("click", () => {
    state.home.snapshot.items.push({ label: "New Item", value: "", subtext: "" });
    setStatus("dirty");
    renderSnapshotList();
  });

  /* 2. About Paragraphs & Pillars */
  function renderAboutParagraphs() {
    const container = document.getElementById("about-paragraphs-list");
    const items = state.about.paragraphs;
    if (!items.length) {
      container.innerHTML = '<div class="empty-repeater">No paragraphs yet. Click "+ Add Paragraph" above.</div>';
      return;
    }
    container.innerHTML = items
      .map(
        (text, i) => `
      <div class="repeater-item" data-index="${i}">
        ${repeaterControls(i, items.length, "Paragraph")}
        <div class="field">
          <textarea rows="3" data-p-index="${i}">${escapeAttr(text)}</textarea>
        </div>
      </div>`
      )
      .join("");

    wireRepeaterActions(container, items, renderAboutParagraphs);
    container.querySelectorAll("textarea").forEach((ta) => {
      const idx = Number(ta.dataset.pIndex);
      ta.addEventListener("input", () => {
        items[idx] = ta.value;
        setStatus("dirty");
      });
    });
  }

  document.getElementById("btn-add-paragraph").addEventListener("click", () => {
    state.about.paragraphs.push("");
    setStatus("dirty");
    renderAboutParagraphs();
  });

  function renderAboutPillars() {
    const container = document.getElementById("about-pillars-list");
    const items = state.about.pillars;
    if (!items.length) {
      container.innerHTML = '<div class="empty-repeater">No focus pillars yet.</div>';
      return;
    }
    container.innerHTML = items
      .map(
        (p, i) => `
      <div class="repeater-item" data-index="${i}">
        ${repeaterControls(i, items.length, "Pillar")}
        <div class="form-grid-2">
          <div class="field field-full">
            <label>Title</label>
            <input type="text" data-field="title" value="${escapeAttr(p.title)}" />
          </div>
          <div class="field field-full">
            <label>Description</label>
            <textarea rows="2" data-field="description">${escapeAttr(p.description)}</textarea>
          </div>
        </div>
      </div>`
      )
      .join("");

    wireRepeaterActions(container, items, renderAboutPillars);
    container.querySelectorAll("[data-field]").forEach((el) => {
      const idx = Number(el.closest(".repeater-item").dataset.index);
      el.addEventListener("input", () => {
        items[idx][el.dataset.field] = el.value;
        setStatus("dirty");
      });
    });
  }

  document.getElementById("btn-add-pillar").addEventListener("click", () => {
    state.about.pillars.push({ title: "New Focus Area", description: "" });
    setStatus("dirty");
    renderAboutPillars();
  });

  /* 3. Experience */
  function renderExperienceList() {
    const container = document.getElementById("experience-items-list");
    const items = state.experience.items;
    if (!items.length) {
      container.innerHTML = '<div class="empty-repeater">No work experience entries yet.</div>';
      return;
    }
    container.innerHTML = items
      .map((item, i) => {
        const bulletsHtml = (item.bullets || [])
          .map(
            (b, bi) => `
          <div class="bullet-row" data-b-index="${bi}">
            <input type="text" placeholder="Lead-in label" data-b-field="label" value="${escapeAttr(b.label)}" />
            <input type="text" placeholder="Responsibility description" data-b-field="text" value="${escapeAttr(b.text)}" />
            <button type="button" class="btn btn-danger btn-sm" data-b-remove="${bi}">&times;</button>
          </div>`
          )
          .join("");
        return `
        <div class="repeater-item" data-index="${i}">
          ${repeaterControls(i, items.length, "Experience")}
          <div class="form-grid-2">
            <div class="field">
              <label>Role Title</label>
              <input type="text" data-field="role" value="${escapeAttr(item.role)}" />
            </div>
            <div class="field">
              <label>Company</label>
              <input type="text" data-field="company" value="${escapeAttr(item.company)}" />
            </div>
            <div class="field">
              <label>Location</label>
              <input type="text" data-field="location" value="${escapeAttr(item.location)}" />
            </div>
            <div class="field">
              <label>Period / Dates</label>
              <input type="text" data-field="period" value="${escapeAttr(item.period)}" />
            </div>
          </div>
          <div class="sub-repeater">
            <div class="sub-repeater-header">
              <span>Bullet Points</span>
              <button type="button" class="btn btn-outline btn-sm" data-add-bullet="${i}">+ Add Bullet</button>
            </div>
            ${bulletsHtml}
          </div>
        </div>`;
      })
      .join("");

    wireRepeaterActions(container, items, renderExperienceList);
    container.querySelectorAll("[data-field]").forEach((el) => {
      const idx = Number(el.closest(".repeater-item").dataset.index);
      el.addEventListener("input", () => {
        items[idx][el.dataset.field] = el.value;
        setStatus("dirty");
      });
    });
    container.querySelectorAll("[data-b-field]").forEach((el) => {
      const idx = Number(el.closest(".repeater-item").dataset.index);
      const bIdx = Number(el.closest(".bullet-row").dataset.bIndex);
      el.addEventListener("input", () => {
        items[idx].bullets[bIdx][el.dataset.bField] = el.value;
        setStatus("dirty");
      });
    });
    container.querySelectorAll("[data-b-remove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.closest(".repeater-item").dataset.index);
        const bIdx = Number(btn.dataset.bRemove);
        items[idx].bullets.splice(bIdx, 1);
        setStatus("dirty");
        renderExperienceList();
      });
    });
    container.querySelectorAll("[data-add-bullet]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.addBullet);
        items[idx].bullets.push({ label: "", text: "" });
        setStatus("dirty");
        renderExperienceList();
      });
    });
  }

  document.getElementById("btn-add-experience").addEventListener("click", () => {
    state.experience.items.push({
      role: "Data Analyst",
      company: "",
      location: "",
      period: "",
      bullets: [{ label: "Key Impact", text: "" }]
    });
    setStatus("dirty");
    renderExperienceList();
  });

  /* 4. Projects */
  function renderProjectList() {
    const container = document.getElementById("project-items-list");
    const items = state.projects.items;
    if (!items.length) {
      container.innerHTML = '<div class="empty-repeater">No projects yet.</div>';
      return;
    }
    container.innerHTML = items
      .map((item, i) => {
        const bulletsHtml = (item.bullets || [])
          .map(
            (b, bi) => `
          <div class="bullet-row" data-b-index="${bi}">
            <input type="text" placeholder="Lead-in label" data-b-field="label" value="${escapeAttr(b.label)}" />
            <input type="text" placeholder="Description" data-b-field="text" value="${escapeAttr(b.text)}" />
            <button type="button" class="btn btn-danger btn-sm" data-b-remove="${bi}">&times;</button>
          </div>`
          )
          .join("");
        return `
        <div class="repeater-item" data-index="${i}">
          ${repeaterControls(i, items.length, "Project")}
          <div class="form-grid-2">
            <div class="field field-full">
              <label>Project Title</label>
              <input type="text" data-field="title" value="${escapeAttr(item.title)}" />
            </div>
            <div class="field">
              <label>Highlight Badge (optional)</label>
              <input type="text" data-field="highlightBadge" value="${escapeAttr(item.highlightBadge)}" />
            </div>
            <div class="field">
              <label>Category / Type</label>
              <input type="text" data-field="category" value="${escapeAttr(item.category)}" />
            </div>
            <div class="field">
              <label>Button Label</label>
              <input type="text" data-field="repoLabel" value="${escapeAttr(item.repoLabel)}" />
            </div>
            <div class="field">
              <label>Repository / Live URL</label>
              <input type="url" data-field="repoUrl" value="${escapeAttr(item.repoUrl)}" />
            </div>
            <div class="field field-full">
              <label>Tech Stack Tags (comma-separated)</label>
              <input type="text" data-tags="true" value="${escapeAttr((item.tags || []).join(", "))}" />
            </div>
          </div>
          <div class="sub-repeater">
            <div class="sub-repeater-header">
              <span>Project Highlights</span>
              <button type="button" class="btn btn-outline btn-sm" data-add-bullet="${i}">+ Add Bullet</button>
            </div>
            ${bulletsHtml}
          </div>
        </div>`;
      })
      .join("");

    wireRepeaterActions(container, items, renderProjectList);
    container.querySelectorAll("[data-field]").forEach((el) => {
      const idx = Number(el.closest(".repeater-item").dataset.index);
      el.addEventListener("input", () => {
        items[idx][el.dataset.field] = el.value;
        setStatus("dirty");
      });
    });
    container.querySelectorAll("[data-tags]").forEach((el) => {
      const idx = Number(el.closest(".repeater-item").dataset.index);
      el.addEventListener("input", () => {
        items[idx].tags = el.value
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);
        setStatus("dirty");
      });
    });
    container.querySelectorAll("[data-b-field]").forEach((el) => {
      const idx = Number(el.closest(".repeater-item").dataset.index);
      const bIdx = Number(el.closest(".bullet-row").dataset.bIndex);
      el.addEventListener("input", () => {
        items[idx].bullets[bIdx][el.dataset.bField] = el.value;
        setStatus("dirty");
      });
    });
    container.querySelectorAll("[data-b-remove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.closest(".repeater-item").dataset.index);
        const bIdx = Number(btn.dataset.bRemove);
        items[idx].bullets.splice(bIdx, 1);
        setStatus("dirty");
        renderProjectList();
      });
    });
    container.querySelectorAll("[data-add-bullet]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.addBullet);
        items[idx].bullets.push({ label: "", text: "" });
        setStatus("dirty");
        renderProjectList();
      });
    });
  }

  document.getElementById("btn-add-project").addEventListener("click", () => {
    state.projects.items.push({
      title: "New Project",
      highlightBadge: "",
      category: "",
      repoLabel: "View Repository",
      repoUrl: "",
      bullets: [{ label: "Overview", text: "" }],
      tags: []
    });
    setStatus("dirty");
    renderProjectList();
  });

  /* 5. Skills */
  function renderSkillCategories() {
    const container = document.getElementById("skill-categories-list");
    const items = state.skills.categories;
    if (!items.length) {
      container.innerHTML = '<div class="empty-repeater">No skill categories yet.</div>';
      return;
    }
    container.innerHTML = items
      .map(
        (cat, i) => `
      <div class="repeater-item" data-index="${i}">
        ${repeaterControls(i, items.length, "Category")}
        <div class="form-grid-2">
          <div class="field">
            <label>Category Title</label>
            <input type="text" data-field="title" value="${escapeAttr(cat.title)}" />
          </div>
          <div class="field">
            <label>Icon Style</label>
            <select data-field="icon">
              <option value="code" ${cat.icon === "code" ? "selected" : ""}>Code (&lt;/&gt;)</option>
              <option value="grid" ${cat.icon === "grid" ? "selected" : ""}>Dashboard / Grid</option>
              <option value="gear" ${cat.icon === "gear" ? "selected" : ""}>ML / Settings</option>
              <option value="cube" ${cat.icon === "cube" ? "selected" : ""}>Analytics / Cube</option>
            </select>
          </div>
          <div class="field field-full">
            <label>Skills (comma-separated)</label>
            <input type="text" data-skills="true" value="${escapeAttr((cat.skills || []).join(", "))}" />
          </div>
        </div>
      </div>`
      )
      .join("");

    wireRepeaterActions(container, items, renderSkillCategories);
    container.querySelectorAll("[data-field]").forEach((el) => {
      const idx = Number(el.closest(".repeater-item").dataset.index);
      el.addEventListener("input", () => {
        items[idx][el.dataset.field] = el.value;
        setStatus("dirty");
      });
    });
    container.querySelectorAll("[data-skills]").forEach((el) => {
      const idx = Number(el.closest(".repeater-item").dataset.index);
      el.addEventListener("input", () => {
        items[idx].skills = el.value
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        setStatus("dirty");
      });
    });
  }

  document.getElementById("btn-add-skill-cat").addEventListener("click", () => {
    state.skills.categories.push({ title: "New Skill Group", icon: "code", skills: [] });
    setStatus("dirty");
    renderSkillCategories();
  });

  /* 6. Education */
  function renderEducationList() {
    const container = document.getElementById("education-items-list");
    const items = state.education.items;
    if (!items.length) {
      container.innerHTML = '<div class="empty-repeater">No education entries yet.</div>';
      return;
    }
    container.innerHTML = items
      .map(
        (ed, i) => `
      <div class="repeater-item" data-index="${i}">
        ${repeaterControls(i, items.length, "Education")}
        <div class="form-grid-2">
          <div class="field">
            <label>Year</label>
            <input type="text" data-field="year" value="${escapeAttr(ed.year)}" />
          </div>
          <div class="field">
            <label>Grade / Percentage</label>
            <input type="text" data-field="grade" value="${escapeAttr(ed.grade)}" />
          </div>
          <div class="field field-full">
            <label>Degree / Program</label>
            <input type="text" data-field="degree" value="${escapeAttr(ed.degree)}" />
          </div>
          <div class="field field-full">
            <label>Institution / Board</label>
            <input type="text" data-field="institution" value="${escapeAttr(ed.institution)}" />
          </div>
        </div>
      </div>`
      )
      .join("");

    wireRepeaterActions(container, items, renderEducationList);
    container.querySelectorAll("[data-field]").forEach((el) => {
      const idx = Number(el.closest(".repeater-item").dataset.index);
      el.addEventListener("input", () => {
        items[idx][el.dataset.field] = el.value;
        setStatus("dirty");
      });
    });
  }

  document.getElementById("btn-add-education").addEventListener("click", () => {
    state.education.items.push({ year: "", grade: "", degree: "", institution: "" });
    setStatus("dirty");
    renderEducationList();
  });

  /* 7. Certifications & Achievements */
  function renderCertificationsList() {
    const container = document.getElementById("certifications-list");
    const items = state.certifications.certifications;
    if (!items.length) {
      container.innerHTML = '<div class="empty-repeater">No certifications added yet. Click "+ Add Certification" above.</div>';
      return;
    }
    container.innerHTML = items
      .map(
        (c, i) => `
      <div class="repeater-item" data-index="${i}">
        ${repeaterControls(i, items.length, "Certification")}
        <div class="form-grid-2">
          <div class="field field-full">
            <label>Certification Title</label>
            <input type="text" data-field="title" placeholder="e.g. Microsoft Certified: Power BI Data Analyst Associate" value="${escapeAttr(c.title)}" />
          </div>
          <div class="field">
            <label>Issuing Organization</label>
            <input type="text" data-field="issuer" placeholder="e.g. Microsoft / Coursera / Snowflake" value="${escapeAttr(c.issuer)}" />
          </div>
          <div class="field">
            <label>Issue Date / Year</label>
            <input type="text" data-field="date" placeholder="e.g. Nov 2025" value="${escapeAttr(c.date)}" />
          </div>
          <div class="field">
            <label>Credential ID (optional)</label>
            <input type="text" data-field="credentialId" value="${escapeAttr(c.credentialId)}" />
          </div>
          <div class="field">
            <label>Verification URL (optional)</label>
            <input type="url" data-field="url" placeholder="https://..." value="${escapeAttr(c.url)}" />
          </div>
          <div class="field field-full">
            <label>Description / Key Skills (optional)</label>
            <textarea rows="2" data-field="description">${escapeAttr(c.description)}</textarea>
          </div>
        </div>
      </div>`
      )
      .join("");

    wireRepeaterActions(container, items, renderCertificationsList);
    container.querySelectorAll("[data-field]").forEach((el) => {
      const idx = Number(el.closest(".repeater-item").dataset.index);
      el.addEventListener("input", () => {
        items[idx][el.dataset.field] = el.value;
        setStatus("dirty");
      });
    });
  }

  document.getElementById("btn-add-cert").addEventListener("click", () => {
    state.certifications.certifications.push({
      title: "",
      issuer: "",
      date: "",
      credentialId: "",
      url: "",
      description: ""
    });
    setStatus("dirty");
    renderCertificationsList();
  });

  function renderAchievementsList() {
    const container = document.getElementById("achievements-list");
    const items = state.certifications.achievements;
    if (!items.length) {
      container.innerHTML = '<div class="empty-repeater">No achievements added yet. Click "+ Add Achievement" above.</div>';
      return;
    }
    container.innerHTML = items
      .map(
        (a, i) => `
      <div class="repeater-item" data-index="${i}">
        ${repeaterControls(i, items.length, "Achievement")}
        <div class="form-grid-2">
          <div class="field field-full">
            <label>Achievement / Award Title</label>
            <input type="text" data-field="title" placeholder="e.g. Winner — Data Analytics Hackathon" value="${escapeAttr(a.title)}" />
          </div>
          <div class="field">
            <label>Category / Badge</label>
            <input type="text" data-field="category" placeholder="e.g. Award / Hackathon / Honor" value="${escapeAttr(a.category)}" />
          </div>
          <div class="field">
            <label>Date / Year</label>
            <input type="text" data-field="date" placeholder="e.g. 2025" value="${escapeAttr(a.date)}" />
          </div>
          <div class="field field-full">
            <label>Reference URL (optional)</label>
            <input type="url" data-field="url" placeholder="https://..." value="${escapeAttr(a.url)}" />
          </div>
          <div class="field field-full">
            <label>Description</label>
            <textarea rows="2" data-field="description">${escapeAttr(a.description)}</textarea>
          </div>
        </div>
      </div>`
      )
      .join("");

    wireRepeaterActions(container, items, renderAchievementsList);
    container.querySelectorAll("[data-field]").forEach((el) => {
      const idx = Number(el.closest(".repeater-item").dataset.index);
      el.addEventListener("input", () => {
        items[idx][el.dataset.field] = el.value;
        setStatus("dirty");
      });
    });
  }

  document.getElementById("btn-add-achievement").addEventListener("click", () => {
    state.certifications.achievements.push({
      title: "",
      category: "Achievement",
      date: "",
      url: "",
      description: ""
    });
    setStatus("dirty");
    renderAchievementsList();
  });

  /* Publish & Action Buttons */
  document.getElementById("btn-save-preview").addEventListener("click", saveToBrowser);

  const handleDownloadData = () => {
    downloadFile("portfolio-data.js", generateDataJsString(), "application/javascript;charset=utf-8");
    showToast("Downloaded portfolio-data.js! Replace it in your folder to update default code.");
  };

  document.getElementById("btn-download-data").addEventListener("click", handleDownloadData);
  document.getElementById("btn-download-data-2").addEventListener("click", handleDownloadData);

  document.getElementById("btn-copy-code").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(generateDataJsString());
      showToast("Copied portfolio-data.js code to clipboard!");
    } catch {
      showToast("Copy failed — select from the preview box manually.");
    }
  });

  document.getElementById("btn-export-json").addEventListener("click", () => {
    downloadFile("portfolio-backup.json", JSON.stringify(state, null, 2), "application/json;charset=utf-8");
    showToast("Exported portfolio-backup.json.");
  });

  document.getElementById("import-json-input").addEventListener("change", (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(reader.result);
        state = mergeDefaults(window.PORTFOLIO_DEFAULT_DATA || {}, imported);
        renderAll();
        saveToBrowser();
        showToast("Imported JSON backup successfully!");
      } catch {
        showToast("Invalid JSON file.");
      }
    };
    reader.readAsText(file);
  });

  document.getElementById("btn-reset-defaults").addEventListener("click", () => {
    if (!window.confirm("Reset all browser preview changes back to the default code in portfolio-data.js?")) {
      return;
    }
    localStorage.removeItem(STORAGE_KEY);
    state = deepClone(window.PORTFOLIO_DEFAULT_DATA || {});
    renderAll();
    setStatus("default");
    showToast("Reset to default code.");
  });

  function renderAll() {
    hydrateSimpleFields();
    renderSnapshotList();
    renderAboutParagraphs();
    renderAboutPillars();
    renderExperienceList();
    renderProjectList();
    renderSkillCategories();
    renderEducationList();
    renderCertificationsList();
    renderAchievementsList();
    updateCodePreview();
  }

  document.getElementById("btn-lock-admin").addEventListener("click", lockAdmin);

  document.getElementById("btn-update-passcode").addEventListener("click", async () => {
    const nextPass = document.getElementById("new-passcode-input").value;
    const confirmPass = document.getElementById("confirm-passcode-input").value;

    if (!nextPass || nextPass.length < 6) {
      showToast("Passcode must be at least 6 characters.");
      return;
    }
    if (nextPass !== confirmPass) {
      showToast("Passcodes do not match.");
      return;
    }

    try {
      const nextHash = await sha256Hex(nextPass);
      state.site.adminPasscodeHash = nextHash;
      sessionStorage.setItem(SESSION_AUTH_KEY, nextHash);
      document.getElementById("new-passcode-input").value = "";
      document.getElementById("confirm-passcode-input").value = "";
      setStatus("dirty");
      showToast("Passcode updated! Click Save Preview & Download portfolio-data.js.");
    } catch {
      showToast("Unable to hash passcode in this browser context.");
    }
  });

  authFormEl.addEventListener("submit", async (event) => {
    event.preventDefault();
    authErrorEl.classList.add("hidden");
    const entered = authPasscodeInput.value;

    try {
      const enteredHash = await sha256Hex(entered);
      const expectedHash = getExpectedPasscodeHash();
      if (expectedHash && enteredHash === expectedHash) {
        sessionStorage.setItem(SESSION_AUTH_KEY, expectedHash);
        authPasscodeInput.value = "";
        unlockAdmin();
      } else {
        authErrorEl.textContent = "Incorrect owner passcode.";
        authErrorEl.classList.remove("hidden");
        authPasscodeInput.select();
      }
    } catch {
      authErrorEl.textContent = "Open via localhost or HTTPS to unlock.";
      authErrorEl.classList.remove("hidden");
    }
  });

  const storedAuthHash = sessionStorage.getItem(SESSION_AUTH_KEY);
  const expectedHash = getExpectedPasscodeHash();
  if (storedAuthHash && expectedHash && storedAuthHash === expectedHash) {
    unlockAdmin();
  } else {
    authPasscodeInput.focus();
  }
});

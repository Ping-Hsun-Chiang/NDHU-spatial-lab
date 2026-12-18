/* Spatial Lab members page: renders member data from data/members.json. */
(function () {
  "use strict";

  var DATA_URL = "data/members.json";

  var state = {
    categories: [],
    members: [],
    activeTab: "faculty",
    activeTags: new Set(),
    query: ""
  };

  var els = {
    tabs: document.querySelector(".tabs"),
    tagFilters: document.getElementById("tag-filters"),
    grid: document.getElementById("member-grid"),
    count: document.getElementById("result-count"),
    search: document.getElementById("search"),
    toolbar: document.querySelector(".toolbar")
  };

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function initials(name) {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map(function (p) { return p[0]; }).join("").toUpperCase();
  }

  function avatarHtml(member, size) {
    var cls = "avatar" + (size ? " " + size : "");
    var fallback = '<span class="' + cls + '" aria-hidden="true">' + escapeHtml(initials(member.name)) + "</span>";
    if (!member.avatar) return fallback;
    return '<img class="' + cls + '" src="' + escapeHtml(member.avatar) + '" alt="' + escapeHtml(member.name) +
      '" loading="lazy" onerror="this.outerHTML=this.dataset.fallback" data-fallback="' + escapeHtml(fallback) + '">';
  }

  var NOW = new Date();
  var THIS_YEAR = NOW.getFullYear();
  var THIS_MONTH = NOW.getMonth() + 1;
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  /*
   * Graduation date from "graduationDate" ("2018.07", "2018-07" or "2018"),
   * falling back to the older "graduationYear" field. Month is 0 when unknown.
   */
  function parseYearMonth(raw) {
    var match = String(raw == null ? "" : raw).trim().match(/^(\d{4})(?:[.\-\/](\d{1,2}))?$/);
    if (!match) return null;
    var month = match[2] ? Number(match[2]) : 0;
    return { year: Number(match[1]), month: month >= 1 && month <= 12 ? month : 0 };
  }

  function formatYearMonth(d) {
    if (!d) return "";
    return d.month ? MONTHS[d.month - 1] + " " + d.year : String(d.year);
  }

  function graduation(m) {
    return parseYearMonth(m.graduationDate != null && m.graduationDate !== "" ? m.graduationDate : m.graduationYear);
  }

  function graduationKey(m) {
    var g = graduation(m);
    return g ? g.year * 100 + g.month : Infinity;
  }

  /* "Jul 2018", or just "2014" when the month is unknown. */
  function formatGraduation(m) {
    return formatYearMonth(graduation(m));
  }

  /* Exchange period from "startDate" / "endDate", e.g. "Sep 2026 – Jan 2027". */
  function formatPeriod(m) {
    var start = formatYearMonth(parseYearMonth(m.startDate));
    var end = formatYearMonth(parseYearMonth(m.endDate));
    if (start && end) return start === end ? start : start + " – " + end;
    return start ? start + " – " : end;
  }

  /* Exchange students: most recent visit first; entries without dates stay on top. */
  function byStartDesc(a, b) {
    var sa = parseYearMonth(a.startDate);
    var sb = parseYearMonth(b.startDate);
    var ka = sa ? sa.year * 100 + sa.month : Infinity;
    var kb = sb ? sb.year * 100 + sb.month : Infinity;
    if (ka !== kb) return kb > ka ? 1 : -1;
    return a.name.localeCompare(b.name);
  }

  /* A student is an alumnus when "status" says so, or when the graduation date has passed. */
  function isAlumni(m) {
    if (m.status === "alumni") return true;
    if (m.status === "current") return false;
    var g = graduation(m);
    if (!g) return false;
    return g.month ? g.year * 100 + g.month <= THIS_YEAR * 100 + THIS_MONTH : g.year <= THIS_YEAR;
  }

  /* Accept the legacy "alumni" category and fold it into "students". */
  function normalizeMember(m) {
    if (m.category === "alumni") {
      m.category = "students";
      if (!m.status) m.status = "alumni";
    }
    return m;
  }

  function byGraduationDesc(a, b) {
    var ya = graduationKey(a);
    var yb = graduationKey(b);
    if (ya !== yb) return yb - ya;
    return a.name.localeCompare(b.name);
  }

  var DEGREE_ORDER = { "Ph.D.": 0, "M.S.": 1 };

  function byDegreeThenName(a, b) {
    var da = a.degree in DEGREE_ORDER ? DEGREE_ORDER[a.degree] : 9;
    var db = b.degree in DEGREE_ORDER ? DEGREE_ORDER[b.degree] : 9;
    return da - db || a.name.localeCompare(b.name);
  }

  /* Current position and company; falls back to the older single "currentAffiliation" field. */
  function currentJob(m) {
    return {
      position: m.currentPosition || (m.currentCompany ? "" : m.currentAffiliation || ""),
      company: m.currentCompany || "",
      companyEn: m.currentCompanyEn || ""
    };
  }

  function emailHtml(email) {
    return email ? '<a class="card-email" href="mailto:' + escapeHtml(email) + '">' + escapeHtml(email) + "</a>" : "";
  }

  /* Categories with "display": "profile" show full profiles inline instead of cards. */
  function isProfileCategory(id) {
    var cat = state.categories.find(function (c) { return c.id === id; });
    return !!cat && cat.display === "profile";
  }

  /* Alumni and collaborators open a detail dialog; current students and inline profiles do not. */
  function hasDetails(m) {
    if (isProfileCategory(m.category) || m.category === "exchange") return false;
    return m.category !== "students" || isAlumni(m);
  }

  function membersInTab() {
    return state.members.filter(function (m) { return m.category === state.activeTab; });
  }

  function matchesFilters(member) {
    var tags = member.interests || [];
    for (var tag of state.activeTags) {
      if (tags.indexOf(tag) === -1) return false;
    }
    if (!state.query) return true;
    var haystack = [member.name, member.title, member.degree, member.cohort, member.bio, member.affiliation,
      member.currentPosition, member.currentCompany, member.currentAffiliation, member.nationality, member.institution,
      formatGraduation(member)]
      .concat(tags).join(" ").toLowerCase();
    return haystack.indexOf(state.query) !== -1;
  }

  /* ---------- Tabs ---------- */
  function renderTabs() {
    els.tabs.innerHTML = state.categories.map(function (cat) {
      var count = state.members.filter(function (m) { return m.category === cat.id; }).length;
      var selected = cat.id === state.activeTab;
      return '<button class="tab" role="tab" type="button" data-tab="' + escapeHtml(cat.id) + '" aria-selected="' + selected +
        '" tabindex="' + (selected ? 0 : -1) + '">' + escapeHtml(cat.label) + '<span class="count">' + count + "</span></button>";
    }).join("");
  }

  function setTab(id) {
    if (id === state.activeTab) return;
    state.activeTab = id;
    state.activeTags.clear();
    renderTabs();
    renderTagFilters();
    renderGrid();
  }

  els.tabs.addEventListener("click", function (e) {
    var btn = e.target.closest(".tab");
    if (btn) setTab(btn.dataset.tab);
  });

  els.tabs.addEventListener("keydown", function (e) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    var ids = state.categories.map(function (c) { return c.id; });
    var i = ids.indexOf(state.activeTab) + (e.key === "ArrowRight" ? 1 : -1);
    setTab(ids[(i + ids.length) % ids.length]);
    els.tabs.querySelector('[aria-selected="true"]').focus();
  });

  /* ---------- Research interest filters ---------- */
  function renderTagFilters() {
    var hideTags = state.activeTab === "students" || state.activeTab === "exchange";
    els.tagFilters.parentElement.hidden = hideTags;
    if (hideTags) return;
    var counts = {};
    membersInTab().forEach(function (m) {
      (m.interests || []).forEach(function (t) { counts[t] = (counts[t] || 0) + 1; });
    });
    var tags = Object.keys(counts).sort(function (a, b) { return a.localeCompare(b); });
    if (!tags.length) {
      els.tagFilters.innerHTML = '<span class="muted">No tags available</span>';
      return;
    }
    els.tagFilters.innerHTML = tags.map(function (t) {
      return '<button class="tag" type="button" data-tag="' + escapeHtml(t) + '" aria-pressed="' + state.activeTags.has(t) + '">' +
        escapeHtml(t) + " (" + counts[t] + ")</button>";
    }).join("") + (state.activeTags.size ? '<button class="tag-clear" type="button" data-clear>Clear filters</button>' : "");
  }

  els.tagFilters.addEventListener("click", function (e) {
    if (e.target.closest("[data-clear]")) {
      state.activeTags.clear();
    } else {
      var btn = e.target.closest("[data-tag]");
      if (!btn) return;
      var tag = btn.dataset.tag;
      if (state.activeTags.has(tag)) state.activeTags.delete(tag); else state.activeTags.add(tag);
    }
    renderTagFilters();
    renderGrid();
  });

  els.search.addEventListener("input", function () {
    state.query = els.search.value.trim().toLowerCase();
    renderGrid();
  });

  /* ---------- Member cards ---------- */

  /* Current student: name, degree and email only; not clickable. */
  function currentStudentCardHtml(m) {
    return '<div class="member-card static">' +
      '<div class="card-head">' + avatarHtml(m) + "<div>" +
      '<h3 class="card-name">' + escapeHtml(m.name) + "</h3>" +
      '<p class="card-title">' + escapeHtml(m.degree || "") + "</p></div></div>" +
      emailHtml(m.email) + "</div>";
  }

  /* Alumni: name, degree, graduation year, current position and company; opens the detail view. */
  function alumniCardHtml(m) {
    var job = currentJob(m);
    var grad = formatGraduation(m);
    return '<button class="member-card" type="button" data-id="' + escapeHtml(m.id) + '" aria-haspopup="dialog">' +
      '<div class="card-head">' + avatarHtml(m) + "<div>" +
      '<h3 class="card-name">' + escapeHtml(m.name) + "</h3>" +
      '<p class="card-title">' + escapeHtml(m.degree || "") + "</p>" +
      (grad ? '<p class="card-title">Graduated ' + escapeHtml(grad) + "</p>" : "") + "</div></div>" +
      /* Card shows the employer only (English name when available); the job title is in the detail view. */
      ((job.companyEn || job.company)
        ? '<p class="card-job"><span class="job-company">' + escapeHtml(job.companyEn || job.company) + "</span></p>"
        : "") +
      "</button>";
  }

  /* Exchange student: name, nationality, home institution, period and email; not clickable. */
  function exchangeCardHtml(m) {
    var period = formatPeriod(m);
    var lines = [m.nationality, m.institution].filter(Boolean).map(function (t) {
      return '<p class="card-title">' + escapeHtml(t) + "</p>";
    }).join("");
    return '<div class="member-card static">' +
      '<div class="card-head">' + avatarHtml(m) + "<div>" +
      '<h3 class="card-name">' + escapeHtml(m.name) + "</h3>" + lines +
      (period ? '<p class="card-title">' + escapeHtml(period) + "</p>" : "") + "</div></div>" +
      emailHtml(m.email) + "</div>";
  }

  function cardHtml(m) {
    if (m.category === "exchange") return exchangeCardHtml(m);
    if (m.category === "students") return isAlumni(m) ? alumniCardHtml(m) : currentStudentCardHtml(m);
    var meta = "";
    if (m.affiliation) {
      meta = '<p class="card-meta">' + escapeHtml(m.affiliation) + "</p>";
    }
    var tags = tagsHtml(m.interests);
    return '<button class="member-card" type="button" data-id="' + escapeHtml(m.id) + '" aria-haspopup="dialog">' +
      '<div class="card-head">' + avatarHtml(m) + "<div>" +
      '<h3 class="card-name">' + escapeHtml(m.name) + "</h3>" +
      '<p class="card-title">' + escapeHtml(m.title || "") + "</p></div></div>" +
      meta + '<div class="card-tags">' + tags + "</div></button>";
  }

  function groupHeading(text, count) {
    return '<h2 class="group-heading">' + escapeHtml(text) + '<span class="count">' + count + "</span></h2>";
  }

  /* Students tab: current students first, then alumni sorted by graduation year (newest first). */
  function studentsHtml(list) {
    var current = list.filter(function (m) { return !isAlumni(m); }).sort(byDegreeThenName);
    var alumni = list.filter(isAlumni).sort(byGraduationDesc);
    var html = "";
    if (current.length) {
      html += groupHeading("Current Students", current.length) + current.map(cardHtml).join("");
    } else if (!state.query) {
      html += groupHeading("Current Students", 0) + '<p class="empty-section">No current students at the moment.</p>';
    }
    if (alumni.length) {
      html += groupHeading("Alumni", alumni.length) + alumni.map(cardHtml).join("");
    }
    return html;
  }

  function renderGrid() {
    var profileMode = isProfileCategory(state.activeTab);
    els.toolbar.hidden = profileMode;
    els.count.hidden = profileMode;
    els.grid.classList.toggle("profile-mode", profileMode);
    els.grid.classList.toggle("students-mode", state.activeTab === "students" || state.activeTab === "exchange");
    if (profileMode) {
      els.grid.innerHTML = membersInTab().map(profileHtml).join("");
      return;
    }
    var list = membersInTab().filter(matchesFilters);
    els.count.textContent = list.length + (list.length === 1 ? " member" : " members");
    if (!list.length && (state.query || state.activeTab !== "students")) {
      els.grid.innerHTML = '<p class="empty">No members match the current filters.</p>';
    } else if (state.activeTab === "students") {
      els.grid.innerHTML = studentsHtml(list);
    } else {
      if (state.activeTab === "exchange") list.sort(byStartDesc);
      els.grid.innerHTML = list.map(cardHtml).join("");
    }
  }

  /* ---------- Member detail dialog ---------- */
  var dialog = document.getElementById("member-dialog");
  var dialogContent = document.getElementById("dialog-content");

  function linkHtml(url, label) {
    return url ? '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener">' + label + "</a>" : "";
  }

  function publicationsHtml(pubs) {
    if (!pubs || !pubs.length) return '<p class="muted">No publications listed yet.</p>';
    /* Newest first; entries without a year (e.g. accepted / in press) are listed at the top. */
    var sorted = pubs.slice().sort(function (a, b) {
      var ya = Number(a.year) || Infinity;
      var yb = Number(b.year) || Infinity;
      return ya === yb ? 0 : (yb > ya ? 1 : -1);
    });
    return '<ol class="pub-list">' + sorted.map(function (p) {
      var l = p.links || {};
      var links = linkHtml(l.doi, "DOI") + linkHtml(l.pdf, "PDF") + linkHtml(l.arxiv, "arXiv") + linkHtml(l.url, "Link");
      return "<li>" +
        '<div class="pub-title">' + escapeHtml(p.title) + "</div>" +
        '<div class="pub-meta">' + escapeHtml(p.authors || "") +
        (p.venue ? " · <em>" + escapeHtml(p.venue) + "</em>" : "") +
        (p.year ? " · " + escapeHtml(p.year) : "") + "</div>" +
        (links ? '<div class="pub-links">' + links + "</div>" : "") + "</li>";
    }).join("") + "</ol>";
  }

  function timelineHtml(items, hideKind) {
    if (!items || !items.length) return '<p class="muted">No entries yet.</p>';
    return '<ul class="timeline">' + items.map(function (t) {
      var kind = t.type === "education" ? "Education" : "Experience";
      return '<li class="' + (t.type === "education" ? "education" : "experience") + '">' +
        '<div class="tl-period">' + escapeHtml(t.period || "") + "</div>" +
        '<div><span class="tl-role">' + escapeHtml(t.role || "") + "</span>" +
        (hideKind ? "" : '<span class="tl-kind">' + kind + "</span>") + "</div>" +
        '<div class="muted">' + escapeHtml(t.organization || "") + "</div>" +
        (t.description ? '<p class="tl-desc">' + escapeHtml(t.description) + "</p>" : "") + "</li>";
    }).join("") + "</ul>";
  }

  /* One labelled value in the alumni info box; omitted when empty. */
  function infoItem(label, value) {
    return value ? "<div><span>" + label + "</span>" + escapeHtml(value) + "</div>" : "";
  }

  /* Company in English, with the original (Chinese) name underneath when both are given. */
  function companyItem(job) {
    var main = job.companyEn || job.company;
    if (!main) return "";
    var sub = job.companyEn && job.company && job.company !== job.companyEn
      ? '<small class="info-sub">' + escapeHtml(job.company) + "</small>" : "";
    return "<div><span>Company</span>" + escapeHtml(main) + sub + "</div>";
  }

  /* Alumni detail: degree, graduation year, current job, email, publications and work experience. */
  function alumniDialogHtml(m) {
    var job = currentJob(m);
    var experience = (m.timeline || []).filter(function (t) { return t.type !== "education"; });
    return '<div class="profile-head">' + avatarHtml(m, "lg") + "<div>" +
      '<h2 id="dialog-name">' + escapeHtml(m.name) + "</h2>" +
      "<p>" + escapeHtml(m.degree || "") + (m.degree ? " · " : "") + "Alumni</p>" +
      (m.email ? '<div class="profile-links"><a href="mailto:' + escapeHtml(m.email) + '">' + escapeHtml(m.email) + "</a></div>" : "") +
      "</div></div>" +
      '<div class="alumni-box">' +
      infoItem("Degree", m.degree) +
      infoItem("Graduation", formatGraduation(m)) +
      infoItem("Current Position", job.position) +
      companyItem(job) + "</div>" +
      ((m.publications || []).length ? "<h3>Publications</h3>" + publicationsHtml(m.publications) : "") +
      (experience.length ? "<h3>Experience</h3>" + timelineHtml(experience, true) : "");
  }

  function tagsHtml(tags) {
    return (tags || []).map(function (t) { return '<span class="tag">' + escapeHtml(t) + "</span>"; }).join("");
  }

  function contactLinksHtml(m) {
    return [
      m.email ? '<a href="mailto:' + escapeHtml(m.email) + '">' + escapeHtml(m.email) + "</a>" : "",
      linkHtml(m.website, "Website")
    ].join("");
  }

  /* Interests, publications and timeline; each section is omitted when empty. */
  function profileSectionsHtml(m, headingTag) {
    var h = headingTag || "h3";
    var parts = [];
    if ((m.interests || []).length) {
      parts.push("<section><" + h + ">Research Interests</" + h + '><div class="card-tags">' + tagsHtml(m.interests) + "</div></section>");
    }
    if ((m.publications || []).length) {
      parts.push("<section><" + h + ">Publications</" + h + ">" + publicationsHtml(m.publications) + "</section>");
    }
    if ((m.timeline || []).length) {
      parts.push("<section><" + h + ">Experience &amp; Education</" + h + ">" + timelineHtml(m.timeline) + "</section>");
    }
    return parts.join("");
  }

  /* Full inline profile, used for categories shown without cards (e.g. Faculty). */
  function profileHtml(m) {
    var links = contactLinksHtml(m);
    var sections = profileSectionsHtml({ publications: m.publications, timeline: m.timeline }, "h3");
    return '<article class="profile-panel" id="member-' + escapeHtml(m.id) + '">' +
      '<div class="profile-intro">' + avatarHtml(m, "xl") +
      '<div class="profile-text">' +
      '<h2 class="profile-name">' + escapeHtml(m.name) + "</h2>" +
      (m.title ? '<p class="profile-title">' + escapeHtml(m.title) + "</p>" : "") +
      (m.affiliation ? '<p class="profile-affiliation">' + escapeHtml(m.affiliation) + "</p>" : "") +
      (links ? '<div class="profile-links">' + links + "</div>" : "") +
      (m.bio ? '<p class="profile-bio">' + escapeHtml(m.bio) + "</p>" : "") +
      ((m.interests || []).length ? '<div class="card-tags profile-tags">' + tagsHtml(m.interests) + "</div>" : "") +
      "</div></div>" +
      (sections ? '<div class="profile-sections">' + sections + "</div>" : "") +
      "</article>";
  }

  function openMember(id, updateHash) {
    var m = state.members.find(function (x) { return x.id === id; });
    if (!m || !hasDetails(m)) return;
    if (m.category === "students") {
      dialogContent.innerHTML = alumniDialogHtml(m);
      showDialog(id, updateHash);
      return;
    }
    var category = state.categories.find(function (c) { return c.id === m.category; });
    var links = contactLinksHtml(m);
    dialogContent.innerHTML =
      '<div class="profile-head">' + avatarHtml(m, "lg") + "<div>" +
      '<h2 id="dialog-name">' + escapeHtml(m.name) + "</h2>" +
      "<p>" + escapeHtml(m.title || "") + (category ? " · " + escapeHtml(category.label) : "") + "</p>" +
      (m.cohort ? "<p>Cohort: " + escapeHtml(m.cohort) + "</p>" : "") +
      (m.affiliation ? "<p>" + escapeHtml(m.affiliation) + "</p>" : "") +
      (links ? '<div class="profile-links">' + links + "</div>" : "") + "</div></div>" +
      (m.bio ? "<p>" + escapeHtml(m.bio) + "</p>" : "") +
      profileSectionsHtml(m, "h3");
    showDialog(id, updateHash);
  }

  function showDialog(id, updateHash) {
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    if (updateHash !== false) history.replaceState(null, "", "#member=" + encodeURIComponent(id));
  }

  function closeMember() {
    if (dialog.open) dialog.close();
  }

  dialog.addEventListener("close", function () {
    if (location.hash.indexOf("#member=") === 0) history.replaceState(null, "", location.pathname + location.search);
  });
  dialog.querySelector(".dialog-close").addEventListener("click", closeMember);
  dialog.addEventListener("click", function (e) {
    if (e.target === dialog) closeMember();
  });
  els.grid.addEventListener("click", function (e) {
    var card = e.target.closest("button.member-card");
    if (card) openMember(card.dataset.id);
  });

  function openFromHash() {
    var match = location.hash.match(/^#member=(.+)$/);
    if (!match) return;
    var id = decodeURIComponent(match[1]);
    var m = state.members.find(function (x) { return x.id === id; });
    if (!m) return;
    if (m.category !== state.activeTab) setTab(m.category);
    if (isProfileCategory(m.category)) {
      var el = document.getElementById("member-" + m.id);
      if (el) el.scrollIntoView({ block: "start" });
      return;
    }
    if (hasDetails(m)) openMember(id, false);
  }
  window.addEventListener("hashchange", openFromHash);

  /* Keep the Contact section's email in step with the first faculty member in members.json. */
  function syncContactEmail() {
    var faculty = state.members.find(function (m) { return m.category === "faculty" && m.email; });
    if (!faculty) return;
    document.querySelectorAll("[data-contact-email]").forEach(function (a) {
      a.href = "mailto:" + faculty.email;
      if (a.textContent.indexOf("@") !== -1) a.textContent = faculty.email;
    });
  }

  /* ---------- Init ---------- */
  document.getElementById("year").textContent = new Date().getFullYear();

  fetch(DATA_URL)
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then(function (data) {
      state.categories = data.categories || [];
      state.members = (data.members || []).map(normalizeMember);
      /* Hide tabs that have no members yet; they reappear once someone is added. */
      state.categories = state.categories.filter(function (c) {
        return state.members.some(function (m) { return m.category === c.id; });
      });
      if (state.categories.length && !state.categories.some(function (c) { return c.id === state.activeTab; })) {
        state.activeTab = state.categories[0].id;
      }
      renderTabs();
      renderTagFilters();
      renderGrid();
      syncContactEmail();
      openFromHash();
    })
    .catch(function (err) {
      els.grid.innerHTML = '<p class="empty">Unable to load member data (' + escapeHtml(err.message) +
        "). If you opened the file directly, please serve the site over HTTP.</p>";
    });
})();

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
    search: document.getElementById("search")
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
    var cls = "avatar" + (size === "lg" ? " lg" : "");
    var fallback = '<span class="' + cls + '" aria-hidden="true">' + escapeHtml(initials(member.name)) + "</span>";
    if (!member.avatar) return fallback;
    return '<img class="' + cls + '" src="' + escapeHtml(member.avatar) + '" alt="' + escapeHtml(member.name) +
      '" loading="lazy" onerror="this.outerHTML=this.dataset.fallback" data-fallback="' + escapeHtml(fallback) + '">';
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
    var haystack = [member.name, member.title, member.cohort, member.bio, member.affiliation, member.currentAffiliation]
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
  function cardHtml(m) {
    var meta = "";
    if (m.category === "alumni") {
      meta = '<p class="card-meta"><strong>Graduated:</strong> ' + escapeHtml(m.graduationYear || "—") + "<br>" +
        "<strong>Now:</strong> " + escapeHtml(m.currentAffiliation || "—") + "</p>";
    } else if (m.cohort) {
      meta = '<p class="card-meta"><strong>Cohort:</strong> ' + escapeHtml(m.cohort) + "</p>";
    } else if (m.affiliation) {
      meta = '<p class="card-meta">' + escapeHtml(m.affiliation) + "</p>";
    }
    var tags = (m.interests || []).map(function (t) { return '<span class="tag">' + escapeHtml(t) + "</span>"; }).join("");
    return '<button class="member-card" type="button" data-id="' + escapeHtml(m.id) + '" aria-haspopup="dialog">' +
      '<div class="card-head">' + avatarHtml(m) + "<div>" +
      '<h3 class="card-name">' + escapeHtml(m.name) + "</h3>" +
      '<p class="card-title">' + escapeHtml(m.title || "") + "</p></div></div>" +
      meta + '<div class="card-tags">' + tags + "</div></button>";
  }

  function renderGrid() {
    var list = membersInTab().filter(matchesFilters);
    if (state.activeTab === "alumni") {
      list.sort(function (a, b) { return (b.graduationYear || 0) - (a.graduationYear || 0); });
    }
    els.count.textContent = list.length + (list.length === 1 ? " member" : " members");
    els.grid.innerHTML = list.length
      ? list.map(cardHtml).join("")
      : '<p class="empty">No members match the current filters.</p>';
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
      state.members = data.members || [];
      if (state.categories.length && !state.categories.some(function (c) { return c.id === state.activeTab; })) {
        state.activeTab = state.categories[0].id;
      }
      renderTabs();
      renderTagFilters();
      renderGrid();
    })
    .catch(function (err) {
      els.grid.innerHTML = '<p class="empty">Unable to load member data (' + escapeHtml(err.message) +
        "). If you opened the file directly, please serve the site over HTTP.</p>";
    });
})();

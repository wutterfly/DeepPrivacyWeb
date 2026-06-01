const api = {
  list: () => fetch("/api/analysis/list").then((r) => r.json()),
  summary: (name) =>
    fetch(`/api/analysis/${enc(name)}/summary`).then((r) => {
      if (!r.ok) throw new Error(r.statusText);
      return r.json();
    }),
  meta: (name) =>
    fetch(`/api/analysis/${enc(name)}/meta`).then((r) => {
      if (!r.ok) throw new Error(r.statusText);
      return r.json();
    }),
  result: (name) =>
    fetch(`/api/analysis/${enc(name)}/result`).then((r) => {
      if (!r.ok) throw new Error(r.statusText);
      return r.json();
    }),
  submit: (name, url) =>
    fetch("/api/analysis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, url }),
    }).then((r) => {
      if (!r.ok) throw new Error(r.statusText);
      return r.json();
    }),
  labelUrl: (name) => `/api/analysis/${enc(name)}/label`,
  topicsUrl: (name) => `/api/analysis/${enc(name)}/topics`,
  scopesUrl: (name) => `/api/analysis/${enc(name)}/scopes`,
};

function enc(s) {
  return encodeURIComponent(s);
}
function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ── List ──────────────────────────────────────────────

async function loadList() {
  const el = document.getElementById("analysesList");
  try {
    const { analyses } = await api.list();
    if (!analyses.length) {
      el.innerHTML = '<p class="muted">No analyses yet.</p>';
      return;
    }
    el.innerHTML = analyses
      .map(
        (name) =>
          `<div class="list-item" data-name="${esc(name)}">${esc(name)}</div>`,
      )
      .join("");
  } catch {
    el.innerHTML = '<p class="muted">Failed to load.</p>';
  }
}

document.getElementById("analysesList").addEventListener("click", (e) => {
  const item = e.target.closest(".list-item");
  if (item) loadAnalysis(item.dataset.name);
});

function setActiveItem(name) {
  document
    .querySelectorAll(".list-item")
    .forEach((el) => el.classList.toggle("active", el.dataset.name === name));
}

// ── Detail ────────────────────────────────────────────

let currentName = null;
let policyLoadedFor = null;

async function loadAnalysis(name) {
  setActiveItem(name);
  switchTab("overview");

  // reset the (lazy-loaded) policy tab for the new selection
  currentName = name;
  policyLoadedFor = null;
  document.getElementById("policyContent").innerHTML =
    '<div class="empty-state"><p>Loading…</p></div>';

  const content = document.getElementById("mainContent");
  content.innerHTML = '<div class="empty-state"><p>Loading…</p></div>';
  stopDataFly();
  try {
    const [summary, meta] = await Promise.all([
      api.summary(name),
      api.meta(name).catch(() => ({})),
    ]);
    content.innerHTML = renderAnalysis(name, summary, meta);
    startDataFly([
      ...(summary.data_type?.data_types || []).map((t) => ({
        text: t,
        cat: "data",
      })),
      ...(summary.purpose?.purposes || []).map((t) => ({
        text: t,
        cat: "purpose",
      })),
      ...(summary.third_party?.descriptives || []).map((t) => ({
        text: t,
        cat: "third",
      })),
      ...(summary.third_party?.companies || []).map((t) => ({
        text: t,
        cat: "third",
      })),
    ]);
  } catch (e) {
    content.innerHTML = `<div class="empty-state"><p>Failed to load: ${esc(e.message)}</p></div>`;
  }
}

function bool(v, invertColor = false) {
  if (v === null || v === undefined) return '<span class="bool-null">—</span>';
  const isGood = invertColor ? !v : !!v;
  const cls = isGood ? "bool-yes" : "bool-no";
  return `<span class="${cls}">${v ? "Yes" : "No"}</span>`;
}

function tags(arr, cls = "") {
  return arr.map((t) => `<span class="tag ${cls}">${esc(t)}</span>`).join("");
}

function renderAnalysis(name, s, meta = {}) {
  const p = s.policy;
  const url = meta.url;

  const rights = [
    ["Access", s.user_rights.access],
    ["Rectification", s.user_rights.rectification],
    ["Deletion", s.user_rights.deletion],
    ["Restriction", s.user_rights.restriction],
    ["Data portability", s.user_rights.data_portability],
    ["Object", s.user_rights.object],
    ["Revoke consent", s.user_rights.revoke],
    ["Complain", s.user_rights.complain],
    ["No discrimination", s.user_rights.no_discrimination],
  ];

  return `
    <div class="analysis-layout">
    <div class="analysis-main">
        <div class="analysis-header">
            <div class="header-meta">
                <h2>${esc(name)}</h2>
                ${url ? `<a class="policy-url" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a>` : ""}
                <div class="meta-grid">
                    ${p.date ? `<span class="meta-badge">Updated ${esc(p.date)}</span>` : ""}
                    <span class="meta-badge">${p.total_sentences} sentences</span>
                    <span class="meta-badge">DPO: ${p.data_protection_officer ? "Yes" : "No"}</span>
                    ${p.external_ref > 0 ? `<span class="meta-badge">${p.external_ref} external refs</span>` : ""}
                    <span class="meta-badge">${s.boilerplate.boilerplate_sentences_percentage.toFixed(1)}% boilerplate</span>
                </div>
            </div>
        </div>

        <div class="section-grid">

            <div class="section-card">
                <h3>Data Collected</h3>
                <div class="tags">${tags(s.data_type.data_types)}</div>
            </div>

            <div class="section-card">
                <h3>Purposes</h3>
                <p class="sub-label">First-party</p>
                <div class="tags">${tags(s.purpose.purposes)}</div>
                <p class="sub-label">Third-party</p>
                <div class="tags">${tags(s.purpose.third_party_purposes, "warning")}</div>
            </div>

            <div class="section-card">
                <h3>Processing</h3>
                <div class="stats-row">
                    <div class="stat-item"><span class="label">Profiling</span>${bool(s.processing.profiling, true)}</div>
                    <div class="stat-item"><span class="label">Automated decisions</span>${bool(s.processing.automated_decision, true)}</div>
                    <div class="stat-item"><span class="label">Tracking</span><span class="value">${s.processing.tracking.join(", ") || "None"}</span></div>
                    <div class="stat-item"><span class="label">Data sources</span><span class="value">${s.processing.method_source.join(", ")}</span></div>
                </div>
            </div>

            <div class="section-card">
                <h3>Retention</h3>
                <div class="stats-row">
                    <div class="stat-item"><span class="label">Defined duration</span><span class="value">${s.retention.duration}</span></div>
                    <div class="stat-item"><span class="label">Statutory basis</span><span class="value">${s.retention.statutory}</span></div>
                    <div class="stat-item"><span class="label">Legal basis</span><span class="value">${s.retention.legal_basis}</span></div>
                    <div class="stat-item"><span class="label">Necessity basis</span><span class="value">${s.retention.necessity}</span></div>
                    <div class="stat-item"><span class="label">Countries</span><span class="value">${s.retention.countries.join(", ") || "Not specified"}</span></div>
                </div>
            </div>

            <div class="section-card">
                <h3>Sharing &amp; Selling</h3>
                <p class="sub-label">Shared data types</p>
                <div class="tags" style="margin-bottom:10px">${tags(s.sharing.sharing_types, "warning")}</div>
                <div class="stats-row">
                    <div class="stat-item"><span class="label">Data sold</span>${bool(s.selling.selling_not_merger_acquisition, true)}</div>
                    <div class="stat-item"><span class="label">Merger/acquisition transfer</span>${bool(s.selling.merger_acquisition, true)}</div>
                </div>
                ${
                  s.selling.data_types.length
                    ? `
                <p class="sub-label">Sold/transferred types</p>
                <div class="tags">${tags(s.selling.data_types, "danger")}</div>`
                    : ""
                }
            </div>

            <div class="section-card">
                <h3>Security</h3>
                <div class="stats-row">
                    <div class="stat-item"><span class="label">Transmission</span>${bool(s.security_privacy.transmission)}</div>
                    <div class="stat-item"><span class="label">Physical</span>${bool(s.security_privacy.physical)}</div>
                    <div class="stat-item"><span class="label">Organizational</span>${bool(s.security_privacy.organizational)}</div>
                    ${
                      s.security_privacy.technical_privacy.length
                        ? `
                    <div class="stat-item"><span class="label">Privacy techniques</span><span class="value">${esc(s.security_privacy.technical_privacy.join(", "))}</span></div>`
                        : ""
                    }
                </div>
            </div>

            <div class="section-card">
                <h3>User Rights</h3>
                <div class="rights-grid">
                    ${rights
                      .map(
                        ([label, val]) => `
                    <div class="right-item">
                        <span class="right-dot ${val ? "yes" : "no"}"></span>
                        <span>${esc(label)}</span>
                    </div>`,
                      )
                      .join("")}
                </div>
            </div>

            <div class="section-card">
                <h3>Legal Basis</h3>
                <div class="stats-row">
                    <div class="stat-item"><span class="label">Consent</span><span class="value">${s.legal_basis.consent}</span></div>
                    <div class="stat-item"><span class="label">Contract</span><span class="value">${s.legal_basis.contract}</span></div>
                    <div class="stat-item"><span class="label">Legal obligation</span><span class="value">${s.legal_basis.legal_obligation}</span></div>
                    <div class="stat-item"><span class="label">Legitimate interest</span><span class="value">${s.legal_basis.legitimate_interest}</span></div>
                </div>
            </div>

            <div class="section-card">
                <h3>Audience</h3>
                <div class="stats-row" style="margin-bottom:10px">
                    <div class="stat-item"><span class="label">Children mentioned</span>${bool(s.audience.children)}</div>
                    <div class="stat-item"><span class="label">Children's data processed</span>${bool(s.audience.children_processing, true)}</div>
                </div>
                ${
                  s.audience.audience_countries.length
                    ? `
                <p class="sub-label">Audience countries</p>
                <div class="tags">${tags(s.audience.audience_countries)}</div>`
                    : ""
                }
            </div>

            <div class="section-card">
                <h3>Third Parties</h3>
                <div class="stats-row" style="margin-bottom:10px">
                    <div class="stat-item"><span class="label">Sentences</span><span class="value">${s.third_party.third_party_sentences}</span></div>
                </div>
                <div class="tags">
                    ${tags(s.third_party.descriptives, "warning")}
                    ${tags(s.third_party.companies)}
                </div>
            </div>

            <div class="section-card">
                <h3>Contact</h3>
                <div class="stats-row">
                    <div class="stat-item"><span class="label">Email</span>${bool(s.contact.email)}</div>
                    <div class="stat-item"><span class="label">Phone</span>${bool(s.contact.phone)}</div>
                    <div class="stat-item"><span class="label">Website</span>${bool(s.contact.website)}</div>
                    <div class="stat-item"><span class="label">Address</span>${bool(s.contact.address)}</div>
                </div>
            </div>

        </div>

        <div class="viz-grid">
            <div class="viz-card">
                <h3>Topic Map</h3>
                <img class="zoomable" src="${api.topicsUrl(name)}" alt="Topic map" loading="lazy">
            </div>
            <div class="viz-card">
                <h3>Context Map</h3>
                <img class="zoomable" src="${api.scopesUrl(name)}" alt="Context map" loading="lazy">
            </div>
        </div>
    </div>

    <aside class="label-panel">
        <img class="zoomable" src="${api.labelUrl(name)}" alt="Privacy label">
    </aside>
    </div>`;
}

// ── Form ──────────────────────────────────────────────

document
  .getElementById("analysisForm")
  .addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("nameInput").value.trim();
    const url = document.getElementById("urlInput").value.trim();
    const btn = document.getElementById("submitBtn");
    const status = document.getElementById("formStatus");

    btn.disabled = true;
    status.className = "form-status loading";
    status.textContent = "Analyzing… this may take some time.";
    status.classList.remove("hidden");

    try {
      await api.submit(name, url);
      status.className = "form-status success";
      status.textContent = "Analysis complete!";
      e.target.reset();
      await loadList();
      loadAnalysis(name);
    } catch (err) {
      status.className = "form-status error";
      status.textContent = `Error: ${esc(err.message)}`;
      btn.disabled = false;
    }
  });

// ── Tabs ──────────────────────────────────────────────

function switchTab(name) {
  document
    .querySelectorAll(".tab")
    .forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
  document
    .querySelectorAll(".tab-panel")
    .forEach((p) => p.classList.toggle("active", p.dataset.panel === name));

  // lazy-load the policy view the first time it's opened for an analysis
  if (name === "policy" && currentName && policyLoadedFor !== currentName) {
    loadPolicy(currentName);
  }
}

async function loadPolicy(name) {
  policyLoadedFor = name;
  const el = document.getElementById("policyContent");
  el.innerHTML = '<div class="empty-state"><p>Loading…</p></div>';
  try {
    const result = await api.result(name);
    if (policyLoadedFor === name) el.innerHTML = renderPolicy(result);
  } catch (e) {
    policyLoadedFor = null;
    el.innerHTML = `<div class="empty-state"><p>Failed to load: ${esc(e.message)}</p></div>`;
  }
}

function renderPolicy(result) {
  const sentences = result.analyzed || [];
  if (!sentences.length) {
    return '<div class="empty-state"><p>No sentences found.</p></div>';
  }

  const rows = sentences
    .map((s) => {
      const type = s.structure?.type;

      // render headers as section headings
      if (type === "header") {
        const level = Math.min(s.structure?.level || 2, 4);
        return `<h${level + 1} class="policy-heading">${esc(s.text)}</h${level + 1}>`;
      }

      // context chips (skip the noisy "Other" filler)
      const contexts = (s.contexts || [])
        .filter((c) => c !== "Other")
        .map((c) => `<span class="ctx-chip">${esc(c)}</span>`)
        .join("");

      // topic groups with their content + attributes
      const topics = (s.topics || [])
        .filter((t) => t.topic !== "Other" || (t.contents && t.contents.length))
        .map((t) => {
          const contents = (t.contents || [])
            .map((c) => {
              const attrs = (c.attributes || []).length
                ? ` <span class="attr">${c.attributes.map(esc).join(", ")}</span>`
                : "";
              return `<span class="content-chip">${esc(c.content)}${attrs}</span>`;
            })
            .join("");
          return `<div class="topic-group">
                    <span class="topic-chip topic-${esc(t.topic.replace(/[^a-zA-Z]/g, ""))}">${esc(t.topic)}</span>
                    ${contents}
                </div>`;
        })
        .join("");

      const labels =
        contexts || topics
          ? `<div class="sentence-labels">
                   ${contexts ? `<div class="ctx-row">${contexts}</div>` : ""}
                   ${topics}
               </div>`
          : '<div class="sentence-labels muted-labels">No labels</div>';

      return `<div class="sentence-row ${type === "list" ? "is-list" : ""}">
            <p class="sentence-text">${esc(s.text)}</p>
            ${labels}
        </div>`;
    })
    .join("");

  return `<div class="policy-view">${rows}</div>`;
}

document.querySelector(".tabs").addEventListener("click", (e) => {
  const tab = e.target.closest(".tab");
  if (tab) switchTab(tab.dataset.tab);
});

// ── Overview logo selection ───────────────────────────

const overviewLogo = document.getElementById("overviewLogo");

document.getElementById("logoPicker").addEventListener("click", (e) => {
  const option = e.target.closest(".logo-option");
  if (!option) return;

  overviewLogo.src = option.dataset.logo;
  document
    .querySelectorAll(".logo-option")
    .forEach((o) => o.classList.toggle("active", o === option));
});

// ── Data-type fly-out animation ───────────────────────

let dataFlyTimer = null;

function stopDataFly() {
  if (dataFlyTimer) {
    clearInterval(dataFlyTimer);
    dataFlyTimer = null;
  }
  const overlay = document.getElementById("dataFly");
  if (overlay) overlay.innerHTML = "";
}

function startDataFly(types) {
  stopDataFly();
  if (!types || !types.length) return;

  const overlay = document.getElementById("dataFly");
  if (!overlay) return;

  const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
  let spawnIndex = 0;

  const spawn = () => {
    // skip work while the overview tab is hidden (offsetParent is null)
    if (!overlay.offsetParent) return;

    const item = types[Math.floor(Math.random() * types.length)];
    // golden-angle stepping spreads successive items evenly around the circle
    const angle = spawnIndex++ * GOLDEN_ANGLE + (Math.random() - 0.5) * 0.4;
    const dist = 280 + Math.random() * 320;
    const dur = 3.2 + Math.random() * 2.0;

    const p = document.createElement("span");
    p.className = `fly-particle fly-${item.cat}`;
    p.textContent = item.text;
    p.style.setProperty("--tx", `${Math.cos(angle) * dist}px`);
    p.style.setProperty("--ty", `${Math.sin(angle) * dist}px`);
    p.style.setProperty("--dur", `${dur}s`);
    p.addEventListener("animationend", () => p.remove());
    overlay.appendChild(p);
  };

  dataFlyTimer = setInterval(spawn, 420);
}

// ── Lightbox / zoom ───────────────────────────────────

const lightbox = document.getElementById("lightbox");
const lightboxImg = document.getElementById("lightboxImg");
const lb = { scale: 1, x: 0, y: 0, dragging: false, sx: 0, sy: 0 };

function lbApply() {
  lightboxImg.style.transform = `translate(${lb.x}px, ${lb.y}px) scale(${lb.scale})`;
}

function lbReset() {
  lb.scale = 1;
  lb.x = 0;
  lb.y = 0;
  lbApply();
}

function openLightbox(src) {
  lightboxImg.src = src;
  lbReset();
  lightbox.classList.remove("hidden");
}

function closeLightbox() {
  lightbox.classList.add("hidden");
  lightboxImg.src = "";
}

function lbZoom(factor, cx, cy) {
  const next = Math.min(8, Math.max(1, lb.scale * factor));
  if (cx !== undefined && next !== lb.scale) {
    // zoom toward the cursor position
    const rect = lightboxImg.getBoundingClientRect();
    const ox = cx - (rect.left + rect.width / 2);
    const oy = cy - (rect.top + rect.height / 2);
    const ratio = next / lb.scale - 1;
    lb.x -= ox * ratio;
    lb.y -= oy * ratio;
  }
  lb.scale = next;
  if (lb.scale === 1) {
    lb.x = 0;
    lb.y = 0;
  }
  lbApply();
}

// open on image click
document.getElementById("mainContent").addEventListener("click", (e) => {
  const img = e.target.closest("img.zoomable");
  if (img) openLightbox(img.src);
});

// toolbar buttons
lightbox.querySelector(".lightbox-toolbar").addEventListener("click", (e) => {
  const action = e.target.dataset.zoom;
  if (action === "in") lbZoom(1.3);
  else if (action === "out") lbZoom(1 / 1.3);
  else if (action === "reset") lbReset();
  else if (action === "close") closeLightbox();
});

// click backdrop to close
lightbox.addEventListener("click", (e) => {
  if (e.target === lightbox) closeLightbox();
});

// scroll to zoom
lightbox.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    lbZoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY);
  },
  { passive: false },
);

// drag to pan
lightboxImg.addEventListener("mousedown", (e) => {
  if (lb.scale === 1) return;
  e.preventDefault();
  lb.dragging = true;
  lb.sx = e.clientX - lb.x;
  lb.sy = e.clientY - lb.y;
  lightboxImg.classList.add("grabbing");
});
window.addEventListener("mousemove", (e) => {
  if (!lb.dragging) return;
  lb.x = e.clientX - lb.sx;
  lb.y = e.clientY - lb.sy;
  lbApply();
});
window.addEventListener("mouseup", () => {
  lb.dragging = false;
  lightboxImg.classList.remove("grabbing");
});

// keyboard
window.addEventListener("keydown", (e) => {
  if (lightbox.classList.contains("hidden")) return;
  if (e.key === "Escape") closeLightbox();
  else if (e.key === "+" || e.key === "=") lbZoom(1.3);
  else if (e.key === "-") lbZoom(1 / 1.3);
  else if (e.key === "0") lbReset();
});

// ── Init ──────────────────────────────────────────────

loadList();

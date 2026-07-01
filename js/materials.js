/* ============================================================
   Solid Xpress Academy — Training Material Upload Module
   Adds: upload, library, preview/learning view, assignment,
   completion tracking, AI quiz generation from a material, and
   management dashboard/report widgets. Purely additive — the
   course, quiz, leaderboard, badge, reward and certificate
   modules are untouched except for a few small, marked hooks.

   Storage note: there is no backend in this build, so uploaded
   file blobs live in IndexedDB (see js/filestore.js) and their
   metadata lives in the same localStorage "database" as
   everything else (see js/store.js). Swap both for Supabase
   Storage / Postgres in production without touching these pages.
   ============================================================ */
window.SXA = window.SXA || {};

(function () {
  const S = SXA.store;
  const esc = SXA.esc;
  const go = (h) => (location.hash = h);

  /* =========================================================
     Constants & small helpers
     ========================================================= */
  const EXT_TYPE = {
    pdf: "pdf",
    ppt: "ppt", pptx: "ppt",
    doc: "doc", docx: "doc",
    xls: "xls", xlsx: "xls", csv: "xls",
    jpg: "image", jpeg: "image", png: "image", webp: "image",
    mp4: "video", mov: "video", webm: "video",
  };
  const TYPE_LABEL = { pdf: "PDF", ppt: "Slides (PPT)", doc: "Document (Word)", xls: "Spreadsheet (Excel)", image: "Image", video: "Video", video_link: "External Video" };
  const TYPE_ICON = { pdf: "📕", ppt: "📊", doc: "📄", xls: "📈", image: "🖼️", video: "🎬", video_link: "🔗" };
  const ACCEPT = ".pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.csv,.jpg,.jpeg,.png,.webp,.mp4,.mov,.webm";
  const DIFF = ["beginner", "intermediate", "advanced", "expert"];
  const diffColor = (d) => ({ beginner: "green", intermediate: "blue", advanced: "amber", expert: "rose" }[d] || "gray");

  function ext(name) { const m = /\.([a-z0-9]+)$/i.exec(name || ""); return m ? m[1].toLowerCase() : ""; }
  function typeFromExt(e) { return EXT_TYPE[e] || null; }
  function humanSize(bytes) {
    if (!bytes) return "—";
    const u = ["B", "KB", "MB", "GB"]; let i = 0, n = bytes;
    while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
    return n.toFixed(n < 10 && i > 0 ? 1 : 0) + " " + u[i];
  }
  function sizeLimitMB(type) { return (S.getSettings().fileSizeLimits || {})[type] || 50; }

  // Best-effort embeddable URL for external video links (YouTube / Vimeo / Loom / Google Drive).
  function parseExternalEmbed(url) {
    if (!url) return null;
    try {
      let m;
      if ((m = /youtu\.be\/([\w-]+)/.exec(url)) || (m = /youtube\.com\/watch\?v=([\w-]+)/.exec(url)) || (m = /youtube\.com\/embed\/([\w-]+)/.exec(url)))
        return { provider: "YouTube", src: `https://www.youtube.com/embed/${m[1]}` };
      if ((m = /vimeo\.com\/(\d+)/.exec(url)))
        return { provider: "Vimeo", src: `https://player.vimeo.com/video/${m[1]}` };
      if ((m = /loom\.com\/share\/([\w-]+)/.exec(url)))
        return { provider: "Loom", src: `https://www.loom.com/embed/${m[1]}` };
      if ((m = /drive\.google\.com\/file\/d\/([\w-]+)/.exec(url)))
        return { provider: "Google Drive", src: `https://drive.google.com/file/d/${m[1]}/preview` };
    } catch (e) { /* ignore malformed url */ }
    return { provider: "External link", src: null };
  }

  /* ---- permissions ---- */
  function canUpload(u) { return ["super_admin", "trainer", "dept_manager"].includes(u.role); }
  function canManage(u, m) {
    if (!m) return false;
    if (u.role === "super_admin") return true;
    if (u.role === "trainer") return m.uploaded_by === u.id;
    if (u.role === "dept_manager") return m.uploaded_by === u.id || m.department_id === u.dept;
    return false;
  }
  function canAssign(u, m) {
    if (u.role === "super_admin" || u.role === "trainer") return true;
    if (u.role === "dept_manager") return m.department_id === u.dept || m.department_id === "all";
    return false;
  }
  function isMgmtRole(u) { return ["super_admin", "trainer", "dept_manager"].includes(u.role); }

  /* ---- visibility: which materials can a staff member see/open ---- */
  function visibleToStaff(m, u) {
    if (m.status !== "Published") return false;
    if (m.department_id === "all" || m.department_id === u.dept) return true;
    return !!progressRow(m.id, u.id); // explicitly assigned even outside their dept
  }

  /* =========================================================
     Progress helpers
     ========================================================= */
  function progressRow(materialId, userId) {
    return S.all("material_progress").find((p) => p.materialId === materialId && p.userId === userId) || null;
  }
  function ensureProgress(materialId, userId, extra) {
    let p = progressRow(materialId, userId);
    if (p) return p;
    p = Object.assign({
      id: S.uid("mp"), materialId, userId, status: "Not started",
      openedAt: null, lastViewedAt: null, completedAt: null,
      videoWatchPct: 0, documentOpened: false, quizAttemptId: null,
      dueDate: null, isRequired: true, quizRequired: false, certificateEnabled: false,
      rewardPoints: 0, overdueNotified: false, isOverdue: false,
      createdAt: S.now(), updatedAt: S.now(),
    }, extra || {});
    S.insert("material_progress", p);
    return p;
  }
  function saveProgress(p, patch) { Object.assign(p, patch, { updatedAt: S.now() }); S.save(); return p; }

  function openMaterial(m, u) {
    const p = ensureProgress(m.id, u.id);
    if (!p.openedAt) { saveProgress(p, { openedAt: S.now(), status: p.status === "Not started" ? "In progress" : p.status }); }
    saveProgress(p, { lastViewedAt: S.now() });
    return p;
  }

  function markDocViewed(m, u) {
    const p = ensureProgress(m.id, u.id);
    saveProgress(p, { documentOpened: true, lastViewedAt: S.now(), status: p.status === "Not started" || p.status === "In progress" ? "Viewed" : p.status });
    maybeAutoComplete(m, u, p);
  }

  function updateVideoProgress(m, u, pct) {
    const p = ensureProgress(m.id, u.id);
    const best = Math.max(p.videoWatchPct || 0, pct);
    const patch = { videoWatchPct: best, lastViewedAt: S.now() };
    if (best >= 80 && (p.status === "Not started" || p.status === "In progress")) patch.status = "Viewed";
    saveProgress(p, patch);
    if (best >= 80) maybeAutoComplete(m, u, p);
    return p;
  }

  function eligibleForCompletion(m, p) {
    if (m.material_type === "video") return (p.videoWatchPct || 0) >= 80;
    return !!p.documentOpened;
  }

  function maybeAutoComplete(m, u, p) {
    if (!eligibleForCompletion(m, p)) return;
    if (!m.require_completion_confirmation) completeMaterial(m, u);
  }

  function completeMaterial(m, u) {
    const p = ensureProgress(m.id, u.id);
    if (!eligibleForCompletion(m, p)) { SXA.toast(m.material_type === "video" ? "Watch at least 80% of the video first." : "Open the material first.", "err"); return p; }
    if (["Completed", "Passed", "Quiz pending"].includes(p.status)) return p;
    const needsQuiz = m.require_quiz_after_viewing;
    saveProgress(p, { status: needsQuiz ? "Quiz pending" : "Completed", completedAt: needsQuiz ? p.completedAt : S.now() });
    if (!needsQuiz) awardCompletion(m, u, p, 100);
    S.notify(m.uploaded_by, "Material completed", `${S.userName(u.id)} completed "${m.title}".`, "info");
    return p;
  }

  function awardCompletion(m, u, p, score) {
    if (p.rewardPoints) S.addPoints(u.id, p.rewardPoints, "Training material: " + m.title);
    if (p.certificateEnabled && !S.all("certificates").some((c) => c.userId === u.id && c.courseId === m.id)) {
      S.insert("certificates", {
        id: S.uid("cert"), certNo: "SXA-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
        userId: u.id, courseId: m.id, courseTitle: m.title, dept: u.dept, score,
        issuedAt: S.now(), authorizedBy: "Solid Xpress Academy Management",
      });
      S.notify(u.id, "Certificate ready", `Your certificate for "${m.title}" is ready.`, "cert");
    }
    SXA.checkBadges && SXA.checkBadges(u.id);
  }

  // Called by pages.js quiz() finish() when the quiz belongs to a material rather than a course.
  function onQuizFinished(materialId, userId, score, passed) {
    const m = S.get("training_materials", materialId);
    const u = S.get("users", userId);
    const p = ensureProgress(materialId, userId);
    saveProgress(p, { status: passed ? "Passed" : "Failed", completedAt: passed ? S.now() : p.completedAt });
    if (passed) awardCompletion(m, u, p, score);
  }

  function recomputeOverdue(p) {
    if (!p.dueDate) return p.isOverdue;
    const overdue = new Date(p.dueDate) < new Date() && !["Completed", "Passed"].includes(p.status);
    if (overdue !== p.isOverdue) {
      p.isOverdue = overdue; p.updatedAt = S.now(); S.save();
      if (overdue && !p.overdueNotified) {
        p.overdueNotified = true; S.save();
        S.notify(p.userId, "Retraining required", `Your training "${(S.get("training_materials", p.materialId) || {}).title}" is overdue.`, "info");
      }
    }
    return overdue;
  }
  function displayStatus(p) { recomputeOverdue(p); return p.isOverdue ? "Overdue" : p.status; }

  /* =========================================================
     Upload form (shared by create + edit)
     ========================================================= */
  function materialFormBody(m, prefCourse) {
    const cats = S.all("categories"), depts = S.all("departments"), courses = S.all("courses");
    return `
      <label class="field">Material title</label><input class="input mb" id="mfTitle" value="${esc(m ? m.title : "")}">
      <label class="field">Description</label><textarea class="input mb" id="mfDesc" placeholder="What will staff learn from this material?">${esc(m ? m.description : "")}</textarea>
      <div class="row">
        <div class="grow"><label class="field">Training category</label><select class="input" id="mfCat">
          ${cats.map((c) => `<option value="${c.id}" ${m && m.category === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></div>
        <div class="grow"><label class="field">Department</label><select class="input" id="mfDept">
          <option value="all" ${m && m.department_id === "all" ? "selected" : ""}>All departments</option>
          ${depts.map((d) => `<option value="${d.id}" ${m && m.department_id === d.id ? "selected" : ""}>${esc(d.name)}</option>`).join("")}</select></div>
      </div>
      <div class="row mt">
        <div class="grow"><label class="field">Attach to course (optional)</label><select class="input" id="mfCourse">
          <option value="">— none —</option>
          ${courses.map((c) => `<option value="${c.id}" ${(m && m.course_id === c.id) || (!m && prefCourse === c.id) ? "selected" : ""}>${esc(c.title)}</option>`).join("")}</select></div>
        <div class="grow"><label class="field">Difficulty level</label><select class="input" id="mfDiff">
          ${DIFF.map((d) => `<option ${m && m.difficulty_level === d ? "selected" : ""}>${d}</option>`).join("")}</select></div>
      </div>
      <div class="row mt">
        <div class="grow"><label class="field">Estimated learning time (min)</label><input class="input" id="mfMin" type="number" value="${m ? m.estimated_learning_time : 15}"></div>
        <div class="grow"><label class="field">Status</label><select class="input" id="mfStatus">
          ${["Draft", "Published", "Archived"].map((s) => `<option ${m && m.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></div>
      </div>

      <div class="explain mt">
        <b>📎 Option A — Upload a file</b>
        <input class="input mt" id="mfFile" type="file" accept="${ACCEPT}">
        <div class="muted tiny mt" id="mfFileInfo">${m && m.file_name ? `Current file: ${esc(m.file_name)} (${humanSize(m.file_size)})` : "PDF/Word/Excel ≤50MB · PPT ≤100MB · Image ≤10MB · Video ≤500MB"}</div>
        <div class="bar mt hide" id="mfProgWrap"><span id="mfProg" style="width:0%"></span></div>
      </div>
      <div class="explain mt">
        <b>🔗 Option B — External video link</b>
        <input class="input mt" id="mfExtUrl" placeholder="YouTube, Vimeo, Loom or Google Drive link" value="${esc(m && m.external_url ? m.external_url : "")}">
        <div class="muted tiny mt">Use one of the two options above. If both are provided, the uploaded file takes priority.</div>
      </div>

      <div class="row mt wrap" style="gap:18px">
        <label class="field" style="margin:0"><input type="checkbox" id="mfDownload" ${!m || m.allow_download ? "checked" : ""}> Allow download</label>
        <label class="field" style="margin:0"><input type="checkbox" id="mfConfirm" ${m && m.require_completion_confirmation ? "checked" : ""}> Require completion confirmation</label>
        <label class="field" style="margin:0"><input type="checkbox" id="mfQuiz" ${m && m.require_quiz_after_viewing ? "checked" : ""}> Require quiz after viewing</label>
      </div>
      <div id="mfPassWrap" class="${m && m.require_quiz_after_viewing ? "" : "hide"} mt">
        <label class="field">Passing score (%)</label><input class="input" id="mfPass" type="number" value="${m ? m.passing_score || 70 : 70}">
      </div>`;
  }

  function wireMaterialForm(root, m) {
    let chosenFile = null, detectedType = m ? m.material_type : null;
    const fileInput = root.querySelector("#mfFile");
    const fileInfo = root.querySelector("#mfFileInfo");
    fileInput.addEventListener("change", () => {
      const f = fileInput.files[0];
      if (!f) return;
      const e = ext(f.name), t = typeFromExt(e);
      if (!t) { SXA.toast("Unsupported file type: ." + e, "err"); fileInput.value = ""; return; }
      const limitMB = sizeLimitMB(t);
      if (f.size > limitMB * 1024 * 1024) { SXA.toast(`File too large — limit for ${TYPE_LABEL[t]} is ${limitMB}MB`, "err"); fileInput.value = ""; return; }
      chosenFile = f; detectedType = t;
      fileInfo.textContent = `${TYPE_ICON[t]} ${f.name} (${humanSize(f.size)}) — detected type: ${TYPE_LABEL[t]}`;
    });
    root.querySelector("#mfQuiz").addEventListener("change", (e) => root.querySelector("#mfPassWrap").classList.toggle("hide", !e.target.checked));

    return {
      getChosenFile: () => chosenFile,
      getDetectedType: () => detectedType,
    };
  }

  async function saveMaterialForm(root, m, formState, currentUser, prefCourse) {
    const title = root.querySelector("#mfTitle").value.trim();
    if (!title) return SXA.toast("Title is required", "err");
    const extUrl = root.querySelector("#mfExtUrl").value.trim();
    const file = formState.getChosenFile();
    if (!file && !extUrl && !(m && (m.file_name || m.external_url))) return SXA.toast("Upload a file or provide an external video link", "err");

    const data = {
      title, description: root.querySelector("#mfDesc").value.trim(),
      category: root.querySelector("#mfCat").value, department_id: root.querySelector("#mfDept").value,
      course_id: root.querySelector("#mfCourse").value || null,
      difficulty_level: root.querySelector("#mfDiff").value,
      estimated_learning_time: +root.querySelector("#mfMin").value || 15,
      status: root.querySelector("#mfStatus").value,
      allow_download: root.querySelector("#mfDownload").checked,
      require_completion_confirmation: root.querySelector("#mfConfirm").checked,
      require_quiz_after_viewing: root.querySelector("#mfQuiz").checked,
      passing_score: +root.querySelector("#mfPass").value || 70,
      updated_at: S.now(),
    };

    const id = m ? m.id : S.uid("mt");
    if (file) {
      const progWrap = root.querySelector("#mfProgWrap"), prog = root.querySelector("#mfProg");
      progWrap.classList.remove("hide");
      let pct = 0;
      const anim = setInterval(() => { pct = Math.min(90, pct + 12); prog.style.width = pct + "%"; }, 90);
      try {
        await SXA.filestore.put(id, file);
      } catch (e) {
        clearInterval(anim); progWrap.classList.add("hide");
        return SXA.toast("Upload failed: " + e.message, "err");
      }
      clearInterval(anim); prog.style.width = "100%";
      Object.assign(data, {
        material_type: formState.getDetectedType(), file_name: file.name, file_size: file.size,
        file_mime_type: file.type, external_url: null,
      });
      if (formState.getDetectedType() === "video") readVideoDuration(file, id);
    } else if (extUrl) {
      Object.assign(data, { material_type: "video_link", external_url: extUrl, file_name: null, file_size: null, file_mime_type: null, duration_seconds: null });
    }

    if (m) {
      S.update("training_materials", id, data);
      S.audit(currentUser.id, "material_edit", title);
      SXA.toast("Material updated", "ok");
    } else {
      S.insert("training_materials", Object.assign({ id, uploaded_by: currentUser.id, created_at: S.now() }, data));
      S.audit(currentUser.id, "material_upload", title);
      SXA.toast("Material uploaded", "ok");
    }
    go("#/material/" + id);
    SXA.render();
  }

  function readVideoDuration(file, materialId) {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      S.update("training_materials", materialId, { duration_seconds: Math.round(v.duration) || null });
      URL.revokeObjectURL(url);
    };
    v.src = url;
  }

  SXA.pages["upload-material"] = function (params) {
    const u = S.currentUser();
    if (!canUpload(u)) return { title: "Not allowed", html: `<div class="empty">Your role cannot upload training materials.</div>` };
    const m = params.query.id ? S.get("training_materials", params.query.id) : null;
    if (m && !canManage(u, m)) return { title: "Not allowed", html: `<div class="empty">You can only edit materials you uploaded (or your department's).</div>` };
    const prefCourse = params.query.course || "";

    const html = `<div class="card" style="max-width:720px;margin:0 auto">${materialFormBody(m, prefCourse)}
      <div class="row mt" style="justify-content:flex-end;gap:10px">
        <a class="btn ghost" href="#/materials">Cancel</a>
        <button class="btn" id="mfSave">${m ? "Save changes" : "Upload & Publish info"}</button>
      </div></div>`;

    function mount() {
      const root = document.querySelector(".content");
      const formState = wireMaterialForm(root, m);
      root.querySelector("#mfSave").addEventListener("click", () => saveMaterialForm(root, m, formState, u, prefCourse));
    }
    return { title: m ? "Edit Training Material" : "Upload Training Material", subtitle: "Slides, SOP files, videos & links", html, mount };
  };

  /* =========================================================
     Material Library (management)
     ========================================================= */
  SXA.pages.materials = function () {
    const u = S.currentUser();
    if (!isMgmtRole(u)) return { title: "Not allowed", html: `<div class="empty">Staff should use "My Materials".</div>` };
    let list = S.all("training_materials");
    if (u.role === "dept_manager") list = list.filter((m) => m.department_id === u.dept || m.department_id === "all" || m.uploaded_by === u.id);

    const depts = S.all("departments"), cats = S.all("categories");
    const uploaders = [...new Set(S.all("training_materials").map((m) => m.uploaded_by))].map((id) => S.get("users", id)).filter(Boolean);

    const html = `
      <div class="row between center wrap mb" style="gap:10px">
        <div class="row wrap center" style="gap:8px">
          <input class="input" id="matSearch" placeholder="🔎 Search title, keyword, department, course…" style="width:260px">
          <select class="input" id="matDept"><option value="">All departments</option>${depts.map((d) => `<option value="${d.id}">${esc(d.name)}</option>`).join("")}</select>
          <select class="input" id="matCat"><option value="">All categories</option>${cats.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select>
          <select class="input" id="matType"><option value="">All types</option>${Object.entries(TYPE_LABEL).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
          <select class="input" id="matStatus"><option value="">All status</option>${["Draft", "Published", "Archived"].map((s) => `<option>${s}</option>`).join("")}</select>
          <select class="input" id="matUploader"><option value="">Uploaded by anyone</option>${uploaders.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join("")}</select>
          <input class="input" id="matDate" type="date" title="Uploaded on/after">
        </div>
        <a class="btn" href="#/upload-material">➕ Upload Material</a>
      </div>
      <div class="card pad-0"><table class="tbl"><thead><tr>
        <th>Title</th><th>Type</th><th>Category</th><th>Dept</th><th>Uploaded by</th><th>Date</th><th>Status</th><th>Assigned</th><th>Completed</th><th>%</th><th></th>
      </tr></thead><tbody id="matBody"></tbody></table></div>`;

    function rowsHtml(rows) {
      if (!rows.length) return `<tr><td colspan="11" class="empty">No materials match your filters.</td></tr>`;
      return rows.map((m) => {
        const assigned = S.all("material_progress").filter((p) => p.materialId === m.id);
        const completed = assigned.filter((p) => ["Completed", "Passed"].includes(p.status));
        const pct = assigned.length ? Math.round(completed.length / assigned.length * 100) : 0;
        return `<tr>
          <td><a href="#/material/${m.id}"><b>${TYPE_ICON[m.material_type] || "📁"} ${esc(m.title)}</b></a></td>
          <td class="small">${TYPE_LABEL[m.material_type] || m.material_type}</td>
          <td class="muted small">${esc(S.category(m.category).name)}</td>
          <td class="muted small">${esc(S.dept(m.department_id).name || "All")}</td>
          <td class="muted small">${esc(S.userName(m.uploaded_by))}</td>
          <td class="muted small">${SXA.fmtDate(m.created_at)}</td>
          <td>${SXA.statusPill(m.status)}</td>
          <td>${assigned.length}</td><td>${completed.length}</td><td class="b">${pct}%</td>
          <td class="nowrap">
            <button class="btn ghost sm" data-view="${m.id}">View</button>
            ${canManage(u, m) ? `<button class="btn ghost sm" data-edit="${m.id}">Edit</button>` : ""}
            ${canAssign(u, m) ? `<button class="btn ghost sm" data-assign="${m.id}">Assign</button>` : ""}
            ${canManage(u, m) ? `<button class="btn ghost sm" data-archive="${m.id}">Archive</button><button class="btn danger sm" data-del="${m.id}">Delete</button>` : ""}
          </td></tr>`;
      }).join("");
    }

    function applyFilters() {
      const q = document.getElementById("matSearch").value.toLowerCase();
      const dept = document.getElementById("matDept").value, cat = document.getElementById("matCat").value;
      const type = document.getElementById("matType").value, status = document.getElementById("matStatus").value;
      const uploader = document.getElementById("matUploader").value, dateAfter = document.getElementById("matDate").value;
      const filtered = list.filter((m) => {
        const course = m.course_id ? S.get("courses", m.course_id) : null;
        const hay = (m.title + " " + (m.description || "") + " " + S.dept(m.department_id).name + " " + (course ? course.title : "")).toLowerCase();
        if (q && !hay.includes(q)) return false;
        if (dept && m.department_id !== dept) return false;
        if (cat && m.category !== cat) return false;
        if (type && m.material_type !== type) return false;
        if (status && m.status !== status) return false;
        if (uploader && m.uploaded_by !== uploader) return false;
        if (dateAfter && m.created_at < dateAfter) return false;
        return true;
      });
      document.getElementById("matBody").innerHTML = rowsHtml(filtered);
      wireRowActions();
    }

    function wireRowActions() {
      document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => go("#/material/" + b.dataset.view)));
      document.querySelectorAll("[data-edit]").forEach((b) => b.addEventListener("click", () => go("#/upload-material?id=" + b.dataset.edit)));
      document.querySelectorAll("[data-assign]").forEach((b) => b.addEventListener("click", () => go("#/assign-material/" + b.dataset.assign)));
      document.querySelectorAll("[data-archive]").forEach((b) => b.addEventListener("click", () => {
        if (!confirm("Archive this material? Staff will no longer see it as active.")) return;
        S.update("training_materials", b.dataset.archive, { status: "Archived" });
        S.audit(u.id, "material_archive", b.dataset.archive);
        SXA.toast("Archived", "info"); SXA.render();
      }));
      document.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", () => {
        if (!confirm("Permanently delete this material and all its progress records?")) return;
        const id = b.dataset.del;
        S.all("material_progress").filter((p) => p.materialId === id).forEach((p) => S.remove("material_progress", p.id));
        S.all("material_assignments").filter((a) => a.materialId === id).forEach((a) => S.remove("material_assignments", a.id));
        S.all("material_comments").filter((c) => c.materialId === id).forEach((c) => S.remove("material_comments", c.id));
        SXA.filestore.remove(id);
        S.remove("training_materials", id);
        S.audit(u.id, "material_delete", id);
        SXA.toast("Deleted", "info"); SXA.render();
      }));
    }

    function mount() {
      applyFilters();
      ["matSearch", "matDept", "matCat", "matType", "matStatus", "matUploader", "matDate"].forEach((id) =>
        document.getElementById(id).addEventListener("input", applyFilters));
    }
    return { title: "Material Library", subtitle: "Manage uploaded training materials", html, mount };
  };

  /* =========================================================
     Material Detail / Preview / Learning view
     ========================================================= */
  SXA.pages.material = function (params) {
    const u = S.currentUser();
    const m = S.get("training_materials", params.id);
    if (!m) return { title: "Not found", html: `<div class="empty">Material not found.</div>` };
    const mgmt = isMgmtRole(u);
    const canSee = mgmt || visibleToStaff(m, u);
    if (!canSee) return { title: "Not available", html: `<div class="empty">This material has not been assigned to you.</div>` };

    const p = u.role === "staff" ? ensureProgress(m.id, u.id) : null;
    const course = m.course_id ? S.get("courses", m.course_id) : null;
    const quiz = m.quiz_id ? S.get("quizzes", m.quiz_id) : null;

    const html = `
      <div class="grid c2">
        <div class="col">
          <div class="card">
            <div class="row between center wrap">
              <div><span class="pill blue">${esc(S.category(m.category).name)}</span> <span class="pill">${TYPE_ICON[m.material_type]} ${TYPE_LABEL[m.material_type]}</span></div>
              ${u.role === "staff" ? SXA.statusPill(displayStatus(p)) : SXA.statusPill(m.status)}
            </div>
            <h2 class="mt">${esc(m.title)}</h2>
            <p class="muted">${esc(m.description || "No description provided.")}</p>
            <div class="row wrap mt" style="gap:8px">
              <span class="pill">🏢 ${esc(S.dept(m.department_id).name || "All departments")}</span>
              <span class="pill">⏱ ${m.estimated_learning_time} min</span>
              <span class="pill ${diffColor(m.difficulty_level)}">${esc(m.difficulty_level)}</span>
              <span class="pill">👤 ${esc(S.userName(m.uploaded_by))}</span>
              ${course ? `<a class="pill blue" href="#/course/${course.id}">📘 ${esc(course.title)}</a>` : ""}
            </div>
          </div>
          <div class="card">
            <h3 class="mb">👁 Preview</h3>
            <div id="previewArea">${previewPlaceholder(m)}</div>
            <div class="row mt" style="gap:10px">
              ${m.allow_download && m.file_name ? `<button class="btn ghost sm" id="downloadBtn">⬇ Download original file</button>` : ""}
            </div>
          </div>
        </div>
        <div class="col">
          ${u.role === "staff" ? staffActionCard(m, p, quiz) : mgmtActionCard(u, m, quiz)}
          ${commentsCard(u, m)}
        </div>
      </div>`;

    function mount() {
      wirePreview(m, u, p);
      const dl = document.getElementById("downloadBtn");
      if (dl) dl.addEventListener("click", () => downloadOriginal(m));
      wireStaffActions(m, p, quiz, u);
      wireMgmtActions(u, m);
      wireComments(u, m);
    }
    return { title: m.title, subtitle: "Training material", html, mount };
  };

  function previewPlaceholder(m) {
    if (m.material_type === "video_link") return `<div class="empty"><div class="em">🔗</div>Loading link preview…</div>`;
    if (["ppt", "doc", "xls"].includes(m.material_type)) {
      return `<div class="text-c" style="padding:30px">
        <div style="font-size:56px">${TYPE_ICON[m.material_type]}</div>
        <p class="muted mt">Preview isn't available for ${TYPE_LABEL[m.material_type]} files in-browser.</p>
        <p class="muted small">${m.allow_download ? "Use the download button below to open it." : "Downloading is disabled for this material — contact your trainer."}</p>
      </div>`;
    }
    return `<div class="empty"><div class="em">⏳</div>Loading preview…</div>`;
  }

  function wirePreview(m, u, p) {
    const area = document.getElementById("previewArea");
    if (!area) return;
    if (m.material_type === "pdf") {
      SXA.filestore.getObjectURL(m.id).then((url) => {
        if (!url) return;
        area.innerHTML = `<embed src="${url}" type="application/pdf" style="width:100%;height:560px;border:1px solid var(--line);border-radius:10px">
          <div class="muted tiny mt">Use your browser's built-in PDF controls to navigate pages and zoom.</div>`;
        if (u.role === "staff") markDocViewed(m, u);
      });
    } else if (m.material_type === "image") {
      SXA.filestore.getObjectURL(m.id).then((url) => {
        if (!url) return;
        area.innerHTML = `<img src="${url}" style="max-height:520px;border-radius:10px;margin:0 auto;display:block">`;
        if (u.role === "staff") markDocViewed(m, u);
      });
    } else if (m.material_type === "video") {
      SXA.filestore.getObjectURL(m.id).then((url) => {
        if (!url) return;
        area.innerHTML = `<video id="matVideo" src="${url}" controls style="width:100%;border-radius:10px;max-height:520px"></video>
          <div class="bar mt"><span id="vidBar" style="width:${(p && p.videoWatchPct) || 0}%"></span></div>
          <div class="muted tiny mt">Watched: <span id="vidPct">${(p && p.videoWatchPct) || 0}</span>% (80% required to complete)</div>`;
        const v = document.getElementById("matVideo");
        v.addEventListener("timeupdate", () => {
          if (!v.duration) return;
          const pct = Math.min(100, Math.round((v.currentTime / v.duration) * 100));
          document.getElementById("vidBar").style.width = pct + "%";
          document.getElementById("vidPct").textContent = pct;
          if (u.role === "staff") {
            const before = (p.videoWatchPct || 0) < 80;
            updateVideoProgress(m, u, pct);
            if (before && pct >= 80) refreshActionCard(m, u, quizFor(m));
          }
        });
      });
    } else if (m.material_type === "video_link") {
      const emb = parseExternalEmbed(m.external_url);
      if (emb && emb.src) {
        area.innerHTML = `<div style="position:relative;padding-top:56.25%"><iframe src="${emb.src}" style="position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:10px" allowfullscreen></iframe></div>
          <div class="muted tiny mt">${emb.provider}</div>`;
      } else {
        area.innerHTML = `<div class="text-c" style="padding:30px"><div style="font-size:56px">🔗</div>
          <a class="btn amber mt" id="openExtLink" href="${esc(m.external_url)}" target="_blank" rel="noopener">Open video link ↗</a></div>`;
      }
      if (u.role === "staff") markDocViewed(m, u);
    }
  }

  function downloadOriginal(m) {
    SXA.filestore.getObjectURL(m.id).then((url) => {
      if (!url) return SXA.toast("File not found", "err");
      const a = document.createElement("a"); a.href = url; a.download = m.file_name || m.title; a.click();
    });
  }

  function quizFor(m) { return m.quiz_id ? S.get("quizzes", m.quiz_id) : null; }

  function refreshActionCard(m, u, quiz) {
    // Lightweight re-render of just the action panel after async video events.
    const container = document.querySelector(".content .col:nth-child(2)");
    if (!container) return;
    SXA.render();
  }

  function staffActionCard(m, p, quiz) {
    const eligible = eligibleForCompletion(m, p);
    const canMarkComplete = eligible && !["Completed", "Passed", "Quiz pending"].includes(p.status);
    return `<div class="card">
      <h3 class="mb">✅ Your Progress</h3>
      <div class="row between mb"><span class="muted">Status</span>${SXA.statusPill(displayStatus(p))}</div>
      ${p.dueDate ? `<div class="row between mb"><span class="muted">Due date</span><b>${SXA.fmtDate(p.dueDate)}</b></div>` : ""}
      ${m.require_completion_confirmation
        ? `<button class="btn green block" id="markComplete" ${canMarkComplete ? "" : "disabled"}>✔ Mark as Completed</button>`
        : `<p class="muted small">This material completes automatically once ${m.material_type === "video" ? "you watch 80%" : "you open it"}.</p>`}
      ${m.require_quiz_after_viewing
        ? (quiz
            ? `<a class="btn amber block mt" href="#/quiz/${quiz.id}" ${["Completed", "Quiz pending", "Passed", "Failed"].includes(p.status) ? "" : "style=\"pointer-events:none;opacity:.5\""}>📝 Start Quiz</a>`
            : `<p class="muted small mt">Your trainer hasn't attached a quiz to this material yet.</p>`)
        : ""}
    </div>`;
  }
  function wireStaffActions(m, p, quiz, u) {
    const btn = document.getElementById("markComplete");
    if (btn) btn.addEventListener("click", () => { completeMaterial(m, u); SXA.toast("Marked as completed! 🎉", "ok"); SXA.render(); });
  }

  function mgmtActionCard(u, m, quiz) {
    const rows = S.all("material_progress").filter((p) => p.materialId === m.id);
    return `<div class="card">
      <h3 class="mb">📊 Completion</h3>
      <div class="row between"><span class="muted">Assigned</span><b>${rows.length}</b></div>
      <div class="row between"><span class="muted">Completed</span><b>${rows.filter((r) => ["Completed", "Passed"].includes(r.status)).length}</b></div>
      <div class="row between mb"><span class="muted">Overdue</span><b>${rows.filter((r) => recomputeOverdue(r)).length}</b></div>
      <table class="tbl"><thead><tr><th>Staff</th><th>Status</th><th>Last viewed</th></tr></thead><tbody>
        ${rows.length ? rows.map((r) => `<tr><td>${esc(S.userName(r.userId))}</td><td>${SXA.statusPill(displayStatus(r))}</td><td class="muted small">${r.lastViewedAt ? SXA.fmtDate(r.lastViewedAt) : "—"}</td></tr>`).join("") : `<tr><td colspan="3" class="muted small text-c">Not assigned yet.</td></tr>`}
      </tbody></table>
      <div class="row mt" style="gap:8px">
        ${canAssign(u, m) ? `<a class="btn ghost sm" href="#/assign-material/${m.id}">👥 Assign</a>` : ""}
        ${canManage(u, m) ? `<a class="btn ghost sm" href="#/upload-material?id=${m.id}">✏ Edit</a>` : ""}
        <a class="btn amber sm" href="#/ai-material/${m.id}">✨ Generate Quiz from Material</a>
      </div>
    </div>`;
  }
  function wireMgmtActions(u, m) { /* links are plain <a> — no extra wiring needed */ }

  function commentsCard(u, m) {
    const comments = S.all("material_comments").filter((c) => c.materialId === m.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return `<div class="card">
      <h3 class="mb">💬 Comments</h3>
      <div id="commentList" style="max-height:220px;overflow:auto">
        ${comments.length ? comments.map((c) => `<div class="mb"><b>${esc(S.userName(c.userId))}</b> <span class="muted tiny">${SXA.fmtDate(c.createdAt)}</span><div class="small">${esc(c.comment)}</div></div>`).join("") : `<p class="muted small">No comments yet.</p>`}
      </div>
      <div class="row mt" style="gap:8px">
        <input class="input" id="commentInput" placeholder="Add a comment…">
        <button class="btn sm" id="commentSend">Send</button>
      </div>
    </div>`;
  }
  function wireComments(u, m) {
    const btn = document.getElementById("commentSend");
    if (!btn) return;
    btn.addEventListener("click", () => {
      const input = document.getElementById("commentInput");
      const text = input.value.trim();
      if (!text) return;
      S.insert("material_comments", { id: S.uid("mc"), materialId: m.id, userId: u.id, comment: text, createdAt: S.now() });
      if (isMgmtRole(u)) {
        S.all("material_progress").filter((p) => p.materialId === m.id).forEach((p) =>
          S.notify(p.userId, "Trainer commented", `${u.name} commented on "${m.title}": ${text}`, "info"));
      }
      input.value = ""; SXA.render();
    });
  }

  /* =========================================================
     Assign Material page
     ========================================================= */
  SXA.pages["assign-material"] = function (params) {
    const u = S.currentUser();
    const m = S.get("training_materials", params.id);
    if (!m || !canAssign(u, m)) return { title: "Not allowed", html: `<div class="empty">You cannot assign this material.</div>` };
    const depts = S.all("departments"), roles = S.all("roles"), staff = S.all("users").filter((x) => x.role === "staff");
    const scopedDepts = u.role === "dept_manager" ? depts.filter((d) => d.id === u.dept) : depts;

    const html = `<div class="card" style="max-width:640px;margin:0 auto">
      <h3 class="mb">Assign: ${esc(m.title)}</h3>
      <label class="field">Assign to</label>
      <select class="input mb" id="asType">
        <option value="all">All staff</option>
        <option value="department">Specific department</option>
        <option value="role">Specific role</option>
        <option value="user">Specific user(s)</option>
        <option value="onboarding">New staff onboarding group</option>
        <option value="monthly">Monthly training group</option>
      </select>
      <div id="asDeptWrap" class="hide"><label class="field">Department</label>
        <select class="input mb" id="asDept">${scopedDepts.map((d) => `<option value="${d.id}">${esc(d.name)}</option>`).join("")}</select></div>
      <div id="asRoleWrap" class="hide"><label class="field">Role</label>
        <select class="input mb" id="asRole">${roles.filter((r) => r.id === "staff").map((r) => `<option value="${r.id}">${esc(r.name)}</option>`).join("")}</select></div>
      <div id="asUserWrap" class="hide"><label class="field">Staff</label>
        <select class="input mb" id="asUser" multiple size="6">${staff.filter((s) => u.role !== "dept_manager" || s.dept === u.dept).map((s) => `<option value="${s.id}">${esc(s.name)} (${esc(S.dept(s.dept).name)})</option>`).join("")}</select></div>

      <div class="row mt">
        <div class="grow"><label class="field">Due date</label><input class="input" id="asDue" type="date"></div>
        <div class="grow"><label class="field">Reward points</label><input class="input" id="asPts" type="number" value="200"></div>
      </div>
      <div class="row mt wrap" style="gap:16px">
        <label class="field" style="margin:0"><input type="checkbox" id="asRequired" checked> Required</label>
        <label class="field" style="margin:0"><input type="checkbox" id="asQuiz" ${m.require_quiz_after_viewing ? "checked" : ""}> Quiz required</label>
        <label class="field" style="margin:0"><input type="checkbox" id="asReminder" checked> Reminder enabled</label>
        <label class="field" style="margin:0"><input type="checkbox" id="asCert"> Certificate enabled</label>
      </div>
      <div class="row mt" style="justify-content:flex-end;gap:10px">
        <a class="btn ghost" href="#/material/${m.id}">Cancel</a>
        <button class="btn" id="asSave">Assign</button>
      </div>
    </div>`;

    function mount() {
      const typeSel = document.getElementById("asType");
      const wraps = { department: document.getElementById("asDeptWrap"), role: document.getElementById("asRoleWrap"), user: document.getElementById("asUserWrap") };
      typeSel.addEventListener("change", () => {
        Object.values(wraps).forEach((w) => w.classList.add("hide"));
        if (wraps[typeSel.value]) wraps[typeSel.value].classList.remove("hide");
      });
      document.getElementById("asSave").addEventListener("click", () => {
        const type = typeSel.value;
        let targets = [];
        if (type === "all") targets = staff.map((s) => s.id);
        else if (type === "department") targets = staff.filter((s) => s.dept === document.getElementById("asDept").value).map((s) => s.id);
        else if (type === "role") targets = staff.map((s) => s.id); // only "staff" role exists as assignable role in this app
        else if (type === "user") targets = [...document.getElementById("asUser").selectedOptions].map((o) => o.value);
        else if (type === "onboarding") {
          const cutoff = Date.now() - 30 * 24 * 3600 * 1000;
          targets = staff.filter((s) => new Date(s.createdAt).getTime() >= cutoff).map((s) => s.id);
          if (!targets.length) targets = staff.map((s) => s.id); // demo data predates "onboarding" — fall back to all staff
        } else if (type === "monthly") targets = staff.map((s) => s.id); // "monthly cohort" = all active staff in this prototype

        if (u.role === "dept_manager") targets = targets.filter((id) => (S.get("users", id) || {}).dept === u.dept);
        targets = [...new Set(targets)];
        if (!targets.length) return SXA.toast("No matching staff found", "err");

        const dueDate = document.getElementById("asDue").value || null;
        const isRequired = document.getElementById("asRequired").checked;
        const quizRequired = document.getElementById("asQuiz").checked;
        const reminderEnabled = document.getElementById("asReminder").checked;
        const certificateEnabled = document.getElementById("asCert").checked;
        const rewardPoints = +document.getElementById("asPts").value || 0;

        S.insert("material_assignments", {
          id: S.uid("ma"), materialId: m.id, assignedToType: type,
          departmentId: type === "department" ? document.getElementById("asDept").value : null,
          roleId: type === "role" ? document.getElementById("asRole").value : null,
          userIds: type === "user" ? targets : null,
          dueDate, isRequired, quizRequired, reminderEnabled, certificateEnabled, rewardPoints,
          assignedBy: u.id, createdAt: S.now(),
        });

        targets.forEach((uid) => {
          ensureProgress(m.id, uid, { dueDate, isRequired, quizRequired, certificateEnabled, rewardPoints });
          S.notify(uid, "New training material assigned", `"${m.title}" has been assigned to you${dueDate ? ` (due ${SXA.fmtDate(dueDate)})` : ""}.`, "course");
        });
        S.audit(u.id, "material_assign", `${m.title} → ${targets.length} staff`);
        SXA.toast(`Assigned to ${targets.length} staff`, "ok");
        go("#/material/" + m.id);
      });
    }
    return { title: "Assign Material", subtitle: m.title, html, mount };
  };

  /* =========================================================
     My Materials (staff)
     ========================================================= */
  SXA.pages["my-materials"] = function () {
    const u = S.currentUser();
    const mine = S.all("material_progress").filter((p) => p.userId === u.id);
    mine.forEach(recomputeOverdue);

    const tabs = ["All", "Not started", "In progress", "Completed", "Overdue"];
    function rows(filter) {
      const filtered = mine.filter((p) => {
        const disp = displayStatus(p);
        if (filter === "All") return true;
        if (filter === "Completed") return ["Completed", "Passed"].includes(disp);
        return disp === filter;
      });
      if (!filtered.length) return `<div class="empty"><div class="em">📂</div>Nothing here.</div>`;
      return `<div class="grid c3">${filtered.map((p) => {
        const m = S.get("training_materials", p.materialId);
        if (!m) return "";
        return `<div class="card">
          <div style="font-size:30px">${TYPE_ICON[m.material_type] || "📁"}</div>
          <h4 class="mt">${esc(m.title)}</h4>
          <div class="muted small">${esc(S.category(m.category).name)}</div>
          <div class="row between center mt">
            ${SXA.statusPill(displayStatus(p))}
            ${p.dueDate ? `<span class="muted tiny">Due ${SXA.fmtDate(p.dueDate)}</span>` : ""}
          </div>
          <a class="btn sm block mt" href="#/material/${m.id}">Open</a>
        </div>`;
      }).join("")}</div>`;
    }

    const html = `
      <div class="row wrap mb" style="gap:8px">${tabs.map((t, i) => `<button class="btn ${i === 0 ? "" : "ghost"} sm" data-tab="${esc(t)}">${esc(t)}</button>`).join("")}</div>
      <div id="matTabBody">${rows("All")}</div>`;
    function mount() {
      document.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => {
        document.querySelectorAll("[data-tab]").forEach((x) => x.classList.add("ghost"));
        b.classList.remove("ghost");
        document.getElementById("matTabBody").innerHTML = rows(b.dataset.tab);
      }));
    }
    return { title: "My Materials", subtitle: "Training assigned to you", html, mount };
  };

  /* =========================================================
     AI: Generate Quiz from Material
     ========================================================= */
  const CATEGORY_FLAVOR = {
    c_cust: ["customs declaration accuracy", "HS Code classification", "permit checking before arrival", "common declaration mistakes"],
    c_permit: ["required import/export permits", "which agency issues the permit", "consequences of missing a permit"],
    c_cs: ["daily shipment status update format", "delay handling", "professional customer communication"],
    c_sales: ["customer diagnosis before quoting", "objection handling", "closing technique"],
    c_log: ["FCL vs LCL", "sea vs air vs land freight", "key shipping documents"],
    c_fin: ["billing accuracy", "credit control", "SST handling"],
    c_wh: ["cargo tally accuracy", "damage checking with photo evidence", "warehouse safety"],
    c_safety: ["PPE requirements", "hazard reporting", "emergency procedure"],
  };
  function mockMaterialQuestions(m, n, diff) {
    const topics = CATEGORY_FLAVOR[m.category] || ["key process steps", "compliance requirements", "common mistakes to avoid"];
    const out = [];
    for (let i = 0; i < n; i++) {
      const topic = topics[i % topics.length];
      out.push({
        id: S.uid("aiq"), question_type: i % 4 === 3 ? "short" : "mcq",
        generated_question: `Based on "${m.title}", which statement best describes ${topic}?`,
        options: i % 4 === 3 ? [] : [
          `The correct approach covering ${topic}`,
          "An outdated or unrelated procedure",
          "Something the customer decides instead of Solid Xpress",
          "None of the above",
        ],
        correct_answer: i % 4 === 3 ? topic : 0,
        explanation: `Derived from "${m.title}". Review and edit before publishing — production uses the Claude API for higher-quality generation from the actual file content.`,
        difficulty_level: diff, approved_by_trainer: false, created_at: S.now(), material_id: m.id,
      });
    }
    return out;
  }

  SXA.pages["ai-material"] = function (params) {
    const u = S.currentUser();
    if (!["super_admin", "trainer"].includes(u.role)) return { title: "Not allowed", html: `<div class="empty">Only trainers and admins can generate quizzes.</div>` };
    const m = S.get("training_materials", params.id);
    if (!m) return { title: "Not found", html: `<div class="empty">Material not found.</div>` };
    const pending = S.all("ai_generated_material_questions").filter((q) => q.material_id === m.id);

    const html = `
      <div class="grid c2">
        <div class="card">
          <h3 class="mb">✨ Generate Quiz from "${esc(m.title)}"</h3>
          <p class="muted small mb">Uses the material's title, description and category as context. <span class="pill amber">Prototype</span> — connect to Claude API to read the actual uploaded file content in production.</p>
          <div class="row">
            <div class="grow"><label class="field">How many questions</label><input class="input" id="amCount" type="number" value="6"></div>
            <div class="grow"><label class="field">Difficulty</label><select class="input" id="amDiff">${DIFF.map((d) => `<option ${d === m.difficulty_level ? "selected" : ""}>${d}</option>`).join("")}</select></div>
          </div>
          <button class="btn amber block mt" id="amGo">✨ Generate Questions</button>
        </div>
        <div class="card">
          <h3 class="mb">📌 Material Context</h3>
          <p class="small">${esc(m.description || "No description provided.")}</p>
          <div class="pill blue">${esc(S.category(m.category).name)}</div>
          ${m.quiz_id ? `<p class="muted small mt">✅ A quiz is already attached: <a href="#/quiz/${m.quiz_id}?preview=1">preview it</a>.</p>` : `<p class="muted small mt">No quiz attached yet.</p>`}
        </div>
      </div>
      <div class="card mt" id="pendingCard">${renderPending(pending)}</div>`;

    function mount() {
      document.getElementById("amGo").addEventListener("click", () => {
        const n = Math.max(1, Math.min(10, +document.getElementById("amCount").value || 6));
        const diff = document.getElementById("amDiff").value;
        const generated = mockMaterialQuestions(m, n, diff);
        generated.forEach((g) => S.insert("ai_generated_material_questions", g));
        SXA.toast(n + " questions generated — review before approving", "ok");
        SXA.render();
      });
      wirePendingActions(m);
    }
    return { title: "AI: Generate Quiz from Material", subtitle: m.title, html, mount };
  };

  function renderPending(pending) {
    if (!pending.length) return `<p class="muted small">No AI-generated questions yet for this material.</p>`;
    return `<div class="row between center mb"><h3>🧠 Generated Questions (${pending.length})</h3>
      <button class="btn green sm" id="approveAllBtn">Approve All & Create Quiz</button></div>
      ${pending.map((g, i) => `<div class="card mb" style="box-shadow:none">
        <div class="row between center"><b>${i + 1}. ${esc(g.generated_question)}</b>${g.approved_by_trainer ? '<span class="pill green">Approved</span>' : `<button class="btn ghost sm" data-approve="${g.id}">Approve</button>`}</div>
        ${g.options.length ? `<ul style="margin:8px 0 0 18px">${g.options.map((o, j) => `<li ${j === g.correct_answer ? 'style="color:var(--emerald-600);font-weight:700"' : ""}>${esc(o)}${j === g.correct_answer ? " ✓" : ""}</li>`).join("")}</ul>`
          : `<div class="muted small mt">Model answer: ${esc(g.correct_answer)}</div>`}
        <div class="muted small mt">💡 ${esc(g.explanation)}</div>
      </div>`).join("")}`;
  }

  function approveQuestion(g, m) {
    const rec = {
      id: S.uid("q"), text: g.generated_question, type: g.question_type,
      difficulty: g.difficulty_level, category: m.category, dept: m.department_id,
      options: g.options, answer: g.correct_answer, explain: g.explanation,
      points: 1000, time: 25, topic: m.title,
    };
    S.insert("questions", rec);
    S.update("ai_generated_material_questions", g.id, { approved_by_trainer: true });
    return rec.id;
  }

  function wirePendingActions(m) {
    document.querySelectorAll("[data-approve]").forEach((b) => b.addEventListener("click", () => {
      approveQuestion(S.get("ai_generated_material_questions", b.dataset.approve), m);
      SXA.toast("Question approved", "ok"); SXA.render();
    }));
    const allBtn = document.getElementById("approveAllBtn");
    if (allBtn) allBtn.addEventListener("click", () => {
      const pending = S.all("ai_generated_material_questions").filter((q) => q.material_id === m.id && !q.approved_by_trainer);
      if (!pending.length) return SXA.toast("Nothing left to approve", "err");
      const qIds = pending.map((g) => approveQuestion(g, m));
      const existingQuiz = m.quiz_id ? S.get("quizzes", m.quiz_id) : null;
      let quiz;
      if (existingQuiz) { existingQuiz.questionIds = existingQuiz.questionIds.concat(qIds); S.save(); quiz = existingQuiz; }
      else {
        quiz = S.insert("quizzes", { id: S.uid("qz"), title: m.title + " — Quiz", course: null, material: m.id, questionIds: qIds, showAnswers: true, allowRetry: true });
        S.update("training_materials", m.id, { quiz_id: quiz.id, require_quiz_after_viewing: true, passing_score: m.passing_score || 70 });
      }
      // notify already-assigned staff the quiz is ready
      S.all("material_progress").filter((p) => p.materialId === m.id).forEach((p) =>
        S.notify(p.userId, "Quiz ready", `A quiz is now available for "${m.title}".`, "quiz"));
      S.audit(S.currentUser().id, "material_quiz_created", m.title);
      SXA.toast("Quiz created from approved questions", "ok");
      go("#/material/" + m.id);
    });
  }

  /* =========================================================
     Course-detail materials list (called from pages.js course())
     ========================================================= */
  function courseMaterialsBlock(course, u) {
    const list = S.all("training_materials").filter((m) => m.course_id === course.id && (isMgmtRole(u) || m.status === "Published"));
    return `<p class="muted small">${list.length ? "Slides, SOP files and videos attached to this course." : "No materials attached yet."}</p>
      <div class="col" style="gap:8px">
        ${list.map((m) => `<a class="row between center" href="#/material/${m.id}" style="padding:8px 10px;border:1px solid var(--line);border-radius:10px">
          <span>${TYPE_ICON[m.material_type] || "📁"} ${esc(m.title)}</span>${SXA.statusPill(m.status)}</a>`).join("")}
      </div>
      ${canUpload(u) ? `<a class="btn ghost sm block mt" href="#/upload-material?course=${course.id}">➕ Upload Material</a>` : ""}`;
  }

  /* =========================================================
     Dashboard widgets (management)
     ========================================================= */
  function dashboardWidgetsHtml() {
    const mats = S.all("training_materials");
    const byType = (t) => mats.filter((m) => m.material_type === t).length;
    const progress = S.all("material_progress");
    progress.forEach(recomputeOverdue);
    const mostViewed = [...mats].map((m) => ({ m, n: progress.filter((p) => p.materialId === m.id && p.openedAt).length }))
      .sort((a, b) => b.n - a.n).slice(0, 5).filter((x) => x.n > 0);
    const leastCompleted = mats.map((m) => {
      const rows = progress.filter((p) => p.materialId === m.id);
      const pct = rows.length ? Math.round(rows.filter((r) => ["Completed", "Passed"].includes(r.status)).length / rows.length * 100) : null;
      return { m, pct, n: rows.length };
    }).filter((x) => x.n > 0).sort((a, b) => a.pct - b.pct).slice(0, 5);
    const overdue = progress.filter((p) => p.isOverdue).length;
    const recent = [...mats].sort((a, b) => (b.created_at || "").localeCompare(a.created_at || "")).slice(0, 5);
    const aiPending = S.all("ai_generated_material_questions").filter((q) => !q.approved_by_trainer).length;

    const deptRank = S.all("departments").map((d) => {
      const staffIds = S.all("users").filter((u) => u.dept === d.id && u.role === "staff").map((u) => u.id);
      const rows = progress.filter((p) => staffIds.includes(p.userId));
      const pct = rows.length ? Math.round(rows.filter((r) => ["Completed", "Passed"].includes(r.status)).length / rows.length * 100) : null;
      return { d, pct, n: rows.length };
    }).filter((x) => x.n > 0).sort((a, b) => b.pct - a.pct);

    return `<div class="grid c4 mt">
        <div class="card"><div class="stat"><div class="ic b5">📁</div><div><div class="v">${mats.length}</div><div class="l">Materials uploaded</div></div></div></div>
        <div class="card"><div class="stat"><div class="ic b1">🎬</div><div><div class="v">${byType("video") + byType("video_link")}</div><div class="l">Video trainings</div></div></div></div>
        <div class="card"><div class="stat"><div class="ic b2">📊</div><div><div class="v">${byType("ppt") + byType("pdf")}</div><div class="l">Slide trainings</div></div></div></div>
        <div class="card"><div class="stat"><div class="ic b3">📄</div><div><div class="v">${byType("doc") + byType("xls")}</div><div class="l">SOP / documents</div></div></div></div>
      </div>
      <div class="grid c2 mt">
        <div class="card"><h3 class="mb">👁 Most Viewed Materials</h3>
          ${mostViewed.length ? `<table class="tbl"><tbody>${mostViewed.map((x) => `<tr><td>${esc(x.m.title)}</td><td class="b">${x.n} views</td></tr>`).join("")}</tbody></table>` : `<p class="muted small">No views yet.</p>`}</div>
        <div class="card"><h3 class="mb">⚠️ Least Completed Materials</h3>
          ${leastCompleted.length ? `<table class="tbl"><tbody>${leastCompleted.map((x) => `<tr><td>${esc(x.m.title)}</td><td><span class="pill rose">${x.pct}%</span></td></tr>`).join("")}</tbody></table>` : `<p class="muted small">Not enough assignment data yet.</p>`}</div>
      </div>
      <div class="grid c3 mt">
        <div class="card"><h3 class="mb">⏰ Overdue Materials</h3><div class="stat"><div class="ic b4">⏰</div><div><div class="v">${overdue}</div><div class="l">Overdue assignments</div></div></div></div>
        <div class="card"><h3 class="mb">🏢 Dept. Completion Ranking</h3>
          ${deptRank.length ? deptRank.slice(0, 5).map((x, i) => `<div class="row between"><span>${i + 1}. ${esc(x.d.name)}</span><b>${x.pct}%</b></div>`).join("") : `<p class="muted small">No data yet.</p>`}</div>
        <div class="card"><h3 class="mb">🤖 AI Quiz Approvals Pending</h3><div class="stat"><div class="ic b2">🧠</div><div><div class="v">${aiPending}</div><div class="l">Awaiting trainer review</div></div></div></div>
      </div>
      <div class="card mt"><h3 class="mb">🆕 Recently Uploaded</h3>
        ${recent.length ? `<table class="tbl"><thead><tr><th>Title</th><th>Type</th><th>Uploaded</th></tr></thead><tbody>
          ${recent.map((m) => `<tr><td><a href="#/material/${m.id}">${esc(m.title)}</a></td><td class="small">${TYPE_LABEL[m.material_type]}</td><td class="muted small">${SXA.fmtDate(m.created_at)}</td></tr>`).join("")}
        </tbody></table>` : `<p class="muted small">No materials uploaded yet.</p>`}
      </div>`;
  }

  /* =========================================================
     Reports (delegated from pages.js reports() page)
     ========================================================= */
  function exportReport(id) {
    const progress = S.all("material_progress");
    let rows = [];
    if (id === "mat_upload") {
      rows = S.all("training_materials").map((m) => ({ title: m.title, type: m.material_type, category: S.category(m.category).name, department: S.dept(m.department_id).name, uploaded_by: S.userName(m.uploaded_by), status: m.status, date: SXA.fmtDate(m.created_at) }));
    } else if (id === "mat_completion") {
      rows = progress.map((p) => ({ staff: S.userName(p.userId), material: (S.get("training_materials", p.materialId) || {}).title, status: displayStatus(p), opened: p.openedAt ? SXA.fmtDate(p.openedAt) : "—", completed: p.completedAt ? SXA.fmtDate(p.completedAt) : "—" }));
    } else if (id === "mat_deptprogress") {
      rows = S.all("departments").map((d) => {
        const staffIds = S.all("users").filter((u) => u.dept === d.id).map((u) => u.id);
        const rs = progress.filter((p) => staffIds.includes(p.userId));
        const done = rs.filter((r) => ["Completed", "Passed"].includes(r.status)).length;
        return { department: d.name, assigned: rs.length, completed: done, rate: rs.length ? Math.round(done / rs.length * 100) + "%" : "0%" };
      });
    } else if (id === "mat_video") {
      rows = progress.filter((p) => (S.get("training_materials", p.materialId) || {}).material_type === "video")
        .map((p) => ({ staff: S.userName(p.userId), material: (S.get("training_materials", p.materialId) || {}).title, watched_pct: (p.videoWatchPct || 0) + "%", status: displayStatus(p) }));
    } else if (id === "mat_overdue") {
      rows = progress.filter((p) => recomputeOverdue(p)).map((p) => ({ staff: S.userName(p.userId), material: (S.get("training_materials", p.materialId) || {}).title, due_date: SXA.fmtDate(p.dueDate), status: p.status }));
    } else if (id === "mat_aiquiz") {
      rows = S.all("ai_generated_material_questions").map((q) => ({ material: (S.get("training_materials", q.material_id) || {}).title, question: q.generated_question, type: q.question_type, difficulty: q.difficulty_level, approved: q.approved_by_trainer ? "Yes" : "No" }));
    }
    SXA.exportCSV(id + "_report.csv", rows);
  }

  /* =========================================================
     Demo seed data (invoked once by store.js on first run)
     ========================================================= */
  function seedDemo() {
    const uploader = "u_train";
    const items = [
      { id: "mt_customs_sop", title: "Import Clearance SOP", description: "Step-by-step import declaration process, HS Code checking and permit requirements.", category: "c_cust", department_id: "d_fwd", course_id: "co_customs", material_type: "doc", file_name: "Import-Clearance-SOP.docx", file_size: 245000, difficulty_level: "intermediate", estimated_learning_time: 20, allow_download: true, require_completion_confirmation: true, require_quiz_after_viewing: false, passing_score: 70, status: "Published" },
      { id: "mt_cs_video", title: "Daily Shipment Update — Training Video", description: "How Customer Service should update customers on ETA/ETD and handle delays.", category: "c_cs", department_id: "d_cs", course_id: "co_csupdate", material_type: "video_link", external_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", difficulty_level: "beginner", estimated_learning_time: 10, allow_download: false, require_completion_confirmation: false, require_quiz_after_viewing: false, passing_score: 70, status: "Published" },
      { id: "mt_freight_deck", title: "Freight Forwarding Basics — Slide Deck", description: "Sea, air and land freight fundamentals with FCL vs LCL comparison.", category: "c_log", department_id: "all", course_id: "co_freight", material_type: "pdf", file_name: "Freight-Forwarding-Basics.pdf", file_size: 1800000, difficulty_level: "beginner", estimated_learning_time: 25, allow_download: true, require_completion_confirmation: false, require_quiz_after_viewing: false, passing_score: 70, status: "Published" },
      { id: "mt_safety_doc", title: "Warehouse Safety Checklist", description: "Daily safety checklist for warehouse and transloading staff.", category: "c_safety", department_id: "d_wh", course_id: null, material_type: "xls", file_name: "Warehouse-Safety-Checklist.xlsx", file_size: 88000, difficulty_level: "beginner", estimated_learning_time: 8, allow_download: true, require_completion_confirmation: true, require_quiz_after_viewing: false, passing_score: 70, status: "Draft" },
    ];
    items.forEach((it) => S.insert("training_materials", Object.assign({ uploaded_by: uploader, created_at: S.now(), updated_at: S.now(), duration_seconds: null, external_url: null, file_mime_type: null, quiz_id: null }, it)));

    // assign the two published, course-linked items to a couple of demo staff
    [["mt_customs_sop", "u_s4"], ["mt_freight_deck", "u_s1"], ["mt_freight_deck", "u_s2"]].forEach(([mid, uid]) => {
      ensureProgress(mid, uid, { dueDate: null, isRequired: true, quizRequired: false, certificateEnabled: false, rewardPoints: 150 });
    });
    // mark one as already completed for a livelier dashboard
    const p = progressRow("mt_freight_deck", "u_s1");
    if (p) saveProgress(p, { status: "Completed", openedAt: S.now(), documentOpened: true, completedAt: S.now() });
  }

  /* =========================================================
     Public API used by app.js / pages.js
     ========================================================= */
  SXA.materials = {
    get: (id) => S.get("training_materials", id),
    onQuizFinished,
    courseMaterialsBlock,
    dashboardWidgetsHtml,
    exportReport,
    seedDemo,
    canUpload, isMgmtRole,
  };
})();

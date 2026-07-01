/* ============================================================
   Solid Xpress Academy — Shared UI utilities
   ============================================================ */
window.SXA = window.SXA || {};

/* ---- escape + tiny template helper ---- */
SXA.esc = function (s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
};

/* ---- toast ---- */
SXA.toast = function (msg, kind) {
  const stack = document.getElementById("toast-stack");
  const t = document.createElement("div");
  t.className = "toast " + (kind || "info");
  const icon = kind === "ok" ? "✅" : kind === "err" ? "⚠️" : "ℹ️";
  t.innerHTML = `<span>${icon}</span><span>${SXA.esc(msg)}</span>`;
  stack.appendChild(t);
  setTimeout(() => { t.style.opacity = "0"; t.style.transform = "translateY(8px)"; }, 2600);
  setTimeout(() => t.remove(), 3000);
};

/* ---- modal ---- */
SXA.modal = function (opts) {
  const root = document.getElementById("modal-root");
  const wide = opts.wide ? " wide" : "";
  root.innerHTML = `
    <div class="modal-scrim" data-close>
      <div class="modal${wide}">
        <div class="head"><h3>${SXA.esc(opts.title || "")}</h3>
          <button class="icon-btn" data-close style="width:32px;height:32px">✕</button></div>
        <div class="body">${opts.body || ""}</div>
        ${opts.foot ? `<div class="foot">${opts.foot}</div>` : ""}
      </div>
    </div>`;
  const close = () => (root.innerHTML = "");
  root.querySelectorAll("[data-close]").forEach((e) =>
    e.addEventListener("click", (ev) => { if (ev.target === e) close(); }));
  if (opts.onMount) opts.onMount(root, close);
  return close;
};
SXA.closeModal = function () { document.getElementById("modal-root").innerHTML = ""; };

/* ---- CSV export (section 13 reports) ---- */
SXA.exportCSV = function (filename, rows) {
  if (!rows.length) { SXA.toast("Nothing to export", "err"); return; }
  const headers = Object.keys(rows[0]);
  const escCell = (v) => {
    v = v == null ? "" : String(v);
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  };
  const csv = [headers.join(",")]
    .concat(rows.map((r) => headers.map((h) => escCell(r[h])).join(",")))
    .join("\r\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
  SXA.toast("Report exported: " + filename, "ok");
};

/* ---- simple bar chart ---- */
SXA.barChart = function (data) {
  // data: [{label, value}]
  const max = Math.max(1, ...data.map((d) => d.value));
  return `<div class="chart">${data.map((d) => `
    <div class="cbar" title="${SXA.esc(d.label)}: ${d.value}">
      <i style="height:${Math.round((d.value / max) * 100)}%"></i>
      <small>${SXA.esc(d.label)}<br><b>${d.value}</b></small>
    </div>`).join("")}</div>`;
};

/* ---- QR-ish placeholder (decorative, deterministic squares) ---- */
SXA.qrSvg = function (text) {
  let seed = 0;
  for (let i = 0; i < text.length; i++) seed = (seed * 31 + text.charCodeAt(i)) >>> 0;
  const n = 11, cells = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const on = ((seed >> 8) & 1) === 1;
    // corners: finder patterns
    const corner = (x < 3 && y < 3) || (x > n - 4 && y < 3) || (x < 3 && y > n - 4);
    if (corner) { if ((x % 2 === 0 || y % 2 === 0)) cells.push([x, y]); }
    else if (on) cells.push([x, y]);
  }
  const s = 100 / n;
  const rects = cells.map(([x, y]) => `<rect x="${x * s}" y="${y * s}" width="${s}" height="${s}" fill="#0b1f3a"/>`).join("");
  return `<svg viewBox="0 0 100 100" class="qr" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" fill="#fff"/>${rects}</svg>`;
};

/* ---- live-game scoring (section 22) ----
   base 1000 for correct; speed bonus up to +500 by fraction of time left;
   streak bonus +100 per consecutive correct (capped). Wrong/no answer = 0. */
SXA.scoreAnswer = function (correct, timeLeft, timeLimit, streak) {
  if (!correct) return { points: 0, streak: 0 };
  const base = 1000;
  const speed = Math.round(500 * Math.max(0, Math.min(1, timeLeft / timeLimit)));
  const streakBonus = Math.min(streak, 5) * 100;
  return { points: base + speed + streakBonus, streak: streak + 1 };
};

/* ---- badge auto-award engine ---- */
SXA.checkBadges = function (userId) {
  const S = SXA.store;
  const attempts = S.attemptsOf(userId);
  const passed = attempts.filter((a) => a.passed);
  const completedCourses = new Set((S.db.enrollments || [])
    .filter((e) => e.userId === userId && ["Completed", "Passed", "Certificate issued"].includes(e.status))
    .map((e) => e.courseId));

  if (completedCourses.size >= 1) S.grantBadge(userId, "b_rookie");
  if ([...attempts].some((a) => a.score >= 90)) S.grantBadge(userId, "b_3s");
  if (completedCourses.has("co_freight")) S.grantBadge(userId, "b_freight");
  if (completedCourses.has("co_csupdate")) S.grantBadge(userId, "b_csstar");
  if (completedCourses.has("co_sales")) S.grantBadge(userId, "b_closer");
  if (passed.some((a) => a.courseId === "co_customs")) S.grantBadge(userId, "b_customs");
};

/* ---- misc formatting ---- */
SXA.fmtDate = function (iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};
SXA.initials = function (name) {
  return String(name).split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
};
SXA.statusPill = function (status) {
  const map = {
    "Not started": "gray", "In progress": "amber", "Completed": "blue",
    "Passed": "green", "Failed": "rose", "Certificate issued": "violet",
    "Draft": "gray", "Published": "green", "Archived": "gray",
    "Pending": "amber", "Approved": "green", "Rejected": "rose", "Issued": "blue",
    "Viewed": "blue", "Quiz pending": "amber", "Overdue": "rose",
  };
  return `<span class="pill ${map[status] || "gray"}">${SXA.esc(status)}</span>`;
};

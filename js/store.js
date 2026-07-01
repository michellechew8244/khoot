/* ============================================================
   Solid Xpress Academy — Data layer (store)
   A localStorage-backed store that mirrors the 25-table schema
   from the spec. Every "table" is an array under one JSON key.
   Swap these methods for Supabase/Postgres calls in production
   without changing the UI — the shapes are the same.
   ============================================================ */
window.SXA = window.SXA || {};

SXA.store = (function () {
  const KEY = "sxa_db_v1";
  const SESSION = "sxa_session_v1";

  // 25 tables from section 17, plus the material-upload module tables
  // (training_materials is extended in place; the other four are additive).
  const TABLES = [
    "users","departments","roles","courses","course_modules","training_materials",
    "questions","quizzes","quiz_questions","quiz_attempts","quiz_answers",
    "live_games","live_game_participants","live_game_answers","points","badges",
    "user_badges","leaderboard","rewards","reward_redemptions","certificates",
    "notifications","reports","ai_generated_questions","audit_logs",
    "material_assignments","material_progress","material_comments","ai_generated_material_questions",
  ];

  const DEFAULT_SETTINGS = {
    // Max upload size per material type, in MB. Editable by Super Admin (Settings page).
    fileSizeLimits: { pdf: 50, ppt: 100, doc: 50, xls: 50, image: 10, video: 500 },
  };

  let db = null;

  /* --- tiny deterministic hash (prototype password storage only) --- */
  function hash(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return "h" + h.toString(16);
  }

  function uid(prefix) {
    return (prefix || "id") + "_" + Math.random().toString(36).slice(2, 9);
  }

  function now() { return new Date().toISOString(); }

  /* ---------------- init / persistence ---------------- */
  function load() {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      try { db = JSON.parse(raw); migrate(); return; } catch (e) { /* fall through to seed */ }
    }
    seedFresh();
  }

  // Patches an existing (already-saved) database with tables/fields added by
  // later feature updates, so returning users don't lose their local data.
  function migrate() {
    TABLES.forEach((t) => { if (!db[t]) db[t] = []; });
    if (!db.settings) db.settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    else db.settings.fileSizeLimits = Object.assign({}, DEFAULT_SETTINGS.fileSizeLimits, db.settings.fileSizeLimits);
    save();
  }

  function save() { localStorage.setItem(KEY, JSON.stringify(db)); }

  function seedFresh() {
    const s = SXA.seed;
    db = {};
    TABLES.forEach((t) => (db[t] = []));
    db.settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));

    db.departments = s.departments.slice();
    db.categories = s.categories.slice();     // extra convenience table
    db.roles = s.roles.slice();
    db.badges = s.badges.slice();
    db.rewards = s.rewards.slice();
    db.questions = s.questions.slice();
    db.quizzes = s.quizzes.slice();
    db.courses = s.courses.map((c) => ({ ...c }));

    // Users — hash the demo passwords
    db.users = s.users.map((u) => ({
      id: u.id, name: u.name, email: u.email, role: u.role, dept: u.dept,
      passHash: hash(u.pass), avatarColor: u.avatarColor, active: true, createdAt: now(),
    }));

    // Points ledger + per-user totals
    db.points = [];

    // ---- demo activity so dashboards & leaderboards look alive ----
    seedDemoProgress();
    // materials.js registers this hook if it has loaded before first run
    if (SXA.materials && SXA.materials.seedDemo) SXA.materials.seedDemo();

    save();
  }

  // Give some staff prior progress, attempts, points and badges.
  function seedDemoProgress() {
    const demo = [
      { user: "u_s1", course: "co_intro",   status: "Certificate issued", score: 95, pts: 3200 },
      { user: "u_s1", course: "co_csupdate",status: "Passed",             score: 88, pts: 0 },
      { user: "u_s2", course: "co_intro",   status: "Completed",          score: 82, pts: 2400 },
      { user: "u_s2", course: "co_csupdate",status: "In progress",        score: 0,  pts: 0 },
      { user: "u_s3", course: "co_freight", status: "Certificate issued", score: 91, pts: 4100 },
      { user: "u_s3", course: "co_intro",   status: "Passed",             score: 76, pts: 0 },
      { user: "u_s4", course: "co_customs", status: "Passed",             score: 84, pts: 2900 },
      { user: "u_s5", course: "co_sales",   status: "Certificate issued", score: 93, pts: 3600 },
      { user: "u_s6", course: "co_intro",   status: "Failed",             score: 55, pts: 300 },
    ];
    demo.forEach((d) => {
      db.quiz_attempts.push({
        id: uid("att"), userId: d.user, courseId: d.course,
        quizId: (db.courses.find((c) => c.id === d.course) || {}).quizId || null,
        score: d.score, passed: d.score >= 70, mode: "self", createdAt: now(),
      });
      db.enrollments = db.enrollments || [];
      db.enrollments.push({ id: uid("en"), userId: d.user, courseId: d.course, status: d.status, updatedAt: now() });
      if (d.pts) addPointsRaw(d.user, d.pts, "Course & quiz activity");
      if (d.status === "Certificate issued") {
        db.certificates.push(makeCert(d.user, d.course, d.score));
      }
    });
    // a few badges
    grantBadgeRaw("u_s1", "b_rookie"); grantBadgeRaw("u_s1", "b_3s"); grantBadgeRaw("u_s1", "b_csstar");
    grantBadgeRaw("u_s3", "b_freight"); grantBadgeRaw("u_s3", "b_rookie");
    grantBadgeRaw("u_s5", "b_closer"); grantBadgeRaw("u_s5", "b_3s");
    grantBadgeRaw("u_s4", "b_customs");

    // sample notifications for staff u_s1
    notify("u_s1", "New course assigned", "You have been assigned 'Freight Forwarding Basics'.", "course");
    notify("u_s1", "Certificate ready", "Your certificate for 'Introduction to Solid Xpress' is ready.", "cert");
    notify("u_s2", "Quiz deadline reminder", "Complete 'CS Shipment Update SOP' by this week.", "quiz");
  }

  function makeCert(userId, courseId, score) {
    const c = db.courses.find((x) => x.id === courseId) || {};
    const u = db.users.find((x) => x.id === userId) || {};
    return {
      id: uid("cert"), certNo: "SXA-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
      userId, courseId, courseTitle: c.title, dept: u.dept, score,
      issuedAt: now(), authorizedBy: "Solid Xpress Academy Management",
    };
  }

  /* ---------------- generic accessors ---------------- */
  function all(table) { return (db[table] || []).slice(); }
  function get(table, id) { return (db[table] || []).find((r) => r.id === id) || null; }
  function insert(table, row) { db[table] = db[table] || []; db[table].push(row); save(); return row; }
  function update(table, id, patch) {
    const r = get(table, id); if (!r) return null;
    Object.assign(r, patch); save(); return r;
  }
  function remove(table, id) {
    db[table] = (db[table] || []).filter((r) => r.id !== id); save();
  }

  /* ---------------- auth / session ---------------- */
  function login(email, password) {
    const u = db.users.find((x) => x.email.toLowerCase() === String(email).toLowerCase());
    if (!u || !u.active) return { ok: false, error: "Account not found." };
    if (u.passHash !== hash(password)) return { ok: false, error: "Incorrect password." };
    localStorage.setItem(SESSION, u.id);
    audit(u.id, "login", "Signed in");
    return { ok: true, user: u };
  }
  function logout() { localStorage.removeItem(SESSION); }
  function currentUser() {
    const id = localStorage.getItem(SESSION);
    return id ? get("users", id) : null;
  }

  /* ---------------- points, badges, leaderboard ---------------- */
  function addPointsRaw(userId, amount, reason) {
    db.points.push({ id: uid("pt"), userId, amount, reason, createdAt: now() });
  }
  function addPoints(userId, amount, reason) {
    addPointsRaw(userId, amount, reason); save();
    SXA.checkBadges && SXA.checkBadges(userId);
    return amount;
  }
  function pointsOf(userId) {
    return db.points.filter((p) => p.userId === userId).reduce((s, p) => s + p.amount, 0);
  }
  function pointsBalance(userId) {
    // total earned minus redeemed
    const earned = pointsOf(userId);
    const spent = db.reward_redemptions
      .filter((r) => r.userId === userId && r.status !== "Rejected")
      .reduce((s, r) => s + r.cost, 0);
    return earned - spent;
  }

  function grantBadgeRaw(userId, badgeId) {
    if (db.user_badges.find((b) => b.userId === userId && b.badgeId === badgeId)) return false;
    db.user_badges.push({ id: uid("ub"), userId, badgeId, earnedAt: now() });
    return true;
  }
  function grantBadge(userId, badgeId) {
    const granted = grantBadgeRaw(userId, badgeId);
    if (granted) {
      save();
      const b = get("badges", badgeId);
      notify(userId, "New badge earned!", `You earned the "${b.name}" ${b.emoji} badge.`, "badge");
    }
    return granted;
  }
  function badgesOf(userId) {
    return db.user_badges.filter((b) => b.userId === userId).map((b) => ({ ...get("badges", b.badgeId), earnedAt: b.earnedAt }));
  }

  // Leaderboard entry per user: total points + name/dept
  function leaderboard(opts) {
    opts = opts || {};
    let users = db.users.filter((u) => u.role === "staff" || opts.includeAll);
    if (opts.dept) users = users.filter((u) => u.dept === opts.dept);
    const rows = users.map((u) => ({
      userId: u.id, name: u.name, dept: u.dept, avatarColor: u.avatarColor,
      points: pointsOf(u.id), badges: badgesOf(u.id).length,
    }));
    rows.sort((a, b) => b.points - a.points);
    rows.forEach((r, i) => (r.rank = i + 1));
    return rows;
  }

  function deptLeaderboard() {
    return db.departments.map((d) => {
      const staff = db.users.filter((u) => u.dept === d.id && u.role === "staff");
      const pts = staff.reduce((s, u) => s + pointsOf(u.id), 0);
      const scores = db.quiz_attempts.filter((a) => staff.some((s) => s.id === a.userId));
      const avg = scores.length ? Math.round(scores.reduce((s, a) => s + a.score, 0) / scores.length) : 0;
      return { dept: d, members: staff.length, points: pts, avgScore: avg };
    }).filter((r) => r.members > 0).sort((a, b) => b.points - a.points);
  }

  /* ---------------- enrollments / progress ---------------- */
  function enrollment(userId, courseId) {
    db.enrollments = db.enrollments || [];
    return db.enrollments.find((e) => e.userId === userId && e.courseId === courseId) || null;
  }
  function setEnrollment(userId, courseId, status) {
    db.enrollments = db.enrollments || [];
    let e = enrollment(userId, courseId);
    if (!e) { e = { id: uid("en"), userId, courseId, status, updatedAt: now() }; db.enrollments.push(e); }
    else { e.status = status; e.updatedAt = now(); }
    save(); return e;
  }
  function attemptsOf(userId, courseId) {
    return db.quiz_attempts.filter((a) => a.userId === userId && (!courseId || a.courseId === courseId));
  }

  /* ---------------- notifications ---------------- */
  function notify(userId, title, body, type) {
    db.notifications.push({ id: uid("nt"), userId, title, body, type: type || "info", read: false, createdAt: now() });
    save();
  }
  function notificationsOf(userId) {
    return db.notifications.filter((n) => n.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  function markNotificationsRead(userId) {
    db.notifications.forEach((n) => { if (n.userId === userId) n.read = true; }); save();
  }

  /* ---------------- audit ---------------- */
  function audit(userId, action, detail) {
    db.audit_logs.push({ id: uid("al"), userId, action, detail, at: now() });
    save();
  }

  /* ---------------- app settings (Super Admin editable) ---------------- */
  function getSettings() { return db.settings; }
  function updateSettings(patch) { db.settings = Object.assign({}, db.settings, patch); save(); return db.settings; }

  /* ---------------- helpers ---------------- */
  function dept(id) { return db.departments.find((d) => d.id === id) || { name: "—", icon: "•" }; }
  function category(id) { return (db.categories || []).find((c) => c.id === id) || { name: "—" }; }
  function role(id) { return db.roles.find((r) => r.id === id) || { name: id }; }
  function userName(id) { const u = get("users", id); return u ? u.name : "—"; }

  function resetFactory() { localStorage.removeItem(KEY); localStorage.removeItem(SESSION); load(); }

  // expose
  return {
    load, save, all, get, insert, update, remove, uid, hash, now,
    login, logout, currentUser,
    addPoints, pointsOf, pointsBalance, grantBadge, grantBadgeRaw, badgesOf,
    leaderboard, deptLeaderboard,
    enrollment, setEnrollment, attemptsOf,
    notify, notificationsOf, markNotificationsRead,
    audit, dept, category, role, userName, makeCert, resetFactory,
    getSettings, updateSettings,
    get db() { return db; },
  };
})();

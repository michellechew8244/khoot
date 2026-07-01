/* ============================================================
   Solid Xpress Academy — App shell, auth & router
   ============================================================ */
window.SXA = window.SXA || {};

(function () {
  const S = SXA.store;
  const esc = SXA.esc;
  const app = document.getElementById("app");

  S.load(); // init the localStorage "database"

  /* ---- navigation config per role ---- */
  const NAV = {
    common: [
      { h: "#/dashboard", ic: "📊", label: "Dashboard" },
      { h: "#/courses", ic: "📚", label: "Course Library" },
      { h: "#/my-materials", ic: "📂", label: "My Materials", roles: ["staff"] },
      { h: "#/leaderboard", ic: "🏆", label: "Leaderboard" },
      { h: "#/badges", ic: "🏅", label: "Badges" },
      { h: "#/rewards", ic: "🎁", label: "Rewards" },
      { h: "#/certificates", ic: "🎓", label: "Certificates" },
    ],
    live: [
      { h: "#/live-join", ic: "🎮", label: "Join Live Game", roles: ["staff"] },
      { h: "#/live-host", ic: "🕹️", label: "Host Live Game", roles: ["super_admin", "trainer"] },
    ],
    manage: [
      { h: "#/materials", ic: "📁", label: "Material Library", roles: ["super_admin", "trainer", "dept_manager"] },
      { h: "#/questions", ic: "❓", label: "Question Bank", roles: ["super_admin", "trainer"] },
      { h: "#/ai", ic: "🤖", label: "AI Assistant", roles: ["super_admin", "trainer"] },
      { h: "#/reports", ic: "📈", label: "Reports", roles: ["super_admin", "trainer", "dept_manager"] },
      { h: "#/users", ic: "👥", label: "Users", roles: ["super_admin"] },
      { h: "#/departments", ic: "🏢", label: "Departments", roles: ["super_admin"] },
    ],
    footer: [
      { h: "#/settings", ic: "⚙️", label: "Settings" },
    ],
  };

  // route -> which roles may access (defense in depth alongside nav)
  const GUARD = {
    "users": ["super_admin"], "departments": ["super_admin"],
    "questions": ["super_admin", "trainer"], "ai": ["super_admin", "trainer"],
    "live-host": ["super_admin", "trainer"],
    "reports": ["super_admin", "trainer", "dept_manager"],
    "materials": ["super_admin", "trainer", "dept_manager"],
    "upload-material": ["super_admin", "trainer", "dept_manager"],
    "assign-material": ["super_admin", "trainer", "dept_manager"],
    "ai-material": ["super_admin", "trainer"],
  };

  /* =========================================================
     LOGIN
     ========================================================= */
  function renderLogin() {
    const demo = [
      { r: "Super Admin", e: "admin@solidxpress.com", p: "admin123" },
      { r: "Trainer", e: "trainer@solidxpress.com", p: "trainer123" },
      { r: "Dept Manager", e: "csmanager@solidxpress.com", p: "manager123" },
      { r: "Staff", e: "weijie@solidxpress.com", p: "staff123" },
    ];
    app.innerHTML = `
      <div class="login-wrap">
        <div class="login-hero">
          <div class="glow"></div>
          <div>
            <div class="brand" style="padding:0">
              <div class="logo">SX</div>
              <div class="name" style="color:#fff">Solid Xpress Academy<small>Solid Xpress M Sdn Bhd</small></div>
            </div>
            <h1 style="margin-top:40px">Learn. Play.<br>Improve. Grow.</h1>
            <p style="opacity:.85;max-width:420px">The internal training academy for total logistics — gamified learning, live quiz challenges and real performance tracking.</p>
            <ul>
              <li><span class="dot">🚀</span> Interactive live quiz competitions</li>
              <li><span class="dot">📚</span> SOP & department-based training</li>
              <li><span class="dot">🏆</span> Points, badges & leaderboards</li>
              <li><span class="dot">🎓</span> Certificates on completion</li>
            </ul>
          </div>
          <div style="opacity:.7;font-size:13px">3S Promise — Stable · Safe · Speedy</div>
        </div>
        <div class="login-panel">
          <div class="login-card card">
            <div class="brand" style="padding:0 0 14px"><div class="logo">SX</div><div class="name">Solid Xpress Academy<small>Sign in to continue</small></div></div>
            <h2>Welcome back</h2>
            <p class="muted small mb">Sign in with your staff account.</p>
            <label class="field">Email</label>
            <input class="input mb" id="loginEmail" placeholder="you@solidxpress.com" value="admin@solidxpress.com">
            <label class="field">Password</label>
            <input class="input" id="loginPass" type="password" placeholder="••••••••" value="admin123">
            <button class="btn block lg mt" id="loginBtn">Sign In →</button>
            <div class="mt"><div class="section-title mb">Quick demo login</div>
              <div class="role-picker">
                ${demo.map((d) => `<button class="role-chip" data-email="${d.e}" data-pass="${d.p}">${d.r}</button>`).join("")}
              </div>
            </div>
          </div>
        </div>
      </div>`;

    const doLogin = () => {
      const res = S.login(document.getElementById("loginEmail").value, document.getElementById("loginPass").value);
      if (!res.ok) return SXA.toast(res.error, "err");
      SXA.toast("Welcome, " + res.user.name.split(" ")[0] + "!", "ok");
      location.hash = "#/dashboard"; renderShell();
    };
    document.getElementById("loginBtn").addEventListener("click", doLogin);
    document.getElementById("loginPass").addEventListener("keydown", (e) => { if (e.key === "Enter") doLogin(); });
    document.querySelectorAll(".role-chip").forEach((c) => c.addEventListener("click", () => {
      document.getElementById("loginEmail").value = c.dataset.email;
      document.getElementById("loginPass").value = c.dataset.pass;
      document.querySelectorAll(".role-chip").forEach((x) => x.classList.remove("active"));
      c.classList.add("active");
    }));
  }

  /* =========================================================
     SHELL
     ========================================================= */
  function navSection(items, role, label) {
    const visible = items.filter((i) => !i.roles || i.roles.includes(role));
    if (!visible.length) return "";
    const cur = location.hash || "#/dashboard";
    return `${label ? `<div class="nav-group"><div class="lbl">${label}</div>` : `<div class="nav-group">`}
      ${visible.map((i) => `<a class="nav-item ${cur.startsWith(i.h) ? "active" : ""}" href="${i.h}">
        <span class="ic">${i.ic}</span>${esc(i.label)}${i.badge ? `<span class="nav-badge">${i.badge}</span>` : ""}</a>`).join("")}
    </div>`;
  }

  function renderShell() {
    const u = S.currentUser();
    if (!u) return renderLogin();
    const unread = S.notificationsOf(u.id).filter((n) => !n.read).length;

    app.innerHTML = `
      <div class="shell">
        <aside class="sidebar" id="sidebar">
          <div class="brand"><div class="logo">SX</div><div class="name">Solid Xpress<small>Academy</small></div></div>
          ${navSection(NAV.common, u.role)}
          ${navSection(NAV.live, u.role, "Live")}
          ${navSection(NAV.manage, u.role, "Manage")}
          ${navSection(NAV.footer, u.role, "")}
        </aside>
        <div id="scrim"></div>
        <main class="main">
          <div class="topbar">
            <button class="icon-btn hamburger" id="hamburger">☰</button>
            <div><h1 id="pageTitle">Dashboard</h1><div class="sub" id="pageSub"></div></div>
            <div class="spacer"></div>
            <a class="icon-btn" href="#/notifications" title="Notifications">🔔${unread ? `<span class="cnt">${unread}</span>` : ""}</a>
            <div class="row center" style="gap:10px">
              <div style="text-align:right" class="no-print"><div class="small b">${esc(u.name)}</div><div class="tiny muted">${esc(S.role(u.role).name)}</div></div>
              <div class="avatar" style="background:${u.avatarColor}" id="avatarBtn" title="Sign out">${SXA.initials(u.name)}</div>
            </div>
          </div>
          <div class="content" id="content"></div>
        </main>
      </div>`;

    document.getElementById("avatarBtn").addEventListener("click", () => {
      if (confirm("Sign out of Solid Xpress Academy?")) { S.logout(); location.hash = "#/login"; renderLogin(); }
    });
    const ham = document.getElementById("hamburger");
    ham.addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open"));
    document.getElementById("scrim").addEventListener("click", () => document.getElementById("sidebar").classList.remove("open"));
    document.querySelectorAll(".nav-item").forEach((n) => n.addEventListener("click", () =>
      document.getElementById("sidebar").classList.remove("open")));

    renderRoute();
  }

  /* =========================================================
     ROUTER
     ========================================================= */
  function parseHash() {
    const raw = (location.hash || "#/dashboard").replace(/^#\//, "");
    const [pathQ] = [raw];
    const [path, qs] = pathQ.split("?");
    const parts = path.split("/");
    const query = {};
    if (qs) qs.split("&").forEach((kv) => { const [k, v] = kv.split("="); query[k] = decodeURIComponent(v || ""); });
    return { name: parts[0] || "dashboard", id: parts[1] || null, query };
  }

  function renderRoute() {
    const u = S.currentUser();
    if (!u) return renderLogin();
    const { name, id, query } = parseHash();

    // access guard (result-manipulation / unauthorized-edit protection)
    if (GUARD[name] && !GUARD[name].includes(u.role)) {
      SXA.toast("You don't have access to that page.", "err");
      location.hash = "#/dashboard"; return;
    }

    const pageFn = SXA.pages[name] || SXA.pages.dashboard;
    let out;
    try { out = pageFn({ id, query }); }
    catch (e) { console.error(e); out = { title: "Error", html: `<div class="empty">Something went wrong.<br><span class="tiny">${esc(e.message)}</span></div>` }; }

    const content = document.getElementById("content");
    if (!content) return renderShell();
    content.innerHTML = out.html;
    const pt = document.getElementById("pageTitle"); if (pt) pt.textContent = out.title || "";
    const ps = document.getElementById("pageSub"); if (ps) ps.textContent = out.subtitle || "";

    // highlight active nav
    document.querySelectorAll(".nav-item").forEach((n) => {
      n.classList.toggle("active", (location.hash || "").startsWith(n.getAttribute("href")));
    });

    if (out.mount) out.mount();
    window.scrollTo(0, 0);
  }

  /* ---- helpers exposed for pages ---- */
  SXA.render = renderRoute;               // re-render current route (after data change)
  SXA.refreshChrome = renderShell;        // rebuild shell (notif badge, profile)

  /* ---- routing events ---- */
  window.addEventListener("hashchange", () => {
    if ((location.hash || "").startsWith("#/login") || !S.currentUser()) return renderLogin();
    // if the shell isn't present (e.g. after login), build it
    if (!document.getElementById("content")) renderShell();
    else renderRoute();
  });

  /* ---- boot ---- */
  if (S.currentUser() && !(location.hash || "").startsWith("#/login")) {
    if (!location.hash) location.hash = "#/dashboard";
    renderShell();
  } else {
    renderLogin();
  }
})();

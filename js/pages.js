/* ============================================================
   Solid Xpress Academy — Page renderers
   Each page is a function(params) -> { title, subtitle, html, mount? }
   `mount` runs after the HTML is injected, to wire up interactivity.
   ============================================================ */
window.SXA = window.SXA || {};
SXA.pages = {};

(function () {
  const S = SXA.store;
  const esc = SXA.esc;
  const go = (h) => (location.hash = h);

  /* helper: stat card */
  function stat(icon, cls, value, label) {
    return `<div class="card"><div class="stat">
      <div class="ic ${cls}">${icon}</div>
      <div><div class="v">${value}</div><div class="l">${esc(label)}</div></div>
    </div></div>`;
  }

  /* =========================================================
     DASHBOARD (role-aware)
     ========================================================= */
  SXA.pages.dashboard = function () {
    const u = S.currentUser();
    if (u.role === "staff") return staffDashboard(u);
    if (u.role === "dept_manager") return deptDashboard(u);
    return mgmtDashboard(u); // super_admin + trainer
  };

  function mgmtDashboard(u) {
    const staff = S.all("users").filter((x) => x.role === "staff");
    const courses = S.all("courses");
    const attempts = S.all("quiz_attempts");
    const avg = attempts.length ? Math.round(attempts.reduce((s, a) => s + a.score, 0) / attempts.length) : 0;
    const completed = (S.db.enrollments || []).filter((e) => ["Completed", "Passed", "Certificate issued"].includes(e.status)).length;
    const top = S.leaderboard().slice(0, 10);
    const deptLb = S.deptLeaderboard();
    const games = S.all("live_games");
    const redemptions = S.all("reward_redemptions");

    // weakest topics: questions most answered wrongly (from live_game_answers + quiz)
    const weak = weakestTopics().slice(0, 5);

    const html = `
      <div class="grid c4">
        ${stat("👥", "b1", staff.length, "Total staff")}
        ${stat("📚", "b5", courses.length, "Courses")}
        ${stat("✅", "b3", completed, "Completed trainings")}
        ${stat("📊", "b2", avg + "%", "Average score")}
      </div>

      <div class="grid c2 mt">
        <div class="card">
          <div class="row between center mb"><h3>🏆 Top 10 Learners</h3><a href="#/leaderboard" class="small">View all</a></div>
          <table class="tbl"><thead><tr><th>#</th><th>Name</th><th>Dept</th><th>Points</th></tr></thead><tbody>
            ${top.map((r) => `<tr><td class="b">${r.rank}</td><td>${esc(r.name)}</td>
              <td class="muted small">${esc(S.dept(r.dept).name)}</td><td class="b">${r.points.toLocaleString()}</td></tr>`).join("") || emptyRow(4)}
          </tbody></table>
        </div>
        <div class="card">
          <h3 class="mb">🏢 Department Ranking</h3>
          <table class="tbl"><thead><tr><th>Dept</th><th>Members</th><th>Avg</th><th>Points</th></tr></thead><tbody>
            ${deptLb.slice(0, 8).map((d) => `<tr><td>${d.dept.icon} ${esc(d.dept.name)}</td>
              <td>${d.members}</td><td>${d.avgScore}%</td><td class="b">${d.points.toLocaleString()}</td></tr>`).join("")}
          </tbody></table>
        </div>
      </div>

      <div class="grid c2 mt">
        <div class="card">
          <h3 class="mb">⚠️ Weakest Training Topics</h3>
          ${weak.length ? `<table class="tbl"><thead><tr><th>Topic</th><th>Wrong answers</th></tr></thead><tbody>
            ${weak.map((w) => `<tr><td>${esc(w.topic)}</td><td><span class="pill rose">${w.wrong} wrong</span></td></tr>`).join("")}
          </tbody></table>` : `<p class="muted small">Not enough quiz data yet — run a few quizzes or live games.</p>`}
        </div>
        <div class="card">
          <h3 class="mb">🎮 Live Game History</h3>
          ${games.length ? `<table class="tbl"><thead><tr><th>Quiz</th><th>PIN</th><th>Players</th><th>When</th></tr></thead><tbody>
            ${games.slice(-6).reverse().map((g) => `<tr><td>${esc(g.title)}</td><td class="b">${g.pin}</td>
              <td>${(S.all("live_game_participants").filter((p) => p.gameId === g.id)).length}</td>
              <td class="muted small">${SXA.fmtDate(g.createdAt)}</td></tr>`).join("")}
          </tbody></table>` : `<p class="muted small">No live games yet. <a href="#/live-host">Start one →</a></p>`}
        </div>
      </div>

      <div class="grid c3 mt">
        <div class="card"><h3 class="mb">🎁 Reward Redemptions</h3>
          <div class="row between"><span class="muted">Pending</span><b>${redemptions.filter((r) => r.status === "Pending").length}</b></div>
          <div class="row between"><span class="muted">Approved</span><b>${redemptions.filter((r) => r.status === "Approved").length}</b></div>
          <div class="row between"><span class="muted">Issued</span><b>${redemptions.filter((r) => r.status === "Issued").length}</b></div>
          <a class="btn ghost sm mt" href="#/rewards">Manage rewards</a>
        </div>
        <div class="card"><h3 class="mb">🤖 AI Assistant</h3>
          <p class="muted small">Generate quiz questions from an uploaded SOP or training text.</p>
          <a class="btn amber sm mt" href="#/ai">Open AI Generator</a>
        </div>
        <div class="card"><h3 class="mb">📈 Reports</h3>
          <p class="muted small">Export progress, performance, and weak-topic analysis to CSV.</p>
          <a class="btn ghost sm mt" href="#/reports">Open Reports</a>
        </div>
      </div>
      ${SXA.materials ? SXA.materials.dashboardWidgetsHtml() : ""}`;
    return { title: "Management Dashboard", subtitle: "Company-wide training performance", html };
  }

  function deptDashboard(u) {
    const members = S.all("users").filter((x) => x.dept === u.dept && x.role === "staff");
    const lb = S.leaderboard({ dept: u.dept });
    const attempts = S.all("quiz_attempts").filter((a) => members.some((m) => m.id === a.userId));
    const avg = attempts.length ? Math.round(attempts.reduce((s, a) => s + a.score, 0) / attempts.length) : 0;
    const enr = (S.db.enrollments || []).filter((e) => members.some((m) => m.id === e.userId));
    const completedRate = enr.length ? Math.round(enr.filter((e) => ["Completed", "Passed", "Certificate issued"].includes(e.status)).length / enr.length * 100) : 0;
    const overdue = members.filter((m) => (S.db.enrollments || []).some((e) => e.userId === m.id && e.status === "In progress"));

    const html = `
      <div class="grid c4">
        ${stat(S.dept(u.dept).icon, "b1", members.length, "Team members")}
        ${stat("📊", "b2", avg + "%", "Average score")}
        ${stat("✅", "b3", completedRate + "%", "Completion rate")}
        ${stat("⏰", "b4", overdue.length, "In progress / overdue")}
      </div>
      <div class="grid c2 mt">
        <div class="card">
          <h3 class="mb">🏆 ${esc(S.dept(u.dept).name)} Leaderboard</h3>
          <table class="tbl"><thead><tr><th>#</th><th>Name</th><th>Points</th><th>Badges</th></tr></thead><tbody>
            ${lb.map((r) => `<tr><td class="b">${r.rank}</td><td>${esc(r.name)}</td>
              <td class="b">${r.points.toLocaleString()}</td><td>${r.badges} 🏅</td></tr>`).join("") || emptyRow(4)}
          </tbody></table>
        </div>
        <div class="card">
          <h3 class="mb">👥 Team Progress</h3>
          <table class="tbl"><thead><tr><th>Staff</th><th>Courses</th><th>Status</th></tr></thead><tbody>
            ${members.map((m) => {
              const es = (S.db.enrollments || []).filter((e) => e.userId === m.id);
              const done = es.filter((e) => ["Completed", "Passed", "Certificate issued"].includes(e.status)).length;
              return `<tr><td>${esc(m.name)}</td><td>${done}/${es.length}</td>
                <td>${es.length ? SXA.statusPill(es[es.length - 1].status) : '<span class="pill gray">No training</span>'}</td></tr>`;
            }).join("")}
          </tbody></table>
        </div>
      </div>
      <div class="card mt">
        <h3 class="mb">🔎 Weak Knowledge Areas & Recommended Retraining</h3>
        ${recommendRetraining(members)}
      </div>`;
    return { title: S.dept(u.dept).name + " — Department Dashboard", subtitle: "Track your team's learning", html };
  }

  function staffDashboard(u) {
    const pts = S.pointsOf(u.id);
    const bal = S.pointsBalance(u.id);
    const badges = S.badgesOf(u.id);
    const lb = S.leaderboard();
    const myRank = (lb.find((r) => r.userId === u.id) || {}).rank || "—";
    const enr = (S.db.enrollments || []).filter((e) => e.userId === u.id);
    const assigned = assignedCourses(u);
    const certs = S.all("certificates").filter((c) => c.userId === u.id);

    const html = `
      <div class="grid c4">
        ${stat("⭐", "b2", pts.toLocaleString(), "Total points")}
        ${stat("🏅", "b4", badges.length, "Badges earned")}
        ${stat("📈", "b1", "#" + myRank, "Your ranking")}
        ${stat("🎓", "b3", certs.length, "Certificates")}
      </div>

      <div class="card mt">
        <div class="row between center mb"><h3>📚 Your Assigned Training</h3><a href="#/courses" class="small">Course library →</a></div>
        <div class="grid c3">
          ${assigned.slice(0, 6).map((c) => courseCard(c, u)).join("") || `<p class="muted">No courses assigned yet.</p>`}
        </div>
      </div>

      <div class="grid c2 mt">
        <div class="card">
          <h3 class="mb">🎮 Upcoming / Join a Live Game</h3>
          <p class="muted small">Got a game PIN from your trainer? Jump into a live quiz challenge.</p>
          <a class="btn amber mt" href="#/live-join">Join Live Game →</a>
        </div>
        <div class="card">
          <h3 class="mb">🏅 Recent Badges</h3>
          <div class="row wrap">
            ${badges.slice(-6).map((b) => `<div class="badge-tile" style="flex:1;min-width:90px"><div class="em">${b.emoji}</div><div class="nm">${esc(b.name)}</div></div>`).join("") || `<p class="muted small">Complete courses and quizzes to earn badges!</p>`}
          </div>
          <a class="btn ghost sm mt" href="#/badges">View all badges</a>
        </div>
      </div>`;
    return { title: "Welcome back, " + u.name.split(" ")[0] + " 👋", subtitle: "Learn. Play. Improve. Grow.", html };
  }

  /* =========================================================
     COURSE LIBRARY
     ========================================================= */
  SXA.pages.courses = function () {
    const u = S.currentUser();
    const isMgr = ["super_admin", "trainer"].includes(u.role);
    let courses = S.all("courses");
    if (u.role === "staff") courses = courses.filter((c) => c.status === "Published");

    const cats = S.all("categories");
    const html = `
      <div class="row between center wrap mb">
        <div class="row wrap center" style="gap:8px">
          <input class="input" id="courseSearch" placeholder="🔎 Search courses…" style="width:240px" />
          <select class="input" id="courseCat" style="width:200px">
            <option value="">All categories</option>
            ${cats.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}
          </select>
        </div>
        ${isMgr ? `<button class="btn" id="newCourse">➕ Create Course</button>` : ""}
      </div>
      <div class="grid c3" id="courseGrid">
        ${courses.map((c) => courseCard(c, u, isMgr)).join("")}
      </div>`;

    function mount() {
      const grid = document.getElementById("courseGrid");
      const search = document.getElementById("courseSearch");
      const catSel = document.getElementById("courseCat");
      function refresh() {
        const q = search.value.toLowerCase();
        const cat = catSel.value;
        const filtered = courses.filter((c) =>
          (!q || c.title.toLowerCase().includes(q)) && (!cat || c.category === cat));
        grid.innerHTML = filtered.map((c) => courseCard(c, u, isMgr)).join("") ||
          `<div class="empty" style="grid-column:1/-1"><div class="em">🔍</div>No courses match.</div>`;
      }
      search.addEventListener("input", refresh);
      catSel.addEventListener("change", refresh);
      const nc = document.getElementById("newCourse");
      if (nc) nc.addEventListener("click", () => courseEditorModal());
    }
    return { title: "Course Library", subtitle: "Browse and start your training", html, mount };
  };

  function courseCard(c, u, isMgr) {
    const enr = S.enrollment(u.id, c.id);
    const status = enr ? enr.status : "Not started";
    const cat = S.category(c.category);
    return `<div class="card course-card" data-course="${c.id}">
      <div class="banner ${c.gradient}">
        <span class="cat pill">${esc(cat.name)}</span>
        <span class="emoji">${c.emoji || "📘"}</span>
      </div>
      <div class="body">
        <h4>${esc(c.title)}</h4>
        <div class="meta"><span>⏱ ${c.estMinutes} min</span><span>🎯 Pass ${c.passingScore}%</span><span>${c.modules.length} lessons</span></div>
        <div class="row between center mt">
          ${u.role === "staff" ? SXA.statusPill(status) : SXA.statusPill(c.status)}
          <a class="btn sm" href="#/course/${c.id}">${u.role === "staff" ? (status === "Not started" ? "Start" : "Continue") : "Open"}</a>
        </div>
      </div>
    </div>`;
  }

  /* =========================================================
     COURSE DETAIL
     ========================================================= */
  SXA.pages.course = function (params) {
    const u = S.currentUser();
    const c = S.get("courses", params.id);
    if (!c) return { title: "Not found", html: `<div class="empty">Course not found.</div>` };
    const enr = S.enrollment(u.id, c.id);
    const status = enr ? enr.status : "Not started";
    const quiz = c.quizId ? S.get("quizzes", c.quizId) : null;
    const isMgr = ["super_admin", "trainer"].includes(u.role);

    const html = `
      <div class="card pad-0" style="overflow:hidden">
        <div class="banner ${c.gradient}" style="height:130px;display:flex;align-items:center;padding:24px">
          <span style="font-size:56px">${c.emoji || "📘"}</span>
          <div style="color:#fff;margin-left:18px">
            <div class="pill">${esc(S.category(c.category).name)}</div>
            <h2 style="margin-top:8px">${esc(c.title)}</h2>
          </div>
        </div>
        <div style="padding:20px">
          <p>${esc(c.objective)}</p>
          <div class="row wrap mt" style="gap:8px">
            <span class="pill blue">⏱ ${c.estMinutes} min</span>
            <span class="pill">🎯 Passing ${c.passingScore}%</span>
            <span class="pill ${c.certificate ? "green" : "gray"}">🎓 ${c.certificate ? "Certificate" : "No certificate"}</span>
            ${u.role === "staff" ? SXA.statusPill(status) : SXA.statusPill(c.status)}
          </div>
        </div>
      </div>

      <div class="grid c2 mt">
        <div class="col">
          <div class="card">
            <h3 class="mb">📖 Lessons</h3>
            ${c.modules.map((m, i) => `
              <div class="row between center" style="padding:11px 0;border-bottom:1px solid var(--line)">
                <div><b>${i + 1}. ${esc(m.title)}</b><div class="muted tiny">⏱ ${m.minutes} min</div></div>
                <button class="btn ghost sm" data-lesson="${m.id}">Read</button>
              </div>`).join("")}
          </div>
          <div class="card">
            <h3 class="mb">🎯 Key Learning Points</h3>
            <ul style="padding-left:18px">${(c.keyPoints || []).map((k) => `<li class="mb">${esc(k)}</li>`).join("")}</ul>
          </div>
          <div class="card">
            <h3 class="mb">📎 Training Materials</h3>
            ${SXA.materials ? SXA.materials.courseMaterialsBlock(c, u) : `<p class="muted small">Training Material module not loaded.</p>`}
          </div>
        </div>

        <div class="col">
          <div class="card">
            <h3 class="mb">📝 Quiz</h3>
            ${quiz ? `<p class="muted small mb">${quiz.questionIds.length} questions · pass ${c.passingScore}% · ${quiz.allowRetry ? "retries allowed" : "single attempt"}</p>
              ${u.role === "staff"
                ? `<button class="btn green block" id="startQuiz">▶ Take Quiz</button>`
                : `<button class="btn ghost block" id="previewQuiz">👁 Preview Quiz</button>`}` :
              `<p class="muted small">No quiz attached.</p>`}
          </div>
          ${u.role === "staff" ? `<div class="card">
            <h3 class="mb">Your progress</h3>
            <div class="row between mb"><span class="muted">Status</span>${SXA.statusPill(status)}</div>
            ${renderAttempts(u.id, c.id)}
            ${["Passed", "Certificate issued"].includes(status) && c.certificate
              ? `<a class="btn amber block mt" href="#/certificates">🎓 Get Certificate</a>` : ""}
          </div>` : `<div class="card">
            <h3 class="mb">Manage</h3>
            <button class="btn ghost block mb" id="editCourse">✏ Edit Course</button>
            <button class="btn ghost block mb" id="assignCourse">👥 Assign to Staff / Dept</button>
            <a class="btn ghost block" href="#/questions">❓ Question Bank</a>
          </div>`}
        </div>
      </div>`;

    function mount() {
      document.querySelectorAll("[data-lesson]").forEach((b) =>
        b.addEventListener("click", () => {
          const m = c.modules.find((x) => x.id === b.dataset.lesson);
          if (status === "Not started" && u.role === "staff") S.setEnrollment(u.id, c.id, "In progress");
          SXA.modal({ title: m.title, wide: true, body: `<div style="white-space:pre-wrap;line-height:1.6">${esc(m.text)}</div>` });
        }));
      const sq = document.getElementById("startQuiz");
      if (sq) sq.addEventListener("click", () => go("#/quiz/" + c.quizId));
      const pq = document.getElementById("previewQuiz");
      if (pq) pq.addEventListener("click", () => go("#/quiz/" + c.quizId + "?preview=1"));
      const ec = document.getElementById("editCourse");
      if (ec) ec.addEventListener("click", () => courseEditorModal(c));
      const ac = document.getElementById("assignCourse");
      if (ac) ac.addEventListener("click", () => assignModal(c));
    }
    return { title: c.title, subtitle: "Course detail", html, mount };
  };

  function renderAttempts(userId, courseId) {
    const atts = S.attemptsOf(userId, courseId);
    if (!atts.length) return `<p class="muted small">No attempts yet.</p>`;
    return `<table class="tbl"><thead><tr><th>Attempt</th><th>Score</th><th>Result</th></tr></thead><tbody>
      ${atts.map((a, i) => `<tr><td>#${i + 1}</td><td class="b">${a.score}%</td><td>${a.passed ? '<span class="pill green">Passed</span>' : '<span class="pill rose">Failed</span>'}</td></tr>`).join("")}
    </tbody></table>`;
  }

  /* =========================================================
     SELF-PACED QUIZ ENGINE
     ========================================================= */
  SXA.pages.quiz = function (params) {
    const u = S.currentUser();
    const quiz = S.get("quizzes", params.id);
    if (!quiz) return { title: "Quiz", html: `<div class="empty">Quiz not found.</div>` };
    const preview = params.query && params.query.preview;
    const qs = quiz.questionIds.map((id) => S.get("questions", id)).filter(Boolean);
    const course = quiz.course ? S.get("courses", quiz.course) : null;
    const material = quiz.material ? S.get("training_materials", quiz.material) : null;

    // quiz runtime state
    let idx = 0, correctCount = 0, answers = [];

    const html = `<div class="quiz-shell" id="quizShell"></div>`;

    function renderQuestion() {
      const shell = document.getElementById("quizShell");
      const q = qs[idx];
      shell.innerHTML = `
        <div class="q-progress">
          <div class="bar grow"><span style="width:${(idx) / qs.length * 100}%"></span></div>
          <span class="small b nowrap">Q ${idx + 1} / ${qs.length}</span>
        </div>
        <div class="card q-card">
          <div class="row between center mb">
            <span class="pill blue">${esc(q.topic || "General")}</span>
            <span class="pill ${diffColor(q.difficulty)}">${esc(q.difficulty)}</span>
          </div>
          <div class="q-text">${esc(q.text)}</div>
          <div id="qArea"></div>
          <div id="qExplain"></div>
          <div class="row between center mt" id="qFoot" style="display:none">
            <span id="qResult" class="b"></span>
            <button class="btn" id="nextBtn">${idx + 1 < qs.length ? "Next →" : "Finish"}</button>
          </div>
        </div>`;
      const area = document.getElementById("qArea");
      if (q.type === "short") {
        area.innerHTML = `<input class="input" id="shortAns" placeholder="Type your answer…" />
          <button class="btn mt" id="submitShort">Submit</button>`;
        document.getElementById("submitShort").addEventListener("click", () => {
          const val = (document.getElementById("shortAns").value || "").toLowerCase().trim();
          const correct = val && String(q.answer).toLowerCase().split(/\s+/).some((w) => val.includes(w)) && val.length > 4;
          reveal(correct, q);
        });
      } else {
        area.className = "opts";
        area.innerHTML = q.options.map((o, i) =>
          `<button class="opt k${i}" data-opt="${i}"><span class="k">${String.fromCharCode(65 + i)}</span><span>${esc(o)}</span></button>`).join("");
        area.querySelectorAll("[data-opt]").forEach((b) =>
          b.addEventListener("click", () => {
            const chosen = +b.dataset.opt;
            reveal(chosen === q.answer, q, chosen);
          }));
      }
    }

    function reveal(correct, q, chosen) {
      answers.push({ qId: q.id, correct });
      if (correct) correctCount++;
      // lock + colour
      const area = document.getElementById("qArea");
      area.querySelectorAll(".opt").forEach((el) => {
        el.classList.add("disabled");
        const i = +el.dataset.opt;
        if (i === q.answer) el.classList.add("correct");
        else if (i === chosen) el.classList.add("wrong");
      });
      const si = document.getElementById("shortAns");
      if (si) si.disabled = true;
      const submitShort = document.getElementById("submitShort");
      if (submitShort) submitShort.disabled = true;

      document.getElementById("qResult").innerHTML = correct
        ? '<span style="color:var(--emerald-600)">✅ Correct!</span>'
        : '<span style="color:var(--rose-500)">❌ Not quite</span>';
      if (quiz.showAnswers) {
        document.getElementById("qExplain").innerHTML =
          `<div class="explain"><b>💡 Explanation:</b> ${esc(q.explain)}${q.type === "short" ? `<br><span class="muted small">Model answer: ${esc(q.answer)}</span>` : ""}</div>`;
      }
      document.getElementById("qFoot").style.display = "flex";
      document.getElementById("nextBtn").addEventListener("click", () => {
        idx++;
        if (idx < qs.length) renderQuestion(); else finish();
      });
    }

    function finish() {
      const score = Math.round(correctCount / qs.length * 100);
      const passThreshold = course ? course.passingScore : (material ? material.passing_score || 70 : 70);
      const passed = score >= passThreshold;
      const shell = document.getElementById("quizShell");

      if (!preview) {
        // record attempt
        S.insert("quiz_attempts", { id: S.uid("att"), userId: u.id, quizId: quiz.id, courseId: quiz.course, score, passed, mode: "self", createdAt: S.now() });
        // points: 100 per correct + 300 pass bonus + 200 if >=90
        let earned = correctCount * 100 + (passed ? 300 : 0) + (score >= 90 ? 200 : 0);
        S.addPoints(u.id, earned, "Self-paced quiz: " + quiz.title);
        if (course) {
          S.setEnrollment(u.id, course.id, passed ? "Passed" : "Failed");
          if (passed && course.certificate && !S.all("certificates").some((c) => c.userId === u.id && c.courseId === course.id)) {
            S.insert("certificates", S.makeCert(u.id, course.id, score));
            S.notify(u.id, "Certificate ready", `Your certificate for '${course.title}' is ready.`, "cert");
            S.setEnrollment(u.id, course.id, "Certificate issued");
          }
        } else if (material && SXA.materials) {
          SXA.materials.onQuizFinished(material.id, u.id, score, passed);
        }
        SXA.checkBadges(u.id);
        SXA.refreshChrome && SXA.refreshChrome();
      }

      shell.innerHTML = `<div class="card text-c" style="padding:36px">
        <div style="font-size:64px">${passed ? "🎉" : "💪"}</div>
        <h2>${passed ? "Great job!" : "Keep going!"}</h2>
        <p class="muted">${preview ? "Preview mode — no score recorded." : "You scored"}</p>
        <div style="font-size:52px;font-weight:900;color:${passed ? "var(--emerald-600)" : "var(--rose-500)"}">${score}%</div>
        <p class="muted">${correctCount} of ${qs.length} correct${!preview ? ` · +${correctCount * 100 + (passed ? 300 : 0) + (score >= 90 ? 200 : 0)} pts` : ""}</p>
        <div class="row center mt" style="justify-content:center;gap:10px">
          ${quiz.allowRetry && !preview ? `<button class="btn ghost" id="retry">🔁 Retry</button>` : ""}
          ${course ? `<a class="btn" href="#/course/${course.id}">Back to course</a>` : material ? `<a class="btn" href="#/material/${material.id}">Back to material</a>` : `<a class="btn" href="#/dashboard">Back to dashboard</a>`}
        </div>
      </div>`;
      const r = document.getElementById("retry");
      if (r) r.addEventListener("click", () => { idx = 0; correctCount = 0; answers = []; renderQuestion(); });
    }

    return {
      title: quiz.title, subtitle: preview ? "Preview mode" : "Self-paced quiz",
      html, mount: renderQuestion,
    };
  };

  function diffColor(d) { return { beginner: "green", intermediate: "blue", advanced: "amber", expert: "rose" }[d] || "gray"; }

  /* =========================================================
     LEADERBOARD
     ========================================================= */
  SXA.pages.leaderboard = function () {
    const u = S.currentUser();
    const indiv = S.leaderboard();
    const dept = S.deptLeaderboard();
    const podium = indiv.slice(0, 3);
    const html = `
      <div class="card mb">
        <div class="podium">
          ${[podium[1], podium[0], podium[2]].map((p, i) => {
            if (!p) return "";
            const place = p === podium[0] ? 1 : p === podium[1] ? 2 : 3;
            return `<div class="col"><div class="avatar" style="margin:0 auto 8px;width:54px;height:54px;background:${p.avatarColor}">${SXA.initials(p.name)}</div>
              <b>${esc(p.name.split(" ")[0])}</b><div class="muted tiny">${p.points.toLocaleString()} pts</div>
              <div class="bar p${place}">${place === 1 ? "👑" : place === 2 ? "🥈" : "🥉"}</div></div>`;
          }).join("")}
        </div>
      </div>
      <div class="grid c2">
        <div class="card">
          <h3 class="mb">👤 Individual Leaderboard (All-time)</h3>
          <table class="tbl"><thead><tr><th>#</th><th>Name</th><th>Dept</th><th>Points</th><th>🏅</th></tr></thead><tbody>
          ${indiv.map((r) => `<tr style="${r.userId === u.id ? "background:#eaf2fe" : ""}">
            <td class="b">${r.rank}</td><td>${esc(r.name)}${r.userId === u.id ? ' <span class="pill blue tiny">You</span>' : ""}</td>
            <td class="muted small">${esc(S.dept(r.dept).name)}</td>
            <td class="b">${r.points.toLocaleString()}</td><td>${r.badges}</td></tr>`).join("")}
          </tbody></table>
        </div>
        <div class="card">
          <h3 class="mb">🏢 Department Leaderboard</h3>
          <table class="tbl"><thead><tr><th>#</th><th>Dept</th><th>Members</th><th>Avg</th><th>Points</th></tr></thead><tbody>
          ${dept.map((d, i) => `<tr><td class="b">${i + 1}</td><td>${d.dept.icon} ${esc(d.dept.name)}</td>
            <td>${d.members}</td><td>${d.avgScore}%</td><td class="b">${d.points.toLocaleString()}</td></tr>`).join("")}
          </tbody></table>
        </div>
      </div>`;
    return { title: "Leaderboard", subtitle: "Individual · Department · All-time", html };
  };

  /* =========================================================
     BADGES
     ========================================================= */
  SXA.pages.badges = function () {
    const u = S.currentUser();
    const mine = new Set(S.badgesOf(u.id).map((b) => b.id));
    const all = S.all("badges");
    const html = `
      <p class="muted mb">You've earned <b>${mine.size}</b> of <b>${all.length}</b> badges. Complete courses, ace quizzes and win live games to unlock more!</p>
      <div class="grid c4">
        ${all.map((b) => `<div class="badge-tile ${mine.has(b.id) ? "" : "locked"}">
          <div class="em">${b.emoji}</div><div class="nm">${esc(b.name)}</div><div class="ds">${esc(b.desc)}</div>
          ${mine.has(b.id) ? '<div class="pill green tiny" style="margin-top:8px">Earned</div>' : '<div class="pill gray tiny" style="margin-top:8px">🔒 Locked</div>'}
        </div>`).join("")}
      </div>`;
    return { title: "Badges", subtitle: "Your achievement collection", html };
  };

  /* =========================================================
     REWARDS (redemption)
     ========================================================= */
  SXA.pages.rewards = function () {
    const u = S.currentUser();
    const isMgr = ["super_admin", "trainer"].includes(u.role);
    const bal = S.pointsBalance(u.id);
    const rewards = S.all("rewards");
    const reds = S.all("reward_redemptions");

    const mgmtSection = isMgr ? `
      <div class="card mt">
        <div class="row between center mb"><h3>🗂 Redemption Requests</h3>
          <button class="btn ghost sm" id="exportReds">⬇ Export</button></div>
        <table class="tbl"><thead><tr><th>Staff</th><th>Reward</th><th>Cost</th><th>Status</th><th>Action</th></tr></thead><tbody>
        ${reds.length ? reds.slice().reverse().map((r) => `<tr>
          <td>${esc(S.userName(r.userId))}</td><td>${esc(r.rewardName)}</td><td>${r.cost}</td>
          <td>${SXA.statusPill(r.status)}</td>
          <td>${r.status === "Pending" ? `<button class="btn green sm" data-approve="${r.id}">Approve</button>
            <button class="btn danger sm" data-reject="${r.id}">Reject</button>`
            : r.status === "Approved" ? `<button class="btn sm" data-issue="${r.id}">Mark issued</button>`
            : `<span class="muted tiny">${r.note || "—"}</span>`}</td></tr>`).join("")
          : emptyRow(5)}
        </tbody></table>
      </div>` : "";

    const html = `
      <div class="card row between center">
        <div><div class="muted small">Your points balance</div><div style="font-size:32px;font-weight:900;color:var(--amber-500)">⭐ ${bal.toLocaleString()}</div></div>
        ${isMgr ? `<button class="btn" id="addReward">➕ Add Reward Item</button>` : `<a class="btn ghost" href="#/leaderboard">See rankings</a>`}
      </div>
      <div class="grid c4 mt">
        ${rewards.map((r) => `<div class="card text-c">
          <div style="font-size:44px">${r.emoji}</div>
          <div class="b mt">${esc(r.name)}</div>
          <div class="pill amber" style="margin:8px auto">⭐ ${r.cost.toLocaleString()}</div>
          <div class="muted tiny mb">Stock: ${r.stock >= 999 ? "∞" : r.stock}${r.approval ? " · needs approval" : ""}</div>
          ${u.role === "staff"
            ? `<button class="btn green block ${bal < r.cost || r.stock <= 0 ? "" : ""}" data-redeem="${r.id}" ${bal < r.cost || r.stock <= 0 ? "disabled" : ""}>${r.stock <= 0 ? "Out of stock" : "Redeem"}</button>`
            : `<button class="btn ghost sm block" data-editreward="${r.id}">Edit</button>`}
        </div>`).join("")}
      </div>
      ${mgmtSection}`;

    function mount() {
      document.querySelectorAll("[data-redeem]").forEach((b) => b.addEventListener("click", () => {
        const r = S.get("rewards", b.dataset.redeem);
        if (S.pointsBalance(u.id) < r.cost) return SXA.toast("Not enough points", "err");
        S.insert("reward_redemptions", { id: S.uid("rd"), userId: u.id, rewardId: r.id, rewardName: r.name, cost: r.cost,
          status: r.approval ? "Pending" : "Approved", createdAt: S.now() });
        if (r.stock < 999) S.update("rewards", r.id, { stock: r.stock - 1 });
        S.audit(u.id, "reward_redeem", r.name);
        SXA.toast(r.approval ? "Redemption submitted for approval" : "Redeemed! 🎉", "ok");
        SXA.render();
      }));
      document.querySelectorAll("[data-approve]").forEach((b) => b.addEventListener("click", () => {
        const rd = S.update("reward_redemptions", b.dataset.approve, { status: "Approved" });
        S.notify(rd.userId, "Reward approved", `Your "${rd.rewardName}" redemption was approved.`, "reward");
        SXA.toast("Approved", "ok"); SXA.render();
      }));
      document.querySelectorAll("[data-reject]").forEach((b) => b.addEventListener("click", () => {
        const reason = prompt("Reason for rejection?") || "Not approved";
        const rd = S.update("reward_redemptions", b.dataset.reject, { status: "Rejected", note: reason });
        S.notify(rd.userId, "Reward rejected", `Your "${rd.rewardName}" redemption was rejected: ${reason}`, "reward");
        SXA.toast("Rejected", "info"); SXA.render();
      }));
      document.querySelectorAll("[data-issue]").forEach((b) => b.addEventListener("click", () => {
        S.update("reward_redemptions", b.dataset.issue, { status: "Issued" });
        SXA.toast("Marked as issued", "ok"); SXA.render();
      }));
      const ar = document.getElementById("addReward");
      if (ar) ar.addEventListener("click", () => rewardModal());
      document.querySelectorAll("[data-editreward]").forEach((b) =>
        b.addEventListener("click", () => rewardModal(S.get("rewards", b.dataset.editreward))));
      const ex = document.getElementById("exportReds");
      if (ex) ex.addEventListener("click", () => SXA.exportCSV("reward_redemptions.csv",
        reds.map((r) => ({ staff: S.userName(r.userId), reward: r.rewardName, cost: r.cost, status: r.status, date: SXA.fmtDate(r.createdAt) }))));
    }
    return { title: "Rewards", subtitle: "Redeem your points", html, mount };
  };

  function rewardModal(reward) {
    const isEdit = !!reward;
    SXA.modal({
      title: isEdit ? "Edit Reward" : "Add Reward Item",
      body: `<label class="field">Name</label><input class="input mb" id="rwName" value="${esc(reward ? reward.name : "")}">
        <label class="field">Emoji</label><input class="input mb" id="rwEmoji" value="${esc(reward ? reward.emoji : "🎁")}">
        <div class="row"><div class="grow"><label class="field">Point cost</label><input class="input" id="rwCost" type="number" value="${reward ? reward.cost : 1000}"></div>
        <div class="grow"><label class="field">Stock</label><input class="input" id="rwStock" type="number" value="${reward ? reward.stock : 20}"></div></div>
        <label class="field mt"><input type="checkbox" id="rwApproval" ${reward && reward.approval ? "checked" : ""}> Requires management approval</label>`,
      foot: `<button class="btn ghost" data-close>Cancel</button><button class="btn" id="saveRw">Save</button>`,
      onMount(root, close) {
        root.querySelector("#saveRw").addEventListener("click", () => {
          const data = {
            name: root.querySelector("#rwName").value.trim(),
            emoji: root.querySelector("#rwEmoji").value.trim() || "🎁",
            cost: +root.querySelector("#rwCost").value || 0,
            stock: +root.querySelector("#rwStock").value || 0,
            approval: root.querySelector("#rwApproval").checked,
          };
          if (!data.name) return SXA.toast("Name required", "err");
          if (isEdit) S.update("rewards", reward.id, data);
          else S.insert("rewards", { id: S.uid("r"), ...data });
          close(); SXA.toast("Saved", "ok"); SXA.render();
        });
      },
    });
  }

  /* =========================================================
     CERTIFICATES
     ========================================================= */
  SXA.pages.certificates = function () {
    const u = S.currentUser();
    const isMgr = ["super_admin", "trainer"].includes(u.role);
    const certs = isMgr ? S.all("certificates") : S.all("certificates").filter((c) => c.userId === u.id);
    const html = certs.length ? `
      <div class="grid c2">
        ${certs.map((c) => `<div class="card">
          <div class="row between center">
            <div><b>${esc(c.courseTitle)}</b><div class="muted small">${esc(S.userName(c.userId))} · ${SXA.fmtDate(c.issuedAt)}</div>
              <div class="muted tiny">Cert No: ${c.certNo} · Score ${c.score}%</div></div>
            <button class="btn sm" data-cert="${c.id}">View / Print</button>
          </div>
        </div>`).join("")}
      </div>` : `<div class="empty"><div class="em">🎓</div>No certificates yet. Complete a course quiz to earn one!</div>`;

    function mount() {
      document.querySelectorAll("[data-cert]").forEach((b) =>
        b.addEventListener("click", () => showCertificate(S.get("certificates", b.dataset.cert))));
    }
    return { title: "Certificates", subtitle: "Your training achievements", html, mount };
  };

  function showCertificate(c) {
    SXA.modal({
      wide: true, title: "Certificate — " + c.certNo,
      body: `<div id="certPrint" class="cert">
        <div class="pill blue" style="position:absolute;top:18px;right:18px">Solid Xpress Academy</div>
        <div class="seal">🎓</div>
        <h1>Certificate of Completion</h1>
        <p class="muted">This certifies that</p>
        <div class="name">${esc(S.userName(c.userId))}</div>
        <p>has successfully completed the course</p>
        <h2 style="color:var(--navy-800);margin:8px 0">${esc(c.courseTitle)}</h2>
        <p class="muted">Department: ${esc(S.dept(c.dept).name)} · Score: ${c.score}% · ${SXA.fmtDate(c.issuedAt)}</p>
        <div class="sig-row">
          <div class="sig">${esc(c.authorizedBy)}<div class="muted tiny">Authorized by Management</div></div>
          <div class="sig">Cert No: ${c.certNo}<div class="muted tiny">Verify at Academy</div></div>
        </div>
      </div>`,
      foot: `<button class="btn ghost" data-close>Close</button><button class="btn" id="printCert">🖨 Print / Save PDF</button>`,
      onMount(root) {
        root.querySelector("#printCert").addEventListener("click", () => window.print());
      },
    });
  }

  /* =========================================================
     REPORTS
     ========================================================= */
  SXA.pages.reports = function () {
    const reports = [
      { id: "progress", name: "Staff Training Progress", icon: "📈" },
      { id: "deptperf", name: "Department Performance", icon: "🏢" },
      { id: "quiz", name: "Quiz Results", icon: "📝" },
      { id: "completion", name: "Course Completion", icon: "✅" },
      { id: "cert", name: "Certificates", icon: "🎓" },
      { id: "reward", name: "Reward Redemptions", icon: "🎁" },
      { id: "leaderboard", name: "Monthly Leaderboard", icon: "🏆" },
      { id: "weak", name: "Weak Topic Analysis", icon: "⚠️" },
      { id: "mat_upload", name: "Material Upload Report", icon: "📁" },
      { id: "mat_completion", name: "Staff Material Completion", icon: "✅" },
      { id: "mat_deptprogress", name: "Department Material Progress", icon: "🏢" },
      { id: "mat_video", name: "Video Watch Progress", icon: "🎬" },
      { id: "mat_overdue", name: "Overdue Training Report", icon: "⏰" },
      { id: "mat_aiquiz", name: "AI-Generated Quiz Report", icon: "🤖" },
    ];
    const html = `
      <p class="muted mb">Generate and export training reports as CSV. Open in Excel / Google Sheets.</p>
      <div class="grid c3">
        ${reports.map((r) => `<div class="card">
          <div style="font-size:30px">${r.icon}</div>
          <h4 class="mt">${esc(r.name)}</h4>
          <button class="btn ghost sm block mt" data-report="${r.id}">⬇ Export CSV</button>
        </div>`).join("")}
      </div>`;
    function mount() {
      document.querySelectorAll("[data-report]").forEach((b) =>
        b.addEventListener("click", () => exportReport(b.dataset.report)));
    }
    return { title: "Reports", subtitle: "Export training analytics", html, mount };
  };

  function exportReport(id) {
    if (id.startsWith("mat_")) return SXA.materials && SXA.materials.exportReport(id);
    let rows = [];
    const enr = S.db.enrollments || [];
    if (id === "progress") {
      rows = enr.map((e) => ({ staff: S.userName(e.userId), dept: S.dept((S.get("users", e.userId) || {}).dept).name,
        course: (S.get("courses", e.courseId) || {}).title, status: e.status, updated: SXA.fmtDate(e.updatedAt) }));
    } else if (id === "deptperf") {
      rows = S.deptLeaderboard().map((d) => ({ department: d.dept.name, members: d.members, avg_score: d.avgScore + "%", points: d.points }));
    } else if (id === "quiz") {
      rows = S.all("quiz_attempts").map((a) => ({ staff: S.userName(a.userId), course: (S.get("courses", a.courseId) || {}).title || "Live/Quiz",
        score: a.score + "%", result: a.passed ? "Pass" : "Fail", mode: a.mode, date: SXA.fmtDate(a.createdAt) }));
    } else if (id === "completion") {
      rows = S.all("courses").map((c) => {
        const es = enr.filter((e) => e.courseId === c.id);
        const done = es.filter((e) => ["Completed", "Passed", "Certificate issued"].includes(e.status)).length;
        return { course: c.title, enrolled: es.length, completed: done, rate: es.length ? Math.round(done / es.length * 100) + "%" : "0%" };
      });
    } else if (id === "cert") {
      rows = S.all("certificates").map((c) => ({ cert_no: c.certNo, staff: S.userName(c.userId), course: c.courseTitle, score: c.score + "%", issued: SXA.fmtDate(c.issuedAt) }));
    } else if (id === "reward") {
      rows = S.all("reward_redemptions").map((r) => ({ staff: S.userName(r.userId), reward: r.rewardName, cost: r.cost, status: r.status, date: SXA.fmtDate(r.createdAt) }));
    } else if (id === "leaderboard") {
      rows = S.leaderboard().map((r) => ({ rank: r.rank, staff: r.name, dept: S.dept(r.dept).name, points: r.points, badges: r.badges }));
    } else if (id === "weak") {
      rows = weakestTopics().map((w) => ({ topic: w.topic, wrong_answers: w.wrong }));
    }
    SXA.exportCSV(id + "_report.csv", rows);
  }

  /* =========================================================
     QUESTION BANK
     ========================================================= */
  SXA.pages.questions = function () {
    const qs = S.all("questions");
    const html = `
      <div class="row between center mb">
        <p class="muted">${qs.length} questions across all departments and categories.</p>
        <button class="btn" id="addQ">➕ Add Question</button>
      </div>
      <div class="card pad-0">
        <table class="tbl"><thead><tr><th>Question</th><th>Category</th><th>Type</th><th>Difficulty</th><th>Pts</th><th></th></tr></thead><tbody>
        ${qs.map((q) => `<tr><td style="max-width:340px">${esc(q.text)}</td>
          <td class="muted small">${esc(S.category(q.category).name)}</td>
          <td><span class="pill">${q.type.toUpperCase()}</span></td>
          <td><span class="pill ${diffColor(q.difficulty)}">${esc(q.difficulty)}</span></td>
          <td>${q.points}</td>
          <td><button class="btn ghost sm" data-editq="${q.id}">Edit</button></td></tr>`).join("")}
        </tbody></table>
      </div>`;
    function mount() {
      document.getElementById("addQ").addEventListener("click", () => questionModal());
      document.querySelectorAll("[data-editq]").forEach((b) =>
        b.addEventListener("click", () => questionModal(S.get("questions", b.dataset.editq))));
    }
    return { title: "Question Bank", subtitle: "Store and manage quiz questions", html, mount };
  };

  function questionModal(q) {
    const cats = S.all("categories"), depts = S.all("departments");
    SXA.modal({
      wide: true, title: q ? "Edit Question" : "Add Question",
      body: `
        <label class="field">Question text</label><textarea class="input mb" id="qText">${esc(q ? q.text : "")}</textarea>
        <div class="row">
          <div class="grow"><label class="field">Type</label><select class="input" id="qType">
            <option value="mcq" ${q && q.type === "mcq" ? "selected" : ""}>Multiple choice</option>
            <option value="tf" ${q && q.type === "tf" ? "selected" : ""}>True / False</option>
            <option value="short" ${q && q.type === "short" ? "selected" : ""}>Short answer</option></select></div>
          <div class="grow"><label class="field">Difficulty</label><select class="input" id="qDiff">
            ${["beginner", "intermediate", "advanced", "expert"].map((d) => `<option ${q && q.difficulty === d ? "selected" : ""}>${d}</option>`).join("")}</select></div>
        </div>
        <div class="row mt">
          <div class="grow"><label class="field">Category</label><select class="input" id="qCat">${cats.map((c) => `<option value="${c.id}" ${q && q.category === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></div>
          <div class="grow"><label class="field">Department</label><select class="input" id="qDept"><option value="all">All</option>${depts.map((d) => `<option value="${d.id}" ${q && q.dept === d.id ? "selected" : ""}>${esc(d.name)}</option>`).join("")}</select></div>
        </div>
        <div id="qOpts" class="mt"></div>
        <label class="field mt">Explanation</label><textarea class="input" id="qExplain">${esc(q ? q.explain : "")}</textarea>`,
      foot: `<button class="btn ghost" data-close>Cancel</button><button class="btn" id="saveQ">Save</button>`,
      onMount(root, close) {
        const optsBox = root.querySelector("#qOpts");
        const typeSel = root.querySelector("#qType");
        function renderOpts() {
          const t = typeSel.value;
          if (t === "short") { optsBox.innerHTML = `<label class="field">Model answer</label><input class="input" id="qAns" value="${esc(q && q.type === "short" ? q.answer : "")}">`; return; }
          const opts = t === "tf" ? ["True", "False"] : (q && q.options && q.options.length ? q.options : ["", "", "", ""]);
          optsBox.innerHTML = `<label class="field">Options (select the correct one)</label>` + opts.map((o, i) =>
            `<div class="row center mb"><input type="radio" name="qCorrect" value="${i}" ${q && q.answer === i ? "checked" : (i === 0 && !q ? "" : "")}>
             <input class="input" data-opt="${i}" value="${esc(o)}" ${t === "tf" ? "readonly" : ""} placeholder="Option ${String.fromCharCode(65 + i)}"></div>`).join("");
        }
        typeSel.addEventListener("change", renderOpts); renderOpts();
        root.querySelector("#saveQ").addEventListener("click", () => {
          const t = typeSel.value;
          const data = {
            text: root.querySelector("#qText").value.trim(), type: t,
            difficulty: root.querySelector("#qDiff").value,
            category: root.querySelector("#qCat").value, dept: root.querySelector("#qDept").value,
            explain: root.querySelector("#qExplain").value.trim(), points: 1000, time: 25, topic: "General",
          };
          if (!data.text) return SXA.toast("Question text required", "err");
          if (t === "short") { data.options = []; data.answer = root.querySelector("#qAns").value.trim(); }
          else {
            data.options = [...root.querySelectorAll("[data-opt]")].map((i) => i.value.trim());
            const sel = root.querySelector("input[name=qCorrect]:checked");
            data.answer = sel ? +sel.value : 0;
          }
          if (q) S.update("questions", q.id, data);
          else S.insert("questions", { id: S.uid("q"), ...data });
          close(); SXA.toast("Question saved", "ok"); SXA.render();
        });
      },
    });
  }

  /* =========================================================
     AI GENERATOR (placeholder — mock generation)
     ========================================================= */
  SXA.pages.ai = function () {
    const html = `
      <div class="grid c2">
        <div class="card">
          <h3 class="mb">🤖 Generate Questions from SOP / Text</h3>
          <p class="muted small mb">Paste training text or an SOP. The assistant drafts quiz questions with answers and explanations. <span class="pill amber">Prototype</span> — connect to Claude API in production.</p>
          <label class="field">Source document / text</label>
          <textarea class="input" id="aiText" placeholder="e.g. paste 'Import Clearance SOP' content here…" style="min-height:150px"></textarea>
          <div class="row mt">
            <div class="grow"><label class="field">How many questions</label><input class="input" id="aiCount" type="number" value="5"></div>
            <div class="grow"><label class="field">Difficulty</label><select class="input" id="aiDiff">
              <option>beginner</option><option>intermediate</option><option>advanced</option></select></div>
          </div>
          <button class="btn amber block mt" id="aiGo">✨ Generate</button>
        </div>
        <div class="card">
          <h3 class="mb">🎭 Other AI Helpers</h3>
          ${["Generate role-play scenario", "Generate case study questions", "Customer complaint simulation", "Sales objection practice", "Training summary", "Suggest weak areas from results", "Recommend retraining modules"].map((x) =>
            `<div class="row between center" style="padding:9px 0;border-bottom:1px solid var(--line)"><span>${x}</span><button class="btn ghost sm" data-aihelper="${esc(x)}">Run</button></div>`).join("")}
        </div>
      </div>
      <div class="card mt" id="aiOut" style="display:none"></div>`;
    function mount() {
      document.getElementById("aiGo").addEventListener("click", () => {
        const text = document.getElementById("aiText").value.trim();
        const n = Math.max(1, Math.min(10, +document.getElementById("aiCount").value || 5));
        const diff = document.getElementById("aiDiff").value;
        if (text.length < 20) return SXA.toast("Paste more source text first", "err");
        const generated = mockGenerate(text, n, diff);
        renderAiOut(generated);
      });
      document.querySelectorAll("[data-aihelper]").forEach((b) =>
        b.addEventListener("click", () => {
          const out = document.getElementById("aiOut");
          out.style.display = "block";
          out.innerHTML = `<h3 class="mb">${esc(b.dataset.aihelper)}</h3>
            <div class="explain"><b>Prototype output.</b> In production this calls the Claude API with a tailored prompt. Example scaffold generated for "${esc(b.dataset.aihelper)}":<br><br>
            ${esc(mockHelper(b.dataset.aihelper))}</div>`;
          out.scrollIntoView({ behavior: "smooth" });
        }));
    }
    function renderAiOut(gen) {
      const out = document.getElementById("aiOut");
      out.style.display = "block";
      out.innerHTML = `<div class="row between center mb"><h3>✨ Generated Questions (${gen.length})</h3>
        <button class="btn green sm" id="aiSave">Save all to Question Bank</button></div>
        ${gen.map((g, i) => `<div class="card mb" style="box-shadow:none">
          <b>${i + 1}. ${esc(g.text)}</b>
          <ul style="margin:8px 0 0 18px">${g.options.map((o, j) => `<li ${j === g.answer ? 'style="color:var(--emerald-600);font-weight:700"' : ""}>${esc(o)}${j === g.answer ? " ✓" : ""}</li>`).join("")}</ul>
          <div class="muted small mt">💡 ${esc(g.explain)}</div></div>`).join("")}`;
      out.querySelector("#aiSave").addEventListener("click", () => {
        gen.forEach((g) => {
          const rec = { id: S.uid("q"), text: g.text, type: "mcq", difficulty: g.difficulty, category: "c_log",
            dept: "all", options: g.options, answer: g.answer, explain: g.explain, points: 1000, time: 25, topic: "AI generated" };
          S.insert("questions", rec);
          S.insert("ai_generated_questions", { id: S.uid("aiq"), questionId: rec.id, createdAt: S.now() });
        });
        SXA.toast(gen.length + " questions saved to bank", "ok");
      });
      out.scrollIntoView({ behavior: "smooth" });
    }
    return { title: "AI Training Assistant", subtitle: "Generate questions, scenarios & summaries", html, mount };
  };

  function mockGenerate(text, n, diff) {
    // Extremely simple heuristic generator for the prototype.
    const sentences = text.replace(/\n/g, " ").split(/(?<=[.!?])\s+/).filter((s) => s.length > 25);
    const out = [];
    for (let i = 0; i < n; i++) {
      const s = sentences[i % Math.max(1, sentences.length)] || text.slice(0, 60);
      const key = s.split(/\s+/).slice(0, 6).join(" ");
      out.push({
        text: `According to the document, which statement is correct about "${key}…"?`,
        options: [
          s.slice(0, 70).trim() || "The correct process described in the SOP",
          "An unrelated or outdated procedure",
          "None of the safety checks apply",
          "The customer decides the HS code",
        ],
        answer: 0, difficulty: diff,
        explain: "Derived from the source text. Review and refine before publishing. (Production uses the Claude API for higher quality.)",
      });
    }
    return out;
  }
  function mockHelper(kind) {
    const map = {
      "Generate role-play scenario": "Scenario: A customer's FCL shipment is delayed 3 days at Port Klang due to a customs query on HS code. Role-play the CS officer informing the customer and proposing next steps.",
      "Customer complaint simulation": "Complaint: 'My cargo arrived damaged and no one told me!' Practise: acknowledge, apologise for impact, take ownership, offer claim process, follow-up time.",
      "Sales objection practice": "Objection: 'Your rate is higher than my current forwarder.' Practise value framing: reliability (Stable), compliance (Safe), speed (Speedy), and total-solution savings.",
    };
    return map[kind] || "Structured prompt scaffold prepared. Connect the Claude API endpoint in js/live.js/AI service layer to produce full output.";
  }

  /* =========================================================
     ADMIN — Users
     ========================================================= */
  SXA.pages.users = function () {
    const users = S.all("users");
    const html = `
      <div class="row between center mb"><p class="muted">${users.length} users</p><button class="btn" id="addUser">➕ Add User</button></div>
      <div class="card pad-0"><table class="tbl"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Department</th><th>Points</th><th></th></tr></thead><tbody>
        ${users.map((u) => `<tr>
          <td><div class="row center"><div class="avatar" style="width:30px;height:30px;font-size:12px;background:${u.avatarColor}">${SXA.initials(u.name)}</div>${esc(u.name)}</div></td>
          <td class="muted small">${esc(u.email)}</td>
          <td><span class="pill blue">${esc(S.role(u.role).name)}</span></td>
          <td>${esc(S.dept(u.dept).name)}</td>
          <td class="b">${S.pointsOf(u.id).toLocaleString()}</td>
          <td><button class="btn ghost sm" data-edituser="${u.id}">Edit</button></td></tr>`).join("")}
      </tbody></table></div>`;
    function mount() {
      document.getElementById("addUser").addEventListener("click", () => userModal());
      document.querySelectorAll("[data-edituser]").forEach((b) =>
        b.addEventListener("click", () => userModal(S.get("users", b.dataset.edituser))));
    }
    return { title: "User Management", subtitle: "Manage staff accounts and roles", html, mount };
  };

  function userModal(user) {
    const roles = S.all("roles"), depts = S.all("departments");
    SXA.modal({
      title: user ? "Edit User" : "Add User",
      body: `<label class="field">Full name</label><input class="input mb" id="uName" value="${esc(user ? user.name : "")}">
        <label class="field">Email</label><input class="input mb" id="uEmail" value="${esc(user ? user.email : "")}">
        <div class="row"><div class="grow"><label class="field">Role</label><select class="input" id="uRole">${roles.map((r) => `<option value="${r.id}" ${user && user.role === r.id ? "selected" : ""}>${esc(r.name)}</option>`).join("")}</select></div>
        <div class="grow"><label class="field">Department</label><select class="input" id="uDept">${depts.map((d) => `<option value="${d.id}" ${user && user.dept === d.id ? "selected" : ""}>${esc(d.name)}</option>`).join("")}</select></div></div>
        <label class="field mt">Password ${user ? "(leave blank to keep)" : ""}</label><input class="input" id="uPass" type="text" placeholder="${user ? "••••••" : "set a password"}">`,
      foot: `${user ? `<button class="btn danger" id="delUser" style="margin-right:auto">Deactivate</button>` : ""}<button class="btn ghost" data-close>Cancel</button><button class="btn" id="saveUser">Save</button>`,
      onMount(root, close) {
        root.querySelector("#saveUser").addEventListener("click", () => {
          const data = { name: root.querySelector("#uName").value.trim(), email: root.querySelector("#uEmail").value.trim(),
            role: root.querySelector("#uRole").value, dept: root.querySelector("#uDept").value };
          const pass = root.querySelector("#uPass").value;
          if (!data.name || !data.email) return SXA.toast("Name and email required", "err");
          if (user) { if (pass) data.passHash = S.hash(pass); S.update("users", user.id, data); }
          else {
            if (S.all("users").some((x) => x.email.toLowerCase() === data.email.toLowerCase())) return SXA.toast("Email already exists", "err");
            S.insert("users", { id: S.uid("u"), ...data, passHash: S.hash(pass || "staff123"), avatarColor: "#2563eb", active: true, createdAt: S.now() });
          }
          S.audit(S.currentUser().id, "user_save", data.email);
          close(); SXA.toast("User saved", "ok"); SXA.render();
        });
        const del = root.querySelector("#delUser");
        if (del) del.addEventListener("click", () => { S.update("users", user.id, { active: false }); close(); SXA.toast("User deactivated", "info"); SXA.render(); });
      },
    });
  }

  /* =========================================================
     ADMIN — Departments
     ========================================================= */
  SXA.pages.departments = function () {
    const depts = S.all("departments");
    const html = `
      <div class="row between center mb"><p class="muted">${depts.length} departments</p><button class="btn" id="addDept">➕ Add Department</button></div>
      <div class="grid c3">
        ${depts.map((d) => {
          const members = S.all("users").filter((u) => u.dept === d.id).length;
          const lb = S.deptLeaderboard().find((x) => x.dept.id === d.id) || { avgScore: 0, points: 0 };
          return `<div class="card">
            <div class="row between center"><span style="font-size:30px">${d.icon}</span>
              <button class="btn ghost sm" data-editdept="${d.id}">Edit</button></div>
            <h4 class="mt">${esc(d.name)}</h4>
            <div class="muted small">${members} members · avg ${lb.avgScore}% · ${lb.points.toLocaleString()} pts</div>
          </div>`;
        }).join("")}
      </div>`;
    function mount() {
      document.getElementById("addDept").addEventListener("click", () => deptModal());
      document.querySelectorAll("[data-editdept]").forEach((b) =>
        b.addEventListener("click", () => deptModal(S.get("departments", b.dataset.editdept))));
    }
    return { title: "Department Management", subtitle: "Organize training by department", html, mount };
  };

  function deptModal(dept) {
    SXA.modal({
      title: dept ? "Edit Department" : "Add Department",
      body: `<label class="field">Name</label><input class="input mb" id="dName" value="${esc(dept ? dept.name : "")}">
        <label class="field">Icon (emoji)</label><input class="input" id="dIcon" value="${esc(dept ? dept.icon : "🏢")}">`,
      foot: `<button class="btn ghost" data-close>Cancel</button><button class="btn" id="saveDept">Save</button>`,
      onMount(root, close) {
        root.querySelector("#saveDept").addEventListener("click", () => {
          const name = root.querySelector("#dName").value.trim(), icon = root.querySelector("#dIcon").value.trim() || "🏢";
          if (!name) return SXA.toast("Name required", "err");
          if (dept) S.update("departments", dept.id, { name, icon });
          else S.insert("departments", { id: S.uid("d"), name, icon });
          close(); SXA.toast("Saved", "ok"); SXA.render();
        });
      },
    });
  }

  /* =========================================================
     SETTINGS
     ========================================================= */
  SXA.pages.settings = function () {
    const u = S.currentUser();
    const html = `
      <div class="grid c2">
        <div class="card">
          <h3 class="mb">👤 My Profile</h3>
          <label class="field">Name</label><input class="input mb" id="pName" value="${esc(u.name)}">
          <label class="field">Email</label><input class="input mb" id="pEmail" value="${esc(u.email)}" disabled>
          <label class="field">New password</label><input class="input mb" id="pPass" type="password" placeholder="leave blank to keep">
          <button class="btn" id="saveProfile">Save profile</button>
        </div>
        <div class="card">
          <h3 class="mb">⚙️ App & Data</h3>
          <p class="muted small mb">This prototype stores all data in your browser (localStorage) so it works offline with no server. Use the buttons below to manage the demo data.</p>
          <button class="btn ghost block mb" id="exportData">⬇ Export all data (JSON backup)</button>
          <button class="btn danger block" id="resetData">♻ Factory reset (re-seed sample data)</button>
        </div>
      </div>
      ${u.role === "super_admin" ? fileSizeLimitsCard() : ""}
      <div class="card mt">
        <h3 class="mb">📜 Audit Log (recent admin actions)</h3>
        <table class="tbl"><thead><tr><th>When</th><th>User</th><th>Action</th><th>Detail</th></tr></thead><tbody>
          ${S.all("audit_logs").slice(-12).reverse().map((a) => `<tr><td class="muted small">${SXA.fmtDate(a.at)}</td>
            <td>${esc(S.userName(a.userId))}</td><td><span class="pill">${esc(a.action)}</span></td><td class="muted small">${esc(a.detail)}</td></tr>`).join("") || emptyRow(4)}
        </tbody></table>
      </div>`;
    function mount() {
      document.getElementById("saveProfile").addEventListener("click", () => {
        const name = document.getElementById("pName").value.trim();
        const pass = document.getElementById("pPass").value;
        const patch = { name }; if (pass) patch.passHash = S.hash(pass);
        S.update("users", u.id, patch); SXA.toast("Profile updated", "ok"); SXA.refreshChrome();
      });
      document.getElementById("exportData").addEventListener("click", () => {
        const blob = new Blob([JSON.stringify(S.db, null, 2)], { type: "application/json" });
        const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "sxa_backup.json"; a.click();
        SXA.toast("Backup downloaded", "ok");
      });
      document.getElementById("resetData").addEventListener("click", () => {
        if (confirm("Factory reset will erase all changes and restore sample data. Continue?")) {
          S.resetFactory(); location.hash = "#/login"; location.reload();
        }
      });
      const saveLimits = document.getElementById("saveFileLimits");
      if (saveLimits) saveLimits.addEventListener("click", () => {
        const limits = {};
        ["pdf", "ppt", "doc", "xls", "image", "video"].forEach((t) => {
          limits[t] = +document.getElementById("lim_" + t).value || S.getSettings().fileSizeLimits[t];
        });
        S.updateSettings({ fileSizeLimits: limits });
        SXA.toast("File size limits updated", "ok");
      });
    }
    return { title: "Settings", subtitle: "Profile, data & audit log", html, mount };
  };

  function fileSizeLimitsCard() {
    const limits = S.getSettings().fileSizeLimits;
    const labels = { pdf: "PDF", ppt: "PPT / PPTX", doc: "Word (DOC/DOCX)", xls: "Excel (XLS/XLSX/CSV)", image: "Image", video: "Video" };
    return `<div class="card mt">
      <h3 class="mb">📁 Training Material Upload Limits (MB)</h3>
      <div class="grid c3">
        ${Object.keys(labels).map((k) => `<div><label class="field">${labels[k]}</label><input class="input" id="lim_${k}" type="number" value="${limits[k]}"></div>`).join("")}
      </div>
      <button class="btn mt" id="saveFileLimits">Save limits</button>
    </div>`;
  }

  /* =========================================================
     NOTIFICATIONS
     ========================================================= */
  SXA.pages.notifications = function () {
    const u = S.currentUser();
    const list = S.notificationsOf(u.id);
    S.markNotificationsRead(u.id);
    const icons = { course: "📚", quiz: "📝", cert: "🎓", reward: "🎁", badge: "🏅", live: "🎮", info: "🔔" };
    const html = list.length ? `<div class="card pad-0">${list.map((n) => `
      <div class="row center" style="padding:14px 18px;border-bottom:1px solid var(--line);gap:14px">
        <div style="font-size:22px">${icons[n.type] || "🔔"}</div>
        <div class="grow"><b>${esc(n.title)}</b><div class="muted small">${esc(n.body)}</div></div>
        <div class="muted tiny">${SXA.fmtDate(n.createdAt)}</div>
      </div>`).join("")}</div>` : `<div class="empty"><div class="em">🔔</div>No notifications.</div>`;
    // refresh the top bar badge after marking read
    setTimeout(() => SXA.refreshChrome && SXA.refreshChrome(), 0);
    return { title: "Notifications", subtitle: "Your alerts and reminders", html };
  };

  /* =========================================================
     Shared modals: course editor + assignment
     ========================================================= */
  function courseEditorModal(course) {
    const cats = S.all("categories"), depts = S.all("departments");
    SXA.modal({
      wide: true, title: course ? "Edit Course" : "Create Course",
      body: `
        <label class="field">Course title</label><input class="input mb" id="cTitle" value="${esc(course ? course.title : "")}">
        <label class="field">Training objective</label><textarea class="input mb" id="cObj">${esc(course ? course.objective : "")}</textarea>
        <div class="row">
          <div class="grow"><label class="field">Category</label><select class="input" id="cCat">${cats.map((c) => `<option value="${c.id}" ${course && course.category === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></div>
          <div class="grow"><label class="field">Department</label><select class="input" id="cDept"><option value="all">All departments</option>${depts.map((d) => `<option value="${d.id}" ${course && course.dept === d.id ? "selected" : ""}>${esc(d.name)}</option>`).join("")}</select></div>
        </div>
        <div class="row mt">
          <div class="grow"><label class="field">Est. minutes</label><input class="input" id="cMin" type="number" value="${course ? course.estMinutes : 30}"></div>
          <div class="grow"><label class="field">Passing score %</label><input class="input" id="cPass" type="number" value="${course ? course.passingScore : 70}"></div>
          <div class="grow"><label class="field">Status</label><select class="input" id="cStatus">${["Draft", "Published", "Archived"].map((s) => `<option ${course && course.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></div>
        </div>
        <label class="field mt">Emoji</label><input class="input mb" id="cEmoji" value="${esc(course ? course.emoji : "📘")}">
        <label class="field"><input type="checkbox" id="cCert" ${!course || course.certificate ? "checked" : ""}> Issue certificate on pass</label>
        <div class="explain mt">📎 In production, file uploads (SOP PDF, video, images) attach here via Supabase Storage.</div>`,
      foot: `<button class="btn ghost" data-close>Cancel</button><button class="btn" id="saveCourse">Save</button>`,
      onMount(root, close) {
        root.querySelector("#saveCourse").addEventListener("click", () => {
          const data = {
            title: root.querySelector("#cTitle").value.trim(), objective: root.querySelector("#cObj").value.trim(),
            category: root.querySelector("#cCat").value, dept: root.querySelector("#cDept").value,
            estMinutes: +root.querySelector("#cMin").value || 30, passingScore: +root.querySelector("#cPass").value || 70,
            status: root.querySelector("#cStatus").value, emoji: root.querySelector("#cEmoji").value.trim() || "📘",
            certificate: root.querySelector("#cCert").checked,
          };
          if (!data.title) return SXA.toast("Title required", "err");
          if (course) S.update("courses", course.id, data);
          else S.insert("courses", { id: S.uid("co"), ...data, gradient: "", keyPoints: [], modules: [{ id: "m1", title: "Lesson 1", minutes: 10, text: "Add your lesson content." }], quizId: null });
          S.audit(S.currentUser().id, "course_save", data.title);
          close(); SXA.toast("Course saved", "ok"); SXA.render();
        });
      },
    });
  }

  function assignModal(course) {
    const depts = S.all("departments"), staff = S.all("users").filter((u) => u.role === "staff");
    SXA.modal({
      title: "Assign: " + course.title,
      body: `<label class="field">Assign to whole department</label>
        <select class="input mb" id="asDept"><option value="">— choose —</option>${depts.map((d) => `<option value="${d.id}">${esc(d.name)}</option>`).join("")}</select>
        <label class="field">Or individual staff</label>
        <select class="input" id="asStaff" multiple size="6">${staff.map((s) => `<option value="${s.id}">${esc(s.name)} (${esc(S.dept(s.dept).name)})</option>`).join("")}</select>`,
      foot: `<button class="btn ghost" data-close>Cancel</button><button class="btn" id="doAssign">Assign</button>`,
      onMount(root, close) {
        root.querySelector("#doAssign").addEventListener("click", () => {
          const dep = root.querySelector("#asDept").value;
          let targets = [];
          if (dep) targets = staff.filter((s) => s.dept === dep).map((s) => s.id);
          targets = targets.concat([...root.querySelector("#asStaff").selectedOptions].map((o) => o.value));
          targets = [...new Set(targets)];
          if (!targets.length) return SXA.toast("Choose a department or staff", "err");
          targets.forEach((uid) => {
            if (!S.enrollment(uid, course.id)) S.setEnrollment(uid, course.id, "Not started");
            S.notify(uid, "New course assigned", `You have been assigned "${course.title}".`, "course");
          });
          S.audit(S.currentUser().id, "assign_course", `${course.title} → ${targets.length} staff`);
          close(); SXA.toast(`Assigned to ${targets.length} staff`, "ok");
        });
      },
    });
  }

  /* =========================================================
     Shared analytics helpers
     ========================================================= */
  function weakestTopics() {
    // aggregate wrong answers from live_game_answers by question topic
    const wrongByTopic = {};
    S.all("live_game_answers").forEach((a) => {
      if (a.correct) return;
      const q = S.get("questions", a.questionId);
      const t = q ? (q.topic || "General") : "General";
      wrongByTopic[t] = (wrongByTopic[t] || 0) + 1;
    });
    // plus failed self-paced attempts contribute to their course topic loosely
    return Object.entries(wrongByTopic).map(([topic, wrong]) => ({ topic, wrong })).sort((a, b) => b.wrong - a.wrong);
  }

  function recommendRetraining(members) {
    const failed = members.flatMap((m) => S.attemptsOf(m.id).filter((a) => !a.passed).map((a) => ({ m, a })));
    if (!failed.length) return `<p class="muted small">✅ No weak areas detected. Team is on track!</p>`;
    return `<table class="tbl"><thead><tr><th>Staff</th><th>Course</th><th>Score</th><th>Recommendation</th></tr></thead><tbody>
      ${failed.slice(0, 8).map(({ m, a }) => `<tr><td>${esc(m.name)}</td>
        <td>${esc((S.get("courses", a.courseId) || {}).title || "—")}</td>
        <td><span class="pill rose">${a.score}%</span></td>
        <td class="muted small">Recommend retake + review lessons</td></tr>`).join("")}
    </tbody></table>`;
  }

  function assignedCourses(u) {
    const enrolledIds = new Set((S.db.enrollments || []).filter((e) => e.userId === u.id).map((e) => e.courseId));
    const published = S.all("courses").filter((c) => c.status === "Published");
    // show enrolled + department/all courses
    return published.filter((c) => enrolledIds.has(c.id) || c.dept === "all" || c.dept === u.dept);
  }

  function emptyRow(cols) { return `<tr><td colspan="${cols}" class="muted small text-c" style="padding:20px">No data yet.</td></tr>`; }

  // expose a couple helpers used elsewhere
  SXA._weakestTopics = weakestTopics;
})();

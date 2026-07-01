/* ============================================================
   Solid Xpress Academy — Live Quiz Game
   Single-device playable prototype. A real deployment would use
   WebSocket / Supabase Realtime to sync host + player devices;
   here the host screen drives the game and simulated teammates
   ("bots") answer so the full experience is demonstrable.
   ============================================================ */
window.SXA = window.SXA || {};

(function () {
  const S = SXA.store;
  const esc = SXA.esc;

  const BOT_NAMES = ["Wei Jie", "Hidayah", "Arun", "Siti", "Mun Wai", "Deepak", "Farah", "Rajesh"];
  const KEY_COLORS = ["s0", "s1", "s2", "s3"];

  function newPin() { return String(Math.floor(100000 + Math.random() * 899999)); }

  /* ---------- shared game state (module-level) ---------- */
  let G = null; // active game runtime

  function buildGame(quiz, hostControlled) {
    const qs = quiz.questionIds.map((id) => S.get("questions", id)).filter(Boolean);
    const pin = newPin();
    const game = S.insert("live_games", {
      id: S.uid("lg"), quizId: quiz.id, title: quiz.title, pin,
      hostId: (S.currentUser() || {}).id, createdAt: S.now(), status: "lobby",
    });
    return {
      game, quiz, qs, idx: -1, players: [], timer: null, timeLeft: 0,
      hostControlled, answeredThisQ: new Set(),
    };
  }

  function addPlayer(name, isBot, userId) {
    const p = { id: S.uid("lp"), name, isBot: !!isBot, userId: userId || null, score: 0, streak: 0, answers: [] };
    G.players.push(p);
    S.insert("live_game_participants", { id: p.id, gameId: G.game.id, name, userId: p.userId, joinedAt: S.now() });
    return p;
  }

  /* =========================================================
     HOST: create + lobby + play
     ========================================================= */
  SXA.pages["live-host"] = function () {
    const quizzes = S.all("quizzes").filter((q) => q.questionIds.length);
    const html = `
      <div class="grid c2">
        <div class="card">
          <h3 class="mb">🎮 Create a Live Game</h3>
          <p class="muted small mb">Pick a question set, generate a PIN, and let staff join from their own device (or play the demo with simulated teammates).</p>
          <label class="field">Question set</label>
          <select class="input mb" id="lgQuiz">${quizzes.map((q) => `<option value="${q.id}">${esc(q.title)} (${q.questionIds.length} Q)</option>`).join("")}</select>
          <label class="field"><input type="checkbox" id="lgBots" checked> Add simulated teammates (demo)</label>
          <button class="btn amber block mt" id="lgCreate">🚀 Create Game & Open Lobby</button>
        </div>
        <div class="card">
          <h3 class="mb">📜 Past Games</h3>
          ${S.all("live_games").slice(-8).reverse().map((g) => `<div class="row between center" style="padding:8px 0;border-bottom:1px solid var(--line)">
            <div><b>${esc(g.title)}</b><div class="muted tiny">PIN ${g.pin} · ${SXA.fmtDate(g.createdAt)}</div></div>
            <span class="pill ${g.status === "ended" ? "green" : "gray"}">${g.status}</span></div>`).join("") || `<p class="muted small">No games yet.</p>`}
        </div>
      </div>`;
    function mount() {
      document.getElementById("lgCreate").addEventListener("click", () => {
        const quiz = S.get("quizzes", document.getElementById("lgQuiz").value);
        const bots = document.getElementById("lgBots").checked;
        G = buildGame(quiz, true);
        if (bots) BOT_NAMES.slice(0, 5).forEach((n) => addPlayer(n, true));
        renderLobby();
      });
    }
    return { title: "Live Game Host", subtitle: "Run a live quiz competition", html, mount, fullBleed: true };
  };

  function stage(inner) {
    // take over the content area with the immersive dark stage
    const c = document.querySelector(".content");
    c.innerHTML = `<div class="live-stage">${inner}</div>`;
  }

  function renderLobby() {
    S.update("live_games", G.game.id, { status: "lobby" });
    stage(`
      <div class="live-top">
        <div class="pin-box"><div class="lbl">Game PIN</div><div class="pin">${G.game.pin}</div></div>
        ${SXA.qrSvg("SXA-LIVE-" + G.game.pin)}
        <div class="grow"><h2 style="font-size:26px">${esc(G.quiz.title)}</h2>
          <p style="opacity:.8">Staff join at the Live Game screen using this PIN.</p></div>
        <button class="btn green lg" id="lgStart">▶ Start Game</button>
      </div>
      <h3 style="margin-top:26px">👥 Players (<span id="pcount">${G.players.length}</span>)</h3>
      <div class="lobby-players" id="lobbyPlayers">${renderChips()}</div>
      <div class="row mt"><button class="btn ghost" id="lgAddBot">➕ Add demo player</button>
        <button class="btn ghost" id="lgQuit">✕ Cancel</button></div>`);
    document.getElementById("lgStart").addEventListener("click", () => nextQuestion());
    document.getElementById("lgAddBot").addEventListener("click", () => {
      addPlayer(BOT_NAMES[G.players.length % BOT_NAMES.length] + " " + (G.players.length + 1), true);
      document.getElementById("lobbyPlayers").innerHTML = renderChips();
      document.getElementById("pcount").textContent = G.players.length;
    });
    document.getElementById("lgQuit").addEventListener("click", () => { G = null; location.hash = "#/dashboard"; });
    // simulate a couple of late joiners
    if (G.hostControlled) {
      let joined = 0;
      const iv = setInterval(() => {
        if (!G || G.game.status !== "lobby" || joined >= 2) return clearInterval(iv);
        joined++;
        addPlayer(BOT_NAMES[(G.players.length + 3) % BOT_NAMES.length], true);
        const el = document.getElementById("lobbyPlayers");
        if (el) { el.innerHTML = renderChips(); document.getElementById("pcount").textContent = G.players.length; }
      }, 1600);
    }
  }
  function renderChips() { return G.players.map((p) => `<div class="player-chip">${esc(p.name)}</div>`).join("") || `<span style="opacity:.6">Waiting for players…</span>`; }

  function nextQuestion() {
    G.idx++;
    if (G.idx >= G.qs.length) return endGame();
    const q = G.qs[G.idx];
    G.answeredThisQ = new Set();
    G.timeLeft = q.time || 20;
    S.update("live_games", G.game.id, { status: "playing" });

    stage(`
      <div class="live-top">
        <span class="pill blue">Q ${G.idx + 1} / ${G.qs.length}</span>
        <div class="grow"></div>
        <div class="timer-ring" id="ring" style="--deg:360deg"><span id="tsec">${G.timeLeft}</span></div>
      </div>
      <div class="live-q">${esc(q.text)}</div>
      <div class="live-opts">
        ${(q.type === "tf" ? ["True", "False"] : q.options).map((o, i) =>
          `<button class="live-opt ${KEY_COLORS[i]}" data-a="${i}"><span>${["🔺", "🔷", "⬛", "🟢"][i]}</span> ${esc(o)}</button>`).join("")}
      </div>
      <div class="row center mt" style="justify-content:center;gap:20px">
        <span id="answeredCount" style="opacity:.85">0 / ${G.players.length + 1} answered</span>
        <button class="btn ghost" id="skipQ">Skip / Reveal</button>
      </div>`);

    // host player (the trainer can also answer for demo)
    const humanId = "host_human";
    document.querySelectorAll("[data-a]").forEach((b) =>
      b.addEventListener("click", () => submitHuman(+b.dataset.a, humanId)));
    document.getElementById("skipQ").addEventListener("click", () => reveal());

    // bots answer at random times
    G.players.filter((p) => p.isBot).forEach((p) => {
      const delay = 800 + Math.random() * (G.timeLeft * 700);
      setTimeout(() => {
        if (!G || G.idx !== botTargetIdx || G.answeredThisQ.has(p.id)) return;
        const skill = 0.62; // bots get it right ~62%
        const chosen = Math.random() < skill ? q.answer : Math.floor(Math.random() * (q.options.length || 2));
        recordAnswer(p, chosen, q, G.timeLeft);
        updateAnsweredCount();
      }, delay);
    });
    var botTargetIdx = G.idx;

    // timer
    G.timer = setInterval(() => {
      G.timeLeft--;
      const sec = document.getElementById("tsec"); const ring = document.getElementById("ring");
      if (sec) sec.textContent = Math.max(0, G.timeLeft);
      if (ring) ring.style.setProperty("--deg", Math.max(0, (G.timeLeft / (q.time || 20)) * 360) + "deg");
      if (G.timeLeft <= 0) reveal();
    }, 1000);
  }

  function submitHuman(chosen, humanId) {
    const q = G.qs[G.idx];
    document.querySelectorAll("[data-a]").forEach((b) => (b.disabled = true));
    let hp = G.players.find((p) => p.id === humanId);
    if (!hp) hp = addPlayer("You (Trainer)", false, (S.currentUser() || {}).id), hp.id = humanId;
    recordAnswer(hp, chosen, q, G.timeLeft);
    updateAnsweredCount();
    SXA.toast("Answer locked!", "info");
  }

  function recordAnswer(player, chosen, q, timeLeft) {
    if (G.answeredThisQ.has(player.id)) return;
    G.answeredThisQ.add(player.id);
    const correct = chosen === q.answer;
    const res = SXA.scoreAnswer(correct, timeLeft, q.time || 20, player.streak);
    player.score += res.points; player.streak = res.streak;
    player.answers.push({ qId: q.id, chosen, correct, points: res.points });
    S.insert("live_game_answers", { id: S.uid("la"), gameId: G.game.id, participantId: player.id, questionId: q.id, chosen, correct, points: res.points });
  }
  function updateAnsweredCount() {
    const el = document.getElementById("answeredCount");
    if (el) el.textContent = `${G.answeredThisQ.size} / ${G.players.length} answered`;
    if (G.answeredThisQ.size >= G.players.length && G.players.length) setTimeout(reveal, 500);
  }

  function reveal() {
    if (G.timer) { clearInterval(G.timer); G.timer = null; }
    if (G.game.status === "revealing") return;
    S.update("live_games", G.game.id, { status: "revealing" });
    const q = G.qs[G.idx];
    // answer distribution
    const dist = [0, 0, 0, 0];
    G.players.forEach((p) => { const a = p.answers.find((x) => x.qId === q.id); if (a) dist[a.chosen]++; });
    stage(`
      <h2 style="text-align:center">${esc(q.text)}</h2>
      <div class="live-opts" style="margin-top:20px">
        ${(q.type === "tf" ? ["True", "False"] : q.options).map((o, i) =>
          `<div class="live-opt ${KEY_COLORS[i]} ${i === q.answer ? "" : "dim"}">
            <span>${i === q.answer ? "✅" : ""}</span> ${esc(o)} <span style="margin-left:auto">${dist[i] || 0}</span></div>`).join("")}
      </div>
      <div class="explain" style="background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.2);color:#fff;max-width:900px;margin:20px auto">💡 ${esc(q.explain)}</div>
      ${renderLiveLeaderboard()}
      <div class="row center mt" style="justify-content:center">
        <button class="btn amber lg" id="nextQ">${G.idx + 1 < G.qs.length ? "Next Question →" : "See Final Results 🏆"}</button>
      </div>`);
    document.getElementById("nextQ").addEventListener("click", () => nextQuestion());
  }

  function renderLiveLeaderboard() {
    const ranked = [...G.players].sort((a, b) => b.score - a.score).slice(0, 5);
    return `<div style="max-width:520px;margin:24px auto 0">
      <h3 style="text-align:center;margin-bottom:10px">🏅 Live Ranking</h3>
      ${ranked.map((p, i) => `<div class="row between center" style="background:rgba(255,255,255,.1);border-radius:12px;padding:10px 16px;margin-bottom:8px">
        <b>${i + 1}. ${esc(p.name)}</b><span class="b">${p.score.toLocaleString()}</span></div>`).join("")}</div>`;
  }

  function endGame() {
    S.update("live_games", G.game.id, { status: "ended" });
    const ranked = [...G.players].sort((a, b) => b.score - a.score);
    const winner = ranked[0];

    // award points to real users; champion badge to winner if real user
    ranked.forEach((p, i) => {
      if (p.userId) {
        const award = Math.round(p.score / 10) + (i === 0 ? 500 : 0);
        S.addPoints(p.userId, award, "Live game: " + G.quiz.title);
      }
    });
    if (winner && winner.userId) S.grantBadge(winner.userId, "b_champ");

    const podium = ranked.slice(0, 3);
    stage(`
      <h1 style="text-align:center;font-size:40px">🏆 Final Results</h1>
      <p style="text-align:center;opacity:.85">${esc(G.quiz.title)}</p>
      <div class="podium">
        ${[podium[1], podium[0], podium[2]].map((p) => {
          if (!p) return "";
          const place = p === podium[0] ? 1 : p === podium[1] ? 2 : 3;
          return `<div class="col"><b style="font-size:18px">${esc(p.name)}</b>
            <div class="muted" style="opacity:.8">${p.score.toLocaleString()} pts</div>
            <div class="bar p${place}">${place}</div></div>`;
        }).join("")}
      </div>
      <div style="max-width:520px;margin:26px auto 0">
        ${ranked.map((p, i) => `<div class="row between center" style="background:rgba(255,255,255,.1);border-radius:12px;padding:10px 16px;margin-bottom:8px">
          <b>${i + 1}. ${esc(p.name)}</b><span>${p.score.toLocaleString()}</span></div>`).join("")}
      </div>
      <div class="row center mt" style="justify-content:center;gap:12px">
        <button class="btn ghost" id="exportGame">⬇ Export Result</button>
        <button class="btn amber" id="doneGame">Done</button>
      </div>`);
    document.getElementById("exportGame").addEventListener("click", () =>
      SXA.exportCSV("live_game_" + G.game.pin + ".csv", ranked.map((p, i) => ({ rank: i + 1, player: p.name, score: p.score, correct: p.answers.filter((a) => a.correct).length }))));
    document.getElementById("doneGame").addEventListener("click", () => { G = null; location.hash = "#/live-host"; SXA.render(); });
  }

  /* =========================================================
     STAFF: join a live game
     ========================================================= */
  SXA.pages["live-join"] = function () {
    const u = S.currentUser();
    const html = `
      <div class="quiz-shell">
        <div class="card text-c" style="padding:36px">
          <div style="font-size:52px">🎮</div>
          <h2>Join a Live Game</h2>
          <p class="muted mb">Enter the Game PIN shown on your trainer's screen.</p>
          <input class="input" id="joinPin" placeholder="Game PIN" style="text-align:center;font-size:24px;letter-spacing:.2em;max-width:260px;margin:0 auto 12px" maxlength="6">
          <input class="input" id="joinName" placeholder="Your display name" value="${esc(u.name)}" style="max-width:260px;margin:0 auto 16px">
          <div><button class="btn amber lg" id="joinGo">Enter Lobby →</button></div>
          <p class="muted tiny mt">Prototype note: this launches a solo demo game against simulated teammates so you can experience the full flow on one device.</p>
        </div>
      </div>`;
    function mount() {
      document.getElementById("joinGo").addEventListener("click", () => {
        const name = document.getElementById("joinName").value.trim() || u.name;
        // Prototype: start a fresh demo game the player controls
        const quiz = S.get("quizzes", "qz_live_log");
        G = buildGame(quiz, false);
        BOT_NAMES.slice(0, 4).forEach((n) => addPlayer(n, true));
        const me = addPlayer(name, false, u.id);
        G.humanPlayerId = me.id;
        playerCountdown();
      });
    }
    return { title: "Join Live Game", subtitle: "Enter a game PIN", html, mount, fullBleed: true };
  };

  function playerCountdown() {
    let n = 3;
    stage(`<div style="margin:auto;text-align:center"><h2 style="opacity:.8">Get ready…</h2><div id="cd" style="font-size:120px;font-weight:900">${n}</div></div>`);
    const iv = setInterval(() => {
      n--;
      const cd = document.getElementById("cd");
      if (n <= 0) { clearInterval(iv); playerQuestion(); }
      else if (cd) cd.textContent = n;
    }, 900);
  }

  function playerQuestion() {
    G.idx++;
    if (G.idx >= G.qs.length) return playerEnd();
    const q = G.qs[G.idx];
    G.answeredThisQ = new Set();
    G.timeLeft = q.time || 20;
    const me = G.players.find((p) => p.id === G.humanPlayerId);

    stage(`
      <div class="live-top">
        <span class="pill blue">Q ${G.idx + 1} / ${G.qs.length}</span>
        <div class="grow"></div>
        <div class="timer-ring" id="ring" style="--deg:360deg"><span id="tsec">${G.timeLeft}</span></div>
      </div>
      <div class="live-q">${esc(q.text)}</div>
      <div class="live-opts">
        ${(q.type === "tf" ? ["True", "False"] : q.options).map((o, i) =>
          `<button class="live-opt ${KEY_COLORS[i]}" data-a="${i}"><span>${["🔺", "🔷", "⬛", "🟢"][i]}</span> ${esc(o)}</button>`).join("")}
      </div>
      <div class="text-c mt" style="opacity:.85">Score: <b id="myscore">${me.score.toLocaleString()}</b>${me.streak > 1 ? ` · 🔥 ${me.streak} streak` : ""}</div>`);

    // bots answer
    G.players.filter((p) => p.isBot).forEach((p) => {
      const delay = 600 + Math.random() * (G.timeLeft * 650);
      const target = G.idx;
      setTimeout(() => {
        if (!G || G.idx !== target) return;
        const chosen = Math.random() < 0.6 ? q.answer : Math.floor(Math.random() * (q.options.length || 2));
        recordAnswer(p, chosen, q, Math.max(1, G.timeLeft));
      }, delay);
    });

    document.querySelectorAll("[data-a]").forEach((b) =>
      b.addEventListener("click", () => {
        const chosen = +b.dataset.a;
        document.querySelectorAll("[data-a]").forEach((x) => (x.disabled = true));
        recordAnswer(me, chosen, q, G.timeLeft);
        const correct = chosen === q.answer;
        b.classList.add(correct ? "" : "dim");
        setTimeout(() => playerFeedback(correct, me), 400);
      }));

    G.timer = setInterval(() => {
      G.timeLeft--;
      const sec = document.getElementById("tsec"); const ring = document.getElementById("ring");
      if (sec) sec.textContent = Math.max(0, G.timeLeft);
      if (ring) ring.style.setProperty("--deg", Math.max(0, (G.timeLeft / (q.time || 20)) * 360) + "deg");
      if (G.timeLeft <= 0) { clearInterval(G.timer); if (!G.answeredThisQ.has(me.id)) recordAnswer(me, -1, q, 0); playerFeedback(false, me); }
    }, 1000);
  }

  function playerFeedback(correct, me) {
    if (G.timer) { clearInterval(G.timer); G.timer = null; }
    const ranked = [...G.players].sort((a, b) => b.score - a.score);
    const rank = ranked.findIndex((p) => p.id === me.id) + 1;
    stage(`<div style="margin:auto;text-align:center;max-width:520px;width:100%">
      <div style="font-size:80px">${correct ? "✅" : "❌"}</div>
      <h1 style="color:${correct ? "var(--emerald-500)" : "var(--rose-500)"}">${correct ? "Correct!" : "Incorrect"}</h1>
      <p style="opacity:.85">${esc(G.qs[G.idx].explain)}</p>
      <div class="card" style="background:rgba(255,255,255,.1);border:none;color:#fff;margin-top:16px">
        <div class="row between"><span>Your score</span><b>${me.score.toLocaleString()}</b></div>
        <div class="row between"><span>Current position</span><b>#${rank} of ${G.players.length}</b></div>
      </div>
      <button class="btn amber lg mt" id="nextP">${G.idx + 1 < G.qs.length ? "Next →" : "Final Results 🏆"}</button>
    </div>`);
    document.getElementById("nextP").addEventListener("click", () => playerQuestion());
  }

  function playerEnd() {
    S.update("live_games", G.game.id, { status: "ended" });
    const ranked = [...G.players].sort((a, b) => b.score - a.score);
    const me = G.players.find((p) => p.id === G.humanPlayerId);
    const rank = ranked.findIndex((p) => p.id === me.id) + 1;

    // award points to the real player
    const award = Math.round(me.score / 10) + (rank === 1 ? 500 : 0);
    S.addPoints(me.userId, award, "Live game: " + G.quiz.title);
    if (rank === 1) S.grantBadge(me.userId, "b_champ");
    SXA.refreshChrome && SXA.refreshChrome();

    stage(`<div style="margin:auto;text-align:center;max-width:560px;width:100%">
      <div style="font-size:80px">${rank === 1 ? "👑" : rank <= 3 ? "🎉" : "💪"}</div>
      <h1>${rank === 1 ? "You Won!" : "You finished #" + rank}</h1>
      <p style="opacity:.85">${esc(G.quiz.title)} · +${award} academy points earned</p>
      <div style="max-width:420px;margin:20px auto 0">
        ${ranked.map((p, i) => `<div class="row between center" style="background:rgba(255,255,255,${p.id === me.id ? ".22" : ".1"});border-radius:12px;padding:10px 16px;margin-bottom:8px">
          <b>${i + 1}. ${esc(p.name)}${p.id === me.id ? " (You)" : ""}</b><span>${p.score.toLocaleString()}</span></div>`).join("")}
      </div>
      <button class="btn amber lg mt" id="doneP">Back to Dashboard</button>
    </div>`);
    document.getElementById("doneP").addEventListener("click", () => { G = null; location.hash = "#/dashboard"; SXA.render(); });
  }
})();

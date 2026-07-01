/* ============================================================
   Solid Xpress Academy — Seed data
   All sample content lives here. On first run store.js copies
   this into localStorage (the "database"). Editing in-app
   mutates the copy; a factory reset re-seeds from this file.
   ============================================================ */
window.SXA = window.SXA || {};

SXA.seed = (function () {
  // -- Departments (section 3) -------------------------------------------
  const departments = [
    { id: "d_mkt",  name: "Marketing",                       icon: "📣" },
    { id: "d_sal",  name: "Sales",                            icon: "💼" },
    { id: "d_cs",   name: "Customer Service",                 icon: "🎧" },
    { id: "d_ops",  name: "Operation",                        icon: "⚙️" },
    { id: "d_fwd",  name: "Forwarding / Customs Declaration", icon: "📋" },
    { id: "d_hau",  name: "Haulage",                          icon: "🚛" },
    { id: "d_run",  name: "Runner",                           icon: "🏃" },
    { id: "d_dis",  name: "Dispatch",                         icon: "📦" },
    { id: "d_fin",  name: "Finance / Account",                icon: "💰" },
    { id: "d_mgt",  name: "Management",                       icon: "🏢" },
    { id: "d_wh",   name: "Warehouse",                        icon: "🏬" },
    { id: "d_trl",  name: "Transloading",                     icon: "🔀" },
  ];

  // -- Training categories (section 4) -----------------------------------
  const categories = [
    { id: "c_found", name: "Company Foundation",       color: "b1" },
    { id: "c_log",   name: "Logistics Foundation",     color: "b5" },
    { id: "c_cs",    name: "Customer Service Training", color: "b2" },
    { id: "c_ops",   name: "Operation Training",        color: "b1" },
    { id: "c_cust",  name: "Forwarding / Customs",      color: "b3" },
    { id: "c_permit",name: "Permit Training",           color: "b4" },
    { id: "c_sales", name: "Sales Training",            color: "b2" },
    { id: "c_fin",   name: "Finance Training",          color: "b3" },
    { id: "c_wh",    name: "Warehouse & Transloading",  color: "b5" },
    { id: "c_hr",    name: "HR and Culture",            color: "b4" },
    { id: "c_lead",  name: "Leadership Training",        color: "b1" },
    { id: "c_safety",name: "Safety Training",            color: "b3" },
    { id: "c_sop",   name: "SOP Training",                color: "b2" },
  ];

  // -- Roles (section 2) --------------------------------------------------
  const roles = [
    { id: "super_admin", name: "Super Admin" },
    { id: "trainer",     name: "Management / Trainer" },
    { id: "dept_manager",name: "Department Manager" },
    { id: "staff",       name: "Staff / Learner" },
  ];

  // -- Users --------------------------------------------------------------
  // NOTE: demo passwords are stored as a simple hash (store.hash). This is a
  // prototype convenience only — production must use bcrypt/argon2 server-side.
  const users = [
    { id: "u_admin", name: "Aisyah Rahman", email: "admin@solidxpress.com", role: "super_admin", dept: "d_mgt", pass: "admin123", avatarColor: "#7c3aed" },
    { id: "u_train", name: "Kenneth Lim",   email: "trainer@solidxpress.com", role: "trainer", dept: "d_mgt", pass: "trainer123", avatarColor: "#0ea5e9" },
    { id: "u_dm_cs", name: "Farah Nadia",   email: "csmanager@solidxpress.com", role: "dept_manager", dept: "d_cs", pass: "manager123", avatarColor: "#f59e0b" },
    { id: "u_dm_ops",name: "Rajesh Kumar",  email: "opsmanager@solidxpress.com", role: "dept_manager", dept: "d_ops", pass: "manager123", avatarColor: "#059669" },
    { id: "u_s1", name: "Wei Jie Tan",   email: "weijie@solidxpress.com", role: "staff", dept: "d_cs",  pass: "staff123", avatarColor: "#2563eb" },
    { id: "u_s2", name: "Nur Hidayah",   email: "hidayah@solidxpress.com", role: "staff", dept: "d_cs",  pass: "staff123", avatarColor: "#e11d48" },
    { id: "u_s3", name: "Arun Menon",    email: "arun@solidxpress.com",   role: "staff", dept: "d_ops", pass: "staff123", avatarColor: "#d97706" },
    { id: "u_s4", name: "Siti Aminah",   email: "siti@solidxpress.com",   role: "staff", dept: "d_fwd", pass: "staff123", avatarColor: "#059669" },
    { id: "u_s5", name: "Chong Mun Wai", email: "munwai@solidxpress.com", role: "staff", dept: "d_sal", pass: "staff123", avatarColor: "#7c3aed" },
    { id: "u_s6", name: "Deepak Raj",    email: "deepak@solidxpress.com", role: "staff", dept: "d_wh",  pass: "staff123", avatarColor: "#0369a1" },
  ];

  // -- Courses (section 5 + sample content section 19) --------------------
  // Each course has modules; each module carries a text lesson + key points.
  const courses = [
    {
      id: "co_intro", title: "Introduction to Solid Xpress", category: "c_found", dept: "all",
      emoji: "🚀", gradient: "", status: "Published", passingScore: 70, estMinutes: 25, certificate: true,
      objective: "Understand who Solid Xpress is, our 3S promise, and the customer-first mindset that guides every shipment.",
      keyPoints: ["3S Promise: Stable, Safe, Speedy", "Total logistics under one roof", "Customer-first mindset"],
      quizId: "qz_intro",
      modules: [
        { id: "m1", title: "Company Background", minutes: 6,
          text: "Solid Xpress M Sdn Bhd is a Malaysian total logistics provider offering sea freight, air freight, land transport, customs clearance, forwarding, haulage, warehousing, transloading and permit handling. Our goal is to move our customers' cargo reliably from origin to destination while removing the complexity of international trade.\n\nWe act as a single point of contact so that a customer does not need to coordinate separately with shipping lines, hauliers, customs agents and warehouses — Solid Xpress connects all of these into one seamless service." },
        { id: "m2", title: "The 3S Promise — Stable, Safe, Speedy", minutes: 7,
          text: "Every Solid Xpress team member delivers on three promises:\n\n• STABLE — consistent, dependable service the customer can plan around. Schedules are honoured, updates are regular, and there are no surprises.\n\n• SAFE — cargo integrity and compliance. Correct documentation, correct declarations, correct handling. Nothing is cut short in a way that risks the shipment or the law.\n\n• SPEEDY — we respect the customer's time. Fast quotations, fast responses, fast clearance, and proactive problem solving before delays occur." },
        { id: "m3", title: "Customer-First Mindset & Total Logistics", minutes: 6,
          text: "A customer-first mindset means we measure success by the customer's outcome, not by our internal convenience. When a customer contacts us, we respond, we take ownership, and we follow through.\n\nBecause we offer total logistics — freight, clearance, haulage, warehouse and transloading — every staff member should understand the full journey of a shipment so they can spot opportunities to help the customer and cross-refer services internally." },
      ],
    },
    {
      id: "co_freight", title: "Freight Forwarding Basics", category: "c_log", dept: "all",
      emoji: "🚢", gradient: "gradient-2", status: "Published", passingScore: 70, estMinutes: 35, certificate: true,
      objective: "Learn the fundamentals of freight forwarding: modes of transport, FCL vs LCL, import/export flow and core shipping documents.",
      keyPoints: ["Sea vs Air vs Land trade-offs", "FCL = full container, LCL = shared", "BL, Invoice, Packing List, CO"],
      quizId: "qz_freight",
      modules: [
        { id: "m1", title: "What is Freight Forwarding?", minutes: 7,
          text: "A freight forwarder arranges the transportation of goods on behalf of a shipper. We do not usually own the ships or aircraft — instead we book space, prepare documents, arrange customs clearance and coordinate inland transport, combining many services into one shipment solution." },
        { id: "m2", title: "Sea, Air & Land Freight", minutes: 8,
          text: "SEA FREIGHT — lowest cost per kg, best for large/heavy cargo, slowest transit (weeks). Priced by container (FCL) or volume/weight (LCL).\n\nAIR FREIGHT — fastest, highest cost, ideal for urgent or high-value/low-weight cargo. Priced on chargeable weight (greater of actual vs volumetric weight).\n\nLAND TRANSPORT — trucks and haulage for domestic and cross-border (e.g. Malaysia–Thailand–Singapore) movement, and for first/last-mile between port and customer." },
        { id: "m3", title: "FCL vs LCL", minutes: 6,
          text: "FCL (Full Container Load): the customer uses an entire container exclusively. Better for larger volumes, faster handling, less risk of damage.\n\nLCL (Less than Container Load): the customer's cargo shares a container with other shippers' goods (consolidation). Cheaper for small volumes but involves extra handling and consolidation time." },
        { id: "m4", title: "Import vs Export Flow", minutes: 7,
          text: "EXPORT flow (outbound): booking → cargo pickup → export customs declaration → port/terminal → loading on vessel → sail.\n\nIMPORT flow (inbound): vessel arrival → import customs declaration & duty → port release → haulage/delivery to consignee.\n\nEach stage produces documents and checkpoints that Operations must monitor." },
        { id: "m5", title: "Common Shipping Documents", minutes: 7,
          text: "• Bill of Lading (BL) — contract of carriage + receipt + document of title for the goods.\n• Commercial Invoice — value of goods, used for customs valuation.\n• Packing List — contents, weight, dimensions.\n• Certificate of Origin (CO / Form D) — where goods were made, used for preferential duty.\n• Shipping Instruction (SI) — shipper's instructions to the carrier for BL preparation." },
      ],
    },
    {
      id: "co_csupdate", title: "Customer Service Shipment Update SOP", category: "c_cs", dept: "d_cs",
      emoji: "🎧", gradient: "gradient-3", status: "Published", passingScore: 75, estMinutes: 30, certificate: true,
      objective: "Standardize how CS updates customers on shipment status, handles delays and complaints professionally.",
      keyPoints: ["Update format & frequency", "Delay handling script", "Professional WhatsApp tone"],
      quizId: "qz_cs",
      modules: [
        { id: "m1", title: "Daily Update Format", minutes: 6,
          text: "A good status update always contains: reference/BL no., current status, next milestone, and expected date. Example:\n\n\"Hi Mr Tan, update on your shipment SXM-2401: cargo loaded on vessel MV OCEAN STAR, ETD Port Klang 2 July, ETA Shanghai 9 July. We'll update again on arrival.\"" },
        { id: "m2", title: "ETA / ETD Updates", minutes: 6,
          text: "ETD = Estimated Time of Departure. ETA = Estimated Time of Arrival. Always state which port an ETA/ETD refers to, and flag immediately if the schedule changes. Never let a customer discover a delay before we tell them." },
        { id: "m3", title: "Delay & Complaint Handling", minutes: 9,
          text: "When there is a delay: (1) acknowledge quickly, (2) explain the cause honestly and simply, (3) state the new plan and date, (4) offer help. Do NOT hide, blame the customer, or over-promise.\n\nFor complaints: listen fully, apologise for the impact (not necessarily fault), take ownership, give a clear next step and a follow-up time — then actually follow up." },
        { id: "m4", title: "Professional WhatsApp & Email Templates", minutes: 9,
          text: "Keep messages clear and respectful. Use greeting + reference + update + next step. Avoid slang and ALL CAPS. Reply within the agreed response window. For formal matters (claims, disputes) prefer email so there is a record." },
      ],
    },
    {
      id: "co_customs", title: "Customs Clearance Basics", category: "c_cust", dept: "d_fwd",
      emoji: "📋", gradient: "gradient-4", status: "Published", passingScore: 75, estMinutes: 40, certificate: true,
      objective: "Understand import/export declarations, HS Codes, permit checking and the most common declaration mistakes.",
      keyPoints: ["K1 import, K2 export declarations", "HS Code drives duty & permits", "Check permits before arrival"],
      quizId: "qz_customs",
      modules: [
        { id: "m1", title: "Import & Export Declaration", minutes: 8,
          text: "In Malaysia, customs declarations are lodged through the SMK / uCustoms system. Common forms: K1 (import), K2 (export), K3 (movement within Malaysia), K8 (transhipment/bonded movement), ZB forms (free zone). An accurate declaration lists the correct HS code, value, quantity and required permits." },
        { id: "m2", title: "HS Code Basics", minutes: 8,
          text: "The Harmonized System (HS) Code classifies goods for customs. The code determines the duty/tax rate and whether a permit is required. Using the wrong HS code can cause wrong duty, penalties, permit issues and shipment delays — so classification must be done carefully and verified." },
        { id: "m3", title: "Permit Checking", minutes: 8,
          text: "Some goods are controlled and need a permit or approval from an agency BEFORE clearance — e.g. SIRIM (electrical), MAQIS (food/agri), DVS (animal products), MITI/Form D (preferential origin). Always check permit requirements early, ideally before the cargo arrives, to avoid demurrage." },
        { id: "m4", title: "Common Declaration Mistakes", minutes: 8,
          text: "Frequent errors: wrong HS code, wrong declared value, mismatched quantity/weight vs packing list, missing permit, wrong consignee, and wrong Incoterm affecting valuation. Cross-check invoice, packing list and BL against the declaration before submission." },
      ],
    },
    {
      id: "co_sales", title: "Sales Training for Logistics", category: "c_sales", dept: "d_sal",
      emoji: "💼", gradient: "gradient-5", status: "Published", passingScore: 70, estMinutes: 35, certificate: true,
      objective: "Build core logistics selling skills: profiling customers, asking the right questions, following up and closing.",
      keyPoints: ["Diagnose before you quote", "Sell total logistics solution", "Follow-up wins deals"],
      quizId: "qz_sales",
      modules: [
        { id: "m1", title: "Customer Profiling", minutes: 7,
          text: "Understand the customer's business: what they ship, trade lanes, volume, frequency, pain points and decision-makers. A profile lets you recommend the right solution instead of just a price." },
        { id: "m2", title: "Asking the Right Questions", minutes: 7,
          text: "Diagnose before prescribing. Ask about current provider, service gaps, timelines, cargo type and budget. Good questions build trust and uncover cross-sell opportunities (clearance, haulage, warehouse, transloading)." },
        { id: "m3", title: "Quotation Follow-up", minutes: 7,
          text: "Most deals are lost through no follow-up, not price. Agree a next step at every touchpoint, follow up within the promised time, and address objections directly. Track every quotation to closure." },
        { id: "m4", title: "Selling the Total Logistics Solution", minutes: 7,
          text: "Instead of selling one leg, position Solid Xpress as an end-to-end partner: freight + customs + haulage + warehouse + transloading. Bundling increases value to the customer and share of wallet for us." },
        { id: "m5", title: "Closing Professionally", minutes: 7,
          text: "Summarise value, confirm the customer's needs are met, handle final objections, and ask for the business clearly. After closing, hand over cleanly to Operations so the promised service is delivered." },
      ],
    },
  ];

  // -- Question bank (section 7, 20) --------------------------------------
  // type: mcq | tf | short   | difficulty: beginner|intermediate|advanced|expert
  const questions = [
    { id: "q1", course: "co_freight", category: "c_log", dept: "all", topic: "Shipping terms", type: "mcq", difficulty: "beginner", points: 1000, time: 20,
      text: "What does ETA mean?", options: ["Estimated Time of Arrival", "Estimated Tax Amount", "Export Transport Approval", "Electronic Trade Application"], answer: 0,
      explain: "ETA means Estimated Time of Arrival — when the vessel, flight, or shipment is expected to arrive." },
    { id: "q2", course: "co_customs", category: "c_cust", dept: "d_fwd", topic: "HS Code", type: "mcq", difficulty: "intermediate", points: 1000, time: 25,
      text: "What is the risk of using the wrong HS Code?", options: ["Customs penalty", "Wrong duty or tax", "Permit issue", "All of the above"], answer: 3,
      explain: "A wrong HS Code can cause customs penalties, wrong tax calculation, permit issues and shipment delay." },
    { id: "q3", course: "co_freight", category: "c_log", dept: "all", topic: "FCL/LCL", type: "mcq", difficulty: "beginner", points: 1000, time: 20,
      text: "What is the difference between FCL and LCL?", options: ["FCL is full container load, LCL is less than container load", "FCL is air shipment, LCL is sea shipment", "FCL is export only, LCL is import only", "No difference"], answer: 0,
      explain: "FCL means the customer uses the full container. LCL means cargo is consolidated with other shipments." },
    { id: "q4", course: "co_freight", category: "c_log", dept: "all", topic: "Documents", type: "mcq", difficulty: "beginner", points: 1000, time: 25,
      text: "What is the main purpose of a Bill of Lading (BL)?", options: ["It is a marketing brochure", "Contract of carriage, receipt of goods and document of title", "A customs duty receipt", "A driver's licence"], answer: 1,
      explain: "The BL is the contract of carriage, a receipt for the goods, and a document of title." },
    { id: "q5", course: "co_freight", category: "c_log", dept: "all", topic: "ETA/ETD", type: "tf", difficulty: "beginner", points: 800, time: 15,
      text: "ETD refers to the estimated time the shipment departs.", options: ["True", "False"], answer: 0,
      explain: "ETD = Estimated Time of Departure; ETA = Estimated Time of Arrival." },
    { id: "q6", course: "co_customs", category: "c_permit", dept: "d_fwd", topic: "Permits", type: "mcq", difficulty: "intermediate", points: 1000, time: 25,
      text: "Which agency permit may be required to import food products into Malaysia?", options: ["SIRIM", "MAQIS", "CIDB", "MTIB"], answer: 1,
      explain: "MAQIS (Malaysian Quarantine and Inspection Services) handles food, plant and animal imports." },
    { id: "q7", course: "co_csupdate", category: "c_cs", dept: "d_cs", topic: "Delay handling", type: "mcq", difficulty: "beginner", points: 1000, time: 25,
      text: "When a shipment is delayed, what should Customer Service do first?", options: ["Wait for the customer to ask", "Proactively inform the customer with the cause and new plan", "Blame the shipping line", "Cancel the shipment"], answer: 1,
      explain: "Always proactively inform the customer — acknowledge, explain the cause, and give the new plan and date." },
    { id: "q8", course: "co_customs", category: "c_cust", dept: "d_fwd", topic: "Declaration", type: "mcq", difficulty: "intermediate", points: 1000, time: 25,
      text: "Which document is used by customs to determine the value of imported goods?", options: ["Packing List", "Commercial Invoice", "Crew list", "Delivery order"], answer: 1,
      explain: "The Commercial Invoice states the value of goods and is used for customs valuation." },
    { id: "q9", course: "co_intro", category: "c_found", dept: "all", topic: "3S", type: "mcq", difficulty: "beginner", points: 800, time: 20,
      text: "What does the Solid Xpress 3S promise stand for?", options: ["Stable, Safe, Speedy", "Sea, Sky, Street", "Sell, Ship, Store", "Simple, Smart, Strong"], answer: 0,
      explain: "3S = Stable, Safe, Speedy — the core service promise of Solid Xpress." },
    { id: "q10", course: "co_sales", category: "c_sales", dept: "d_sal", topic: "GP", type: "mcq", difficulty: "intermediate", points: 1000, time: 25,
      text: "In logistics sales, what does 'GP' usually refer to?", options: ["General Post", "Gross Profit", "Global Port", "Goods Permit"], answer: 1,
      explain: "GP means Gross Profit — the margin left after direct costs of the shipment." },
    { id: "q11", course: "co_freight", category: "c_log", dept: "all", topic: "Transloading", type: "short", difficulty: "intermediate", points: 1000, time: 40,
      text: "In one line, what is transloading?", options: [], answer: "transferring cargo from one mode or container to another",
      explain: "Transloading is moving cargo from one transport mode/container to another (e.g. sea container to truck) during its journey." },
    { id: "q12", course: "co_sales", category: "c_sales", dept: "d_sal", topic: "Quotation", type: "mcq", difficulty: "beginner", points: 800, time: 25,
      text: "What should be checked BEFORE issuing a quotation?", options: ["Only the customer's name", "Cargo details, route, Incoterm and cost basis", "Nothing — quote fast", "The weather"], answer: 1,
      explain: "Check cargo type/volume, route, Incoterm and cost basis so the quote is accurate and profitable." },
  ];

  // -- Quizzes (link questions to courses / games) -----------------------
  const quizzes = [
    { id: "qz_intro",  title: "Introduction to Solid Xpress — Quiz", course: "co_intro",  questionIds: ["q9"], showAnswers: true, allowRetry: true },
    { id: "qz_freight",title: "Freight Forwarding Basics — Quiz", course: "co_freight", questionIds: ["q1","q3","q4","q5"], showAnswers: true, allowRetry: true },
    { id: "qz_cs",     title: "CS Shipment Update SOP — Quiz", course: "co_csupdate", questionIds: ["q7"], showAnswers: true, allowRetry: true },
    { id: "qz_customs",title: "Customs Clearance Basics — Quiz", course: "co_customs", questionIds: ["q2","q6","q8"], showAnswers: true, allowRetry: true },
    { id: "qz_sales",  title: "Sales Training — Quiz", course: "co_sales", questionIds: ["q10","q12"], showAnswers: true, allowRetry: true },
    { id: "qz_live_log", title: "Logistics Live Challenge", course: null, questionIds: ["q1","q3","q4","q9","q2"], live: true, showAnswers: true, allowRetry: false },
  ];

  // -- Badges (section 9) -------------------------------------------------
  const badges = [
    { id: "b_rookie",  name: "Logistics Rookie",       emoji: "🐣", desc: "Complete your first course", rule: "coursesCompleted>=1" },
    { id: "b_customs", name: "Customs Explorer",        emoji: "🧭", desc: "Pass a Customs course quiz", rule: "custom" },
    { id: "b_hs",      name: "HS Code Hero",            emoji: "🦸", desc: "Answer HS Code questions correctly", rule: "custom" },
    { id: "b_freight", name: "Freight Master",          emoji: "🚢", desc: "Complete Freight Forwarding Basics", rule: "custom" },
    { id: "b_permit",  name: "Permit Specialist",       emoji: "📜", desc: "Master permit training", rule: "custom" },
    { id: "b_csstar",  name: "Customer Service Star",   emoji: "⭐", desc: "Complete CS SOP training", rule: "custom" },
    { id: "b_closer",  name: "Sales Closer",            emoji: "🤝", desc: "Complete Sales training", rule: "custom" },
    { id: "b_ops",     name: "Operation Champion",      emoji: "🏆", desc: "Top of an Operation quiz", rule: "custom" },
    { id: "b_fin",     name: "Finance Accuracy Star",   emoji: "💎", desc: "Complete Finance training", rule: "custom" },
    { id: "b_whsafe",  name: "Warehouse Safety Hero",   emoji: "🦺", desc: "Complete Warehouse safety", rule: "custom" },
    { id: "b_champ",   name: "Solid Xpress Champion",   emoji: "👑", desc: "Win a live quiz game", rule: "custom" },
    { id: "b_3s",      name: "3S Culture Ambassador",   emoji: "🎖️", desc: "Score above 90% in any quiz", rule: "score>=90" },
  ];

  // -- Rewards (section 10) ----------------------------------------------
  const rewards = [
    { id: "r_gift",  name: "Mystery Gift",           cost: 1500, emoji: "🎁", stock: 10 },
    { id: "r_meal",  name: "Meal Voucher (RM20)",    cost: 2000, emoji: "🍱", stock: 25 },
    { id: "r_coffee",name: "Coffee Voucher",         cost: 800,  emoji: "☕", stock: 40 },
    { id: "r_merch", name: "Company Merchandise",    cost: 3000, emoji: "👕", stock: 15 },
    { id: "r_cert",  name: "Printed Certificate",    cost: 500,  emoji: "📄", stock: 999 },
    { id: "r_half",  name: "Half-day Privilege",     cost: 6000, emoji: "🏖️", stock: 5, approval: true },
    { id: "r_lucky", name: "Lucky Draw Entry",       cost: 300,  emoji: "🎟️", stock: 999 },
    { id: "r_recog", name: "Special Recognition Badge", cost: 1000, emoji: "🌟", stock: 999 },
  ];

  return { departments, categories, roles, users, courses, questions, quizzes, badges, rewards };
})();

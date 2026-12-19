/* অটো প্রশ্ন জেনারেটর: অ্যাডমিন প্যানেলে যোগ হয়।
   অধ্যায় ধরে MCQ ও CQ তৈরি করে ডেটাবেসে (ক্লাউডে রিলিজ বা খসড়ায়) জমা করে।
   app.js-এর ফাংশনগুলোই ব্যবহার করে; app.js বদলাতে হয় না। */
(function () {
  "use strict";
  const L = "কখগঘ";
  const BN_DIG = "০১২৩৪৫৬৭৮৯";
  const bn = n => String(n).replace(/\d/g, d => BN_DIG[d]);

  // স্মৃতি থেকে লেখা অধ্যায়ের তালিকা। বইয়ের সূচিপত্রের সাথে মিলিয়ে বদলে নিন।
  const DEFAULT_CH = {
    "পদার্থবিজ্ঞান (Physics)": ["ভৌত রাশি ও পরিমাপ", "গতি", "বল", "কাজ, ক্ষমতা ও শক্তি", "পদার্থের অবস্থা ও চাপ",
      "বস্তুর ওপর তাপের প্রভাব", "তরঙ্গ ও শব্দ", "আলোর প্রতিফলন", "আলোর প্রতিসরণ", "স্থির তড়িৎ", "চল তড়িৎ",
      "তড়িতের চৌম্বক ক্রিয়া", "আধুনিক পদার্থবিজ্ঞান ও ইলেকট্রনিক্স", "জীবন বাঁচাতে পদার্থবিজ্ঞান"],
    "রসায়ন (Chemistry)": ["রসায়নের ধারণা", "পদার্থের অবস্থা", "পদার্থের গঠন", "পর্যায় সারণি", "রাসায়নিক বন্ধন",
      "মোলের ধারণা ও রাসায়নিক গণনা", "রাসায়নিক বিক্রিয়া", "রসায়ন ও শক্তি", "এসিড-ক্ষার সমতা",
      "খনিজ সম্পদ: ধাতু-অধাতু", "খনিজ সম্পদ: জীবাশ্ম", "আমাদের জীবনে রসায়ন"]
  };

  // তৈরির ক্রম: নবম-দশম (বিজ্ঞান → ব্যবসায় শিক্ষা → মানবিক → বাকি), তারপর ৮ম, ৭ম, ৬ষ্ঠ, ৫ম
  const CLASS_ORDER = ["৯ম-১০ম শ্রেণি (SSC)", "৮ম শ্রেণি", "৭ম শ্রেণি", "৬ষ্ঠ শ্রেণি", "৫ম শ্রেণি"];
  const SSC_FIRST = ["পদার্থবিজ্ঞান (Physics)", "রসায়ন (Chemistry)", "জীববিজ্ঞান (Biology)", "উচ্চতর গণিত (Higher Math)",
    "হিসাববিজ্ঞান (Accounting)", "ফিন্যান্স ও ব্যাংকিং", "ব্যবসায় উদ্যোগ",
    "বাংলাদেশের ইতিহাস ও বিশ্বসভ্যতা", "ভূগোল ও পরিবেশ", "পৌরনীতি ও নাগরিকতা", "অর্থনীতি (Economics)"];
  const MCQ_PER_CALL = 20, CQ_PER_CALL = 8;
  const CH_KEY = "qb_gen_chapters_v1", TP_KEY = "qb_gen_topics_v1";

  // ---------------------------------------------------------- প্রম্পট
  function buildPrompt(o, kind, n, existing, topics) {
    const head = "তুমি বাংলাদেশের NCTB পাঠ্যক্রমের একজন অভিজ্ঞ প্রশ্নপ্রণেতা।\n" +
      `শ্রেণি: ${o.cls}\nবিষয়: ${o.sub}\nঅধ্যায়: ${o.ch}\n`;
    const ex = existing.length
      ? "এই প্রশ্নগুলো আগেই আছে, এগুলোর মতো বা কাছাকাছি কিছু করবে না:\n" + existing.slice(-40).map(s => "- " + s.slice(0, 50)).join("\n") + "\n"
      : "";
    const tp = topics && topics.length ? "এই ব্যাচে এই উপবিষয়গুলো থেকে ভিন্ন ভিন্ন ধারণার প্রশ্ন করো: " + topics.join("; ") + "\n" : "";
    const div = "প্রতিটি প্রশ্ন নিজেদের মধ্যে এবং আগের প্রশ্ন থেকে অর্থে ও শব্দে স্পষ্টভাবে আলাদা হবে; একই ধাঁচের বাক্য, একই সংখ্যা বা একই অপশন-সেট বারবার ব্যবহার করবে না।\n";
    const math = "গাণিতিক সূত্র বা সংখ্যা থাকলে LaTeX আকারে $...$ এর ভেতরে লেখো (যেমন $\\\\frac{a}{b}$); JSON-এ ব্যাকস্ল্যাশ দ্বিগুণ করবে।\n";
    if (kind === "mcq") {
      return head + `এই অধ্যায় থেকে ${n}টি নতুন বহুনির্বাচনি প্রশ্ন (MCQ) তৈরি করো।\n` +
        "নিয়ম: তথ্য নির্ভুল হবে; জ্ঞান, অনুধাবন ও প্রয়োগ স্তর মিশিয়ে করো; চারটি অপশন ভিন্ন ও যুক্তিসংগত হবে; " +
        "সঠিক উত্তর ক, খ, গ, ঘ-তে সমানভাবে ছড়িয়ে দাও; গাণিতিক প্রশ্নের উত্তর নিজে যাচাই করো। অপশনে ক/খ/গ/ঘ লিখো না।\n" +
        math + div + tp + ex +
        'শুধু JSON দাও, অন্য কিছু নয়: {"questions":[{"q":"...","opts":["...","...","...","..."],"ans":"খ"}]}';
    }
    const ans = o.withAns ? ',"ans":["ক-এর উত্তর","খ-এর উত্তর","গ-এর উত্তর","ঘ-এর উত্তর"]' : "";
    return head + `এই অধ্যায় থেকে ${n}টি নতুন সৃজনশীল প্রশ্ন (CQ) তৈরি করো।\n` +
      "প্রতিটিতে একটি নতুন উদ্দীপক (stem) এবং ঠিক চারটি অংশ (subs): ক-জ্ঞানমূলক, খ-অনুধাবনমূলক, গ-প্রয়োগমূলক, " +
      "ঘ-উচ্চতর দক্ষতামূলক। অংশের লেখায় ক/খ/গ/ঘ লিখো না। গাণিতিক হলে সংখ্যা সহজ ও নির্ভুল রাখো। উদ্দীপক বৈচিত্র্যময় হবে।\n" +
      (o.withAns ? "প্রতিটি অংশের সংক্ষিপ্ত নির্ভুল উত্তর ans-এ দাও।\n" : "") + math + div + tp + ex +
      'শুধু JSON দাও, অন্য কিছু নয়: {"questions":[{"stem":"...","subs":[{"text":"..."},{"text":"..."},{"text":"..."},{"text":"..."}]' + ans + "}]}";
  }

  // ---------------------------------------------------------- রূপান্তর
  const clean = s => String(s == null ? "" : s).replace(/^\s*\(?[কখগঘ]\)?[.)।:]\s*/, "").trim();

  function mkMcq(r, o) {
    if (!r || typeof r !== "object") return null;
    const q = String(r.q || r.question || "").trim();
    const opts = (r.opts || r.options || []).map(clean).filter(Boolean);
    let a = String(r.ans || r.answer || "").trim().charAt(0);
    a = ({ a: "ক", b: "খ", c: "গ", d: "ঘ", A: "ক", B: "খ", C: "গ", D: "ঘ" })[a] || a;
    if (!q || opts.length !== 4 || new Set(opts).size < 4 || L.indexOf(a) < 0) return null;
    return normItem({
      className: o.cls, subject: o.sub, chapter: o.ch, type: "mcq", marks: "১",
      data: { q, opts: opts.map((t, i) => L[i] + ". " + t), ans: a }
    });
  }

  function mkCq(r, o) {
    if (!r || typeof r !== "object") return null;
    const stem = String(r.stem || "").trim();
    const subs = (r.subs || []).slice(0, 4);
    if (!stem || subs.length !== 4 || subs.some(s => !s || !clean(s.text || s))) return null;
    const marks = ["১", "২", "৩", "৪"];
    const data = {
      stem, mainMarks: "",
      subs: subs.map((s, i) => ({ label: L[i] + ".", text: clean(s.text || s), marks: marks[i] }))
    };
    if (o.withAns && Array.isArray(r.ans) && r.ans.length === 4 && r.ans.every(x => String(x).trim()))
      data.ans = r.ans.map((x, i) => L[i] + ". " + clean(x)).join(" ");
    return normItem({ className: o.cls, subject: o.sub, chapter: o.ch, type: "cq", marks: "", data });
  }

  // ---------------------------------------------------------- মিল যাচাই (char-trigram Jaccard)
  // app.js-এর fpOf/tris/jaccard ব্যবহার করে। MCQ-তে প্রশ্ন ও অপশন, CQ-তে উদ্দীপক ও চার অংশ মিলিয়ে দেখা হয়।
  const triCache = new WeakMap();
  function triOf(it) {
    let t = triCache.get(it);
    if (!t) { t = tris(fpOf(it).full); triCache.set(it, t); }
    return t;
  }
  function makePool(cls, sub) {
    return (IC().csDb.get(cls + "||" + sub) || []).map(x => ({ type: x.type, tri: triOf(x) }));
  }
  function tooSimilar(pool, it, thr) {
    const t = triOf(it);
    for (const p of pool) {
      if (p.type !== it.type) continue;
      const a = t.size, b = p.tri.size;
      if (!a || !b || Math.min(a, b) / Math.max(a, b) <= thr) continue;   // Jaccard ≤ ছোট/বড়, তাই দ্রুত বাদ
      if (jaccard(t, p.tri) > thr) return true;
    }
    return false;
  }

  try { globalThis.__qbGen = { buildPrompt, mkMcq, mkCq, tooSimilar }; } catch (e) { /* ignore */ }

  // ---------------------------------------------------------- UI (শুধু ব্রাউজারে)
  if (typeof document === "undefined") return;
  const host = document.querySelector("#adm-panel .addwrap > div") || document.querySelector("#adm-panel .addwrap") || document.getElementById("adm-panel");
  if (!host) {
    try { window.__errs && window.__errs.push("autogen.js: অ্যাডমিন প্যানেল (#adm-panel) পাওয়া যায়নি, index.html সঠিক সংস্করণের কিনা দেখুন"); window.__showErr && window.__showErr(); } catch (e) { /* ignore */ }
    return;
  }
  if (document.getElementById("gen-panel")) return;
  const $ = id => document.getElementById(id);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let running = false, stopFlag = false;
  // app.js থেকে যেসব নাম লাগে (না থাকলে শুরুতেই পরিষ্কার বার্তা দেওয়া হবে)
  const REQUIRED = ["normItem", "IC", "tris", "fpOf", "jaccard", "aiCall", "aiExtractList", "firebaseAI", "relApply",
    "dbmPersistLocal", "itemsBump", "nextSeq", "DB_CLASSES_ALL", "CURRICULUM_DATA", "chaptersFor", "cloudLoad",
    "escapeHtml", "toast", "renderAdminStats", "dbmRender", "AI_DEFAULT_MODEL", "CFG", "store"];

  host.insertAdjacentHTML("afterbegin", `
  <div class="panel" id="gen-panel">
    <div class="lbl" style="font-size:14px;color:var(--ink);font-weight:700;margin-bottom:8px">🤖 অটো প্রশ্ন জেনারেটর (সংস্করণ ৩) — অধ্যায় ধরে MCQ + CQ</div>
    <p class="hint" style="margin-bottom:8px">শ্রেণি, বিষয় ও অধ্যায় লিখে শুরু চাপলে প্রশ্ন নিজে নিজে তৈরি হয়ে প্রতি ব্যাচ শেষে খসড়ায় জমা হতে থাকবে। "সব শ্রেণি" বেছে শুরু চাপলে নবম-দশম (বিজ্ঞান → ব্যবসায় শিক্ষা → মানবিক), তারপর ৮ম, ৭ম, ৬ষ্ঠ, ৫ম শ্রেণির সব বিষয় একে একে চলবে। অধ্যায়ের তালিকা AI নিজে তৈরি করে সংরক্ষণ করে রাখে। ট্যাব খোলা রাখুন। থামলে বা দৈনিক লিমিট শেষ হলে পরে আবার চালালে যেখানে থেমেছিল সেখান থেকে চলবে। AI কী ও মডেল "AI সাজেস্ট" পাতা থেকে নেওয়া হয়; কী না থাকলে লগইন করা Firebase AI।</p>
    <div class="grid2" style="margin-bottom:8px">
      <div class="field"><label for="gen-scope">কী তৈরি হবে</label><select id="gen-scope">
        <option value="ch">শুধু নিচে লেখা অধ্যায় (শ্রেণি → বিষয় → অধ্যায়)</option>
        <option value="one">নিচে বাছা বিষয়ের সব অধ্যায়</option>
        <option value="class">নিচে বাছা শ্রেণির সব বিষয়</option>
        <option value="all">সব শ্রেণি, সব বিষয় (৯ম-১০ম, ৮ম, ৭ম, ৬ষ্ঠ, ৫ম)</option></select></div>
      <div class="field"><label for="gen-class">শ্রেণি</label><select id="gen-class"></select></div>
      <div class="field"><label for="gen-subject">বিষয়</label><select id="gen-subject"></select></div>
      <div class="field"><label for="gen-nm">প্রতি অধ্যায়ে MCQ</label><input type="number" id="gen-nm" value="50" min="0" max="300"></div>
      <div class="field"><label for="gen-nc">প্রতি অধ্যায়ে CQ</label><input type="number" id="gen-nc" value="50" min="0" max="300"></div>
      <div class="field"><label for="gen-sim">সর্বোচ্চ মিল (%): এর বেশি মিললে প্রশ্ন বাদ</label><input type="number" id="gen-sim" value="50" min="10" max="95"></div>
      <div class="field"><label for="gen-delay">প্রতি কলের মাঝে বিরতি (সেকেন্ড)</label><input type="number" id="gen-delay" value="4" min="0" max="60"></div>
    </div>
    <div class="field"><label for="gen-ch">অধ্যায় (লিখুন বা তালিকা থেকে বাছুন; নাম বা শুধু নম্বর, যেমন: গতি বা ২। একাধিক হলে কমা দিয়ে)</label>
      <input type="text" id="gen-ch" list="gen-ch-list" placeholder="যেমন: গতি"><datalist id="gen-ch-list"></datalist></div>
    <div class="field" style="margin-top:8px"><label for="gen-chs">অধ্যায়ের তালিকা ("সব অধ্যায়" মোডে এটাই ব্যবহার হবে; প্রতি লাইনে একটি)। বইয়ের সূচিপত্রের সাথে মিলিয়ে নিন</label>
      <textarea id="gen-chs" rows="7" placeholder="ভৌত রাশি ও পরিমাপ&#10;গতি&#10;বল"></textarea></div>
    <label style="display:block;margin:8px 0"><input type="checkbox" id="gen-rel"> সরাসরি রিলিজ করুন (ব্যবহারকারীরা দেখতে পাবে)। বন্ধ থাকলে প্রতিটি ব্যাচ তৈরি হওয়ামাত্র খসড়ায় জমা হয় (শুধু আপনি দেখেন)। ডেটাবেস ম্যানেজার থেকে দেখে পরে রিলিজ করুন</label>
    <label style="display:block;margin:8px 0"><input type="checkbox" id="gen-ans"> CQ-এর উত্তরসংকেতও তৈরি করুন (সময় ও খরচ বাড়ে)</label>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" id="gen-go" type="button">▶ শুরু করুন</button><button class="btn" id="gen-stop" type="button" disabled>■ থামান</button></div>
    <div id="gen-log" class="hint" style="white-space:pre-wrap;max-height:280px;overflow:auto;margin-top:8px;font-family:monospace;font-size:12px"></div>
  </div>`);

  function log(t) {
    const el = $("gen-log");
    el.textContent += t + "\n";
    const lines = el.textContent.split("\n");
    if (lines.length > 300) el.textContent = lines.slice(-300).join("\n");
    el.scrollTop = el.scrollHeight;
  }

  const fmtCh = (list) => list.map((s, i) => /^অধ্যায়/.test(s) ? s : `অধ্যায় ${bn(i + 1)}: ${s}`);
  const cacheGet = (key, k) => { try { return (store.get(key, {}) || {})[k]; } catch (e) { return undefined; } };
  const cacheSet = (key, k, v) => { try { const m = store.get(key, {}) || {}; m[k] = v; store.set(key, m); } catch (e) { /* ignore */ } };

  function fillClasses() {
    const cs = DB_CLASSES_ALL();
    const sel = $("gen-class");
    sel.innerHTML = cs.map(c => `<option>${escapeHtml(c)}</option>`).join("");
    const i = cs.findIndex(c => /SSC/.test(c));
    if (i >= 0) sel.selectedIndex = i;
    fillSubjects();
  }
  function fillSubjects() {
    const subs = CURRICULUM_DATA[$("gen-class").value] || [];
    $("gen-subject").innerHTML = subs.map(s => `<option>${escapeHtml(s)}</option>`).join("");
    fillChapters();
  }
  function fillChapters() {
    const cls = $("gen-class").value, sub = $("gen-subject").value;
    let list = cacheGet(CH_KEY, cls + "|" + sub);
    if (!Array.isArray(list) || !list.length) {
      list = [];
      if (/SSC/.test(cls) && DEFAULT_CH[sub]) list = fmtCh(DEFAULT_CH[sub]);
      else { try { list = chaptersFor(cls, sub).slice(); } catch (e) { /* ignore */ } }
    }
    $("gen-chs").value = list.join("\n");
    $("gen-ch-list").innerHTML = list.map(c => `<option value="${escapeHtml(c)}">`).join("");
  }
  $("gen-class").addEventListener("change", fillSubjects);
  $("gen-subject").addEventListener("change", fillChapters);
  fillClasses();


  // ব্যবহারকারীর লেখা অধ্যায় (নাম বা নম্বর) → তালিকার পূর্ণ নাম ("অধ্যায় ২: গতি")
  const stripCh = t => String(t).replace(/^\s*অধ্যায়\s*[0-9০-৯]+\s*[:：.\-–—]?\s*/, "").trim();
  const toInt = t => parseInt(String(t).replace(/[০-৯]/g, d => BN_DIG.indexOf(d)), 10);
  function knownChapters(cls, sub) {
    let list = cacheGet(CH_KEY, cls + "|" + sub);
    if (Array.isArray(list) && list.length) return list;
    list = [];
    if (/SSC/.test(cls) && DEFAULT_CH[sub]) list = fmtCh(DEFAULT_CH[sub]);
    else { try { list = chaptersFor(cls, sub).slice(); } catch (e) { /* ignore */ } }
    return list;
  }
  function resolveChapters(cls, sub, typed) {
    const list = knownChapters(cls, sub);
    return String(typed || "").split(/[,\n،]/).map(x => x.trim()).filter(Boolean).map(x => {
      if (/^[0-9০-৯]+$/.test(x) && list[toInt(x) - 1]) return list[toInt(x) - 1];
      const t = stripCh(x);
      return list.find(c => c === x) || list.find(c => stripCh(c) === t) ||
        (t.length > 1 && list.find(c => stripCh(c).includes(t))) || x;
    });
  }

  // ---------------------------------------------------------- AI কল
  const isFatal = e => !!(e && (e.quota || /কী নেই|লগইন করুন|API key|unauthor|invalid x-api-key|permission/i.test(String(e.message || e))));

  async function ask(promptText) {
    const provider = ($("ai-provider") && $("ai-provider").value) || "gemini";
    const key = ($("ai-key") && $("ai-key").value.trim()) || "";
    const model = ($("ai-model") && $("ai-model").value.trim()) || AI_DEFAULT_MODEL[provider];
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        if (key) return await aiCall(provider, key, model, promptText, false);
        if (!CFG.firebase) throw new Error("AI কী নেই। \"AI সাজেস্ট\" পাতায় কী দিন, বা Firebase চালু করুন।");
        await fbReady;
        if (!fb || !fbUser) throw new Error("Firebase AI-র জন্য লগইন করুন।");
        return await firebaseAI(promptText);
      } catch (e) {
        const m = String(e && e.message || e);
        if (/কী নেই|লগইন করুন|API key|unauthor|invalid x-api-key|permission/i.test(m)) throw e;
        if (attempt === 3) {
          if (/quota|rate|429|exhaust|overload|RESOURCE/i.test(m)) { const q = new Error("API-র লিমিট শেষ: " + m.slice(0, 100)); q.quota = true; throw q; }
          throw e;
        }
        const w = 15 * (attempt + 1);
        log(`   ! AI ত্রুটি (${m.slice(0, 80)}); ${w}s পরে আবার...`);
        await sleep(w * 1000);
      }
    }
  }

  function jsonObj(text) {
    let t = String(text || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
    try { return JSON.parse(t); } catch (e) { /* ignore */ }
    const a = t.indexOf("{"), b = t.lastIndexOf("}");
    if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { /* ignore */ } }
    return null;
  }

  // বিষয়ের অধ্যায় তালিকা: সংরক্ষিত → ডিফল্ট (SSC পদার্থ/রসায়ন) → AI থেকে
  async function getChapters(cls, sub) {
    const k = cls + "|" + sub;
    const c = cacheGet(CH_KEY, k);
    if (Array.isArray(c) && c.length) return c;
    let list;
    if (/SSC/.test(cls) && DEFAULT_CH[sub]) list = fmtCh(DEFAULT_CH[sub]);
    else {
      log(`   অধ্যায়ের তালিকা তৈরি হচ্ছে: ${cls} | ${sub}`);
      const o = jsonObj(await ask(
        `বাংলাদেশের NCTB পাঠ্যক্রমের ${cls}-এর "${sub}" পাঠ্যবইয়ের অধ্যায়ের (বা ইউনিটের/পাঠের) তালিকা ক্রমানুসারে দাও। ` +
        "শুধু নামগুলো, নম্বর ছাড়া। নিশ্চিত না হলে সবচেয়ে সম্ভাব্য তালিকা দাও। " +
        'শুধু JSON দাও: {"chapters":["...","..."]}'));
      const arr = o && Array.isArray(o.chapters) ? o.chapters.map(s => String(s).trim()).filter(Boolean) : [];
      if (arr.length < 2 || arr.length > 40) throw new Error("অধ্যায়ের তালিকা পাওয়া যায়নি");
      list = fmtCh(arr);
    }
    cacheSet(CH_KEY, k, list);
    log("   তালিকা: " + list.join(" | "));
    return list;
  }

  async function getTopics(o) {
    const k = o.cls + "|" + o.sub + "|" + o.ch;
    const c = cacheGet(TP_KEY, k);
    if (Array.isArray(c) && c.length) return c;
    const out = jsonObj(await ask(
      `বাংলাদেশের NCTB পাঠ্যক্রমের ${o.cls}-এর "${o.sub}" বইয়ের "${o.ch}" অধ্যায়ের ১২ থেকে 16টি আলাদা উপবিষয় (টপিক) ছোট নামে তালিকা করো। ` +
      'শুধু JSON দাও: {"topics":["...","..."]}'));
    const arr = out && Array.isArray(out.topics) ? out.topics.map(s => String(s).trim()).filter(Boolean).slice(0, 20) : [];
    if (arr.length) cacheSet(TP_KEY, k, arr);
    return arr;
  }

  // ---------------------------------------------------------- একটি বিষয়ের কাজ
  // একটি ব্যাচ খসড়ায় (বা ক্লাউডে) সঙ্গে সঙ্গে জমা করে। সফল হলে true
  async function flush(items, cfg) {
    if (!items.length) return true;
    try {
      if (cfg.release) {
        items.forEach(x => { x.rel = true; });
        await relApply([], items, (n, t) => log(`   ☁ ক্লাউডে লেখা: ${bn(n)}/${bn(t)}`));
      } else {
        dbmPersistLocal([], items);
      }
      try { renderAdminStats(); dbmRender(); } catch (e) { /* ignore */ }
      return true;
    } catch (e) {
      const m = e && e.code === "permission-denied" ? "Firestore Rules-এ অ্যাডমিনের লেখার অনুমতি দিন"
        : (/quota/i.test(String(e && (e.name || e.message))) ? "ব্রাউজারের জায়গা ভরে গেছে। ডেটাবেস ম্যানেজার থেকে খসড়া রিলিজ করে বা মুছে জায়গা করুন" : (e && e.message || e));
      log("   ! জমা ব্যর্থ: " + m);
      if (cfg.release) {
        try { items.forEach(x => { x.rel = false; }); dbmPersistLocal([], items); log("   ↳ প্রশ্নগুলো খসড়ায় রাখা হয়েছে"); } catch (e2) { /* ignore */ }
      }
      return false;
    }
  }

  async function doSubject(cls, sub, chapters, cfg) {
    if (CFG.firebase) { try { await cloudLoad(cls, sub); } catch (e) { log("ক্লাউড থেকে বর্তমান প্রশ্ন আনা যায়নি: " + (e.message || e)); } }
    itemsBump();
    const pool = makePool(cls, sub);   // এই শ্রেণি-বিষয়ের সব আগের প্রশ্ন (সব অধ্যায়)

    for (const ch of chapters) {
      if (stopFlag) return;
      const o = { cls, sub, ch, withAns: cfg.withAns };
      const have = t => (IC().csDb.get(cls + "||" + sub) || []).filter(x => x.chapter === ch && x.type === t);
      let saved = 0;
      let topics = null;
      log(`\n▶ ${sub} | ${ch}`);

      for (const kind of ["mcq", "cq"]) {
        const target = kind === "mcq" ? cfg.nM : cfg.nC;
        const per = kind === "mcq" ? MCQ_PER_CALL : CQ_PER_CALL;
        const texts = have(kind).map(x => x.question);
        let got = have(kind).length, fails = 0, batchNo = 0, rej = 0;
        if (got >= target) { log(`   ${kind.toUpperCase()}: আগেই ${bn(got)}টি আছে, এড়িয়ে যাওয়া হলো`); continue; }

        if (topics === null) {
          try { topics = await getTopics(o); }
          catch (e) { if (isFatal(e)) { log("   ! " + (e.message || e)); stopFlag = true; break; } topics = []; }
        }

        while (got < target && !stopFlag && fails < 6) {
          const n = Math.min(per, target - got);
          const tp = topics.length ? [0, 1, 2].map(j => topics[(batchNo * 3 + j) % topics.length]) : [];
          batchNo++;
          let items = [];
          try {
            items = aiExtractList(await ask(buildPrompt(o, kind, n, texts, tp)));
          } catch (e) {
            log(`   ! ${kind.toUpperCase()} ব্যর্থ: ${e.message || e}`);
            if (isFatal(e)) { stopFlag = true; break; }
            fails++; continue;
          }
          const batch = [];
          items.forEach(r => {
            if (got + batch.length >= target) return;
            const it = kind === "mcq" ? mkMcq(r, o) : mkCq(r, o);
            if (!it) return;
            if (tooSimilar(pool, it, cfg.thr)) { rej++; return; }
            it.src = "db"; it.seq = nextSeq();
            pool.push({ type: it.type, tri: triOf(it) });
            batch.push(it); texts.push(it.question);
          });
          if (batch.length) {
            if (!(await flush(batch, cfg))) { stopFlag = true; break; }   // প্রতি ব্যাচ শেষেই জমা
            got += batch.length; saved += batch.length;
          }
          fails = batch.length ? 0 : fails + 1;
          log(`   ${kind.toUpperCase()}: ${bn(got)}/${bn(target)} ${cfg.release ? "(রিলিজ হয়েছে)" : "(খসড়ায় জমা)"}`);
          if (cfg.delay) await sleep(cfg.delay);
        }
        if (rej) log(`   (${bn(rej)}টি ${bn(Math.round(cfg.thr * 100))}%-এর বেশি মিলে যাওয়ায় বাদ দেওয়া হয়েছে)`);
        if (stopFlag) break;
      }

      if (saved) log(`   ✔ এই অধ্যায়ে নতুন ${bn(saved)}টি প্রশ্ন ${cfg.release ? "রিলিজ হয়েছে" : "খসড়ায় জমা হয়েছে"}`);
      else if (!stopFlag) log("   নতুন প্রশ্ন যোগ হয়নি (আগেই পূর্ণ বা সব ব্যর্থ)।");
    }
  }

  // ---------------------------------------------------------- কাতার ও মূল চালক
  function buildQueue(scope) {
    const cls = $("gen-class").value, sub = $("gen-subject").value;
    if (scope === "one" || scope === "ch") return [[cls, sub]];
    const classes = scope === "class" ? [cls] : CLASS_ORDER.filter(c => CURRICULUM_DATA[c]);
    const q = [];
    classes.forEach(c => {
      let subs = (CURRICULUM_DATA[c] || []).map((s, i) => ({ s, i }));
      if (/SSC/.test(c)) {
        const r = s => { const k = SSC_FIRST.indexOf(s); return k < 0 ? 100 : k; };
        subs.sort((a, b) => r(a.s) - r(b.s) || a.i - b.i);
      }
      subs.forEach(x => q.push([c, x.s]));
    });
    return q;
  }

  async function run() {
    if (running) return;
    if (!isAdmin) { toast("অ্যাডমিন হিসেবে ঢুকুন"); return; }
    const scope = $("gen-scope").value;
    const missing = REQUIRED.filter(n => { try { return typeof (0, eval)(n) === "undefined"; } catch (e) { return e instanceof ReferenceError; } });
    if (missing.length) { log("! app.js-এ এই ফাংশন/ভেরিয়েবল পাওয়া যায়নি: " + missing.join(", ") + "\n  app.js ও autogen.js একই সংস্করণের কিনা দেখুন।"); return; }
    const cfg = {
      nM: Math.max(0, parseInt($("gen-nm").value, 10) || 0),
      nC: Math.max(0, parseInt($("gen-nc").value, 10) || 0),
      thr: Math.min(0.95, Math.max(0.1, (parseFloat($("gen-sim").value) || 50) / 100)),
      delay: Math.max(0, parseFloat($("gen-delay").value) || 0) * 1000,
      release: $("gen-rel").checked,
      withAns: $("gen-ans").checked
    };
    if (cfg.release && !CFG.firebase) { log("রিলিজের জন্য config.js-এ Firebase দরকার। রিলিজ বন্ধ করে খসড়ায় রাখুন।"); return; }
    const queue = buildQueue(scope);

    running = true; stopFlag = false;
    $("gen-go").disabled = true; $("gen-stop").disabled = false;
    window.onbeforeunload = () => "জেনারেটর চলছে। বন্ধ করবেন?";
    log(`\n== শুরু: ${bn(queue.length)}টি বিষয় ==`);

    try {
      for (let qi = 0; qi < queue.length && !stopFlag; qi++) {
        const [cls, sub] = queue[qi];
        log(`\n######## ${bn(qi + 1)}/${bn(queue.length)} ${cls} | ${sub} ########`);
        let chapters;
        if (scope === "ch") {
          chapters = resolveChapters(cls, sub, $("gen-ch").value);
          if (!chapters.length) { log("   ! অধ্যায় লিখুন (বা তালিকা থেকে বাছুন)।"); stopFlag = true; break; }
          log("   অধ্যায়: " + chapters.join(" | "));
        } else if (scope === "one") {
          chapters = fmtCh($("gen-chs").value.split("\n").map(s => s.trim()).filter(Boolean));
          if (chapters.length) cacheSet(CH_KEY, cls + "|" + sub, chapters);
        } else {
          try { chapters = await getChapters(cls, sub); }
          catch (e) {
            log("   ! " + (e.message || e));
            if (isFatal(e)) { stopFlag = true; break; }
            continue;
          }
        }
        if (!chapters.length) { log("   অধ্যায়ের তালিকা খালি।"); continue; }
        await doSubject(cls, sub, chapters, cfg);
      }
      log(stopFlag ? "\nথামানো হয়েছে। আবার চালালে যেখানে থেমেছিল সেখান থেকে চলবে।" : "\n✅ সব শেষ।");
    } catch (e) {
      log("ত্রুটি: " + (e.message || e));
    } finally {
      running = false; window.onbeforeunload = null;
      $("gen-go").disabled = false; $("gen-stop").disabled = true;
    }
  }

  $("gen-go").addEventListener("click", run);
  $("gen-stop").addEventListener("click", () => { stopFlag = true; log("থামানো হচ্ছে (বর্তমান কল শেষ হলে)..."); });
})();

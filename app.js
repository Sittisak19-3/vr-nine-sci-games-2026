// ==========================================
// 1. ตั้งค่าลิงก์ Google Apps Script Web App
// ==========================================
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzh2RhdbFe1TACYQyKR9R2B9TLxg9TScFYdS1zVU1GUapzy3KQHfJ1NQ1V8kUCRXz7z/exec";

// ==========================================
// 2. ส่งข้อมูลไปบันทึกใน Google Sheets
// ==========================================
let pendingSaves = 0;
let saveVersion = 0;
const saveQueues = {};
window.addEventListener("beforeunload", e => {
  if (pendingSaves > 0) { e.preventDefault(); e.returnValue = ""; }
});

function setStatus(text) {
  const el = document.getElementById("lastUpdate");
  if (el) el.textContent = text;
}

function syncToGoogleSheet(payload) {
  const body = JSON.stringify(payload);
  pendingSaves++;
  saveVersion++;
  // ส่งทีละรายการตามลำดับ และอ่านคำตอบกลับ เพื่อให้รู้ว่าบันทึกสำเร็จจริง
  setStatus("กำลังบันทึก... กรุณารอสักครู่");
  const queue = (saveQueues[payload.sheet] || Promise.resolve()).then(async () => {
    try {
      // ส่งแบบ no-cors แล้วอ่านข้อมูลใน Sheet กลับมาตรวจว่าเข้าจริง
      await fetch(APPS_SCRIPT_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body
      });
      const data = await fetchFromGoogleSheet();
      if (!data) throw new Error("ส่งแล้ว แต่อ่านข้อมูลกลับมาตรวจสอบไม่ได้");
      const saved = data[payload.sheet] || [];
      const fields = payload.sheet === "cultural"
        ? ["id", "title", "team"]
        : payload.sheet === "athletics"
        ? ["Event_ID", "Rank_1_Gold", "Status"]
        : payload.sheet === "medals"
        ? ["Team", "Gold", "Silver", "Bronze"]
        : ["Match_ID", "Score_A", "Score_B", "Status", "Date_Time", "Venue"];
      const sign = rows => JSON.stringify(rows.map(r => fields.map(f => String(r[f] ?? "").trim())));
      if (sign(saved) !== sign(payload.rows)) throw new Error("ข้อมูลใน Sheet ยังไม่ตรงกับที่ส่ง");
      if (pendingSaves === 1) setStatus("บันทึกลง Google Sheets แล้ว " + new Date().toLocaleTimeString("th-TH"));
    } catch (error) {
      console.error(error);
      setStatus("ส่งข้อมูลไม่สำเร็จ: " + error.message);
      alert("ส่งข้อมูลไป Google Sheets ไม่สำเร็จ: " + error.message);
    } finally {
      pendingSaves--;
    }
  });
  saveQueues[payload.sheet] = queue;
  return queue;
}

// ==========================================
// 3. ดึงข้อมูลสดจาก Google Sheets ผ่าน doGet
// ==========================================
async function fetchFromGoogleSheet(sheetName = "") {
  if (!APPS_SCRIPT_URL) return null;

  try {
    const url = new URL(APPS_SCRIPT_URL);
    url.searchParams.set("t", Date.now().toString());
    if (sheetName) {
      url.searchParams.set("sheet", sheetName);
    }

    const res = await fetch(url.toString(), {
      method: "GET",
      cache: "no-store"
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    if (data && data.status === "ok") {
      return data;
    }

    throw new Error(data && data.message ? data.message : "รูปแบบข้อมูลไม่ถูกต้อง");
  } catch (error) {
    console.error("เกิดข้อผิดพลาดในการดึงข้อมูลจาก Google Sheets:", error);
    return null;
  }
}

const ADMIN_PASSCODE = "vr9sci2026";
let isAdmin = false;

const SHEET_URLS = {
  matches: "https://docs.google.com/spreadsheets/d/e/2PACX-1vS6jRYk7tHbn6aI18Nw2fMdxGVDl6KFimTgYGtxM-BBjtfgRLfvwC-tHeNTKb-3uEBtYbjZUyAftfu-/pub?gid=0&single=true&output=csv",
  athletics: "https://docs.google.com/spreadsheets/d/e/2PACX-1vS6jRYk7tHbn6aI18Nw2fMdxGVDl6KFimTgYGtxM-BBjtfgRLfvwC-tHeNTKb-3uEBtYbjZUyAftfu-/pub?gid=1174832538&single=true&output=csv",
  medals: "https://docs.google.com/spreadsheets/d/e/2PACX-1vS6jRYk7tHbn6aI18Nw2fMdxGVDl6KFimTgYGtxM-BBjtfgRLfvwC-tHeNTKb-3uEBtYbjZUyAftfu-/pub?gid=1174832538&single=true&output=csv"
};

const TEAM_LOGOS = {
  "มหาวิทยาลัยราชภัฏจันทรเกษม": "logos/1.png",
  "มหาวิทยาลัยราชภัฏธนบุรี": "logos/2.png",
  "มหาวิทยาลัยราชภัฏนครปฐม": "logos/3.png",
  "มหาวิทยาลัยราชภัฏบ้านสมเด็จเจ้าพระยา": "logos/4.png",
  "มหาวิทยาลัยราชภัฏพระนคร": "logos/5.png",
  "มหาวิทยาลัยราชภัฏพระนครศรีอยุธยา": "logos/6.png",
  "มหาวิทยาลัยราชภัฏราชนครินทร์": "logos/7.png",
  "มหาวิทยาลัยสวนดุสิต": "logos/8.png",
  "มหาวิทยาลัยราชภัฏวไลยอลงกรณ์ ในพระบรมราชูปถัมภ์": "logos/9.png"
};

const SPORT_MASCOTS = {
  "ฟุตบอล": "logos/football.png",
  "ฟุตบอลชาย": "logos/football.png",
  "อีสปอร์ต": "logos/esport.png",
  "อีสปอร์ต (ROV)": "logos/esport.png",
  "E-Sport ROV": "logos/esport.png",
  "แชร์บอล": "logos/shareball.png",
  "แชร์บอลหญิง": "logos/shareball.png",
  "บาสเกตบอล": "logos/basketball.png",
  "บาสเกตบอลชาย": "logos/basketball.png",
  "แบดมินตัน": "logos/badminton.png",
  "แบดมินตันชายคู่": "logos/badminton.png",
  "แบดมินตันหญิงคู่": "logos/badminton.png",
  "แบดมินตันนักศึกษาบุคลากร": "logos/badminton.png",
  "เปตอง": "logos/petanque.png",
  "เปตองชาย": "logos/petanque.png",
  "เปตองหญิง": "logos/petanque.png",
  "เปตองบุคลากร": "logos/petanque.png",
  "กรีฑา": "logos/athletics.png",
  "วอลเลย์บอลหญิง": "logos/volleyball.png",
  "วอลเลย์บอล": "logos/volleyball.png"
};

const DEFAULT_MASCOT_SRC = "logos/Mascot.png";

const DEFAULT_MEDALS = Object.keys(TEAM_LOGOS).map(Team => ({
  Team, Gold: 0, Silver: 0, Bronze: 0, Total: 0
}));

const FALLBACK_MATCHES = [];

const CULTURAL_PERFORMANCES = [
  { order: "BG 1", team: "มหาวิทยาลัยราชภัฏพระนครศรีอยุธยา", venue: "หอประชุมวไลยอลงกรณ์" },
  { order: "BG 2", team: "มหาวิทยาลัยราชภัฏจันทรเกษม", venue: "หอประชุมวไลยอลงกรณ์" },
  { order: "BG 3", team: "มหาวิทยาลัยราชภัฏบ้านสมเด็จเจ้าพระยา", venue: "หอประชุมวไลยอลงกรณ์" },
  { order: "BG 4", team: "มหาวิทยาลัยสวนดุสิต", venue: "หอประชุมวไลยอลงกรณ์" },
  { order: "BG 5", team: "มหาวิทยาลัยราชภัฏวไลยอลงกรณ์ ในพระบรมราชูปถัมภ์", venue: "หอประชุมวไลยอลงกรณ์" },
  { order: "BG 6", team: "มหาวิทยาลัยราชภัฏราชนครินทร์", venue: "หอประชุมวไลยอลงกรณ์" },
  { order: "BG 7", team: "มหาวิทยาลัยราชภัฏนครปฐม", venue: "หอประชุมวไลยอลงกรณ์" },
  { order: "BG 8", team: "มหาวิทยาลัยราชภัฏพระนคร", venue: "หอประชุมวไลยอลงกรณ์" },
  { order: "BG 9", team: "มหาวิทยาลัยราชภัฏธนบุรี", venue: "หอประชุมวไลยอลงกรณ์" }
];

let matchesData = JSON.parse(localStorage.getItem("vr9_matches")) || [...FALLBACK_MATCHES];
let athleticsData = [];
let athleticsManualRows = [];
let athleticsEvents = [];
try { athleticsEvents = JSON.parse(localStorage.getItem("vr9_athletics_events_v1")) || []; } catch (e) { athleticsEvents = []; }
let medalsData = JSON.parse(localStorage.getItem("vr9_medals")) || [...DEFAULT_MEDALS];

function saveLocal() {
  localStorage.setItem("vr9_matches", JSON.stringify(matchesData));
  localStorage.setItem("vr9_medals", JSON.stringify(medalsData));
}

function parseCSV(text) {
  const rows = [];
  let row = [], val = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i], next = text[i + 1];
    if (ch === '"' && inQuotes && next === '"') { val += '"'; i++; }
    else if (ch === '"') { inQuotes = !inQuotes; }
    else if (ch === ',' && !inQuotes) { row.push(val.trim()); val = ""; }
    else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && next === '\n') i++;
      row.push(val.trim());
      if (row.some(cell => cell !== "")) rows.push(row);
      row = []; val = "";
    } else { val += ch; }
  }
  if (val || row.length) { row.push(val.trim()); rows.push(row); }
  if (!rows.length) return [];
  const headers = rows[0].map(h => h.replace(/^\uFEFF/, "").trim());
  return rows.slice(1).map(r => {
    const obj = {};
    headers.forEach((h, idx) => obj[h] = (r[idx] || "").trim());
    return obj;
  }).filter(obj => Object.values(obj).some(v => v !== ""));
}

function resolveTeamLogoSrc(teamName) {
  if (!teamName) return "";
  if (TEAM_LOGOS[teamName]) return TEAM_LOGOS[teamName];
  if (typeof INITIAL_TEAM_LOGOS !== "undefined" && INITIAL_TEAM_LOGOS[teamName]) return INITIAL_TEAM_LOGOS[teamName];
  const norm = String(teamName).replace(/\s*ในพระบรมราชูปถัมภ์/g, "").trim();
  if (TEAM_LOGOS[norm]) return TEAM_LOGOS[norm];
  const foundKey = Object.keys(TEAM_LOGOS).find(k =>
    k.replace(/\s*ในพระบรมราชูปถัมภ์/g, "").trim() === norm
  );
  if (foundKey) return TEAM_LOGOS[foundKey];
  if (norm.includes("วไลยอลงกรณ์")) return "logos/9.png";
  return "";
}

function logoHTML(teamName) {
  const src = resolveTeamLogoSrc(teamName);
  return src ? `<img src="${src}" alt="${teamName}" onerror="this.style.display='none'">` : "";
}

function statusBadge(status) {
  if ((status || "").includes("กำลัง")) return `<span class="badge status-live">${status}</span>`;
  if ((status || "").includes("จบ")) return `<span class="badge status-done">${status}</span>`;
  return `<span class="badge status-wait">${status || "รอแข่ง"}</span>`;
}

function updateMascotBySport() {
  const img = document.getElementById("mascotPhoto");
  const fallback = document.getElementById("mascotFallback");
  if (!img) return;

  const sportEl = document.getElementById("sportFilter");
  const catEl = document.getElementById("categoryFilter");
  const sportVal = (sportEl && sportEl.value) ? sportEl.value.trim() : "ALL";
  const catVal = (catEl && catEl.value) ? catEl.value.trim() : "";

  const cleanSport = sportVal.replace(/\s*\(.*?\)\s*/g, "").trim();
  const cleanCat = catVal.replace(/\s*\(.*?\)\s*/g, "").trim();

  const matchedSrc =
    (sportVal !== "ALL" && (SPORT_MASCOTS[sportVal] || SPORT_MASCOTS[cleanSport])) ||
    (catVal && catVal !== "ALL" && (SPORT_MASCOTS[catVal] || SPORT_MASCOTS[cleanCat])) ||
    null;

  const targetSrc = matchedSrc || DEFAULT_MASCOT_SRC;

  img.style.display = "block";
  if (fallback) fallback.style.display = "none";

  img.onerror = function () {
    if (img.getAttribute("src") !== DEFAULT_MASCOT_SRC) {
      img.setAttribute("src", DEFAULT_MASCOT_SRC);
    } else {
      img.style.display = "none";
      if (fallback) fallback.style.display = "block";
    }
  };

  if (img.getAttribute("src") !== targetSrc) {
    img.src = targetSrc;
  }
}

function buildBracketSheetRows() {
  const rows = [];
  const prefixMap = {
    "esport-rov": "ROV",
    "shareball-w": "SB",
    "basketball-m": "BB",
    "football-m": "FB",
    "volleyball-w": "VB",
    "badminton-m": "BDM",
    "badminton-w": "BDW",
    "badminton-s": "BDS",
    "petanque-m": "PTM",
    "petanque-w": "PTW",
    "petanque-s": "PTS"
  };

  PDF_BRACKET_PROGRAMS.forEach(prog => {
    const progRes = computeBracketProgression(prog);
    const schedRows = getScheduleRowsForProgram(prog, progRes);
    const prefix = prefixMap[prog.id] || prog.id.toUpperCase();

    for (let m = 1; m <= 8; m++) {
      const rec = bracketResults[getMatchResultKey(prog.id, m)] || {};
      const mInfo = progRes["m" + m];
      const sched = schedRows.find(r => r.pair === m) || {};
      rows.push({
        Match_ID: `${prefix}-${String(m).padStart(2, "0")}`,
        Program_ID: prog.id,
        Sport: prog.sport,
        Category: prog.category,
        Match_No: m,
        Round: sched.round || "",
        Team_A: mInfo ? mInfo.a : "",
        Team_B: mInfo ? mInfo.b : "",
        Score_A: rec.scoreA ?? "",
        Score_B: rec.scoreB ?? "",
        Status: rec.status || "รอแข่ง",
        Winner: mInfo && mInfo.winner && mInfo.winner.isResolved ? mInfo.winner.name : "",
        Date_Time: sched.time || "",
        Time: sched.time || "",
        Venue: sched.venue || "",
        Updated_At: new Date().toLocaleString("th-TH")
      });
    }
  });
  return rows;
}

function applyRemoteData(data) {
  const rows = (data.matches || []).filter(r => r.Program_ID && r.Match_No);
  const results = {};
  rows.forEach(r => {
    const no = Number(r.Match_No);
    const status = r.Status || "รอแข่ง";
    if (r.Score_A !== "" || r.Score_B !== "" || status !== "รอแข่ง") {
      results[getMatchResultKey(r.Program_ID, no)] = {
        scoreA: String(r.Score_A), scoreB: String(r.Score_B), status,
        winner: r.Winner && r.Winner === r.Team_A ? "A" : (r.Winner && r.Winner === r.Team_B ? "B" : ""),
        winnerChoice: "AUTO"
      };
    }
    if (r.Date_Time || r.Venue) {
      customScheduleOverrides[getScheduleOverrideKey(r.Program_ID, no)] = { time: r.Date_Time, venue: r.Venue };
    }
  });
  // ข้อมูลใน Sheet เป็นข้อมูลหลัก (ถ้า Sheet ยังว่าง จะไม่ลบข้อมูลในเครื่อง)
  if (Object.keys(results).length > 0) {
    bracketResults = results;
    localStorage.setItem("vr9_bracket_results_v2", JSON.stringify(bracketResults));
  }
  saveCustomScheduleOverrides();

  const medals = (data.medals || []).filter(d => d.Team).map(d => {
    const g = Number(d.Gold) || 0, s = Number(d.Silver) || 0, b = Number(d.Bronze) || 0;
    return { Team: d.Team, Gold: g, Silver: s, Bronze: b, Total: g + s + b };
  });
  if (medals.length) medalsData = medals;
  const awards = (data.cultural || []).filter(a => a.id);
  if (awards.length) {
    culturalAwards = awards.map(a => ({ id: a.id, title: a.title, team: a.team }));
    saveCulturalAwards();
  }
  if (data.athletics && data.athletics.length) {
    const events = [];
    athleticsManualRows = [];
    data.athletics.forEach(r => {
      if (r.Detail) {
        try { events.push(JSON.parse(r.Detail)); return; } catch (e) { /* ใช้เป็นแถวธรรมดา */ }
      }
      if (r.Category) athleticsManualRows.push(r);
    });
    if (events.length) {
      athleticsEvents = events;
      localStorage.setItem("vr9_athletics_events_v1", JSON.stringify(athleticsEvents));
    }
  }
  rebuildAthleticsData();
}

async function loadAllData(auto) {
  // โหมดแอดมินไม่ดึงข้อมูลทับ เพื่อไม่ให้ค่าที่กำลังกรอกหาย
  if ((auto && isAdmin) || pendingSaves > 0) return;
  const versionAtStart = saveVersion;
  const data = await fetchFromGoogleSheet();
  if ((auto && isAdmin) || versionAtStart !== saveVersion) return;
  if (data) {
    applyRemoteData(data);
    setStatus("อัปเดตล่าสุด: " + new Date().toLocaleTimeString("th-TH"));
  } else {
    setStatus("ดึงข้อมูลจาก Google Sheets ไม่สำเร็จ");
  }
  populateFilters();
  renderAll();
}

function updateCategoryDropdown() {
  const sport = document.getElementById("sportFilter").value;
  const catSelect = document.getElementById("categoryFilter");
  const currentCat = catSelect.value;

  const sourceMatches = sport === "ALL"
    ? matchesData
    : matchesData.filter(m => m.Sport === sport);
  const sourceAthletics = (sport === "ALL" || sport === "กรีฑา")
    ? athleticsData
    : [];
  const sourceBrackets = sport === "ALL"
    ? PDF_BRACKET_PROGRAMS
    : PDF_BRACKET_PROGRAMS.filter(p => p.sport === sport);

  const cats = new Set([
    ...sourceMatches.map(m => m.Category),
    ...sourceAthletics.map(a => a.Category),
    ...sourceBrackets.map(p => p.category)
  ].filter(Boolean));

  catSelect.innerHTML = `<option value="ALL">ทุกประเภท</option>` +
    [...cats].map(c => `<option value="${c}">${c}</option>`).join("");
  catSelect.value = [...cats].includes(currentCat) ? currentCat : "ALL";
}

function populateFilters() {
  updateCategoryDropdown();
  const teamSelect = document.getElementById("teamFilter");
  const currentTeam = teamSelect.value;
  const teams = [...Object.keys(TEAM_LOGOS)];
  teamSelect.innerHTML = `<option value="ALL">ทุกมหาวิทยาลัย</option>` +
    teams.map(t => `<option value="${t}">${t}</option>`).join("");
  if ([...teams].includes(currentTeam)) teamSelect.value = currentTeam;
}

function handleAdminButton() {
  if (isAdmin) {
    isAdmin = false;
    updateAdminUI();
    renderAll();
    return;
  }
  document.getElementById("adminPassInput").value = "";
  document.getElementById("adminError").textContent = "";
  document.getElementById("adminModal").classList.add("show");
  setTimeout(() => document.getElementById("adminPassInput").focus(), 50);
}

function closeAdminModal() {
  document.getElementById("adminModal").classList.remove("show");
}

function verifyAdminPass() {
  const val = document.getElementById("adminPassInput").value;
  if (val === ADMIN_PASSCODE) {
    isAdmin = true;
    closeAdminModal();
    updateAdminUI();
    renderAll();
  } else {
    document.getElementById("adminError").textContent = "รหัสผ่านไม่ถูกต้อง";
  }
}

let isAdminManageOpen = false;

function toggleAdminManagePanel() {
  if (!isAdmin) return;
  isAdminManageOpen = !isAdminManageOpen;
  updateAdminUI();
  populateAdminManageControls();
  if (isAdminManageOpen) {
    const panel = document.getElementById("adminManagePanel");
    if (panel) panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

function updateAdminUI() {
  const btn = document.getElementById("adminToggleBtn");
  const banner = document.getElementById("adminBanner");
  const manageBtn = document.getElementById("adminManageBtn");
  if (!isAdmin) isAdminManageOpen = false;

  document.querySelectorAll(".admin-col").forEach(el => {
    el.style.display = isAdmin ? "table-cell" : "none";
  });
  const bracketSaveBtn = document.getElementById("bracketSaveTopBtn");
  if (isAdmin) {
    btn.textContent = "ออกจากโหมดแอดมิน";
    btn.classList.add("active");
    banner.classList.add("show");
    if (manageBtn) {
      manageBtn.style.display = "inline-block";
      manageBtn.classList.toggle("active", isAdminManageOpen);
    }
    if (bracketSaveBtn) bracketSaveBtn.style.display = "inline-block";
  } else {
    btn.textContent = "โหมดแอดมิน";
    btn.classList.remove("active");
    banner.classList.remove("show");
    if (manageBtn) {
      manageBtn.style.display = "none";
      manageBtn.classList.remove("active");
    }
    if (bracketSaveBtn) bracketSaveBtn.style.display = "none";
  }
}

function saveMedalRow(teamName) {
  const row = medalsData.find(x => x.Team === teamName);
  if (!row) return;
  const safeId = encodeURIComponent(teamName);
  const g = Number(document.getElementById(`mg-${safeId}`)?.value) || 0;
  const s = Number(document.getElementById(`ms-${safeId}`)?.value) || 0;
  const b = Number(document.getElementById(`mb-${safeId}`)?.value) || 0;
  row.Gold = g;
  row.Silver = s;
  row.Bronze = b;
  row.Total = g + s + b;
  saveLocal();
  syncToGoogleSheet({ sheet: "medals", rows: medalsData, mode: "replace" });
  renderMedals();
  document.getElementById("lastUpdate").textContent = "บันทึกและส่งเหรียญ " + teamName + " แล้ว";
}

function downloadCSV(filename, headers, rows) {
  const esc = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = "\uFEFF" + [headers.map(esc).join(","), ...rows.map(r => r.map(esc).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function exportMatchesCSV() {
  const headers = ["Match_ID","Sport","Category","Round","Team_A","Team_B","Score_A","Score_B","Status","Date_Time","Venue"];
  const rows = matchesData.map(m => headers.map(h => m[h] || ""));
  downloadCSV("matches_vr9sci2026.csv", headers, rows);
}

function exportMedalsCSV() {
  const headers = ["Team","Gold","Silver","Bronze","Total"];
  const rows = medalsData.map(d => [d.Team, d.Gold||0, d.Silver||0, d.Bronze||0, (Number(d.Gold)||0)+(Number(d.Silver)||0)+(Number(d.Bronze)||0)]);
  downloadCSV("medals_vr9sci2026.csv", headers, rows);
}

function renderMedals() {
  const medalsCard = document.getElementById("homeMedalsCard");
  const medalsBody = document.getElementById("medalsBody");
  const sportEl = document.getElementById("sportFilter");
  const teamEl = document.getElementById("teamFilter");

  const sportFilterVal = sportEl ? sportEl.value : "ALL";
  const showMedals = activePage === "home" && sportFilterVal === "ALL";
  if (medalsCard) medalsCard.style.display = showMedals ? "block" : "none";
  if (!showMedals || !medalsBody) return;

  const teamFilterVal = teamEl ? teamEl.value : "ALL";
  const sourceMedals = getComputedMedalsData();

  const sorted = [...sourceMedals]
    .map(d => {
      const g = Number(d.Gold) || 0;
      const s = Number(d.Silver) || 0;
      const b = Number(d.Bronze) || 0;
      return { ...d, Gold: g, Silver: s, Bronze: b, Total: g + s + b };
    })
    .sort((a, b) =>
      b.Gold - a.Gold ||
      b.Silver - a.Silver ||
      b.Bronze - a.Bronze ||
      b.Total - a.Total ||
      a.Team.localeCompare(b.Team, "th")
    )
    .filter(d => teamFilterVal === "ALL" || d.Team === teamFilterVal);

  medalsBody.innerHTML = sorted.map((d, i) => {
    const safeId = encodeURIComponent(d.Team);
    const safeTeamArg = String(d.Team).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    return `
      <tr>
        <td><strong>${i + 1}</strong></td>
        <td><div class="team-left">${logoHTML(d.Team)}<span>${d.Team}</span></div></td>
        <td>${isAdmin ? `<input id="mg-${safeId}" type="number" min="0" class="score-input" value="${d.Gold}">` : d.Gold}</td>
        <td>${isAdmin ? `<input id="ms-${safeId}" type="number" min="0" class="score-input" value="${d.Silver}">` : d.Silver}</td>
        <td>${isAdmin ? `<input id="mb-${safeId}" type="number" min="0" class="score-input" value="${d.Bronze}">` : d.Bronze}</td>
        <td><strong>${d.Total}</strong></td>
        <td class="admin-col" style="display:${isAdmin ? "table-cell" : "none"};">
          <button class="save-btn" onclick="saveMedalRow('${safeTeamArg}')">บันทึก</button>
        </td>
      </tr>
    `;
  }).join("");
}

function renderMatches() {
  const section = document.getElementById("matchesSection");
  if (section) section.style.display = "none";
}

const PDF_BRACKET_PROGRAMS = [
  {
    id: "esport-rov",
    sport: "อีสปอร์ต",
    category: "E-Sport ROV",
    title: "E-Sport ROV",
    seeds: [
      { seed: 1, team: "มหาวิทยาลัยสวนดุสิต" },
      { seed: 2, team: "มหาวิทยาลัยราชภัฏธนบุรี" },
      { seed: 3, team: "มหาวิทยาลัยราชภัฏราชนครินทร์" },
      { seed: 4, team: "มหาวิทยาลัยราชภัฏบ้านสมเด็จเจ้าพระยา" },
      { seed: 5, team: "มหาวิทยาลัยราชภัฏนครปฐม" },
      { seed: 6, team: "มหาวิทยาลัยราชภัฏวไลยอลงกรณ์ ในพระบรมราชูปถัมภ์" },
      { seed: 7, team: "มหาวิทยาลัยราชภัฏพระนคร" },
      { seed: 8, team: "มหาวิทยาลัยราชภัฏจันทรเกษม" },
      { seed: 9, team: "มหาวิทยาลัยราชภัฏพระนครศรีอยุธยา" }
    ]
  },
  {
    id: "shareball-w",
    sport: "แชร์บอล",
    category: "แชร์บอลหญิง",
    title: "แชร์บอลหญิง",
    seeds: [
      { seed: 1, team: "มหาวิทยาลัยราชภัฏธนบุรี" },
      { seed: 2, team: "มหาวิทยาลัยราชภัฏวไลยอลงกรณ์ ในพระบรมราชูปถัมภ์" },
      { seed: 3, team: "มหาวิทยาลัยราชภัฏบ้านสมเด็จเจ้าพระยา" },
      { seed: 4, team: "มหาวิทยาลัยราชภัฏนครปฐม" },
      { seed: 5, team: "มหาวิทยาลัยสวนดุสิต" },
      { seed: 6, team: "มหาวิทยาลัยราชภัฏจันทรเกษม" },
      { seed: 7, team: "มหาวิทยาลัยราชภัฏพระนคร" },
      { seed: 8, team: "มหาวิทยาลัยราชภัฏพระนครศรีอยุธยา" },
      { seed: 9, team: "มหาวิทยาลัยราชภัฏราชนครินทร์" }
    ]
  },
  {
    id: "badminton-m",
    sport: "แบดมินตัน",
    category: "แบดมินตันชายคู่",
    title: "แบดมินตันชายคู่",
    seeds: [
      { seed: 1, team: "มหาวิทยาลัยราชภัฏบ้านสมเด็จเจ้าพระยา" },
      { seed: 2, team: "มหาวิทยาลัยราชภัฏราชนครินทร์" },
      { seed: 3, team: "มหาวิทยาลัยสวนดุสิต" },
      { seed: 4, team: "มหาวิทยาลัยราชภัฏธนบุรี" },
      { seed: 5, team: "มหาวิทยาลัยราชภัฏพระนคร" },
      { seed: 6, team: "มหาวิทยาลัยราชภัฏนครปฐม" },
      { seed: 7, team: "มหาวิทยาลัยราชภัฏพระนครศรีอยุธยา" },
      { seed: 8, team: "มหาวิทยาลัยราชภัฏวไลยอลงกรณ์ ในพระบรมราชูปถัมภ์" },
      { seed: 9, team: "มหาวิทยาลัยราชภัฏจันทรเกษม" }
    ]
  },
  {
    id: "badminton-s",
    sport: "แบดมินตัน",
    category: "แบดมินตันนักศึกษาบุคลากร",
    title: "แบดมินตันนักศึกษาบุคลากร",
    seeds: [
      { seed: 1, team: "มหาวิทยาลัยราชภัฏจันทรเกษม" },
      { seed: 2, team: "มหาวิทยาลัยราชภัฏพระนคร" },
      { seed: 3, team: "มหาวิทยาลัยราชภัฏนครปฐม" },
      { seed: 4, team: "มหาวิทยาลัยราชภัฏธนบุรี" },
      { seed: 5, team: "มหาวิทยาลัยสวนดุสิต" },
      { seed: 6, team: "มหาวิทยาลัยราชภัฏพระนครศรีอยุธยา" },
      { seed: 7, team: "มหาวิทยาลัยราชภัฏบ้านสมเด็จเจ้าพระยา" },
      { seed: 8, team: "มหาวิทยาลัยราชภัฏราชนครินทร์" },
      { seed: 9, team: "มหาวิทยาลัยราชภัฏวไลยอลงกรณ์ ในพระบรมราชูปถัมภ์" }
    ]
  },
  {
    id: "badminton-w",
    sport: "แบดมินตัน",
    category: "แบดมินตันหญิงคู่",
    title: "แบดมินตันหญิงคู่",
    seeds: [
      { seed: 1, team: "มหาวิทยาลัยราชภัฏพระนครศรีอยุธยา" },
      { seed: 2, team: "มหาวิทยาลัยราชภัฏจันทรเกษม" },
      { seed: 3, team: "มหาวิทยาลัยสวนดุสิต" },
      { seed: 4, team: "มหาวิทยาลัยราชภัฏพระนคร" },
      { seed: 5, team: "มหาวิทยาลัยราชภัฏวไลยอลงกรณ์ ในพระบรมราชูปถัมภ์" },
      { seed: 6, team: "มหาวิทยาลัยราชภัฏราชนครินทร์" },
      { seed: 7, team: "มหาวิทยาลัยราชภัฏบ้านสมเด็จเจ้าพระยา" },
      { seed: 8, team: "มหาวิทยาลัยราชภัฏนครปฐม" },
      { seed: 9, team: "มหาวิทยาลัยราชภัฏธนบุรี" }
    ]
  },
  {
    id: "petanque-m",
    sport: "เปตอง",
    category: "เปตองชาย",
    title: "เปตองชาย",
    seeds: [
      { seed: 1, team: "มหาวิทยาลัยราชภัฏพระนคร" },
      { seed: 2, team: "มหาวิทยาลัยราชภัฏนครปฐม" },
      { seed: 3, team: "มหาวิทยาลัยราชภัฏราชนครินทร์" },
      { seed: 4, team: "มหาวิทยาลัยราชภัฏธนบุรี" },
      { seed: 5, team: "มหาวิทยาลัยราชภัฏวไลยอลงกรณ์ ในพระบรมราชูปถัมภ์" },
      { seed: 6, team: "มหาวิทยาลัยสวนดุสิต" },
      { seed: 7, team: "มหาวิทยาลัยราชภัฏจันทรเกษม" },
      { seed: 8, team: "มหาวิทยาลัยราชภัฏพระนครศรีอยุธยา" },
      { seed: 9, team: "มหาวิทยาลัยราชภัฏบ้านสมเด็จเจ้าพระยา" }
    ]
  },
  {
    id: "petanque-s",
    sport: "เปตอง",
    category: "เปตองบุคลากร",
    title: "เปตองบุคลากร",
    seeds: [
      { seed: 1, team: "มหาวิทยาลัยสวนดุสิต" },
      { seed: 2, team: "มหาวิทยาลัยราชภัฏธนบุรี" },
      { seed: 3, team: "มหาวิทยาลัยราชภัฏวไลยอลงกรณ์ ในพระบรมราชูปถัมภ์" },
      { seed: 4, team: "มหาวิทยาลัยราชภัฏบ้านสมเด็จเจ้าพระยา" },
      { seed: 5, team: "มหาวิทยาลัยราชภัฏจันทรเกษม" },
      { seed: 6, team: "มหาวิทยาลัยราชภัฏราชนครินทร์" },
      { seed: 7, team: "มหาวิทยาลัยราชภัฏพระนครศรีอยุธยา" },
      { seed: 8, team: "มหาวิทยาลัยราชภัฏพระนคร" },
      { seed: 9, team: "มหาวิทยาลัยราชภัฏนครปฐม" }
    ]
  },
  {
    id: "petanque-w",
    sport: "เปตอง",
    category: "เปตองหญิง",
    title: "เปตองหญิง",
    seeds: [
      { seed: 1, team: "มหาวิทยาลัยราชภัฏบ้านสมเด็จเจ้าพระยา" },
      { seed: 2, team: "มหาวิทยาลัยราชภัฏพระนคร" },
      { seed: 3, team: "มหาวิทยาลัยราชภัฏพระนครศรีอยุธยา" },
      { seed: 4, team: "มหาวิทยาลัยราชภัฏวไลยอลงกรณ์ ในพระบรมราชูปถัมภ์" },
      { seed: 5, team: "มหาวิทยาลัยราชภัฏธนบุรี" },
      { seed: 6, team: "มหาวิทยาลัยสวนดุสิต" },
      { seed: 7, team: "มหาวิทยาลัยราชภัฏจันทรเกษม" },
      { seed: 8, team: "มหาวิทยาลัยราชภัฏราชนครินทร์" },
      { seed: 9, team: "มหาวิทยาลัยราชภัฏนครปฐม" }
    ]
  },
  {
    id: "basketball-m",
    sport: "บาสเกตบอล",
    category: "บาสเกตบอลชาย",
    title: "บาสเกตบอลชาย",
    seeds: [
      { seed: 1, team: "มหาวิทยาลัยราชภัฏนครปฐม" },
      { seed: 2, team: "มหาวิทยาลัยราชภัฏราชนครินทร์" },
      { seed: 3, team: "มหาวิทยาลัยราชภัฏวไลยอลงกรณ์ ในพระบรมราชูปถัมภ์" },
      { seed: 4, team: "มหาวิทยาลัยราชภัฏธนบุรี" },
      { seed: 5, team: "มหาวิทยาลัยราชภัฏพระนคร" },
      { seed: 6, team: "มหาวิทยาลัยราชภัฏบ้านสมเด็จเจ้าพระยา" },
      { seed: 7, team: "มหาวิทยาลัยสวนดุสิต" },
      { seed: 8, team: "มหาวิทยาลัยราชภัฏพระนครศรีอยุธยา" },
      { seed: 9, team: "มหาวิทยาลัยราชภัฏจันทรเกษม" }
    ]
  },
  {
    id: "football-m",
    sport: "ฟุตบอล",
    category: "ฟุตบอลชาย",
    title: "ฟุตบอลชาย",
    seeds: [
      { seed: 1, team: "มหาวิทยาลัยราชภัฏบ้านสมเด็จเจ้าพระยา" },
      { seed: 2, team: "มหาวิทยาลัยราชภัฏธนบุรี" },
      { seed: 3, team: "มหาวิทยาลัยราชภัฏราชนครินทร์" },
      { seed: 4, team: "มหาวิทยาลัยราชภัฏจันทรเกษม" },
      { seed: 5, team: "มหาวิทยาลัยราชภัฏพระนครศรีอยุธยา" },
      { seed: 6, team: "มหาวิทยาลัยราชภัฏพระนคร" },
      { seed: 7, team: "มหาวิทยาลัยราชภัฏวไลยอลงกรณ์ ในพระบรมราชูปถัมภ์" },
      { seed: 8, team: "มหาวิทยาลัยราชภัฏนครปฐม" },
      { seed: 9, team: "มหาวิทยาลัยสวนดุสิต" }
    ]
  },
  {
    id: "volleyball-w",
    sport: "วอลเลย์บอลหญิง",
    category: "วอลเลย์บอลหญิง",
    title: "วอลเลย์บอลหญิง",
    seeds: [
      { seed: 1, team: "มหาวิทยาลัยราชภัฏพระนครศรีอยุธยา" },
      { seed: 2, team: "มหาวิทยาลัยราชภัฏบ้านสมเด็จเจ้าพระยา" },
      { seed: 3, team: "มหาวิทยาลัยราชภัฏราชนครินทร์" },
      { seed: 4, team: "มหาวิทยาลัยราชภัฏวไลยอลงกรณ์ ในพระบรมราชูปถัมภ์" },
      { seed: 5, team: "มหาวิทยาลัยราชภัฏธนบุรี" },
      { seed: 6, team: "มหาวิทยาลัยราชภัฏนครปฐม" },
      { seed: 7, team: "มหาวิทยาลัยราชภัฏพระนคร" },
      { seed: 8, team: "มหาวิทยาลัยราชภัฏจันทรเกษม" },
      { seed: 9, team: "มหาวิทยาลัยสวนดุสิต" }
    ]
  }
];

function getScheduleRowsForProgram(prog, progRes = null) {
  const s = prog.seeds;
  const customVenues = JSON.parse(localStorage.getItem("vr9_custom_sport_venues_v1") || "{}");
  const venueBySport = {
    "ฟุตบอล": ["สนาม 1", "สนาม 2"],
    "อีสปอร์ต": ["ห้องปฏิบัติการ E", "ห้องปฏิบัติการ E"],
    "แชร์บอล": ["โดมสาธิตมัธยม", "โดมสาธิตมัธยม"],
    "แบดมินตัน": ["คอร์ต 1", "คอร์ต 2"],
    "เปตอง": ["ลานเปตอง 1", "ลานเปตอง 2"],
    "วอลเลย์บอลหญิง": ["โรงยิม 1", "โรงยิม 2"],
    ...customVenues
  };
  const [v1, v2] = venueBySport[prog.sport] || ["สนาม 1", "สนาม 2"];

  const times = prog.sport === "บาสเกตบอล"
    ? ["09:30 น.", "10:10 น.", "10:50 น.", "11:30 น.", "13:00 น.", "13:40 น.", "14:20 น.", "15:00 น."]
    : ["09:00 น.", "09:00 น.", "10:00 น.", "10:00 น.", "11:00 น.", "12:00 น.", "13:30 น.", "15:00 น."];

  const venues = prog.sport === "บาสเกตบอล"
    ? ["โรงยิม 3", "โรงยิม 3", "โรงยิม 3", "โรงยิม 3", "โรงยิม 3", "โรงยิม 3", "โรงยิม 3", "โรงยิม 3"]
    : [v1, v2, v1, v2, v1, v2, v1, v1];

  const resolveWinnerName = (wObj, fallbackText) => {
    if (!wObj) return { name: fallbackText, isRef: true };
    const candidate = wObj.name || fallbackText;
    const isRealTeam = Boolean(
      candidate &&
      !String(candidate).startsWith("ผู้ชนะ") &&
      !String(candidate).startsWith("แชมป์")
    );
    return {
      name: isRealTeam ? candidate : fallbackText,
      isRef: !isRealTeam
    };
  };

  const base = [
    { pair: 1, a: s[1].team, b: s[2].team, isRefA: false, isRefB: false, round: "รอบคัดเลือก", time: times[0], venue: venues[0] },
    { pair: 2, a: s[3].team, b: s[4].team, isRefA: false, isRefB: false, round: "รอบคัดเลือก", time: times[1], venue: venues[1] },
    { pair: 3, a: s[5].team, b: s[6].team, isRefA: false, isRefB: false, round: "รอบคัดเลือก", time: times[2], venue: venues[2] },
    { pair: 4, a: s[7].team, b: s[8].team, isRefA: false, isRefB: false, round: "รอบคัดเลือก", time: times[3], venue: venues[3] },
    { pair: 5, a: s[0].team, b: "ผู้ชนะคู่ที่ 1", isRefA: false, isRefB: true, round: "รอบคัดเลือก", time: times[4], venue: venues[4] },
    { pair: 6, a: "ผู้ชนะคู่ที่ 3", b: "ผู้ชนะคู่ที่ 4", isRefA: true, isRefB: true, round: "รอบ 4 ทีม", time: times[5], venue: venues[5] },
    { pair: 7, a: "ผู้ชนะคู่ที่ 5", b: "ผู้ชนะคู่ที่ 2", isRefA: true, isRefB: true, round: "รอบ 4 ทีม", time: times[6], venue: venues[6] },
    { pair: 8, a: "ผู้ชนะคู่ที่ 7", b: "ผู้ชนะคู่ที่ 6", isRefA: true, isRefB: true, round: "ชิงชนะเลิศ", time: times[7], venue: venues[7] }
  ].map(r => {
    if (!progRes) return r;
    if (r.pair === 5) {
      const w1Info = resolveWinnerName(progRes.m1?.winner, "ผู้ชนะคู่ที่ 1");
      return { ...r, b: w1Info.name, isRefB: w1Info.isRef };
    }
    if (r.pair === 6) {
      const w3Info = resolveWinnerName(progRes.m3?.winner, "ผู้ชนะคู่ที่ 3");
      const w4Info = resolveWinnerName(progRes.m4?.winner, "ผู้ชนะคู่ที่ 4");
      return {
        ...r,
        a: w3Info.name,
        isRefA: w3Info.isRef,
        b: w4Info.name,
        isRefB: w4Info.isRef
      };
    }
    if (r.pair === 7) {
      const w5Info = resolveWinnerName(progRes.m5?.winner, "ผู้ชนะคู่ที่ 5");
      const w2Info = resolveWinnerName(progRes.m2?.winner, "ผู้ชนะคู่ที่ 2");
      return {
        ...r,
        a: w5Info.name,
        isRefA: w5Info.isRef,
        b: w2Info.name,
        isRefB: w2Info.isRef
      };
    }
    if (r.pair === 8) {
      const w7Info = resolveWinnerName(progRes.m7?.winner, "ผู้ชนะคู่ที่ 7");
      const w6Info = resolveWinnerName(progRes.m6?.winner, "ผู้ชนะคู่ที่ 6");
      return {
        ...r,
        a: w7Info.name,
        isRefA: w7Info.isRef,
        b: w6Info.name,
        isRefB: w6Info.isRef
      };
    }
    return r;
  });

  return base.map(r => {
    const ov = customScheduleOverrides[getScheduleOverrideKey(prog.id, r.pair)];
    if (!ov) return r;
    return {
      ...r,
      time: ov.time !== undefined && ov.time !== "" ? ov.time : r.time,
      venue: ov.venue !== undefined && ov.venue !== "" ? ov.venue : r.venue
    };
  });
}

function renderTeamCellContent(name, isRef, selectedTeam) {
  if (isRef) {
    return `<div class="match-team-slot"><span class="winner-ref">${name}</span></div>`;
  }
  const hi = selectedTeam !== "ALL" && name === selectedTeam ? "background:#fef9c3;padding:4px 8px;border-radius:8px;" : "";
  return `<div class="match-team-slot" style="${hi}">${logoHTML(name)}<span>${name}</span></div>`;
}

const SEED_ACCENTS = [
  "#0d9488", "#2563eb", "#ea580c", "#e11d48", "#7c3aed",
  "#16a34a", "#dc2626", "#0284c7", "#0f766e"
];

function renderSeedCard(item, selectedTeam) {
  const isMatch = selectedTeam !== "ALL" && item.team === selectedTeam;
  const accent = SEED_ACCENTS[(item.seed - 1) % SEED_ACCENTS.length];
  return `
    <div class="seed-card ${isMatch ? "highlighted" : ""}" style="--seed-accent:${accent};">
      <span class="seed-num">${item.seed}</span>
      <div class="seed-team">${logoHTML(item.team)}<span>${item.team}</span></div>
    </div>
  `;
}

function renderBracket() {
  const sport = document.getElementById("sportFilter").value;
  const cat = document.getElementById("categoryFilter").value;
  const team = document.getElementById("teamFilter").value;
  const section = document.getElementById("bracketSection");
  const tbBracket = document.getElementById("bracketToolbar");
  const titleEl = document.getElementById("bracketTitle");
  const contentEl = document.getElementById("bracketContent");

  const showBracketPage = activePage === "brackets" && sport !== "ALL" && sport !== "กรีฑา";
  if (tbBracket) tbBracket.style.display = showBracketPage ? "flex" : "none";

  if (!showBracketPage) {
    section.style.display = "none";
    return;
  }

  const programs = PDF_BRACKET_PROGRAMS.filter(p =>
    p.sport === sport && (cat === "ALL" || p.category === cat)
  );

  if (!programs.length) {
    section.style.display = "none";
    return;
  }

  section.style.display = "block";
  titleEl.textContent = `ตารางกำหนดการแข่งขัน — ${sport}`;

  const htmlList = programs
    .map(p => buildSingleBracketHTML(p, team))
    .filter(Boolean);

  contentEl.innerHTML = htmlList.length
    ? htmlList.join('<hr style="border:0;border-top:2px solid #cbd5e1;margin:20px 0;">')
    : `<p class="muted">ไม่พบผังสายการแข่งขันของมหาวิทยาลัยที่เลือกในหมวดนี้</p>`;
}

function renderAthletics() {
  const sport = document.getElementById("sportFilter").value;
  const cat = document.getElementById("categoryFilter").value;
  const team = document.getElementById("teamFilter").value;
  const section = document.getElementById("athleticsSection");

  const evSection = ensureAthleticsEventsSection();
  if (activePage === "home" || activePage === "brackets" || activePage === "cultural" || (sport !== "ALL" && sport !== "กรีฑา")) {
    section.style.display = "none";
    evSection.style.display = "none";
    return;
  }
  section.style.display = "none"; // ไม่แสดงตารางผลสรุปกรีฑาแล้ว
  evSection.style.display = "block";
  renderAthleticsEvents();
}

const DEFAULT_CULTURAL_AWARDS = [
  { id: "aw-1", title: "รางวัลชนะเลิศ ทูตวัฒนธรรม", team: "" },
  { id: "aw-2", title: "รางวัลรองชนะเลิศอันดับ 1", team: "" },
  { id: "aw-3", title: "รางวัลรองชนะเลิศอันดับ 2", team: "" },
  { id: "aw-4", title: "รางวัลขวัญใจมหาชน (Popular Vote)", team: "" }
];

let culturalAwards = JSON.parse(localStorage.getItem("vr9_cultural_awards")) || [...DEFAULT_CULTURAL_AWARDS];

function saveCulturalAwards() {
  localStorage.setItem("vr9_cultural_awards", JSON.stringify(culturalAwards));
}

function addCustomCulturalAward() {
  const input = document.getElementById("newAwardNameInput");
  const sel = document.getElementById("newAwardTeamSelect");
  const title = (input ? input.value : "").trim();
  const team = sel ? sel.value : "";
  if (!title) {
    alert("กรุณากรอกชื่อรางวัลก่อนครับ");
    return;
  }
  culturalAwards.push({ id: "aw-" + Date.now(), title, team });
  saveCulturalAwards();
  syncToGoogleSheet({ sheet: "cultural", rows: culturalAwards });
  if (input) input.value = "";
  if (sel) sel.value = "";
  renderCultural();
}

function updateCulturalAwardTeam(awardId, teamName) {
  const item = culturalAwards.find(a => a.id === awardId);
  if (!item) return;
  item.team = teamName;
  saveCulturalAwards();
  syncToGoogleSheet({ sheet: "cultural", rows: culturalAwards });
  renderCultural();
}

function deleteCulturalAward(awardId) {
  culturalAwards = culturalAwards.filter(a => a.id !== awardId);
  saveCulturalAwards();
  syncToGoogleSheet({ sheet: "cultural", rows: culturalAwards });
  renderCultural();
}

function renderCultural() {
  const team = document.getElementById("teamFilter").value;
  const section = document.getElementById("culturalSection");

  if (activePage !== "cultural") {
    section.style.display = "none";
    return;
  }
  section.style.display = "block";

  const addBar = document.getElementById("culturalAddAwardBar");
  if (addBar) addBar.style.display = isAdmin ? "flex" : "none";

  const allTeams = Object.keys(TEAM_LOGOS);
  const awardSelect = document.getElementById("newAwardTeamSelect");
  if (awardSelect) {
    const curVal = awardSelect.value;
    awardSelect.innerHTML = `<option value="">-- เลือกสถาบันผู้รับรางวัล (เว้นว่างได้) --</option>` +
      allTeams.map(t => `<option value="${t}">${t}</option>`).join("");
    if (allTeams.includes(curVal)) awardSelect.value = curVal;
  }

  const awardsGrid = document.getElementById("culturalAwardsGrid");
  if (awardsGrid) {
    const visibleAwards = culturalAwards.filter(a => team === "ALL" || a.team === team);
    awardsGrid.innerHTML = visibleAwards.map(aw => {
      const hasWinner = Boolean(aw.team);
      const teamSelectOptions = `<option value="">-- ยังไม่ประกาศผล --</option>` +
        allTeams.map(t => `<option value="${t}" ${aw.team === t ? "selected" : ""}>${t}</option>`).join("");
      return `
        <div style="background:${hasWinner ? "#ecfdf5" : "#f8fafc"};border:1.5px solid ${hasWinner ? "#047857" : "#cbd5e1"};border-left:5px solid var(--yellow-main);border-radius:12px;padding:12px 14px;">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:6px;">
            <strong style="color:var(--green-dark);font-size:0.95rem;">${aw.title}</strong>
            ${isAdmin ? `<button type="button" onclick="deleteCulturalAward('${aw.id}')" style="padding:2px 7px;font-size:0.75rem;border-radius:6px;color:#b91c1c;border-color:#fca5a5;">ลบ</button>` : ""}
          </div>
          ${hasWinner
            ? `<div class="team-left" style="font-weight:700;color:#0f172a;margin-bottom:6px;">${logoHTML(aw.team)}<span>${aw.team}</span></div>`
            : `<div class="muted" style="margin-bottom:6px;">รอประกาศผลรางวัล</div>`}
          ${isAdmin
            ? `<select class="inline-select" style="width:100%;" onchange="updateCulturalAwardTeam('${aw.id}', this.value)">${teamSelectOptions}</select>`
            : ""}
        </div>
      `;
    }).join("") || `<div class="muted">ไม่พบรายการรางวัลตามตัวกรองที่เลือก</div>`;
  }

  const filtered = CULTURAL_PERFORMANCES.filter(c => team === "ALL" || c.team === team);
  document.getElementById("culturalBody").innerHTML = filtered.map(c => {
    const wonList = culturalAwards.filter(a => a.team === c.team).map(a => a.title);
    const badgesHTML = wonList.length
      ? wonList.map(title => `<span class="badge status-done" style="margin:2px 4px 2px 0;">${title}</span>`).join("")
      : `<span class="muted">-</span>`;
    return `
      <tr>
        <td><strong>${c.order}</strong></td>
        <td><div class="team-left">${logoHTML(c.team)}<span>${c.team}</span></div></td>
        <td>${c.venue}</td>
        <td>${badgesHTML}</td>
      </tr>
    `;
  }).join("") || `<tr><td colspan="4" class="muted">ไม่พบลำดับการแสดงตามตัวกรองที่เลือก</td></tr>`;
}

let activePage = "home";
let pageHistory = [];
let isGoingBack = false;

function captureNavState() {
  return {
    page: activePage,
    sport: document.getElementById("sportFilter")?.value || "ALL",
    category: document.getElementById("categoryFilter")?.value || "ALL",
    team: document.getElementById("teamFilter")?.value || "ALL"
  };
}

function pushNavState(prevState) {
  if (isGoingBack || !prevState) return;
  const top = pageHistory[pageHistory.length - 1];
  if (
    !top ||
    top.page !== prevState.page ||
    top.sport !== prevState.sport ||
    top.category !== prevState.category ||
    top.team !== prevState.team
  ) {
    pageHistory.push(prevState);
  }
}

function isOnHomeView() {
  const sportVal = document.getElementById("sportFilter")?.value || "ALL";
  return activePage === "home" && sportVal === "ALL";
}

function renderBackButton() {
  const btn = document.getElementById("backPageBtn");
  const lbl = document.getElementById("backPageLabel");
  if (!btn) return;
  const onHome = isOnHomeView();
  btn.style.display = onHome ? "none" : "inline-flex";
  if (!onHome && lbl) {
    const prev = pageHistory[pageHistory.length - 1];
    if (prev && prev.page !== "home") {
      const nameMap = { brackets: "ผังสาย & กำหนดการ", cultural: "ทูตวัฒนธรรม", athletics: "กรีฑา" };
      lbl.textContent = "ย้อนกลับไป" + (nameMap[prev.page] || "หน้าก่อนหน้า");
    } else {
      lbl.textContent = "ย้อนกลับไปหน้าหลัก";
    }
  }
}

function goBackPage() {
  if (isOnHomeView()) return;
  isGoingBack = true;
  try {
    while (pageHistory.length > 0) {
      const prev = pageHistory.pop();
      const sameView =
        prev.page === activePage &&
        prev.sport === (document.getElementById("sportFilter")?.value || "ALL") &&
        prev.category === (document.getElementById("categoryFilter")?.value || "ALL");
      if (!sameView) {
        activePage = prev.page;
        ["home", "brackets", "cultural"].forEach(p => {
          const b = document.getElementById("tab-" + p);
          if (b) b.classList.toggle("active", p === activePage);
        });
        const sportEl = document.getElementById("sportFilter");
        if (sportEl) sportEl.value = prev.sport || "ALL";
        updateCategoryDropdown();
        const catEl = document.getElementById("categoryFilter");
        if (catEl && [...catEl.options].some(o => o.value === prev.category)) catEl.value = prev.category;
        else if (catEl) catEl.value = "ALL";
        const teamEl = document.getElementById("teamFilter");
        if (teamEl && [...teamEl.options].some(o => o.value === prev.team)) teamEl.value = prev.team;
        renderAll();
        return;
      }
    }
    activePage = "home";
    ["home", "brackets", "cultural"].forEach(p => {
      const b = document.getElementById("tab-" + p);
      if (b) b.classList.toggle("active", p === "home");
    });
    const sportEl = document.getElementById("sportFilter");
    if (sportEl) sportEl.value = "ALL";
    updateCategoryDropdown();
    const catEl = document.getElementById("categoryFilter");
    if (catEl) catEl.value = "ALL";
    renderAll();
  } finally {
    isGoingBack = false;
  }
}

function setActivePage(page) {
  const prevState = captureNavState();
  activePage = page;
  ["home", "brackets", "cultural"].forEach(p => {
    const btn = document.getElementById("tab-" + p);
    if (btn) btn.classList.toggle("active", p === page);
  });
  if (page === "home") {
    document.getElementById("sportFilter").value = "ALL";
    document.getElementById("categoryFilter").value = "ALL";
    updateCategoryDropdown();
  } else if (page === "athletics") {
    document.getElementById("sportFilter").value = "กรีฑา";
    document.getElementById("categoryFilter").value = "ALL";
    updateCategoryDropdown();
  } else if (page === "brackets") {
    const curSport = document.getElementById("sportFilter").value;
    if (curSport === "ALL" || curSport === "กรีฑา") {
      document.getElementById("sportFilter").value = "ฟุตบอล";
      document.getElementById("categoryFilter").value = "ALL";
      updateCategoryDropdown();
    }
  } else if (page === "cultural") {
    document.getElementById("sportFilter").value = "ALL";
    document.getElementById("categoryFilter").value = "ALL";
    updateCategoryDropdown();
  }
  if (!isGoingBack && prevState) {
    const nextState = captureNavState();
    if (prevState.page !== nextState.page || prevState.sport !== nextState.sport) {
      pushNavState(prevState);
    }
  }
  renderAll();
}

function renderHomeOverview() {
  const homeSec = document.getElementById("homeSection");
  if (!homeSec) return;
  const showHome = activePage === "home" && document.getElementById("sportFilter").value === "ALL";
  homeSec.style.display = showHome ? "block" : "none";

  const sortedMedals = [...medalsData].map(d => {
    const g = Number(d.Gold) || 0;
    const s = Number(d.Silver) || 0;
    const b = Number(d.Bronze) || 0;
    return { ...d, Gold: g, Silver: s, Bronze: b, Total: g + s + b };
  }).sort((a, b) => b.Gold - a.Gold || b.Silver - a.Silver || b.Bronze - a.Bronze);

  const grandTotal = sortedMedals.reduce((acc, x) => acc + x.Total, 0);
  const totalEl = document.getElementById("homeTotalMedals");
  const leaderEl = document.getElementById("homeLeaderTeam");
  if (totalEl) totalEl.textContent = String(grandTotal);
  if (leaderEl) {
    const top = sortedMedals[0];
    leaderEl.textContent = top && top.Gold > 0 ? top.Team.replace("มหาวิทยาลัย", "ม.") : "รอผล";
  }
}

function renderMedalLeaders() {
  const homeSec = document.getElementById("homeSection");
  if (!homeSec) return;

  const medals = typeof getComputedMedalsData === "function" ? getComputedMedalsData() : [];

  const shortName = (name) =>
    String(name || "")
      .replace(/^มหาวิทยาลัยราชภัฏ/, "มรภ.")
      .replace(/^มหาวิทยาลัย/, "ม.")
      .replace(/\s*ในพระบรมราชูปถัมภ์/g, "")
      .trim();

  const buildLeaderInfo = (fieldKey) => {
    const maxVal = Math.max(0, ...medals.map(m => Number(m[fieldKey]) || 0));
    if (maxVal <= 0) {
      return {
        maxVal: 0,
        teams: [],
        label: "รอผล",
        sub: "ยังไม่มีผู้ได้รับเหรียญ"
      };
    }
    const winners = medals
      .filter(m => (Number(m[fieldKey]) || 0) === maxVal)
      .map(m => m.Team);

    return {
      maxVal,
      teams: winners,
      label: winners.map(shortName).join(" / "),
      sub: winners.length > 1
        ? `ผู้นำร่วม ${winners.length} สถาบัน (${maxVal} เหรียญ)`
        : `ผู้นำปัจจุบัน (${maxVal} เหรียญ)`
    };
  };

  const cardsConfig = [
    { key: "gold", title: "เหรียญทอง", accent: "#eab308", info: buildLeaderInfo("Gold") },
    { key: "silver", title: "เหรียญเงิน", accent: "#94a3b8", info: buildLeaderInfo("Silver") },
    { key: "bronze", title: "เหรียญทองแดง", accent: "#f97316", info: buildLeaderInfo("Bronze") }
  ];

  // ซ่อนกล่องสถิติ 4 ช่องเดิมในหน้าหลัก
  homeSec.querySelectorAll(".home-stat-num").forEach(numEl => {
    const statBox = numEl.closest(".home-stat-card, .stat-card, .home-stat-item") || numEl.parentElement;
    if (statBox) statBox.style.display = "none";
  });
  homeSec.querySelectorAll("div").forEach(el => {
    if (el.id === "medalLeadersGrid") return;
    if (el.children.length >= 3 && el.textContent.includes("เหรียญรางวัลรวมในระบบ")) {
      el.style.display = "none";
    }
  });

  // ค้นหากล่องแบนเนอร์เขียวจากข้อความ "ยินดีต้อนรับ" โดยตรง
  const welcomeNode = [...homeSec.querySelectorAll("h1, h2, h3, h4, p, div, span")].find(el =>
    el.children.length === 0 && el.textContent.includes("ยินดีต้อนรับ")
  );
  const bannerBox = welcomeNode
    ? welcomeNode.closest("section, article, .card, .hero, .banner, div[class*='hero'], div[class*='banner'], div[class*='card']") || welcomeNode.parentElement
    : homeSec.firstElementChild;

  let gridEl = document.getElementById("medalLeadersGrid");
  if (!gridEl) {
    gridEl = document.createElement("div");
    gridEl.id = "medalLeadersGrid";
    gridEl.className = "medal-leaders-grid";
  }

  // วางไว้ท้ายกล่องแบนเนอร์เขียว (ด้านล่างข้อความ "ยินดีต้อนรับ..." และคำอธิบาย)
  if (bannerBox && gridEl.parentElement !== bannerBox) {
    bannerBox.appendChild(gridEl);
  } else if (bannerBox && bannerBox.lastElementChild !== gridEl) {
    bannerBox.appendChild(gridEl);
  }

  gridEl.innerHTML = cardsConfig.map(c => {
    const logosHTML = c.info.teams.length
      ? `<div class="medal-leader-logos">${c.info.teams.map(t => logoHTML(t)).join("")}</div>`
      : `<div class="medal-leader-logos empty"><span class="medal-leader-placeholder">-</span></div>`;

    return `
      <div class="medal-leader-card" style="--medal-accent:${c.accent};">
        <div class="medal-leader-head">
          <span class="medal-leader-title">${c.title}</span>
          ${c.info.maxVal > 0 ? `<span class="medal-leader-count">${c.info.maxVal} เหรียญ</span>` : `<span class="medal-leader-count muted-pill">รอผล</span>`}
        </div>
        ${logosHTML}
        <div class="medal-leader-names" title="${c.info.teams.join(", ")}">${c.info.label}</div>
        <div class="medal-leader-sub">${c.info.sub}</div>
      </div>
    `;
  }).join("");
}

function syncFilterControls(source = "main") {
  const mainSport = document.getElementById("sportFilter");
  const mainCat = document.getElementById("categoryFilter");
  const mainTeam = document.getElementById("teamFilter");
  const brSport = document.getElementById("bracketSportFilter");
  const brCat = document.getElementById("bracketCategoryFilter");
  const brTeam = document.getElementById("bracketTeamFilter");

  if (source === "bracket" && brSport && mainSport) {
    mainSport.value = brSport.value;
    updateCategoryDropdown();
    if (brCat && mainCat) mainCat.value = brCat.value;
    if (brTeam && mainTeam) mainTeam.value = brTeam.value;
  } else if (brSport && mainSport) {
    brSport.value = mainSport.value;
  }

  if (brCat && mainCat) {
    brCat.innerHTML = mainCat.innerHTML;
    brCat.value = mainCat.value;
  }
  if (brTeam && mainTeam) {
    brTeam.innerHTML = mainTeam.innerHTML;
    brTeam.value = mainTeam.value;
  }
}

function syncStatusAndAdminUI() {
  const mainLu = document.getElementById("lastUpdate");
  const brLu = document.getElementById("bracketLastUpdate");
  if (mainLu && brLu) brLu.textContent = mainLu.textContent;

  const mainBtn = document.getElementById("adminToggleBtn");
  const brBtn = document.getElementById("bracketAdminToggleBtn");
  if (mainBtn && brBtn) {
    brBtn.textContent = mainBtn.textContent;
    brBtn.className = mainBtn.className;
  }
  const mainManageBtn = document.getElementById("adminManageBtn");
  const brManageBtn = document.getElementById("bracketAdminManageBtn");
  if (mainManageBtn && brManageBtn) {
    brManageBtn.style.display = mainManageBtn.style.display;
    brManageBtn.textContent = mainManageBtn.textContent;
    brManageBtn.className = mainManageBtn.className;
  }
}

function openSportBracketFromCard(sportName, categoryName) {
  const prevState = captureNavState();
  pushNavState(prevState);
  activePage = "brackets";
  ["home", "brackets", "cultural"].forEach(p => {
    const btn = document.getElementById("tab-" + p);
    if (btn) btn.classList.toggle("active", p === "brackets");
  });
  const sportEl = document.getElementById("sportFilter");
  const brSportEl = document.getElementById("bracketSportFilter");
  if (sportEl) sportEl.value = sportName;
  if (brSportEl) brSportEl.value = sportName;
  updateCategoryDropdown();

  const catEl = document.getElementById("categoryFilter");
  const brCatEl = document.getElementById("bracketCategoryFilter");
  if (categoryName && catEl && [...catEl.options].some(o => o.value === categoryName)) catEl.value = categoryName;
  else if (catEl) catEl.value = "ALL";
  if (brCatEl && catEl) brCatEl.value = catEl.value;

  renderAll();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderTeamSports() {
  const card = document.getElementById("teamSportsCard");
  const titleEl = document.getElementById("teamSportsTitle");
  const countEl = document.getElementById("teamSportsCount");
  const bodyEl = document.getElementById("teamSportsBody");
  if (!card || !titleEl || !countEl || !bodyEl) return;

  const selectedTeam = document.getElementById("teamFilter").value;
  const selectedSport = document.getElementById("sportFilter").value;
  const selectedCat = document.getElementById("categoryFilter").value;

  if (activePage !== "home" || selectedTeam === "ALL") {
    card.style.display = "none";
    return;
  }

  card.style.display = "block";
  titleEl.textContent = `กีฬาที่เข้าร่วมแข่งขัน — ${selectedTeam}`;

  const entries = [];
  const seen = new Set();

  PDF_BRACKET_PROGRAMS.forEach(prog => {
    if (selectedSport !== "ALL" && prog.sport !== selectedSport) return;
    if (selectedCat !== "ALL" && prog.category !== selectedCat) return;
    const seedObj = prog.seeds.find(s => s.team === selectedTeam);
    if (!seedObj) return;
    const key = `${prog.sport}||${prog.category}`;
    if (seen.has(key)) return;
    seen.add(key);

    const schedRows = getScheduleRowsForProgram(prog).filter(r =>
      (!r.isRefA && r.a === selectedTeam) || (!r.isRefB && r.b === selectedTeam)
    );
    const firstMatch = schedRows[0];
    const opponent = firstMatch
      ? (!firstMatch.isRefA && firstMatch.a === selectedTeam ? firstMatch.b : firstMatch.a)
      : "-";

    entries.push({
      sport: prog.sport,
      category: prog.category,
      seed: seedObj.seed,
      opponent,
      time: firstMatch ? firstMatch.time : "-",
      venue: firstMatch ? firstMatch.venue : "-"
    });
  });

  const distinctSportsCount = new Set(entries.map(e => e.sport)).size;
  countEl.textContent = `เข้าร่วม ${distinctSportsCount} ชนิดกีฬา (${entries.length} รายการ)`;

  if (!entries.length) {
    bodyEl.innerHTML = `<div class="muted">ไม่พบรายการแข่งขันของ ${selectedTeam} ตามตัวกรองที่เลือก</div>`;
    return;
  }

  bodyEl.innerHTML = `<div class="team-sports-grid">` + entries.map(item => {
    const safeSport = String(item.sport || "").replace(/'/g, "\\'");
    const safeCat = String(item.category || "").replace(/'/g, "\\'");
    return `
      <button type="button" class="team-sport-item" onclick="openSportBracketFromCard('${safeSport}', '${safeCat}')">
        <div class="team-sport-head">
          <span class="team-sport-name">${item.sport}</span>
          <span class="badge status-done">สายที่ ${item.seed}</span>
        </div>
        <div class="team-sport-cat">ประเภท: <strong>${item.category}</strong></div>
        <div class="team-sport-meta">พบกับ: ${item.opponent}</div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span class="muted">เวลา ${item.time} • ${item.venue}</span>
          <span style="font-size:0.75rem;font-weight:700;color:var(--green-main);">ดูผังสาย →</span>
        </div>
      </button>
    `;
  }).join("") + `</div>`;
}

function renderAll() {
  const mainFilterBar = document.getElementById("mainFilterBar");
  if (mainFilterBar) {
    mainFilterBar.style.display = activePage === "brackets" ? "none" : "block";
  }
  syncFilterControls("main");
  renderHomeOverview();
  renderMedalLeaders();
  renderMedals();
  renderTeamSports();
  renderMatches();
  renderBracket();
  renderAthletics();
  renderCultural();
  updateAdminUI();
  syncStatusAndAdminUI();
  renderBackButton();
  updateMascotBySport();
  populateAdminManageControls();
  hideDuplicateBracketToolbar();
  //renderBracketResetBox();
}



function hideDuplicateBracketToolbar() {
  // หาปุ่ม/องค์ประกอบที่มีคำว่า "โหมดแอดมิน" ทั้งหมดในหน้า
  const adminNodes = [...document.querySelectorAll("button, a, div, span")].filter(el => {
    const txt = (el.textContent || "").trim();
    return txt === "โหมดแอดมิน" || (txt.includes("โหมดแอดมิน") && el.children.length === 0);
  });

  // กรองเอาเฉพาะตัวที่มองเห็นอยู่
  const visibleAdminNodes = adminNodes.filter(el => el.offsetParent !== null);

  // ถ้ามีปุ่มโหมดแอดมินมากกว่า 1 จุด ให้ซ่อนแถบของตัวที่ 2 เป็นต้นไป
  if (visibleAdminNodes.length > 1) {
    visibleAdminNodes.slice(1).forEach(btn => {
      const row =
        btn.closest(".filter-bar, .toolbar, .controls, .bracket-header, .section-toolbar, .flex, .row") ||
        btn.parentElement?.parentElement ||
        btn.parentElement;
      if (row) {
        row.style.setProperty("display", "none", "important");
      }
    });
  }
}

function onSportFilterChanged(newSport) {
  const prevState = captureNavState();
  if (!isGoingBack && prevState.sport !== newSport) pushNavState(prevState);

  document.getElementById("sportFilter").value = newSport;
  if (document.getElementById("bracketSportFilter")) document.getElementById("bracketSportFilter").value = newSport;

  if (newSport === "ALL") activePage = "home";
  else if (newSport === "กรีฑา") activePage = "athletics";
  else activePage = "brackets";

  ["home", "brackets", "cultural"].forEach(p => {
    const btn = document.getElementById("tab-" + p);
    if (btn) btn.classList.toggle("active", p === activePage);
  });
  document.getElementById("categoryFilter").value = "ALL";
  updateCategoryDropdown();
  renderAll();
}

document.getElementById("sportFilter").addEventListener("change", (e) => onSportFilterChanged(e.target.value));
document.getElementById("bracketSportFilter").addEventListener("change", (e) => onSportFilterChanged(e.target.value));

["categoryFilter", "teamFilter"].forEach(id => {
  document.getElementById(id).addEventListener("change", renderAll);
});
["bracketCategoryFilter", "bracketTeamFilter"].forEach(id => {
  document.getElementById(id).addEventListener("change", () => {
    document.getElementById("categoryFilter").value = document.getElementById("bracketCategoryFilter").value;
    document.getElementById("teamFilter").value = document.getElementById("bracketTeamFilter").value;
    renderAll();
  });
});

let bracketResults = JSON.parse(localStorage.getItem("vr9_bracket_results_v2")) || {};
Object.keys(bracketResults).forEach(k => {
  const item = bracketResults[k];
  if (!item || (item.scoreA === "" && item.scoreB === "" && (!item.status || item.status === "รอแข่ง"))) {
    delete bracketResults[k];
  }
});
localStorage.setItem("vr9_bracket_results_v2", JSON.stringify(bracketResults));

let customScheduleOverrides = JSON.parse(localStorage.getItem("vr9_custom_schedule_v1") || "{}");

function saveCustomScheduleOverrides() {
  localStorage.setItem("vr9_custom_schedule_v1", JSON.stringify(customScheduleOverrides));
}

function getScheduleOverrideKey(progId, pairNo) {
  return `${progId}__p${pairNo}`;
}

function saveScheduleSlotOverride(progId, pairNo) {
  const tEl = document.getElementById(`sch-time-${progId}-${pairNo}`);
  const vEl = document.getElementById(`sch-venue-${progId}-${pairNo}`);
  const key = getScheduleOverrideKey(progId, pairNo);
  customScheduleOverrides[key] = {
    time: tEl ? tEl.value.trim() : "",
    venue: vEl ? vEl.value.trim() : ""
  };
  saveCustomScheduleOverrides();
  syncToGoogleSheet({ sheet: "matches", rows: buildBracketSheetRows(), mode: "replace" });
  syncToGoogleSheet({ sheet: "medals", rows: getComputedMedalsData(), mode: "replace" });
  const lu = document.getElementById("lastUpdate");
  if (lu) {
    lu.textContent = `บันทึกเวลา/สนาม คู่ที่ ${pairNo} แล้ว (${new Date().toLocaleTimeString("th-TH")})`;
  }
  renderBracket();
}

function saveBracketResults() {
  localStorage.setItem("vr9_bracket_results_v2", JSON.stringify(bracketResults));
  syncToGoogleSheet({ sheet: "matches", rows: buildBracketSheetRows(), mode: "replace" });
  syncToGoogleSheet({ sheet: "medals", rows: getComputedMedalsData(), mode: "replace" });
}

function getMatchResultKey(progId, matchNo) {
  return `${progId}__m${matchNo}`;
}

function computeBracketProgression(prog) {
  const s = prog.seeds;

  const isPlaceholder = (name) => {
    if (!name) return true;
    const str = String(name).trim();
    return !str || str.startsWith("ผู้ชนะ") || str.startsWith("แชมป์") || str === "ทีม A" || str === "ทีม B";
  };

  const resolveWinner = (matchNo, teamA, teamB, defaultLabel) => {
    const rec = bracketResults[getMatchResultKey(prog.id, matchNo)];
    const validA = !isPlaceholder(teamA);
    const validB = !isPlaceholder(teamB);

    if (!rec) return { name: defaultLabel, isResolved: false, previewName: defaultLabel };

    const st = String(rec.status || "").trim();
    const isDone = st === "จบการแข่งขัน" || st.includes("จบ");

    if ((rec.winnerChoice === "A" || rec.winner === "A") && validA) {
      return { name: teamA, isResolved: isDone, previewName: teamA };
    }
    if ((rec.winnerChoice === "B" || rec.winner === "B") && validB) {
      return { name: teamB, isResolved: isDone, previewName: teamB };
    }

    const rawA = String(rec.scoreA ?? "").trim();
    const rawB = String(rec.scoreB ?? "").trim();
    const hasAnyScore = rawA !== "" || rawB !== "";
    const a = rawA === "" ? 0 : Number(rawA);
    const b = rawB === "" ? 0 : Number(rawB);

    if (validA && validB && hasAnyScore && !Number.isNaN(a) && !Number.isNaN(b) && a !== b) {
      const leadTeam = a > b ? teamA : teamB;
      return { name: leadTeam, isResolved: isDone, previewName: leadTeam };
    }

    return { name: defaultLabel, isResolved: false, previewName: defaultLabel };
  };

  const pickTeam = (wObj, fallbackLabel) => {
    if (!wObj) return fallbackLabel;
    if (wObj.isResolved && !isPlaceholder(wObj.name)) return wObj.name;
    if (wObj.previewName && !isPlaceholder(wObj.previewName)) return wObj.previewName;
    return fallbackLabel;
  };

  const m1A = s[1].team, m1B = s[2].team;
  const w1 = resolveWinner(1, m1A, m1B, "ผู้ชนะคู่ที่ 1");

  const m2A = s[3].team, m2B = s[4].team;
  const w2 = resolveWinner(2, m2A, m2B, "ผู้ชนะคู่ที่ 2");

  const m3A = s[5].team, m3B = s[6].team;
  const w3 = resolveWinner(3, m3A, m3B, "ผู้ชนะคู่ที่ 3");

  const m4A = s[7].team, m4B = s[8].team;
  const w4 = resolveWinner(4, m4A, m4B, "ผู้ชนะคู่ที่ 4");

  const m5A = s[0].team;
  const m5B = pickTeam(w1, "ผู้ชนะคู่ที่ 1");
  const w5 = resolveWinner(5, m5A, m5B, "ผู้ชนะคู่ที่ 5");

  const m6A = pickTeam(w3, "ผู้ชนะคู่ที่ 3");
  const m6B = pickTeam(w4, "ผู้ชนะคู่ที่ 4");
  const w6 = resolveWinner(6, m6A, m6B, "ผู้ชนะคู่ที่ 6");

  const m7A = pickTeam(w5, "ผู้ชนะคู่ที่ 5");
  const m7B = pickTeam(w2, "ผู้ชนะคู่ที่ 2");
  const w7 = resolveWinner(7, m7A, m7B, "ผู้ชนะคู่ที่ 7");

  const m8A = pickTeam(w7, "ผู้ชนะคู่ที่ 7");
  const m8B = pickTeam(w6, "ผู้ชนะคู่ที่ 6");
  const w8 = resolveWinner(8, m8A, m8B, `แชมป์ ${prog.title}`);

  return {
    m1: { no: 1, label: "คู่ที่ 1", a: m1A, b: m1B, winner: w1 },
    m2: { no: 2, label: "คู่ที่ 2", a: m2A, b: m2B, winner: w2 },
    m3: { no: 3, label: "คู่ที่ 3", a: m3A, b: m3B, winner: w3 },
    m4: { no: 4, label: "คู่ที่ 4", a: m4A, b: m4B, winner: w4 },
    m5: { no: 5, label: "คู่ที่ 5", a: m5A, b: m5B, winner: w5 },
    m6: { no: 6, label: "คู่ที่ 6", a: m6A, b: m6B, winner: w6 },
    m7: { no: 7, label: "คู่ที่ 7", a: m7A, b: m7B, winner: w7 },
    m8: { no: 8, label: "คู่ที่ 8", a: m8A, b: m8B, winner: w8 }
  };
}

function getLoserTeamOfMatch(mInfo, rec) {
  if (!mInfo || !rec) return "";
  const isPlaceholder = (name) => {
    if (!name) return true;
    const str = String(name).trim();
    return !str || str.startsWith("ผู้ชนะ") || str.startsWith("แชมป์") || str === "ทีม A" || str === "ทีม B";
  };

  const teamA = mInfo.a;
  const teamB = mInfo.b;
  if (isPlaceholder(teamA) || isPlaceholder(teamB)) return "";

  const winnerName = mInfo.winner && mInfo.winner.isResolved ? mInfo.winner.name : "";
  if (winnerName === teamA) return teamB;
  if (winnerName === teamB) return teamA;

  const numA = Number(rec.scoreA);
  const numB = Number(rec.scoreB);
  if (rec.scoreA !== "" && rec.scoreB !== "" && !Number.isNaN(numA) && !Number.isNaN(numB) && numA !== numB) {
    return numA > numB ? teamB : teamA;
  }

  return "";
}

function getComputedMedalsData() {
  const counts = {};
  Object.keys(TEAM_LOGOS).forEach(team => {
    counts[team] = { Team: team, Gold: 0, Silver: 0, Bronze: 0, Total: 0 };
  });

  const addMedal = (teamName, type) => {
    if (!teamName) return;
    const normTarget = String(teamName).replace(/\s*ในพระบรมราชูปถัมภ์/g, "").trim();
    const matchedKey = Object.keys(counts).find(k =>
      k === teamName || k.replace(/\s*ในพระบรมราชูปถัมภ์/g, "").trim() === normTarget
    );
    const key = matchedKey || teamName;
    if (!counts[key]) {
      counts[key] = { Team: key, Gold: 0, Silver: 0, Bronze: 0, Total: 0 };
    }
    counts[key][type] += 1;
    counts[key].Total = counts[key].Gold + counts[key].Silver + counts[key].Bronze;
  };

  PDF_BRACKET_PROGRAMS.forEach(prog => {
    const progRes = computeBracketProgression(prog);

    const rec8 = bracketResults[getMatchResultKey(prog.id, 8)];
    const m8Finished = rec8 && (rec8.status === "จบการแข่งขัน" || String(rec8.status || "").includes("จบ"));
    if (m8Finished && progRes.m8 && progRes.m8.winner && progRes.m8.winner.isResolved) {
      const goldTeam = progRes.m8.winner.name;
      const silverTeam = getLoserTeamOfMatch(progRes.m8, rec8);
      addMedal(goldTeam, "Gold");
      addMedal(silverTeam, "Silver");
    }

    [6, 7].forEach(semiNo => {
      const recSemi = bracketResults[getMatchResultKey(prog.id, semiNo)];
      const mInfo = progRes["m" + semiNo];
      const hasResult = recSemi && (
        recSemi.status === "จบการแข่งขัน" ||
        String(recSemi.status || "").includes("จบ") ||
        recSemi.winner === "A" ||
        recSemi.winner === "B" ||
        (mInfo && mInfo.winner && mInfo.winner.isResolved)
      );
      if (hasResult && mInfo) {
        const bronzeTeam = getLoserTeamOfMatch(mInfo, recSemi);
        addMedal(bronzeTeam, "Bronze");
      }
    });
  });

  if (Array.isArray(athleticsData)) {
    athleticsData.forEach(a => {
      const st = String(a.Status || "").trim();
      if (st === "จบการแข่งขัน" || st.includes("จบ")) {
        if (a.Rank_1_Gold) addMedal(a.Rank_1_Gold, "Gold");
        if (a.Rank_2_Silver) addMedal(a.Rank_2_Silver, "Silver");
        if (a.Rank_3_Bronze) {
          String(a.Rank_3_Bronze).split(/[,/&]/).forEach(t => {
            if (t.trim()) addMedal(t.trim(), "Bronze");
          });
        }
      }
    });
  }

  medalsData = Object.values(counts);
  return medalsData;
}

function collectSingleBracketMatch(progId, matchNo) {
  const key = getMatchResultKey(progId, matchNo);
  const elA = document.getElementById(`b-sa-${progId}-${matchNo}`);
  const elB = document.getElementById(`b-sb-${progId}-${matchNo}`);
  const elSt = document.getElementById(`b-st-${progId}-${matchNo}`);
  const elWin = document.getElementById(`b-win-${progId}-${matchNo}`);
  if (!elA && !elB && !elSt && !elWin) return;

  const prev = bracketResults[key] || {};
  const scoreA = elA ? elA.value.trim() : (prev.scoreA ?? "");
  const scoreB = elB ? elB.value.trim() : (prev.scoreB ?? "");
  const status = elSt ? elSt.value : (prev.status ?? "รอแข่ง");
  const winnerChoice = elWin ? elWin.value : (prev.winnerChoice ?? "AUTO");

  let winner = "";
  if (status === "จบการแข่งขัน") {
    const numA = Number(scoreA);
    const numB = Number(scoreB);
    if (winnerChoice === "A" || winnerChoice === "B") {
      winner = winnerChoice;
    } else if (
      scoreA !== "" && scoreB !== "" &&
      !Number.isNaN(numA) && !Number.isNaN(numB) &&
      numA !== numB
    ) {
      winner = numA > numB ? "A" : "B";
    }
  }

  bracketResults[key] = { scoreA, scoreB, status, winner, winnerChoice };
}

function updateBracketMatch(progId, matchNo) {
  collectSingleBracketMatch(progId, matchNo);
  saveBracketResults();
  document.getElementById("lastUpdate").textContent =
    "บันทึกผลคู่ที่ " + matchNo + " แล้ว (" + new Date().toLocaleTimeString("th-TH") + ")";
  renderBracket();
}

function saveAllBracketChanges() {
  const sport = document.getElementById("sportFilter").value;
  const cat = document.getElementById("categoryFilter").value;
  const programs = PDF_BRACKET_PROGRAMS.filter(p =>
    (sport === "ALL" || p.sport === sport) && (cat === "ALL" || p.category === cat)
  );
  programs.forEach(prog => {
    for (let m = 1; m <= 8; m++) collectSingleBracketMatch(prog.id, m);
  });
  saveBracketResults();
  document.getElementById("lastUpdate").textContent =
    "บันทึกผลสายการแข่งขันทั้งหมดแล้ว (" + new Date().toLocaleTimeString("th-TH") + ")";
  renderBracket();
}

let activeBracketEditor = null;

function openBracketEditor(progId, matchNo, event) {
  if (!isAdmin) return;
  if (event) event.stopPropagation();
  activeBracketEditor = { progId, matchNo };
  renderBracket();
}

function closeBracketEditor() {
  activeBracketEditor = null;
  renderBracket();
}

function renderAdvBoxHTML(progId, matchNo, info, extraClass = "", fallbackTeam = "") {
  const rawRec = bracketResults[getMatchResultKey(progId, matchNo)];
  const rec = rawRec || { scoreA: "", scoreB: "", status: "รอแข่ง", winnerChoice: "AUTO" };
  const isFinished = rec.status === "จบการแข่งขัน";
  const isLive = rec.status === "กำลังแข่ง";
  const isPlayed = isFinished || isLive;
  const hasScore = isPlayed && rawRec && (rec.scoreA !== "" || rec.scoreB !== "");

  const resolvedWinner = isFinished && info.winner.isResolved ? info.winner.name : "";
  const isResolvedNow = Boolean(isFinished && resolvedWinner);
  const isSelectedEditor = isAdmin && activeBracketEditor &&
    activeBracketEditor.progId === progId && activeBracketEditor.matchNo === matchNo;

  // เปลี่ยนหัวด้านบนของกล่องให้เป็น "คู่ที่ X" เสมอ
  const matchHeaderText = `คู่ที่ ${matchNo}`;

  const boxStyle = isSelectedEditor
    ? "background:#fef9c3;border:2px solid #ca8a04;color:#064e3b;font-weight:700;"
    : isResolvedNow
      ? "background:#ecfdf5;border:1.5px solid #047857;color:#064e3b;font-weight:700;"
      : "background:#fff;border:1.5px solid #94a3b8;color:#334155;";

  const teamAName = (info && info.a) ? info.a : "ทีม A";
  const teamBName = (info && info.b) ? info.b : "ทีม B";
  const scoreAVal = rec.scoreA !== "" && rec.scoreA !== null && rec.scoreA !== undefined ? rec.scoreA : 0;
  const scoreBVal = rec.scoreB !== "" && rec.scoreB !== null && rec.scoreB !== undefined ? rec.scoreB : 0;
  const isWinA = (rec.winner === "A" || rec.winnerChoice === "A") || (Number(scoreAVal) > Number(scoreBVal));
  const isWinB = (rec.winner === "B" || rec.winnerChoice === "B") || (Number(scoreBVal) > Number(scoreAVal));

  const insideScoreHTML = hasScore ? `
    <div class="adv-inside-score">
      <div class="adv-inside-row ${isWinA ? "is-win" : ""}">
        <span class="adv-inside-name">${teamAName}</span>
        <span class="adv-inside-num">${scoreAVal}</span>
      </div>
      <div class="adv-inside-row ${isWinB ? "is-win" : ""}">
        <span class="adv-inside-name">${teamBName}</span>
        <span class="adv-inside-num">${scoreBVal}</span>
      </div>
    </div>
  ` : "";

  const adminAttrs = isAdmin
    ? `class="adv-box admin-editable ${extraClass}" onclick="openBracketEditor('${progId}', ${matchNo}, event)" title="คลิกเพื่อแก้สกอร์คู่ที่ ${matchNo}"`
    : `class="adv-box ${extraClass}"`;

  return `
    <div ${adminAttrs} style="${boxStyle}">
      <div class="adv-inner" style="justify-content:center;">
        <div class="adv-team-wrap" style="justify-content:center;text-align:center;">
          <span>${matchHeaderText}</span>
        </div>
        ${insideScoreHTML}
      </div>
    </div>
  `;
}

function buildBracketPopoverHTML(prog, progRes) {
  if (!isAdmin || !activeBracketEditor || activeBracketEditor.progId !== prog.id) return "";
  const mNo = activeBracketEditor.matchNo;
  const mInfo = progRes["m" + mNo];
  if (!mInfo) return "";

  const rec = bracketResults[getMatchResultKey(prog.id, mNo)] || {
    scoreA: "", scoreB: "", status: "รอแข่ง", winnerChoice: "AUTO"
  };

  return `
    <div class="bracket-inline-popover" onclick="event.stopPropagation()">
      <h4>
        <span>แก้ผลคู่ที่ ${mNo}</span>
        <button type="button" onclick="closeBracketEditor()" style="padding:2px 7px;font-size:0.75rem;border-radius:6px;">✕</button>
      </h4>
      <div class="pop-row">
        <div><strong>A:</strong> ${mInfo.a}</div>
        <div><strong>B:</strong> ${mInfo.b}</div>
      </div>
      <div class="pop-row">
        <label style="font-weight:600;">สกอร์ </label>
        <div class="pop-scores">
          <input id="b-sa-${prog.id}-${mNo}" type="number" min="0" class="score-input" style="width:62px;" value="${rec.scoreA}" placeholder="A">
          <span>-</span>
          <input id="b-sb-${prog.id}-${mNo}" type="number" min="0" class="score-input" style="width:62px;" value="${rec.scoreB}" placeholder="B">
        </div>
      </div>
      <div class="pop-row">
        <label style="font-weight:600;display:block;margin-bottom:3px;">สถานะการแข่งขัน</label>
        <select id="b-st-${prog.id}-${mNo}" class="inline-select" style="width:100%;">
          <option value="รอแข่ง" ${rec.status === "รอแข่ง" ? "selected" : ""}>รอแข่ง</option>
          <option value="กำลังแข่ง" ${rec.status === "กำลังแข่ง" ? "selected" : ""}>กำลังแข่ง</option>
          <option value="จบการแข่งขัน" ${rec.status === "จบการแข่งขัน" ? "selected" : ""}>จบการแข่งขัน</option>
        </select>
      </div>
      <div class="pop-row">
        <label style="font-weight:600;display:block;margin-bottom:3px;">ผู้ชนะ</label>
        <select id="b-win-${prog.id}-${mNo}" class="inline-select" style="width:100%;">
          <option value="AUTO" ${(rec.winnerChoice || "AUTO") === "AUTO" ? "selected" : ""}>ตามคะแนน</option>
          <option value="A" ${rec.winnerChoice === "A" ? "selected" : ""}>${mInfo.a} ชนะ</option>
          <option value="B" ${rec.winnerChoice === "B" ? "selected" : ""}>${mInfo.b} ชนะ</option>
        </select>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:6px;margin-top:8px;">
        <button type="button" onclick="closeBracketEditor()" style="padding:5px 10px;font-size:0.8rem;">ปิด</button>
        <button type="button" class="save-btn" onclick="updateBracketMatch('${prog.id}', ${mNo}); activeBracketEditor = null; renderBracket();">บันทึกผล</button>
      </div>
    </div>
  `;
}

function buildSingleBracketHTML(prog, selectedTeam) {
  const s = prog.seeds;
  const hasSelected = selectedTeam === "ALL" || s.some(x => x.team === selectedTeam);
  if (!hasSelected) return "";

  const progRes = computeBracketProgression(prog);
  const rowStep = 60;
  const padTop = 26;
  const h = rowStep * 9;
  const totalH = h + padTop * 2;
  const ySeed = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => padTop + i * rowStep + rowStep / 2);

  const yPair1 = (ySeed[1] + ySeed[2]) / 2;
  const yPair2 = (ySeed[3] + ySeed[4]) / 2;
  const yPair3 = (ySeed[5] + ySeed[6]) / 2;
  const yPair4 = (ySeed[7] + ySeed[8]) / 2;

  const yMatch5 = (ySeed[0] + yPair1) / 2;
  const yMatch7 = (yMatch5 + yPair2) / 2;
  const yMatch6 = (yPair3 + yPair4) / 2;
  const yMatch8 = (yMatch7 + yMatch6) / 2;

  const stageW = 1230;
  const lineColor = "#2f855a";

  const seedRight = 210;
  const c1MidX = 237;
  const c2Left = 265, c2Right = 455;
  const c3MidX = 485;
  const c4Left = 515, c4Right = 705;
  const c5MidX = 740;
  const c6Left = 775, c6Right = 965;
  const c7MidX = 1000;
  const c8Left = 1035;

  const pathData = [
    `M ${seedRight} ${ySeed[1]} H ${c1MidX} V ${ySeed[2]} H ${seedRight}`,
    `M ${c1MidX} ${yPair1} H ${c2Left}`,

    `M ${seedRight} ${ySeed[3]} H ${c1MidX} V ${ySeed[4]} H ${seedRight}`,
    `M ${c1MidX} ${yPair2} H ${c2Left}`,

    `M ${seedRight} ${ySeed[5]} H ${c1MidX} V ${ySeed[6]} H ${seedRight}`,
    `M ${c1MidX} ${yPair3} H ${c2Left}`,

    `M ${seedRight} ${ySeed[7]} H ${c1MidX} V ${ySeed[8]} H ${seedRight}`,
    `M ${c1MidX} ${yPair4} H ${c2Left}`,

    `M ${seedRight} ${ySeed[0]} H ${c3MidX} V ${yPair1} H ${c2Right}`,
    `M ${c3MidX} ${yMatch5} H ${c4Left}`,

    `M ${c4Right} ${yMatch5} H ${c5MidX} V ${yPair2} H ${c2Right}`,
    `M ${c5MidX} ${yMatch7} H ${c6Left}`,

    `M ${c2Right} ${yPair3} H ${c5MidX} V ${yPair4} H ${c2Right}`,
    `M ${c5MidX} ${yMatch6} H ${c6Left}`,

    `M ${c6Right} ${yMatch7} H ${c7MidX} V ${yMatch6} H ${c6Right}`,
    `M ${c7MidX} ${yMatch8} H ${c8Left}`
  ].join(" ");

  const overlaySVG = `<svg class="bracket-lines-overlay" width="${stageW}" height="${totalH}" viewBox="0 0 ${stageW} ${totalH}" shape-rendering="crispEdges"><path d="${pathData}" fill="none" stroke="${lineColor}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"/></svg>`;

  const placeBox = (centerY, contentHTML) =>
    `<div style="position:absolute;top:${centerY}px;left:0;right:0;transform:translateY(-50%);">${contentHTML}</div>`;

  return `
    <div style="margin-bottom:24px;">
      <div class="bracket-meta">
        <strong>${prog.title}</strong>
        <span>• ชนิดกีฬา: ${prog.sport}</span>
        <span>• ประเภท: ${prog.category}</span>
        ${isAdmin ? `<span style="color:#047857;font-weight:700;">• คลิกที่กล่องสายเพื่อแก้สกอร์</span>` : ""}
      </div>
      <div class="bracket-wrapper" style="position:relative;">
        <div class="bracket-stage" style="width:${stageW}px;min-width:${stageW}px;height:${totalH}px;grid-template-columns:210px 55px 190px 60px 190px 70px 190px 70px 195px;">
          ${overlaySVG}
          <div class="bracket-col" style="height:${totalH}px;">
            ${s.map((item, idx) => placeBox(ySeed[idx], renderSeedCard(item, selectedTeam))).join("")}
          </div>
          <div class="bracket-conn-col" style="height:${totalH}px;"></div>
          <div class="bracket-col" style="height:${totalH}px;">
            ${placeBox(yPair1, renderAdvBoxHTML(prog.id, 1, progRes.m1, "", "ผู้ชนะคู่ที่ 1"))}
            ${placeBox(yPair2, renderAdvBoxHTML(prog.id, 2, progRes.m2, "", "ผู้ชนะคู่ที่ 2"))}
            ${placeBox(yPair3, renderAdvBoxHTML(prog.id, 3, progRes.m3, "", "ผู้ชนะคู่ที่ 3"))}
            ${placeBox(yPair4, renderAdvBoxHTML(prog.id, 4, progRes.m4, "", "ผู้ชนะคู่ที่ 4"))}
          </div>
          <div class="bracket-conn-col" style="height:${totalH}px;"></div>
          <div class="bracket-col" style="height:${totalH}px;">
            ${placeBox(yMatch5, renderAdvBoxHTML(prog.id, 5, progRes.m5, "", "ผู้ชนะคู่ที่ 5"))}
          </div>
          <div class="bracket-conn-col" style="height:${totalH}px;"></div>
          <div class="bracket-col" style="height:${totalH}px;">
            ${placeBox(yMatch7, renderAdvBoxHTML(prog.id, 7, progRes.m7, "", "ผู้ชนะคู่ที่ 7"))}
            ${placeBox(yMatch6, renderAdvBoxHTML(prog.id, 6, progRes.m6, "", "ผู้ชนะคู่ที่ 6"))}
          </div>
          <div class="bracket-conn-col" style="height:${totalH}px;"></div>
          <div class="bracket-col" style="height:${totalH}px;">
            ${placeBox(yMatch8, renderAdvBoxHTML(prog.id, 8, progRes.m8, "champion", `แชมป์ ${prog.title}`))}
          </div>
        </div>
        ${buildBracketPopoverHTML(prog, progRes)}
      </div>
      ${buildBracketGridTableHTML(prog, selectedTeam, progRes)}
    </div>
  `;
}

function buildBracketGridTableHTML(prog, selectedTeam, progRes) {
  const rows = getScheduleRowsForProgram(prog, progRes).filter(r => {
    if (selectedTeam === "ALL") return true;
    return (!r.isRefA && r.a === selectedTeam) || (!r.isRefB && r.b === selectedTeam);
  });

  const bodyHTML = rows.length
    ? rows.map(r => {
        const rec = bracketResults[getMatchResultKey(prog.id, r.pair)];
        const isFinished = rec && rec.status === "จบการแข่งขัน";
        const isLive = rec && rec.status === "กำลังแข่ง";
        const hasScore = (isFinished || isLive) && rec && (rec.scoreA !== "" || rec.scoreB !== "");
        const scoreText = hasScore ? `${rec.scoreA || 0} - ${rec.scoreB || 0}` : "ยังไม่แข่ง";
        const statusText = rec && rec.status ? rec.status : "รอแข่ง";

        const ov = customScheduleOverrides[getScheduleOverrideKey(prog.id, r.pair)] || {};
        const timeVal = ov.time !== undefined ? ov.time : (r.time || "");
        const venueVal = ov.venue !== undefined ? ov.venue : (r.venue || "");
        const timeVenueCellHTML = isAdmin
          ? `<div style="display:flex;flex-direction:column;gap:4px;min-width:130px;">
               <input id="sch-time-${prog.id}-${r.pair}" type="text" class="inline-input" value="${timeVal.replace(/"/g, "&quot;")}" placeholder="เวลา เช่น 10:30 น.">
               <input id="sch-venue-${prog.id}-${r.pair}" type="text" class="inline-input" value="${venueVal.replace(/"/g, "&quot;")}" placeholder="สนาม">
               <button type="button" class="save-btn" onclick="saveScheduleSlotOverride('${prog.id}', ${r.pair})">บันทึกเวลา</button>
             </div>`
          : `${r.time || "-"} / ${r.venue || "-"}`;

        return `
          <tr>
            <td>${r.round} (คู่ที่ ${r.pair})</td>
            <td>${renderTeamCellContent(r.a, r.isRefA, selectedTeam)}</td>
            <td style="text-align:center;"><span class="score-pill">${scoreText}</span></td>
            <td>${renderTeamCellContent(r.b, r.isRefB, selectedTeam)}</td>
            <td>${timeVenueCellHTML}</td>
            <td style="text-align:center;">${statusBadge(statusText)}</td>
          </tr>
        `;
      }).join("")
    : `<tr><td colspan="6" class="muted">ไม่พบคู่แข่งขันของมหาวิทยาลัยที่เลือกในรายการนี้</td></tr>`;

  return `
    <div style="margin-top:16px;overflow-x:auto;">
      <table class="grid-table" style="min-width:780px;">
        <thead>
          <tr>
            <th>รอบ</th>
            <th>ทีม A</th>
            <th style="text-align:center;">สกอร์ </th>
            <th>ทีม B</th>
            <th>เวลา / สนาม</th>
            <th style="text-align:center;">สถานะ</th>
          </tr>
        </thead>
        <tbody>${bodyHTML}</tbody>
      </table>
    </div>
  `;
}

const INITIAL_TEAM_LOGOS = { ...TEAM_LOGOS };
const INITIAL_BRACKET_PROGRAMS = JSON.parse(JSON.stringify(PDF_BRACKET_PROGRAMS));

function loadCustomState() {
  try {
    const savedTeams = JSON.parse(localStorage.getItem("vr9_custom_teams_v1") || "null");
    if (savedTeams && typeof savedTeams === "object") {
      Object.keys(TEAM_LOGOS).forEach(k => delete TEAM_LOGOS[k]);
      Object.entries(savedTeams).forEach(([teamName, logoPath]) => {
        if (!teamName) return;
        TEAM_LOGOS[teamName] = logoPath || resolveTeamLogoSrc(teamName);
      });
      medalsData = Object.keys(TEAM_LOGOS).map(team => {
        const existing = medalsData.find(m => m.Team === team);
        return existing || { Team: team, Gold: 0, Silver: 0, Bronze: 0, Total: 0 };
      });
    }

    const savedSeeds = JSON.parse(localStorage.getItem("vr9_custom_seeds_v1") || "null");
    if (savedSeeds && typeof savedSeeds === "object") {
      PDF_BRACKET_PROGRAMS.forEach(prog => {
        if (Array.isArray(savedSeeds[prog.id]) && savedSeeds[prog.id].length === 9) {
          prog.seeds = savedSeeds[prog.id].map((teamName, idx) => ({ seed: idx + 1, team: teamName }));
        }
      });
    }
  } catch (e) {}
}

function saveCustomTeamsToStorage() {
  localStorage.setItem("vr9_custom_teams_v1", JSON.stringify(TEAM_LOGOS));
}

function saveCustomSeedsToStorage() {
  const map = {};
  PDF_BRACKET_PROGRAMS.forEach(prog => { map[prog.id] = prog.seeds.map(s => s.team); });
  localStorage.setItem("vr9_custom_seeds_v1", JSON.stringify(map));
}

function syncAllUniversityNameReferences(oldName, newName) {
  if (!oldName || !newName || oldName === newName) return;
  const oldNorm = String(oldName).replace(/\s*ในพระบรมราชูปถัมภ์/g, "").trim();
  const matchesOld = (val) => val && (val === oldName || String(val).replace(/\s*ในพระบรมราชูปถัมภ์/g, "").trim() === oldNorm);

  const logoVal = resolveTeamLogoSrc(oldName) || resolveTeamLogoSrc(newName) || "";
  const rebuiltLogos = {};
  Object.entries(TEAM_LOGOS).forEach(([k, v]) => {
    if (matchesOld(k)) rebuiltLogos[newName] = v || logoVal;
    else if (!Object.prototype.hasOwnProperty.call(rebuiltLogos, k)) rebuiltLogos[k] = v;
  });
  if (!Object.prototype.hasOwnProperty.call(rebuiltLogos, newName) && logoVal) rebuiltLogos[newName] = logoVal;

  Object.keys(TEAM_LOGOS).forEach(k => delete TEAM_LOGOS[k]);
  Object.assign(TEAM_LOGOS, rebuiltLogos);

  medalsData = medalsData.map(m => matchesOld(m.Team) ? { ...m, Team: newName } : m);
  PDF_BRACKET_PROGRAMS.forEach(prog => {
    prog.seeds = prog.seeds.map(s => ({ ...s, team: matchesOld(s.team) ? newName : s.team }));
  });
  CULTURAL_PERFORMANCES.forEach(c => { if (matchesOld(c.team)) c.team = newName; });
  culturalAwards = culturalAwards.map(a => matchesOld(a.team) ? { ...a, team: newName } : a);

  const teamFilterEl = document.getElementById("teamFilter");
  if (teamFilterEl && teamFilterEl.value === oldName) teamFilterEl.dataset.pendingValue = newName;

  saveCustomTeamsToStorage();
  saveCustomSeedsToStorage();
  saveLocal();
  saveCulturalAwards();
}

function populateAdminManageControls() {
  const panel = document.getElementById("adminManagePanel");
  if (!panel) return;
  const shouldShow = Boolean(isAdmin && isAdminManageOpen);
  panel.style.display = shouldShow ? "block" : "none";
  if (!shouldShow) return;

  const oldSel = document.getElementById("renameOldTeamSelect");
  if (oldSel) {
    const prev = oldSel.value;
    const teams = Object.keys(TEAM_LOGOS);
    oldSel.innerHTML = teams.map(t => `<option value="${t.replace(/"/g, "&quot;")}">${t}</option>`).join("");
    if (teams.includes(prev)) oldSel.value = prev;
    onRenameOldTeamChange();
  }

  const progSel = document.getElementById("editBracketProgramSelect");
  if (progSel) {
    const prevProg = progSel.value;
    progSel.innerHTML = PDF_BRACKET_PROGRAMS.map(p => `<option value="${p.id}">${p.sport} — ${p.title}</option>`).join("");
    if (PDF_BRACKET_PROGRAMS.some(p => p.id === prevProg)) progSel.value = prevProg;
    renderBracketSeedEditor();
  }
}

function onRenameOldTeamChange() {
  const oldSel = document.getElementById("renameOldTeamSelect");
  const newInp = document.getElementById("renameNewTeamInput");
  if (!oldSel || !newInp) return;
  newInp.value = oldSel.value || "";
}

function applyRenameUniversity() {
  const oldSel = document.getElementById("renameOldTeamSelect");
  const newInp = document.getElementById("renameNewTeamInput");
  const fb = document.getElementById("renameTeamFeedback");
  if (!oldSel || !newInp) return;

  const oldName = oldSel.value;
  const newName = newInp.value.trim();
  if (!oldName || !newName) {
    if (fb) fb.textContent = "กรุณาระบุชื่อมหาวิทยาลัยใหม่";
    return;
  }
  if (oldName === newName) {
    if (fb) fb.textContent = "ชื่อใหม่เหมือนชื่อเดิม";
    return;
  }

  syncAllUniversityNameReferences(oldName, newName);
  populateFilters();
  const teamFilterEl = document.getElementById("teamFilter");
  if (teamFilterEl && teamFilterEl.dataset.pendingValue) {
    teamFilterEl.value = teamFilterEl.dataset.pendingValue;
    delete teamFilterEl.dataset.pendingValue;
  }
  renderAll();
  if (fb) fb.textContent = `อัปเดต "${oldName}" เป็น "${newName}" เรียบร้อยแล้ว`;
}

function resetUniversityNames() {
  localStorage.removeItem("vr9_custom_teams_v1");
  localStorage.removeItem("vr9_custom_seeds_v1");
  location.reload();
}

function renderBracketSeedEditor() {
  const progSel = document.getElementById("editBracketProgramSelect");
  const listEl = document.getElementById("bracketSeedEditorList");
  if (!progSel || !listEl) return;

  const prog = PDF_BRACKET_PROGRAMS.find(p => p.id === progSel.value) || PDF_BRACKET_PROGRAMS[0];
  if (!prog) return;

  const allTeams = Object.keys(TEAM_LOGOS);
  const slotHints = [
    "วางสายที่ 1 (รอพบผู้ชนะคู่ที่ 1)", "สายที่ 2 (คู่ที่ 1 ฝั่ง A)", "สายที่ 3 (คู่ที่ 1 ฝั่ง B)",
    "สายที่ 4 (คู่ที่ 2 ฝั่ง A)", "สายที่ 5 (คู่ที่ 2 ฝั่ง B)", "สายที่ 6 (คู่ที่ 3 ฝั่ง A)",
    "สายที่ 7 (คู่ที่ 3 ฝั่ง B)", "สายที่ 8 (คู่ที่ 4 ฝั่ง A)", "สายที่ 9 (คู่ที่ 4 ฝั่ง B)"
  ];

  listEl.innerHTML = prog.seeds.map((s, idx) => {
    const opts = allTeams.map(t =>
      `<option value="${t.replace(/"/g, "&quot;")}" ${s.team === t ? "selected" : ""}>${t}</option>`
    ).join("");
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:6px 8px;">
        <div style="font-size:0.78rem;line-height:1.25;min-width:118px;">
          <strong>#${idx + 1}</strong><br>
          <span class="muted">${slotHints[idx] || ""}</span>
        </div>
        <select id="seed-slot-${prog.id}-${idx}" class="inline-select" style="flex:1;min-width:0;">${opts}</select>
      </div>
    `;
  }).join("");
}

function saveBracketSeedEditor() {
  const progSel = document.getElementById("editBracketProgramSelect");
  const fb = document.getElementById("bracketSeedFeedback");
  if (!progSel) return;
  const prog = PDF_BRACKET_PROGRAMS.find(p => p.id === progSel.value);
  if (!prog) return;

  const updated = [];
  for (let i = 0; i < 9; i++) {
    const sel = document.getElementById(`seed-slot-${prog.id}-${i}`);
    updated.push({ seed: i + 1, team: sel ? sel.value : prog.seeds[i].team });
  }
  prog.seeds = updated;
  saveCustomSeedsToStorage();
  renderAll();
  if (fb) fb.textContent = `บันทึกคู่พบกันและลำดับสายของ "${prog.title}" แล้ว`;
}

function resetCurrentBracketSeeds() {
  const progSel = document.getElementById("editBracketProgramSelect");
  const fb = document.getElementById("bracketSeedFeedback");
  if (!progSel) return;
  const initProg = INITIAL_BRACKET_PROGRAMS.find(p => p.id === progSel.value);
  const curProg = PDF_BRACKET_PROGRAMS.find(p => p.id === progSel.value);
  if (!initProg || !curProg) return;

  curProg.seeds = JSON.parse(JSON.stringify(initProg.seeds));
  saveCustomSeedsToStorage();
  renderBracketSeedEditor();
  renderAll();
  if (fb) fb.textContent = `คืนค่าลำดับสายเดิมของ "${curProg.title}" แล้ว`;
}

const BASE_SPORTS = [
  "ฟุตบอล", "อีสปอร์ต", "แชร์บอล", "บาสเกตบอล",
  "แบดมินตัน", "เปตอง", "กรีฑา", "วอลเลย์บอลหญิง"
];

function getAllSportsList() {
  const fromPrograms = PDF_BRACKET_PROGRAMS.map(p => p.sport).filter(Boolean);
  const fromMatches = matchesData.map(m => m.Sport).filter(Boolean);
  return [...new Set([...BASE_SPORTS, ...fromPrograms, ...fromMatches])];
}

function syncSportDropdowns() {
  const allSports = getAllSportsList();
  const sMain = document.getElementById("sportFilter");
  const sBr = document.getElementById("bracketSportFilter");
  [sMain, sBr].forEach(sel => {
    if (!sel) return;
    const cur = sel.value;
    sel.innerHTML = `<option value="ALL">ทุกชนิดกีฬา (ทั้งหมด)</option>` +
      allSports.map(sp => {
        const label = sp === "อีสปอร์ต" ? "อีสปอร์ต (ROV)" : sp;
        return `<option value="${sp.replace(/"/g, "&quot;")}">${label}</option>`;
      }).join("");
    if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
  });

  const homeSportStatNum = document.querySelectorAll(".home-stat-num")[1];
  if (homeSportStatNum) homeSportStatNum.textContent = String(allSports.length);
}

function loadCustomSportsState() {
  try {
    const savedCustomPrograms = JSON.parse(localStorage.getItem("vr9_custom_sports_programs_v1") || "[]");
    if (Array.isArray(savedCustomPrograms)) {
      savedCustomPrograms.forEach(cp => {
        if (!cp || !cp.id || !cp.sport) return;
        if (!PDF_BRACKET_PROGRAMS.some(p => p.id === cp.id)) {
          PDF_BRACKET_PROGRAMS.push({
            id: cp.id,
            sport: cp.sport,
            category: cp.category || cp.sport,
            title: cp.title || cp.category || cp.sport,
            seeds: Array.isArray(cp.seeds) && cp.seeds.length === 9
              ? cp.seeds
              : Object.keys(TEAM_LOGOS).map((team, idx) => ({ seed: idx + 1, team }))
          });
        }
      });
    }
  } catch (e) {}
}

function saveCustomSportsPrograms() {
  const baseIds = new Set(INITIAL_BRACKET_PROGRAMS.map(p => p.id));
  const customOnly = PDF_BRACKET_PROGRAMS.filter(p => !baseIds.has(p.id));
  localStorage.setItem("vr9_custom_sports_programs_v1", JSON.stringify(customOnly));
}

function addCustomSportProgram() {
  const sportInp = document.getElementById("newSportNameInput");
  const catInp = document.getElementById("newSportCategoryInput");
  const venueInp = document.getElementById("newSportVenueInput");
  const fb = document.getElementById("addSportFeedback");

  const sportName = (sportInp ? sportInp.value : "").trim();
  const catName = (catInp ? catInp.value : "").trim() || sportName;
  const venueName = (venueInp ? venueInp.value : "").trim();

  if (!sportName) {
    if (fb) fb.textContent = "กรุณาระบุชื่อชนิดกีฬาก่อนครับ";
    return;
  }

  const teams = Object.keys(TEAM_LOGOS);
  const progId = "custom-" + sportName.toLowerCase().replace(/[^a-z0-9ก-๙]+/gi, "-") + "-" + Date.now();
  PDF_BRACKET_PROGRAMS.push({
    id: progId,
    sport: sportName,
    category: catName,
    title: catName,
    seeds: teams.map((team, idx) => ({ seed: idx + 1, team }))
  });
  saveCustomSportsPrograms();
  saveCustomSeedsToStorage();

  if (venueName) {
    const venues = JSON.parse(localStorage.getItem("vr9_custom_sport_venues_v1") || "{}");
    venues[sportName] = [venueName, venueName];
    localStorage.setItem("vr9_custom_sport_venues_v1", JSON.stringify(venues));
  }

  if (sportInp) sportInp.value = "";
  if (catInp) catInp.value = "";
  if (venueInp) venueInp.value = "";

  syncSportDropdowns();
  populateFilters();
  renderAll();

  const progSel = document.getElementById("editBracketProgramSelect");
  if (progSel) {
    progSel.value = progId;
    renderBracketSeedEditor();
  }
  if (fb) fb.textContent = `เพิ่มกีฬา "${sportName}" (${catName}) และสร้างผังสายเรียบร้อยแล้ว`;
}

function resetCustomSports() {
  localStorage.removeItem("vr9_custom_sports_programs_v1");
  localStorage.removeItem("vr9_custom_sport_venues_v1");
  location.reload();
}

loadCustomSportsState();
loadCustomState();
syncSportDropdowns();
populateFilters();
renderAll();
loadAllData();
setInterval(() => loadAllData(true), 15000);

(function initMascotExtraDepth() {
  function ensureDepthLayers() {
    const img = document.getElementById("mascotPhoto");
    if (!img) return null;
    const container = img.closest(".floating-mascot");
    if (!container) return null;

    let stage = container.querySelector(".mascot-stage");
    if (!stage) {
      stage = document.createElement("div");
      stage.className = "mascot-stage";
      const fallback = document.getElementById("mascotFallback");
      container.insertBefore(stage, img);
      stage.appendChild(img);
      if (fallback) stage.appendChild(fallback);
    }

    if (!stage.querySelector(".mascot-spark.s1")) {
      const sp1 = document.createElement("span");
      sp1.className = "mascot-spark s1";
      stage.appendChild(sp1);
    }
    if (!stage.querySelector(".mascot-spark.s2")) {
      const sp2 = document.createElement("span");
      sp2.className = "mascot-spark s2";
      stage.appendChild(sp2);
    }

    const tag = container.querySelector(".mascot-sport-tag");
    let pedestal = container.querySelector(".mascot-pedestal");
    if (!pedestal) {
      pedestal = document.createElement("div");
      pedestal.className = "mascot-pedestal";
      if (tag) container.insertBefore(pedestal, tag);
      else container.appendChild(pedestal);
    }
    return container;
  }

  const origUpdate = typeof updateMascotBySport === "function" ? updateMascotBySport : null;
  if (origUpdate) {
    window.updateMascotBySport = function () {
      ensureDepthLayers();
      origUpdate();
    };
  }

  let rafId = null;
  document.addEventListener("mousemove", function (e) {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (rafId) return;
    rafId = requestAnimationFrame(function () {
      rafId = null;
      const container = ensureDepthLayers();
      if (!container) return;
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      container.style.setProperty("--tilt-y", (nx * 6).toFixed(2) + "deg");
      container.style.setProperty("--tilt-x", (-ny * 5).toFixed(2) + "deg");
      container.style.setProperty("--shift-x", (nx * -4).toFixed(1) + "px");
      container.style.setProperty("--shift-y", (ny * -3).toFixed(1) + "px");
    });
  });

  setTimeout(function () {
    ensureDepthLayers();
    if (typeof updateMascotBySport === "function") updateMascotBySport();
  }, 180);
})();

// ส่งเหรียญอัตโนมัติ: ในโหมดแอดมิน ถ้าเหรียญเปลี่ยนจะส่งขึ้น Sheet เอง
let lastSentMedals = "";
setInterval(() => {
  if (!isAdmin || pendingSaves > 0) return;
  const rows = getComputedMedalsData();
  if (!rows.some(r => r.Total > 0)) return;
  const snapshot = JSON.stringify(rows);
  if (snapshot === lastSentMedals) return;
  lastSentMedals = snapshot;
  syncToGoogleSheet({ sheet: "medals", rows, mode: "replace" });
}, 3000);

// ป้ายเวอร์ชัน ใช้ตรวจว่าเว็บโหลดไฟล์ใหม่แล้ว
document.body.insertAdjacentHTML("beforeend",
  '<div style="position:fixed;right:6px;bottom:4px;font-size:11px;opacity:.6;">v12</div>');


// ==========================================
// กรีฑา: รอบแรก 2 สาย (5 ทีม / 4 ทีม) → ที่ 1-3 เข้ารอบชิง (6 ทีม) → ผู้ชนะ
// ==========================================
const ATH_FIELDS = ["Event_ID", "Category", "Round", "Date_Time", "Rank_1_Gold", "Rank_2_Silver", "Rank_3_Bronze", "Status", "Detail"];
const ATH_HEAT_SIZES = [5, 4];
const ATH_HEAT_NAMES = ["รอบแรก สาย A", "รอบแรก สาย B"];

function athEsc(t) {
  return String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function athShort(name) {
  return String(name || "").replace("มหาวิทยาลัยราชภัฏ", "ม.ราชภัฏ").replace("มหาวิทยาลัย", "ม.").replace(/\s*ในพระบรมราชูปถัมภ์/g, "");
}
function athNewEvent(name) {
  return {
    id: "ath-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
    name,
    heats: ATH_HEAT_SIZES.map(n => ({ teams: Array(n).fill(""), adv: ["", "", ""] })),
    final: Array(6).fill(""),
    winner: ""
  };
}
function athEnsure(ev) {
  if (!Array.isArray(ev.final)) ev.final = [];
  while (ev.final.length < 6) ev.final.push("");
  ev.final.length = 6;
}
function athFinalists(ev) {
  return ev.heats.flatMap(h => h.adv.filter(Boolean));
}
function athCleanEvent(ev) {
  ev.heats.forEach(h => {
    h.adv = h.adv.map(t => (t && h.teams.includes(t) ? t : ""));
    // ห้ามเลือกทีมเดียวกันซ้ำในลำดับที่ผ่านเข้ารอบ
    h.adv = h.adv.map((t, i) => (t && h.adv.indexOf(t) !== i ? "" : t));
  });
  athEnsure(ev);
  const fin = athFinalists(ev);
  ev.final = ev.final.map((t, i) => (t && fin.includes(t) && ev.final.indexOf(t) === i ? t : ""));
  if (ev.winner && !fin.includes(ev.winner)) ev.winner = "";
}
function athEventToRow(ev) {
  return {
    Event_ID: ev.id,
    Category: ev.name,
    Round: "รอบชิงชนะเลิศ",
    Date_Time: "",
    Rank_1_Gold: ev.winner || "",
    Rank_2_Silver: "",
    Rank_3_Bronze: "",
    Status: ev.winner ? "จบการแข่งขัน" : "รอแข่ง",
    Detail: JSON.stringify(ev)
  };
}
function athNormalizeRow(r) {
  const o = {};
  ATH_FIELDS.forEach(f => { o[f] = String(r[f] ?? ""); });
  return o;
}
function rebuildAthleticsData() {
  athleticsData = athleticsManualRows.concat(athleticsEvents.map(athEventToRow));
}
function saveAthleticsEvents() {
  athleticsEvents.forEach(athCleanEvent);
  localStorage.setItem("vr9_athletics_events_v1", JSON.stringify(athleticsEvents));
  rebuildAthleticsData();
  updateCategoryDropdown();
  syncToGoogleSheet({ sheet: "athletics", rows: athleticsData.map(athNormalizeRow) });
  renderAll();
}
rebuildAthleticsData();

function ensureAthleticsEventsSection() {
  let el = document.getElementById("athleticsEventsSection");
  if (!el) {
    el = document.createElement("section");
    el.id = "athleticsEventsSection";
    el.className = "card";
    el.style.display = "none";
    const ref = document.getElementById("athleticsSection");
    ref.parentNode.insertBefore(el, ref);
    const st = document.createElement("style");
    st.textContent = `
      .ath-event{border:1px solid var(--border-color);border-radius:14px;padding:16px;margin-top:16px;background:#fff;box-shadow:0 2px 10px rgba(15,23,42,.04)}
      .ath-event-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;padding-bottom:10px;border-bottom:2px solid var(--green-soft)}
      .ath-event-head strong{font-size:1.05rem;color:var(--green-dark)}
      .ath-scroll{overflow-x:auto;padding-bottom:8px}
      .ath-flow{display:flex;gap:36px;align-items:center;min-width:max-content;padding:4px 2px}
      .ath-stage{display:flex;align-items:center}
      .ath-colL{display:flex;flex-direction:column;gap:10px;width:236px}
      .ath-colR{display:flex;flex-direction:column;justify-content:space-around;width:220px}
      .ath-title{margin:0 0 10px;font-weight:700;font-size:.9rem;color:var(--green-dark);display:flex;align-items:center;gap:8px}
      .ath-title::before{content:"";width:5px;height:18px;border-radius:3px;background:var(--green-main)}
      .ath-f .ath-title::before{background:var(--yellow-main)}
      .ath-card img{width:24px;height:24px;object-fit:contain;flex:none}
      .ath-card select{flex:1;min-width:0;height:100%;border:0;background:transparent;font:inherit;font-size:.78rem;font-weight:600;color:var(--text-main);cursor:pointer;outline:none}
      .ath-card .seed-team{flex:1;min-width:0}
      .ath-empty{border-style:dashed;border-left-style:solid;background:#f8fafc;color:var(--text-muted);font-size:.78rem}
      .ath-card.win{background:#fef9c3;border-color:#ca8a04;font-weight:700}
      .ath-card.win .seed-num{background:#fde047}
      .ath-tbl{table-layout:fixed;width:100%}
      .ath-tbl th,.ath-tbl td{white-space:normal;padding:12px 8px;vertical-align:middle;text-align:center}
      .ath-tbl thead th{background:var(--green-main);color:#fff}
      .ath-tbl thead th:first-child{border-top-left-radius:10px}.ath-tbl thead th:last-child{border-top-right-radius:10px}
      .ath-tbl tbody tr:nth-child(even){background:#f8fafc}.ath-tbl tbody tr:hover{background:var(--green-soft)}
      .ath-chip,.ath-medal{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;margin:2px 3px 2px 0;line-height:1.3}
      .ath-chip.ca{background:#dbeafe;color:#1e40af}.ath-chip.cb{background:#ede9fe;color:#5b21b6}
      .ath-medal{margin:0}
      .ath-medal.mg{background:#fde047;color:#713f12}.ath-medal.ms{background:#e2e8f0;color:#334155}.ath-medal.mb{background:#fed7aa;color:#9a3412}
      .ath-q{margin:3px 0;font-size:12px;text-align:left}.ath-q b{display:inline-block;width:40px;color:var(--text-muted)}
    `;
    document.head.appendChild(st);
  }
  return el;
}

function athAccent(team) {
  const i = Object.keys(TEAM_LOGOS).indexOf(team);
  return i >= 0 ? SEED_ACCENTS[i % SEED_ACCENTS.length] : "#cbd5e1";
}

// การ์ดสไตล์เดียวกับผังเดิม: เลข/อันดับ + โลโก้ + ชื่อ + แถบสีด้านซ้าย
function athCard(team, o = {}) {
  const badge = o.badge !== undefined ? `<span class="seed-num">${o.badge}</span>` : "";
  const cls = "seed-card ath-card" + (team ? "" : " ath-empty") + (o.win ? " win" : "");
  const style = `--seed-accent:${team ? athAccent(team) : "#cbd5e1"};`;
  if (o.select) {
    const opts = `<option value="">${o.placeholder || "เลือกสถาบัน"}</option>` +
      o.select.map(t => `<option value="${athEsc(t)}" ${t === team ? "selected" : ""}>${athEsc(athShort(t))}</option>`).join("");
    return `<div class="${cls}" style="${style}">${badge}${team ? logoHTML(team) : ""}<select onchange="${o.onchange}">${opts}</select></div>`;
  }
  if (!team) return `<div class="${cls}" style="${style}">${badge}<span>${o.placeholder || "-"}</span></div>`;
  return `<div class="${cls}" style="${style}">${badge}<div class="seed-team">${logoHTML(team)}<span>${athEsc(team.replace(/\s*ในพระบรมราชูปถัมภ์/g, ""))}</span></div></div>`;
}

// เส้นเชื่อมสีเขียวแบบผังเดิม: n การ์ดซ้าย → เส้นรวม → k การ์ดขวา
function athConnector(n, k, T) {
  const rowH = 46, gap = 10, W = 78;
  const ys = Array.from({ length: n }, (_, i) => i * (rowH + gap) + rowH / 2);
  const mid = T / 2;
  const outs = Array.from({ length: k }, (_, i) => (T * (2 * i + 1)) / (2 * k));
  let d = "";
  ys.forEach(y => { d += `M0 ${y}H26 `; });
  d += `M26 ${ys[0]}V${ys[n - 1]} M26 ${mid}H${k === 1 ? W : 48} `;
  if (k > 1) {
    d += `M48 ${outs[0]}V${outs[k - 1]} `;
    outs.forEach(y => { d += `M48 ${y}H${W} `; });
  }
  return `<svg width="${W}" height="${T}" viewBox="0 0 ${W} ${T}" style="flex:none"><path d="${d}" fill="none" stroke="#2f7d55" stroke-width="2" stroke-linejoin="round"/></svg>`;
}

function athHeatHtml(ev, hi) {
  const h = ev.heats[hi], n = ATH_HEAT_SIZES[hi];
  const T = n * 46 + (n - 1) * 10;
  const teams = Object.keys(TEAM_LOGOS);
  const left = h.teams.map((t, i) => athCard(t, isAdmin
    ? { badge: i + 1, select: teams, onchange: `athSetTeam('${ev.id}',${hi},${i},this.value)` }
    : { badge: i + 1, placeholder: "ยังไม่จับสลาก" })).join("");
  const chosen = h.teams.filter(Boolean);
  const right = h.adv.map((t, i) => athCard(t, isAdmin
    ? { badge: i + 1, select: chosen, placeholder: "ที่ " + (i + 1) + " ผ่านเข้ารอบ", onchange: `athSetAdv('${ev.id}',${hi},${i},this.value)` }
    : { badge: i + 1, placeholder: "ที่ " + (i + 1) + " ผ่านเข้ารอบ" })).join("");
  return `<div>
    <p class="ath-title">${ATH_HEAT_NAMES[hi]} (${n} สถาบัน)</p>
    <div class="ath-stage">
      <div class="ath-colL" style="height:${T}px">${left}</div>
      ${athConnector(n, 3, T)}
      <div class="ath-colR" style="height:${T}px">${right}</div>
    </div>
  </div>`;
}

function athFinalHtml(ev) {
  athEnsure(ev);
  const T = 6 * 46 + 5 * 10;
  const fin = athFinalists(ev);
  const left = ev.final.map((t, i) => athCard(t, isAdmin
    ? { badge: i + 1, select: fin, onchange: `athSetFinal('${ev.id}',${i},this.value)` }
    : { badge: i + 1, placeholder: "ยังไม่จับสลาก" })).join("");
  const winner = athCard(ev.winner, isAdmin
    ? { badge: "🏆", win: !!ev.winner, select: fin, placeholder: "ผู้ชนะ (เหรียญทอง)", onchange: `athSetWinner('${ev.id}',this.value)` }
    : { badge: "🏆", win: !!ev.winner, placeholder: "ผู้ชนะ" });
  return `<div class="ath-f">
    <p class="ath-title">รอบชิงชนะเลิศ (6 สถาบัน · ลู่ 1-6)</p>
    <div class="ath-stage">
      <div class="ath-colL" style="height:${T}px">${left}</div>
      ${athConnector(6, 1, T)}
      <div class="ath-colR" style="height:${T}px;justify-content:center">${winner}</div>
    </div>
  </div>`;
}

function renderAthleticsEvents() {
  const el = ensureAthleticsEventsSection();
  const cat = document.getElementById("categoryFilter").value;
  const list = athleticsEvents.filter(ev => cat === "ALL" || ev.name === cat);
  const adder = isAdmin ? `
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
      <input id="athNewName" type="text" placeholder="ชื่อรายการ เช่น วิ่ง 100 เมตร ชาย" style="flex:1;min-width:200px;padding:8px 10px;border:1px solid var(--border-color);border-radius:8px;font:inherit">
      <button class="btn btn-primary" onclick="athAddEvent()">+ เพิ่มรายการกรีฑา</button>
    </div>` : "";
  el.innerHTML = `
    <div class="section-head"><div>
      <h3>ผังการแข่งขันกรีฑา</h3>
      <p class="muted">รอบแรก 2 สาย อันดับ 1-3 ของแต่ละสายเข้ารอบชิง ผู้ชนะรอบชิงได้เหรียญทอง</p>
    </div></div>${adder}
    ${list.map(ev => `
      <div class="ath-event">
        <div class="ath-event-head">
          <strong>${athEsc(ev.name)}</strong>
          ${isAdmin ? `<button class="btn btn-light" onclick="athDeleteEvent('${ev.id}')">ลบรายการ</button>` : ""}
        </div>
        <div class="ath-scroll"><div class="ath-flow">
          <div style="display:flex;flex-direction:column;gap:26px">${athHeatHtml(ev, 0)}${athHeatHtml(ev, 1)}</div>
          ${athFinalHtml(ev)}
        </div></div>
      </div>`).join("") || `<p class="muted" style="margin-top:12px">ยังไม่มีรายการกรีฑา${isAdmin ? " กรอกชื่อรายการด้านบนแล้วกดเพิ่ม" : ""}</p>`}`;
}

function athFind(id) { return athleticsEvents.find(e => e.id === id); }
function athAddEvent() {
  const input = document.getElementById("athNewName");
  const name = (input && input.value || "").trim();
  if (!name) { alert("กรุณากรอกชื่อรายการ"); return; }
  athleticsEvents.push(athNewEvent(name));
  saveAthleticsEvents();
}
function athDeleteEvent(id) {
  const ev = athFind(id);
  if (!ev || !confirm("ลบรายการ " + ev.name + " ?")) return;
  athleticsEvents = athleticsEvents.filter(e => e.id !== id);
  saveAthleticsEvents();
}
function athSetTeam(id, hi, i, val) {
  const ev = athFind(id); if (!ev) return;
  if (val && ev.heats[hi].teams.some((t, j) => j !== i && t === val)) { alert("เลือกสถาบันซ้ำในสายเดียวกัน"); renderAthleticsEvents(); return; }
  ev.heats[hi].teams[i] = val;
  saveAthleticsEvents();
}
function athSetAdv(id, hi, i, val) {
  const ev = athFind(id); if (!ev) return;
  if (val && ev.heats[hi].adv.some((t, j) => j !== i && t === val)) { alert("เลือกสถาบันซ้ำในลำดับที่ผ่านเข้ารอบ"); renderAthleticsEvents(); return; }
  ev.heats[hi].adv[i] = val;
  saveAthleticsEvents();
}
function athSetFinal(id, i, val) {
  const ev = athFind(id); if (!ev) return;
  athEnsure(ev);
  if (val && ev.final.some((t, j) => j !== i && t === val)) { alert("เลือกสถาบันซ้ำในรอบชิง"); renderAthleticsEvents(); return; }
  ev.final[i] = val;
  saveAthleticsEvents();
}
function athSetWinner(id, val) {
  const ev = athFind(id); if (!ev) return;
  ev.winner = val;
  saveAthleticsEvents();
}
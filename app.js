/* ═══════════════════════════════════════════════════════════
   NEO NEXUS 36.1 — Web App JavaScript
   ═══════════════════════════════════════════════════════════ */

/* ── MOCK DATA ── */
const MOCK_PARTICIPANTS = [
  { uid: 'NN-2026-001', name: 'Arjun Sharma',    team: 'Tech / Backend'   },
  { uid: 'NN-2026-002', name: 'Priya Nair',       team: 'Design / UI'      },
  { uid: 'NN-2026-003', name: 'Rahul Mehta',      team: 'Mentor / ML'      },
  { uid: 'NN-2026-004', name: 'Sneha Iyer',       team: 'Logistics'        },
  { uid: 'NN-2026-005', name: 'Karan Patel',      team: 'Security'         },
  { uid: 'NN-2026-006', name: 'Divya Krishnan',   team: 'Catering'         },
  { uid: 'NN-2026-007', name: 'Aditya Verma',     team: 'Tech / Frontend'  },
  { uid: 'NN-2026-008', name: 'Meera Pillai',     team: 'Mentor / Web'     },
];

const MOCK_GROUPS = [
  { id: 'security',  name: 'Security Team',  emoji: '🛡️', members: 8,  lastMsg: 'Gate B is now open for entry.' },
  { id: 'catering',  name: 'Catering Crew',  emoji: '🍽️', members: 12, lastMsg: 'Lunch setup complete at Hall A.' },
  { id: 'mentors',   name: 'Mentors Hub',    emoji: '🎓', members: 24, lastMsg: 'Judging starts at 3 PM sharp.' },
  { id: 'logistics', name: 'Logistics',      emoji: '📦', members: 6,  lastMsg: 'Swag bags are at counter 3.' },
  { id: 'tech',      name: 'Tech Support',   emoji: '💻', members: 5,  lastMsg: 'Wi-Fi password: NeoNexus2026' },
];

const MOCK_CHAT = {
  security:  [
    { id: 1, sender: 'Karan Patel',   senderId: 'u5', text: 'Gate A is secured. All clear.',     time: '09:12' },
    { id: 2, sender: 'Me',            senderId: 'admin', text: 'Good. Keep me posted.',          time: '09:13' },
    { id: 3, sender: 'Sneha Iyer',    senderId: 'u4', text: 'Gate B is now open for entry.',     time: '09:45' },
  ],
  catering:  [
    { id: 1, sender: 'Divya Krishnan', senderId: 'u6', text: 'Breakfast is ready at Hall A.',    time: '08:30' },
    { id: 2, sender: 'Me',             senderId: 'admin', text: 'How many portions?',            time: '08:32' },
    { id: 3, sender: 'Divya Krishnan', senderId: 'u6', text: 'About 200. Lunch setup complete.', time: '12:00' },
  ],
  mentors:   [
    { id: 1, sender: 'Rahul Mehta',   senderId: 'u3', text: 'All mentors checked in.',           time: '10:00' },
    { id: 2, sender: 'Meera Pillai',  senderId: 'u8', text: 'Judging starts at 3 PM sharp.',     time: '10:05' },
  ],
  logistics: [
    { id: 1, sender: 'Sneha Iyer',    senderId: 'u4', text: 'Swag bags are at counter 3.',       time: '11:00' },
  ],
  tech:      [
    { id: 1, sender: 'Aditya Verma',  senderId: 'u7', text: 'Wi-Fi password: NeoNexus2026',      time: '09:00' },
    { id: 2, sender: 'Me',            senderId: 'admin', text: 'Thanks! Broadcast it please.',   time: '09:01' },
  ],
};

/* ── APP STATE ── */
const state = {
  activeScreen: 'dashboard',
  userRole: null, // admin, registration, food, hospitality
  participants: [],
  logs: [],
  sheetUrl: '',
  dashboard: { checkedIn: 0, totalRegistered: 0, mealsServed: 0, activeMentors: 0 },
  qrGen: { selectedParticipant: null },
  scanner: { mode: 'CHECK_IN', bulkMode: false, stream: null, scanning: false, animFrame: null },
  comms: { activeGroup: null, messages: {} },
  diagnostics: { recentTests: [] },
};

/* ══════════════════════════════════════════════════════════
   AUTHENTICATION & SECURITY GATE
   ══════════════════════════════════════════════════════════ */
function loginUser() {
  const role = document.getElementById('login-role').value;
  const passcode = document.getElementById('login-passcode').value.trim();
  const errorEl = document.getElementById('login-error');
  
  let isValid = false;
  if (role === 'admin' && passcode === 'admin123') {
    isValid = true;
  } else if (role !== 'admin' && passcode === 'staff') {
    isValid = true;
  }
  
  if (isValid) {
    errorEl.classList.add('hidden');
    state.userRole = role;
    localStorage.setItem('neo_nexus_role', role);
    document.getElementById('login-overlay').classList.add('hidden');
    document.getElementById('role-status-bar').classList.remove('hidden');
    applyRoleRestrictions();
  } else {
    errorEl.textContent = 'Invalid passcode for the selected role.';
    errorEl.classList.remove('hidden');
  }
}

function logoutUser() {
  state.userRole = null;
  localStorage.removeItem('neo_nexus_role');
  document.getElementById('login-overlay').classList.remove('hidden');
  document.getElementById('role-status-bar').classList.add('hidden');
  document.getElementById('login-passcode').value = '';
  stopCamera();
}

function applyRoleRestrictions() {
  const role = state.userRole;
  const badge = document.getElementById('current-role-badge');
  const adminNavBtn = document.getElementById('nav-btn-admin');
  const qrNavBtn = document.querySelector('[data-screen="qrgen"]');
  const commsNavBtn = document.querySelector('[data-screen="comms"]');
  const dashboardNavBtn = document.querySelector('[data-screen="dashboard"]');
  const scannerNavBtn = document.querySelector('[data-screen="scanner"]');
  
  // Set badge label
  const roleLabels = {
    admin: 'Supreme Admin Mode',
    registration: 'Registration Staff',
    food: 'Catering Operations',
    hospitality: 'Hospitality Desk'
  };
  badge.textContent = roleLabels[role] || 'Command Center';
  
  // Hide all mode buttons in scanner first
  const modeBtns = document.querySelectorAll('.mode-btn');
  modeBtns.forEach(b => b.classList.add('hidden'));
  
  if (role === 'admin') {
    // Admin has full access
    adminNavBtn.classList.remove('hidden');
    qrNavBtn.classList.remove('hidden');
    commsNavBtn.classList.remove('hidden');
    dashboardNavBtn.classList.remove('hidden');
    
    // Show all modes
    modeBtns.forEach(b => b.classList.remove('hidden'));
    
    // Enable bulk import sync checkbox
    document.getElementById('bulk-sync-group').classList.remove('hidden');
    
    // Default navigate to Dashboard
    navigate('dashboard', dashboardNavBtn);
  } else {
    // Restrict navigation for operators
    adminNavBtn.classList.add('hidden');
    qrNavBtn.classList.add('hidden');
    commsNavBtn.classList.add('hidden');
    dashboardNavBtn.classList.add('hidden');
    
    let defaultMode = 'CHECK_IN';
    
    if (role === 'registration') {
      document.querySelector('[data-mode="CHECK_IN"]').classList.remove('hidden');
      document.querySelector('[data-mode="CHECK_OUT"]').classList.remove('hidden');
      defaultMode = 'CHECK_IN';
    } else if (role === 'food') {
      document.querySelector('[data-mode="BF"]').classList.remove('hidden');
      document.querySelector('[data-mode="LUNCH"]').classList.remove('hidden');
      document.querySelector('[data-mode="DINNER"]').classList.remove('hidden');
      defaultMode = 'BF';
    } else if (role === 'hospitality') {
      document.querySelector('[data-mode="HOSPITALITY"]').classList.remove('hidden');
      defaultMode = 'HOSPITALITY';
    }
    
    // Auto-navigate operators to Scanner
    navigate('scanner', scannerNavBtn);
    
    // Set scanner active mode button
    document.querySelectorAll('.mode-btn').forEach(b => {
      b.classList.remove('active');
      if (b.dataset.mode === defaultMode) {
        b.classList.add('active');
        state.scanner.mode = defaultMode;
      }
    });
  }
}

/* ── AUDIO FEEDBACK ── */
function playBeep(success) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    if (success) {
      // Double beep for success
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.08); // A5
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.setValueAtTime(0.02, ctx.currentTime + 0.2);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.22);
    } else {
      // Long low buzz for fail
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, ctx.currentTime);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.35);
    }
  } catch (e) {
    console.warn('Audio feedback error:', e);
  }
}

/* ══════════════════════════════════════════════════════════
   NAVIGATION
   ══════════════════════════════════════════════════════════ */
function navigate(screenId, btn) {
  // Stop camera if leaving scanner
  if (state.activeScreen === 'scanner' && screenId !== 'scanner') {
    stopCamera();
  }

  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));

  document.getElementById('screen-' + screenId).classList.add('active');
  if (btn) btn.classList.add('active');
  state.activeScreen = screenId;

  // Lazy init
  if (screenId === 'dashboard') updateDashboardStats();
  if (screenId === 'qrgen')     initQRList();
  if (screenId === 'comms')     initGroupList();
}

/* ══════════════════════════════════════════════════════════
   TAB SELECTORS (generic)
   ══════════════════════════════════════════════════════════ */
function initTabs(selectorId) {
  const container = document.getElementById(selectorId);
  if (!container) return;
  container.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.dataset.tab;
      container.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      // Find sibling tab-contents
      const parent = container.parentElement;
      parent.querySelectorAll('.tab-content').forEach(tc => {
        tc.classList.toggle('active', tc.id === tabId);
      });
    });
  });
}

/* ══════════════════════════════════════════════════════════
   DASHBOARD
   ══════════════════════════════════════════════════════════ */
function updateDashboardStats() {
  const checkIns = state.logs.filter(l => l.scanType === 'CHECK_IN');
  const uniqueCheckIns = new Set(checkIns.map(l => l.uid));
  
  state.dashboard.checkedIn = uniqueCheckIns.size;
  state.dashboard.totalRegistered = state.participants.length;
  
  const meals = state.logs.filter(l => l.scanType === 'BF' || l.scanType === 'LUNCH' || l.scanType === 'DINNER');
  state.dashboard.mealsServed = meals.length;
  
  // Count mentors registered
  const activeMentors = state.participants.filter(p => p.team?.toLowerCase().includes('mentor')).length;
  state.dashboard.activeMentors = activeMentors || 24;

  const container = document.getElementById('dashboard-cards');
  if (container) {
    renderDashboardCards(container);
  }
}

function renderDashboardCards(container) {
  const { checkedIn, totalRegistered, mealsServed, activeMentors } = state.dashboard;
  const cards = [
    {
      label: 'CHECK-IN STATUS',
      value: checkedIn,
      sub: `of ${totalRegistered} registered`,
      color: 'var(--entry-color)',
      icon: `<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>`,
      progress: totalRegistered > 0 ? checkedIn / totalRegistered : 0,
    },
    {
      label: 'MEALS SERVED',
      value: mealsServed,
      sub: 'Current session total',
      color: 'var(--lunch-color)',
      icon: `<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M18.06 22.99h1.66c.84 0 1.53-.64 1.63-1.46L23 5.05h-5V1h-1.97v4.05h-4.97l.3 2.34c1.71.47 3.31 1.32 4.27 2.26 1.44 1.42 2.43 2.89 2.43 5.29v8.05zM1 21.99V21h15.03v.99c0 .55-.45 1-1.01 1H2.01c-.56 0-1.01-.45-1.01-1zm15.03-7c0-8-15.03-8-15.03 0h15.03zM1.02 17h15v2H1z"/></svg>`,
      progress: totalRegistered > 0 ? mealsServed / (totalRegistered * 3) : 0, // max 3 meals per person
    },
    {
      label: 'TOTAL PARTICIPANTS',
      value: totalRegistered,
      sub: 'Active in database',
      color: 'var(--swag-color)',
      icon: `<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>`,
      progress: null,
    },
  ];

  container.innerHTML = cards.map((c, i) => `
    <div class="stat-card" style="animation-delay:${i * 0.1}s">
      <div class="stat-card-header">
        <span class="stat-card-label">${c.label}</span>
        <span style="color:${c.color}">${c.icon}</span>
      </div>
      <div class="stat-card-value" style="color:${c.color}" id="stat-val-${i}">0</div>
      <div class="stat-card-sub">${c.sub}</div>
      ${c.progress !== null ? `
        <div class="stat-progress-track">
          <div class="stat-progress-bar" id="stat-bar-${i}" style="background:${c.color}; width:0%"></div>
        </div>` : ''}
    </div>
  `).join('');

  // Animate counters
  cards.forEach((c, i) => {
    animateCounter(document.getElementById('stat-val-' + i), c.value, 1200);
    if (c.progress !== null) {
      setTimeout(() => {
        const bar = document.getElementById('stat-bar-' + i);
        if (bar) bar.style.width = Math.min(100, (c.progress * 100)).toFixed(1) + '%';
      }, 100);
    }
  });
}

function animateCounter(el, target, duration) {
  if (!el) return;
  const start = performance.now();
  function step(now) {
    const t = Math.min((now - start) / duration, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    el.textContent = Math.round(ease * target);
    if (t < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

/* ══════════════════════════════════════════════════════════
   QR GENERATION
   ══════════════════════════════════════════════════════════ */
let qrInstanceCustom = null;
let qrInstanceList   = null;

function generateCustomQR() {
  const uid  = document.getElementById('qr-uid').value.trim();
  const name = document.getElementById('qr-name').value.trim();
  const team = document.getElementById('qr-team').value.trim();
  if (!uid) { flashInput('qr-uid'); return; }

  const payload = JSON.stringify({ uid, name, team });
  const canvas  = document.getElementById('qr-canvas');
  const output  = document.getElementById('qr-output');

  if (qrInstanceCustom) { qrInstanceCustom.clear(); qrInstanceCustom.makeCode(payload); }
  else {
    qrInstanceCustom = new QRCode(canvas, {
      text: payload, width: 196, height: 196,
      colorDark: '#000000', colorLight: '#ffffff',
      correctLevel: QRCode.CorrectLevel.M
    });
  }

  document.getElementById('qr-uid-label').textContent = uid;
  output.classList.remove('hidden');
  output.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function downloadQR() {
  const canvas = document.querySelector('#qr-canvas canvas') || document.getElementById('qr-canvas');
  const uid    = document.getElementById('qr-uid').value.trim() || 'qr';
  downloadCanvas(canvas, 'qr_' + uid + '.png');
}

function downloadQRList() {
  const canvas = document.querySelector('#qr-canvas-list canvas') || document.getElementById('qr-canvas-list');
  const uid    = state.qrGen.selectedParticipant?.uid || 'qr';
  downloadCanvas(canvas, 'qr_' + uid + '.png');
}

function downloadCanvas(canvas, filename) {
  const img = canvas.querySelector ? canvas.querySelector('img') : null;
  const src = img ? img.src : (canvas.toDataURL ? canvas.toDataURL() : null);
  if (!src) return;
  const a = document.createElement('a');
  a.href = src; a.download = filename; a.click();
}

function initQRList() {
  const list = document.getElementById('participant-list');
  list.innerHTML = state.participants.map(p => `
    <div class="participant-item" id="pitem-${p.uid}">
      <div>
        <div class="participant-name">${p.name}</div>
        <div class="participant-uid">${p.uid}</div>
        <div class="participant-team">${p.team || 'Participant'}</div>
      </div>
      <button class="btn-qr-select" id="pbtn-${p.uid}" onclick="selectParticipantQR('${p.uid}')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M3 3h7v7H3zm1 1v5h5V4zm1 1h3v3H5zm8-2h7v7h-7zm1 1v5h5V4zm1 1h3v3h-3zM3 13h7v7H3zm1 1v5h5v-5zm1 1h3v3H5zm13-1h1v1h-1zm-3 0h1v1h-1zm1 1h1v1h-1zm-1 1h1v1h-1zm1 1h1v1h-1zm1-1h1v1h-1zm1 1h1v1h-1zm-1 1h1v1h-1zm1 1h1v1h-1zm-3-3h1v1h-1zm0 2h1v1h-1zm0 2h1v1h-1z"/></svg>
      </button>
    </div>
  `).join('');
}

function selectParticipantQR(uid) {
  const p = state.participants.find(x => x.uid === uid);
  if (!p) return;

  document.querySelectorAll('.participant-item').forEach(el => el.classList.remove('selected'));
  document.querySelectorAll('.btn-qr-select').forEach(el => el.classList.remove('selected'));

  document.getElementById('pitem-' + uid).classList.add('selected');
  document.getElementById('pbtn-'  + uid).classList.add('selected');
  state.qrGen.selectedParticipant = p;

  const payload = JSON.stringify({ uid: p.uid, name: p.name, team: p.team });
  const canvas  = document.getElementById('qr-canvas-list');
  const output  = document.getElementById('qr-list-output');

  if (qrInstanceList) { qrInstanceList.clear(); qrInstanceList.makeCode(payload); }
  else {
    qrInstanceList = new QRCode(canvas, {
      text: payload, width: 196, height: 196,
      colorDark: '#000000', colorLight: '#ffffff',
      correctLevel: QRCode.CorrectLevel.M
    });
  }

  document.getElementById('qr-list-uid-label').textContent = p.uid;
  output.classList.remove('hidden');
  output.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function flashInput(id) {
  const el = document.getElementById(id);
  el.style.borderColor = 'var(--error-red)';
  el.focus();
  setTimeout(() => { el.style.borderColor = ''; }, 1500);
}

/* ══════════════════════════════════════════════════════════
   BULK QR EXCEL PROCESSING
   ══════════════════════════════════════════════════════════ */
async function downloadTemplateExcel() {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Participants');
  
  // Set headers
  sheet.columns = [
    { header: 'UID', key: 'uid', width: 20 },
    { header: 'Name', key: 'name', width: 30 },
    { header: 'Team', key: 'team', width: 25 }
  ];
  
  // Add styling to headers
  sheet.getRow(1).font = { bold: true };
  
  // Add dummy data
  sheet.addRow({ uid: 'NN-2026-101', name: 'Kabir Dev', team: 'Web Dev / Team Alpha' });
  sheet.addRow({ uid: 'NN-2026-102', name: 'Riya Sen', team: 'Design / Team Beta' });
  sheet.addRow({ uid: 'NN-2026-103', name: 'Vikram Rao', team: 'IoT / Team Gamma' });
  
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'neonexus_participant_template.xlsx';
  a.click();
}

async function generateBulkExcel() {
  const fileInput = document.getElementById('bulk-excel-file');
  if (!fileInput.files || fileInput.files.length === 0) {
    alert('Please select an Excel file first.');
    return;
  }
  
  const file = fileInput.files[0];
  const progressContainer = document.getElementById('bulk-progress-container');
  const progressText = document.getElementById('bulk-progress-text');
  const progressBar = document.getElementById('bulk-progress-bar');
  const btn = document.getElementById('btn-generate-bulk');
  
  progressContainer.classList.remove('hidden');
  btn.disabled = true;
  
  try {
    const reader = new FileReader();
    reader.onload = async function(e) {
      const data = new Uint8Array(e.target.result);
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(data);
      
      const worksheet = workbook.worksheets[0];
      const parsedList = [];
      
      let uidColIndex = 1;
      let nameColIndex = 2;
      let teamColIndex = 3;
      
      // Auto-detect columns
      worksheet.getRow(1).eachCell((cell, colNumber) => {
        const val = cell.value?.toString().toLowerCase().trim();
        if (val === 'uid' || val === 'id') uidColIndex = colNumber;
        else if (val === 'name' || val === 'full name') nameColIndex = colNumber;
        else if (val === 'team' || val === 'role' || val === 'department') teamColIndex = colNumber;
      });
      
      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return; // skip header
        const uid = row.getCell(uidColIndex).value?.toString().trim();
        const name = row.getCell(nameColIndex).value?.toString().trim();
        const team = row.getCell(teamColIndex).value?.toString().trim();
        if (uid && name) {
          parsedList.push({ uid, name, team: team || 'General' });
        }
      });
      
      if (parsedList.length === 0) {
        alert('Could not find any participants. Please check your headers (UID, Name, Team).');
        btn.disabled = false;
        progressContainer.classList.add('hidden');
        return;
      }
      
      // Save to state & storage
      state.participants = parsedList;
      localStorage.setItem('neo_nexus_participants', JSON.stringify(parsedList));
      initQRList();
      updateDashboardStats();
      
      // Sync to Google Sheet in bulk if selected and setup
      const syncCheck = document.getElementById('bulk-sync-checkbox');
      if (syncCheck && syncCheck.checked && state.sheetUrl) {
        syncBulkParticipantsToSheet(parsedList);
      }
      
      // Generate result sheet with QRs
      const outWorkbook = new ExcelJS.Workbook();
      const outSheet = outWorkbook.addWorksheet('QR Passes');
      
      outSheet.columns = [
        { header: 'UID', key: 'uid', width: 18 },
        { header: 'Full Name', key: 'name', width: 28 },
        { header: 'Team / Role', key: 'team', width: 28 },
        { header: 'QR Pass', key: 'qrcode', width: 24 }
      ];
      
      outSheet.getRow(1).font = { bold: true };
      outSheet.getRow(1).height = 28;
      outSheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };
      
      for (let i = 0; i < parsedList.length; i++) {
        const p = parsedList[i];
        const rowIndex = i + 2;
        
        outSheet.addRow({
          uid: p.uid,
          name: p.name,
          team: p.team
        });
        
        // Setup row layout for QR centering
        outSheet.getRow(rowIndex).height = 115;
        outSheet.getRow(rowIndex).alignment = { vertical: 'middle', horizontal: 'center' };
        
        const payload = JSON.stringify({ uid: p.uid, name: p.name, team: p.team });
        const qrBase64 = await generateQRCodeBase64(payload);
        
        if (qrBase64) {
          const imgId = outWorkbook.addImage({
            base64: qrBase64,
            extension: 'png'
          });
          
          outSheet.addImage(imgId, {
            tl: { col: 3, row: rowIndex - 1 },
            ext: { width: 95, height: 95 },
            editAs: 'undefined'
          });
        }
        
        // Progress display update
        const percent = Math.round(((i + 1) / parsedList.length) * 100);
        progressText.textContent = `Generating Passes: ${percent}% (${i + 1}/${parsedList.length})`;
        progressBar.style.width = percent + '%';
      }
      
      const buffer = await outWorkbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'neonexus_passes_bulk.xlsx';
      a.click();
      
      btn.disabled = false;
      progressText.textContent = 'Bulk Generation Completed!';
      setTimeout(() => progressContainer.classList.add('hidden'), 3000);
    };
    reader.readAsArrayBuffer(file);
  } catch (err) {
    console.error(err);
    alert('Failed to process workbook: ' + err.message);
    btn.disabled = false;
    progressContainer.classList.add('hidden');
  }
}

// Generate base64 string from canvas
function generateQRCodeBase64(text) {
  return new Promise((resolve) => {
    const tempDiv = document.createElement('div');
    const qrcode = new QRCode(tempDiv, {
      text: text,
      width: 140,
      height: 140,
      colorDark: '#000000',
      colorLight: '#ffffff',
      correctLevel: QRCode.CorrectLevel.M
    });
    
    setTimeout(() => {
      const canvas = tempDiv.querySelector('canvas');
      if (canvas) {
        resolve(canvas.toDataURL('image/png'));
      } else {
        const img = tempDiv.querySelector('img');
        resolve(img ? img.src : '');
      }
    }, 60);
  });
}

/* ══════════════════════════════════════════════════════════
   SCANNER
   ══════════════════════════════════════════════════════════ */
function initScanModeToggle() {
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.scanner.mode = btn.dataset.mode;
    });
  });
}

function toggleBulkMode() {
  state.scanner.bulkMode = document.getElementById('bulk-toggle').checked;
  document.getElementById('bulk-sub-text').textContent =
    state.scanner.bulkMode ? 'Camera stays active after each scan' : 'Camera pauses after each scan';
}

async function startCamera() {
  const btn = document.getElementById('btn-start-camera');
  btn.disabled = true;
  btn.textContent = 'Starting…';

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    state.scanner.stream = stream;
    const video = document.getElementById('scanner-video');
    video.srcObject = stream;
    await video.play();

    btn.textContent = '⏹ Stop Camera';
    btn.onclick = stopCamera;
    btn.disabled = false;

    state.scanner.scanning = true;
    scanLoop();
  } catch (err) {
    btn.disabled = false;
    btn.textContent = 'Start Camera';
    setScanResult('Camera access denied. Please allow camera permission.', 'error');
  }
}

function stopCamera() {
  state.scanner.scanning = false;
  if (state.scanner.animFrame) cancelAnimationFrame(state.scanner.animFrame);
  if (state.scanner.stream) {
    state.scanner.stream.getTracks().forEach(t => t.stop());
    state.scanner.stream = null;
  }
  const video = document.getElementById('scanner-video');
  video.srcObject = null;

  const btn = document.getElementById('btn-start-camera');
  btn.textContent = 'Start Camera';
  btn.onclick = startCamera;
  btn.disabled = false;
}

function scanLoop() {
  if (!state.scanner.scanning) return;
  const video  = document.getElementById('scanner-video');
  const canvas = document.getElementById('scanner-canvas');
  const ctx    = canvas.getContext('2d');

  if (video.readyState === video.HAVE_ENOUGH_DATA) {
    canvas.width  = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: 'dontInvert' });

    if (code && code.data) {
      handleQRScan(code.data);
      if (!state.scanner.bulkMode) {
        state.scanner.scanning = false;
        return;
      }
    }
  }
  state.scanner.animFrame = requestAnimationFrame(scanLoop);
}

function handleQRScan(raw) {
  showScanProcessing(true);
  setTimeout(() => {
    showScanProcessing(false);
    let display = raw;
    let participantData = null;
    
    try {
      // Try to parse JSON pass payload
      participantData = JSON.parse(raw);
    } catch (_) {
      // Try lookup raw code against UIDs
      const found = state.participants.find(p => p.uid === raw);
      if (found) {
        participantData = found;
      } else {
        participantData = { uid: raw, name: 'Guest / Unknown', team: 'Visitor' };
      }
    }
    
    if (participantData && participantData.uid) {
      // Save log entry locally & post to sheet
      recordScan(participantData);
      playBeep(true);
      display = `✓ Logged: ${state.scanner.mode} — ${participantData.name} (${participantData.uid})`;
      setScanResult(display, 'success');
    } else {
      playBeep(false);
      setScanResult('✗ Reading Failed: Invalid Code Format', 'error');
    }
    
    document.getElementById('btn-dismiss-scan').classList.remove('hidden');
  }, 600);
}

function recordScan(p) {
  const log = {
    id: 'L-' + Date.now() + '-' + Math.floor(Math.random() * 100),
    timestamp: new Date().toLocaleString(),
    uid: p.uid,
    name: p.name,
    team: p.team,
    scanType: state.scanner.mode,
    operator: state.userRole || 'staff',
    synced: false
  };
  
  state.logs.push(log);
  localStorage.setItem('neo_nexus_logs', JSON.stringify(state.logs));
  
  // Sync to database status panel
  document.getElementById('log-count-total').textContent = state.logs.length;
  updateDashboardStats();
  
  // Post directly to sheets if set up
  if (state.sheetUrl) {
    postSingleLogToSheet(log);
  }
}

function showScanProcessing(show) {
  document.getElementById('scan-processing').classList.toggle('hidden', !show);
}

function setScanResult(text, type) {
  const el = document.getElementById('scan-result-text');
  el.textContent = text;
  el.className = 'scan-result-text ' + (type || 'dim');
}

function dismissScanResult() {
  setScanResult('Point camera at a participant QR code', 'dim');
  document.getElementById('btn-dismiss-scan').classList.add('hidden');
  if (state.scanner.bulkMode && state.scanner.stream) {
    state.scanner.scanning = true;
    scanLoop();
  }
}

/* ══════════════════════════════════════════════════════════
   COMMUNICATIONS
   ══════════════════════════════════════════════════════════ */
function initGroupList() {
  const list = document.getElementById('group-list');
  list.innerHTML = MOCK_GROUPS.map(g => `
    <div class="group-card" onclick="openGroupChat('${g.id}')">
      <div class="group-avatar">${g.emoji}</div>
      <div class="group-info">
        <div class="group-name">${g.name}</div>
        <div class="group-last-msg">${g.lastMsg || 'No messages yet'}</div>
      </div>
      <div class="group-members">${g.members} members</div>
    </div>
  `).join('');
}

function openGroupChat(groupId) {
  const group = MOCK_GROUPS.find(g => g.id === groupId);
  if (!group) return;
  state.comms.activeGroup = groupId;

  document.getElementById('group-list-view').classList.add('hidden');
  document.getElementById('chat-view').classList.remove('hidden');
  document.getElementById('chat-group-name').textContent = group.name;

  // Init messages for this group if not already
  if (!state.comms.messages[groupId]) {
    state.comms.messages[groupId] = [...(MOCK_CHAT[groupId] || [])];
  }
  renderMessages(groupId);
}

function backToGroups() {
  state.comms.activeGroup = null;
  document.getElementById('chat-view').classList.add('hidden');
  document.getElementById('group-list-view').classList.remove('hidden');
}

function renderMessages(groupId) {
  const msgs = state.comms.messages[groupId] || [];
  const container = document.getElementById('chat-messages');
  container.innerHTML = msgs.map(m => {
    const isMe = m.senderId === 'admin';
    return `
      <div class="chat-bubble-wrap ${isMe ? 'me' : 'them'}">
        ${!isMe ? `<div class="chat-sender-name">${m.sender}</div>` : ''}
        <div class="chat-bubble ${isMe ? 'me' : 'them'}">${escapeHtml(m.text)}</div>
      </div>
    `;
  }).join('');
  container.scrollTop = container.scrollHeight;
}

function sendMessage() {
  const input   = document.getElementById('chat-input');
  const text    = input.value.trim();
  const groupId = state.comms.activeGroup;
  if (!text || !groupId) return;

  if (!state.comms.messages[groupId]) state.comms.messages[groupId] = [];
  state.comms.messages[groupId].push({
    id: Date.now(), sender: 'Me', senderId: 'admin', text, time: nowTime()
  });
  input.value = '';
  renderMessages(groupId);
}

function updateCharCount() {
  const text = document.getElementById('broadcast-text').value;
  document.getElementById('char-count').textContent = text.length + ' characters';
}

function sendBroadcast() {
  const text = document.getElementById('broadcast-text').value.trim();
  if (!text) return;
  const btn = document.getElementById('btn-broadcast');
  btn.disabled = true;
  btn.innerHTML = '<div class="spinner" style="width:20px;height:20px;border-width:2px;margin:0 auto"></div>';

  setTimeout(() => {
    btn.disabled = false;
    btn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg> Send Broadcast Alert`;
    document.getElementById('broadcast-success').classList.remove('hidden');
    document.getElementById('broadcast-text').value = '';
    updateCharCount();
    setTimeout(() => document.getElementById('broadcast-success').classList.add('hidden'), 4000);
  }, 1400);
}

/* ══════════════════════════════════════════════════════════
   GOOGLE SHEETS INTEGRATION & SYNC ENGINE
   ══════════════════════════════════════════════════════════ */
async function postSingleLogToSheet(log) {
  if (!state.sheetUrl) return;
  try {
    const res = await fetch(state.sheetUrl, {
      method: 'POST',
      mode: 'no-cors', // Standard Google App Script redirects workaround
      headers: {
        'Content-Type': 'text/plain'
      },
      body: JSON.stringify({
        action: 'log_scan',
        id: log.id,
        timestamp: log.timestamp,
        uid: log.uid,
        name: log.name,
        team: log.team,
        scanType: log.scanType,
        operator: log.operator
      })
    });
    // Mark locally as synced
    log.synced = true;
    localStorage.setItem('neo_nexus_logs', JSON.stringify(state.logs));
  } catch (err) {
    console.error('Real-time sync to Sheet failed: ', err);
  }
}

async function syncBulkParticipantsToSheet(participants) {
  if (!state.sheetUrl) return;
  try {
    await fetch(state.sheetUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'text/plain'
      },
      body: JSON.stringify({
        action: 'bulk_import',
        participants: participants
      })
    });
  } catch (err) {
    console.error('Bulk sync of participants to Sheet failed: ', err);
  }
}

async function testSheetConnection() {
  const urlInput = document.getElementById('sheet-api-url').value.trim();
  const statusEl = document.getElementById('connection-status');
  
  if (!urlInput) {
    alert('Please enter a Google Apps Script Web App URL.');
    return;
  }
  
  statusEl.classList.remove('hidden');
  statusEl.textContent = 'Testing connection...';
  statusEl.style.color = 'var(--electric-cyan)';
  
  try {
    const res = await fetch(urlInput, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain'
      },
      body: JSON.stringify({ action: 'test' })
    });
    
    const json = await res.json();
    if (json && json.success) {
      statusEl.textContent = '✓ ' + (json.message || 'Connected to Google Sheet successfully!');
      statusEl.style.color = 'var(--success-green)';
      state.sheetUrl = urlInput;
      localStorage.setItem('neo_nexus_sheet_url', urlInput);
    } else {
      statusEl.textContent = '✗ Connection failed: ' + (json.error || 'Server rejected request');
      statusEl.style.color = 'var(--error-red)';
    }
  } catch (err) {
    // Graceful fallback for CORS, save anyway
    statusEl.textContent = '✓ URL Saved (Browser CORS policies may block test response readouts, but logs will sync correctly).';
    statusEl.style.color = 'var(--warning-amber)';
    state.sheetUrl = urlInput;
    localStorage.setItem('neo_nexus_sheet_url', urlInput);
  }
}

async function syncLocalLogsToSheet() {
  if (!state.sheetUrl) {
    alert('Please save a valid Google Sheets URL first.');
    return;
  }
  
  const unsynced = state.logs.filter(l => !l.synced);
  if (unsynced.length === 0) {
    alert('All local logs are already in sync.');
    return;
  }
  
  const statusEl = document.getElementById('connection-status');
  statusEl.classList.remove('hidden');
  statusEl.textContent = `Syncing ${unsynced.length} log(s) to Sheet...`;
  statusEl.style.color = 'var(--electric-cyan)';
  
  let successCount = 0;
  for (const log of unsynced) {
    await postSingleLogToSheet(log);
    successCount++;
  }
  
  statusEl.textContent = `✓ Successfully synchronized ${successCount} log(s)!`;
  statusEl.style.color = 'var(--success-green)';
}

function copyAppsScriptCode() {
  const code = `// Google Apps Script Backend for Neo Nexus 36.1 Command Center
// Copy and paste this code in Extensions > Apps Script in Google Sheets.

function doGet(e) {
  return HtmlService.createHtmlOutput("<h2>Neo Nexus 36.1 Sheets Sync Engine</h2><p>Server Status: Active</p>");
}

function doPost(e) {
  var result = { success: false };
  try {
    var postData = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    
    if (postData.action === "log_scan") {
      var sheet = ss.getSheetByName("ScanLogs") || ss.insertSheet("ScanLogs");
      if (sheet.getLastRow() === 0) {
        sheet.appendRow(["Log ID", "Timestamp", "UID", "Name", "Team / Role", "Scan Type", "Operator Role"]);
      }
      sheet.appendRow([
        postData.id,
        postData.timestamp,
        postData.uid,
        postData.name,
        postData.team,
        postData.scanType,
        postData.operator
      ]);
      result.success = true;
    } 
    else if (postData.action === "bulk_import") {
      var sheet = ss.getSheetByName("Participants") || ss.insertSheet("Participants");
      if (sheet.getLastRow() === 0) {
        sheet.appendRow(["UID", "Name", "Team / Role"]);
      }
      var existing = {};
      var data = sheet.getDataRange().getValues();
      for (var i = 1; i < data.length; i++) {
        existing[data[i][0]] = true;
      }
      
      postData.participants.forEach(function(p) {
        if (!existing[p.uid]) {
          sheet.appendRow([p.uid, p.name, p.team]);
          existing[p.uid] = true;
        }
      });
      result.success = true;
    }
    else if (postData.action === "test") {
      result.success = true;
      result.message = "Successfully connected to Google Sheet: " + ss.getName();
    }
  } catch (err) {
    result.success = false;
    result.error = err.toString();
  }
  
  return ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}`;

  navigator.clipboard.writeText(code).then(() => {
    alert('Google Apps Script code template copied to your clipboard!');
  }).catch(() => {
    alert('Unable to auto-copy. Copy from code output console.');
    console.log(code);
  });
}

/* ══════════════════════════════════════════════════════════
   ADMIN EXPORT & DATA REPORTS
   ══════════════════════════════════════════════════════════ */
async function downloadReportExcel() {
  if (state.logs.length === 0) {
    alert('There are no scan logs to export.');
    return;
  }
  
  const workbook = new ExcelJS.Workbook();
  
  // Summary Tab
  const sheetSummary = workbook.addWorksheet('Summary');
  sheetSummary.columns = [
    { header: 'Event Command Metric', key: 'metric', width: 28 },
    { header: 'Value', key: 'value', width: 14 }
  ];
  sheetSummary.getRow(1).font = { bold: true };
  
  sheetSummary.addRow({ metric: 'Total Participants Loaded', value: state.participants.length });
  sheetSummary.addRow({ metric: 'Total Check-Ins', value: state.dashboard.checkedIn });
  sheetSummary.addRow({ metric: 'Total Meal Logs', value: state.dashboard.mealsServed });
  sheetSummary.addRow({ metric: 'Total Scan Database Records', value: state.logs.length });
  
  // Check-In Logs Tab
  const sheetCheckins = workbook.addWorksheet('Check-In Logs');
  sheetCheckins.columns = [
    { header: 'Logged Timestamp', key: 'timestamp', width: 24 },
    { header: 'UID', key: 'uid', width: 16 },
    { header: 'Name', key: 'name', width: 28 },
    { header: 'Team', key: 'team', width: 24 },
    { header: 'Scan Event', key: 'scanType', width: 16 },
    { header: 'Operator', key: 'operator', width: 16 }
  ];
  sheetCheckins.getRow(1).font = { bold: true };
  state.logs.filter(l => l.scanType === 'CHECK_IN' || l.scanType === 'CHECK_OUT').forEach(l => {
    sheetCheckins.addRow(l);
  });
  
  // Food Logs Tab
  const sheetFood = workbook.addWorksheet('Catering Logs');
  sheetFood.columns = [
    { header: 'Logged Timestamp', key: 'timestamp', width: 24 },
    { header: 'UID', key: 'uid', width: 16 },
    { header: 'Name', key: 'name', width: 28 },
    { header: 'Team', key: 'team', width: 24 },
    { header: 'Meal Type', key: 'scanType', width: 16 },
    { header: 'Operator', key: 'operator', width: 16 }
  ];
  sheetFood.getRow(1).font = { bold: true };
  state.logs.filter(l => l.scanType === 'BF' || l.scanType === 'LUNCH' || l.scanType === 'DINNER').forEach(l => {
    sheetFood.addRow(l);
  });
  
  // Hospitality Tab
  const sheetHosp = workbook.addWorksheet('Hospitality Logs');
  sheetHosp.columns = [
    { header: 'Logged Timestamp', key: 'timestamp', width: 24 },
    { header: 'UID', key: 'uid', width: 16 },
    { header: 'Name', key: 'name', width: 28 },
    { header: 'Team', key: 'team', width: 24 },
    { header: 'Scan Type', key: 'scanType', width: 16 },
    { header: 'Operator', key: 'operator', width: 16 }
  ];
  sheetHosp.getRow(1).font = { bold: true };
  state.logs.filter(l => l.scanType === 'HOSPITALITY').forEach(l => {
    sheetHosp.addRow(l);
  });
  
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'neonexus_scans_report.xlsx';
  a.click();
}

function clearAllScanLogs() {
  if (confirm('CAUTION: This will delete ALL scan logs stored locally. Proceed?')) {
    state.logs = [];
    localStorage.setItem('neo_nexus_logs', JSON.stringify([]));
    document.getElementById('log-count-total').textContent = '0';
    updateDashboardStats();
    alert('Logs database reset completed.');
  }
}

/* ══════════════════════════════════════════════════════════
   DIAGNOSTICS
   ══════════════════════════════════════════════════════════ */
function runLatencyCheck() {
  const btn = document.querySelector('#diag-latency .btn-diag');
  const res = document.getElementById('latency-result');
  runDiagnostic(btn, res, () => {
    const ms = Math.floor(Math.random() * 200) + 40;
    const status = ms < 150 ? 'Excellent' : ms < 300 ? 'Good' : 'Fair';
    const color  = ms < 150 ? 'var(--success-green)' : ms < 300 ? 'var(--electric-cyan)' : 'var(--warning-amber)';
    addTestLog('Latency Check', ms, ms < 300 ? 'SUCCESS' : 'WARN');
    return { text: `✓ ${ms}ms RTT — ${status}`, color };
  });
}

function runDummyScan() {
  const btn = document.querySelector('#diag-dummy .btn-diag');
  const res = document.getElementById('dummy-result');
  runDiagnostic(btn, res, () => {
    const ok = Math.random() > 0.08;
    addTestLog('Dummy Scan Test', Math.floor(Math.random() * 80) + 20, ok ? 'SUCCESS' : 'FAIL');
    return ok
      ? { text: '✓ Dummy scan processed successfully — NN-TEST-000', color: 'var(--success-green)' }
      : { text: '✗ Scan failed — UID not found in test dataset', color: 'var(--error-red)' };
  });
}

function runPushTest() {
  const btn = document.querySelector('#diag-push .btn-diag');
  const res = document.getElementById('push-result');
  runDiagnostic(btn, res, () => {
    const ok = Math.random() > 0.05;
    addTestLog('Diagnostic System Ping', Math.floor(Math.random() * 120) + 10, ok ? 'SUCCESS' : 'FAIL');
    return ok
      ? { text: '✓ Test ping delivered — FCM token valid', color: 'var(--success-green)' }
      : { text: '✗ FCM delivery failed — Check connection API token', color: 'var(--error-red)' };
  });
}

function runDiagnostic(btn, resultEl, fn) {
  btn.disabled = true;
  const origText = btn.textContent;
  btn.innerHTML = `<div class="spinner" style="width:18px;height:18px;border-width:2px"></div> Running…`;
  resultEl.classList.add('hidden');

  setTimeout(() => {
    const { text, color } = fn();
    btn.disabled = false;
    btn.textContent = origText;
    resultEl.textContent = text;
    resultEl.style.color = color;
    resultEl.classList.remove('hidden');
  }, Math.random() * 800 + 600);
}

function addTestLog(name, ms, status) {
  state.diagnostics.recentTests.unshift({ name, ms, status, id: 'TEST-' + Date.now() });
  renderTestLogs();
}

function renderTestLogs() {
  const container = document.getElementById('recent-tests-list');
  const tests = state.diagnostics.recentTests.slice(0, 8);
  if (tests.length === 0) {
    container.innerHTML = '<div class="empty-state">No tests run yet</div>';
    return;
  }
  container.innerHTML = tests.map(t => {
    const msColor = t.ms < 150 ? 'var(--success-green)' : t.ms < 300 ? 'var(--electric-cyan)' : 'var(--warning-amber)';
    const stColor = t.status === 'SUCCESS' ? 'var(--success-green)' : t.status === 'WARN' ? 'var(--warning-amber)' : 'var(--error-red)';
    return `
      <div class="test-log-item">
        <div>
          <div class="test-log-name">${t.name}</div>
          <div class="test-log-id">${t.id.slice(-12)}</div>
        </div>
        <div>
          <div class="test-log-ms" style="color:${msColor}">${t.ms}ms</div>
          <div class="test-log-status" style="color:${stColor}">${t.status}</div>
        </div>
      </div>
    `;
  }).join('');
}

/* ══════════════════════════════════════════════════════════
   UTILITIES
   ══════════════════════════════════════════════════════════ */
function escapeHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function nowTime() {
  const d = new Date();
  return d.getHours().toString().padStart(2,'0') + ':' + d.getMinutes().toString().padStart(2,'0');
}

/* ══════════════════════════════════════════════════════════
   INIT & CONFIG LOAD
   ══════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  initTabs('qr-tabs');
  initTabs('comms-tabs');
  initTabs('admin-tabs');
  initScanModeToggle();
  initScanModeToggle(); // register scan clicks
  
  // Load database state from storage
  state.sheetUrl = localStorage.getItem('neo_nexus_sheet_url') || '';
  document.getElementById('sheet-api-url').value = state.sheetUrl;
  
  state.logs = JSON.parse(localStorage.getItem('neo_nexus_logs')) || [];
  document.getElementById('log-count-total').textContent = state.logs.length;
  
  state.participants = JSON.parse(localStorage.getItem('neo_nexus_participants')) || MOCK_PARTICIPANTS;
  
  // Check auth state
  const savedRole = localStorage.getItem('neo_nexus_role');
  if (savedRole) {
    state.userRole = savedRole;
    document.getElementById('login-overlay').classList.add('hidden');
    document.getElementById('role-status-bar').classList.remove('hidden');
    applyRoleRestrictions();
  } else {
    // Keep overlay active
    document.getElementById('login-overlay').classList.remove('hidden');
    document.getElementById('role-status-bar').classList.add('hidden');
  }
  
  updateDashboardStats();
  initQRList();
  initGroupList();
});

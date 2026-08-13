/* ===================================================================
   admin.js — page logic shared/role-aware for Admin & Co-Admin panels
   =================================================================== */

let SESSION = null;

document.addEventListener('DOMContentLoaded', () => {
  const role = document.body.dataset.role;      // 'admin' | 'co-admin'
  const page = document.body.dataset.page;       // dashboard | registration | ...
  if(!role || !page) return;

  SESSION = renderSidebar(role, page === 'bo' ? 'bo' : page);
  if(!SESSION) return;

  const titles = {
    dashboard: ['Dashboard', 'Overview of barangay records and activity'],
    registration: ['Resident Registration', 'Register residents using a valid government ID'],
    inventory: ['Inventory Management', 'Track purchased barangay items and receipts'],
    announcement: ['Announcements', 'Create and manage barangay announcements'],
    sk: ['SK Officials', 'Manage Sangguniang Kabataan officials'],
    bo: ['Barangay Officials', 'Manage Barangay officials'],
    files: ['Document Files', 'Manage downloadable barangay document templates'],
    scan: ["Scan Valid ID's", 'Digitize resident identification documents']
  };
  const [t, s] = titles[page] || ['Dashboard', ''];
  renderTopbar(t, s);
  renderDashFooter();

  const routes = {
    dashboard: initDashboard,
    registration: initRegistration,
    inventory: initInventory,
    announcement: initAnnouncement,
    sk: () => initOfficials('skOfficials', role),
    bo: () => initOfficials('barangayOfficials', role),
    files: initFiles,
    scan: initScanId
  };
  if(routes[page]) routes[page](role);
});

function residentName(id){
  const r = DB.find('residents', id);
  return r ? `${r.firstName} ${r.lastName}` : 'Unknown Resident';
}
function residentPhoto(r){
  return (r && r.photo) || `https://ui-avatars.com/api/?background=EAF6F8&color=26648E&bold=true&name=${encodeURIComponent((r?r.firstName+' '+r.lastName:'R'))}`;
}
function isApprover(role){ return role === 'admin'; }

/* =========================================================
   DASHBOARD
   ========================================================= */
function initDashboard(role){
  const residents = DB.get('residents');
  const approvedResidents = residents.filter(r=> role==='admin' ? true : true);
  const announcements = DB.get('announcements');
  const inventory = DB.get('inventory');
  const files = DB.get('files');
  const messages = DB.get('messages');
  const pendingReg = residents.filter(r=>r.approvalStatus==='pending').length;
  const pendingAnn = announcements.filter(a=>a.status==='pending').length;
  const pendingFiles = files.filter(f=>f.status==='pending').length;
  const unreadMsgs = messages.filter(m=>m.status==='unread').length;
  const invValue = inventory.reduce((sum,i)=> sum + (Number(i.quantity)*Number(i.unitPrice)), 0);

  const content = document.getElementById('page-content');
  content.innerHTML = `
    <div class="page-head">
      <h2>Welcome back, ${escapeHtml(SESSION.name.split(' ')[0])} <i class="fa-solid fa-hand"></i></h2>
      <p>Here's what's happening in Barangay Malitbog today, ${fmtDate(nowISO())}.</p>
    </div>

    <div class="stat-grid">
      <div class="stat-card">
        <div class="stat-icon" style="background:linear-gradient(135deg,#26648E,#3980B5)"><i class="fa-solid fa-people-group"></i></div>
        <h2>${approvedResidents.length}</h2>
        <p>Registered Residents</p>
      </div>
      <div class="stat-card">
        <div class="stat-icon" style="background:linear-gradient(135deg,#53D2DC,#33B7C2)"><i class="fa-solid fa-bullhorn"></i></div>
        <h2>${announcements.filter(a=>a.status==='approved').length}</h2>
        <p>Active Announcements</p>
      </div>
      <div class="stat-card">
        <div class="stat-icon" style="background:linear-gradient(135deg,#2FA75E,#3FC773)"><i class="fa-solid fa-box"></i></div>
        <h2>₱${invValue.toLocaleString()}</h2>
        <p>Total Inventory Value</p>
      </div>
      <div class="stat-card">
        <div class="stat-icon" style="background:linear-gradient(135deg,#E0A100,#F2B93B)"><i class="fa-solid fa-envelope"></i></div>
        <h2>${unreadMsgs}</h2>
        <p>Unread Resident Messages</p>
      </div>
    </div>

    ${role==='admin' ? `
    <div class="card" style="margin-bottom:22px;">
      <div class="card-head"><h3>⏳ Pending Approvals</h3><span class="badge badge-warning">${pendingReg+pendingAnn+pendingFiles} total</span></div>
      <div class="stat-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:0;">
        <a href="registration.html" class="stat-card" style="text-decoration:none;">
          <div class="stat-icon" style="background:#26648E"><i class="fa-solid fa-file-invoice"></i></div>
          <h2>${pendingReg}</h2><p>Resident Registrations</p>
        </a>
        <a href="announcement.html" class="stat-card" style="text-decoration:none;">
          <div class="stat-icon" style="background:#53D2DC"><i class="fa-solid fa-bullhorn"></i></div>
          <h2>${pendingAnn}</h2><p>Announcements</p>
        </a>
        <a href="files.html" class="stat-card" style="text-decoration:none;">
          <div class="stat-icon" style="background:#E0A100"><i class="fa-solid fa-folder-open"></i></div>
          <h2>${pendingFiles}</h2><p>File Uploads</p>
        </a>
      </div>
    </div>` : `
    <div class="approval-note" style="margin-bottom:22px;">
      <i class="fa-solid fa-triangle-exclamation"></i> As a Co-Admin, your registrations, announcements, and file uploads require Admin approval before they go live.
    </div>`}

    <div class="dash-grid-2">
      <div class="card">
        <div class="card-head"><h3><i class="fa-solid fa-clock-rotate-left"></i> Recent Activity</h3></div>
        <div id="activity-list"></div>
      </div>
      <div class="card">
        <div class="card-head"><h3><i class="fa-solid fa-envelope"></i> Resident Messages</h3><span class="badge badge-warning">${unreadMsgs} unread</span></div>
        <div id="msg-list"></div>
      </div>
    </div>

    <div class="modal-overlay" id="msg-modal">
      <div class="modal">
        <div class="modal-head"><h3>Resident Message</h3><button class="modal-close" onclick="closeModal('msg-modal')"><i class="fa-solid fa-xmark"></i></button></div>
        <div class="modal-body" id="msg-modal-body"></div>
      </div>
    </div>
  `;

  const log = DB.get('activityLog').slice(0, 8);
  document.getElementById('activity-list').innerHTML = log.map(l=>`
    <div style="display:flex;gap:12px;padding:10px 0;border-bottom:1px solid var(--border);">
      <div style="width:34px;height:34px;border-radius:9px;background:var(--bg-soft);display:flex;align-items:center;justify-content:center;flex-shrink:0;"><i class="fa-solid fa-circle" style="font-size:6px;"></i></div>
      <div style="flex:1;">
        <p style="font-size:.85rem;">${escapeHtml(l.text)}</p>
        <span class="text-muted" style="font-size:.72rem;">${timeAgo(l.date)}</span>
      </div>
    </div>`).join('') || `<p class="text-muted">No recent activity.</p>`;

  renderMessagesList();
}

function renderMessagesList(){
  const listEl = document.getElementById('msg-list');
  if(!listEl) return;
  const messages = DB.get('messages').slice(0, 6);
  if(!messages.length){ listEl.innerHTML = `<p class="text-muted">No messages yet.</p>`; return; }
  listEl.innerHTML = messages.map(m=>`
    <div style="display:flex;gap:12px;padding:10px 0;border-bottom:1px solid var(--border);cursor:pointer;" onclick="openMessage('${m.id}')">
      <div style="width:34px;height:34px;border-radius:50%;background:var(--bg-soft);color:var(--primary);display:flex;align-items:center;justify-content:center;flex-shrink:0;font-weight:700;font-size:.75rem;">${initials(m.name)}</div>
      <div style="flex:1;min-width:0;">
        <div class="flex-between"><strong style="font-size:.83rem;">${escapeHtml(m.name)}</strong>${statusBadge(m.status)}</div>
        <p style="font-size:.78rem;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(m.subject)}: ${escapeHtml(m.message)}</p>
        <span class="text-muted" style="font-size:.7rem;">${timeAgo(m.date)}</span>
      </div>
    </div>`).join('');
}

function openMessage(id){
  const m = DB.find('messages', id);
  if(!m) return;
  if(m.status==='unread') DB.update('messages', id, {status:'read'});
  document.getElementById('msg-modal-body').innerHTML = `
    <div class="flex-between" style="margin-bottom:12px;">
      <div><strong>${escapeHtml(m.name)}</strong><br><span class="text-muted" style="font-size:.78rem;">${escapeHtml(m.contact||'No contact provided')}</span></div>
      <span class="text-muted" style="font-size:.75rem;">${fmtDate(m.date, true)}</span>
    </div>
    <div class="form-group"><label>Subject</label><p>${escapeHtml(m.subject)}</p></div>
    <div class="form-group"><label>Message</label><p style="background:var(--bg-soft);padding:12px 14px;border-radius:10px;">${escapeHtml(m.message)}</p></div>
    <div class="form-group"><label>Reply</label><textarea id="msg-reply-text" rows="3" placeholder="Type your reply...">${escapeHtml(m.reply||'')}</textarea></div>
    <button class="btn btn-primary btn-block" onclick="saveMessageReply('${m.id}')"><i class="fa-solid fa-floppy-disk"></i> Save Reply</button>
  `;
  openModal('msg-modal');
  renderMessagesList();
}
function saveMessageReply(id){
  const reply = document.getElementById('msg-reply-text').value.trim();
  DB.update('messages', id, {reply, status:'read'});
  toast('Reply Saved', 'Your reply has been recorded.', 'success');
  closeModal('msg-modal');
  renderMessagesList();
}

/* =========================================================
   RESIDENT REGISTRATION
   ========================================================= */
function initRegistration(role){
  const content = document.getElementById('page-content');
  content.innerHTML = `
    <div class="page-head">
      <h2>Resident Registration</h2>
      <p>${role==='co-admin' ? 'New registrations you submit will be marked Pending until approved by the Admin.' : 'Register residents using a valid government-issued ID.'}</p>
    </div>

    <div class="toolbar">
      <div class="search-box"><span class="ico"><i class="fa-solid fa-magnifying-glass"></i></span><input type="text" id="res-search" placeholder="Search residents by name or ID..."></div>
      <div class="toolbar-actions">
        <div class="pill-tabs" id="res-filter">
          <button class="pill-tab active" data-f="all">All</button>
          <button class="pill-tab" data-f="pending">Pending</button>
          <button class="pill-tab" data-f="approved">Approved</button>
        </div>
        <button class="btn btn-primary" id="add-resident-btn"><i class="fa-solid fa-plus"></i> Register Resident</button>
      </div>
    </div>

    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Photo</th><th>Full Name</th><th>Resident ID</th><th>Contact</th><th>Address</th><th>ID Used</th><th>Status</th><th>Registered</th><th>Actions</th></tr></thead>
          <tbody id="res-tbody"></tbody>
        </table>
      </div>
    </div>

    ${residentModalHTML()}
    ${residentViewModalHTML()}
  `;

  document.getElementById('add-resident-btn').addEventListener('click', ()=> openResidentForm(role));
  document.getElementById('res-search').addEventListener('input', ()=> renderResidentsTable(role));
  $all('#res-filter .pill-tab').forEach(b=>b.addEventListener('click', ()=>{
    $all('#res-filter .pill-tab').forEach(x=>x.classList.remove('active'));
    b.classList.add('active');
    renderResidentsTable(role);
  }));

  setupResidentFormLogic(role);
  renderResidentsTable(role);
}

function renderResidentsTable(role){
  const search = (document.getElementById('res-search').value || '').toLowerCase();
  const filter = $('#res-filter .pill-tab.active').dataset.f;
  let residents = DB.get('residents').map(r=> ({...r, approvalStatus: r.approvalStatus || 'approved'}));

  residents = residents.filter(r=>{
    const name = `${r.firstName} ${r.lastName} ${r.id}`.toLowerCase();
    if(search && !name.includes(search)) return false;
    if(filter!=='all' && r.approvalStatus!==filter) return false;
    return true;
  });

  const tbody = document.getElementById('res-tbody');
  if(!residents.length){
    tbody.innerHTML = `<tr class="empty-row"><td colspan="9">No residents found.</td></tr>`;
    return;
  }

  tbody.innerHTML = residents.map(r=>`
    <tr>
      <td><img class="table-avatar" src="${residentPhoto(r)}" alt=""></td>
      <td><strong>${escapeHtml(r.firstName)} ${escapeHtml(r.middleName||'')} ${escapeHtml(r.lastName)} ${escapeHtml(r.suffix||'')}</strong><br><span class="text-muted" style="font-size:.75rem;">${escapeHtml(r.gender)} · ${escapeHtml(r.civilStatus)}</span></td>
      <td>${r.id}</td>
      <td>${escapeHtml(r.contact||'—')}</td>
      <td style="max-width:180px;">${escapeHtml(r.address||'—')}</td>
      <td>${escapeHtml(r.idType||'—')}</td>
      <td>${statusBadge(r.approvalStatus)}</td>
      <td>${fmtDate(r.dateRegistered)}</td>
      <td>
        <div class="row-actions">
          <button class="btn btn-ghost btn-icon" title="View" onclick="viewResident('${r.id}')"><i class="fa-solid fa-eye"></i></button>
          ${role==='admin' && r.approvalStatus==='pending' ? `
            <button class="btn btn-success btn-icon" title="Approve" onclick="approveResident('${r.id}')"><i class="fa-solid fa-check"></i></button>
            <button class="btn btn-danger btn-icon" title="Reject" onclick="rejectResident('${r.id}')"><i class="fa-solid fa-xmark"></i></button>` : ''}
          ${role==='admin' ? `<button class="btn btn-ghost btn-icon" title="Delete" onclick="deleteResident('${r.id}')"><i class="fa-solid fa-trash"></i></button>` : ''}
        </div>
      </td>
    </tr>`).join('');
}

function residentModalHTML(){
  return `
  <div class="modal-overlay" id="resident-modal">
    <div class="modal modal-lg">
      <div class="modal-head"><h3>Register New Resident</h3><button class="modal-close" onclick="closeModal('resident-modal')"><i class="fa-solid fa-xmark"></i></button></div>
      <div class="modal-body">
        <form id="resident-form">
          <fieldset>
            <legend>Step 1 — Government Valid ID (Front & Back)</legend>
            <div class="form-row">
              <div class="form-group">
                <label>Front side of ID</label>
                <div class="file-drop" id="id-drop-front">
                  <input type="file" id="id-upload-front" accept="image/*">
                  <div id="id-drop-front-text"><i class="fa-solid fa-upload"></i> <strong>Click to upload</strong> or drag & drop the front of the ID<br><span class="hint">The resident's ID photo is auto-cropped for the profile picture.</span></div>
                </div>
              </div>
              <div class="form-group">
                <label>Back side of ID</label>
                <div class="file-drop" id="id-drop-back">
                  <input type="file" id="id-upload-back" accept="image/*">
                  <div id="id-drop-back-text"><i class="fa-solid fa-upload"></i> <strong>Click to upload</strong> or drag & drop the back of the ID<br><span class="hint">Helps auto-fill more details.</span></div>
                </div>
              </div>
            </div>
            <div class="preview-box" id="id-preview-box"></div>
            <div id="id-scan-status" class="hint" style="display:none;margin-top:8px;"></div>
            <div class="form-row">
              <div class="form-group">
                <label>ID Type</label>
                <select id="f-idType">
                  <option>PhilSystem ID (National ID)</option>
                  <option>Driver's License</option>
                  <option>UMID</option>
                  <option>Postal ID</option>
                  <option>Voter's ID</option>
                  <option>Passport</option>
                  <option>PhilHealth ID</option>
                  <option>Senior Citizen ID</option>
                  <option>PWD ID</option>
                </select>
              </div>
              <div class="form-group">
                <label>ID Number</label>
                <input type="text" id="f-idNumber" placeholder="e.g. 1234-5678-9012" required>
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend>Step 2 — Personal Information (from ID)</legend>
            <div class="form-row">
              <div class="form-group"><label>First Name</label><input type="text" id="f-firstName" required></div>
              <div class="form-group"><label>Middle Name</label><input type="text" id="f-middleName"></div>
            </div>
            <div class="form-row">
              <div class="form-group"><label>Last Name</label><input type="text" id="f-lastName" required></div>
              <div class="form-group"><label>Suffix (Jr., Sr., III)</label><input type="text" id="f-suffix"></div>
            </div>
            <div class="form-row">
              <div class="form-group"><label>Birthdate</label><input type="date" id="f-birthdate" required></div>
              <div class="form-group"><label>Age</label><input type="text" id="f-age" readonly placeholder="Auto-computed from birthdate"></div>
            </div>
            <div class="form-row">
              <div class="form-group"><label>Gender</label>
                <select id="f-gender"><option>Male</option><option>Female</option></select>
              </div>
              <div class="form-group"><label>Civil Status</label>
                <select id="f-civilStatus"><option>Single</option><option>Married</option><option>Widowed</option><option>Separated</option></select>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group"><label>Contact Number</label><input type="tel" id="f-contact" placeholder="09XXXXXXXXX" required></div>
              <div class="form-group"><label>Occupation</label><input type="text" id="f-occupation" placeholder="e.g. Farmer, Student, Fisherman"></div>
            </div>
            <div class="form-group"><label>Complete Address (Place, from ID)</label><input type="text" id="f-address" placeholder="Purok, Barangay Malitbog, Southern Leyte" required></div>
          </fieldset>
        </form>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick="closeModal('resident-modal')">Cancel</button>
        <button class="btn btn-primary" id="save-resident-btn"><i class="fa-solid fa-floppy-disk"></i> Save Resident</button>
      </div>
    </div>
  </div>`;
}

function residentViewModalHTML(){
  return `
  <div class="modal-overlay" id="resident-view-modal">
    <div class="modal">
      <div class="modal-head"><h3>Resident Profile</h3><button class="modal-close" onclick="closeModal('resident-view-modal')"><i class="fa-solid fa-xmark"></i></button></div>
      <div class="modal-body" id="resident-view-body"></div>
    </div>
  </div>`;
}

let currentIdImage = null;       // front (full ID image)
let currentIdImageBack = null;   // back
let currentProfilePhoto = null;  // 1x1 face crop extracted from the front ID
const ID_DROP_DEFAULT_TEXT = {
  front: `<i class="fa-solid fa-upload"></i> <strong>Click to upload</strong> or drag & drop the front of the ID<br><span class="hint">The resident's ID photo is auto-cropped for the profile picture.</span>`,
  back: `<i class="fa-solid fa-upload"></i> <strong>Click to upload</strong> or drag & drop the back of the ID<br><span class="hint">Helps auto-fill more details.</span>`
};

function setupResidentFormLogic(role){
  setupIdDropZone('front');
  setupIdDropZone('back');
  document.getElementById('f-birthdate').addEventListener('change', updateAgeField);
  document.getElementById('save-resident-btn').addEventListener('click', ()=> saveResident(role));
}

function updateAgeField(){
  const bd = document.getElementById('f-birthdate').value;
  const ageEl = document.getElementById('f-age');
  const age = computeAge(bd);
  ageEl.value = age === null ? '' : `${age} years old`;
}

function computeAge(birthdateStr){
  if(!birthdateStr) return null;
  const bd = new Date(birthdateStr);
  if(isNaN(bd.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - bd.getFullYear();
  const m = today.getMonth() - bd.getMonth();
  if(m < 0 || (m === 0 && today.getDate() < bd.getDate())) age--;
  return age >= 0 ? age : null;
}

function setupIdDropZone(side){
  const drop = document.getElementById(`id-drop-${side}`);
  const input = document.getElementById(`id-upload-${side}`);
  drop.addEventListener('click', ()=> input.click());
  drop.addEventListener('dragover', e=>{ e.preventDefault(); drop.style.background='#DFF5F7'; });
  drop.addEventListener('dragleave', ()=> drop.style.background='');
  drop.addEventListener('drop', e=>{
    e.preventDefault(); drop.style.background='';
    if(e.dataTransfer.files[0]){ input.files = e.dataTransfer.files; handleIdUpload(e.dataTransfer.files[0], side); }
  });
  input.addEventListener('change', e=>{ if(e.target.files[0]) handleIdUpload(e.target.files[0], side); });
}

function renderIdPreviews(){
  let html = '';
  if(currentIdImage){
    html += `
    <div>
      <img src="${currentIdImage}" class="preview-thumb" alt="Front of ID">
      <p class="hint" style="text-align:center;">Front</p>
    </div>
    <div>
      <img src="${currentProfilePhoto || currentIdImage}" class="preview-thumb round" alt="Profile photo">
      <p class="hint" style="text-align:center;">Profile Photo${currentProfilePhoto ? ' (1x1)' : ''}</p>
    </div>`;
  }
  if(currentIdImageBack){
    html += `
    <div>
      <img src="${currentIdImageBack}" class="preview-thumb" alt="Back of ID">
      <p class="hint" style="text-align:center;">Back</p>
    </div>`;
  }
  document.getElementById('id-preview-box').innerHTML = html;
}

async function handleIdUpload(file, side){
  const base64 = await fileToBase64(file);
  if(side==='front'){ currentIdImage = base64; currentProfilePhoto = null; }
  else currentIdImageBack = base64;
  renderIdPreviews();
  document.getElementById(`id-drop-${side}-text`).innerHTML = `<i class="fa-solid fa-circle-check"></i> <strong>${escapeHtml(file.name)}</strong> uploaded`;
  toast(side==='front' ? 'Front ID Uploaded' : 'Back ID Uploaded', side==='front' ? 'Scanning the ID to extract the 1x1 photo and details...' : 'Back of ID uploaded.', 'success');
  scanIdAndAutofill();
}

/* ---------- OCR auto-fill (Tesseract.js) + face-crop profile photo (face-api.js) ---------- */
async function scanIdAndAutofill(){
  if(!currentIdImage && !currentIdImageBack) return;
  const statusEl = document.getElementById('id-scan-status');
  statusEl.style.display = 'block';
  statusEl.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Scanning ID — reading name, birthdate/age, and address...`;

  // 1. Crop the 1x1 ID photo for the profile picture (best-effort, always falls back to the full ID image).
  if(currentIdImage && !currentProfilePhoto){
    try{
      currentProfilePhoto = await extractProfilePhoto(currentIdImage);
      renderIdPreviews();
    }catch(err){ /* keep fallback (full ID image) */ }
  }

  // 2. OCR the text on the ID(s) and auto-fill the form.
  if(typeof Tesseract === 'undefined'){
    statusEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> OCR library unavailable — please fill in the details manually.`;
    return;
  }
  try{
    let text = '';
    if(currentIdImage) text += (await Tesseract.recognize(currentIdImage, 'eng')).data.text + '\n';
    if(currentIdImageBack) text += (await Tesseract.recognize(currentIdImageBack, 'eng')).data.text + '\n';
    const fields = parseIdText(text);
    applyParsedIdFields(fields);
    updateAgeField();
    statusEl.innerHTML = `<i class="fa-solid fa-circle-check"></i> Scan complete — please review the auto-filled name, age, and address before saving.`;
  }catch(err){
    statusEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Couldn't auto-read the ID text — please fill in the details manually.`;
  }
}

/* ---------- Face-crop for the 1x1 profile photo (face-api.js, Tiny Face Detector) ---------- */
let faceApiReady = null;
function loadFaceApiModels(){
  if(faceApiReady) return faceApiReady;
  faceApiReady = (async ()=>{
    if(typeof faceapi === 'undefined') throw new Error('face-api.js not loaded');
    const MODEL_URL = 'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js/weights';
    await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL);
  })();
  return faceApiReady;
}

function loadImageEl(dataUrl){
  return new Promise((resolve, reject)=>{
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = dataUrl;
  });
}

/* Detects the face on the ID and crops a padded, square (1x1) photo around it.
   Falls back to the full ID image if face-api.js/its models can't load or no face is found. */
async function extractProfilePhoto(idFrontDataUrl){
  try{
    await loadFaceApiModels();
    const img = await loadImageEl(idFrontDataUrl);
    const detection = await faceapi.detectSingleFace(img, new faceapi.TinyFaceDetectorOptions());
    if(!detection) return idFrontDataUrl;

    const { x, y, width, height } = detection.box;
    // Pad around the detected face so the crop looks like a proper 1x1 ID photo (head + shoulders).
    const padSides = width * 0.7;
    const padTop = height * 0.8;
    const padBottom = height * 1.3;
    const side = Math.max(width + padSides * 2, height + padTop + padBottom);
    const cx = x + width / 2;
    const cy = y + (height / 2) - ((padBottom - padTop) / 4);
    let sx = Math.min(Math.max(0, cx - side / 2), img.width - side);
    let sy = Math.min(Math.max(0, cy - side / 2), img.height - side);
    sx = Math.max(0, sx); sy = Math.max(0, sy);
    const cropSize = Math.min(side, img.width - sx, img.height - sy);
    if(!(cropSize > 0)) return idFrontDataUrl;

    const canvas = document.createElement('canvas');
    canvas.width = 400; canvas.height = 400;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, 400, 400);
    return canvas.toDataURL('image/jpeg', 0.92);
  }catch(err){
    return idFrontDataUrl; // graceful fallback — use the full ID image as before
  }
}

/* Best-effort text parser for common Philippine gov't ID layouts (national ID, driver's license,
   UMID, postal ID, voter's ID, PhilHealth, senior citizen / PWD ID). */
function parseIdText(rawText){
  const text = rawText.replace(/\r/g, '');
  const lines = text.split('\n').map(l=>l.trim()).filter(Boolean);
  const out = {};

  const grab = (regexes) => {
    for(const re of regexes){
      const m = text.match(re);
      if(m && m[1]) return m[1].trim();
    }
    return '';
  };

  out.lastName = grab([
    /(?:last\s*name|surname)[:\s]+([a-zñ.\- ]+)/i,
    /apelyido[:\s]+([a-zñ.\- ]+)/i
  ]);
  out.firstName = grab([
    /(?:given|first)\s*name[s]?[:\s]+([a-zñ.\- ]+)/i,
    /pangalan[:\s]+([a-zñ.\- ]+)/i
  ]);
  out.middleName = grab([
    /middle\s*name[:\s]+([a-zñ.\- ]+)/i,
    /gitnang\s*(?:apelyido|pangalan)[:\s]+([a-zñ.\- ]+)/i
  ]);
  out.address = grab([
    /(?:permanent|present|home)?\s*address[:\s]+([a-z0-9ñ.,#\- ]+)/i,
    /tirahan[:\s]+([a-z0-9ñ.,#\- ]+)/i,
    /(?:place of birth|birthplace)[:\s]+([a-z0-9ñ.,#\- ]+)/i
  ]);

  const dob = grab([
    /(?:date of birth|birth\s*date|dob)[:\s]+([0-9a-z,\/\- ]+)/i,
    /kapanganakan[:\s]+([0-9a-z,\/\- ]+)/i
  ]);
  if(dob) out.birthdate = normalizeDate(dob);
  if(!out.birthdate){
    const bare = text.match(/\b(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}|\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4})\b/i);
    if(bare) out.birthdate = normalizeDate(bare[0]);
  }
  if(out.birthdate) out.age = computeAge(out.birthdate);

  const sex = grab([/sex[:\s]+(male|female|m|f)\b/i]);
  if(sex) out.gender = /^m/i.test(sex) ? 'Male' : 'Female';

  const idNum = grab([/(?:id no\.?|id number|license no\.?|card no\.?|control no\.?)[:\s]+([a-z0-9\- ]{5,25})/i]);
  if(idNum) out.idNumber = idNum.replace(/\s+/g,'').trim();
  if(!out.idNumber){
    const bareNum = text.match(/\b\d{4}[\- ]\d{4}[\- ]\d{4}\b|\b\d{2,4}[\- ]\d{6,10}\b/);
    if(bareNum) out.idNumber = bareNum[0];
  }

  // If a labelled full name wasn't found, try "LASTNAME, FIRSTNAME MIDDLENAME" pattern common on PH IDs.
  if(!out.lastName && !out.firstName){
    const nameLine = lines.find(l => /^[A-ZÑ.\- ]{4,},\s*[A-ZÑ.\- ]{2,}/.test(l));
    if(nameLine){
      const [last, rest] = nameLine.split(',');
      out.lastName = (last||'').trim();
      const restParts = (rest||'').trim().split(/\s+/);
      out.firstName = restParts.shift() || '';
      out.middleName = restParts.join(' ');
    }
  }

  return out;
}

function normalizeDate(str){
  const cleaned = str.replace(/,/g,'').trim();
  const d = new Date(cleaned);
  if(isNaN(d.getTime())) return '';
  return d.toISOString().slice(0,10);
}

function applyParsedIdFields(fields){
  const map = {
    firstName: 'f-firstName', middleName: 'f-middleName', lastName: 'f-lastName',
    birthdate: 'f-birthdate', gender: 'f-gender', address: 'f-address', idNumber: 'f-idNumber'
  };
  Object.keys(map).forEach(key=>{
    if(!fields[key]) return;
    const el = document.getElementById(map[key]);
    if(el && !el.value.trim()) el.value = fields[key];
  });
}

function openResidentForm(role){
  document.getElementById('resident-form').reset();
  document.getElementById('id-preview-box').innerHTML = '';
  document.getElementById('id-drop-front-text').innerHTML = ID_DROP_DEFAULT_TEXT.front;
  document.getElementById('id-drop-back-text').innerHTML = ID_DROP_DEFAULT_TEXT.back;
  document.getElementById('id-scan-status').style.display = 'none';
  document.getElementById('f-age').value = '';
  currentIdImage = null;
  currentIdImageBack = null;
  currentProfilePhoto = null;
  openModal('resident-modal');
}

function saveResident(role){
  const required = ['f-firstName','f-lastName','f-birthdate','f-contact','f-address','f-idNumber'];
  for(const id of required){
    const el = document.getElementById(id);
    if(!el.value.trim()){ el.focus(); toast('Missing information', 'Please complete all required fields.', 'error'); return; }
  }
  if(!currentIdImage){
    toast('ID Required', "Please upload the resident's government valid ID.", 'error');
    return;
  }

  const resident = {
    id: genId('RES'),
    firstName: document.getElementById('f-firstName').value.trim(),
    middleName: document.getElementById('f-middleName').value.trim(),
    lastName: document.getElementById('f-lastName').value.trim(),
    suffix: document.getElementById('f-suffix').value.trim(),
    birthdate: document.getElementById('f-birthdate').value,
    age: computeAge(document.getElementById('f-birthdate').value),
    gender: document.getElementById('f-gender').value,
    civilStatus: document.getElementById('f-civilStatus').value,
    contact: document.getElementById('f-contact').value.trim(),
    address: document.getElementById('f-address').value.trim(),
    occupation: document.getElementById('f-occupation').value.trim(),
    idType: document.getElementById('f-idType').value,
    idNumber: document.getElementById('f-idNumber').value.trim(),
    idImage: currentIdImage,
    idImageBack: currentIdImageBack,
    photo: currentProfilePhoto || currentIdImage,
    status: 'active',
    approvalStatus: role === 'admin' ? 'approved' : 'pending',
    dateRegistered: nowISO(),
    registeredBy: role
  };

  DB.add('residents', resident);
  DB.log(`${SESSION.name} registered resident "${resident.firstName} ${resident.lastName}"${role==='co-admin' ? ' (pending approval)' : ''}.`, role);
  closeModal('resident-modal');
  toast('Resident Saved', role==='co-admin' ? 'Submitted for Admin approval.' : 'Resident has been registered.', 'success');
  renderResidentsTable(role);
  if(document.getElementById('activity-list')) initDashboard(role);
}

function viewResident(id){
  const r = DB.find('residents', id);
  if(!r) return;
  document.getElementById('resident-view-body').innerHTML = `
    <div style="text-align:center;margin-bottom:18px;">
      <img src="${residentPhoto(r)}" style="width:110px;height:110px;border-radius:50%;object-fit:cover;border:3px solid var(--accent);">
      <h3 style="margin-top:12px;">${escapeHtml(r.firstName)} ${escapeHtml(r.middleName||'')} ${escapeHtml(r.lastName)} ${escapeHtml(r.suffix||'')}</h3>
      <p class="text-muted">${r.id} · ${statusBadge(r.approvalStatus||'approved')}</p>
    </div>
    <div class="divider"></div>
    <div class="form-row">
      <div><label>Birthdate</label><p>${fmtDate(r.birthdate)}</p></div>
      <div><label>Age</label><p>${(r.age!=null && r.age!=='') ? r.age+' years old' : (computeAge(r.birthdate)!=null ? computeAge(r.birthdate)+' years old' : '—')}</p></div>
    </div>
    <div class="form-row">
      <div><label>Gender</label><p>${escapeHtml(r.gender)}</p></div>
      <div><label>Civil Status</label><p>${escapeHtml(r.civilStatus)}</p></div>
    </div>
    <div class="form-row">
      <div><label>Contact</label><p>${escapeHtml(r.contact)}</p></div>
      <div><label>Occupation</label><p>${escapeHtml(r.occupation||'—')}</p></div>
    </div>
    <div class="form-group"><label>Address (Place)</label><p>${escapeHtml(r.address)}</p></div>
    <div class="form-row">
      <div><label>ID Type</label><p>${escapeHtml(r.idType)}</p></div>
      <div><label>ID Number</label><p>${escapeHtml(r.idNumber)}</p></div>
    </div>
    ${r.idImage ? `<div class="form-group"><label>ID Document (Front)</label><img src="${r.idImage}" style="width:100%;border-radius:12px;border:1px solid var(--border);"></div>` : ''}
    ${r.idImageBack ? `<div class="form-group"><label>ID Document (Back)</label><img src="${r.idImageBack}" style="width:100%;border-radius:12px;border:1px solid var(--border);"></div>` : ''}
    <p class="text-muted" style="font-size:.78rem;">Registered ${fmtDate(r.dateRegistered, true)} by ${escapeHtml(r.registeredBy)}</p>
  `;
  openModal('resident-view-modal');
}

function approveResident(id){
  DB.update('residents', id, {approvalStatus:'approved'});
  DB.log(`${SESSION.name} approved resident registration ${id}.`, 'admin');
  toast('Approved', 'Resident registration approved.', 'success');
  renderResidentsTable('admin');
}
async function rejectResident(id){
  const ok = await confirmDialog('Reject Registration?', 'This resident registration will be marked as rejected.', 'Reject');
  if(!ok) return;
  DB.update('residents', id, {approvalStatus:'rejected'});
  DB.log(`${SESSION.name} rejected resident registration ${id}.`, 'admin');
  toast('Rejected', 'Resident registration rejected.', 'warning');
  renderResidentsTable('admin');
}
async function deleteResident(id){
  const ok = await confirmDialog('Delete Resident?', 'This action cannot be undone.', 'Delete');
  if(!ok) return;
  DB.remove('residents', id);
  toast('Deleted', 'Resident record removed.', 'success');
  renderResidentsTable('admin');
}

/* =========================================================
   INVENTORY
   ========================================================= */
function initInventory(role){
  const content = document.getElementById('page-content');
  content.innerHTML = `
    <div class="page-head"><h2>Inventory Management</h2><p>Track items purchased and used by the barangay, with receipts.</p></div>
    <div class="toolbar">
      <div class="search-box"><span class="ico"><i class="fa-solid fa-magnifying-glass"></i></span><input type="text" id="inv-search" placeholder="Search items..."></div>
      <div class="toolbar-actions"><button class="btn btn-primary" id="add-inv-btn"><i class="fa-solid fa-plus"></i> Add Item</button></div>
    </div>
    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Item</th><th>Category</th><th>Qty</th><th>Unit Price</th><th>Total</th><th>Supplier</th><th>Date</th><th>Receipt</th><th>Added By</th><th>Actions</th></tr></thead>
          <tbody id="inv-tbody"></tbody>
        </table>
      </div>
    </div>

    <div class="modal-overlay" id="inv-modal">
      <div class="modal">
        <div class="modal-head"><h3>Add Inventory Item</h3><button class="modal-close" onclick="closeModal('inv-modal')"><i class="fa-solid fa-xmark"></i></button></div>
        <div class="modal-body">
          <form id="inv-form">
            <div class="form-group"><label>Item Name</label><input type="text" id="inv-itemName" required></div>
            <div class="form-row">
              <div class="form-group"><label>Category</label>
                <select id="inv-category"><option>Office Supplies</option><option>Furniture & Fixtures</option><option>Medical & Health</option><option>Tools & Equipment</option><option>Sanitation</option><option>Others</option></select>
              </div>
              <div class="form-group"><label>Unit</label><input type="text" id="inv-unit" placeholder="pcs, box, ream..." value="pcs"></div>
            </div>
            <div class="form-row">
              <div class="form-group"><label>Quantity</label><input type="number" id="inv-quantity" min="1" value="1" required></div>
              <div class="form-group"><label>Unit Price (₱)</label><input type="number" id="inv-unitPrice" min="0" step="0.01" required></div>
            </div>
            <div class="form-row">
              <div class="form-group"><label>Supplier</label><input type="text" id="inv-supplier"></div>
              <div class="form-group"><label>Date Purchased</label><input type="date" id="inv-date" required></div>
            </div>
            <div class="form-group"><label>Notes</label><textarea id="inv-notes" placeholder="Optional notes..."></textarea></div>
            <div class="form-group">
              <label>Receipt (image)</label>
              <div class="file-drop" id="inv-receipt-drop">
                <input type="file" id="inv-receipt-upload" accept="image/*">
                <div id="inv-receipt-text"><i class="fa-solid fa-upload"></i> Click to upload receipt image</div>
              </div>
              <div class="preview-box" id="inv-receipt-preview"></div>
            </div>
          </form>
        </div>
        <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal('inv-modal')">Cancel</button><button class="btn btn-primary" id="save-inv-btn"><i class="fa-solid fa-floppy-disk"></i> Save Item</button></div>
      </div>
    </div>

    <div class="modal-overlay" id="receipt-view-modal">
      <div class="modal">
        <div class="modal-head"><h3>Receipt</h3><button class="modal-close" onclick="closeModal('receipt-view-modal')"><i class="fa-solid fa-xmark"></i></button></div>
        <div class="modal-body" id="receipt-view-body"></div>
      </div>
    </div>
  `;

  let currentReceipt = null;
  const drop = document.getElementById('inv-receipt-drop');
  const rInput = document.getElementById('inv-receipt-upload');
  drop.addEventListener('click', ()=> rInput.click());
  rInput.addEventListener('change', async e=>{
    if(e.target.files[0]){
      currentReceipt = await fileToBase64(e.target.files[0]);
      document.getElementById('inv-receipt-preview').innerHTML = `<img src="${currentReceipt}" class="preview-thumb">`;
      document.getElementById('inv-receipt-text').innerHTML = '<i class="fa-solid fa-circle-check"></i> ' + e.target.files[0].name;
    }
  });

  document.getElementById('add-inv-btn').addEventListener('click', ()=>{
    document.getElementById('inv-form').reset();
    document.getElementById('inv-receipt-preview').innerHTML = '';
    document.getElementById('inv-receipt-text').innerHTML = '<i class="fa-solid fa-upload"></i> Click to upload receipt image';
    currentReceipt = null;
    openModal('inv-modal');
  });

  document.getElementById('save-inv-btn').addEventListener('click', ()=>{
    const name = document.getElementById('inv-itemName').value.trim();
    const price = document.getElementById('inv-unitPrice').value;
    const date = document.getElementById('inv-date').value;
    if(!name || !price || !date){ toast('Missing information', 'Please complete all required fields.', 'error'); return; }
    const item = {
      id: genId('INV'),
      itemName: name,
      category: document.getElementById('inv-category').value,
      unit: document.getElementById('inv-unit').value || 'pcs',
      quantity: Number(document.getElementById('inv-quantity').value || 1),
      unitPrice: Number(price),
      supplier: document.getElementById('inv-supplier').value.trim(),
      datePurchased: date,
      notes: document.getElementById('inv-notes').value.trim(),
      receiptImage: currentReceipt,
      addedBy: role
    };
    DB.add('inventory', item);
    DB.log(`${SESSION.name} added inventory item "${item.itemName}".`, role);
    closeModal('inv-modal');
    toast('Item Added', 'Inventory item has been saved.', 'success');
    renderInventoryTable(role);
  });

  document.getElementById('inv-search').addEventListener('input', ()=> renderInventoryTable(role));
  renderInventoryTable(role);
}

function renderInventoryTable(role){
  const search = (document.getElementById('inv-search').value || '').toLowerCase();
  let items = DB.get('inventory');
  if(search) items = items.filter(i=> i.itemName.toLowerCase().includes(search) || (i.supplier||'').toLowerCase().includes(search));

  const tbody = document.getElementById('inv-tbody');
  if(!items.length){ tbody.innerHTML = `<tr class="empty-row"><td colspan="10">No inventory items found.</td></tr>`; return; }

  tbody.innerHTML = items.map(i=>`
    <tr>
      <td><strong>${escapeHtml(i.itemName)}</strong>${i.notes?`<br><span class="text-muted" style="font-size:.75rem;">${escapeHtml(i.notes)}</span>`:''}</td>
      <td><span class="badge badge-info">${escapeHtml(i.category)}</span></td>
      <td>${i.quantity} ${escapeHtml(i.unit)}</td>
      <td>₱${Number(i.unitPrice).toLocaleString(undefined,{minimumFractionDigits:2})}</td>
      <td><strong>₱${(i.quantity*i.unitPrice).toLocaleString(undefined,{minimumFractionDigits:2})}</strong></td>
      <td>${escapeHtml(i.supplier||'—')}</td>
      <td>${fmtDate(i.datePurchased)}</td>
      <td>${i.receiptImage ? `<button class="btn btn-outline btn-sm" onclick="viewReceipt('${i.id}')"><i class="fa-solid fa-file-invoice"></i> View</button>` : '<span class="text-muted">None</span>'}</td>
      <td><span class="badge badge-accent">${escapeHtml(i.addedBy)}</span></td>
      <td><div class="row-actions"><button class="btn btn-ghost btn-icon" title="Delete" onclick="deleteInventory('${i.id}')"><i class="fa-solid fa-trash"></i></button></div></td>
    </tr>`).join('');
}

function viewReceipt(id){
  const i = DB.find('inventory', id);
  document.getElementById('receipt-view-body').innerHTML = `
    <h4 style="margin-bottom:10px;">${escapeHtml(i.itemName)}</h4>
    <img src="${i.receiptImage}" style="width:100%;border-radius:12px;border:1px solid var(--border);">`;
  openModal('receipt-view-modal');
}
async function deleteInventory(id){
  const ok = await confirmDialog('Delete Item?', 'This inventory item will be permanently removed.', 'Delete');
  if(!ok) return;
  DB.remove('inventory', id);
  toast('Deleted', 'Inventory item removed.', 'success');
  renderInventoryTable(document.body.dataset.role);
}

/* =========================================================
   ANNOUNCEMENTS
   ========================================================= */
function initAnnouncement(role){
  const content = document.getElementById('page-content');
  content.innerHTML = `
    <div class="page-head"><h2>Announcements</h2><p>${role==='co-admin' ? 'Announcements you create require Admin approval before being published to residents.' : 'Create and manage barangay announcements, reports, and assistance programs.'}</p></div>
    <div class="toolbar">
      <div class="search-box"><span class="ico"><i class="fa-solid fa-magnifying-glass"></i></span><input type="text" id="ann-search" placeholder="Search announcements..."></div>
      <div class="toolbar-actions">
        <div class="pill-tabs" id="ann-filter">
          <button class="pill-tab active" data-f="all">All</button>
          <button class="pill-tab" data-f="news">News</button>
          <button class="pill-tab" data-f="assistance">Assistance</button>
          <button class="pill-tab" data-f="report">Reports</button>
        </div>
        <button class="btn btn-primary" id="add-ann-btn"><i class="fa-solid fa-plus"></i> New Announcement</button>
      </div>
    </div>
    <div class="card"><div class="table-wrap">
      <table>
        <thead><tr><th>Announcement</th><th>Category</th><th>Status</th><th>Created By</th><th>Date</th><th>Actions</th></tr></thead>
        <tbody id="ann-tbody"></tbody>
      </table>
    </div></div>

    <div class="modal-overlay" id="ann-modal">
      <div class="modal modal-lg">
        <div class="modal-head"><h3>Create Announcement</h3><button class="modal-close" onclick="closeModal('ann-modal')"><i class="fa-solid fa-xmark"></i></button></div>
        <div class="modal-body">
          <form id="ann-form">
            <div class="form-group"><label>Title</label><input type="text" id="ann-title" required></div>
            <div class="form-group"><label>Category</label>
              <select id="ann-category"><option value="news">News</option><option value="assistance">Assistance</option><option value="report">Report</option></select>
            </div>
            <div class="form-group"><label>Content</label><textarea id="ann-content" rows="5" required placeholder="Write the announcement details..."></textarea></div>
            <div class="form-group">
              <label>Image (optional)</label>
              <div class="file-drop" id="ann-img-drop"><input type="file" id="ann-img-upload" accept="image/*"><div id="ann-img-text"><i class="fa-solid fa-upload"></i> Click to upload an image</div></div>
              <div class="preview-box" id="ann-img-preview"></div>
            </div>
          </form>
        </div>
        <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal('ann-modal')">Cancel</button><button class="btn btn-primary" id="save-ann-btn"><i class="fa-solid fa-bullhorn"></i> Publish</button></div>
      </div>
    </div>
  `;

  let currentImg = null;
  document.getElementById('ann-img-drop').addEventListener('click', ()=> document.getElementById('ann-img-upload').click());
  document.getElementById('ann-img-upload').addEventListener('change', async e=>{
    if(e.target.files[0]){
      currentImg = await fileToBase64(e.target.files[0]);
      document.getElementById('ann-img-preview').innerHTML = `<img src="${currentImg}" class="preview-thumb">`;
      document.getElementById('ann-img-text').innerHTML = '<i class="fa-solid fa-circle-check"></i> ' + e.target.files[0].name;
    }
  });

  document.getElementById('add-ann-btn').addEventListener('click', ()=>{
    document.getElementById('ann-form').reset();
    document.getElementById('ann-img-preview').innerHTML='';
    document.getElementById('ann-img-text').innerHTML='<i class="fa-solid fa-upload"></i> Click to upload an image';
    currentImg = null;
    openModal('ann-modal');
  });

  document.getElementById('save-ann-btn').addEventListener('click', ()=>{
    const title = document.getElementById('ann-title').value.trim();
    const contentTxt = document.getElementById('ann-content').value.trim();
    if(!title || !contentTxt){ toast('Missing information', 'Please complete all required fields.', 'error'); return; }
    const ann = {
      id: genId('ANN'),
      title, content: contentTxt,
      category: document.getElementById('ann-category').value,
      image: currentImg,
      status: role==='admin' ? 'approved' : 'pending',
      createdBy: SESSION.name, createdByRole: role,
      dateCreated: nowISO(),
      datePosted: role==='admin' ? nowISO() : null
    };
    DB.add('announcements', ann);
    DB.log(`${SESSION.name} created announcement "${title}"${role==='co-admin'?' (pending approval)':''}.`, role);
    closeModal('ann-modal');
    toast('Announcement Saved', role==='co-admin' ? 'Submitted for Admin approval.' : 'Announcement published.', 'success');
    renderAnnouncementsTable(role);
  });

  document.getElementById('ann-search').addEventListener('input', ()=> renderAnnouncementsTable(role));
  $all('#ann-filter .pill-tab').forEach(b=>b.addEventListener('click', ()=>{
    $all('#ann-filter .pill-tab').forEach(x=>x.classList.remove('active')); b.classList.add('active'); renderAnnouncementsTable(role);
  }));

  renderAnnouncementsTable(role);
}

function renderAnnouncementsTable(role){
  const search = (document.getElementById('ann-search').value||'').toLowerCase();
  const filter = $('#ann-filter .pill-tab.active').dataset.f;
  let list = DB.get('announcements');
  if(search) list = list.filter(a=> a.title.toLowerCase().includes(search));
  if(filter!=='all') list = list.filter(a=> a.category===filter);

  const tbody = document.getElementById('ann-tbody');
  if(!list.length){ tbody.innerHTML = `<tr class="empty-row"><td colspan="6">No announcements found.</td></tr>`; return; }

  tbody.innerHTML = list.map(a=>`
    <tr>
      <td style="max-width:320px;"><strong>${escapeHtml(a.title)}</strong><br><span class="text-muted" style="font-size:.78rem;">${escapeHtml(a.content.slice(0,90))}${a.content.length>90?'…':''}</span></td>
      <td><span class="badge badge-accent">${escapeHtml(a.category)}</span></td>
      <td>${statusBadge(a.status)}</td>
      <td>${escapeHtml(a.createdBy)} <span class="text-muted">(${escapeHtml(a.createdByRole)})</span></td>
      <td>${fmtDate(a.dateCreated)}</td>
      <td><div class="row-actions">
        ${role==='admin' && a.status==='pending' ? `<button class="btn btn-success btn-icon" title="Approve" onclick="approveAnnouncement('${a.id}')"><i class="fa-solid fa-check"></i></button><button class="btn btn-danger btn-icon" title="Reject" onclick="rejectAnnouncement('${a.id}')"><i class="fa-solid fa-xmark"></i></button>`:''}
        <button class="btn btn-ghost btn-icon" title="Delete" onclick="deleteAnnouncement('${a.id}')"><i class="fa-solid fa-trash"></i></button>
      </div></td>
    </tr>`).join('');
}
function approveAnnouncement(id){
  DB.update('announcements', id, {status:'approved', datePosted: nowISO()});
  DB.log(`${SESSION.name} approved announcement ${id}.`, 'admin');
  toast('Approved', 'Announcement is now live.', 'success');
  renderAnnouncementsTable('admin');
}
async function rejectAnnouncement(id){
  const ok = await confirmDialog('Reject Announcement?', 'This announcement will not be published.', 'Reject');
  if(!ok) return;
  DB.update('announcements', id, {status:'rejected'});
  toast('Rejected', 'Announcement rejected.', 'warning');
  renderAnnouncementsTable('admin');
}
async function deleteAnnouncement(id){
  const ok = await confirmDialog('Delete Announcement?', 'This cannot be undone.', 'Delete');
  if(!ok) return;
  DB.remove('announcements', id);
  toast('Deleted', 'Announcement removed.', 'success');
  renderAnnouncementsTable(document.body.dataset.role);
}

/* =========================================================
   OFFICIALS (SK & Barangay) — shared logic, different collection
   ========================================================= */
function initOfficials(collection, role){
  const isSK = collection === 'skOfficials';
  const content = document.getElementById('page-content');
  const residents = DB.get('residents').filter(r=> (r.approvalStatus||'approved')==='approved');

  content.innerHTML = `
    <div class="page-head"><h2>${isSK?'SK Officials':'Barangay Officials'}</h2><p>${role==='admin' ? `Manage ${isSK?'SK':'Barangay'} officials selected from registered residents.` : `View current ${isSK?'SK':'Barangay'} officials.`}</p></div>
    <div class="toolbar">
      <div class="search-box"><span class="ico"><i class="fa-solid fa-magnifying-glass"></i></span><input type="text" id="off-search" placeholder="Search officials..."></div>
      ${role==='admin' ? `<div class="toolbar-actions"><button class="btn btn-primary" id="add-off-btn"><i class="fa-solid fa-plus"></i> Add Official</button></div>` : ''}
    </div>
    <div class="card"><div class="table-wrap">
      <table>
        <thead><tr><th>Photo</th><th>Name</th><th>Position</th><th>Status</th><th>Term</th>${role==='admin'?'<th>Actions</th>':''}</tr></thead>
        <tbody id="off-tbody"></tbody>
      </table>
    </div></div>

    ${role==='admin' ? `
    <div class="modal-overlay" id="off-modal">
      <div class="modal">
        <div class="modal-head"><h3>Add ${isSK?'SK':'Barangay'} Official</h3><button class="modal-close" onclick="closeModal('off-modal')"><i class="fa-solid fa-xmark"></i></button></div>
        <div class="modal-body">
          <form id="off-form">
            <div class="form-group"><label>Select Registered Resident</label>
              <select id="off-resident">${residents.map(r=>`<option value="${r.id}">${escapeHtml(r.firstName)} ${escapeHtml(r.lastName)}</option>`).join('') || '<option value="">No approved residents yet</option>'}</select>
            </div>
            <div class="form-group"><label>Position</label>
              <input type="text" id="off-position" placeholder="${isSK? 'e.g. SK Chairperson, SK Kagawad' : 'e.g. Punong Barangay, Barangay Kagawad, Secretary'}" required>
            </div>
            <div class="form-group"><label>Status</label>
              <select id="off-status"><option value="running">Running (Candidate)</option><option value="elected">Elected (Officially Serving)</option></select>
            </div>
            <div class="form-row">
              <div class="form-group"><label>Term Start</label><input type="date" id="off-start"></div>
              <div class="form-group"><label>Term End</label><input type="date" id="off-end"></div>
            </div>
          </form>
        </div>
        <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal('off-modal')">Cancel</button><button class="btn btn-primary" id="save-off-btn"><i class="fa-solid fa-floppy-disk"></i> Save Official</button></div>
      </div>
    </div>` : ''}
  `;

  if(role==='admin'){
    document.getElementById('add-off-btn').addEventListener('click', ()=>{
      document.getElementById('off-form').reset();
      openModal('off-modal');
    });
    document.getElementById('save-off-btn').addEventListener('click', ()=>{
      const residentId = document.getElementById('off-resident').value;
      const position = document.getElementById('off-position').value.trim();
      if(!residentId || !position){ toast('Missing information', 'Please select a resident and enter a position.', 'error'); return; }
      const record = {
        id: genId(isSK?'SK':'BO'),
        residentId, position,
        status: document.getElementById('off-status').value,
        termStart: document.getElementById('off-start').value,
        termEnd: document.getElementById('off-end').value
      };
      DB.add(collection, record);
      DB.log(`${SESSION.name} added ${residentName(residentId)} as ${position}.`, role);
      closeModal('off-modal');
      toast('Official Added', 'Record has been saved.', 'success');
      renderOfficialsTable(collection, role);
    });
  }

  document.getElementById('off-search').addEventListener('input', ()=> renderOfficialsTable(collection, role));
  renderOfficialsTable(collection, role);
}

function renderOfficialsTable(collection, role){
  const search = (document.getElementById('off-search').value||'').toLowerCase();
  let list = DB.get(collection);
  const tbody = document.getElementById('off-tbody');
  const rows = list.map(o=>{
    const r = DB.find('residents', o.residentId);
    return {...o, _r:r};
  }).filter(o=>{
    if(!search) return true;
    const name = o._r ? `${o._r.firstName} ${o._r.lastName}`.toLowerCase() : '';
    return name.includes(search) || o.position.toLowerCase().includes(search);
  });

  if(!rows.length){ tbody.innerHTML = `<tr class="empty-row"><td colspan="${role==='admin'?5:4}">No officials recorded yet.</td></tr>`; return; }

  tbody.innerHTML = rows.map(o=>`
    <tr>
      <td><img class="table-avatar" src="${o._r ? residentPhoto(o._r) : ''}" alt=""></td>
      <td><strong>${o._r ? escapeHtml(o._r.firstName+' '+o._r.lastName) : 'Unknown'}</strong></td>
      <td>${escapeHtml(o.position)}</td>
      <td>${statusBadge(o.status)}</td>
      <td>${o.termStart?fmtDate(o.termStart):'—'} – ${o.termEnd?fmtDate(o.termEnd):'—'}</td>
      ${role==='admin' ? `<td><div class="row-actions"><button class="btn btn-ghost btn-icon" title="Delete" onclick="deleteOfficial('${collection}','${o.id}')"><i class="fa-solid fa-trash"></i></button></div></td>`:''}
    </tr>`).join('');
}
async function deleteOfficial(collection, id){
  const ok = await confirmDialog('Remove Official?', 'This record will be removed from the roster.', 'Remove');
  if(!ok) return;
  DB.remove(collection, id);
  toast('Removed', 'Official record removed.', 'success');
  renderOfficialsTable(collection, 'admin');
}

/* =========================================================
   FILES (document templates)
   ========================================================= */
function initFiles(role){
  const content = document.getElementById('page-content');
  content.innerHTML = `
    <div class="page-head"><h2>Document Files</h2><p>${role==='co-admin' ? 'Files you upload require Admin approval before residents can access them.' : 'Manage downloadable barangay document templates (Clearance, Indigency, etc.)'}</p></div>
    <div class="toolbar">
      <div class="search-box"><span class="ico"><i class="fa-solid fa-magnifying-glass"></i></span><input type="text" id="file-search" placeholder="Search files..."></div>
      <div class="toolbar-actions"><button class="btn btn-primary" id="add-file-btn"><i class="fa-solid fa-plus"></i> Upload File</button></div>
    </div>
    <div class="card"><div class="table-wrap">
      <table>
        <thead><tr><th>Title</th><th>Category</th><th>File</th><th>Status</th><th>Uploaded By</th><th>Date</th><th>Actions</th></tr></thead>
        <tbody id="file-tbody"></tbody>
      </table>
    </div></div>

    <div class="modal-overlay" id="file-modal">
      <div class="modal">
        <div class="modal-head"><h3>Upload Document Template</h3><button class="modal-close" onclick="closeModal('file-modal')"><i class="fa-solid fa-xmark"></i></button></div>
        <div class="modal-body">
          <form id="file-form">
            <div class="form-group"><label>Title</label><input type="text" id="file-title" placeholder="e.g. Barangay Clearance" required></div>
            <div class="form-group"><label>Category</label>
              <select id="file-category"><option>Clearance</option><option>Certificate</option><option>Form</option><option>Permit</option><option>Others</option></select>
            </div>
            <div class="form-group"><label>Description</label><textarea id="file-desc" rows="3" placeholder="Short description of this document..."></textarea></div>
            <div class="form-group">
              <label>File (PDF, DOC, or Image)</label>
              <div class="file-drop" id="file-drop"><input type="file" id="file-upload" accept=".pdf,.doc,.docx,image/*"><div id="file-drop-text"><i class="fa-solid fa-upload"></i> Click to upload file</div></div>
            </div>
          </form>
        </div>
        <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal('file-modal')">Cancel</button><button class="btn btn-primary" id="save-file-btn"><i class="fa-solid fa-floppy-disk"></i> Save File</button></div>
      </div>
    </div>
  `;

  let currentFile = null, currentFileName = '';
  document.getElementById('file-drop').addEventListener('click', ()=> document.getElementById('file-upload').click());
  document.getElementById('file-upload').addEventListener('change', async e=>{
    if(e.target.files[0]){
      currentFile = await fileToBase64(e.target.files[0]);
      currentFileName = e.target.files[0].name;
      document.getElementById('file-drop-text').innerHTML = '<i class="fa-solid fa-circle-check"></i> ' + currentFileName;
    }
  });

  document.getElementById('add-file-btn').addEventListener('click', ()=>{
    document.getElementById('file-form').reset();
    document.getElementById('file-drop-text').innerHTML = '<i class="fa-solid fa-upload"></i> Click to upload file';
    currentFile = null; currentFileName = '';
    openModal('file-modal');
  });

  document.getElementById('save-file-btn').addEventListener('click', ()=>{
    const title = document.getElementById('file-title').value.trim();
    if(!title){ toast('Missing information', 'Please enter a title.', 'error'); return; }
    const file = {
      id: genId('FIL'), title,
      category: document.getElementById('file-category').value,
      description: document.getElementById('file-desc').value.trim(),
      fileData: currentFile, fileName: currentFileName || (title.toLowerCase().replace(/\s+/g,'-')+'.pdf'),
      status: role==='admin' ? 'approved':'pending',
      uploadedBy: role, dateUploaded: nowISO()
    };
    DB.add('files', file);
    DB.log(`${SESSION.name} uploaded file "${title}"${role==='co-admin'?' (pending approval)':''}.`, role);
    closeModal('file-modal');
    toast('File Saved', role==='co-admin' ? 'Submitted for Admin approval.' : 'File uploaded successfully.', 'success');
    renderFilesTable(role);
  });

  document.getElementById('file-search').addEventListener('input', ()=> renderFilesTable(role));
  renderFilesTable(role);
}

function renderFilesTable(role){
  const search = (document.getElementById('file-search').value||'').toLowerCase();
  let list = DB.get('files');
  if(search) list = list.filter(f=> f.title.toLowerCase().includes(search));
  const tbody = document.getElementById('file-tbody');
  if(!list.length){ tbody.innerHTML = `<tr class="empty-row"><td colspan="7">No files uploaded yet.</td></tr>`; return; }
  tbody.innerHTML = list.map(f=>`
    <tr>
      <td><strong>${escapeHtml(f.title)}</strong><br><span class="text-muted" style="font-size:.78rem;">${escapeHtml(f.description||'')}</span></td>
      <td><span class="badge badge-info">${escapeHtml(f.category)}</span></td>
      <td><i class="fa-solid fa-file-lines"></i> ${escapeHtml(f.fileName)}</td>
      <td>${statusBadge(f.status)}</td>
      <td><span class="badge badge-accent">${escapeHtml(f.uploadedBy)}</span></td>
      <td>${fmtDate(f.dateUploaded)}</td>
      <td><div class="row-actions">
        ${role==='admin' && f.status==='pending' ? `<button class="btn btn-success btn-icon" title="Approve" onclick="approveFile('${f.id}')"><i class="fa-solid fa-check"></i></button><button class="btn btn-danger btn-icon" title="Reject" onclick="rejectFile('${f.id}')"><i class="fa-solid fa-xmark"></i></button>`:''}
        <button class="btn btn-ghost btn-icon" title="Delete" onclick="deleteFile('${f.id}')"><i class="fa-solid fa-trash"></i></button>
      </div></td>
    </tr>`).join('');
}
function approveFile(id){ DB.update('files', id, {status:'approved'}); toast('Approved','File is now available to residents.','success'); renderFilesTable('admin'); }
async function rejectFile(id){
  const ok = await confirmDialog('Reject File?', 'This file will not be published.', 'Reject'); if(!ok) return;
  DB.update('files', id, {status:'rejected'}); toast('Rejected','File rejected.','warning'); renderFilesTable('admin');
}
async function deleteFile(id){
  const ok = await confirmDialog('Delete File?', 'This cannot be undone.', 'Delete'); if(!ok) return;
  DB.remove('files', id); toast('Deleted','File removed.','success'); renderFilesTable(document.body.dataset.role);
}

/* =========================================================
   SCAN VALID ID's (Co-Admin only)
   ========================================================= */
function initScanId(){
  const content = document.getElementById('page-content');
  content.innerHTML = `
    <div class="page-head"><h2>Scan Valid ID's</h2><p>Digitize resident government IDs here, then use them during Resident Registration.</p></div>
    <div class="card" style="max-width:640px;margin-bottom:24px;">
      <div class="card-head"><h3><i class="fa-solid fa-camera"></i> Scan New ID</h3></div>
      <div class="file-drop" id="scan-drop">
        <input type="file" id="scan-upload" accept="image/*" capture="environment">
        <div id="scan-drop-text"><i class="fa-solid fa-upload"></i> <strong>Click to upload / capture</strong> a government valid ID<br><span class="hint">Supports camera capture on mobile devices.</span></div>
      </div>
      <div class="preview-box" id="scan-preview"></div>
      <button class="btn btn-primary btn-block" style="margin-top:16px;" id="save-scan-btn" disabled><i class="fa-solid fa-floppy-disk"></i> Save Scanned ID</button>
    </div>

    <div class="card">
      <div class="card-head"><h3><i class="fa-solid fa-box-archive"></i> Scanned ID Archive</h3></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Preview</th><th>Scanned By</th><th>Date</th><th>Used in Registration</th><th>Actions</th></tr></thead>
        <tbody id="scan-tbody"></tbody>
      </table></div>
    </div>
  `;

  let currentScan = null;
  const drop = document.getElementById('scan-drop');
  const input = document.getElementById('scan-upload');
  drop.addEventListener('click', ()=> input.click());
  input.addEventListener('change', async e=>{
    if(e.target.files[0]){
      currentScan = await fileToBase64(e.target.files[0]);
      document.getElementById('scan-preview').innerHTML = `<img src="${currentScan}" class="preview-thumb">`;
      document.getElementById('scan-drop-text').innerHTML = '<i class="fa-solid fa-circle-check"></i> ' + e.target.files[0].name;
      document.getElementById('save-scan-btn').disabled = false;
    }
  });
  document.getElementById('save-scan-btn').addEventListener('click', ()=>{
    if(!currentScan) return;
    const rec = { id: genId('SCAN'), idImage: currentScan, dateScanned: nowISO(), scannedBy: SESSION.name, used:false };
    DB.add('scannedIds', rec);
    DB.log(`${SESSION.name} scanned a valid ID document.`, 'co-admin');
    toast('ID Scanned', 'Saved to the scanned ID archive.', 'success');
    document.getElementById('scan-preview').innerHTML=''; document.getElementById('scan-drop-text').innerHTML = '<i class="fa-solid fa-upload"></i> <strong>Click to upload / capture</strong> a government valid ID<br><span class="hint">Supports camera capture on mobile devices.</span>';
    document.getElementById('save-scan-btn').disabled = true;
    currentScan = null;
    renderScanTable();
  });

  renderScanTable();
}
function renderScanTable(){
  const list = DB.get('scannedIds');
  const tbody = document.getElementById('scan-tbody');
  if(!list.length){ tbody.innerHTML = `<tr class="empty-row"><td colspan="5">No scanned ID's yet.</td></tr>`; return; }
  tbody.innerHTML = list.map(s=>`
    <tr>
      <td><img src="${s.idImage}" style="width:70px;height:46px;object-fit:cover;border-radius:6px;border:1px solid var(--border);"></td>
      <td>${escapeHtml(s.scannedBy)}</td>
      <td>${fmtDate(s.dateScanned, true)}</td>
      <td>${s.used ? statusBadge('approved') : '<span class="badge badge-warning">Not yet used</span>'}</td>
      <td><div class="row-actions"><button class="btn btn-ghost btn-icon" title="Delete" onclick="deleteScan('${s.id}')"><i class="fa-solid fa-trash"></i></button></div></td>
    </tr>`).join('');
}
async function deleteScan(id){
  const ok = await confirmDialog('Delete Scan?', 'This scanned ID will be removed from the archive.', 'Delete');
  if(!ok) return;
  DB.remove('scannedIds', id);
  toast('Deleted', 'Scanned ID removed.', 'success');
  renderScanTable();
}

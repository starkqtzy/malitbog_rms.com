/* ===================================================================
   sidebar.js — renders sidebar / topbar / footer for Admin & Co-Admin
   =================================================================== */

const NAV_ITEMS = {
  admin: [
    { page:'dashboard',   label:'Dashboard',            icon:'<i class="fa-solid fa-chart-line"></i>', href:'dashboard.html' },
    { page:'registration',label:'Resident Registration',icon:'<i class="fa-solid fa-file-invoice"></i>', href:'registration.html' },
    { page:'inventory',   label:'Inventory',             icon:'<i class="fa-solid fa-box"></i>', href:'inventory.html' },
    { page:'announcement',label:'Announcement',          icon:'<i class="fa-solid fa-bullhorn"></i>', href:'announcement.html' },
    { page:'sk',          label:'SK Officials',          icon:'<i class="fa-solid fa-graduation-cap"></i>', href:'sk-officials.html' },
    { page:'bo',          label:'Barangay Officials',    icon:'<i class="fa-solid fa-landmark"></i>', href:'barangay-officials.html' },
    { page:'files',       label:'Files',                 icon:'<i class="fa-solid fa-folder-open"></i>', href:'files.html' }
  ],
  'co-admin': [
    { page:'dashboard',   label:'Dashboard',            icon:'<i class="fa-solid fa-chart-line"></i>', href:'dashboard.html' },
    { page:'registration',label:'Resident Registration',icon:'<i class="fa-solid fa-file-invoice"></i>', href:'registration.html' },
    { page:'inventory',   label:'Inventory',             icon:'<i class="fa-solid fa-box"></i>', href:'inventory.html' },
    { page:'announcement',label:'Announcement',          icon:'<i class="fa-solid fa-bullhorn"></i>', href:'announcement.html' },
    { page:'sk',          label:'SK Officials',          icon:'<i class="fa-solid fa-graduation-cap"></i>', href:'sk-officials.html' },
    { page:'bo',          label:'Barangay Officials',    icon:'<i class="fa-solid fa-landmark"></i>', href:'barangay-officials.html' },
    { page:'files',       label:'Files',                 icon:'<i class="fa-solid fa-folder-open"></i>', href:'files.html' },
    { page:'scan',        label:"Scan Valid ID's",       icon:'<i class="fa-solid fa-id-card"></i>', href:'scan-id.html' }
  ]
};

function pendingCounts(){
  return {
    registration: DB.get('residents').filter(r=>r.approvalStatus==='pending').length,
    announcement: DB.get('announcements').filter(a=>a.status==='pending').length,
    files: DB.get('files').filter(f=>f.status==='pending').length
  };
}

function renderSidebar(role, activePage){
  const session = role === 'admin' ? Auth.guard('admin') : Auth.guard('co-admin');
  if(!session) return null;

  const items = NAV_ITEMS[role];
  const counts = pendingCounts();
  const roleLabel = role === 'admin' ? 'Administrator' : 'Co-Administrator';

  const navHtml = items.map(it=>{
    let badge = '';
    if(role==='co-admin'){
      if(it.page==='registration' && counts.registration) badge = `<span class="count">${counts.registration}</span>`;
      if(it.page==='announcement' && counts.announcement) badge = `<span class="count">${counts.announcement}</span>`;
      if(it.page==='files' && counts.files) badge = `<span class="count">${counts.files}</span>`;
    }
    if(role==='admin'){
      if(it.page==='registration' && counts.registration) badge = `<span class="count">${counts.registration}</span>`;
      if(it.page==='announcement' && counts.announcement) badge = `<span class="count">${counts.announcement}</span>`;
      if(it.page==='files' && counts.files) badge = `<span class="count">${counts.files}</span>`;
    }
    return `<a href="${it.href}" class="${it.page===activePage?'active':''}"><span class="ico">${it.icon}</span><span>${it.label}</span>${badge}</a>`;
  }).join('');

  const photo = session.photo || `https://ui-avatars.com/api/?background=53D2DC&color=1B4A6B&bold=true&name=${encodeURIComponent(session.name)}`;

  const sidebarEl = document.getElementById('sidebar');
  sidebarEl.innerHTML = `
    <div class="sidebar-brand">
      <div class="slogo">BM</div>
      <div class="stext">
        <strong>Barangay Malitbog</strong>
        <span>${role==='admin'?'Admin Panel':'Co-Admin Panel'}</span>
      </div>
    </div>
    <div class="sidebar-user">
      <img src="${photo}" alt="${escapeHtml(session.name)}">
      <div>
        <div class="u-name">${escapeHtml(session.name)}</div>
        <div class="u-role">${roleLabel}</div>
      </div>
    </div>
    <nav class="sidebar-nav">${navHtml}</nav>
    <div class="sidebar-foot">
      <button class="sidebar-logout" id="logout-btn"><span class="ico"><i class="fa-solid fa-right-from-bracket"></i></span> Logout</button>
    </div>
  `;

  document.getElementById('logout-btn').addEventListener('click', async ()=>{
    const ok = await confirmDialog('Log out?', 'You will be signed out of the ' + roleLabel + ' panel.', 'Log Out');
    if(ok){ Auth.logout(); window.location.href = 'index.html'; }
  });

  return session;
}

function renderTopbar(title, subtitle){
  const topbarEl = document.getElementById('topbar');
  const session = Auth.getSession();
  const photo = (session && session.photo) || `https://ui-avatars.com/api/?background=26648E&color=fff&bold=true&name=${encodeURIComponent(session?session.name:'U')}`;
  topbarEl.innerHTML = `
    <div class="topbar-left">
      <button class="hamburger" id="hamburger-btn"><i class="fa-solid fa-bars"></i></button>
      <div>
        <h1>${escapeHtml(title)}</h1>
        ${subtitle?`<div class="topbar-sub">${escapeHtml(subtitle)}</div>`:''}
      </div>
    </div>
    <div class="topbar-right">
      <button class="topbar-bell" title="Notifications"><i class="fa-solid fa-bell"></i><span class="dot"></span></button>
      <div class="topbar-chip">
        <img src="${photo}" alt="">
        <div>
          <div class="tc-name">${escapeHtml(session?session.name:'')}</div>
          <div class="tc-role">${escapeHtml(session?session.role:'')}</div>
        </div>
      </div>
    </div>
  `;

  const hamburger = document.getElementById('hamburger-btn');
  const sidebar = document.getElementById('sidebar');
  let overlay = document.getElementById('overlay-bg');
  if(!overlay){
    overlay = document.createElement('div');
    overlay.id = 'overlay-bg';
    overlay.className = 'overlay-bg';
    document.body.appendChild(overlay);
  }
  hamburger.addEventListener('click', ()=>{
    sidebar.classList.toggle('open');
    overlay.classList.toggle('active');
  });
  overlay.addEventListener('click', ()=>{
    sidebar.classList.remove('open');
    overlay.classList.remove('active');
  });
}

function renderDashFooter(){
  const el = document.getElementById('footer');
  if(!el) return;
  el.innerHTML = FOOTER_HTML();
}

/* Shared footer markup used by Admin, Co-Admin, and Resident interfaces */
function FOOTER_HTML(){
  const year = new Date().getFullYear();
  return `
  <div class="footer-top">
    <div class="footer-brand">
      <div class="flogo">BM</div>
      <div>
        <h4>Barangay Malitbog Residential Management System</h4>
        <p>An integrated digital platform for resident records, announcements, official rosters, and document requests of Barangay Malitbog, Southern Leyte.</p>
      </div>
    </div>
    <div>
      <h5>Quick Links</h5>
      <ul>
        <li><a href="#">About the Barangay</a></li>
        <li><a href="#">Announcements</a></li>
        <li><a href="#">Document Requests</a></li>
        <li><a href="#">Officials Directory</a></li>
      </ul>
    </div>
    <div>
      <h5>Resources</h5>
      <ul>
        <li><a href="#">Privacy Policy</a></li>
        <li><a href="#">Terms of Use</a></li>
        <li><a href="#">Data Protection Notice</a></li>
        <li><a href="#">FAQs</a></li>
      </ul>
    </div>
    <div>
      <h5>Contact Us</h5>
      <ul class="footer-contact">
        <li><i class="fa-solid fa-location-dot"></i> Barangay Hall, Malitbog, Southern Leyte, Philippines</li>
        <li><i class="fa-solid fa-phone"></i> (053) 000-0000</li>
        <li><i class="fa-solid fa-envelope"></i> barangaymalitbog.rms@gmail.com</li>
        <li><i class="fa-solid fa-clock"></i> Mon–Fri, 8:00 AM – 5:00 PM</li>
      </ul>
    </div>
  </div>
  <div class="footer-bottom">
    &copy; ${year} <span>Barangay Malitbog, Southern Leyte</span> — Residential Management System. All rights reserved.
  </div>`;
}

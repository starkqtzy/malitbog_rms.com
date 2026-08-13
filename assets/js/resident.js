/* ===================================================================
   resident.js — logic for the Resident landing-page portal
   =================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  DB.init();
  setupResidentNav();
  renderFooterResident();
  renderHomeStats();
  renderAnnouncementsPublic('all');
  renderDocsPublic();
  renderOfficialsPublic('bo');
  renderFAQAccordion();
  setupContactForm();
});

function setupResidentNav(){
  const btn = document.getElementById('r-menu-btn');
  const menu = document.getElementById('r-mobile-menu');
  if(btn){
    btn.addEventListener('click', ()=> menu.classList.toggle('open'));
  }
  $all('.r-mobile-menu a, .r-links a').forEach(a=>{
    a.addEventListener('click', ()=> menu && menu.classList.remove('open'));
  });

  // scrollspy-lite: highlight nav link matching visible section
  const sections = $all('main section[id]');
  const navLinks = $all('.r-links a, .r-mobile-menu a');
  window.addEventListener('scroll', ()=>{
    let current = sections[0] ? sections[0].id : '';
    sections.forEach(sec=>{
      if(window.scrollY >= sec.offsetTop - 120) current = sec.id;
    });
    navLinks.forEach(l=>{
      l.classList.toggle('active', l.getAttribute('href') === '#'+current);
    });
  });
}

function renderFooterResident(){
  const el = document.getElementById('footer');
  if(el) el.innerHTML = FOOTER_HTML();
}

function renderHomeStats(){
  const el = document.getElementById('home-stats');
  if(!el) return;
  const residents = DB.get('residents').filter(r=>(r.approvalStatus||'approved')==='approved').length;
  const officials = DB.get('barangayOfficials').length + DB.get('skOfficials').length;
  const announcements = DB.get('announcements').filter(a=>a.status==='approved').length;
  const files = DB.get('files').filter(f=>f.status==='approved').length;
  el.innerHTML = `
    <div><strong>${residents}+</strong><span>Registered Residents</span></div>
    <div><strong>${officials}</strong><span>Barangay &amp; SK Officials</span></div>
    <div><strong>${announcements}</strong><span>Active Announcements</span></div>
    <div><strong>${files}</strong><span>Downloadable Forms</span></div>
  `;
}

/* ---------- Announcements ---------- */
function renderAnnouncementsPublic(filter){
  const wrap = document.getElementById('ann-grid');
  if(!wrap) return;
  let list = DB.get('announcements').filter(a=>a.status==='approved');
  if(filter !== 'all') list = list.filter(a=>a.category===filter);
  list.sort((a,b)=> new Date(b.datePosted||b.dateCreated) - new Date(a.datePosted||a.dateCreated));

  if(!list.length){
    wrap.innerHTML = `<p class="text-muted text-center" style="grid-column:1/-1;">No announcements in this category yet.</p>`;
    return;
  }
  const icons = {news:'<i class="fa-solid fa-newspaper"></i>', assistance:'<i class="fa-solid fa-handshake"></i>', report:'<i class="fa-solid fa-clipboard-list"></i>'};
  wrap.innerHTML = list.map(a=>`
    <div class="ann-card">
      <div class="ann-img">${a.image ? `<img src="${a.image}">` : icons[a.category]||'<i class="fa-solid fa-bullhorn"></i>'}</div>
      <div class="ann-body">
        <span class="badge badge-accent">${escapeHtml(a.category)}</span>
        <h4>${escapeHtml(a.title)}</h4>
        <p>${escapeHtml(a.content.slice(0,120))}${a.content.length>120?'…':''}</p>
        <div class="ann-meta"><span><i class="fa-solid fa-calendar-days"></i> ${fmtDate(a.datePosted||a.dateCreated)}</span><span>${escapeHtml(a.createdBy||'Barangay Office')}</span></div>
      </div>
    </div>`).join('');
}

/* ---------- Docs / Files ---------- */
function renderDocsPublic(){
  const wrap = document.getElementById('docs-grid');
  if(!wrap) return;
  const list = DB.get('files').filter(f=>f.status==='approved');
  if(!list.length){ wrap.innerHTML = `<p class="text-muted text-center" style="grid-column:1/-1;">No document templates available yet.</p>`; return; }
  wrap.innerHTML = list.map(f=>`
    <div class="doc-card">
      <div class="doc-icon"><i class="fa-solid fa-file-lines"></i></div>
      <h4>${escapeHtml(f.title)}</h4>
      <p>${escapeHtml(f.description||'Official barangay document template.')}</p>
      <div class="doc-foot">
        <span class="badge badge-info">${escapeHtml(f.category)}</span>
        <button class="btn btn-outline btn-sm" onclick="downloadFile('${f.id}')"><i class="fa-solid fa-download"></i> Download</button>
      </div>
    </div>`).join('');
}
function downloadFile(id){
  const f = DB.find('files', id);
  if(!f) return;
  if(!f.fileData){ toast('No File Attached', 'This is a sample template placeholder — the Admin has not attached an actual file yet.', 'warning'); return; }
  const a = document.createElement('a');
  a.href = f.fileData; a.download = f.fileName || (f.title+'.pdf');
  document.body.appendChild(a); a.click(); a.remove();
  toast('Download Started', f.title, 'success');
}

/* ---------- Officials ---------- */
function renderOfficialsPublic(which){
  const wrap = document.getElementById('off-grid');
  if(!wrap) return;
  const collection = which === 'sk' ? 'skOfficials' : 'barangayOfficials';
  const list = DB.get(collection).filter(o=>o.status==='elected');
  if(!list.length){ wrap.innerHTML = `<p class="text-muted text-center" style="grid-column:1/-1;">No officials recorded yet.</p>`; return; }
  wrap.innerHTML = list.map(o=>{
    const r = DB.find('residents', o.residentId);
    return `
    <div class="off-card">
      <img class="off-photo" src="${r?residentPhotoPublic(r):''}" alt="">
      <h4>${r?escapeHtml(r.firstName+' '+r.lastName):'Unknown'}</h4>
      <span>${escapeHtml(o.position)}</span>
      <small>${o.termStart?fmtDate(o.termStart):''} – ${o.termEnd?fmtDate(o.termEnd):''}</small>
    </div>`;
  }).join('');
}
function residentPhotoPublic(r){
  return r.photo || `https://ui-avatars.com/api/?background=EAF6F8&color=26648E&bold=true&name=${encodeURIComponent(r.firstName+' '+r.lastName)}`;
}
function setOfficialsTab(which, btn){
  $all('.off-tabs .pill-tab').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  renderOfficialsPublic(which);
}
function setAnnFilter(cat, btn){
  $all('.ann-filter .pill-tab').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  renderAnnouncementsPublic(cat);
}

/* ---------- FAQ accordion (static content) ---------- */
function renderFAQAccordion(){
  const wrap = document.getElementById('faq-list');
  if(!wrap) return;
  const faqs = [
    { q:'How do I request a Barangay Clearance?', a:'Visit the Docs File section to review requirements, then proceed to the Barangay Hall with a valid ID for processing and release.' },
    { q:'How can I register as a resident?', a:'Resident registration is processed on-site by the Barangay Admin or Co-Admin office using your government-issued ID. Please visit the Barangay Hall.' },
    { q:'How do I get updates on relief and assistance programs?', a:'Check the Announcement section regularly — assistance programs are posted there as soon as they become available.' },
    { q:'Who do I contact for concerns or complaints?', a:'Use the message form below to send your concern directly to the Barangay Admin and Co-Admin team.' }
  ];
  wrap.innerHTML = faqs.map(f=>`<details><summary>${escapeHtml(f.q)}</summary><p>${escapeHtml(f.a)}</p></details>`).join('');
}

/* ---------- Contact / message form (received by Admin & Co-Admin) ---------- */
function setupContactForm(){
  const form = document.getElementById('contact-form');
  if(!form) return;
  form.addEventListener('submit', e=>{
    e.preventDefault();
    const name = document.getElementById('c-name').value.trim();
    const contact = document.getElementById('c-contact').value.trim();
    const subject = document.getElementById('c-subject').value.trim();
    const message = document.getElementById('c-message').value.trim();
    if(!name || !message){ toast('Missing information', 'Please enter your name and message.', 'error'); return; }
    DB.add('messages', { id: genId('MSG'), name, contact, subject: subject||'General Inquiry', message, status:'unread', reply:'', date: nowISO() });
    DB.log(`New resident message received from ${name}.`, 'resident');
    toast('Message Sent', 'The Barangay Admin/Co-Admin team will get back to you soon.', 'success');
    form.reset();
  });
}

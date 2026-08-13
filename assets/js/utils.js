/* ===================================================================
   utils.js — shared helper functions used across all interfaces
   =================================================================== */

/* ---------- ID / date helpers ---------- */
function genId(prefix){
  return (prefix||'ID') + '-' + Date.now().toString(36).toUpperCase() + Math.floor(Math.random()*900+100);
}
function nowISO(){ return new Date().toISOString(); }
function fmtDate(iso, withTime){
  if(!iso) return '—';
  const d = new Date(iso);
  const opts = {year:'numeric', month:'short', day:'numeric'};
  if(withTime){ opts.hour='2-digit'; opts.minute='2-digit'; }
  return d.toLocaleDateString('en-PH', opts);
}
function timeAgo(iso){
  const diff = (Date.now() - new Date(iso).getTime())/1000;
  if(diff < 60) return 'just now';
  if(diff < 3600) return Math.floor(diff/60)+'m ago';
  if(diff < 86400) return Math.floor(diff/3600)+'h ago';
  if(diff < 604800) return Math.floor(diff/86400)+'d ago';
  return fmtDate(iso);
}
function escapeHtml(str){
  if(str === undefined || str === null) return '';
  return String(str).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}
function initials(name){
  if(!name) return '?';
  return name.split(' ').filter(Boolean).slice(0,2).map(n=>n[0].toUpperCase()).join('');
}

/* ---------- File -> Base64 ---------- */
function fileToBase64(file){
  return new Promise((resolve, reject)=>{
    if(!file){ resolve(null); return; }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/* ---------- Toast notifications ---------- */
function ensureToastStack(){
  let stack = document.getElementById('toast-stack');
  if(!stack){
    stack = document.createElement('div');
    stack.id = 'toast-stack';
    document.body.appendChild(stack);
  }
  return stack;
}
function toast(title, msg, type){
  type = type || 'info';
  const stack = ensureToastStack();
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  const iconClass = type==='success' ? 'fa-circle-check' : type==='error' ? 'fa-circle-xmark' : type==='warning' ? 'fa-triangle-exclamation' : 'fa-circle-info';
  el.innerHTML = `<div style="font-size:1.1rem;line-height:1"><i class="fa-solid ${iconClass}"></i></div><div><strong>${escapeHtml(title)}</strong><p>${escapeHtml(msg||'')}</p></div>`;
  stack.appendChild(el);
  setTimeout(()=>{ el.style.transition='opacity .3s, transform .3s'; el.style.opacity='0'; el.style.transform='translateX(30px)'; setTimeout(()=>el.remove(), 300); }, 3400);
}

/* ---------- Modal system ---------- */
function openModal(id){
  const m = document.getElementById(id);
  if(m) m.classList.add('active');
  document.body.style.overflow='hidden';
}
function closeModal(id){
  const m = document.getElementById(id);
  if(m) m.classList.remove('active');
  document.body.style.overflow='';
}
document.addEventListener('click', (e)=>{
  if(e.target.classList && e.target.classList.contains('modal-overlay')){
    e.target.classList.remove('active');
    document.body.style.overflow='';
  }
});

/* ---------- Confirm dialog (returns Promise<boolean>) ---------- */
function confirmDialog(title, message, okLabel){
  return new Promise((resolve)=>{
    let overlay = document.getElementById('confirm-overlay');
    if(overlay) overlay.remove();
    overlay = document.createElement('div');
    overlay.id = 'confirm-overlay';
    overlay.className = 'modal-overlay active';
    overlay.innerHTML = `
      <div class="modal" style="max-width:400px;text-align:center;">
        <div class="modal-body" style="padding:30px 24px;">
          <div class="confirm-icon"><i class="fa-solid fa-circle-question"></i></div>
          <h3 style="margin-bottom:8px;">${escapeHtml(title)}</h3>
          <p class="text-muted" style="font-size:.87rem;">${escapeHtml(message)}</p>
          <div style="display:flex;gap:10px;margin-top:22px;">
            <button class="btn btn-ghost btn-block" id="confirm-cancel">Cancel</button>
            <button class="btn btn-danger btn-block" id="confirm-ok">${escapeHtml(okLabel||'Confirm')}</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    overlay.querySelector('#confirm-cancel').onclick = ()=>{ overlay.remove(); resolve(false); };
    overlay.querySelector('#confirm-ok').onclick = ()=>{ overlay.remove(); resolve(true); };
  });
}

/* ---------- Small query helpers ---------- */
function $(sel, ctx){ return (ctx||document).querySelector(sel); }
function $all(sel, ctx){ return Array.from((ctx||document).querySelectorAll(sel)); }

/* ---------- Status badge renderer ---------- */
function statusBadge(status){
  const map = {
    pending:  ['badge-warning','Pending'],
    approved: ['badge-success','Approved'],
    rejected: ['badge-danger','Rejected'],
    active:   ['badge-success','Active'],
    inactive: ['badge-danger','Inactive'],
    running:  ['badge-info','Running'],
    elected:  ['badge-success','Elected'],
    unread:   ['badge-warning','Unread'],
    read:     ['badge-info','Read'],
    posted:   ['badge-success','Posted']
  };
  const [cls,label] = map[status] || ['badge-info', status];
  return `<span class="badge ${cls}">${label}</span>`;
}

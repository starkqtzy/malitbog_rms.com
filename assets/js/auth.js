/* ===================================================================
   auth.js — login / logout / session guard for Admin & Co-Admin
   =================================================================== */

const SESSION_KEY = 'brgy_session_v1';

const Auth = {
  login(email, password, expectedRole){
    const users = DB.get('users');
    const user = users.find(u => u.email.toLowerCase() === String(email).toLowerCase() && u.password === password);
    if(!user) return { ok:false, msg:'Invalid email or password.' };
    if(expectedRole && user.role !== expectedRole){
      return { ok:false, msg:`This account is not registered as ${expectedRole==='admin'?'an Admin':'a Co-Admin'}.` };
    }
    const session = { userId:user.id, role:user.role, name:user.name, email:user.email, photo:user.photo, loginAt: nowISO() };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    DB.log(`${user.name} (${user.role}) logged in.`, user.role);
    return { ok:true, session };
  },
  logout(){
    const s = this.getSession();
    if(s) DB.log(`${s.name} (${s.role}) logged out.`, s.role);
    sessionStorage.removeItem(SESSION_KEY);
  },
  getSession(){
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  },
  guard(requiredRole){
    const s = this.getSession();
    const loginPage = requiredRole === 'admin' ? '../admin/index.html' : '../co-admin/index.html';
    if(!s || s.role !== requiredRole){
      window.location.href = loginPage;
      return null;
    }
    return s;
  }
};

function setupLoginForm(formId, role, redirectUrl){
  const form = document.getElementById(formId);
  if(!form) return;
  const errBox = document.getElementById('auth-error');
  form.addEventListener('submit', function(e){
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    const btn = form.querySelector('button[type="submit"]');
    const originalHTML = btn.innerHTML;
    btn.innerHTML = '<span class="spinner"></span> Signing in...';
    btn.disabled = true;

    setTimeout(()=>{
      const result = Auth.login(email, password, role);
      if(result.ok){
        if(errBox) errBox.classList.remove('active');
        btn.innerHTML = '<i class="fa-solid fa-check"></i> Success! Redirecting...';
        setTimeout(()=>{ window.location.href = redirectUrl; }, 500);
      } else {
        btn.innerHTML = originalHTML;
        btn.disabled = false;
        if(errBox){
          errBox.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> ' + result.msg;
          errBox.classList.add('active');
        } else {
          toast('Login failed', result.msg, 'error');
        }
      }
    }, 500);
  });
}

function togglePasswordField(inputId, toggleBtnId){
  const input = document.getElementById(inputId);
  const btn = document.getElementById(toggleBtnId);
  if(!input || !btn) return;
  btn.innerHTML = '<i class="fa-solid fa-eye"></i>';
  btn.addEventListener('click', ()=>{
    const isPw = input.type === 'password';
    input.type = isPw ? 'text' : 'password';
    btn.innerHTML = isPw ? '<i class="fa-solid fa-eye-slash"></i>' : '<i class="fa-solid fa-eye"></i>';
  });
}

import { supabase } from './supabase-client.js';
import { getUser, isAdmin, signOut } from './auth.js';

export async function renderNav() {
  const nav = document.getElementById('top-nav');
  if (!nav) return;
  const user = await getUser();
  const links = [
    `<a href="index.html">상품</a>`,
    user ? `<a href="orders.html">내 결제내역</a>` : '',
    user && isAdmin(user) ? `<a href="admin.html">관리자</a>` : '',
  ].filter(Boolean).join('');
  const right = user
    ? `<span class="nav-user">${user.email}</span>
       <button id="logout-btn" class="btn-text">로그아웃</button>`
    : `<a href="login.html">로그인</a>
       <a href="signup.html" class="btn-primary-sm">회원가입</a>`;
  nav.innerHTML = `
    <div class="nav-inner">
      <a href="index.html" class="brand">🛍️ Goods Shop</a>
      <div class="nav-links">${links}</div>
      <div class="nav-auth">${right}</div>
    </div>
  `;
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      await signOut();
      location.href = 'index.html';
    });
  }
}

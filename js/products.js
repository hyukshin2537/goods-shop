import { supabase } from './supabase-client.js';
import { getUser } from './auth.js';
import { startCheckout } from './checkout.js';

export async function loadProducts() {
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data;
}

function fmt(n) {
  return n.toLocaleString('ko-KR') + '원';
}

export async function renderProducts(targetId = 'product-list') {
  const list = document.getElementById(targetId);
  if (!list) return;
  list.innerHTML = '<p class="muted">상품 불러오는 중...</p>';
  try {
    const products = await loadProducts();
    list.innerHTML = products.map(p => `
      <article class="product-card">
        <div class="product-thumb" style="background:${p.bg_color}">
          <span class="emoji">${p.emoji}</span>
        </div>
        <div class="product-body">
          <h3>${p.name}</h3>
          <p class="desc">${p.description}</p>
          <div class="product-foot">
            <strong class="price">${fmt(p.price)}</strong>
            <button class="btn-primary buy-btn" data-id="${p.id}">구매</button>
          </div>
        </div>
      </article>
    `).join('');

    list.querySelectorAll('.buy-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id;
        const product = products.find(x => x.id === id);
        const user = await getUser();
        if (!user) {
          alert('로그인이 필요합니다.');
          location.href = 'login.html';
          return;
        }
        btn.disabled = true;
        try {
          await startCheckout(product, user);
        } catch (e) {
          alert('결제 시작 중 오류: ' + (e.message || e));
          btn.disabled = false;
        }
      });
    });
  } catch (e) {
    list.innerHTML = `<p class="error">상품을 불러오지 못했습니다: ${e.message || e}</p>`;
  }
}

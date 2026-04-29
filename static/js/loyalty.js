let redeemCart = [];


fetch('/order')
  .then(r => r.text())
  .then(html => {
    // We need the catalogue — add a JSON endpoint instead (see app.py below)
  });

fetch('/api/catalogue')
  .then(r => r.json())
  .then(catalogue => {
    const grid = document.getElementById('redeemGrid');
    for (const [category, products] of Object.entries(catalogue)) {
        const heading = document.createElement('h3');
        heading.textContent = category;
        heading.style.cssText = 'text-align:left; color:var(--green); margin-top:24px;';
        grid.appendChild(heading);

        products.forEach(p => {
            if (!p.in_stock) return;
            const card = document.createElement('div');
            card.className = 'redeem-card';
            card.innerHTML = `
                <img src="/static/images/products/${p.image}" onerror="this.src='/static/images/products/placeholder.png'">
                <div class="redeem-card-body">
                    <span class="redeem-name">${p.name}</span>
                    <span class="redeem-pts">${p.points_price} pts</span>
                    <button class="redeem-btn small" onclick='addToRedeemCart(${JSON.stringify(p)})'>Add</button>
                </div>
            `;
            grid.appendChild(card);
        });
    }
  });

function addToRedeemCart(product) {
    const existing = redeemCart.find(i => i.product_id === product.id);
    if (existing) { existing.qty++; }
    else { redeemCart.push({ product_id: product.id, name: product.name, points_price: product.points_price, qty: 1 }); }
    renderRedeemCart();
}

function renderRedeemCart() {
    const cart = document.getElementById('redeemCart');
    const items = document.getElementById('redeemCartItems');
    const total = document.getElementById('redeemTotal');
    if (redeemCart.length === 0) { cart.style.display = 'none'; return; }
    cart.style.display = 'block';
    items.innerHTML = redeemCart.map(i =>
        `<div class="redeem-cart-row">
            <span>${i.name} x${i.qty}</span>
            <span>${i.points_price * i.qty} pts</span>
         </div>`
    ).join('');
    total.textContent = redeemCart.reduce((s, i) => s + i.points_price * i.qty, 0);
}

function clearRedeemCart() { redeemCart = []; renderRedeemCart(); }

function submitRedemption() {
    fetch('/order/redeem-points', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: redeemCart, fulfillment: 'collection' })
    })
    .then(r => r.json())
    .then(data => {
        if (data.success) {
            document.getElementById('redeemMsg').textContent = `Order placed! You have ${data.points_remaining} points left.`;
            clearRedeemCart();
            document.getElementById('progressFill').style.width = Math.min((data.points_remaining / 500) * 100, 100) + '%';
        } else {
            document.getElementById('redeemMsg').textContent = data.error || 'Something went wrong.';
        }
    });
}
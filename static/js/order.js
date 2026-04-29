var basket = {};
var modalProductId = null;
var productCatalogue = {};

document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.product-card').forEach(function (card) {
        var id = parseInt(card.dataset.id);
        productCatalogue[id] = {
            name: card.querySelector('.card-name').textContent,
            price: card.dataset.price,
            img: card.dataset.img
        };
    });
});

function openModal(card) {
    modalProductId = parseInt(card.dataset.id);

    document.getElementById('modalImg').src          = card.dataset.img;
    document.getElementById('modalImg').alt          = card.dataset.name;
    document.getElementById('modalName').textContent   = card.querySelector('.card-name').textContent;
    document.getElementById('modalPrice').textContent  = 'Price: ' + card.dataset.price;
    document.getElementById('modalDescription').textContent = card.dataset.description;

    var existingQty = basket[modalProductId];
    document.getElementById('modalQty').textContent =
        (existingQty !== undefined) ? existingQty : 1;

    var avail = card.dataset.available === 'true';
    var availEl = document.getElementById('modalAvailability');
    availEl.innerHTML =
        '<span class="avail-dot ' + (avail ? 'available' : 'unavailable') + '"></span>' +
        '<span class="avail-label">' + (avail ? 'Available' : 'Unavailable') + '</span>';

    document.getElementById('modalOverlay').classList.add('open');
    document.body.style.overflow = 'hidden';
}

function closeModal() {
    document.getElementById('modalOverlay').classList.remove('open');
    document.body.style.overflow = '';
    modalProductId = null;
}

document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
        closeModal();
        closeOrderSummary();
        closeFulfillmentModal();
    }
});

function changeQty(delta) {
    var el = document.getElementById('modalQty');
    var current = parseInt(el.textContent) || 1;
    var next = Math.max(0, current + delta);
    el.textContent = next;
}

function addFromModal() {
    if (modalProductId === null) return;

    var card = document.querySelector('.product-card[data-id="' + modalProductId + '"]');
    if (card && card.dataset.available === 'false') { closeModal(); return; }

    var qty = parseInt(document.getElementById('modalQty').textContent) || 0;

    if (qty === 0) {
        delete basket[modalProductId];
    } else {
        basket[modalProductId] = qty;
    }

    updateCardState(modalProductId);
    updateBasket();
    closeModal();
}

function quickAdd(productId, btn) {
    var card = document.querySelector('.product-card[data-id="' + productId + '"]');
    if (card && card.classList.contains('out-of-stock')) return;
    basket[productId] = (basket[productId] || 0) + 1;
    updateCardState(productId);
    updateBasket();
}

function updateCardState(productId) {
    var card = document.querySelector('.product-card[data-id="' + productId + '"]');
    if (!card) return;

    var qty = basket[productId] || 0;
    card.classList.toggle('in-basket', qty > 0);

    var badge = card.querySelector('.card-qty-badge');
    if (qty > 0) {
        if (!badge) {
            badge = document.createElement('span');
            badge.className = 'card-qty-badge';
            card.appendChild(badge);
        }
        badge.textContent = qty;
    } else {
        if (badge) badge.remove();
    }
}

function updateBasket() {
    var bar     = document.getElementById('basketBar');
    var summary = document.getElementById('basketSummary');
    var input   = document.getElementById('selectedIds');

    var ids = Object.keys(basket).filter(function (id) { return basket[id] > 0; });
    var totalItems = ids.reduce(function (sum, id) { return sum + basket[id]; }, 0);

    if (totalItems > 0) {
        bar.classList.add('visible');
        summary.innerHTML = '<span>' + totalItems + ' item' + (totalItems > 1 ? 's' : '') + '</span> in order';
        input.value = JSON.stringify(
            ids.reduce(function (obj, id) { obj[id] = basket[id]; return obj; }, {})
        );
    } else {
        bar.classList.remove('visible');
        input.value = '';
    }
}

function cancelOrder() {
    Object.keys(basket).forEach(function(id) {
        basket[id] = 0;
        updateCardState(id);
    });
    basket = {};
    updateBasket();
}

function handleSearch() {
    var q = document.getElementById('searchInput').value.toLowerCase().trim();
    document.querySelectorAll('.product-card').forEach(function (card) {
        var name = card.dataset.name || '';
        card.style.display = (!q || name.includes(q)) ? '' : 'none';
    });
    document.querySelectorAll('.category').forEach(function (cat) {
        var hasVisible = Array.from(cat.querySelectorAll('.product-card')).some(function (c) {
            return c.style.display !== 'none';
        });
        cat.style.display = hasVisible ? '' : 'none';
    });
}

function scrollRow(rowId, dir) {
    var row = document.getElementById(rowId);
    if (row) row.scrollBy({ left: dir * 370, behavior: 'smooth' });
}

function openOrderSummary() {
    var ids = Object.keys(basket).filter(function (id) { return basket[id] > 0; });
    if (ids.length === 0) return;

    var listEl = document.getElementById('orderSummaryList');
    var totalEl = document.getElementById('orderSummaryTotal');
    listEl.innerHTML = '';

    var grandTotal = 0;

    ids.forEach(function (id) {
        var qty = basket[id];
        var info = productCatalogue[id];
        if (!info) {
            var card = document.querySelector('.product-card[data-id="' + id + '"]');
            if (card) {
                info = {
                    name: card.querySelector('.card-name').textContent,
                    price: card.dataset.price,
                    img: card.dataset.img
                };
                productCatalogue[id] = info;
            }
        }
        if (!info) return;

        var priceNum = parseFloat(String(info.price).replace(/[^0-9.]/g, ''));
        var lineTotal = priceNum * qty;
        grandTotal += lineTotal;

        var row = document.createElement('div');
        row.className = 'os-row';
        row.innerHTML =
            '<img class="os-thumb" src="' + info.img + '" alt="' + info.name + '">' +
            '<div class="os-info">' +
                '<div class="os-name">' + info.name + '</div>' +
                '<div class="os-qty">Qty: ' + qty + ' kg</div>' +
            '</div>' +
            '<div class="os-price">£' + lineTotal.toFixed(2) + '</div>';
        listEl.appendChild(row);
    });

    totalEl.textContent = '£' + grandTotal.toFixed(2);
    document.getElementById('orderSummaryOverlay').classList.add('open');
    document.body.style.overflow = 'hidden';
}

function closeOrderSummary() {
    document.getElementById('orderSummaryOverlay').classList.remove('open');
    document.body.style.overflow = '';
}

function openFulfillmentModal() {
    closeOrderSummary();
    document.getElementById('fulfillmentOverlay').classList.add('open');
    document.body.style.overflow = 'hidden';
}

function closeFulfillmentModal() {
    document.getElementById('fulfillmentOverlay').classList.remove('open');
    document.body.style.overflow = '';
}

function backToSummary() {
    closeFulfillmentModal();
    openOrderSummary();
}

function proceedToStripe(fulfillmentType) {
    closeFulfillmentModal();

    var ids = Object.keys(basket).filter(function (id) { return basket[id] > 0; });
    var lineItems = ids.map(function (id) {
        var qty = basket[id];
        var info = productCatalogue[id];
        if (!info) {
            var card = document.querySelector('.product-card[data-id="' + id + '"]');
            if (card) info = { name: card.querySelector('.card-name').textContent, price: card.dataset.price, img: card.dataset.img };
        }
        var priceNum = Math.round(parseFloat(String(info.price).replace(/[^0-9.]/g, '')) * 100); // pence
        return {
            name: info.name,
            unitAmount: priceNum,
            qty: qty
        };
    });

    lineItems._fulfillment = fulfillmentType;

    fetch('/order/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            items: lineItems,
            fulfillment: fulfillmentType
        })
    })
    .then(function (res) { return res.json(); })
    .then(function (data) {
        if (data.checkout_url) {
            window.location.href = data.checkout_url;
        } else if (data.error) {
            alert('Checkout error: ' + data.error);
        }
    })
    .catch(function (err) {
        console.error('Stripe session error:', err);
        alert('Unable to start checkout. Please try again.');
    });
}

function checkAndProceedDelivery() {
    if (!userHasAddress) {
        if (confirm('You have no delivery address saved. Click OK to go to Account Settings to add one, or Cancel to go back.')) {
            window.location.href = '/accountsettings';
        }
        return;
    }
    proceedToStripe('delivery');
}
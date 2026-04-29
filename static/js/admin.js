var addImageFilename = '';
var editImageFilename = '';

function setupImagePicker(fileInputId, previewId, labelId, onUpload) {
    var input = document.getElementById(fileInputId);
    var newInput = input.cloneNode(true);
    input.parentNode.replaceChild(newInput, input);

    newInput.addEventListener('change', function() {
        if (!newInput.files[0]) return;
        var formData = new FormData();
        formData.append('image', newInput.files[0]);
        document.getElementById(labelId).textContent = 'Uploading...';
        fetch('/admin/inventory/upload-image', { method: 'POST', body: formData })
            .then(r => r.json())
            .then(data => {
                if (data.success) {
                    var preview = document.getElementById(previewId);
                    preview.src = '/static/images/products/' + data.filename;
                    preview.style.display = 'block';
                    document.getElementById(labelId).textContent = data.filename;
                    onUpload(data.filename);
                } else {
                    document.getElementById(labelId).textContent = 'Upload failed — try again';
                }
            });
    });
}

function toggleStock(productId, btn) {
    fetch('/admin/inventory/toggle/' + productId, { method: 'POST' })
        .then(r => r.json())
        .then(data => {
            var row = document.getElementById('row-' + productId);
            var badge = row.querySelector('.stock-badge');
            badge.textContent = data.in_stock ? 'In Stock' : 'Out of Stock';
            badge.className = 'stock-badge ' + (data.in_stock ? 'in-stock' : 'out-stock');
            btn.textContent = data.in_stock ? 'Mark Unavailable' : 'Mark Available';
        });
}

function deleteProduct(productId) {
    if (!confirm('Delete this product?')) return;
    fetch('/admin/inventory/delete/' + productId, { method: 'POST' })
        .then(r => r.json())
        .then(data => {
            if (data.success) document.getElementById('row-' + productId).remove();
        });
}

function openEditModal(id, name, price, pointsPrice, category, image) {
    document.getElementById('editProductId').value = id;
    document.getElementById('editName').value = name;
    document.getElementById('editPrice').value = price;
    document.getElementById('editPointsPrice').value = pointsPrice;
    document.getElementById('editCategory').value = category;

    editImageFilename = image;
    var preview = document.getElementById('editImagePreview');
    var label = document.getElementById('editDropLabel');
    if (image && image !== 'placeholder.png') {
        preview.src = '/static/images/products/' + image;
        preview.style.display = 'block';
        label.textContent = image;
    } else {
        preview.style.display = 'none';
        label.textContent = 'No image chosen';
    }
    document.getElementById('editImageFile').value = '';

    setupImagePicker('editImageFile', 'editImagePreview', 'editDropLabel',
        function(filename) { editImageFilename = filename; });

    document.getElementById('editOverlay').classList.add('open');
}

function closeEditModal() { document.getElementById('editOverlay').classList.remove('open'); }

function submitEdit() {
    var id = document.getElementById('editProductId').value;
    fetch('/admin/inventory/edit/' + id, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            product_name: document.getElementById('editName').value,
            price: parseFloat(document.getElementById('editPrice').value),
            points_price: parseInt(document.getElementById('editPointsPrice').value),
            category: document.getElementById('editCategory').value,
            image: editImageFilename
        })
    }).then(r => r.json()).then(data => {
        if (data.success) location.reload();
    });
}

function openAddModal() {
    addImageFilename = '';
    document.getElementById('addDropLabel').textContent = 'No image chosen';
    document.getElementById('addImagePreview').style.display = 'none';
    document.getElementById('addImageFile').value = '';

    fetch('/admin/inventory/categories')
        .then(r => r.json())
        .then(categories => {
            var select = document.getElementById('addCategory');
            select.innerHTML = '<option value="" disabled selected>Select a category</option>';
            categories.forEach(function(cat) {
                var opt = document.createElement('option');
                opt.value = cat;
                opt.textContent = cat;
                select.appendChild(opt);
            });
        });

    setupImagePicker('addImageFile', 'addImagePreview', 'addDropLabel',
        function(filename) { addImageFilename = filename; });

    document.getElementById('addOverlay').classList.add('open');
}

function closeAddModal() { document.getElementById('addOverlay').classList.remove('open'); }

function submitAdd() {
    fetch('/admin/inventory/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            product_name: document.getElementById('addName').value,
            price: parseFloat(document.getElementById('addPrice').value),
            points_price: parseInt(document.getElementById('addPointsPrice').value),

            category: document.getElementById('addCategory').value,
            image: addImageFilename || 'placeholder.png'
        })
    }).then(r => r.json()).then(data => {
        if (data.success) location.reload();
    });
}
function toggleOrder(orderId) {
    const row = document.getElementById("order-" + orderId);
    const arrow = document.getElementById("arrow-" + orderId);

    if (!row || !arrow) return;

    const isOpen = row.classList.contains("open");

    if (isOpen) {
        row.classList.remove("open");
        arrow.style.transform = "rotate(0deg)";
    } else {
        row.classList.add("open");
        arrow.style.transform = "rotate(90deg)";
    }
}

function markComplete(orderId) {
    fetch(`/admin/orders/complete/${orderId}`, {
        method: "POST"
    })
    .then(r => r.json())
    .then(data => {
        if (data.success) {
            location.reload();
        }
    });
}

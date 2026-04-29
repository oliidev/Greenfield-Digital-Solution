// Account Sub-Menu
function toggleMenu(event) {
    event.preventDefault();
    const menu = document.getElementById("dropdownMenu");
    menu.style.display = (menu.style.display === "block") ? "none" : "block";
}
document.addEventListener("click", function(e) {
    const menu = document.getElementById("dropdownMenu");
    const button = document.querySelector(".account-logo");

    if (!button.contains(e.target) && !menu.contains(e.target)) {
        menu.style.display = "none";
    }
});

document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.product-card').forEach(function (card) {
        card.addEventListener('click', function () {
            toggleCard(card);
        });
    });
});

document.addEventListener("DOMContentLoaded", function () {
    const banner = document.getElementById("cookie-banner");

    const consent = localStorage.getItem("cookieConsent");

    if (!consent) {
        banner.style.display = "flex";
    }

    document.getElementById("accept-cookies").onclick = function () {
        localStorage.setItem("cookieConsent", "accepted");
        banner.style.display = "none";

        enableAnalytics();
    };

    document.getElementById("reject-cookies").onclick = function () {
        localStorage.setItem("cookieConsent", "rejected");
        banner.style.display = "none";
    };
});

function resetCookies() {
    localStorage.removeItem("cookieConsent");
    location.reload();
}

function toggleOrder(orderId) {
    const body = document.getElementById("order-" + orderId);
    const arrow = document.getElementById("arrow-" + orderId);

    if (!body) return;

    const isOpen = body.classList.contains("open");

    if (isOpen) {
        body.classList.remove("open");
        arrow.style.transform = "rotate(0deg)";
    } else {
        body.classList.add("open");
        arrow.style.transform = "rotate(90deg)";
    }
}


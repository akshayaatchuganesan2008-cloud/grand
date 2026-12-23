
const API = "http://localhost:5000";

let products = [];
let cart = [];

// LOAD MENU
async function loadMenu() {
    try {
        const response = await fetch(`${API}/api/products`);
        if (!response.ok) throw new Error("Menu loading failed");

        products = await response.json();
        renderMenu();

    } catch (error) {
        document.getElementById("menuList").textContent =
            "Unable to load menu. Please try again later.";
    }
}

// DISPLAY PRODUCTS
function renderMenu() {
    const menu = document.getElementById("menuList");

    if (products.length === 0) {
        menu.textContent = "No products available currently.";
        return;
    }

    menu.innerHTML = products.map(p => `
        <div class="menu-item">
            <h3>${escapeHTML(p.name)}</h3>
            <p>₹${p.price}</p>
            <p>Available: ${p.stock}</p>

            <button
                onclick="addToCart(${p.id})"
                ${p.stock <= 0 ? "disabled" : ""}
            >
                ${p.stock <= 0 ? "Out of Stock" : "Add to Cart"}
            </button>
        </div>
    `).join("");
}

// SAFE HTML
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// ADD TO CART
function addToCart(id) {
    const product = products.find(p => p.id === id);

    if (!product || product.stock <= 0) {
        return alert("Product unavailable!");
    }

    const existing = cart.find(item => item.id === id);

    if (existing) {
        if (existing.qty >= product.stock) {
            return alert("Maximum available stock reached!");
        }
        existing.qty++;
    } else {
        cart.push({
            id: product.id,
            name: product.name,
            price: product.price,
            qty: 1
        });
    }

    renderCart();
}

// CHANGE QUANTITY
function changeQty(id, change) {
    const item = cart.find(p => p.id === id);
    const product = products.find(p => p.id === id);

    if (!item || !product) return;

    const newQty = item.qty + change;

    if (newQty <= 0) {
        cart = cart.filter(p => p.id !== id);
    } else if (newQty <= product.stock) {
        item.qty = newQty;
    } else {
        alert("Maximum stock reached!");
    }

    renderCart();
}

// DISPLAY CART
function renderCart() {
    const cartList = document.getElementById("cartList");

    if (cart.length === 0) {
        cartList.textContent = "Your cart is empty.";
    } else {
        cartList.innerHTML = cart.map(item => `
            <div class="cart-row">
                <div>
                    <strong>${escapeHTML(item.name)}</strong>
                    <p>₹${item.price} × ${item.qty}</p>
                </div>

                <div>
                    <button onclick="changeQty(${item.id}, -1)">−</button>
                    ${item.qty}
                    <button onclick="changeQty(${item.id}, 1)">+</button>
                </div>
            </div>
        `).join("");
    }

    const total = cart.reduce(
        (sum, item) => sum + item.price * item.qty, 0
    );

    document.getElementById("cartTotal").textContent =
        "Total: ₹" + total;
}

// PLACE ORDER
async function placeOrder() {
    const customer = document.getElementById("customerName").value.trim();
    const phone = document.getElementById("customerPhone").value.trim();
    const address = document.getElementById("customerAddress").value.trim();
    const message = document.getElementById("message");

    if (!customer || !phone || !address) {
        return alert("Please enter all customer details!");
    }

    if (!/^\+?[0-9]{10,15}$/.test(phone.replace(/[\s-]/g, ""))) {
        return alert("Enter a valid phone number!");
    }

    if (cart.length === 0) {
        return alert("Please add products to your cart!");
    }

    const orderButton = document.querySelector(".place-order");
    orderButton.disabled = true;
    orderButton.textContent = "PLACING ORDER...";

    try {
        const response = await fetch(`${API}/api/orders`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                customer,
                phone,
                address,
                items: cart.map(item => ({
                    id: item.id,
                    qty: item.qty
                }))
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Order failed");
        }

        message.textContent =
            "Order placed successfully! Order ID: " + result.order.id;

        alert("Thank you! Your order has been placed.");

        cart = [];
        renderCart();
        await loadMenu();

        document.getElementById("customerName").value = "";
        document.getElementById("customerPhone").value = "";
        document.getElementById("customerAddress").value = "";

    } catch (error) {
        alert(error.message);
    } finally {
        orderButton.disabled = false;
        orderButton.textContent = "PLACE ORDER";
    }
}

// INITIALIZE
loadMenu();

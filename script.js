
const API = "http://localhost:5000";

let products = [];
let orders = [];
let bill = [];
let lastBill = "";
let lastCustomerPhone = "";

// API helper
async function apiRequest(url, options = {}) {
    const response = await fetch(`${API}${url}`, {
        headers: { "Content-Type": "application/json" },
        ...options
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Something went wrong");
    }

    return data;
}

// Load products and orders
async function loadData() {
    try {
        products = await apiRequest("/api/products");
        orders = await apiRequest("/api/orders");

        renderProducts();
        renderOrders();
        updateDashboard();
        updateReports();
    } catch (error) {
        console.error(error);
        alert("Backend connect aagala. First server.js run pannu.");
    }
}

// Dashboard
function updateDashboard() {
    const revenue = orders.reduce(
        (sum, order) => sum + Number(order.total || 0), 0
    );

    const pending = orders.filter(
        order => order.status !== "Completed"
    ).length;

    document.getElementById("revenue").textContent =
        "₹" + revenue.toFixed(2);

    document.getElementById("orderCount").textContent = orders.length;

    document.getElementById("productCount").textContent =
        products.length;

    document.getElementById("pendingCount").textContent = pending;
}

// Add product
async function addProduct() {
    const name = document.getElementById("productName").value.trim();
    const price = Number(document.getElementById("productPrice").value);
    const stock = Number(document.getElementById("productStock").value);

    if (!name || price <= 0 || stock < 0 ||
        !Number.isFinite(price) || !Number.isInteger(stock)) {
        alert("Correct product details enter pannu!");
        return;
    }

    try {
        await apiRequest("/api/products", {
            method: "POST",
            body: JSON.stringify({ name, price, stock })
        });

        document.getElementById("productName").value = "";
        document.getElementById("productPrice").value = "";
        document.getElementById("productStock").value = "";

        await loadData();
        alert("Product added successfully!");
    } catch (error) {
        alert(error.message);
    }
}

// Delete product
async function deleteProduct(id) {
    if (!confirm("Delete this product?")) return;

    try {
        await apiRequest(`/api/products/${id}`, {
            method: "DELETE"
        });

        await loadData();
    } catch (error) {
        alert(error.message);
    }
}

// Search products
function searchProducts() {
    renderProducts();
}

// Display products
function renderProducts() {
    const list = document.getElementById("productList");
    const search = document.getElementById("searchProduct")
        ?.value.toLowerCase() || "";

    const filtered = products.filter(product =>
        product.name.toLowerCase().includes(search)
    );

    list.innerHTML = "";

    filtered.forEach(product => {
        const row = document.createElement("div");
        row.className = "product-row";

        const name = document.createElement("span");
        name.textContent =
            `${product.name} - ₹${product.price} | Stock: ${product.stock}`;

        const button = document.createElement("button");
        button.textContent = "Delete";
        button.onclick = () => deleteProduct(product.id);

        row.append(name, button);
        list.appendChild(row);
    });

    const dropdown = document.getElementById("billProduct");

    if (dropdown) {
        dropdown.innerHTML = '<option value="">Select Product</option>';

        products.forEach(product => {
            if (Number(product.stock) > 0) {
                const option = document.createElement("option");
                option.value = product.id;
                option.textContent =
                    `${product.name} - ₹${product.price}`;
                dropdown.appendChild(option);
            }
        });
    }
}

// Add item to counter bill
function addToBill() {
    const id = document.getElementById("billProduct").value;
    const quantity = Number(
        document.getElementById("billQuantity").value
    );

    const product = products.find(p => String(p.id) === String(id));

    if (!product || !Number.isInteger(quantity) || quantity <= 0) {
        alert("Select product and enter valid quantity!");
        return;
    }

    if (quantity > Number(product.stock)) {
        alert("Insufficient stock!");
        return;
    }

    const existing = bill.find(item => String(item.id) === String(id));

    if (existing) {
        if (existing.quantity + quantity > Number(product.stock)) {
            alert("Insufficient stock!");
            return;
        }
        existing.quantity += quantity;
    } else {
        bill.push({
            id: product.id,
            name: product.name,
            price: Number(product.price),
            quantity
        });
    }

    renderBill();
}

// Display counter bill
function renderBill() {
    const list = document.getElementById("billItems");
    list.innerHTML = "";

    let total = 0;

    bill.forEach((item, index) => {
        const subtotal = item.price * item.quantity;
        total += subtotal;

        const row = document.createElement("div");
        row.textContent =
            `${item.name} x ${item.quantity} = ₹${subtotal}`;

        const remove = document.createElement("button");
        remove.textContent = "Remove";
        remove.onclick = () => removeBillItem(index);

        row.appendChild(remove);
        list.appendChild(row);
    });

    document.getElementById("billTotal").textContent =
        "₹" + total.toFixed(2);
}

function removeBillItem(index) {
    bill.splice(index, 1);
    renderBill();
}

// Generate counter bill
function generateBill() {
    if (bill.length === 0) {
        alert("Add products first!");
        return;
    }

    const customer = document.getElementById("customerName").value.trim();
    lastCustomerPhone =
        document.getElementById("customerPhone").value.trim();

    if (!customer) {
        alert("Enter customer name!");
        return;
    }

    let total = 0;

    lastBill = `GRANDÉ HOTEL\nCustomer: ${customer}\n\n`;

    bill.forEach(item => {
        const subtotal = item.price * item.quantity;
        total += subtotal;

        lastBill +=
            `${item.name} x ${item.quantity} = ₹${subtotal}\n`;
    });

    lastBill += `\nTOTAL: ₹${total.toFixed(2)}\nThank you!`;

    alert("Bill generated!\n\n" + lastBill);
}

// Print bill
function printBill() {
    if (!lastBill) {
        alert("Generate bill first!");
        return;
    }

    const printWindow = window.open("", "_blank");

    if (!printWindow) {
        alert("Allow pop-ups to print the bill.");
        return;
    }

    const content = document.createElement("pre");
    content.textContent = lastBill;

    printWindow.document.body.appendChild(content);
    printWindow.print();
}

// Share counter bill through WhatsApp
function shareWhatsApp() {
    if (!lastBill) {
        alert("Generate bill first!");
        return;
    }

    const phone = lastCustomerPhone.replace(/\D/g, "");

    if (!phone) {
        alert("Enter customer phone number first!");
        return;
    }

    window.open(
        `https://wa.me/${phone}?text=${encodeURIComponent(lastBill)}`,
        "_blank"
    );
}

// Email counter bill
async function sendEmail() {
    if (!lastBill) {
        alert("Generate bill first!");
        return;
    }

    const email = prompt("Enter customer email:");

    if (!email) return;

    try {
        await apiRequest("/send-bill", {
            method: "POST",
            body: JSON.stringify({
                email,
                bill: lastBill
            })
        });

        alert("Email sent successfully!");
    } catch (error) {
        alert(error.message);
    }
}

// Display customer online orders
function renderOrders() {
    const list = document.getElementById("orderList");
    list.innerHTML = "";

    if (orders.length === 0) {
        list.textContent = "No customer orders yet.";
        return;
    }

    orders.slice().reverse().forEach(order => {
        const card = document.createElement("div");
        card.className = "product-row";

        const details = document.createElement("div");

        const heading = document.createElement("h3");
        heading.textContent = `Order #${order.id}`;

        const customer = document.createElement("p");
        customer.textContent = `Customer: ${order.customer}`;

        const phone = document.createElement("p");
        phone.textContent = `Phone: ${order.phone}`;

        const address = document.createElement("p");
        address.textContent = `Address: ${order.address}`;

        const items = document.createElement("p");
        items.textContent = "Items: " + order.items.map(item =>
            `${item.name} x ${item.quantity}`
        ).join(", ");

        const total = document.createElement("p");
        total.textContent = `Total: ₹${order.total}`;

        const status = document.createElement("p");
        status.textContent = `Status: ${order.status}`;

        details.append(
            heading, customer, phone, address, items, total, status
        );

        const complete = document.createElement("button");
        complete.textContent = "Mark Completed";
        complete.disabled = order.status === "Completed";
        complete.onclick = () => completeOrder(order.id);

        card.append(details, complete);
        list.appendChild(card);
    });
}

// Update order status
async function completeOrder(id) {
    try {
        await apiRequest(`/api/orders/${id}/status`, {
            method: "PATCH",
            body: JSON.stringify({ status: "Completed" })
        });

        await loadData();
    } catch (error) {
        alert(error.message);
    }
}

// Reports
function updateReports() {
    const revenue = orders.reduce(
        (sum, order) => sum + Number(order.total || 0), 0
    );

    document.getElementById("reportRevenue").textContent =
        "₹" + revenue.toFixed(2);

    document.getElementById("reportOrders").textContent = orders.length;
}

// Start dashboard
loadData();

// Refresh online orders and products periodically
setInterval(loadData, 10000);

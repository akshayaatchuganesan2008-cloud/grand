
async function trackOrder() {
    const id = document.getElementById("orderId").value.trim();
    const result = document.getElementById("result");

    if (!id) {
        alert("Enter your Order ID!");
        return;
    }

    result.textContent = "Checking order...";

    try {
        const response = await fetch(
            "http://localhost:5000/api/orders/" + encodeURIComponent(id)
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Order not found");
        }

        result.innerHTML = `
            <h3>Order #${data.id}</h3>
            <p><b>Customer:</b> ${escapeHTML(data.customer)}</p>
            <p><b>Total:</b> ₹${Number(data.total).toFixed(2)}</p>
            <p><b>Status:</b> ${escapeHTML(data.status)}</p>
            <p><b>Items:</b> ${data.items.map(item =>
                escapeHTML(item.name) + " × " + item.qty
            ).join(", ")}</p>
        `;

    } catch (error) {
        result.textContent = error.message;
    }
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

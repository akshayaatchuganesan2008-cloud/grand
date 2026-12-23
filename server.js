
const express = require("express");
const nodemailer = require("nodemailer");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// DATABASE FILES
const productsFile = path.join(__dirname, "products.json");
const ordersFile = path.join(__dirname, "orders.json");

function readData(file) {
    if (!fs.existsSync(file)) {
        fs.writeFileSync(file, "[]");
    }

    return JSON.parse(fs.readFileSync(file, "utf8"));
}

function saveData(file, data) {
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function generateId(records) {
    let id = Date.now();

    while (records.some(item => item.id === id)) {
        id++;
    }

    return id;
}

// EMAIL CONFIGURATION
const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

// HOME
app.get("/", (req, res) => {
    res.send("GRANDÉ Online Ordering Backend Running!");
});

// GET ALL PRODUCTS
app.get("/api/products", (req, res) => {
    res.json(readData(productsFile));
});

// ADD PRODUCT
app.post("/api/products", (req, res) => {
    const { name, price, stock } = req.body;

    if (
        typeof name !== "string" ||
        !name.trim() ||
        !Number.isFinite(price) ||
        price <= 0 ||
        !Number.isInteger(stock) ||
        stock < 0
    ) {
        return res.status(400).json({
            message: "Invalid product details"
        });
    }

    const products = readData(productsFile);

    const product = {
        id: generateId(products),
        name: name.trim(),
        price,
        stock
    };

    products.push(product);
    saveData(productsFile, products);

    res.status(201).json({
        message: "Product added successfully",
        product
    });
});

// UPDATE PRODUCT
app.put("/api/products/:id", (req, res) => {
    const products = readData(productsFile);

    const product = products.find(
        p => p.id === Number(req.params.id)
    );

    if (!product) {
        return res.status(404).json({
            message: "Product not found"
        });
    }

    const { name, price, stock } = req.body;

    if (
        typeof name !== "string" ||
        !name.trim() ||
        !Number.isFinite(price) ||
        price <= 0 ||
        !Number.isInteger(stock) ||
        stock < 0
    ) {
        return res.status(400).json({
            message: "Invalid product details"
        });
    }

    product.name = name.trim();
    product.price = price;
    product.stock = stock;

    saveData(productsFile, products);

    res.json({
        message: "Product updated successfully",
        product
    });
});

// DELETE PRODUCT
app.delete("/api/products/:id", (req, res) => {
    const products = readData(productsFile);

    const updated = products.filter(
        p => p.id !== Number(req.params.id)
    );

    if (updated.length === products.length) {
        return res.status(404).json({
            message: "Product not found"
        });
    }

    saveData(productsFile, updated);

    res.json({
        message: "Product deleted successfully"
    });
});

// CUSTOMER PLACE ORDER
app.post("/api/orders", (req, res) => {
    try {
        const { customer, phone, address, items } = req.body;

        if (
            typeof customer !== "string" ||
            !customer.trim() ||
            typeof phone !== "string" ||
            !/^\+?[0-9]{10,15}$/.test(
                phone.replace(/[\s-]/g, "")
            ) ||
            typeof address !== "string" ||
            !address.trim() ||
            !Array.isArray(items) ||
            items.length === 0 ||
            items.length > 50
        ) {
            return res.status(400).json({
                message: "Enter valid customer and order details"
            });
        }

        const products = readData(productsFile);
        const orders = readData(ordersFile);

        // Combine duplicate products
        const quantities = new Map();

        for (const item of items) {
            const id = Number(item.id);
            const qty = Number(item.qty);

            if (
                !Number.isSafeInteger(id) ||
                !Number.isInteger(qty) ||
                qty <= 0
            ) {
                return res.status(400).json({
                    message: "Invalid order quantity"
                });
            }

            quantities.set(
                id,
                (quantities.get(id) || 0) + qty
            );
        }

        let total = 0;
        const orderItems = [];

        for (const [id, qty] of quantities) {
            const product = products.find(p => p.id === id);

            if (!product || product.stock < qty) {
                return res.status(400).json({
                    message: "Product unavailable or insufficient stock"
                });
            }

            total += product.price * qty;

            orderItems.push({
                id: product.id,
                name: product.name,
                price: product.price,
                qty
            });
        }

        // Reduce stock
        for (const item of orderItems) {
            const product = products.find(
                p => p.id === item.id
            );

            product.stock -= item.qty;
        }

        const order = {
            id: generateId(orders),
            customer: customer.trim(),
            phone: phone.trim(),
            address: address.trim(),
            items: orderItems,
            total,
            date: new Date().toLocaleString(),
            status: "Pending"
        };

        orders.push(order);

        saveData(productsFile, products);
        saveData(ordersFile, orders);

        res.status(201).json({
            message: "Order placed successfully!",
            order
        });

    } catch (error) {
        console.error("Order error:", error);

        res.status(500).json({
            message: "Unable to place order"
        });
    }
});

// ADMIN VIEW ALL ORDERS
app.get("/api/orders", (req, res) => {
    res.json(readData(ordersFile));
});

// CUSTOMER TRACK INDIVIDUAL ORDER
app.get("/api/orders/:id", (req, res) => {
    const orders = readData(ordersFile);

    const order = orders.find(
        o => String(o.id) === String(req.params.id)
    );

    if (!order) {
        return res.status(404).json({
            message: "Order not found"
        });
    }

    // Return only necessary tracking details
    res.json({
        id: order.id,
        customer: order.customer,
        items: order.items,
        total: order.total,
        date: order.date,
        status: order.status
    });
});

// UPDATE ORDER STATUS
app.patch("/api/orders/:id/status", (req, res) => {
    const orders = readData(ordersFile);

    const order = orders.find(
        o => o.id === Number(req.params.id)
    );

    if (!order) {
        return res.status(404).json({
            message: "Order not found"
        });
    }

    const allowed = [
        "Pending",
        "Preparing",
        "Completed"
    ];

    if (!allowed.includes(req.body.status)) {
        return res.status(400).json({
            message: "Invalid order status"
        });
    }

    order.status = req.body.status;

    saveData(ordersFile, orders);

    res.json({
        message: "Order status updated",
        order
    });
});

// SEND EMAIL BILL
app.post("/send-bill", async (req, res) => {
    try {
        const { email, bill } = req.body;

        if (
            typeof email !== "string" ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
            typeof bill !== "string" ||
            bill.length > 20000
        ) {
            return res.status(400).json({
                message: "Valid email and bill are required"
            });
        }

        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: email,
            subject: "GRANDÉ Hotel - Customer Bill",
            text: bill
        });

        res.json({
            message: "Email sent successfully!"
        });

    } catch (error) {
        console.error("Email error:", error);

        res.status(500).json({
            message: "Email sending failed"
        });
    }
});

// SERVER ERROR HANDLER
app.use((err, req, res, next) => {
    console.error(err);

    res.status(500).json({
        message: "Internal server error"
    });
});

// START SERVER
app.listen(PORT, "0.0.0.0", () => {
    console.log("--------------------------------");
    console.log("GRANDÉ HOTEL MANAGEMENT");
    console.log(`Backend running on port ${PORT}`);
    console.log("--------------------------------");
});

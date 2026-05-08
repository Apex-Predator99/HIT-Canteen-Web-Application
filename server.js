// ===========================================
// HIT CANTEEN SYSTEM - VERCEL READY SERVER
// ===========================================

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const connectDB = require("./config/db");

// ROUTES
const authRoutes = require("./routes/authRoutes");
const financeRoutes = require("./routes/financeRoutes");
const canteenRoutes = require("./routes/canteenRoutes");
const studentRoutes = require("./routes/studentRoutes");
const studentsRoutes = require("./routes/students");
const orderRoutes = require("./routes/orderRoutes");
const verifyRoutes = require("./routes/verify");

const app = express();

// ===============================
// MIDDLEWARE
// ===============================
app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Connect database before API requests
app.use(async (req, res, next) => {
    try {
        if (req.path.startsWith("/api")) {
            await connectDB();
        }
        next();
    } catch (error) {
        console.error("Database middleware error:", error.message);
        res.status(500).json({ message: "Database connection failed" });
    }
});

// ===============================
// API ROUTES
// ===============================
app.use("/api/auth", authRoutes);
app.use("/api/finance", financeRoutes);
app.use("/api/canteen", canteenRoutes);
app.use("/api/student", studentRoutes);
app.use("/api/students", studentsRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api", verifyRoutes);

// ===============================
// FRONTEND FALLBACK
// ===============================
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "admin-login.html"));
});

app.get("*", (req, res) => {
    if (!req.path.startsWith("/api")) {
        res.sendFile(path.join(__dirname, "public", "admin-login.html"));
    }
});

// ===============================
// LOCAL START ONLY
// ===============================
if (process.env.NODE_ENV !== "production") {
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => {
        console.log(`🚀 HIT Canteen running locally at http://localhost:${PORT}`);
    });
}

// Required for Vercel
module.exports = app;
// ===========================================
// HIT CANTEEN SYSTEM
// STUDENT ROUTES
// Secure Login (bcrypt + password) + Checkout
// ===========================================

const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const Order = require("../models/Order");
const Student = require("../models/Student");
const Transaction = require("../models/Transaction");

// ===========================================
// STUDENT ID-ONLY LOGIN (Dashboard internal)
// POST: /api/student/login
// Used by student-dashboard to verify by ID only (after session auth)
// ===========================================
router.post("/login", async (req, res) => {
    try {
        const { studentId } = req.body;

        if (!studentId) {
            return res.status(400).json({ success: false, message: "Student ID required" });
        }

        const student = await Student.findOne({ studentId: studentId.toUpperCase() });
        if (!student) {
            return res.status(404).json({ success: false, message: "Student not found" });
        }

        return res.status(200).json({
            success: true,
            student: {
                studentId: student.studentId,
                fullName: student.fullName,
                balance: student.balance
            }
        });

    } catch (error) {
        return res.status(500).json({ success: false, message: "Server Error" });
    }
});

// ===========================================
// GET STUDENT ORDER HISTORY
// GET: /api/student/orders/:studentId
// ===========================================
router.get("/orders/:studentId", async (req, res) => {
    try {
        const orders = await Order.find({ studentId: req.params.studentId.toUpperCase() })
            .sort({ createdAt: -1 });
        res.json({ success: true, orders });
    } catch (error) {
        res.status(500).json({ success: false, message: "Server Error" });
    }
});

// ===========================================
// Utility: Generate Unique Order Number
// ===========================================
function generateOrderNumber() {
    const random = Math.floor(100000 + Math.random() * 900000);
    return "ORD" + random;
}

// ===========================================
// CHECKOUT
// POST: /api/student/checkout
// ===========================================
router.post("/checkout", async (req, res) => {
    try {
        const { studentId, meals } = req.body;

        if (!studentId || !Array.isArray(meals) || meals.length === 0) {
            return res.status(400).json({ success: false, message: "Invalid checkout data" });
        }

        const student = await Student.findOne({ studentId: studentId.toUpperCase() });
        if (!student) {
            return res.status(404).json({ success: false, message: "Student Not Found" });
        }

        let totalAmount = 0;
        meals.forEach(meal => {
            if (!meal.price || !meal.quantity) return;
            totalAmount += Number(meal.price) * Number(meal.quantity);
        });

        totalAmount = Math.round(totalAmount * 100) / 100;

        if (totalAmount <= 0) {
            return res.status(400).json({ success: false, message: "Invalid meal pricing" });
        }

        if (student.balance < totalAmount) {
            return res.status(400).json({
                success: false,
                message: `Insufficient balance. You need $${totalAmount.toFixed(2)} but have $${student.balance.toFixed(2)}`
            });
        }

        // Deduct wallet
        student.balance = Math.round((student.balance - totalAmount) * 100) / 100;
        await student.save();

        // Generate unique order number
        let orderNumber;
        let exists = true;
        while (exists) {
            orderNumber = generateOrderNumber();
            const existingOrder = await Order.findOne({ orderNumber });
            if (!existingOrder) exists = false;
        }

        const newOrder = new Order({
            orderNumber,
            studentId: student.studentId,
            studentName: student.fullName,
            meals: meals.map(m => ({
                name: m.name,
                quantity: m.quantity
            })),
            totalAmount,
            status: "pending"
        });

        await newOrder.save();

        // Log transaction
        await Transaction.create({
            studentId: student.studentId,
            type: "debit",
            amount: totalAmount,
            orderNumber
        });

        return res.status(200).json({
            success: true,
            order: {
                orderNumber,
                studentId: student.studentId,
                studentName: student.fullName,
                meals: newOrder.meals,
                totalAmount,
                timestamp: newOrder.timestamp
            },
            remainingBalance: student.balance
        });

    } catch (error) {
        console.error("Checkout Error:", error);
        return res.status(500).json({ success: false, message: "Server Error" });
    }
});

module.exports = router;

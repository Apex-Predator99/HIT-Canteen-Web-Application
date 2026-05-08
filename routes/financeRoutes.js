// ===========================================
// HIT CANTEEN SYSTEM - FINANCE ROUTES
// Corrected Balance Logic: Current = TopUp - Spent
// ===========================================

const express = require("express");
const Student = require("../models/Student");
const Transaction = require("../models/Transaction");
const Order = require("../models/Order");
const auth = require("../middleware/auth");

const router = express.Router();

// ============================
// REGISTER STUDENT
// POST /api/finance/register
// ============================
router.post("/register", auth(["finance", "admin"]), async (req, res) => {
    try {
        const { studentId, fullName, initialAmount } = req.body;
        if (!studentId || !fullName)
            return res.status(400).json({ error: "Student ID and name required" });

        const existing = await Student.findOne({ studentId: studentId.toUpperCase() });
        if (existing)
            return res.status(400).json({ error: "Student ID already registered" });

        const amount = Number(initialAmount) || 0;

        const student = await Student.create({
            studentId: studentId.toUpperCase(),
            fullName,
            balance: amount
        });

        if (amount > 0) {
            await Transaction.create({
                studentId: student.studentId,
                type: "credit",
                amount
            });
        }

        res.json({ success: true, student });
    } catch (error) {
        res.status(500).json({ error: "Failed to register student" });
    }
});

// ============================
// TOP-UP WALLET
// POST /api/finance/credit
// ============================
router.post("/credit", auth(["finance", "admin"]), async (req, res) => {
    try {
        const { studentId, amount } = req.body;
        if (!studentId || !amount || Number(amount) <= 0)
            return res.status(400).json({ error: "Valid Student ID and amount required" });

        const student = await Student.findOne({ studentId: studentId.toUpperCase() });
        if (!student)
            return res.status(404).json({ error: "Student not found" });

        student.balance += Number(amount);
        await student.save();

        await Transaction.create({
            studentId: student.studentId,
            type: "credit",
            amount: Number(amount)
        });

        res.json({ success: true, newBalance: student.balance });
    } catch (error) {
        res.status(500).json({ error: "Failed to credit student" });
    }
});

// ============================
// GET ALL STUDENTS WITH BALANCES
// GET /api/finance/students
// NEW LOGIC: Top-up Balance - Total Spent = Current Balance
// ============================
router.get("/students", auth(["finance", "admin"]), async (req, res) => {
    try {
        const students = await Student.find().lean();
        const transactions = await Transaction.find().lean();
        const orders = await Order.find().lean();

        const result = students.map(student => {
            const sid = student.studentId;

            // All credit transactions = Total ever topped up (includes initial load)
            const credits = transactions.filter(t => t.studentId === sid && t.type === "credit");
            const topupBalance = credits.reduce((sum, t) => sum + (t.amount || 0), 0);

            // Total spent from orders
            const studentOrders = orders.filter(o => o.studentId === sid);
            const totalSpent = studentOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);

            // Current balance is authoritative from DB (deducted at checkout)
            const currentBalance = student.balance;

            return {
                _id: student._id,
                studentId: sid,
                fullName: student.fullName,
                topupBalance,
                totalSpent,
                currentBalance
            };
        });

        res.json(result);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch student balances" });
    }
});

// ============================
// UPDATE STUDENT BALANCE
// PUT /api/finance/update-balance/:id
// ============================
router.put("/update-balance/:id", auth(["finance", "admin"]), async (req, res) => {
    try {
        const { newBalance } = req.body;
        if (newBalance === undefined || isNaN(Number(newBalance)) || Number(newBalance) < 0)
            return res.status(400).json({ error: "Invalid balance amount" });

        const student = await Student.findOne({ studentId: req.params.id });
        if (!student)
            return res.status(404).json({ error: "Student not found" });

        const oldBalance = student.balance;
        const diff = Number(newBalance) - oldBalance;
        student.balance = Number(newBalance);
        await student.save();

        // Log credit if adding funds
        if (diff > 0) {
            await Transaction.create({
                studentId: student.studentId,
                type: "credit",
                amount: diff
            });
        }

        res.json({ success: true, student });
    } catch (err) {
        res.status(500).json({ error: "Failed to update balance" });
    }
});

// ============================
// DELETE STUDENT
// DELETE /api/finance/students/:id
// ============================
router.delete("/students/:id", auth(["finance", "admin"]), async (req, res) => {
    try {
        const student = await Student.findOneAndDelete({ studentId: req.params.id });
        if (!student)
            return res.status(404).json({ error: "Student not found" });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: "Failed to delete student" });
    }
});

module.exports = router;

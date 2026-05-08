const express = require("express");
const router = express.Router();
const Student = require("../models/Student");

// ==========================================
// POST /api/students - Register Student
// ==========================================
router.post("/", async (req, res) => {
    try {
        const { name, studentId, email, creditBalance } = req.body;
        
        // Basic validation
        if (!name || !studentId) {
            return res.status(400).json({ error: "Name and Student ID are required" });
        }

        const newStudent = new Student({
            fullName: name,
            studentId: studentId.trim(),
            email: email ? email.trim() : "",
            balance: Number(creditBalance) || 0
        });

        const savedStudent = await newStudent.save();
        res.status(201).json(savedStudent);

    } catch (error) {
        if (error.code === 11000) {
            console.error("❌ Registration Error: Student ID already exists.");
            return res.status(400).json({ error: "Student ID already exists." });
        }
        console.error("❌ POST /api/students Error:", error);
        res.status(500).json({ error: "Server error occurred during student registration" });
    }
});

// ==========================================
// GET /api/students - Get all students
// ==========================================
router.get("/", async (req, res) => {
    try {
        const students = await Student.find().sort({ _id: -1 });
        res.status(200).json(students);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==========================================
// PUT /api/students/:id - Credit Wallet
// ==========================================
router.put("/:id", async (req, res) => {
    try {
        const { creditAmount } = req.body;
        const amount = Number(creditAmount);

        if (isNaN(amount) || amount <= 0) {
            return res.status(400).json({ error: "Invalid credit amount" });
        }

        // Support both MongoDB _id and custom studentId strings
        let student;
        if (req.params.id.length === 24) {
            student = await Student.findById(req.params.id);
        }
        if (!student) {
            student = await Student.findOne({ studentId: req.params.id.toUpperCase() });
        }
        
        if (!student) {
            return res.status(404).json({ error: "Student not found in database" });
        }

        student.balance += amount;
        const updatedStudent = await student.save();
        
        res.status(200).json(updatedStudent);

    } catch (error) {
        console.error("❌ PUT /api/students/:id Error:", error);
        res.status(500).json({ error: "Server error occurred during wallet credit" });
    }
});

module.exports = router;

// ===========================================
// HIT CANTEEN SYSTEM - AUTH ROUTES
// Full MongoDB + bcrypt Authentication
// ===========================================

const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Student = require("../models/Student");
const auth = require("../middleware/auth");

const JWT_SECRET = process.env.JWT_SECRET || "HIT_CANTEEN_SECRET_2026";

// Helper: escape regex special chars for safe case-insensitive lookup
function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ============================
// STAFF LOGIN (finance / canteen / security / admin)
// POST /api/auth/login
// ============================
router.post("/login", async (req, res) => {
    try {
        const { username, password } = req.body;
        if (!username || !password)
            return res.status(400).json({ error: "Username and password required" });

        // Case-insensitive username lookup
        const user = await User.findOne({
            username: { $regex: new RegExp(`^${escapeRegex(username.trim())}$`, "i") }
        });
        if (!user)
            return res.status(401).json({ error: "Invalid credentials" });

        const valid = await bcrypt.compare(password, user.password);
        if (!valid)
            return res.status(401).json({ error: "Invalid credentials" });

        const token = jwt.sign(
            { id: user._id, role: user.role, username: user.username },
            JWT_SECRET,
            { expiresIn: "8h" }
        );

        res.json({ success: true, token, role: user.role, username: user.username });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ============================
// STUDENT LOGIN (reg + password)
// POST /api/auth/student-login
// ============================
router.post("/student-login", async (req, res) => {
    try {
        const { studentId, password } = req.body;
        if (!studentId || !password)
            return res.status(400).json({ success: false, message: "Registration number and password required" });

        const student = await Student.findOne({ studentId: studentId.trim().toUpperCase() });
        if (!student)
            return res.status(401).json({ success: false, message: "Invalid registration number or password" });

        // If no password set (student registered by finance without admin account)
        if (!student.password)
            return res.status(401).json({ success: false, message: "Invalid registration number or password" });

        const valid = await bcrypt.compare(password, student.password);
        if (!valid)
            return res.status(401).json({ success: false, message: "Invalid registration number or password" });

        const token = jwt.sign(
            { id: student._id, role: "student", studentId: student.studentId },
            JWT_SECRET,
            { expiresIn: "8h" }
        );

        res.json({
            success: true,
            token,
            student: {
                studentId: student.studentId,
                fullName: student.fullName,
                balance: student.balance
            }
        });

    } catch (err) {
        res.status(500).json({ success: false, message: "Server error" });
    }
});

// ============================
// ADMIN: GET ALL USERS
// GET /api/auth/users
// ============================
router.get("/users", auth(["admin"]), async (req, res) => {
    try {
        const users = await User.find({}, "-password").sort({ createdAt: -1 });
        res.json(users);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ============================
// ADMIN: CREATE USER
// POST /api/auth/users
// ============================
router.post("/users", auth(["admin"]), async (req, res) => {
    try {
        const { registrationNumber, username, password, role } = req.body;

        if (!username || !password || !role)
            return res.status(400).json({ error: "Username, password, and role are required" });

        // Validate student reg format if role is student
        if (role === "student") {
            const regRegex = /^H\d{6}[A-Z]$/i;
            if (!registrationNumber || !regRegex.test(registrationNumber.trim()))
                return res.status(400).json({ error: "Invalid student registration number format (e.g. H240277N)" });
        }

        // Case-insensitive uniqueness check
        const existing = await User.findOne({
            username: { $regex: new RegExp(`^${escapeRegex(username.trim())}$`, "i") }
        });
        if (existing)
            return res.status(400).json({ error: "Username already exists" });

        const hashedPassword = await bcrypt.hash(password, 10);

        // Preserve original capitalization of username
        const user = await User.create({
            registrationNumber: registrationNumber ? registrationNumber.trim().toUpperCase() : undefined,
            username: username.trim(),  // preserve original case
            password: hashedPassword,
            role
        });

        // If student role, also create/update in students collection
        if (role === "student" && registrationNumber) {
            const regUp = registrationNumber.trim().toUpperCase();
            const existingStudent = await Student.findOne({ studentId: regUp });
            if (!existingStudent) {
                await Student.create({
                    studentId: regUp,
                    fullName: username.trim(),
                    password: hashedPassword,
                    balance: 0
                });
            } else {
                existingStudent.password = hashedPassword;
                if (!existingStudent.fullName) existingStudent.fullName = username.trim();
                await existingStudent.save();
            }
        }

        res.status(201).json({ success: true, user: { ...user.toObject(), password: undefined } });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ============================
// ADMIN: UPDATE USER
// PUT /api/auth/users/:id
// ============================
router.put("/users/:id", auth(["admin"]), async (req, res) => {
    try {
        const { username, password, role, registrationNumber } = req.body;
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ error: "User not found" });

        if (username) user.username = username.trim(); // preserve original case
        if (role) user.role = role;
        if (registrationNumber) user.registrationNumber = registrationNumber.trim().toUpperCase();

        if (password) {
            user.password = await bcrypt.hash(password, 10);
            // Sync password to student record if applicable
            const regNum = user.registrationNumber || registrationNumber;
            if (user.role === "student" && regNum) {
                const student = await Student.findOne({ studentId: regNum.toUpperCase() });
                if (student) {
                    student.password = user.password;
                    await student.save();
                }
            }
        }

        await user.save();
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ============================
// ADMIN: DELETE USER
// DELETE /api/auth/users/:id
// ============================
router.delete("/users/:id", auth(["admin"]), async (req, res) => {
    try {
        const user = await User.findByIdAndDelete(req.params.id);
        if (!user) return res.status(404).json({ error: "User not found" });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ============================
// SETUP ROUTE – Creates default admin + staff accounts
// GET /api/auth/setup
// ============================
router.get("/setup", async (req, res) => {
    try {
        const pw = await bcrypt.hash("Admin@123", 10);
        const staffPw = await bcrypt.hash("123456", 10);

        const createIfMissing = async (data) => {
            const exists = await User.findOne({
                username: { $regex: new RegExp(`^${escapeRegex(data.username)}$`, "i") }
            });
            if (!exists) await User.create(data);
        };

        await createIfMissing({ username: "admin",    password: pw,      role: "admin" });
        await createIfMissing({ username: "finance",  password: staffPw, role: "finance" });
        await createIfMissing({ username: "canteen",  password: staffPw, role: "canteen" });
        await createIfMissing({ username: "security", password: staffPw, role: "security" });

        res.json({
            message: "Default accounts ready",
            accounts: [
                { username: "admin",    password: "Admin@123", role: "admin" },
                { username: "finance",  password: "123456",    role: "finance" },
                { username: "canteen",  password: "123456",    role: "canteen" },
                { username: "security", password: "123456",    role: "security" }
            ]
        });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;

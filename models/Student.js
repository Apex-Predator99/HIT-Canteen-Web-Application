const mongoose = require("mongoose");

const StudentSchema = new mongoose.Schema({
    studentId: { type: String, unique: true },
    fullName: String,
    email: String,
    password: String,          // bcrypt hashed – for student login
    balance: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model("Student", StudentSchema);

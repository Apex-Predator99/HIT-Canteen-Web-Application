const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema({
    registrationNumber: { type: String, sparse: true },
    username: { type: String, unique: true },
    password: String,
    role: {
        type: String,
        enum: ["admin", "finance", "canteen", "security", "student"]
    }
}, { timestamps: true });

module.exports = mongoose.model("User", UserSchema);

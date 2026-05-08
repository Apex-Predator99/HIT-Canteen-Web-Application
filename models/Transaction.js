const mongoose = require("mongoose");

const TransactionSchema = new mongoose.Schema({
    studentId: String,
    type: String,
    amount: Number,
    orderNumber: String,
    date: { type: Date, default: Date.now }
});

module.exports = mongoose.model("Transaction", TransactionSchema);

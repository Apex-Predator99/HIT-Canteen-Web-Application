const express = require("express");
const router = express.Router();
const Order = require("../models/Order");
const Student = require("../models/Student");

function generateOrderNumber() {
    const random = Math.floor(100000 + Math.random() * 900000);
    return "ORD" + random;
}

router.post("/", async (req, res) => {
    try {
        const { studentId, cart, meals } = req.body;
        // In the older logic it was "meals", let's support both "cart" and "meals" key
        const orderMeals = cart || meals;

        if (!studentId || !Array.isArray(orderMeals) || orderMeals.length === 0) {
            return res.status(400).json({ success: false, error: "Invalid checkout data" });
        }

        const student = await Student.findOne({ studentId });
        if (!student) {
            return res.status(404).json({ success: false, error: "Student Not Found" });
        }

        let totalAmount = 0;
        orderMeals.forEach(meal => {
            if (!meal.price || !meal.quantity) return;
            totalAmount += Number(meal.price) * Number(meal.quantity);
        });

        if (totalAmount <= 0) {
            return res.status(400).json({ success: false, error: "Invalid meal pricing" });
        }

        if (student.balance < totalAmount) {
            return res.status(400).json({ success: false, error: "Insufficient Wallet Balance" });
        }

        // Deduct wallet
        student.balance -= totalAmount;
        await student.save();

        // Generate unique order number
        let orderNumber;
        let exists = true;
        while (exists) {
            orderNumber = generateOrderNumber();
            const existingOrder = await Order.findOne({ orderNumber });
            if (!existingOrder) exists = false;
        }

        // We also generate a barcode. Instead of saving the base64 code we just generate the value to render.
        // We can just use the orderNumber as the barcode value.

        const newOrder = new Order({
            orderNumber,
            studentId: student.studentId,
            studentName: student.fullName || student.name || "Student",
            meals: orderMeals.map(m => ({
                name: m.name,
                quantity: m.quantity
            })),
            totalAmount,
            status: "pending"
        });

        await newOrder.save();

        return res.status(200).json({
            success: true,
            orderNumber,
            remainingBalance: student.balance,
            order: newOrder
        });

    } catch (error) {
        console.error("Checkout Error:", error);
        return res.status(500).json({ success: false, error: "Server Error" });
    }
});

module.exports = router;

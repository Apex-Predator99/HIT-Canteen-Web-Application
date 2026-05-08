// ===========================================
// HIT CANTEEN SYSTEM - SECURE VERIFY ROUTE
// QR Code One-Time Verification Engine
// Handles both /api/verify and /api/security/verify-order
// ===========================================

const express = require("express");
const router = express.Router();
const Order = require("../models/Order");

// Shared verification logic
async function handleVerify(req, res) {
    try {
        const { orderNumber } = req.body;

        if (!orderNumber || typeof orderNumber !== "string") {
            return res.status(400).json({
                success: false,
                message: "Missing or invalid Order Number"
            });
        }

        const cleanOrderNumber = orderNumber.trim().toUpperCase();

        // Find order in DB (case-insensitive match)
        const order = await Order.findOne({
            orderNumber: { $regex: new RegExp(`^${cleanOrderNumber}$`, "i") }
        });

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Invalid QR Code — Order not found"
            });
        }

        // Prevent reuse
        if (order.status === "used") {
            return res.json({
                success: false,
                message: "QR Code already used — Access Denied"
            });
        }

        // Mark as used and save verification timestamp
        order.status = "used";
        order.verifiedAt = new Date();
        await order.save();

        return res.json({
            success: true,
            message: "Access Granted",
            order: {
                orderNumber: order.orderNumber,
                studentId: order.studentId,
                studentName: order.studentName,
                meals: order.meals,
                totalAmount: order.totalAmount,
                timestamp: order.timestamp,
                verifiedAt: order.verifiedAt
            }
        });

    } catch (error) {
        console.error("Verification Error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Server Error during verification"
        });
    }
}

// POST: /api/verify (legacy route)
router.post("/verify", handleVerify);

// POST: /api/security/verify-order (new canonical route)
router.post("/security/verify-order", handleVerify);

module.exports = router;

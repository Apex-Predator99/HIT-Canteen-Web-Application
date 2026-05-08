const express = require("express");
const Meal = require("../models/Meal");
const auth = require("../middleware/auth");

const router = express.Router();

// GET all meals (public – students & canteen both read this)
router.get("/meals", async (req, res) => {
    try {
        const meals = await Meal.find({ available: true }).sort({ createdAt: -1 });
        res.json(meals);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch meals" });
    }
});

// POST add meal (canteen or admin)
router.post("/meals", auth(["canteen", "admin"]), async (req, res) => {
    try {
        const { name, price, image } = req.body;
        if (!name || !price) return res.status(400).json({ error: "Name and price are required" });
        const newMeal = await Meal.create({ name, price: Number(price), image, available: true });
        res.json({ success: true, meal: newMeal });
    } catch (err) {
        res.status(500).json({ error: "Failed to add meal" });
    }
});

// PUT update meal (canteen or admin)
router.put("/meals/:id", auth(["canteen", "admin"]), async (req, res) => {
    try {
        const { name, price, image, available } = req.body;
        const update = {};
        if (name !== undefined) update.name = name;
        if (price !== undefined) update.price = Number(price);
        if (image !== undefined) update.image = image;
        if (available !== undefined) update.available = available;
        const meal = await Meal.findByIdAndUpdate(req.params.id, update, { new: true });
        if (!meal) return res.status(404).json({ error: "Meal not found" });
        res.json({ success: true, meal });
    } catch (err) {
        res.status(500).json({ error: "Failed to update meal" });
    }
});

// DELETE meal (canteen or admin)
router.delete("/meals/:id", auth(["canteen", "admin"]), async (req, res) => {
    try {
        const meal = await Meal.findByIdAndDelete(req.params.id);
        if (!meal) return res.status(404).json({ error: "Meal not found" });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: "Failed to delete meal" });
    }
});

module.exports = router;

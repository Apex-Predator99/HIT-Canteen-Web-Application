const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "HIT_CANTEEN_SECRET_2026";

module.exports = (roles = []) => {
    return (req, res, next) => {
        let token = req.headers.authorization;
        if (!token) return res.status(401).json({ error: "No token provided" });

        if (token.startsWith("Bearer ")) {
            token = token.slice(7).trim();
        }

        try {
            const decoded = jwt.verify(token, JWT_SECRET);
            if (roles.length && !roles.includes(decoded.role))
                return res.status(403).json({ error: "Access forbidden: insufficient role" });

            req.user = decoded;
            next();
        } catch {
            res.status(401).json({ error: "Invalid or expired token" });
        }
    };
};

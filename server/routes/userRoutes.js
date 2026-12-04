const express = require("express");
const router = express.Router();
const { getAllUsers, getUserById } = require("../controllers/userController");
const { register, login } = require("../controllers/authController");
const { validateUser } = require("../middleware/validate");
const { authenticate, authorize } = require("../middleware/authMiddleware");

// GET  /users       — get all users (admin only)
// POST /users       — register a new user with OTP flow
// POST /users/login — login endpoint alias
// GET  /users/:id   — get user by ID (admin only)
router.get("/", authenticate, authorize("admin"), getAllUsers);
router.post("/", validateUser, register);
router.post("/login", login);
router.get("/:id", authenticate, authorize("admin"), getUserById);

module.exports = router;

const express = require("express");
const router = express.Router();
const {
  getAllUsers,
  getUserById,
  getMyProfile,
  updateMyProfile,
  changeMyPassword,
} = require("../controllers/userController");
const { register, login } = require("../controllers/authController");
const { validateUser } = require("../middleware/validate");
const { authenticate, authorize } = require("../middleware/authMiddleware");

// GET   /users/me          — get authenticated user's profile
// PATCH /users/me          — update authenticated user's name
// PATCH /users/me/password — change authenticated user's password
// GET   /users             — get all users (admin only)
// POST  /users             — register a new user with OTP flow
// POST  /users/login       — login endpoint alias
// GET   /users/:id         — get user by ID (admin only)
router.get("/me", authenticate, getMyProfile);
router.patch("/me", authenticate, updateMyProfile);
router.patch("/me/password", authenticate, changeMyPassword);
router.get("/", authenticate, authorize("admin"), getAllUsers);
router.post("/", validateUser, register);
router.post("/login", login);
router.get("/:id", authenticate, authorize("admin"), getUserById);

module.exports = router;

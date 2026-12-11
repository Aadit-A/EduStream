const User = require("../models/User");
const appEvents = require("../events/appEvents");
const { sendPasswordResetEmail } = require("../services/emailService");

// Get all users (passwords excluded)
const getAllUsers = async (req, res, next) => {
  try {
    const users = await User.find().select("-password");
    res.json(users);
  } catch (error) {
    next(error);
  }
};

// Get a single user by ID (password excluded)
const getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json(user);
  } catch (error) {
    next(error);
  }
};

// Create a new user (registration)
const createUser = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;

    // Check if email already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({ message: "An account with this email already exists." });
    }

    const user = await User.create({ name, email, password, role });
    appEvents.emit("user:registered", user);
    res.status(201).json(user);
  } catch (error) {
    next(error);
  }
};

// Get authenticated user's own profile
const getMyProfile = async (req, res, next) => {
  try {
    const userId = req.user.sub || req.user.id;
    const user = await User.findById(userId).select("-password");
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }
    return res.json(user);
  } catch (error) {
    return next(error);
  }
};

// Update authenticated user's own name
const updateMyProfile = async (req, res, next) => {
  try {
    const userId = req.user.sub || req.user.id;
    const name = String(req.body?.name || "").trim();
    if (!name) {
      return res.status(400).json({ message: "Name is required." });
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { name },
      { new: true, runValidators: true }
    ).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    return res.json(user);
  } catch (error) {
    return next(error);
  }
};

// Change authenticated user's password
const changeMyPassword = async (req, res, next) => {
  try {
    const userId = req.user.sub || req.user.id;
    const { currentPassword, newPassword } = req.body || {};

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: "Current password and new password are required." });
    }
    if (String(newPassword).length < 4) {
      return res.status(400).json({ message: "New password must be at least 4 characters long." });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    const matches = await user.comparePassword(String(currentPassword));
    if (!matches) {
      return res.status(401).json({ message: "Current password is incorrect." });
    }

    if (String(currentPassword) === String(newPassword)) {
      return res.status(400).json({ message: "Password already in use" });
    }

    user.password = String(newPassword);
    await user.save();

    try {
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
      });
    } catch (emailErr) {
      console.error(`[EMAIL ERROR] Failed to send password change email to ${user.email}:`, emailErr.message);
    }

    return res.json({ message: "Password updated successfully." });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  createUser,
  getMyProfile,
  updateMyProfile,
  changeMyPassword,
};

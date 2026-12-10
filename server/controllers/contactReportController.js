const ContactReport = require("../models/ContactReport");
const appEvents = require("../events/appEvents");
const { notifyAdminsOfContactReport } = require("../services/notificationService");

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;
const VALID_CATEGORIES = [
  "Complaint",
  "Course Issue",
  "Certificate Issue",
  "Technical Bug",
  "General Inquiry",
];
const VALID_STATUSES = ["open", "in_review", "resolved"];

/**
 * Submit a Contact Us report / complaint to admins
 * POST /contact-reports
 */
const createContactReport = async (req, res, next) => {
  try {
    const { name, email, category, subject, message } = req.body || {};

    if (!name || typeof name !== "string" || name.trim().length < 2) {
      return res.status(400).json({ message: "Please provide your name (at least 2 characters)." });
    }
    if (!email || typeof email !== "string" || !EMAIL_PATTERN.test(email.trim())) {
      return res.status(400).json({ message: "Please provide a valid email address." });
    }
    if (!subject || typeof subject !== "string" || subject.trim().length < 3) {
      return res.status(400).json({ message: "Subject must be at least 3 characters long." });
    }
    if (!message || typeof message !== "string" || message.trim().length < 10) {
      return res.status(400).json({ message: "Message must be at least 10 characters long." });
    }

    const chosenCategory = VALID_CATEGORIES.includes(category) ? category : "Complaint";

    const report = await ContactReport.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      category: chosenCategory,
      subject: subject.trim(),
      message: message.trim(),
      userId: req.user?.sub || req.user?.id || null,
      status: "open",
    });

    appEvents.emit("contact_report:created", report);

    notifyAdminsOfContactReport({ report }).catch((err) => {
      console.error("[CONTACT REPORT NOTIFY ERROR]", err.message);
    });

    return res.status(201).json({
      report,
      message: "Your report has been submitted to the admin team.",
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * List all Contact Us reports (Admin only)
 * GET /contact-reports
 */
const listContactReports = async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status && VALID_STATUSES.includes(status)) {
      filter.status = status;
    }

    const reports = await ContactReport.find(filter)
      .populate("userId", "name email role")
      .sort({ createdAt: -1 });

    return res.json(reports);
  } catch (error) {
    return next(error);
  }
};

/**
 * Update status or admin note on a Contact Us report (Admin only)
 * PATCH /contact-reports/:id
 */
const updateContactReportStatus = async (req, res, next) => {
  try {
    const { status, adminNote } = req.body || {};
    const report = await ContactReport.findById(req.params.id);

    if (!report) {
      return res.status(404).json({ message: "Report not found." });
    }

    if (status !== undefined) {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({ message: "Invalid report status." });
      }
      report.status = status;
    }

    if (adminNote !== undefined && typeof adminNote === "string") {
      report.adminNote = adminNote.trim();
    }

    await report.save();
    const populated = await ContactReport.findById(report._id).populate(
      "userId",
      "name email role"
    );

    return res.json({
      report: populated,
      message: "Report updated.",
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Delete a Contact Us report (Admin only)
 * DELETE /contact-reports/:id
 */
const deleteContactReport = async (req, res, next) => {
  try {
    const deleted = await ContactReport.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: "Report not found." });
    }
    return res.json({ message: "Report deleted.", id: req.params.id });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createContactReport,
  listContactReports,
  updateContactReportStatus,
  deleteContactReport,
};

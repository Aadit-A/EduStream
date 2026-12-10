const EventEmitter = require("events");
/**
 * Domain Event Emitter for LearnFlow
 * Demonstrates Node.js EventEmitter and Observer pattern
 * Decouples core database operations from side-effects like logging or notifications
 */
class AppEventEmitter extends EventEmitter {}
const appEvents = new AppEventEmitter();
// Event Listener: Course Creation
appEvents.on("course:created", (course) => {
  console.log(`[EVENT] Course Created: "${course.title}" (ID: ${course._id || course.id})`);
});
// Event Listener: Course Publication
appEvents.on("course:published", (course) => {
  console.log(`[EVENT] Course Published: "${course.title}" is now visible to students.`);
});
// Event Listener: Course Deletion
appEvents.on("course:deleted", (courseData) => {
  console.log(`[EVENT] Course Deleted: "${courseData.title}" (ID: ${courseData.id})`);
});
// Event Listener: User Registration
appEvents.on("user:registered", (user) => {
  console.log(`[EVENT] User Registered: ${user.name} <${user.email}> as [${user.role}]`);
});
// Event Listener: OTP Sent
appEvents.on("user:otp_sent", ({ email, purpose }) => {
  console.log(`[EVENT] OTP Sent: <${email}> (purpose: ${purpose})`);
});
// Event Listener: User Verified
appEvents.on("user:verified", (user) => {
  console.log(`[EVENT] User Verified: ${user.name} <${user.email}>`);
});
// Event Listener: User Logged In
appEvents.on("user:logged_in", (user) => {
  console.log(`[EVENT] User Logged In: ${user.name} <${user.email}>`);
});
// Event Listeners: Admin User Management
appEvents.on("admin:user_updated", ({ targetId, actorId, role }) => {
  console.log(`[EVENT] Admin (${actorId}) updated user ${targetId} [role: ${role}]`);
});
appEvents.on("admin:user_deleted", ({ targetId, email, actorId }) => {
  console.log(`[EVENT] Admin (${actorId}) deleted user ${targetId} <${email}>`);
});
appEvents.on("course:enrolled", ({ studentId, courseId, title }) => {
  console.log(`[EVENT] Student (${studentId}) enrolled in "${title}" (${courseId})`);
});
appEvents.on("admin:enrollment_updated", ({ enrollmentId, hasAccess, actorId }) => {
  console.log(`[EVENT] Admin (${actorId}) updated enrollment ${enrollmentId} [hasAccess: ${hasAccess}]`);
});
appEvents.on("admin:enrollment_deleted", ({ enrollmentId, actorId }) => {
  console.log(`[EVENT] Admin (${actorId}) deleted enrollment ${enrollmentId}`);
});
appEvents.on("video:uploaded", ({ videoId, courseId, title, isPublished }) => {
  console.log(`[EVENT] Video Uploaded: "${title}" (${videoId}) in course ${courseId} [published: ${isPublished}]`);
});
appEvents.on("user:password_reset", (user) => {
  console.log(`[EVENT] Password Reset: ${user.name} <${user.email}>`);
});
appEvents.on("contact_report:created", (report) => {
  console.log(`[EVENT] Contact Report Filed: [${report.category}] "${report.subject}" by ${report.name} <${report.email}>`);
});
module.exports = appEvents;
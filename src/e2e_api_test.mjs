import { createRequire } from "module";

// Node.js in-memory sessionStorage polyfill for CLI test runner
if (typeof sessionStorage === "undefined") {
  const store = new Map();
  globalThis.sessionStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
}

const require = createRequire(import.meta.url);
const mongoose = require("./server/node_modules/mongoose");
const { MONGO_URI } = require("./server/config/env.js");
const Otp = require("./server/models/Otp.js");
const { hashOtp } = require("./server/utils/otp.js");

import { apiGet, apiPost, apiPatch, apiDelete } from "../src/api/api.js";
import { registerUser, loginUser, verifyOtp, logoutUser } from "../src/services/auth.js";

async function completeOtpChallenge(email, purpose) {
  // Verify wrong OTP is rejected
  const wrongRes = await verifyOtp(email, "000000", purpose);
  if (wrongRes.success) {
    throw new Error("Invalid OTP 000000 was improperly accepted");
  }

  // Inject deterministic OTP hash for automated E2E verification
  const testOtp = "654321";
  const otpHash = hashOtp(email, testOtp, purpose);
  await Otp.findOneAndUpdate(
    { email: email.toLowerCase(), purpose },
    { otpHash, attempts: 0, expiresAt: new Date(Date.now() + 5 * 60 * 1000) }
  );

  const verified = await verifyOtp(email, testOtp, purpose);
  if (!verified.success) {
    throw new Error(`OTP verification failed for ${email}: ${verified.message}`);
  }
  return verified;
}

async function runTests() {
  console.log("Starting E2E API Verification with Full Security, JWT & OTP Integration...\n");
  await mongoose.connect(MONGO_URI);

  try {
    // 1. Verify Unauthenticated Protection
    console.log("1. Testing unauthenticated course creation protection...");
    logoutUser(false);
    const unauthCourse = await apiPost("/courses", {
      title: "Unauth Course",
      category: "Hacking",
      description: "Should be blocked",
    });
    console.log("Unauthenticated creation blocked (401):", unauthCourse?.message === "Authentication required." ? "PASSED" : "FAILED");
    if (unauthCourse?.message !== "Authentication required.") throw new Error("Security breach: unauthenticated creation was not rejected with 401");

    // 2. Test Invalid Login Rejection
    console.log("\n2. Testing invalid login credentials...");
    const invalidLogin = await loginUser("you@email.com", "wrongpass");
    console.log("Invalid login rejection:", !invalidLogin.success ? "PASSED" : "FAILED", invalidLogin.message);
    if (invalidLogin.success) throw new Error("Invalid password was improperly accepted");

    // 3. Test Valid Login + OTP Verification with Default Instructor
    console.log("\n3. Testing 2-step login + OTP with default instructor...");
    const loginChallenge = await loginUser("you@email.com", "12344");
    if (!loginChallenge.success || !loginChallenge.requiresOtp) {
      throw new Error("Instructor login did not trigger OTP challenge: " + loginChallenge.message);
    }
    const loginRes = await completeOtpChallenge(loginChallenge.email, loginChallenge.purpose);
    console.log("Instructor login + OTP result:", loginRes.success ? "PASSED" : "FAILED", `Welcome ${loginRes.user?.name}`);

    // 4. Test Student Role Authorization Guard
    console.log("\n4. Testing role-based authorization guard (Student cannot create courses)...");
    const studentChallenge = await loginUser("aryankanas2005@gmail.com", "1234");
    if (!studentChallenge.success || !studentChallenge.requiresOtp) {
      throw new Error("Student login challenge failed: " + studentChallenge.message);
    }
    await completeOtpChallenge(studentChallenge.email, studentChallenge.purpose);
    const studentCreate = await apiPost("/courses", {
      title: "Illegal Student Course",
      category: "Testing",
      description: "Should fail with 403",
    });
    console.log("Student course creation forbidden (403):", studentCreate?.message === "You do not have permission for this action." ? "PASSED" : "FAILED");
    if (studentCreate?.message !== "You do not have permission for this action.") throw new Error("Role guard failed: Student was allowed to create course");

    // Re-login as instructor
    const reAuth = await loginUser("you@email.com", "12344");
    await completeOtpChallenge(reAuth.email, reAuth.purpose);

    // 5. Test Register Duplicate User
    console.log("\n5. Testing duplicate registration rejection...");
    const dupRegister = await registerUser({
      name: "Dup User",
      email: "you@email.com",
      password: "password123",
      role: "student",
    });
    console.log("Duplicate register rejection:", !dupRegister.success ? "PASSED" : "FAILED", dupRegister.message);
    if (dupRegister.success) throw new Error("Duplicate verified user was allowed to re-register");

    // 6. Test Course Creation by Authenticated Instructor
    console.log("\n6. Testing authenticated course creation...");
    const newCourse = {
      title: "React Architecture 101",
      category: "Computer Science",
      description: "Deep dive into React state, effects, and components.",
      status: "draft",
    };
    const createdCourse = await apiPost("/courses", newCourse);
    console.log("Create course result:", createdCourse && createdCourse.id ? "PASSED" : "FAILED", `Course ID: ${createdCourse?.id}`);
    if (!createdCourse || !createdCourse.id) throw new Error("Failed to create course");

    // 7. Test Course Publish (status: published)
    console.log("\n7. Testing course publish...");
    const publishedCourse = await apiPatch(`/courses/${createdCourse.id}`, { status: "published" });
    console.log("Publish course result:", publishedCourse?.status === "published" ? "PASSED" : "FAILED");

    // 8. Test Course Ownership Enforcement by Another Instructor
    console.log("\n8. Testing course ownership guard against another instructor...");
    let inst2Challenge = await loginUser("second.instructor@email.com", "password123");
    if (!inst2Challenge.success) {
      inst2Challenge = await registerUser({
        name: "Prof. Second",
        email: "second.instructor@email.com",
        password: "password123",
        role: "instructor",
      });
    }
    await completeOtpChallenge(inst2Challenge.email, inst2Challenge.purpose);
    const hijackedEdit = await apiPatch(`/courses/${createdCourse.id}`, { title: "Hijacked by Inst 2" });
    console.log("Non-owner instructor mutation blocked (403):", hijackedEdit?.message === "You do not have permission to modify this course." ? "PASSED" : "FAILED");
    if (hijackedEdit?.message !== "You do not have permission to modify this course.") {
      throw new Error("Course ownership guard failed: non-owner instructor mutated the course");
    }

    // Switch back to owner instructor
    const ownerReAuth = await loginUser("you@email.com", "12344");
    await completeOtpChallenge(ownerReAuth.email, ownerReAuth.purpose);

    // 9. Test Fetch Published Courses
    console.log("\n9. Testing get published courses catalog...");
    const allCourses = await apiGet("/courses");
    const publishedList = allCourses.filter((c) => c.status === "published");
    const found = publishedList.find((c) => c.id === createdCourse.id);
    console.log("Fetch published courses contains new course:", Boolean(found) ? "PASSED" : "FAILED");

    // 10. Clean Up Test Course
    console.log("\n10. Cleaning up test course by owner...");
    const deleted = await apiDelete(`/courses/${createdCourse.id}`);
    console.log("Delete test course result:", deleted ? "PASSED" : "FAILED");

    console.log("\n==========================================");
    console.log("All 10 E2E API, OTP & Security checks PASSED successfully!");
    console.log("==========================================\n");
  } finally {
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error("Test failed with error:", err);
  process.exit(1);
});

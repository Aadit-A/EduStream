const { generateToken, verifyToken, sanitizeUser } = require("../utils/jwt");
const { generateOtpCode, hashOtp, verifyOtpHash } = require("../utils/otp");
const { authenticate, authorize, assertCourseOwnership } = require("../middleware/authMiddleware");

// Creates mock Express request, response, and next helpers for middleware tests.
function createHttpMocks({ headers = {}, user = null } = {}) {
  const req = {
    headers,
    user,
    get(name) {
      return headers[name.toLowerCase()] || headers[name] || "";
    },
  };
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  const next = jest.fn();
  return { req, res, next };
}

describe("Member 1 — Auth, JWT, OTP & Access Control (5 tests)", () => {
  // 1. Verifies JWT signing, claim extraction, and tampered token rejection.
  test("1. generates valid JWT claims and rejects tampered tokens", () => {
    const token = generateToken({
      _id: "user-101",
      name: "Ada Lovelace",
      email: "ada@learnflow.test",
      role: "instructor",
      password: "hidden",
    });

    const decoded = verifyToken(token);
    expect(decoded.sub).toBe("user-101");
    expect(decoded.email).toBe("ada@learnflow.test");
    expect(decoded.role).toBe("instructor");
    expect(sanitizeUser({ id: "u1", name: "Ada", email: "ada@learnflow.test", role: "student", password: "secret" })).not.toHaveProperty("password");

    const tampered = `${token.slice(0, -4)}xxxx`;
    expect(() => verifyToken(tampered)).toThrow();
  });

  // 2. Verifies 6-digit OTP generation and strict email/purpose hash binding.
  test("2. generates 6-digit OTPs bound to exact email and purpose", () => {
    const code = generateOtpCode();
    expect(code).toMatch(/^\d{6}$/);

    const digest = hashOtp("Student@Test.com", code, "login");
    expect(verifyOtpHash("student@test.com", code, "login", digest)).toBe(true);
    expect(verifyOtpHash("other@test.com", code, "login", digest)).toBe(false);
    expect(verifyOtpHash("student@test.com", code, "register", digest)).toBe(false);
    expect(verifyOtpHash("student@test.com", "000000", "login", digest)).toBe(false);
  });

  // 3. Verifies authenticate middleware blocks missing/bad Bearer headers and accepts valid JWTs.
  test("3. authenticate middleware returns 401 on missing token and populates req.user on valid token", () => {
    const missing = createHttpMocks();
    authenticate(missing.req, missing.res, missing.next);
    expect(missing.res.statusCode).toBe(401);
    expect(missing.next).not.toHaveBeenCalled();

    const token = generateToken({ id: "stu-1", email: "s@test.com", role: "student" });
    const valid = createHttpMocks({ headers: { authorization: `Bearer ${token}` } });
    authenticate(valid.req, valid.res, valid.next);
    expect(valid.next).toHaveBeenCalledTimes(1);
    expect(valid.req.user.sub).toBe("stu-1");
    expect(valid.req.user.role).toBe("student");
  });

  // 4. Verifies authorize middleware restricts routes to permitted roles.
  test("4. authorize middleware allows matching roles and blocks disallowed roles with 403", () => {
    const guard = authorize("instructor", "admin");

    const blocked = createHttpMocks({ user: { sub: "stu-1", role: "student" } });
    guard(blocked.req, blocked.res, blocked.next);
    expect(blocked.res.statusCode).toBe(403);
    expect(blocked.next).not.toHaveBeenCalled();

    const allowed = createHttpMocks({ user: { sub: "inst-1", role: "instructor" } });
    guard(allowed.req, allowed.res, allowed.next);
    expect(allowed.next).toHaveBeenCalledTimes(1);
  });

  // 5. Verifies assertCourseOwnership permits only the course's owning instructor.
  test("5. assertCourseOwnership grants access only to the matching instructor", () => {
    const course = { instructorId: "inst-42" };
    expect(assertCourseOwnership({ id: "inst-42", role: "instructor" }, course)).toBe(true);
    expect(assertCourseOwnership({ id: "inst-99", role: "instructor" }, course)).toBe(false);
    expect(assertCourseOwnership({ id: "inst-42", role: "student" }, course)).toBe(false);
    expect(assertCourseOwnership({ id: "inst-42", role: "admin" }, course)).toBe(false);
  });
});

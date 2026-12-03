# EduStream LMS

A modern, responsive Learning Management System built with **React 18**, **Vite**, **React Router 6**, and an **Express + MongoDB (Mongoose)** backend with JWT authentication.

## 🚀 Key Features
- **JWT Authentication & Session Management**: Uses `/auth/register`, `/auth/login`, and `/auth/me` with `bcryptjs` password hashing and `sessionStorage` token persistence.
- **Instructor Dashboard**: Full course management including draft creation, in-place course editing, publishing, course removal, and course table status view, enforced by role and ownership middleware.
- **Student Portal**: Browse published courses with dynamic alphabetical sorting (A-Z, Z-A), course cards with category tags, descriptions, and accessible course detail views.
- **Audit Logging & Events**: Tracks course creation, updates, publishing, and deletion in MongoDB `ActivityLog` and Node.js domain events.
- **Modern UI & Aesthetics**: Built with high-contrast, polished styling, clean Inter typography, responsive card layouts, and subtle micro-interactions.

---

## 🛠️ Project Structure
```
├── package.json                # Root project dependencies and run scripts
├── vite.config.js              # Vite configuration with React plugin
├── index.html                  # Single-page application root entry
├── server/                     # Express + MongoDB + JWT API backend
├── src/
│   ├── api/
│   │   └── api.js              # Core fetch API client with Bearer JWT headers
│   ├── services/
│   │   └── auth.js             # Authentication logic & session helpers
│   ├── context/
│   │   └── AuthContext.jsx     # Reactive React auth state provider
│   ├── components/
│   │   ├── Navbar.jsx          # Dynamic navigation bar
│   │   └── ProtectedRoute.jsx  # Route protection & role guard
│   ├── pages/
│   │   ├── Home.jsx            # Authenticated user dashboard
│   │   ├── Login.jsx           # User login page
│   │   ├── Register.jsx        # User registration page
│   │   ├── Courses.jsx         # Published courses student catalog
│   │   ├── CourseDetails.jsx   # Individual course overview
│   │   └── Instructor.jsx      # Instructor course management panel
│   ├── styles/
│   │   └── index.css           # Unified design system & responsive styling
│   ├── App.jsx                 # Route definitions
│   ├── main.jsx                # React DOM mounting
│   └── e2e_api_test.mjs        # API & Auth flow validation suite
```

---

## 💻 Running the Application

### 1. Install Dependencies
```bash
npm install
cd server && npm install && cd ..
```

### 2. Seed Sample Database (MongoDB Atlas)
```bash
npm run seed
```
Provisions default Instructor (`you@email.com` / `12344`) and Student (`aryankanas2005@gmail.com` / `1234`) with bcrypt hashed passwords.

### 3. Run Both Express Server & React Frontend Concurrently (Recommended)
```bash
npm run dev:all
```
- **React Frontend**: `http://localhost:5173`
- **Express + MongoDB API**: `http://localhost:3001`

### 4. Run Separately
To run the Express + MongoDB backend:
```bash
npm run server
# or with auto-reload:
npm run server:dev
```
To run the Vite React frontend:
```bash
npm run dev
```

### 5. Run Verification & Test Suites
Run Security unit tests:
```bash
npm run test:security
```
Run Full End-to-End API integration suite:
```bash
npm test
```

### 6. Build for Production
```bash
npm run build
```

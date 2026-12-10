import React, { useEffect, useState, useCallback } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { apiGet, apiPatch } from "../api/api.js";
import CertificateModal from "../components/CertificateModal.jsx";
import ProfileCard from "../components/ProfileCard.jsx";
import DitherVeil from "../components/DitherVeil.jsx";
import SpotlightCard from "../components/SpotlightCard.jsx";

// Renders user account settings, holographic profile card, password form, and earned certificates.
export default function Profile() {
  const { currentUser, setCurrentUser } = useAuth();
  const [name, setName] = useState(currentUser?.name || "");
  const [profileMsg, setProfileMsg] = useState({ type: "", text: "" });
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordMsg, setPasswordMsg] = useState({ type: "", text: "" });
  const [savingPassword, setSavingPassword] = useState(false);

  const [certificates, setCertificates] = useState([]);
  const [loadingCerts, setLoadingCerts] = useState(false);
  const [activeCertificate, setActiveCertificate] = useState(null);

  useEffect(() => {
    setName(currentUser?.name || "");
  }, [currentUser?.name]);

  const fetchCertificates = useCallback(async () => {
    if (currentUser?.role !== "student") return;
    setLoadingCerts(true);
    const data = await apiGet("/certificates/my");
    setCertificates(Array.isArray(data) ? data : []);
    setLoadingCerts(false);
  }, [currentUser?.role]);

  useEffect(() => {
    fetchCertificates();
  }, [fetchCertificates]);

  // Updates the authenticated user's display name and syncs session storage.
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setProfileMsg({ type: "error", text: "Name cannot be empty." });
      return;
    }

    setSavingProfile(true);
    setProfileMsg({ type: "", text: "" });
    const res = await apiPatch("/users/me", { name: trimmed });
    setSavingProfile(false);

    if (!res || !res.id) {
      setProfileMsg({ type: "error", text: res?.message || "Failed to update profile." });
      return;
    }

    const updated = { ...currentUser, name: res.name };
    setCurrentUser(updated);
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem("currentUser", JSON.stringify(updated));
    }
    setProfileMsg({ type: "success", text: "Profile name updated successfully." });
  };

  // Validates and submits a password update request for the current user.
  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!passwords.currentPassword || !passwords.newPassword) {
      setPasswordMsg({ type: "error", text: "Please fill in both password fields." });
      return;
    }
    if (passwords.newPassword.length < 4) {
      setPasswordMsg({ type: "error", text: "New password must be at least 4 characters." });
      return;
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      setPasswordMsg({ type: "error", text: "New passwords do not match." });
      return;
    }

    setSavingPassword(true);
    setPasswordMsg({ type: "", text: "" });
    const res = await apiPatch("/users/me/password", {
      currentPassword: passwords.currentPassword,
      newPassword: passwords.newPassword,
    });
    setSavingPassword(false);

    if (!res || res.message !== "Password updated successfully.") {
      setPasswordMsg({ type: "error", text: res?.message || "Unable to update password." });
      return;
    }

    setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
    setPasswordMsg({ type: "success", text: "Password updated successfully." });
  };

  return (
    <main className="page-shell">
      <section className="profile-banner-wrap">
        <DitherVeil
          pixelSize={3}
          inkColor="#17181C"
          paperColor="#EDEBE6"
          revealRadius={190}
          softness={0.65}
        />
        <div className="profile-banner-inner">
          <div>
            <div className="pulse-beacon-pill" style={{ marginBottom: "0.7rem" }}>
              <span className="pulse-beacon-ring" aria-hidden="true" />
              <span>VERIFIED ARCHIVE ACCOUNT</span>
            </div>
            <h1>My Profile</h1>
            <p style={{ color: "var(--text-soft)", maxWidth: "46ch" }}>
              Manage your account details
              {currentUser?.role === "student" ? " and view your LearnFlow Verified Certificates." : "."}
            </p>
          </div>

          <ProfileCard
            name={currentUser?.name || "LearnFlow Member"}
            title={(currentUser?.role || "student").toUpperCase()}
            handle={currentUser?.email || ""}
            status="Verified"
            contactText={
              currentUser?.role === "student"
                ? `${certificates.length} Certificate${certificates.length === 1 ? "" : "s"}`
                : "Active Account"
            }
            theme="dark"
            holo={0.7}
            glare={0.45}
            tiltStrength={10}
            radius={8}
            onContactClick={() => {
              const el = document.getElementById("earnedCertsSection");
              if (el) el.scrollIntoView({ behavior: "smooth" });
            }}
          />
        </div>
      </section>

      <div className="profile-grid">
        {/* Profile Details Form */}
        <SpotlightCard
          as="section"
          theme="light"
          spotlightColor="#1F3FB0"
          intensity={0.09}
          borderGlow={0.55}
          className="panel-card"
        >
          <h2>Personal Information</h2>
          <form onSubmit={handleSaveProfile}>
            <div className="field-group">
              <label htmlFor="profileEmail">Email Address</label>
              <input id="profileEmail" type="email" value={currentUser?.email || ""} disabled />
            </div>
            <div className="field-group">
              <label htmlFor="profileRole">Role</label>
              <input id="profileRole" type="text" value={currentUser?.role || ""} disabled />
            </div>
            <div className="field-group">
              <label htmlFor="profileName">Full Name</label>
              <input
                id="profileName"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            {profileMsg.text && (
              <p className={profileMsg.type === "error" ? "error-text" : "msg"} role="status">
                {profileMsg.text}
              </p>
            )}

            <button type="submit" className="button" disabled={savingProfile}>
              {savingProfile ? "Saving..." : "Save Profile"}
            </button>
          </form>
        </SpotlightCard>

        {/* Change Password Form */}
        <SpotlightCard
          as="section"
          theme="light"
          spotlightColor="#1F3FB0"
          intensity={0.09}
          borderGlow={0.55}
          className="panel-card"
        >
          <h2>Change Password</h2>
          <form onSubmit={handleChangePassword}>
            <div className="field-group">
              <label htmlFor="currentPassword">Current Password</label>
              <input
                id="currentPassword"
                type="password"
                value={passwords.currentPassword}
                onChange={(e) =>
                  setPasswords((prev) => ({ ...prev, currentPassword: e.target.value }))
                }
                required
              />
            </div>
            <div className="field-group">
              <label htmlFor="newPassword">New Password</label>
              <input
                id="newPassword"
                type="password"
                value={passwords.newPassword}
                onChange={(e) =>
                  setPasswords((prev) => ({ ...prev, newPassword: e.target.value }))
                }
                required
              />
            </div>
            <div className="field-group">
              <label htmlFor="confirmPassword">Confirm New Password</label>
              <input
                id="confirmPassword"
                type="password"
                value={passwords.confirmPassword}
                onChange={(e) =>
                  setPasswords((prev) => ({ ...prev, confirmPassword: e.target.value }))
                }
                required
              />
            </div>

            {passwordMsg.text && (
              <p className={passwordMsg.type === "error" ? "error-text" : "msg"} role="status">
                {passwordMsg.text}
              </p>
            )}

            <button type="submit" className="button" disabled={savingPassword}>
              {savingPassword ? "Updating..." : "Update Password"}
            </button>
          </form>
        </SpotlightCard>
      </div>

      {/* Earned Certificates (Students) */}
      {currentUser?.role === "student" && (
        <section id="earnedCertsSection" className="panel-card" style={{ marginTop: "2rem" }}>
          <p className="eyebrow">Verified Credentials</p>
          <h2>My Earned Certificates</h2>

          {loadingCerts ? (
            <p className="placeholder-text">Loading certificates...</p>
          ) : certificates.length === 0 ? (
            <p className="placeholder-text">
              Complete 100% of lessons in an enrolled course to earn your first Verified Certificate.
            </p>
          ) : (
            <div className="courses-grid" style={{ marginTop: "1rem" }}>
              {certificates.map((cert) => (
                <SpotlightCard
                  key={cert.id || cert.certificateId}
                  as="article"
                  theme="light"
                  spotlightColor="#1F3FB0"
                  intensity={0.09}
                  borderGlow={0.55}
                  className="course-card"
                >
                  <div className="course-meta">
                    <span className="course-tag">{cert.courseCategory || "General"}</span>
                    <span className="badge badge-published">Verified</span>
                  </div>
                  <h3>{cert.courseTitle}</h3>
                  <p className="course-description">
                    Issued on{" "}
                    {new Date(cert.issuedAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                    <br />
                    ID: <code>{cert.certificateId}</code>
                  </p>
                  <button
                    type="button"
                    className="button"
                    onClick={() => setActiveCertificate(cert)}
                  >
                    View Certificate
                  </button>
                </SpotlightCard>
              ))}
            </div>
          )}
        </section>
      )}

      {activeCertificate && (
        <CertificateModal
          certificate={activeCertificate}
          onClose={() => setActiveCertificate(null)}
        />
      )}
    </main>
  );
}

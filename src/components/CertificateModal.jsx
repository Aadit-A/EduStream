import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";

// Renders the printable LearnFlow Verified Certificate preview modal.
export default function CertificateModal({ certificate, onClose }) {
  const navigate = useNavigate();

  // Closes the certificate modal or navigates back to the courses catalog.
  const handleClose = () => {
    if (onClose) {
      onClose();
    } else {
      navigate(-1);
    }
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  if (!certificate) return null;

  const formattedDate = certificate.issuedAt
    ? new Date(certificate.issuedAt)
        .toLocaleDateString("en-US", {
          month: "long",
          day: "2-digit",
          year: "numeric",
        })
        .toUpperCase()
    : "";

  return (
    <div
      className="cert-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Verified Course Completion Certificate"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="cert-modal-container">
        <div className="cert-modal-toolbar no-print">
          <span className="cert-modal-toolbar-title">Verified Course Certificate</span>
          <div className="cert-modal-toolbar-actions">
            <button type="button" className="button" onClick={() => window.print()}>
              Print / Save PDF
            </button>
            <button type="button" className="button secondary" onClick={handleClose}>
              Close
            </button>
          </div>
        </div>

        {/* Printable Certificate Sheet */}
        <article className="cert-sheet" id="printableCertificate">
          <div className="cert-inner-frame">
            <div className="cert-left-col">
              <div className="cert-brand-block">
                <span className="cert-brand-serif">LearnFlow</span>
                <span className="cert-brand-sub">ONLINE LEARNING PLATFORM</span>
              </div>

              <p className="cert-date">{formattedDate}</p>

              <h1 className="cert-student-name">{certificate.studentName}</h1>

              <p className="cert-statement">
                has successfully completed the online course
              </p>

              <h2 className="cert-course-title">{certificate.courseTitle}</h2>
              <p className="cert-course-category">
                Subject Area: {certificate.courseCategory || "General"}
              </p>

              <div className="cert-signature-block">
                <div className="cert-signature-script">
                  {certificate.instructorName || "LearnFlow Faculty"}
                </div>
                <div className="cert-signature-line" />
                <p className="cert-signature-caption">
                  {certificate.instructorName || "LearnFlow Faculty"}
                  <br />
                  Course Instructor · LearnFlow LMS
                </p>
              </div>
            </div>

            <div className="cert-right-col">
              <div className="cert-ribbon">
                <p className="cert-ribbon-title">
                  VERIFIED
                  <br />
                  CERTIFICATE
                </p>

                <div className="cert-ribbon-badge">WITH COMPLETION</div>

                {/* Circular Verified Seal */}
                <div className="cert-seal" aria-hidden="true">
                  <svg viewBox="0 0 120 120" width="110" height="110">
                    <circle
                      cx="60"
                      cy="60"
                      r="54"
                      fill="none"
                      stroke="#334155"
                      strokeWidth="1.5"
                      strokeDasharray="3 2"
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r="45"
                      fill="none"
                      stroke="#1e293b"
                      strokeWidth="1.2"
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r="32"
                      fill="none"
                      stroke="#475569"
                      strokeWidth="1"
                    />
                    <text
                      x="60"
                      y="56"
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill="#0f172a"
                      letterSpacing="1"
                    >
                      LEARNFLOW
                    </text>
                    <text
                      x="60"
                      y="71"
                      textAnchor="middle"
                      fontSize="8"
                      fontWeight="600"
                      fill="#1d4ed8"
                      letterSpacing="1.5"
                    >
                      VERIFIED
                    </text>
                  </svg>
                </div>
              </div>

              <div className="cert-verify-footer">
                <p className="cert-verify-label">
                  Certificate ID: <strong>{certificate.certificateId}</strong>
                </p>
                <p className="cert-verify-note">
                  LearnFlow confirms the identity of this learner and completion of all
                  published course lessons.
                </p>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}

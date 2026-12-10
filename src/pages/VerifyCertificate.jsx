import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { API_BASE } from "../api/api.js";
import CertificateModal from "../components/CertificateModal.jsx";

// Verifies a certificate ID via the API and renders the public credential sheet.
export default function VerifyCertificate() {
  const { certificateId } = useParams();
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function lookup() {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(
          `${API_BASE}/certificates/verify/${encodeURIComponent(certificateId || "")}`
        );
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.valid) {
          setError(data?.message || "Certificate could not be verified.");
          setResult(null);
        } else {
          setResult(data.certificate);
        }
      } catch {
        setError("Unable to reach verification server.");
      } finally {
        setLoading(false);
      }
    }
    lookup();
  }, [certificateId]);

  if (loading) {
    return (
      <main className="page-shell">
        <section className="intro-card">
          <p className="eyebrow">Certificate Verification</p>
          <h1>Verifying credential...</h1>
        </section>
      </main>
    );
  }

  if (error || !result) {
    return (
      <main className="page-shell">
        <section className="intro-card">
          <p className="eyebrow">Certificate Verification</p>
          <h1>Certificate Not Found</h1>
          <p>{error || "No matching certificate was found."}</p>
          <Link to="/courses" className="button" style={{ textDecoration: "none" }}>
            Browse Courses
          </Link>
        </section>
      </main>
    );
  }

  return <CertificateModal certificate={result} />;
}

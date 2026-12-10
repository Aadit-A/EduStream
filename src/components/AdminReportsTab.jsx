import React, { useState } from "react";
import { apiPatch, apiDelete } from "../api/api.js";

const STATUS_LABELS = {
  open: "Open",
  in_review: "In Review",
  resolved: "Resolved",
};

// Renders the admin tab for reviewing, updating, and deleting user contact reports.
export default function AdminReportsTab({ reports, isLoading, onRefresh }) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [busyId, setBusyId] = useState(null);

  // Displays a temporary status message in the admin reports panel.
  const showMsg = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: "", text: "" }), 3500);
  };

  // Updates the resolution status of a submitted contact report.
  const handleStatusChange = async (report, nextStatus) => {
    setBusyId(report.id);
    const res = await apiPatch(`/contact-reports/${encodeURIComponent(report.id)}`, {
      status: nextStatus,
    });
    setBusyId(null);

    if (!res || !res.report) {
      showMsg("error", res?.message || "Failed to update report status.");
      return;
    }

    showMsg("success", `Report marked as ${STATUS_LABELS[nextStatus] || nextStatus}.`);
    await onRefresh();
  };

  // Deletes a selected contact report after confirmation.
  const handleDeleteReport = async (report) => {
    const confirmed = window.confirm(
      `Delete report "${report.subject}" from ${report.name}?`
    );
    if (!confirmed) return;

    setBusyId(report.id);
    const ok = await apiDelete(`/contact-reports/${encodeURIComponent(report.id)}`);
    setBusyId(null);

    if (!ok) {
      showMsg("error", "Failed to delete report.");
      return;
    }

    showMsg("success", "Report deleted.");
    await onRefresh();
  };

  const filtered = reports.filter(
    (r) => statusFilter === "all" || r.status === statusFilter
  );

  return (
    <section className="panel-card" style={{ marginTop: "1.5rem" }} aria-labelledby="contactReportsHeading">
      <div className="section-header-row" style={{ marginBottom: "1.25rem" }}>
        <div>
          <p className="eyebrow">User Complaints &amp; Support</p>
          <h2 id="contactReportsHeading" style={{ margin: 0 }}>
            Contact Us Reports
          </h2>
        </div>

        <div className="admin-logs-controls">
          <select
            aria-label="Filter reports by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="in_review">In Review</option>
            <option value="resolved">Resolved</option>
          </select>
          <button
            type="button"
            className="button secondary"
            onClick={onRefresh}
            disabled={isLoading}
          >
            {isLoading ? "Refreshing..." : "Refresh Reports"}
          </button>
        </div>
      </div>

      {feedback.text && (
        <div
          className={feedback.type === "error" ? "error-banner" : "success-message"}
          style={{ marginBottom: "1rem" }}
          role="status"
        >
          <p style={{ margin: 0 }}>{feedback.text}</p>
        </div>
      )}

      <div className="admin-table-wrap">
        <table className="admin-table admin-logs-table">
          <thead>
            <tr>
              <th>From</th>
              <th>Type</th>
              <th>Subject &amp; Message</th>
              <th>Status</th>
              <th>Submitted</th>
              <th className="actions-col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && reports.length === 0 ? (
              <tr>
                <td colSpan={6} className="placeholder-text">
                  Loading reports...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="placeholder-text">
                  No contact reports found.
                </td>
              </tr>
            ) : (
              filtered.map((report) => (
                <tr key={report.id}>
                  <td>
                    <strong>{report.name}</strong>
                    <br />
                    <span className="placeholder-text" style={{ fontSize: "0.8rem" }}>
                      {report.email}
                    </span>
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <span className="badge badge-draft">{report.category}</span>
                  </td>
                  <td style={{ minWidth: "280px" }}>
                    <strong>{report.subject}</strong>
                    <p
                      style={{
                        margin: "0.3rem 0 0",
                        fontSize: "0.86rem",
                        color: "var(--text-soft)",
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {report.message}
                    </p>
                  </td>
                  <td>
                    <select
                      aria-label={`Status for report ${report.subject}`}
                      value={report.status}
                      disabled={busyId === report.id}
                      onChange={(e) => handleStatusChange(report, e.target.value)}
                    >
                      <option value="open">Open</option>
                      <option value="in_review">In Review</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </td>
                  <td style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                    {report.createdAt
                      ? new Date(report.createdAt).toLocaleString()
                      : "—"}
                  </td>
                  <td>
                    <div className="admin-row-actions">
                      <button
                        type="button"
                        className="button danger-btn"
                        disabled={busyId === report.id}
                        onClick={() => handleDeleteReport(report)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

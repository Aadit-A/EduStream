import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE, TOKEN_KEY, apiGet, apiPatch } from "../api/api.js";
import { useAuth } from "../context/AuthContext.jsx";

// Renders the student notification bell, dropdown menu, and live SSE toast alerts.
export default function NotificationBell() {
  const { currentUser, isLoggedIn } = useAuth();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const dropdownRef = useRef(null);

  const canReceiveAlerts =
    isLoggedIn && (currentUser?.role === "student" || currentUser?.role === "admin");

  const fetchNotifications = useCallback(async () => {
    if (!canReceiveAlerts) return;
    const data = await apiGet("/notifications");
    if (data && Array.isArray(data.notifications)) {
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount || 0);
    }
  }, [canReceiveAlerts]);

  useEffect(() => {
    if (!canReceiveAlerts) return;
    fetchNotifications();

    const token = typeof sessionStorage !== "undefined" ? sessionStorage.getItem(TOKEN_KEY) : null;
    if (!token) return;

    const eventSource = new EventSource(
      `${API_BASE}/notifications/stream?token=${encodeURIComponent(token)}`
    );

    const handleIncomingAlert = (event) => {
      try {
        const payload = JSON.parse(event.data);
        setNotifications((prev) => [payload, ...prev]);
        setUnreadCount((prev) => prev + 1);
        setToast(payload);
        setTimeout(() => {
          setToast((curr) => (curr?.id === payload.id ? null : curr));
        }, 6000);
      } catch {
        // Ignore malformed SSE payload
      }
    };

    eventSource.addEventListener("video_uploaded", handleIncomingAlert);
    eventSource.addEventListener("course_alert", handleIncomingAlert);
    eventSource.addEventListener("admin_alert", handleIncomingAlert);

    return () => {
      eventSource.close();
    };
  }, [canReceiveAlerts, fetchNotifications]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  if (!canReceiveAlerts) {
    return null;
  }

  // Marks a notification as read and navigates to its linked course or video.
  const handleNotificationClick = async (notif) => {
    if (!notif.isRead) {
      await apiPatch(`/notifications/${notif.id}/read`, {});
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
    setIsOpen(false);
    setToast(null);
    if (notif.link) {
      navigate(notif.link);
      return;
    }
    if (notif.courseId) {
      const courseQuery = encodeURIComponent(notif.courseId);
      const videoQuery = notif.videoId ? `&video=${encodeURIComponent(notif.videoId)}` : "";
      navigate(`/course-details?id=${courseQuery}${videoQuery}`);
    }
  };

  // Marks all student notifications as read via the API.
  const handleMarkAllRead = async () => {
    await apiPatch("/notifications/read-all", {});
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  return (
    <div className="notification-bell-wrap" ref={dropdownRef}>
      <button
        type="button"
        className="button secondary notification-bell-btn"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={`Notifications (${unreadCount} unread)`}
      >
        <span>Alerts</span>
        {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
      </button>

      {isOpen && (
        <div className="notification-dropdown" role="menu">
          <div className="notification-dropdown-header">
            <strong>Notifications</strong>
            {unreadCount > 0 && (
              <button
                type="button"
                className="notification-mark-read-btn"
                onClick={handleMarkAllRead}
              >
                Mark all read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="notification-empty">No notifications yet.</p>
          ) : (
            <ul className="notification-list">
              {notifications.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    className={`notification-item ${n.isRead ? "read" : "unread"}`}
                    onClick={() => handleNotificationClick(n)}
                  >
                    <strong>{n.title}</strong>
                    <span>{n.message}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {toast && (
        <div
          className="toast-banner"
          role="status"
          onClick={() => handleNotificationClick(toast)}
        >
          <p className="eyebrow" style={{ marginBottom: "0.2rem" }}>
            {toast.type === "contact_report"
              ? "New Contact Report"
              : toast.type === "certificate"
              ? "Certificate Notice"
              : "New Alert"}
          </p>
          <strong>{toast.title}</strong>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.85rem" }}>{toast.message}</p>
        </div>
      )}
    </div>
  );
}

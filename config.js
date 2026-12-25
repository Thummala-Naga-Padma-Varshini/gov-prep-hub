"use strict";

/* =========================================================
   Gov Prep Hub — config.js
   Central backend URL configuration for local & production
   ========================================================= */

(function () {
  const isLocal =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1" ||
    window.location.protocol === "file:";

  // In Phase 7 (Deployment), replace this with your live Render URL (no trailing slash).
  const API_BASE_URL = isLocal
    ? "http://localhost:5000"
    : "https://YOUR-RENDER-BACKEND-URL.onrender.com";

  window.GPH_CONFIG = {
    API_BASE_URL,
    USERS_API: `${API_BASE_URL}/api/users`,
    QUIZ_API: `${API_BASE_URL}/api/quiz`
  };
})();
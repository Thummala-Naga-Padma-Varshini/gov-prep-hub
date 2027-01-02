
"use strict";

require("dotenv").config({
  path: require("path").resolve(__dirname, "../.env"),
});

// ---------- Imports ----------
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const http = require("http");
const mongoose = require("mongoose");
const { Server } = require("socket.io");

const connectDB = require("./config/db");
const userRoutes = require("./routes/userRoutes");
const quizRoutes = require("./routes/quizRoutes");
const registerArenaSocket = require("./socket/arenaSocket");
const friendRoutes = require("./routes/friendRoutes");

// ---------- App Configuration ----------
const app = express();
const PORT = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === "production";

// Needed on platforms like Render so rate limiting reads real client IPs
app.set("trust proxy", 1);

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  : null;

const corsOrigin =
  allowedOrigins && allowedOrigins.length > 0
    ? allowedOrigins
    : isProduction
      ? false
      : true;

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many attempts. Please wait 15 minutes and try again."
  }
});

// ---------- Middleware ----------
app.use(helmet());

app.use(
  cors({
    origin: corsOrigin,
    methods: ["GET", "POST", "PUT"],
    credentials: true
  })
);

app.use(express.json({ limit: "1mb" }));

// ---------- Health Check ----------
app.get("/health", async (req, res) => {
  const readyState = mongoose.connection.readyState;

  const stateText = [
    "disconnected",
    "connected",
    "connecting",
    "disconnecting"
  ][readyState] || "unknown";

  if (readyState !== 1 || !mongoose.connection.db) {
    return res.status(503).json({
      success: false,
      status: "not_ready",
      mongodb: {
        readyState,
        stateText
      },
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    });
  }

  try {
    await mongoose.connection.db.admin().ping();

    return res.status(200).json({
      success: true,
      status: "ok",
      mongodb: {
        readyState,
        stateText
      },
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("Health check failed:", error.message);

    return res.status(503).json({
      success: false,
      status: "database_unavailable",
      mongodb: {
        readyState,
        stateText: "unavailable"
      },
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    });
  }
});

// ---------- Root Route ----------
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Gov Prep Hub Backend is running!"
  });
});

// ---------- API Routes ----------
app.use("/api/users/login", authLimiter);
app.use("/api/users/register", authLimiter);
app.use("/api/users", userRoutes);
app.use("/api/quiz", quizRoutes);
app.use("/api/arena", require("./routes/arenaRoutes"));
app.use("/api/friends", friendRoutes);

// ---------- User API Test ----------
app.get("/api/users", (req, res) => {
  res.status(200).json({
    success: true,
    message: "User API is working!",
    availableRoutes: [
      "POST /api/users/register",
      "POST /api/users/login",
      "PUT /api/users/update-exam"
    ]
  });
});

// ---------- 404 Handler ----------
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
});

// ---------- Global Error Handler ----------
app.use((err, req, res, next) => {
  console.error("[error]", err);

  const status = err.status || err.statusCode || 500;

  res.status(status).json({
    success: false,
      message:
    status >= 500 && isProduction
      ? "Internal server error"
      : err.message || "Internal server error"
  });
});


// ---------- HTTP and Socket.IO ----------
const httpServer = http.createServer(app);

const jwt = require("jsonwebtoken");
const User = require("./models/User");

const io = new Server(httpServer, {
  cors: {
    origin: process.env.CORS_ORIGIN?.split(",") ?? true,
    methods: ["GET", "POST", "PUT"],
    credentials: true
  }
});

// ---------- Socket.IO Authentication ----------
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error("Authentication required. Please log in."));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.userId)
      .select("_id name email")
      .lean();

    if (!user) {
      return next(new Error("User account not found."));
    }

    socket.data.userId = String(user._id);
    socket.data.userName = user.name;

    next();
  } catch (error) {
    next(new Error("Invalid or expired login session."));
  }
});

// ---------- Friends Arena ----------
registerArenaSocket(io);


// ---------- Graceful Shutdown ----------
let shuttingDown = false;

async function gracefulShutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log(`${signal} received. Shutting down gracefully...`);

  const forceExit = setTimeout(() => {
    console.error("Shutdown timed out.");
    process.exit(1);
  }, 10000);

  forceExit.unref();

  httpServer.close(async () => {
    try {
      await mongoose.disconnect();
      clearTimeout(forceExit);
      console.log("MongoDB disconnected. Server shut down.");
      process.exit(0);
    } catch (error) {
      console.error("Shutdown error:", error.message);
      process.exit(1);
    }
  });

  io.close();
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));

// ---------- Start Server ----------
async function startServer() {
  try {
      if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing from the environment variables.");
  }
    await connectDB();

    httpServer.listen(PORT, () => {
      console.log(`Gov Prep Hub Backend listening on port ${PORT}`);
      console.log("Socket.IO server is ready!");
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
}

startServer();
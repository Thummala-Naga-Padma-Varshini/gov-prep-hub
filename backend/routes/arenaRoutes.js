const express = require("express");
const crypto = require("crypto");
const User = require("../models/User");
const StudyRoom = require("../models/StudyRoom");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();
router.use(authMiddleware);

const SUBJECTS = [
  "Reasoning",
  "Quantitative Aptitude",
  "English",
  "General Awareness"
];
const MAX_MEMBERS = 8;

const publicRoom = room => ({
  id: room._id,
  name: room.name,
  subject: room.subject,
  code: room.code,
  memberCount: room.members.length,
  maxMembers: MAX_MEMBERS
});

const handle = fn => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    console.error("Arena error:", error);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
};

router.get("/dashboard", handle(async (req, res) => {
  const user = await User.findById(req.userId).select("name");
  if (!user) return res.status(404).json({ message: "User not found" });
  const rooms = await StudyRoom.find({ members: req.userId }).sort({ createdAt: -1 });
  res.json({ name: user.name, rooms: rooms.map(publicRoom) });
}));

router.post("/rooms", handle(async (req, res) => {
  const { name, subject } = req.body || {};
  const cleanName = typeof name === "string" ? name.trim() : "";
  if (!cleanName || cleanName.length > 60) {
    return res.status(400).json({ message: "Enter a room name (up to 60 characters)." });
  }
  if (!SUBJECTS.includes(subject)) {
    return res.status(400).json({ message: "Choose a subject from the list." });
  }
  const room = await StudyRoom.create({
    name: cleanName,
    subject,
    code: crypto.randomBytes(4).toString("hex").toUpperCase(),
    owner: req.userId,
    members: [req.userId]
  });
  res.status(201).json({ room: publicRoom(room) });
}));


router.post("/rooms/join", handle(async (req, res) => {
  const code = String(req.body?.code || "").trim().toUpperCase();

  if (!/^[A-F0-9]{8}$/.test(code)) {
    return res.status(400).json({
      message: "Enter a valid 8-character room code."
    });
  }

  const existingRoom = await StudyRoom.findOne({ code });

  if (!existingRoom) {
    return res.status(404).json({
      message: "Room not found."
    });
  }

  if (existingRoom.members.some(
    member => member.toString() === req.userId.toString()
  )) {
    return res.json({ room: publicRoom(existingRoom) });
  }

  const room = await StudyRoom.findOneAndUpdate(
    {
      _id: existingRoom._id,
      [`members.${MAX_MEMBERS - 1}`]: { $exists: false }
    },
    { $addToSet: { members: req.userId } },
    { new: true, runValidators: true }
  );

  if (!room) {
    return res.status(409).json({
      message: "This room is full. Maximum 8 members allowed."
    });
  }

  res.json({ room: publicRoom(room) });
}));
module.exports = router;
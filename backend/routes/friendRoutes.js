
"use strict";

const express = require("express");
const mongoose = require("mongoose");

const User = require("../models/User");
const Friend = require("../models/Friend");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authMiddleware);

// Search registered users by name.
router.get("/search", async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();

    if (q.length < 2 || q.length > 50) {
      return res.status(400).json({
        message: "Enter at least 2 characters."
      });
    }

    const users = await User.find({
      _id: { $ne: req.userId },
      name: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" }
    })
      .select("_id name selectedExam")
      .limit(20)
      .lean();

    res.json({ users });
  } catch (error) {
    console.error("Friend search error:", error);
    res.status(500).json({ message: "Unable to search users." });
  }
});

// Send a friend request.
router.post("/request/:userId", async (req, res) => {
  try {
    const targetId = req.params.userId;

    if (!mongoose.isValidObjectId(targetId)) {
      return res.status(400).json({ message: "Invalid user ID." });
    }

    if (String(targetId) === String(req.userId)) {
      return res.status(400).json({ message: "You cannot add yourself." });
    }

    const target = await User.findById(targetId).select("_id");

    if (!target) {
      return res.status(404).json({ message: "User not found." });
    }

    const existing = await Friend.findOne({
      $or: [
        { requester: req.userId, recipient: targetId },
        { requester: targetId, recipient: req.userId }
      ]
    });

    if (existing) {
      return res.status(409).json({
        message: "A friend request or friendship already exists."
      });
    }

    const request = await Friend.create({
      requester: req.userId,
      recipient: targetId,
      status: "pending"
    });

    res.status(201).json({
      message: "Friend request sent.",
      requestId: request._id
    });
  } catch (error) {
    console.error("Friend request error:", error);

    res.status(error.code === 11000 ? 409 : 500).json({
      message: error.code === 11000
        ? "A request already exists."
        : "Unable to send friend request."
    });
  }
});

// View incoming requests.
router.get("/requests", async (req, res) => {
  try {
    const requests = await Friend.find({
      recipient: req.userId,
      status: "pending"
    })
      .populate("requester", "name selectedExam")
      .sort({ createdAt: -1 })
      .lean();

    res.json({ requests });
  } catch (error) {
    console.error("Incoming requests error:", error);
    res.status(500).json({ message: "Unable to load requests." });
  }
});

// Accept a received request.
router.put("/accept/:requestId", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.requestId)) {
      return res.status(400).json({ message: "Invalid request ID." });
    }

    const request = await Friend.findOneAndUpdate(
      {
        _id: req.params.requestId,
        recipient: req.userId,
        status: "pending"
      },
      { $set: { status: "accepted" } },
      { returnDocument: "after" }
    );

    if (!request) {
      return res.status(404).json({
        message: "Pending friend request not found."
      });
    }

    res.json({ message: "Friend request accepted." });
  } catch (error) {
    console.error("Accept request error:", error);
    res.status(500).json({ message: "Unable to accept request." });
  }
});

// Reject a received request.
router.delete("/reject/:requestId", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.requestId)) {
      return res.status(400).json({ message: "Invalid request ID." });
    }

    const request = await Friend.findOneAndDelete({
      _id: req.params.requestId,
      recipient: req.userId,
      status: "pending"
    });

    if (!request) {
      return res.status(404).json({
        message: "Pending request not found."
      });
    }

    res.json({ message: "Friend request rejected." });
  } catch (error) {
    console.error("Reject request error:", error);
    res.status(500).json({ message: "Unable to reject request." });
  }
});

// List accepted friends.
router.get("/", async (req, res) => {
  try {
    const friendships = await Friend.find({
      status: "accepted",
      $or: [
        { requester: req.userId },
        { recipient: req.userId }
      ]
    }).lean();

    const friendIds = friendships.map(friend =>
      String(friend.requester) === String(req.userId)
        ? friend.recipient
        : friend.requester
    );

    const friends = await User.find({
      _id: { $in: friendIds }
    })
      .select("_id name selectedExam")
      .lean();

    res.json({ friends });
  } catch (error) {
    console.error("Friends list error:", error);
    res.status(500).json({ message: "Unable to load friends." });
  }
});

// Remove an accepted friendship.
router.delete("/:userId", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.userId)) {
      return res.status(400).json({ message: "Invalid user ID." });
    }

    const result = await Friend.findOneAndDelete({
      status: "accepted",
      $or: [
        { requester: req.userId, recipient: req.params.userId },
        { requester: req.params.userId, recipient: req.userId }
      ]
    });

    if (!result) {
      return res.status(404).json({ message: "Friendship not found." });
    }

    res.json({ message: "Friend removed." });
  } catch (error) {
    console.error("Remove friend error:", error);
    res.status(500).json({ message: "Unable to remove friend." });
  }
});

module.exports = router;

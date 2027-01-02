
"use strict";

const mongoose = require("mongoose");

const friendSchema = new mongoose.Schema(
  {
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    status: {
      type: String,
      enum: ["pending", "accepted"],
      default: "pending",
      required: true
    }
  },
  { timestamps: true }
);

// Prevent duplicate requests in the same direction.
friendSchema.index(
  { requester: 1, recipient: 1 },
  { unique: true }
);

// Prevent a user from sending a request to themselves.
friendSchema.pre("validate", function () {
  if (String(this.requester) === String(this.recipient)) {
    throw new Error("You cannot add yourself as a friend.");
  }
});

module.exports = mongoose.model("Friend", friendSchema);

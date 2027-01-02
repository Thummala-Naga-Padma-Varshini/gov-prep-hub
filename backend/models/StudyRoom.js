
const mongoose = require("mongoose");

const studyRoomSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60
    },
    subject: {
      type: String,
      required: true
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    members: {
      type: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
      }],
      validate: {
        validator: members => members.length <= 8,
        message: "A study room can have at most 8 members."
      }
    }
  },
  { timestamps: true }
);

studyRoomSchema.index({ members: 1, createdAt: -1 });

module.exports = mongoose.model("StudyRoom", studyRoomSchema);

"use strict";

const crypto = require("crypto");
const Question = require("../models/Question");
const StudyRoom = require("../models/StudyRoom");
const ArenaMatchResult = require("../models/ArenaMatchResult");
const Friend = require("../models/Friend");

const activeRooms = new Map();
// Tracks all active browser connections for each user.
const onlineUsers = new Map();

const EXAM_NAME = "SSC CHSL";
const QUESTIONS_PER_MATCH = 5;
const MAX_PLAYERS = 8;

const SUBJECTS = [
  "Reasoning",
  "Quantitative Aptitude",
  "English",
  "General Awareness"
];

function generateRoomCode() {
  return crypto.randomBytes(4).toString("hex").toUpperCase();
}

async function createUniqueRoomCode() {
  let code;

  do {
    code = generateRoomCode();
  } while (
    activeRooms.has(code) ||
    await StudyRoom.exists({ code })
  );

  return code;
}

function shuffleArray(array) {
  const shuffled = [...array];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled;
}

function publicPlayers(room) {
  return room.players.map(player => ({
    socketId: player.socketId,
    name: player.name
  }));
}

function getLeaderboard(room) {
  return room.players
    .map(player => {
      const answers =
        room.quiz?.submissions.get(player.socketId) || new Map();

      let score = 0;

      for (const question of room.quiz?.questions || []) {
        const submitted = answers.get(String(question._id));

        if (submitted?.isCorrect) {
          score++;
        }
      }

      return {
        socketId: player.socketId,
        name: player.name,
        score,
        answered: answers.size,
        totalQuestions: QUESTIONS_PER_MATCH,
        finished: answers.size === QUESTIONS_PER_MATCH
      };
    })
    .sort((a, b) => b.score - a.score);
}

function sendPlayers(io, code, room) {
  io.to(code).emit("arena:playersUpdated", publicPlayers(room));
}

async function finishQuizIfReady(io, code, room) {
  if (!room.quiz || room.quiz.finishedAt) return;

  const allFinished = room.players.every(player => {
    const answers = room.quiz.submissions.get(player.socketId);
    return answers?.size === QUESTIONS_PER_MATCH;
  });

  if (!allFinished) return;

  room.quiz.finishedAt = Date.now();

  const leaderboard = getLeaderboard(room);

  try {
    const durationSeconds = Math.max(
      0,
      Math.round(
        (room.quiz.finishedAt - room.quiz.startedAt) / 1000
      )
    );

    const results = room.players.map(player => {
      const answers =
        room.quiz.submissions.get(player.socketId) || new Map();

      const correctAnswers = [...answers.values()]
        .filter(answer => answer.isCorrect).length;

      const wrongAnswers = answers.size - correctAnswers;
      const skippedQuestions =
        QUESTIONS_PER_MATCH - answers.size;

      return {
        matchId: `${room.id}-${room.quiz.startedAt}`,
        room: room.id,
        roomCode: room.code,
        exam: EXAM_NAME,
        subject: room.subject,
        player: player.userId,
        playerName: player.name,
        totalQuestions: QUESTIONS_PER_MATCH,
        correctAnswers,
        wrongAnswers,
        skippedQuestions,
        score: correctAnswers,
        accuracy: Math.round(
          (correctAnswers / QUESTIONS_PER_MATCH) * 100
        ),
        timeTaken: durationSeconds
      };
    });

    await ArenaMatchResult.insertMany(results, {
      ordered: false
    });

    console.log(
      `[Arena] Saved ${results.length} match results for room ${code}`
    );
  } catch (error) {
    console.error("[Arena] Match result save failed:", error);
  }

  io.to(code).emit("arena:quizFinished", {
    leaderboard,
    totalQuestions: QUESTIONS_PER_MATCH
  });
}

function registerArenaSocket(io) {
  io.on("connection", async socket => {
    const userId = String(socket.data.userId || "");
    const userName = socket.data.userName;

    console.log("Arena connected:", userName, socket.id);
    // Give each authenticated user a private Socket.IO room.
    socket.join(`user:${userId}`);

    // Track multiple tabs and devices for the same user.
    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }

    onlineUsers.get(userId).add(socket.id);

    // Load accepted friends and send the current online snapshot.
    try {
      const friendships = await Friend.find({
        status: "accepted",
        $or: [
          { requester: userId },
          { recipient: userId }
        ]
      }).select("requester recipient").lean();

      const friendIds = friendships.map(friend =>
        String(friend.requester) === userId
          ? String(friend.recipient)
          : String(friend.requester)
      );

      const onlineFriendIds = friendIds.filter(
        friendId => onlineUsers.has(friendId)
      );

      socket.emit("friends:presenceSnapshot", onlineFriendIds);

      // Notify accepted friends that this user is online.
      for (const friendId of friendIds) {
        io.to(`user:${friendId}`).emit("friends:presenceChanged", {
          userId,
          status: "online"
        });
      }
    } catch (error) {
      console.error("[Presence] Initial presence error:", error);
    }

    // CREATE ROOM
    socket.on("arena:createRoom", async ({ subject } = {}, callback) => {
      console.log("[Arena] CREATE ROOM EVENT RECEIVED:", {
        userId,
        userName,
        subject,
        socketId: socket.id
      });

      try {
        if (!userId || !userName) {
          return (typeof callback === "function" ? callback : () => {})({
            success: false,
            message: "Please log in again."
          });
        }

        if (!SUBJECTS.includes(subject)) {
          return (typeof callback === "function" ? callback : () => {})({
            success: false,
            message: "Choose a valid subject."
          });
        }

        const code = await createUniqueRoomCode();

        const savedRoom = await StudyRoom.create({
          name: `${subject} Study Room`,
          subject,
          code,
          owner: userId,
          members: [userId]
        });

        leaveCurrentRoom(socket);

        const room = {
          id: String(savedRoom._id),
          code,
          subject,
          ownerId: userId,
          hostId: socket.id,
          players: [{
            socketId: socket.id,
            userId,
            name: userName
          }],
          quiz: null
        };

        activeRooms.set(code, room);

        console.log("[Arena] Joining Socket.IO room:", code);

        await socket.join(code);

        console.log("[Arena] Socket joined successfully:", {
          socketId: socket.id,
          roomCode: code
        });

        socket.data.arenaRoom = code;

        console.log("[Arena] Sending create-room acknowledgement:", code);

        if (typeof callback === "function") {
          callback({
            success: true,
            roomId: room.id,
            roomCode: code,
            subject,
            role: "host",
            players: publicPlayers(room),
            memberCount: savedRoom.members.length,
            maxPlayers: MAX_PLAYERS
          });
        }

        console.log("[Arena] Create-room acknowledgement sent:", code);

      } catch (error) {
        console.error("Arena create room error:", error);

        (typeof callback === "function" ? callback : () => {})({
          success: false,
          message: "Unable to create the room."
        });
      }
    });

    // JOIN ROOM
    socket.on("arena:joinRoom", async ({ roomCode } = {}, callback) => {
      try {
        const code = String(roomCode || "").trim().toUpperCase();

        if (!/^[A-F0-9]{8}$/.test(code)) {
          return (typeof callback === "function" ? callback : () => {})({
            success: false,
            message: "Enter a valid 8-character room code."
          });
        }

        const savedRoom = await StudyRoom.findOne({ code });

        if (!savedRoom) {
          return (typeof callback === "function" ? callback : () => {})({
            success: false,
            message: "Room not found."
          });
        }

        if (!SUBJECTS.includes(savedRoom.subject)) {
          return (typeof callback === "function" ? callback : () => {})({
            success: false,
            message: "This room has an unsupported subject."
          });
        }

        let room = activeRooms.get(code);

        if (room?.quiz) {
          return (typeof callback === "function" ? callback : () => {})({
            success: false,
            message: "The quiz has already started."
          });
        }

        if (room?.players.some(player => player.userId === userId)) {
          return (typeof callback === "function" ? callback : () => {})({
            success: false,
            message: "You are already in this room."
          });
        }

        const alreadyMember = savedRoom.members.some(
          member => String(member) === userId
        );

        let updatedRoom = savedRoom;

        if (!alreadyMember) {
          updatedRoom = await StudyRoom.findOneAndUpdate(
            {
              _id: savedRoom._id,
              members: { $ne: userId },
              $expr: {
                $lt: [
                  { $size: "$members" },
                  MAX_PLAYERS
                ]
              }
            },
            {
              $addToSet: { members: userId }
            },
            {
              new: true
            }
          );

          if (!updatedRoom) {
            return (typeof callback === "function" ? callback : () => {})({
              success: false,
              message: "This room is full. Maximum 8 members allowed."
            });
          }
        }

        if (updatedRoom.members.length > MAX_PLAYERS) {
          return (typeof callback === "function" ? callback : () => {})({
            success: false,
            message: "This room is full."
          });
        }

        if (!room) {
          room = {
            id: String(savedRoom._id),
            code,
            subject: savedRoom.subject,
            ownerId: String(savedRoom.owner),
            hostId: null,
            players: [],
            quiz: null
          };

          activeRooms.set(code, room);
        }

        leaveCurrentRoom(socket);

        room.players.push({
          socketId: socket.id,
          userId,
          name: userName
        });

        // The first connected player becomes the active host.
        if (!room.hostId) {
          room.hostId = socket.id;
        }

        await socket.join(code);
        socket.data.arenaRoom = code;

        sendPlayers(io, code, room);

        (typeof callback === "function" ? callback : () => {})({
          success: true,
          roomId: room.id,
          roomCode: code,
          subject: room.subject,
          role: room.hostId === socket.id ? "host" : "guest",
          players: publicPlayers(room),
          memberCount: updatedRoom.members.length,
          maxPlayers: MAX_PLAYERS
        });

      } catch (error) {
        console.error("Arena join room error:", error);

        (typeof callback === "function" ? callback : () => {})({
          success: false,
          message: "Unable to join the room."
        });
      }
    });

    // START QUIZ
    socket.on("arena:startQuiz", async callback => {
      try {
        const code = socket.data.arenaRoom;
        const room = activeRooms.get(code);

        if (!room) {
          return (typeof callback === "function" ? callback : () => {})({
            success: false,
            message: "Room not found."
          });
        }

        if (room.hostId !== socket.id) {
          return (typeof callback === "function" ? callback : () => {})({
            success: false,
            message: "Only the host can start the quiz."
          });
        }

        if (room.quiz) {
          return (typeof callback === "function" ? callback : () => {})({
            success: false,
            message: "The quiz has already started."
          });
        }

        if (room.players.length < 2) {
          return (typeof callback === "function" ? callback : () => {})({
            success: false,
            message: "At least two players are required."
          });
        }

        const availableQuestions = await Question.find({
          exam: EXAM_NAME,
          subject: room.subject
        })
          .select("+answer")
          .lean();

        if (availableQuestions.length < QUESTIONS_PER_MATCH) {
          return (typeof callback === "function" ? callback : () => {})({
            success: false,
            message:
              `Only ${availableQuestions.length} questions are available. ` +
              "At least 5 are required."
          });
        }

        const selectedQuestions = shuffleArray(
          availableQuestions
        ).slice(0, QUESTIONS_PER_MATCH);

        room.quiz = {
          questions: selectedQuestions,
          submissions: new Map(),
          startedAt: Date.now(),
          finishedAt: null
        };

        const safeQuestions = selectedQuestions.map(question => ({
          questionId: String(question._id),
          subject: question.subject,
          topic: question.topic,
          question: question.question,
          options: question.options
        }));

        io.to(code).emit("arena:quizStarted", {
          exam: EXAM_NAME,
          subject: room.subject,
          totalQuestions: QUESTIONS_PER_MATCH,
          questions: safeQuestions
        });

        (typeof callback === "function" ? callback : () => {})({
          success: true,
          message: "Quiz started successfully."
        });

      } catch (error) {
        console.error("Arena start quiz error:", error);

        (typeof callback === "function" ? callback : () => {})({
          success: false,
          message: "Unable to start the quiz."
        });
      }
    });

    // SUBMIT ANSWER
    socket.on(
      "arena:submitAnswer",
      ({ questionId, selectedOption } = {}, callback) => {
        const code = socket.data.arenaRoom;
        const room = activeRooms.get(code);

        if (!room || !room.quiz || room.quiz.finishedAt) {
          return (typeof callback === "function" ? callback : () => {})({
            success: false,
            message: "No active quiz found."
          });
        }

        const player = room.players.find(
          item => item.socketId === socket.id
        );

        if (!player) {
          return (typeof callback === "function" ? callback : () => {})({
            success: false,
            message: "You are not a player in this room."
          });
        }

        if (
          !Number.isInteger(selectedOption) ||
          selectedOption < 0 ||
          selectedOption > 3
        ) {
          return (typeof callback === "function" ? callback : () => {})({
            success: false,
            message: "Invalid answer selection."
          });
        }

        const question = room.quiz.questions.find(
          item => String(item._id) === String(questionId)
        );

        if (!question) {
          return (typeof callback === "function" ? callback : () => {})({
            success: false,
            message: "Invalid question."
          });
        }

        let answers = room.quiz.submissions.get(socket.id);

        if (!answers) {
          answers = new Map();
          room.quiz.submissions.set(socket.id, answers);
        }

        if (answers.has(String(questionId))) {
          return (typeof callback === "function" ? callback : () => {})({
            success: false,
            message: "You have already answered this question."
          });
        }

        const isCorrect = selectedOption === question.answer;

        answers.set(String(questionId), {
          selectedOption,
          isCorrect
        });

        socket.emit("arena:answerResult", {
          questionId: String(questionId),
          correct: isCorrect
        });

        const leaderboard = getLeaderboard(room);

        io.to(code).emit("arena:leaderboardUpdated", leaderboard);

        finishQuizIfReady(io, code, room).catch(error => {
          console.error("[Arena] Quiz completion error:", error);
        });

        (typeof callback === "function" ? callback : () => {})({
          success: true,
          message: "Answer submitted successfully."
        });
      }
    );

    // LEAVE ROOM
    socket.on("arena:leaveRoom", callback => {
      leaveCurrentRoom(socket);
      if (typeof callback === "function") {
        callback({ success: true });
      }
    });

    // DISCONNECT
    socket.on("disconnect", async () => {
      leaveCurrentRoom(socket);

      const userSockets = onlineUsers.get(userId);

      if (userSockets) {
        userSockets.delete(socket.id);

        // Only report offline after the user's last connection closes.
        if (userSockets.size === 0) {
          onlineUsers.delete(userId);

          try {
            const friendships = await Friend.find({
              status: "accepted",
              $or: [
                { requester: userId },
                { recipient: userId }
              ]
            }).select("requester recipient").lean();

            const friendIds = friendships.map(friend =>
              String(friend.requester) === userId
                ? String(friend.recipient)
                : String(friend.requester)
            );

            for (const friendId of friendIds) {
              io.to(`user:${friendId}`).emit("friends:presenceChanged", {
                userId,
                status: "offline"
              });
            }
          } catch (error) {
            console.error("[Presence] Offline notification error:", error);
          }
        }
      }

      console.log("Arena disconnected:", userName, socket.id);
    });

    function leaveCurrentRoom(socket) {
      const code = socket.data.arenaRoom;

      if (!code) return;

      const room = activeRooms.get(code);

      socket.leave(code);
      socket.data.arenaRoom = null;

      if (!room) return;

      room.players = room.players.filter(
        player => player.socketId !== socket.id
      );

      room.quiz?.submissions.delete(socket.id);

      if (room.players.length === 0) {
        activeRooms.delete(code);
        return;
      }

      if (room.hostId === socket.id) {
        room.hostId = room.players[0].socketId;
      }

      sendPlayers(io, code, room);

      if (room.quiz) {
        io.to(code).emit(
          "arena:leaderboardUpdated",
          getLeaderboard(room)
        );

        finishQuizIfReady(io, code, room).catch(error => {
          console.error("[Arena] Quiz completion error:", error);
        });
      }
    }
  });
}

module.exports = registerArenaSocket;
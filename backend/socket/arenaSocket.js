
"use strict";

const Question = require("../models/Question");

const rooms = new Map();

const EXAM_NAME = "SSC CHSL";
const QUESTIONS_PER_MATCH = 5;
const MAX_PLAYERS = 10;

function generateRoomCode() {
  const characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code;

  do {
    code = "";

    for (let i = 0; i < 6; i++) {
      code += characters.charAt(
        Math.floor(Math.random() * characters.length)
      );
    }
  } while (rooms.has(code));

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

function getLeaderboard(room) {
  return room.players
    .map(player => {
      const playerAnswers =
        room.quiz?.submissions.get(player.socketId) || new Map();

      let score = 0;

      for (const question of room.quiz?.questions || []) {
        const submitted = playerAnswers.get(String(question._id));

        if (
          submitted &&
          submitted.selectedOption === question.answer
        ) {
          score++;
        }
      }

      return {
        socketId: player.socketId,
        name: player.name,
        score,
        answered: playerAnswers.size,
        totalQuestions: QUESTIONS_PER_MATCH,
        finished: playerAnswers.size === QUESTIONS_PER_MATCH
      };
    })
    .sort((a, b) => b.score - a.score);
}

function registerArenaSocket(io) {
  io.on("connection", socket => {
    console.log("Arena connection:", socket.id);

    // CREATE ROOM
    socket.on(
      "arena:createRoom",
      ({ subject, playerName } = {}, callback) => {
        const name = String(playerName || "").trim().slice(0, 30);

        if (!subject || !name) {
          return callback?.({
            success: false,
            message: "Subject and player name are required."
          });
        }

        leaveCurrentRoom(socket);

        const roomCode = generateRoomCode();

        const room = {
          code: roomCode,
          exam: EXAM_NAME,
          subject,
          hostId: socket.id,
          players: [
            {
              socketId: socket.id,
              name
            }
          ],
          quiz: null
        };

        rooms.set(roomCode, room);

        socket.join(roomCode);
        socket.data.arenaRoom = roomCode;

        callback?.({
          success: true,
          roomCode,
          subject,
          players: room.players
        });
      }
    );

    // JOIN ROOM
    socket.on(
      "arena:joinRoom",
      ({ roomCode, playerName } = {}, callback) => {
        const code = String(roomCode || "").trim().toUpperCase();
        const room = rooms.get(code);
        const name = String(playerName || "").trim().slice(0, 30);

        if (!room) {
          return callback?.({
            success: false,
            message: "Room not found."
          });
        }

        if (!name) {
          return callback?.({
            success: false,
            message: "Player name is required."
          });
        }

        if (room.quiz) {
          return callback?.({
            success: false,
            message: "The quiz has already started."
          });
        }

        if (room.players.length >= MAX_PLAYERS) {
          return callback?.({
            success: false,
            message: "This room is full."
          });
        }

        if (room.players.some(p => p.socketId === socket.id)) {
          return callback?.({
            success: false,
            message: "You are already in this room."
          });
        }

        leaveCurrentRoom(socket);

        const player = {
          socketId: socket.id,
          name
        };

        room.players.push(player);

        socket.join(code);
        socket.data.arenaRoom = code;

        io.to(code).emit("arena:playersUpdated", room.players);

        callback?.({
          success: true,
          roomCode: code,
          subject: room.subject,
          players: room.players
        });
      }
    );

    // START QUIZ — HOST ONLY
    socket.on("arena:startQuiz", async (callback) => {
      try {
        const code = socket.data.arenaRoom;
        const room = rooms.get(code);

        if (!room) {
          return callback?.({
            success: false,
            message: "Room not found."
          });
        }

        if (room.hostId !== socket.id) {
          return callback?.({
            success: false,
            message: "Only the host can start the quiz."
          });
        }

        if (room.quiz) {
          return callback?.({
            success: false,
            message: "The quiz has already started."
          });
        }

        if (room.players.length < 2) {
          return callback?.({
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
          return callback?.({
            success: false,
            message:
              `Only ${availableQuestions.length} questions are available. ` +
              `At least ${QUESTIONS_PER_MATCH} are required.`
          });
        }

        const selectedQuestions = shuffleArray(
          availableQuestions
        ).slice(0, QUESTIONS_PER_MATCH);

        // Keep correct answers on the server.
        room.quiz = {
          questions: selectedQuestions,
          submissions: new Map(),
          startedAt: Date.now()
        };

        // Send only safe question information to players.
        const safeQuestions = selectedQuestions.map(question => ({
          questionId: String(question._id),
          subject: question.subject,
          topic: question.topic,
          question: question.question,
          options: question.options
        }));

        io.to(code).emit("arena:quizStarted", {
          exam: room.exam,
          subject: room.subject,
          totalQuestions: QUESTIONS_PER_MATCH,
          questions: safeQuestions
        });

        callback?.({
          success: true,
          message: "Quiz started successfully."
        });

      } catch (error) {
        console.error("Arena start quiz error:", error);

        callback?.({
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
        const room = rooms.get(code);

        if (!room || !room.quiz) {
          return callback?.({
            success: false,
            message: "No active quiz found."
          });
        }

        const playerExists = room.players.some(
          player => player.socketId === socket.id
        );

        if (!playerExists) {
          return callback?.({
            success: false,
            message: "You are not a player in this room."
          });
        }

        if (
          !Number.isInteger(selectedOption) ||
          selectedOption < 0 ||
          selectedOption > 3
        ) {
          return callback?.({
            success: false,
            message: "Invalid answer selection."
          });
        }

        const question = room.quiz.questions.find(
          item => String(item._id) === String(questionId)
        );

        if (!question) {
          return callback?.({
            success: false,
            message: "Invalid question."
          });
        }

        let playerAnswers =
          room.quiz.submissions.get(socket.id);

        if (!playerAnswers) {
          playerAnswers = new Map();
          room.quiz.submissions.set(socket.id, playerAnswers);
        }

        if (playerAnswers.has(String(questionId))) {
          return callback?.({
            success: false,
            message: "You have already answered this question."
          });
        }

        const isCorrect = selectedOption === question.answer;

        playerAnswers.set(String(questionId), {
          selectedOption,
          isCorrect
        });

        const leaderboard = getLeaderboard(room);

        // Only the submitting player receives correctness feedback.
        socket.emit("arena:answerResult", {
          questionId: String(questionId),
          correct: isCorrect
        });

        // Everyone receives updated scores.
        io.to(code).emit("arena:leaderboardUpdated", leaderboard);

        const allPlayersFinished = room.players.every(player => {
          const answers =
            room.quiz.submissions.get(player.socketId);

          return answers?.size === QUESTIONS_PER_MATCH;
        });

        if (allPlayersFinished) {
          io.to(code).emit("arena:quizFinished", {
            leaderboard,
            totalQuestions: QUESTIONS_PER_MATCH
          });
        }

        callback?.({
          success: true,
          message: "Answer submitted successfully."
        });
      }
    );

    // LEAVE ROOM
    socket.on("arena:leaveRoom", callback => {
      leaveCurrentRoom(socket);
      callback?.({ success: true });
    });

    // DISCONNECT
    socket.on("disconnect", () => {
      leaveCurrentRoom(socket);
      console.log("Arena disconnected:", socket.id);
    });
  });

  // REMOVE PLAYER FROM ROOM
  function leaveCurrentRoom(socket) {
    const code = socket.data.arenaRoom;

    if (!code) return;

    const room = rooms.get(code);

    if (!room) {
      socket.data.arenaRoom = null;
      return;
    }

    room.players = room.players.filter(
      player => player.socketId !== socket.id
    );

    room.quiz?.submissions.delete(socket.id);

    socket.leave(code);
    socket.data.arenaRoom = null;

    if (room.players.length === 0) {
      rooms.delete(code);
      return;
    }

    if (room.hostId === socket.id) {
      room.hostId = room.players[0].socketId;
    }

    io.to(code).emit("arena:playersUpdated", room.players);

    if (room.quiz) {
      io.to(code).emit(
        "arena:leaderboardUpdated",
        getLeaderboard(room)
      );

      const allPlayersFinished = room.players.every(player => {
        const answers =
          room.quiz.submissions.get(player.socketId);

        return answers?.size === QUESTIONS_PER_MATCH;
      });

      if (allPlayersFinished) {
        io.to(code).emit("arena:quizFinished", {
          leaderboard: getLeaderboard(room),
          totalQuestions: QUESTIONS_PER_MATCH
        });
      }
    }
  }
}

module.exports = registerArenaSocket;

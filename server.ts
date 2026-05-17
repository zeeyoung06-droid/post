import express from "express";
import path from "path";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });

  const PORT = 3000;

  // Board state storage
  // In a real app, this would be a database. For this workshop board, memory is fine for the session.
  const boards: Record<string, any[]> = {};

  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.on("join-room", (roomId: string) => {
      socket.join(roomId);
      console.log(`User ${socket.id} joined room ${roomId}`);

      // Send current state
      if (!boards[roomId]) {
        boards[roomId] = [];
      }
      socket.emit("init-state", boards[roomId]);
    });

    socket.on("draw", ({ roomId, data }) => {
      // data is expected to be a drawing object or delta
      if (boards[roomId]) {
        // Simple append logic for collaboration. 
        // In a complex app we might manage object updates by ID.
        boards[roomId].push(data);
      }
      socket.to(roomId).emit("remote-draw", data);
    });

    socket.on("clear", (roomId: string) => {
      if (boards[roomId]) {
        boards[roomId] = [];
      }
      socket.to(roomId).emit("remote-clear");
    });

    // Object manipulation
    socket.on("object-modified", ({ roomId, objects }) => {
      // Find and update objects in boards[roomId]
      // This is a simple implementation of LWW (Last Write Wins)
      if (boards[roomId]) {
        objects.forEach((modObj: any) => {
          const index = boards[roomId].findIndex(o => o.id === modObj.id);
          if (index !== -1) {
            boards[roomId][index] = { ...boards[roomId][index], ...modObj };
          }
        });
      }
      socket.to(roomId).emit("remote-object-modified", objects);
    });

    socket.on("object-added", ({ roomId, object }) => {
      if (boards[roomId]) {
        boards[roomId].push(object);
      }
      socket.to(roomId).emit("remote-object-added", object);
    });

    socket.on("object-removed", ({ roomId, id }) => {
      if (boards[roomId]) {
        boards[roomId] = boards[roomId].filter(o => o.id !== id);
      }
      socket.to(roomId).emit("remote-object-removed", id);
    });

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
    });
  });

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

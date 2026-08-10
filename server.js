const express = require("express");
const http = require("http");
const path = require("path");
const WebSocket = require("ws");

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });
const rooms = new Map();

app.use(express.static(__dirname));

function leave(ws) {
  if (!ws.room) return;
  const set = rooms.get(ws.room);
  if (!set) return;
  set.delete(ws);
  if (set.size === 0) rooms.delete(ws.room);
  ws.room = null;
}

wss.on("connection", ws => {
  ws.on("message", raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }

    if (msg.type === "join") {
      const room = String(msg.room || "").trim();
      if (!/^[A-Za-z0-9_-]{4,32}$/.test(room)) {
        ws.send(JSON.stringify({ type:"error", message:"Room ID tidak valid." }));
        return;
      }
      leave(ws);
      if (!rooms.has(room)) rooms.set(room, new Set());
      const set = rooms.get(room);
      if (set.size >= 2) {
        ws.send(JSON.stringify({ type:"error", message:"Room sudah penuh." }));
        return;
      }
      ws.room = room;
      set.add(ws);
      const role = set.size === 1 ? "camera" : "monitor";
      ws.send(JSON.stringify({ type:"joined", role }));
      if (set.size === 2) {
        for (const peer of set) peer.send(JSON.stringify({ type:"ready" }));
      }
      return;
    }

    if (!ws.room) return;
    const set = rooms.get(ws.room) || new Set();
    for (const peer of set) {
      if (peer !== ws && peer.readyState === WebSocket.OPEN) {
        peer.send(raw.toString());
      }
    }
  });

  ws.on("close", () => leave(ws));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server berjalan di port ${PORT}`));
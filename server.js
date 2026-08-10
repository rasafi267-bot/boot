const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const path = require("path");

const app = express();
const server = http.createServer(app);

const wss = new WebSocket.Server({ server });
const rooms = new Map();

// ===============================
// FILE WEBSITE
// ===============================

app.use(express.static(__dirname));

// Halaman utama
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

// Halaman monitor
app.get("/monitor.html", (req, res) => {
    res.sendFile(path.join(__dirname, "monitor.html"));
});

// ===============================
// ROOM
// ===============================

function leaveRoom(ws) {

    if (!ws.room) return;

    const room = rooms.get(ws.room);

    if (!room) return;

    room.delete(ws);

    if (room.size === 0) {
        rooms.delete(ws.room);
    }

    ws.room = null;
}

// ===============================
// WEBSOCKET
// ===============================

wss.on("connection", (ws) => {

    ws.on("message", (raw) => {

        let message;

        try {
            message = JSON.parse(raw.toString());
        } catch {
            return;
        }

        // ===========================
        // JOIN ROOM
        // ===========================

        if (message.type === "join") {

            const roomId = String(message.room || "").trim();

            if (!/^[A-Za-z0-9_-]{4,32}$/.test(roomId)) {

                ws.send(JSON.stringify({
                    type: "error",
                    message: "Room ID tidak valid."
                }));

                return;
            }

            leaveRoom(ws);

            if (!rooms.has(roomId)) {
                rooms.set(roomId, new Set());
            }

            const room = rooms.get(roomId);

            // Maksimal 2 perangkat
            if (room.size >= 2) {

                ws.send(JSON.stringify({
                    type: "error",
                    message: "Room sudah penuh."
                }));

                return;
            }

            ws.room = roomId;
            room.add(ws);

            ws.send(JSON.stringify({
                type: "joined"
            }));

            console.log(
                `Perangkat masuk room: ${roomId} (${room.size}/2)`
            );

            // Jika sudah ada 2 perangkat
            if (room.size === 2) {

                for (const client of room) {

                    if (
                        client.readyState === WebSocket.OPEN
                    ) {

                        client.send(JSON.stringify({
                            type: "ready"
                        }));

                    }

                }

                console.log(
                    `Room ${roomId} siap digunakan`
                );
            }

            return;
        }

        // ===========================
        // KIRIM DATA WEBRTC
        // ===========================

        if (!ws.room) return;

        const room = rooms.get(ws.room);

        if (!room) return;

        for (const client of room) {

            if (
                client !== ws &&
                client.readyState === WebSocket.OPEN
            ) {

                client.send(
                    JSON.stringify(message)
                );

            }

        }

    });

    ws.on("close", () => {

        console.log("Perangkat terputus");

        leaveRoom(ws);

    });

});

// ===============================
// SERVER
// ===============================

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {

    console.log(
        `Server berjalan di port ${PORT}`
    );

});
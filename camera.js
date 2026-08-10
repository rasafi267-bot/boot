const roomEl = document.getElementById("room");
const join = document.getElementById("join");
const video = document.getElementById("preview");
const status = document.getElementById("status");

const ws = new WebSocket(
  (location.protocol === "https:" ? "wss://" : "ws://") +
  location.host
);

let pc = null;
let joined = false;
let cameraStream = null;

function send(data) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

async function createOffer() {
  if (!pc || !cameraStream) return;

  const offer = await pc.createOffer();

  await pc.setLocalDescription(offer);

  send({
    type: "offer",
    sdp: offer.sdp
  });

  status.textContent = "🟢 Monitor terhubung.";
}

ws.onopen = () => {
  status.textContent = "Server terhubung.";
};

ws.onmessage = async (event) => {
  const data = JSON.parse(event.data);

  if (data.type === "joined") {
    joined = true;
    status.textContent = "Kamera aktif. Menunggu monitor...";
    return;
  }

  if (data.type === "ready") {
    status.textContent = "Monitor ditemukan. Menghubungkan...";

    if (cameraStream && pc) {
      await createOffer();
    }

    return;
  }

  if (data.type === "answer" && pc) {
    await pc.setRemoteDescription({
      type: "answer",
      sdp: data.sdp
    });

    status.textContent = "🟢 Kamera terhubung ke monitor.";
    return;
  }

  if (data.type === "candidate" && pc) {
    try {
      await pc.addIceCandidate(
        new RTCIceCandidate(data.candidate)
      );
    } catch (error) {
      console.log(error);
    }

    return;
  }

  if (data.type === "error") {
    status.textContent = "❌ " + data.message;
  }
};

join.onclick = async () => {

  const room = roomEl.value.trim();

  if (!/^[A-Za-z0-9_-]{4,32}$/.test(room)) {
    status.textContent =
      "Room ID harus 4–32 karakter.";
    return;
  }

  join.disabled = true;

  try {

    status.textContent =
      "Meminta izin kamera...";

    cameraStream =
      await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false
      });

    video.srcObject = cameraStream;
    video.style.display = "block";

    pc = new RTCPeerConnection({
      iceServers: [
        {
          urls: "stun:stun.l.google.com:19302"
        }
      ]
    });

    cameraStream.getTracks().forEach(track => {
      pc.addTrack(track, cameraStream);
    });

    pc.onicecandidate = event => {

      if (event.candidate) {

        send({
          type: "candidate",
          candidate: event.candidate
        });

      }

    };

    // Setelah semua siap, baru masuk room
    send({
      type: "join",
      room: room
    });

    status.textContent =
      "Kamera aktif. Menunggu monitor...";

  } catch (error) {

    console.error(error);

    join.disabled = false;

    status.textContent =
      "❌ Kamera tidak mendapatkan izin.";

  }

};
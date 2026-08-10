const roomEl=document.getElementById("room");
const join=document.getElementById("join");
const video=document.getElementById("preview");
const status=document.getElementById("status");
const ws=new WebSocket((location.protocol==="https:"?"wss://":"ws://")+location.host);
let pc=null;

function send(x){if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(x));}

join.onclick=async()=>{
 const room=roomEl.value.trim();
 if(!/^[A-Za-z0-9_-]{4,32}$/.test(room)){status.textContent="Room ID harus 4–32 karakter.";return;}
 join.disabled=true;
 send({type:"join",room});
 status.textContent="Meminta izin kamera...";
 try{
   const stream=await navigator.mediaDevices.getUserMedia({video:true,audio:false});
   video.srcObject=stream; video.style.display="block";
   status.textContent="Kamera aktif. Menunggu monitor...";
   pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
   stream.getTracks().forEach(t=>pc.addTrack(t,stream));
   pc.onicecandidate=e=>{if(e.candidate)send({type:"candidate",candidate:e.candidate});};
   ws.onmessage=async e=>{
     const d=JSON.parse(e.data);
     if(d.type==="ready"){
       const offer=await pc.createOffer();
       await pc.setLocalDescription(offer);
       send({type:"offer",sdp:offer.sdp});
       status.textContent="Terhubung ke monitor.";
     } else if(d.type==="answer"){
       await pc.setRemoteDescription({type:"answer",sdp:d.sdp});
     } else if(d.type==="candidate"&&pc){
       try{await pc.addIceCandidate(d.candidate)}catch{}
     } else if(d.type==="error") status.textContent="❌ "+d.message;
   };
 }catch(e){
   join.disabled=false;
   status.textContent="❌ Izin kamera ditolak atau kamera tidak tersedia.";
 }
};
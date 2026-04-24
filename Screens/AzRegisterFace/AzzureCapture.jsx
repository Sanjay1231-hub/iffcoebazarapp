import { Camera } from "expo-camera";
import { WebView } from "react-native-webview";
import React, { useEffect, useState, useRef } from "react";
import { View, Text, StyleSheet, ScrollView, Image, Pressable, Alert, ActivityIndicator } from "react-native";
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL, AZURE_ENDPOINT, AZURE_KEY_1, PERSON_GROUP_ID } from "@env";



const FACE_API = {
  endpoint: AZURE_ENDPOINT,
  key: AZURE_KEY_1,
  groupId: PERSON_GROUP_ID,
};

const FACE_HTML = `
<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>

<script src="https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js"></script>

<style>
body { margin:0; background:black; overflow:hidden; }

video {
  position:absolute;
  width:100%;
  height:100%;
  object-fit:cover;
  transform:scaleX(-1);
}

#top {
  position:absolute;
  top:20px;
  width:100%;
  text-align:center;
  color:white;
}

#progress {
  width:70%;
  height:6px;
  background:#333;
  margin:10px auto;
  border-radius:10px;
}

#progress-fill {
  height:100%;
  width:0%;
  background:#10b981;
  border-radius:10px;
}

#oval {
  position:absolute;
  top:50%; left:50%;
  transform:translate(-50%,-50%);
  width:240px;
  height:320px;
  border-radius:55% / 60%;
  border:3px solid rgba(255,255,255,0.6);
  box-shadow:0 0 0 2000px rgba(0,0,0,0.7);
}

#status {
  position:absolute;
  bottom:20px;
  width:100%;
  text-align:center;
  color:white;
}

#face-count {
  color:#333;
  font-size:16px;
  margin-bottom:4px;
}

#angle {
  color:#333;;
  font-size:20;
  font-weight:bold;
}
</style>
</head>

<body>

<video id="video" autoplay playsinline muted></video>

<div id="top">
  <div id="face-count">Face 1 of 5</div>
  <div id="angle">Look Straight</div>
  <div id="progress"><div id="progress-fill"></div></div>
</div>

<div id="oval"></div>
<div id="status">Initializing...</div>

<audio id="okSound">
  <source src="https://actions.google.com/sounds/v1/cartoon/wood_plank_flicks.ogg">
</audio>

<script>
const video = document.getElementById("video");
const status = document.getElementById("status");
const faceCountUI = document.getElementById("face-count");
const angleUI = document.getElementById("angle");
const progressFill = document.getElementById("progress-fill");
const okSound = document.getElementById("okSound");

let streamRef = null;
let running = true;
let capturing = false;
let completed = false;

let faceCount = 0;
const MAX = 5;

const poses = ["Straight","Left","Right","Up","Down"].sort(()=>Math.random()-0.5);

let stableTime = 0;
let lastTime = Date.now();
let basePitch = null;

// ---------- SPOOF FIX ----------
let lastWidth = null;
let spoofScore = 0;

function checkSpoof(lm){
  const left = lm[234];
  const right = lm[454];

  const width = Math.abs(right.x - left.x);

  if(lastWidth !== null){
    const diff = Math.abs(width - lastWidth);
    if(diff < 0.001){
      spoofScore++;
    } else {
      spoofScore = Math.max(0, spoofScore - 1);
    }
  }

  lastWidth = width;

  return spoofScore > 12;
}

// ---------- VOICE ----------
let lastSpoken = "";

function speakOnce(text){
  if(lastSpoken === text) return;
  lastSpoken = text;

  try{
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-IN";
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }catch(e){}

  setTimeout(()=> lastSpoken="",1200);
}

// unlock audio
document.body.addEventListener("click", ()=>{
  try{
    const u = new SpeechSynthesisUtterance(" ");
    speechSynthesis.speak(u);
    speechSynthesis.cancel();

    okSound.play().then(()=>okSound.pause()).catch(()=>{});
  }catch(e){}
},{once:true});

// ---------- FaceMesh ----------
const fm = new FaceMesh({
  locateFile: f => \`https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/\${f}\`
});

fm.setOptions({
  maxNumFaces:1,
  minDetectionConfidence:0.6,
  minTrackingConfidence:0.6
});

// ---------- Helpers ----------
function getDir(lm){
  const left = lm[234], right = lm[454];
  const nose = lm[1], chin = lm[152], top = lm[10];

  const midX = (left.x + right.x)/2;
  const yaw = (nose.x - midX) * -1;

  const midY = (top.y + chin.y)/2;
  const pitch = nose.y - midY;

  return {yaw, pitch};
}

function isCentered(lm){
  const nose = lm[1];
  const left = lm[234], right = lm[454];
  const c = (left.x + right.x)/2;
  const w = Math.abs(right.x - left.x);
  return Math.abs(nose.x - c) < w * 0.35;
}

function isBig(lm){
  const left = lm[234], right = lm[454];
  return Math.abs(right.x - left.x) > 0.16;
}

function checkPose(type, yaw, pitch){
  if(basePitch === null) basePitch = pitch;

  switch(type){
    case "Straight": return Math.abs(yaw) < 0.05 && Math.abs(pitch) < 0.05;
    case "Left": return yaw < -0.04;
    case "Right": return yaw > 0.04;
    case "Up": return pitch < basePitch - 0.02;
    case "Down": return pitch > basePitch + 0.02;
  }
}

//// ---------- UI ----------
// function updateUI(){
//   faceCountUI.innerText = "Face " + (faceCount + 1) + " of " + MAX;
//   angleUI.innerText = "Look " + (poses[faceCount] || "Done");
//   progressFill.style.width = (faceCount / MAX) * 100 + "%";
// }

function updateUI(){
  const displayCount = Math.min(faceCount + 1, MAX);

  faceCountUI.innerText = "Face " + displayCount + " of " + MAX;
  angleUI.innerText = faceCount < MAX ? "Look " + poses[faceCount] : "Done";
  progressFill.style.width = (Math.min(faceCount, MAX) / MAX) * 100 + "%";
}

// ---------- MAIN ----------
fm.onResults((res)=>{
  if(capturing || completed) return;

  if(!res.multiFaceLandmarks){
    status.innerText = "Align face";
    speakOnce("Align your face");
    return;
  }

  const lm = res.multiFaceLandmarks[0]; // ✅ FIXED POSITION

  if(checkSpoof(lm)){
    status.innerText = "Live face required";
    speakOnce("Real face required");
    return;
  }

  if(!isCentered(lm)){
    status.innerText = "Center face";
    speakOnce("Center your face");
    return;
  }

  if(!isBig(lm)){
    status.innerText = "Move closer";
    speakOnce("Move closer");
    return;
  }

  const {yaw, pitch} = getDir(lm);
  const pose = poses[faceCount];

  if(!checkPose(pose, yaw, pitch)){
    status.innerText = "Look " + pose;
    speakOnce("Look " + pose);
    stableTime = 0;
    lastTime = Date.now();
    return;
  }

  const now = Date.now();
  stableTime += now - lastTime;
  lastTime = now;

  if(stableTime < 400){
    status.innerText = "Hold " + pose;
    return;
  }

  capture(lm);
  stableTime = 0;
  basePitch = null;
});

// ---------- CAPTURE ----------
function capture(lm){
  if(faceCount >= MAX) return;

  capturing = true;

  setTimeout(()=>{
    const canvas = document.createElement("canvas");
    canvas.width = 240;
    canvas.height = 320;

    const ctx = canvas.getContext("2d");
    ctx.translate(canvas.width,0);
    ctx.scale(-1,1);

    ctx.drawImage(video,0,0,canvas.width,canvas.height);

    faceCount++;
    updateUI();

    okSound.currentTime = 0;
    okSound.play().catch(()=>{});

    window.ReactNativeWebView?.postMessage(JSON.stringify({
      type:"FACE_CAPTURED",
      base64: canvas.toDataURL("image/jpeg",0.6)
    }));

    if(faceCount === MAX){
      completed = true;
      stop();

      window.ReactNativeWebView?.postMessage(JSON.stringify({type:"COMPLETE"}));
    }

    setTimeout(()=>capturing=false,400);

  },100);
}

// ---------- CAMERA ----------
async function init(){
  try{
    streamRef = await navigator.mediaDevices.getUserMedia({
      video:{ facingMode:"user" },
      audio:false
    });

    video.srcObject = streamRef;

    video.onloadedmetadata = ()=>{
      video.play().catch(()=>{});

      updateUI();

      const loop = async ()=>{
        if(!running) return;

        await fm.send({image:video});
        requestAnimationFrame(loop);
      };

      loop();
    };

  }catch(e){
    console.error(e);
    status.innerText = "Camera error";
  }
}

// ---------- STOP ----------
function stop(){
  running = false;
  streamRef?.getTracks().forEach(t=>t.stop());
}

init();
</script>

</body>
</html>
`;


// const FACE_HTML = `
// <!DOCTYPE html>
// <html>
// <head>
// <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
// <script src="https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js"></script>

// <style>
// body { margin:0; background:black; overflow:hidden; }

// video {
//   position:absolute;
//   width:100%;
//   height:100%;
//   object-fit:cover;
//   transform:scaleX(-1);
// }

// /* 🔥 TOP UI */
// #top {
//   position:absolute;
//   top:40px;
//   width:100%;
//   text-align:center;
//   color:white;
//   z-index:10;
// }

// #face-count {
//   font-size:16px;
//   margin-bottom:4px;
// }

// #angle {
//   font-size:18px;
//   font-weight:bold;
// }

// #progress {
//   width:70%;
//   height:6px;
//   background:#333;
//   margin:10px auto;
//   border-radius:10px;
//   overflow:hidden;
// }

// #progress-fill {
//   height:100%;
//   width:0%;
//   background:#10b981;
//   border-radius:10px;
//   transition:width 0.3s ease;
// }

// /* 🔥 OVAL */
// #oval {
//   position:absolute;
//   top:50%; left:50%;
//   transform:translate(-50%,-50%);
//   width:260px;
//   height:340px;
//   border-radius:50% / 60%;
//   border:3px solid rgba(255,255,255,0.6);
//   box-shadow:0 0 0 2000px rgba(0,0,0,0.7);
// }

// /* 🔥 STATUS */
// #status {
//   position:absolute;
//   bottom:80px;
//   width:100%;
//   text-align:center;
//   color:white;
//   font-size:16px;
// }
// </style>
// </head>

// <body>

// <video id="video" autoplay playsinline muted></video>

// <div id="top">
//   <div id="face-count">Face 1 of 5</div>
//   <div id="angle">Look Straight</div>
//   <div id="progress"><div id="progress-fill"></div></div>
// </div>

// <div id="oval"></div>
// <div id="status">Initializing...</div>

// <script>
// const video = document.getElementById("video");
// const status = document.getElementById("status");

// const faceCountUI = document.getElementById("face-count");
// const angleUI = document.getElementById("angle");
// const progressFill = document.getElementById("progress-fill");

// let streamRef = null;
// let running = true;
// let capturing = false;

// let faceCount = 0;
// const MAX = 5;

// // 🎲 Random order
// function shuffle(arr){ return arr.sort(()=>Math.random()-0.5); }
// const poses = shuffle(["Straight","Left","Right","Up","Down"]);

// const YAW_T = 0.04;
// let basePitch = null;

// let stableTime = 0;
// let lastTime = Date.now();

// // 🔥 FaceMesh
// const fm = new FaceMesh({
//   locateFile: f => \`https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/\${f}\`
// });

// fm.setOptions({
//   maxNumFaces:1,
//   minDetectionConfidence:0.6,
//   minTrackingConfidence:0.6
// });

// // 🔥 Helpers
// function getDir(lm){
//   const left = lm[234], right = lm[454];
//   const nose = lm[1], chin = lm[152], top = lm[10];

//   const midX = (left.x + right.x)/2;
//   const yaw = (nose.x - midX) * -1;

//   const midY = (top.y + chin.y)/2;
//   const pitch = nose.y - midY;

//   return {yaw, pitch};
// }

// function isCentered(lm){
//   const nose = lm[1];
//   const left = lm[234], right = lm[454];
//   const c = (left.x + right.x)/2;
//   const w = Math.abs(right.x - left.x);
//   return Math.abs(nose.x - c) < w * 0.4;
// }

// function isBig(lm){
//   const left = lm[234], right = lm[454];
//   return Math.abs(right.x - left.x) > 0.18;
// }

// // 🔥 Pose check
// function checkPose(type, yaw, pitch){

//   if(basePitch === null) basePitch = pitch;

//   switch(type){
//     case "Straight":
//       return Math.abs(yaw) < 0.06 && Math.abs(pitch) < 0.06;

//     case "Left":
//       return yaw < -YAW_T;

//     case "Right":
//       return yaw > YAW_T;

//     case "Up":
//       return pitch < basePitch - 0.025;

//     case "Down":
//       return pitch > basePitch + 0.025;
//   }
// }

// // 🔥 Update UI
// function updateUI(){
//   faceCountUI.innerText = "Face " + (faceCount + 1) + " of " + MAX;
//   angleUI.innerText = "Look " + (poses[faceCount] || "Done");
//   progressFill.style.width = (faceCount / MAX) * 100 + "%";
// }

// // 🔥 Main loop
// fm.onResults((res)=>{
//   if(capturing) return;

//   if(!res.multiFaceLandmarks){
//     status.innerText = "Align face";
//     return;
//   }

//   const lm = res.multiFaceLandmarks[0];

//   if(!isCentered(lm)){
//     status.innerText = "Center face";
//     return;
//   }

//   if(!isBig(lm)){
//     status.innerText = "Move closer";
//     return;
//   }

//   const {yaw, pitch} = getDir(lm);
//   const pose = poses[faceCount];

//   if(!checkPose(pose, yaw, pitch)){
//     status.innerText = "Look " + pose;
//     stableTime = 0;
//     lastTime = Date.now();
//     return;
//   }

//   const now = Date.now();
//   stableTime += now - lastTime;
//   lastTime = now;

//   if(stableTime < 300){
//     status.innerText = "Hold " + pose;
//     return;
//   }

//   capture(lm);
//   stableTime = 0;
//   basePitch = null;
// });

// // 🔥 Capture
// function capture(lm){
//   if(faceCount >= MAX || capturing) return;

//   capturing = true;

//   setTimeout(()=>{
//     const canvas = document.createElement("canvas");
//     //canvas.width = 240;
//     //canvas.height = 320;

//     canvas.width = 200;
//     canvas.height = 260;

//     const ctx = canvas.getContext("2d");
//     ctx.translate(canvas.width,0);
//     ctx.scale(-1,1);

//     const vw = video.videoWidth;
//     const vh = video.videoHeight;

//     const xs = lm.map(p=>p.x);
//     const ys = lm.map(p=>p.y);

//     const minX = Math.min(...xs);
//     const maxX = Math.max(...xs);
//     const minY = Math.min(...ys);
//     const maxY = Math.max(...ys);

//     const pad = 0.1;

//     const sx = (minX - pad) * vw;
//     const sy = (minY - pad) * vh;
//     const sw = (maxX - minX + pad*2) * vw;
//     const sh = (maxY - minY + pad*2) * vh;

//     ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

//     faceCount++;

//     updateUI(); // 🔥 update progress

//     window.ReactNativeWebView.postMessage(JSON.stringify({
//       type:"FACE_CAPTURED",
//       base64: canvas.toDataURL("image/jpeg",0.35)
//     }));

//     let isCompleted = false;

//     if(faceCount === MAX && !isCompleted){
//     isCompleted = true;
//       stop();
//       //window.ReactNativeWebView.postMessage(JSON.stringify({type:"COMPLETE"}));
//       setTimeout(()=>{
//         window.ReactNativeWebView.postMessage(JSON.stringify({type:"COMPLETE"}));
//       }, 300);
//     }

//     setTimeout(()=>capturing=false,250);

//   },60);
// }

// // 🔥 Camera
// async function init(){
//   try{
//     const stream = await navigator.mediaDevices.getUserMedia({
//       video:{facingMode:"user"}, audio:false
//     });

//     video.srcObject = stream;
//     streamRef = stream;

//     video.onloadedmetadata = ()=>{
//       video.play().catch(()=>{});

//       updateUI(); // 🔥 initial UI

//       let last = 0;

//       const loop = async(t)=>{
//         if(!running) return;

//         if(t - last > 60){
//           await fm.send({image:video});
//           last = t;
//         }

//         requestAnimationFrame(loop);
//       };

//       requestAnimationFrame(loop);
//     };

//   }catch(e){
//     status.innerText = "Camera error";
//   }
// }

// function stop(){
//   running = false;
//   if(streamRef){
//     streamRef.getTracks().forEach(t=>t.stop());
//   }
// }

// init();
// </script>

// </body>
// </html>
// `;

export default function AzureCapture({ route, navigation }) {

  const { coords, masterloc } = route.params || {};

  const facesRef = useRef([]);
  const [faces, setFaces] = useState([]);
  const [complete, setComplete] = useState(false);
  const [loading, setLoading] = useState(false);
  const [permission, setPermission] = useState(null);

   const [webKey, setWebKey] = useState(0);

  // 🔥 Reset on screen open
  useEffect(() => {
    const unsubscribe = navigation.addListener("focus", () => {
      facesRef.current = [];
      setWebKey(prev => prev + 1);
      facesRef.current = [];
    });
    return unsubscribe;
  }, [navigation]);

  /* ================= CAMERA PERMISSION ================= */
  useEffect(() => {
    (async () => {
      const { status } = await Camera.requestCameraPermissionsAsync();
      setPermission(status === "granted");
    })();
  }, []);

  /* ================= RECEIVE FROM WEBVIEW ================= */
  const onLivenessMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);

      if (data.type === "FACE_CAPTURED") {
        facesRef.current.push(data.base64);
        setFaces([...facesRef.current]);
      }

      if (data.type === "COMPLETE") {
        setComplete(true);
      }

    } catch (e) {
      console.log("Parse error", e);
    }
  };

  /* ================= AZURE HELPERS ================= */

  const addFaceToAzure = async (personId, base64) => {
    const blob = await fetch(`data:image/jpeg;base64,${base64}`).then(r => r.blob());

    const res = await fetch(
      `${FACE_API.endpoint}/face/v1.0/persongroups/${FACE_API.groupId}/persons/${personId}/persistedFaces`,
      {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": FACE_API.key,
          "Content-Type": "application/octet-stream"
        },
        body: blob
      }
    );

    const data = await res.json();

    if (!data.persistedFaceId) {
      throw new Error("Azure upload failed");
    }

    return data.persistedFaceId;
  };

  const trainModel = async () => {
    await fetch(
      `${FACE_API.endpoint}/face/v1.0/persongroups/${FACE_API.groupId}/train`,
      {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": FACE_API.key
        }
      }
    );
  };

  /* ================= DB SAVE ================= */

  const saveToDB = async (payload) => {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await res.json();

    if (data?.output?.OUT_PARAM_1?.includes("ERROR")) {
      throw new Error(data.output.OUT_PARAM_1);
    }
  };

  const splitChunks = (str, size = 32000) => {
    let chunks = [];
    for (let i = 0; i < str.length; i += size) {
      chunks.push(str.substring(i, i + size));
    }
    return chunks;
  };

  /* ================= MAIN PROCESS ================= */

  const uploadFaces = async () => {
    try {
      setLoading(true);

      if (faces.length < 3) throw new Error("Minimum 3 faces required");

      const employeeId = await AsyncStorage.getItem("username");
      const groupId = masterloc?.personGroupId;
      const personId = masterloc?.personId;

      if (!personId) throw new Error("PersonId missing");

      for (let i = 0; i < faces.length; i++) {

        // 🔹 compress image
        const clean = faces[i].replace("data:image/jpeg;base64,", "");

        const file = FileSystem.cacheDirectory + `f_${i}.jpg`;

        await FileSystem.writeAsStringAsync(file, clean, {
          encoding: FileSystem.EncodingType.Base64
        });

        const compressed = await ImageManipulator.manipulateAsync(
          file,
          [{ resize: { width: 600 } }],
          { compress: 0.5, base64: true }
        );

        // 🔹 Azure upload
        const persistedFaceId = await addFaceToAzure(personId, compressed.base64);

        // 🔹 DB save
        const chunks = splitChunks(compressed.base64);

        for (let c = 0; c < chunks.length; c++) {
          await saveToDB({
            token: "IEBL0001",
            apiId: "68",
            inApiParameters: [
              { label: "P_EMPLOYEE_ID", value: employeeId },
              { label: "P_PERSON_ID", value: personId },
              { label: "P_PERSON_GROUP_ID", value: groupId },
              { label: "P_PERSISTED_FACE_ID", value: persistedFaceId },
              { label: "P_FACE_INDEX", value: String(i + 1) },
              { label: "P_FILE_BLOB", value: chunks[c] },
              { label: "P_TOTAL_CHUNKS", value: String(chunks.length) },
              { label: "P_REG_LAT", value: coords?.latitude?.toString() || "" },
              { label: "P_REG_LONG", value: coords?.longitude?.toString() || "" }
            ]
          });
        }
      }

      await trainModel();

      Alert.alert("Success", "Faces Registered Successfully");

      // reset
      facesRef.current = [];
      setFaces([]);
      setComplete(false);

    } catch (e) {
      Alert.alert("Error", e.message);
    } finally {
      setLoading(false);
    }
  };

  /* ================= UI ================= */

  if (permission === null) return null;

  if (!permission) {
    return (
      <View style={styles.center}>
        <Text>Camera permission required</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <WebView
        key={webKey}
        source={{ html: FACE_HTML, baseUrl: "https://localhost/" }}
        style={{ flex: 1 }}
        onMessage={onLivenessMessage}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        originWhitelist={["*"]}
        allowFileAccess
        allowUniversalAccessFromFileURLs
        mixedContentMode="always"
        cacheEnabled={false}
        incognito
        androidLayerType="hardware"
          // 🔥 IMPORTANT
        allowsFullscreenVideo={true}
        allowsProtectedMedia={true}
        setSupportMultipleWindows={false}
        />

        <View style={styles.bottom}>

          <Text style={styles.text}>Captured: {faces.length}/5</Text>

          <ScrollView horizontal>
            {faces.map((f, i) => (
              <Image key={i} source={{ uri: f }} style={styles.img} />
            ))}
          </ScrollView>

          {complete && (
            <Pressable style={styles.btn} onPress={uploadFaces}>
              <Text style={{ color: "#fff" }}>Submit Faces</Text>
            </Pressable>
          )}

          {loading && <ActivityIndicator color="#fff" />}

        </View>
     
    </View>
  );
}



const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  bottom: { marginBottom: 50, padding: 10, backgroundColor: "#111" },
  text: { color: "#fff", marginBottom: 5 },
  img: { width: 70, height: 90, marginRight: 6, borderRadius: 6 },
  btn: {
    backgroundColor: "green",
    padding: 12,
    marginTop: 10,
    alignItems: "center",
    borderRadius: 8
  },
  center: { flex: 1, justifyContent: "center", alignItems: "center" }
});

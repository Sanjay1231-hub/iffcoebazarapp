import { Camera } from "expo-camera";
import { useState, useEffect, useRef } from "react";
import { View, StyleSheet, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

// const FACE_HTML = `
// <!DOCTYPE html>
// <html>
// <head>
// <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
// <script src="https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js"></script>

// <style>
// body { margin:0; background:black; overflow:hidden; }

// /* 🔥 FIX ZOOM (IMPORTANT) */
// video {
//   position:absolute;
//   width:100%;
//   height:100%;
//   object-fit:contain;   /* ✅ FIX: no zoom */
//   transform:scaleX(-1);
// }

// /* 🔥 OVAL FRAME */
// #oval-mask {
//   position:absolute;
//   top:50%; left:50%;
//   transform:translate(-50%,-50%);
//   width:260px;
//   height:340px;
//   border-radius:50% / 60%;
//   box-shadow:0 0 0 2000px rgba(0,0,0,0.75);
//   border:3px solid rgba(255,255,255,0.6);
// }

// /* TOP UI */
// #top {
//   position:absolute;
//   top:40px;
//   width:100%;
//   text-align:center;
//   color:white;
// }

// #progress {
//   width:70%;
//   height:6px;
//   background:#333;
//   margin:10px auto;
//   border-radius:10px;
// }

// #progress-fill {
//   height:100%;
//   width:0%;
//   background:#10b981;
//   border-radius:10px;
// }

// /* STATUS */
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

// <video id="video" autoplay playsinline></video>

// <div id="oval-mask"></div>

// <div id="top">
//   <div id="face-count">Face 1 of 5</div>
//   <div id="angle">Look Straight</div>
//   <div id="progress"><div id="progress-fill"></div></div>
// </div>

// <div id="status">Initializing camera...</div>

// <script>
// const video = document.getElementById("video");
// const status = document.getElementById("status");
// const faceCountUI = document.getElementById("face-count");
// const angleUI = document.getElementById("angle");
// const progressFill = document.getElementById("progress-fill");

// let streamRef = null;
// let isRunning = true;
// let isCapturing = false;

// let poseHoldTime = 0;
// let lastPoseTime = Date.now();

// let faceCount = 0;
// const MAX_FACES = 5;

// //const angles = ["Look Straight","Turn Left","Turn Right","Look Up","Look Down"];

// function shuffle(arr){
//   return arr.sort(() => Math.random() - 0.5);
// }

// const baseAngles = ["Straight","Left","Right","Up","Down"];
// const angles = shuffle([...baseAngles]);

// let isEyeClosed = false;

// const BLINK_THRESHOLD = 0.16;
// const OPEN_THRESHOLD = 0.20;

// const YAW_THRESHOLD = 0.06;
// const PITCH_THRESHOLD = 0.05;

// /* 🔥 FaceMesh */
// const faceMesh = new FaceMesh({
//   locateFile: f => \`https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/\${f}\`
// });

// faceMesh.setOptions({
//   maxNumFaces: 1,
//   refineLandmarks: false,
//   minDetectionConfidence: 0.6,
//   minTrackingConfidence: 0.6
// });

// function dist(a,b){
//   return Math.hypot(a.x-b.x,a.y-b.y);
// }
  
// function getFaceDirection(lm){
//   const leftCheek = lm[234];
//   const rightCheek = lm[454];
//   const nose = lm[1];
//   const chin = lm[152];
//   const forehead = lm[10];

//   // YAW (left-right)
//   const midX = (leftCheek.x + rightCheek.x) / 2;
//   const yaw = (nose.x - midX) * -1;

//   // PITCH (up-down)
//   const midY = (forehead.y + chin.y) / 2;
//   const pitch = nose.y - midY;

//   return { yaw, pitch };
// }

// function isFaceBigEnough(lm){
//   const left = lm[234];
//   const right = lm[454];
//   const faceWidth = Math.abs(right.x - left.x);
//   return faceWidth > 0.25; // tune 0.22–0.30
// }

// function isFaceCentered(lm){
//   const nose = lm[1];
//   const left = lm[234];
//   const right = lm[454];

//   const faceCenter = (left.x + right.x) / 2;
//   const faceWidth = Math.abs(right.x - left.x);

//   return Math.abs(nose.x - faceCenter) < faceWidth * 0.25;
// }

// faceMesh.onResults((res)=>{
//   if (isCapturing) return;

//   if (!res.multiFaceLandmarks) {
//     status.innerText = "Align your face inside oval";
//     return;
//   }

//   const lm = res.multiFaceLandmarks[0];

//   // ✅ Quality checks FIRST
//   if (!isFaceCentered(lm)) {
//     status.innerText = "Center your face";
//     return;
//   }

//   if (!isFaceBigEnough(lm)) {
//     status.innerText = "Move closer";
//     return;
//   }

//   const { yaw, pitch } = getFaceDirection(lm);

//   let required = angles[faceCount];
//   let isCorrectPose = false;

//   switch(required){
//     case "Look Straight":
//       isCorrectPose = Math.abs(yaw) < 0.06 && Math.abs(pitch) < 0.06;
//       break;

//     case "Turn Left":
//       isCorrectPose = yaw < -YAW_THRESHOLD;
//       break;

//     case "Turn Right":
//       isCorrectPose = yaw > YAW_THRESHOLD;
//       break;

//     case "Look Up":
//       isCorrectPose = pitch < -PITCH_THRESHOLD;
//       break;

//     case "Look Down":
//       isCorrectPose = pitch > PITCH_THRESHOLD;
//       break;
//   }

//   if (!isCorrectPose) {
//     status.innerText = required + " (adjust face)";
//     poseHoldTime = 0;
//     lastPoseTime = Date.now();
//     return;
//   }

//   // Hold still logic
//   const now = Date.now();
//   poseHoldTime += now - lastPoseTime;
//   lastPoseTime = now;

//   if (poseHoldTime < 400) {
//     status.innerText = "Hold still...";
//     return;
//   }


//   //  Only blink if pose is correct
//   const leftEAR = (dist(lm[159],lm[145])+dist(lm[158],lm[153]))/(2*dist(lm[33],lm[133]));
//   const rightEAR = (dist(lm[386],lm[374])+dist(lm[385],lm[380]))/(2*dist(lm[362],lm[263]));
//   const ear = (leftEAR+rightEAR)/2;

//   status.innerText = "Yaw: " + yaw.toFixed(3) + " Pitch: " + pitch.toFixed(3);

//   status.innerText = required + " & Blink";

//   if (!isEyeClosed && ear < BLINK_THRESHOLD) {
//     isEyeClosed = true;
//   } else if (isEyeClosed && ear > OPEN_THRESHOLD) {
//     isEyeClosed = false;
//     capture();
//   }
// });



// function capture(){
//   if (faceCount >= MAX_FACES || isCapturing) return;

//   isCapturing = true;

//   setTimeout(()=>{
//     const canvas = document.createElement("canvas");

//     /* 🔥 CAPTURE CENTER (ZOOM FIX) */
//     canvas.width = 240;
//     canvas.height = 320;

//     const ctx = canvas.getContext("2d");

//     ctx.translate(canvas.width,0);
//     ctx.scale(-1,1);

//     // center crop instead of full stretch
//     const vw = video.videoWidth;
//     const vh = video.videoHeight;

//     const cropWidth = vw * 0.6;
//     const cropHeight = vh * 0.6;

//     const sx = (vw - cropWidth) / 2;
//     const sy = (vh - cropHeight) / 2;

//     ctx.drawImage(video, sx, sy, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);

//     faceCount++;

//     faceCountUI.innerText = "Face " + faceCount + " of " + MAX_FACES;
//     angleUI.innerText = angles[faceCount] || "Done";
//     progressFill.style.width = (faceCount/MAX_FACES)*100 + "%";

//     window.ReactNativeWebView.postMessage(JSON.stringify({
//       type:"FACE_CAPTURED",
//       base64: canvas.toDataURL("image/jpeg",0.5)
//     }));

//     if (faceCount === MAX_FACES) {
//       stopCamera();

//       window.ReactNativeWebView.postMessage(JSON.stringify({
//         type:"COMPLETE"
//       }));
//     }

//     setTimeout(()=> isCapturing = false, 300);

//   },80);
// }

// function stopCamera(){
//   isRunning = false;

//   if(streamRef){
//     streamRef.getTracks().forEach(track => track.stop());
//     streamRef = null;
//   }

//   video.srcObject = null;
// }

// /* 🔥 CAMERA INIT */
// async function init(){
//   try {
//     status.innerText = "Requesting camera...";
//     const stream = await navigator.mediaDevices.getUserMedia({
//     video: {
//         facingMode: "user"
//     },
//     audio: false
//     });

//     video.srcObject = stream;
//     streamRef = stream;

//     video.onloadedmetadata = ()=>{
//       let lastRun = 0;

//       const run = async (time) => {
//         if (!isRunning) return;

//         if (time - lastRun > 60) {
//           await faceMesh.send({ image: video });
//           lastRun = time;
//         }

//         requestAnimationFrame(run);
//       };

//       run();
//     };

//   } catch (err) {
//     document.getElementById("status").innerText = "Camera error: " + err.message;
//   }
// }

// init();

// window.addEventListener("beforeunload", stopCamera);
// window.addEventListener("pagehide", stopCamera);
// </script>

// </body>
// </html>
// `;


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

/* 🔥 TOP UI */
#top {
  position:absolute;
  top:40px;
  width:100%;
  text-align:center;
  color:white;
  z-index:10;
}

#face-count {
  font-size:16px;
  margin-bottom:4px;
}

#angle {
  font-size:18px;
  font-weight:bold;
}

#progress {
  width:70%;
  height:6px;
  background:#333;
  margin:10px auto;
  border-radius:10px;
  overflow:hidden;
}

#progress-fill {
  height:100%;
  width:0%;
  background:#10b981;
  border-radius:10px;
  transition:width 0.3s ease;
}

/* 🔥 OVAL */
#oval {
  position:absolute;
  top:50%; left:50%;
  transform:translate(-50%,-50%);
  width:260px;
  height:340px;
  border-radius:50% / 60%;
  border:3px solid rgba(255,255,255,0.6);
  box-shadow:0 0 0 2000px rgba(0,0,0,0.7);
}

/* 🔥 STATUS */
#status {
  position:absolute;
  bottom:80px;
  width:100%;
  text-align:center;
  color:white;
  font-size:16px;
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

<script>
const video = document.getElementById("video");
const status = document.getElementById("status");

const faceCountUI = document.getElementById("face-count");
const angleUI = document.getElementById("angle");
const progressFill = document.getElementById("progress-fill");

let streamRef = null;
let running = true;
let capturing = false;

let faceCount = 0;
const MAX = 5;

// 🎲 Random order
function shuffle(arr){ return arr.sort(()=>Math.random()-0.5); }
const poses = shuffle(["Straight","Left","Right","Up","Down"]);

const YAW_T = 0.04;
let basePitch = null;

let stableTime = 0;
let lastTime = Date.now();

// 🔥 FaceMesh
const fm = new FaceMesh({
  locateFile: f => \`https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/\${f}\`
});

fm.setOptions({
  maxNumFaces:1,
  minDetectionConfidence:0.6,
  minTrackingConfidence:0.6
});

// 🔥 Helpers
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
  return Math.abs(nose.x - c) < w * 0.4;
}

function isBig(lm){
  const left = lm[234], right = lm[454];
  return Math.abs(right.x - left.x) > 0.18;
}

// 🔥 Pose check
function checkPose(type, yaw, pitch){

  if(basePitch === null) basePitch = pitch;

  switch(type){
    case "Straight":
      return Math.abs(yaw) < 0.06 && Math.abs(pitch) < 0.06;

    case "Left":
      return yaw < -YAW_T;

    case "Right":
      return yaw > YAW_T;

    case "Up":
      return pitch < basePitch - 0.025;

    case "Down":
      return pitch > basePitch + 0.025;
  }
}

// 🔥 Update UI
function updateUI(){
  faceCountUI.innerText = "Face " + (faceCount + 1) + " of " + MAX;
  angleUI.innerText = "Look " + (poses[faceCount] || "Done");
  progressFill.style.width = (faceCount / MAX) * 100 + "%";
}

// 🔥 Main loop
fm.onResults((res)=>{
  if(capturing) return;

  if(!res.multiFaceLandmarks){
    status.innerText = "Align face";
    return;
  }

  const lm = res.multiFaceLandmarks[0];

  if(!isCentered(lm)){
    status.innerText = "Center face";
    return;
  }

  if(!isBig(lm)){
    status.innerText = "Move closer";
    return;
  }

  const {yaw, pitch} = getDir(lm);
  const pose = poses[faceCount];

  if(!checkPose(pose, yaw, pitch)){
    status.innerText = "Look " + pose;
    stableTime = 0;
    lastTime = Date.now();
    return;
  }

  const now = Date.now();
  stableTime += now - lastTime;
  lastTime = now;

  if(stableTime < 300){
    status.innerText = "Hold " + pose;
    return;
  }

  capture(lm);
  stableTime = 0;
  basePitch = null;
});

// 🔥 Capture
function capture(lm){
  if(faceCount >= MAX || capturing) return;

  capturing = true;

  setTimeout(()=>{
    const canvas = document.createElement("canvas");
    //canvas.width = 240;
    //canvas.height = 320;

    canvas.width = 200;
    canvas.height = 260;

    const ctx = canvas.getContext("2d");
    ctx.translate(canvas.width,0);
    ctx.scale(-1,1);

    const vw = video.videoWidth;
    const vh = video.videoHeight;

    const xs = lm.map(p=>p.x);
    const ys = lm.map(p=>p.y);

    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const pad = 0.1;

    const sx = (minX - pad) * vw;
    const sy = (minY - pad) * vh;
    const sw = (maxX - minX + pad*2) * vw;
    const sh = (maxY - minY + pad*2) * vh;

    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    faceCount++;

    updateUI(); // 🔥 update progress

    window.ReactNativeWebView.postMessage(JSON.stringify({
      type:"FACE_CAPTURED",
      base64: canvas.toDataURL("image/jpeg",0.35)
    }));

    let isCompleted = false;

    if(faceCount === MAX && !isCompleted){
    isCompleted = true;
      stop();
      //window.ReactNativeWebView.postMessage(JSON.stringify({type:"COMPLETE"}));
      setTimeout(()=>{
        window.ReactNativeWebView.postMessage(JSON.stringify({type:"COMPLETE"}));
      }, 300);
    }

    setTimeout(()=>capturing=false,250);

  },60);
}

// 🔥 Camera
async function init(){
  try{
    const stream = await navigator.mediaDevices.getUserMedia({
      video:{facingMode:"user"}, audio:false
    });

    video.srcObject = stream;
    streamRef = stream;

    video.onloadedmetadata = ()=>{
      video.play().catch(()=>{});

      updateUI(); // 🔥 initial UI

      let last = 0;

      const loop = async(t)=>{
        if(!running) return;

        if(t - last > 60){
          await fm.send({image:video});
          last = t;
        }

        requestAnimationFrame(loop);
      };

      requestAnimationFrame(loop);
    };

  }catch(e){
    status.innerText = "Camera error";
  }
}

function stop(){
  running = false;
  if(streamRef){
    streamRef.getTracks().forEach(t=>t.stop());
  }
}

init();
</script>

</body>
</html>
`;

export default function AzLivenessCapture({ navigation }) {

  const [hasPermission, setHasPermission] = useState(null);
  const facesRef = useRef([]);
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

  // 🔥 Camera permission
  useEffect(() => {
    (async () => {
      const { status } = await Camera.requestCameraPermissionsAsync();
      setHasPermission(status === "granted");
    })();
  }, []);

  const onLivenessMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);

      if (data.type === "FACE_CAPTURED") {
        facesRef.current.push(data.base64);
      }

      if (data.type === "COMPLETE") {
        const finalFaces = [...facesRef.current];

        if (finalFaces.length < 5) {
          Alert.alert("Error", "Incomplete capture");
          return;
        }

        //navigation.goBack();

        setTimeout(() => {
          navigation.replace("CreateFaceset", {
            multiFaces: finalFaces
          });
        }, 300);

        // navigation.replace("CreateFaceset", {
        //   multiFaces: finalFaces
        // });

      }

    } catch (e) {
      Alert.alert("Error parsing message");
    }
  };

  if (hasPermission === null) return null;

  if (hasPermission === false) {
    return (
      <SafeAreaView style={{flex:1,justifyContent:'center',alignItems:'center'}}>
        <Text>Camera permission required</Text>
      </SafeAreaView>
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

     
    </View>
  );
}



const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "black" },
});

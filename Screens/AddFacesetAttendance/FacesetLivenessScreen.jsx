import { Camera } from "expo-camera";
import { useState, useEffect } from "react";
import { View, StyleSheet, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

const FACE_HTML = `
<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<script src="https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js"></script>

<style>
body { margin:0; overflow:hidden; background:black; }
video {
  position:absolute;
  width:100%;
  height:100%;
  object-fit:cover;
  transform: scaleX(-1);
}

/* Overlay */
#overlay {
  position:absolute;
  width:100%;
  height:100%;
  display:flex;
  justify-content:center;
  align-items:center;
}

/* Scanner */
#scanner {
  width:280px;
  height:380px;
  border:2px solid rgba(255,255,255,0.4);
  border-radius:50%;
  box-shadow:0 0 0 2000px rgba(0,0,0,0.75);
  position:relative;
  transition:0.3s;
}

.active { border-color:#10b981; border-width:4px; }
.error { border-color:#ef4444; border-width:4px; }

/* Eye guides */
.eye {
  position:absolute;
  width:60px;
  height:28px;
  border:2px dashed rgba(255,255,255,0.7);
  border-radius:50%;
  top:40%;
}

.left-eye { left:20%; }
.right-eye { right:20%; }

.eye.active {
  border-color:#10b981;
  box-shadow:0 0 10px #10b981;
}

/* Status */
#status {
  position:absolute;
  bottom:5%;
  width:100%;
  text-align:center;
  color:white;
  font-size:16px;
}
</style>
</head>

<body>

<video id="video" autoplay playsinline muted></video>

<div id="overlay">
  <div id="scanner">
    <div class="eye left-eye"></div>
    <div class="eye right-eye"></div>
  </div>
</div>

<div id="status">Initializing camera...</div>

<script>
const video = document.getElementById("video");
const status = document.getElementById("status");
const scanner = document.getElementById("scanner");
const eyes = document.querySelectorAll(".eye");

let blinkCount = 0;
let eyeClosed = false;
let running = true;

const BLINK_CLOSE = 0.13;
const BLINK_OPEN = 0.17;

/* ---------- FACE MESH ---------- */
const faceMesh = new FaceMesh({
  locateFile: (file) => \`https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/\${file}\`
});

faceMesh.setOptions({
  maxNumFaces:1,
  refineLandmarks:true,
  minDetectionConfidence:0.8,
  minTrackingConfidence:0.8
});

/* ---------- DISTANCE ---------- */
function dist(a,b){
  return Math.sqrt((a.x-b.x)**2 + (a.y-b.y)**2);
}

/* ---------- MAIN LOGIC ---------- */
faceMesh.onResults((res)=>{
  if(!running) return;

  if(!res.multiFaceLandmarks?.length){
    reset("Center your face");
    return;
  }

  const lm = res.multiFaceLandmarks[0];

  /* ---------- STRICT CENTER CHECK (YOUR ORIGINAL) ---------- */
  const nose = lm[1];
  const isCentered =
    nose.x > 0.38 && nose.x < 0.62 &&
    nose.y > 0.35 && nose.y < 0.65;

  /* ---------- EYE ALIGNMENT (NEW) ---------- */
  const leftEye = lm[33];
  const rightEye = lm[263];

  const isEyeAligned =
    leftEye.x > 0.20 && leftEye.x < 0.45 &&
    rightEye.x > 0.55 && rightEye.x < 0.80 &&
    leftEye.y > 0.30 && leftEye.y < 0.55 &&
    rightEye.y > 0.30 && rightEye.y < 0.55;

  /* Activate eye guides */
  eyes.forEach(e => e.classList.toggle("active", isEyeAligned));

  /* ---------- COMBINED VALIDATION ---------- */
  if (!isCentered || !isEyeAligned) {
    reset("Align face & eyes inside guide");
    scanner.className = "error";
    return;
  }

  scanner.className = "active";

  /* ---------- BLINK DETECTION ---------- */
  const leftEAR = (dist(lm[159],lm[145]) + dist(lm[158],lm[153])) / (2*dist(lm[33],lm[133]));
  const rightEAR = (dist(lm[386],lm[374]) + dist(lm[385],lm[380])) / (2*dist(lm[362],lm[263]));
  const ear = (leftEAR + rightEAR)/2;

  if(!eyeClosed && ear < BLINK_CLOSE){
    eyeClosed = true;
  }

  if(eyeClosed && ear > BLINK_OPEN){
    eyeClosed = false;
    blinkCount++;
  }

  /* ---------- UI STATES ---------- */
  if (blinkCount === 0) {
    status.innerText = "Align eyes & blink";
  }
  else if (blinkCount === 1) {
    status.innerText = "Good! Blink again";
  }
  else if (blinkCount >= 2) {
    capture();
  }
});

/* ---------- RESET ---------- */
function reset(msg){
  blinkCount = 0;
  eyeClosed = false;
  status.innerText = msg;
  scanner.className = "";
}

/* ---------- CAPTURE ---------- */
function capture(){
  if(!running) return;
  running = false;

  status.innerText = "Verifying...";

  setTimeout(()=>{
    const canvas = document.createElement("canvas");
    canvas.width = 480;
    canvas.height = 640;

    const ctx = canvas.getContext("2d");
    ctx.translate(canvas.width,0);
    ctx.scale(-1,1);
    ctx.drawImage(video,0,0,canvas.width,canvas.height);

    window.ReactNativeWebView.postMessage(JSON.stringify({
      type:"SUCCESS",
      base64: canvas.toDataURL("image/jpeg",0.8)
    }));

  },400);
}

/* ---------- INIT ---------- */
async function init(){
  try{
    const stream = await navigator.mediaDevices.getUserMedia({
      video:{ facingMode:"user" }
    });

    video.srcObject = stream;

    video.onloadedmetadata = ()=>{
      const loop = async ()=>{
        if(running){
          await faceMesh.send({ image: video });
          requestAnimationFrame(loop);
        }
      };
      loop();
    };

  }catch(e){
    status.innerText = "Camera permission denied";
  }
}

init();
</script>
</body>
</html>
`;

export default function FacesetLivenessScreen({ navigation }) {

const [hasPermission, setHasPermission] = useState(null);

useEffect(() => {
  (async () => {
    const { status } = await Camera.requestCameraPermissionsAsync();
    setHasPermission(status === "granted");
  })();
}, []);

const onLivenessMessage = (event) => {
  try {
    const data = JSON.parse(event.nativeEvent.data);

    if (data.type === "SUCCESS") {
      navigation.goBack();

      setTimeout(() => {
        navigation.navigate({
          name: "FacesetLiveAttendence",
          params: { capturedBase64: data.base64 },
          merge: true,
        });
      }, 100);
    }

  } catch (error) {
    Alert.alert("Message parse error");
  }
};

if (hasPermission === null) {
  return null;
}

if (hasPermission === false) {
  return (
    <SafeAreaView style={{flex:1,justifyContent:'center',alignItems:'center'}}>
      <Text>Camera permission required</Text>
    </SafeAreaView>
  );
}

  return (
    <SafeAreaView style={styles.container}>
      {/* <WebView
        source={{ html: FACE_HTML, baseUrl: "https://localhost/" }}
        style={{ flex: 1 }}
        onMessage={onLivenessMessage}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        originWhitelist={["*"]}
        onPermissionRequest={(e) => e.grant()}
      /> */}

      <WebView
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
        setSupportMultipleWindows={false}
        onPermissionRequest={(e) => e.grant()}
        />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "black" },
});

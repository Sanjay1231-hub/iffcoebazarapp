const FACE_HTML = `
<!DOCTYPE html>
<html>
<head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"/>
    <script src="https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/@camera_utils/camera_utils.js"></script>
    <style>
        body { margin:0; overflow:hidden; background:black; font-family: sans-serif; }
        video { position:absolute; width:100%; height:100%; object-fit:cover; transform: scaleX(-1); }
        #overlay {
            position: absolute; top: 0; left: 0; width: 100%; height: 100%;
            display: flex; flex-direction: column; align-items: center; justify-content: center;
            z-index: 5; pointer-events: none;
        }
        #scanner-container {
            position: relative; width: 280px; height: 380px;
            display: flex; items-center: center; justify-content: center;
        }
        #scanner-circle {
            width: 100%; height: 100%; border: 2px solid rgba(255,255,255,0.4);
            border-radius: 50%; transition: all 0.3s ease;
            box-shadow: 0 0 0 2000px rgba(0,0,0,0.75);
        }
            #eye-guides {
    position: absolute;
    width: 100%;
    height: 100%;
    pointer-events: none;
}

/* Eye Shape */
.eye {
    position: absolute;
    width: 65px;
    height: 30px;
    border: 2px dotted rgba(255,255,255,0.7);
    border-radius: 50%;
    top: 40%;
    transform: translateY(-50%);
}

/* Left Eye Position */
.left-eye {
    left: 20%;
}

/* Right Eye Position */
.right-eye {
    right: 20%;
}

/* Glow effect when aligned */
.eye.active {
    border-color: #10b981;
    box-shadow: 0 0 10px #10b981;
}
        #progress-ring {
            position: absolute; top: -5px; left: -5px; width: calc(100% + 10px); height: calc(100% + 10px);
            border-radius: 50%; border: 5px solid transparent;
            border-top-color: #3b82f6; transition: transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
            opacity: 0;
        }
        .active-scan { border-color: #10b981 !important; border-width: 4px !important; }
        .error-scan { border-color: #ef4444 !important; border-width: 4px !important; box-shadow: 0 0 0 2000px rgba(239,68,68,0.2) !important; }
        
        #status-container {
            position: absolute; bottom: 4%; width: 100%; display: flex; justify-content: center;  z-index: 20;
        }
       
        #status-text {
            color: white;
            font-size: 15px; font-weight: 500;
            backdrop-filter: blur(12px); text-align: center; min-width: 220px;
            
        }
        #flash {
            position: fixed; top: 0; left: 0; width: 100%; height: 100%;
            background: white; opacity: 0; z-index: 100; pointer-events: none;
        }
        .flash-active { animation: flashAnim 0.4s ease-out; }
        @keyframes flashAnim { 0% { opacity: 1; } 100% { opacity: 0; } }
        .eye.active {
        animation: pulse 1s infinite;
        }

        @keyframes pulse {
        0% { transform: scale(1); opacity: 1; }
        50% { transform: scale(1.1); opacity: 0.7; }
        100% { transform: scale(1); opacity: 1; }
        }
    </style>
</head>
<body>
    <video id="video" autoplay playsinline muted></video>
    <div id="overlay">
        <div id="scanner-container">
            <div id="progress-ring"></div>
            <div id="scanner-circle"></div>
            <div id="eye-guides">
                <div class="eye left-eye"></div>
                <div class="eye right-eye"></div>
            </div>
        </div>
    </div>
    <div id="status-container"><div id="status-text">Starting Secure Sensor...</div></div>
    <div id="flash"></div>

    <script>
        const video = document.getElementById("video");
        const statusText = document.getElementById("status-text");
        const scanner = document.getElementById("scanner-circle");
        const progress = document.getElementById("progress-ring");
        const flash = document.getElementById("flash");

        let isRunning = true;
        let blinkCount = 0;
        let isEyeClosed = false;
        
        const BLINK_THRESHOLD = 0.135; 
        const OPEN_THRESHOLD = 0.165;

        const faceMesh = new FaceMesh({
            locateFile: (file) => \`https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/\${file}\`
        });

        faceMesh.setOptions({
            maxNumFaces: 1,
            refineLandmarks: true,
            minDetectionConfidence: 0.8,
            minTrackingConfidence: 0.8
        });

        function getDistance(p1, p2) {
            return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
        }

        faceMesh.onResults((results) => {
            if (!isRunning) return;

            if (!results.multiFaceLandmarks || results.multiFaceLandmarks.length === 0) {
                resetBlinks("Center your face");
                return;
            }

            const landmarks = results.multiFaceLandmarks[0];
            
            // STRICT GEOMETRIC CHECK: Nose tip must be centered
            const noseTip = landmarks[1];
            const isCentered = noseTip.x > 0.38 && noseTip.x < 0.62 && noseTip.y > 0.35 && noseTip.y < 0.65;

            // Get eye center positions
            const leftEye = landmarks[33];   // left eye outer
            const rightEye = landmarks[263]; // right eye outer

            // Check alignment with guide area
            const isEyeAligned =
            leftEye.y > 0.35 && leftEye.y < 0.5 &&
            rightEye.y > 0.35 && rightEye.y < 0.5;

            // Activate eye guides
            const eyeEls = document.querySelectorAll('.eye');

            if (isEyeAligned) {
            eyeEls.forEach(el => el.classList.add('active'));
            } else {
            eyeEls.forEach(el => el.classList.remove('active'));
            }

            if (!isCentered || !isEyeAligned) {
                resetBlinks("Align eyes inside the guides");
                scanner.className = "error-scan";
                return;
            }


            // EAR Calculation
            const leftEAR = (getDistance(landmarks[159], landmarks[145]) + getDistance(landmarks[158], landmarks[153])) / (2 * getDistance(landmarks[33], landmarks[133]));
            const rightEAR = (getDistance(landmarks[386], landmarks[374]) + getDistance(landmarks[385], landmarks[380])) / (2 * getDistance(landmarks[362], landmarks[263]));
            const avgEAR = (leftEAR + rightEAR) / 2;

            // State Machine for Double Blink
            if (!isEyeClosed && avgEAR < BLINK_THRESHOLD) {
                isEyeClosed = true;
            } else if (isEyeClosed && avgEAR > OPEN_THRESHOLD) {
                isEyeClosed = false;
                blinkCount++;
                handleBlinkSuccess();
            }

            if (blinkCount === 0) {
                //updateUI("Blink 1 of 2", "active");
                updateUI("Align eyes in markers & blink", "active");
                progress.style.opacity = "0";
            } else if (blinkCount === 1) {
                updateUI("Great! Blink once more", "active");
            
                progress.style.opacity = "1";
                progress.style.transform = "rotate(180deg)";
            }    
                        
        });

        function resetBlinks(msg) {
            blinkCount = 0;
            isEyeClosed = false;
            progress.style.opacity = "0";
            progress.style.transform = "rotate(0deg)";
            updateUI(msg, "neutral");
        }

        function handleBlinkSuccess() {
            if (blinkCount >= 2) {
                progress.style.transform = "rotate(360deg)";
                captureSequence();
            }
        }

        function updateUI(msg, mode) {
            statusText.innerText = msg;
            if (mode === "neutral") scanner.className = "";
            else if (mode === "active") scanner.className = "active-scan";
        }

        function captureSequence() {
            if (!isRunning) return;
            isRunning = false;
            
            updateUI("Verifying Liveness...", "active");
            flash.classList.add('flash-active');

            setTimeout(() => {
                const canvas = document.createElement("canvas");
                canvas.width = 480;
                canvas.height = 640;
                const ctx = canvas.getContext("2d");
                ctx.translate(canvas.width, 0);
                ctx.scale(-1, 1);
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                
               // window.parent.postMessage({ 
                //    type: "LIVENESS_SUCCESS", 
                //    payload: canvas.toDataURL("image/jpeg", 0.8) 
               // }, "*");

               window.ReactNativeWebView.postMessage(JSON.stringify({
                    type: "SUCCESS",
                    base64: canvas.toDataURL("image/jpeg", 0.8)
                }));
            }, 400);
        }

        async function init() {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: "user", width: 1280, height: 720 }
                });
                video.srcObject = stream;
                video.onloadedmetadata = () => {
                    const run = async () => {
                        if (isRunning) {
                            await faceMesh.send({ image: video });
                            requestAnimationFrame(run);
                        }
                    };
                    run();
                };
            } catch (err) {
                statusText.innerText = "Camera error. Check permissions.";
            }
        }
        init();
    </script>
</body>
</html>
`;
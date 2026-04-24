import React, { useState, useEffect } from "react";
import { View, Text, Pressable, Image, ActivityIndicator, Alert, StyleSheet, ScrollView } from "react-native";
import { API_URL,FACE_KEY, FACE_SECRET } from "@env";
import { Ionicons } from "@expo/vector-icons";
import * as ImageManipulator from 'expo-image-manipulator';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import AlertWithIcon from "../../Component/AlertWithIcon";
import { useNavigation  } from '@react-navigation/native';

const FACE_API = {
  KEY: FACE_KEY,
  SECRET: FACE_SECRET,
  DETECT_URL: "https://api-us.faceplusplus.com/facepp/v3/detect",
  //COMPARE_URL: "https://api-us.faceplusplus.com/facepp/v3/compare",
};

export default function FaceRegisterScreen({ route }) {
  const navigation = useNavigation();  
  const coords = route?.params?.coords; // 👈 location from step 1
  const masterloc = route?.params?.masterloc; // 👈 location from step 1
  const [imageUri, setImageUri] = useState(null);
  const [responseMessage, setResponseMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [previewBase64, setPreviewBase64] = useState(null); 
  const [detectedToken, setDetectedToken] = useState(null);
  const [alert, setAlert] = useState({ visible: false, title: '', message: '', type: '' });

       /* ================= RECEIVE BASE64 FROM LIVENESS ================= */

  useEffect(() => {
    if (route.params?.capturedBase64) {
      handleCapturedImage(route.params.capturedBase64);

      navigation.setParams({ capturedBase64: undefined });
    }
  }, [route.params?.capturedBase64]);

  const getDistanceInMeters = (lat1, lon1, lat2, lon2) => {
    const R = 6371e3;
    const toRad = (deg) => deg * (Math.PI / 180);

    const φ1 = toRad(lat1);
    const φ2 = toRad(lat2);
    const Δφ = toRad(lat2 - lat1);
    const Δλ = toRad(lon2 - lon1);

    const a =
      Math.sin(Δφ / 2) ** 2 +
      Math.cos(φ1) *
        Math.cos(φ2) *
        Math.sin(Δλ / 2) ** 2;

    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  };

  const saveBase64ToFile = async (base64) => {
    const fileUri = FileSystem.cacheDirectory + "face.jpg";
    await FileSystem.writeAsStringAsync(
      fileUri,
      base64,
      { encoding: FileSystem.EncodingType.Base64 }
    );
    return fileUri;
  };

  const handleCapturedImage = async (dataUrl) => {
    try {
      setLoading(true);

      if (!dataUrl) {
        Alert.alert("Error", "No Base64 received from WebView");
        return;
      }

      if (!dataUrl.includes("base64")) {
        Alert.alert("Error", "Invalid image format received");
        return;
      }

      const cleanBase64 = dataUrl.replace(
        "data:image/jpeg;base64,",
        ""
      );

      if (!cleanBase64 || cleanBase64.length < 1000) {
        Alert.alert(
          "Debug",
          `Base64 too small or empty. Length: ${cleanBase64?.length}`
        );
        return;
      }

      // 🔹 50m Radius Validation
      const masterLat =  masterloc.latitude;
      const masterLng =  masterloc.longitude;      

      const distance = getDistanceInMeters(
        masterLat,
        masterLng,
        coords.latitude,
        coords.longitude
      );

      //Alert.alert("Allowed Radius is", masterloc.allowedRadius);

      if (distance > masterloc.allowedRadius) {
        throw new Error("You are outside allowed" + masterloc.allowedRadius + "radius.");
      }  

      const fileUri = await saveBase64ToFile(cleanBase64);
      setImageUri(null);
      setTimeout(() => {
        setImageUri(fileUri + `?${Date.now()}`);
      }, 50);

      const compressed = await ImageManipulator.manipulateAsync(
        fileUri,
        [{ resize: { width: 600 } }],
        {
          compress: 0.4,
          format: ImageManipulator.SaveFormat.JPEG,
          base64: true,
        }
      );
          

      // 🔹 Detect face (optimized call)
      const faceToken = await detectFace(compressed.base64);
      setPreviewBase64(compressed.base64); 
      setDetectedToken(faceToken); 
      //setImageUri(fileUri + ?${Date.now()});


    } catch (err) {
      showError(err.message);
    } finally {
      setLoading(false);
    }
  };
  
   /* ================= FACE DETECT ================= */
  const detectFace = async (base64, retry = 0) => {
    try {
      setResponseMessage(null); 
      const formData = new FormData();
      formData.append("api_key", FACE_API.KEY);
      formData.append("api_secret", FACE_API.SECRET);
      formData.append("image_base64", base64);
      formData.append("return_landmark", "0");
      formData.append("return_attributes", "headpose,facequality");

      const res = await fetch(FACE_API.DETECT_URL, {
        method: "POST",
        body: formData
      }); 

      const text = await res.text();
     // Alert.alert("Face++ raw response:", text);

      const result = JSON.parse(text);

      // if (result.error_message === "CONCURRENCY_LIMIT_EXCEEDED") {
      //   await new Promise(r => setTimeout(r, 800));
      //   return detectFace(base64);
      // }
      
      if (result.error_message === "CONCURRENCY_LIMIT_EXCEEDED") {
        if (retry > 3) {
          throw new Error("Face detection service busy. Please retry.");
        }
        await new Promise(r => setTimeout(r, 800));
        return detectFace(base64, retry + 1);
      }

      if (!result.faces?.length) {
        throw new Error("No face detected");
      }
      const face = result.faces[0];

      const quality = face?.attributes?.facequality?.value ?? 1;

      if (quality < 0.5) {
        throw new Error("Face quality too low. Move closer to camera.");
      }

      if (face.attributes.facequality.blur > 0.7) {
        throw new Error("Image too blurry");
      }

      const yaw = face?.attributes?.headpose?.yaw_angle ?? 0;

      if (Math.abs(yaw) > 20) {
        throw new Error("Please face the camera directly.");
      }

      return result.faces[0].face_token;
    }
    catch (err) {
      setResponseMessage(err.message);
      throw err;
    }    
  };

    /* ================= REGISTER TO BACKEND ================= */

  const showError = (msg) => {
    setAlert({
      visible: true,
      title: "Error",
      message: msg,
      type: "error",
    });
  };

  const splitIntoChunks = (str, size) => {
    const numChunks = Math.ceil(str.length / size);
    const chunks = new Array(numChunks);
    for (let i = 0, o = 0; i < numChunks; ++i, o += size) {
      chunks[i] = str.substr(o, size);
    }
    return chunks;
  }; 

  const registerFace = async (faceToken, compressedBase64) => {
    try {
      const user = await AsyncStorage.getItem("username");

      if (!compressedBase64) {
        throw new Error("Image data missing");
      }

      const cleanBase64 = compressedBase64.replace(/^data:image\/\w+;base64,/, "");

      const chunkSize = 32000;
      const chunks = splitIntoChunks(cleanBase64, chunkSize);
      const totalChunks = chunks.length;

      let successMessage = ""; // store OUT_PARAM_2

      for (let i = 0; i < totalChunks; i++) {

        const payload = {
          token: "IEBL0001",
          apiId: "60",
          inApiParameters: [
            { label: "P_EMPLOYEE_ID", value: String(user) },
            { label: "P_FACE_TOKEN", value: faceToken },
            { label: "P_TOTAL_CHUNKS", value: String(totalChunks) },
            { label: "P_FILE_BLOB", value: chunks[i] },
            { label: "P_REG_LAT", value: coords.latitude.toString() },
            { label: "P_REG_LONG", value: coords.longitude.toString() }
          ]
        };

        const res = await fetch(API_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": "ReactNativeApp/1.0",
            Accept: "application/json"
          },
          body: JSON.stringify(payload)
        });

        const text = await res.text();

        if (!res.ok) {
          throw new Error(`HTTP ${res.status} - ${text}`);
        }

        let data;
        try {
          data = JSON.parse(text);
        } catch {
          throw new Error("Invalid JSON from server");
        }

        const outVal = data?.output?.OUT_PARAM_1?.toString().trim();
        const outVal2 = data?.output?.OUT_PARAM_2?.toString().trim();

        if (!outVal) {
          throw new Error("Invalid response from server");
        }

        if (/ORA-\d+/i.test(outVal) || outVal.toUpperCase().includes("ERROR")) {
          throw new Error(outVal);
        }       

        if (outVal2) {
          successMessage = outVal2;
        }

      }

      // show dynamic message
      setAlert({
        visible: true,
        title: "Success",
        message: successMessage || "Registered Successfully",
        type: "success"
      });
        
      setPreviewBase64(null);
      setDetectedToken(null);
      setImageUri(null);     

      setTimeout(() => {
        navigation.reset({
                    index: 0,
                    routes: [{ name: 'Home' }],
                  });
      }, 2000);

    } catch (err) {
      setAlert({
        visible: true,
        title: "Error",
        message: err.message,
        type: "error"
      });
    }
  };


  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.container}>   

        {/* <Text style={styles.stepText}>Step 2: Register Your Face</Text> */}
        <View style={styles.instructionsBox}>
            <Text style={styles.instructionsTitle}>Step 2: Face Registration Guide</Text>

            <Text style={styles.instructionText}>💠 Position your face Stright to Camera</Text>
            <Text style={styles.instructionText}>💠 Ensure good lighting</Text>
            <Text style={styles.instructionText}>💠 Remove cap, mask, sunglasses</Text>

            <View style={styles.divider} />

            <Text style={styles.instructionsSubtitle}>Liveness Check</Text>
            <Text style={styles.instructionText}>👁 Blink your eyes slowly</Text>
            {/* <Text style={styles.instructionText}>↔ Turn your head left or right</Text> */}

            <View style={styles.divider} />

            <Text style={styles.warningText}>🚫 Do NOT use photo or video</Text>
            <Text style={styles.successText}>✔ Real face is required</Text>
           
        </View> 
      

       
            {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.image} />
            ) : (
            <Text style={styles.placeholderText}> No image captured. </Text>
            )}
      
        {/* <Pressable style={styles.captureBtn} onPress={captureImage} disabled={loading}>
          <Ionicons name="camera" size={34} color="#bdbdbd" />
        </Pressable> */}
       {responseMessage && <Text style={styles.status}>{responseMessage}</Text>}


        {!imageUri && (
              <Pressable
              style={styles.captureBtn}
              onPress={() => navigation.navigate("LivenessCapture")}
              disabled={loading}
            >
              <Ionicons name="camera" size={34} color="#fff" />

            </Pressable>
        )}
        
        {previewBase64 && (
          <View style={{ flexDirection: "row", gap: 18, marginTop: 10, marginBottom: 50 }}>

            <Pressable
              style={[styles.btnSecondary, { backgroundColor: "#2d95f7" }]}
              onPress={async () => {
                setLoading(true);
                try {
                  await registerFace(detectedToken, previewBase64);
                  setPreviewBase64(null);
                  setDetectedToken(null);
                  setImageUri(null);
                } catch (e) {
                  showError(e.message);
                } finally {
                  setLoading(false);
                }
              }}
               disabled={loading}
            >
              <Text style={styles.btnText}>Register</Text>
            </Pressable>

            <Pressable
              style={[styles.btnSecondary, { backgroundColor: "#fabe3d" }]}
              onPress={() => {
                setPreviewBase64(null);
                setDetectedToken(null);
                setImageUri(null);
                navigation.navigate("LivenessCapture");
              }}
            >
              <Text style={styles.btnText}>Capture Again</Text>
            </Pressable>

          </View>
        )}

    

          <AlertWithIcon
        visible={alert.visible}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => setAlert({ ...alert, visible: false })}
      />
      
     </ScrollView>

  {loading && (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#0000ff" />
          <Text style={{ marginTop: 10 }}>
            Processing... Please wait
          </Text>
        </View>
      )}
    </View>
   
   
  );
}
const styles = StyleSheet.create({
 container: {
  flexGrow: 1, alignItems: "center", padding: 10 },
  header: { width: "100%", flexDirection: "row", alignItems: "center", paddingHorizontal: 20, marginBottom: 20  },
  headerTitle: { fontSize: 18, fontWeight: "500", marginLeft: 15, color: "#0f172a" },
  stepText: { fontSize: 18, color: "#475569", marginBottom: 10 },
  instructionsBox: { width: "95%", backgroundColor: "#ffffff", padding: 10, borderRadius: 15, marginVertical: 5, elevation: 1,    },
  instructionsTitle: { fontSize: 16, fontWeight: "bold", color: "#1e293b", marginBottom: 8 },
  instructionsSubtitle: { fontSize: 14, fontWeight: "600", color: "#0f172a", marginTop: 8, marginBottom: 4 },
  instructionText: { fontSize: 13, color: "#475569",  marginVertical: 2 },
  warningText: { fontSize: 13, color: "#dc2626", marginTop: 5, fontWeight: "600" },
  successText: { fontSize: 13, color: "#16a34a", marginTop: 3, fontWeight: "600" },
  divider: { height: 1, backgroundColor: "#e2e8f0", marginVertical: 8 },
  image: { width: 150, height: 220, borderRadius: 5, borderWidth: 1, borderColor: "#e2e8f0", backgroundColor: "#ffffff", justifyContent: "center", alignItems: "center", marginVertical: 15 },
  placeholderText: { color: "#94a3b8",  marginTop: 10 }, 
  captureBtn: { width: 70, height: 70, borderRadius: 50, backgroundColor: "#505050", justifyContent: "center", alignItems: "center", marginTop: 5, marginBottom: 10, elevation: 3 },
  btnSecondary: { width: "40%", paddingVertical: 12, borderRadius: 30, alignItems: "center",  marginTop: 5,  elevation: 3 },
  btnText: { color: "#fff", fontWeight: "400", fontSize: 16 },
  status: { marginTop: 10, textAlign: 'center', fontWeight: '500' },
  loaderContainer: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", alignItems: "center", zIndex: 999 },
});
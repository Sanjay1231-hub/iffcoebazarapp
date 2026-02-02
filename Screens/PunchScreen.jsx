import React, { useEffect, useState } from "react";
import {
  View, Text, StyleSheet, Pressable, Image,
  ActivityIndicator, Modal, ScrollView, Alert
} from "react-native";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';

/* ================= STORE LOCATION (FROM DB IN REAL APP) ================= */
const MASTER_LOCATION = {
  latitude: 28.6139,
  longitude: 77.2090,
  allowedRadius: 50000000,
};

const FACE_API = {
  KEY: "RFP1fxZYMmNlSirYrqjQa8Sq8qL467j_",
  SECRET: "LALROJ5OHZZ06NmO5qUfLpZESlDy7kYP",
  DETECT_URL: "https://api-us.faceplusplus.com/facepp/v3/detect",
};

export default function EmployeeRegistration() {
  const [username, setUsername] = useState("User");
  const [currentTime, setCurrentTime] = useState(new Date());
  const [distance, setDistance] = useState(0);
  const [imageUri, setImageUri] = useState(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [alert, setAlert] = useState({ visible: false, title: "", message: "", type: "success" });

  useEffect(() => {
     loadUser();
    //const timer = setInterval(() => setCurrentTime(new Date()), 1000);   
    //return () => clearInterval(timer);
  }, []);

//   const loadUser = async () => {
//     const empName = await AsyncStorage.getItem("empname");
//     if (empName) setUsername(empName);
//   };

  const loadUser = async () => {
    const user = await AsyncStorage.getItem('empname');
    setUsername(user || 'User');
    useEffect(() => {
      const init = async () => {
        const storedTime = await AsyncStorage.getItem('serverTime');
        if (storedTime) {
          const serverDate = new Date(storedTime);
          setCurrentTime(serverDate);
        }
      };
      init();

      const timer = setInterval(() => {
        setCurrentTime(prev => new Date(prev.getTime() + 1000));
      }, 1000);

      return () => clearInterval(timer);
    }, []);
    
  };
  /* ================= DISTANCE ================= */
  const getDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371000;
    const toRad = (v) => (v * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  /* ================= LOCATION ================= */
  const getLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") throw new Error("Location permission denied");

    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });

    const d = getDistance(
      MASTER_LOCATION.latitude,
      MASTER_LOCATION.longitude,
      loc.coords.latitude,
      loc.coords.longitude
    );

    setDistance(d);

    if (d > MASTER_LOCATION.allowedRadius) {
      throw new Error(`Out of store range (${Math.round(d)}m)`);
    }

    return loc.coords;
  };

  /* ================= CAMERA ================= */
//   const captureImage = async () => {
//     const { granted } = await ImagePicker.requestCameraPermissionsAsync();
//     if (!granted) throw new Error("Camera permission denied");

//     const result = await ImagePicker.launchCameraAsync({
//       quality: 0.7,
//       base64: false,
//       exif: false,
//       cameraType: ImagePicker.CameraType.front,
//     });

//     if (result.canceled) throw new Error("Capture cancelled");

//     const uri = result.assets[0].uri;
//     setImageUri(uri);
//     return uri;
//   };

 const processImage = async (uri, isFrontCamera = true) => {
    if (!uri) return null;

    const result = await ImageManipulator.manipulateAsync(
      uri,
      [
        { resize: { width: 1200 } },
        ...(isFrontCamera ? [{ flip: ImageManipulator.FlipType.Horizontal }] : [])
      ],
      {
        compress: 0.8,
        format: ImageManipulator.SaveFormat.JPEG,
      }
    );

    return result.uri;
  };

const captureImage = async () => {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) return null;

    const result = await ImagePicker.launchCameraAsync({ quality: 1, base64: false });
    if (result.canceled) return null;

    const fixedUri = await processImage(result.assets[0].uri);
    setImageUri(fixedUri);
    return fixedUri;
  };

  /* ================= FACE DETECTION ================= */
  const detectFaceold = async (uri) => {
    setStatus("Detecting face...");

    const formData = new FormData();
    formData.append("api_key", FACE_API.KEY);
    formData.append("api_secret", FACE_API.SECRET);
    formData.append("image_file", {
      uri,
      type: "image/jpeg",
      name: "face.jpg",
    });
    formData.append("return_attributes", "quality");

    const res = await fetch(FACE_API.DETECT_URL, { method: "POST", body: formData });
    const data = await res.json();

    if (!data.faces || data.faces.length === 0)
      throw new Error("No face detected");

    if (data.faces.length > 1)
      throw new Error("Multiple faces detected");

    const face = data.faces[0];

    if (face.attributes?.quality?.blur > 0.5)
      throw new Error("Image blurry. Hold phone steady");

    return face.face_token;
  };

  /* ================= REGISTER FACE TO DB ================= */
  const registerFace = async (faceToken, coords) => {
    setStatus("Saving to server...");

    await fetch("https://yourserver.com/registerEmployeeFace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employeeId: username,
        faceToken,
        latitude: coords.latitude,
        longitude: coords.longitude,
      }),
    });
  };

  const convertImageToBase64 = async (imageUri) => {
          try {
            return await FileSystem.readAsStringAsync(imageUri, {
              encoding: FileSystem.EncodingType.Base64,
            });
          } catch (error) {
            //console.error("Error converting image to base64:", error);
            return null;
          }
        };

   const detectFace = async (imageUri) => {
    //setLoading(true);
        //setResponseMessage(null); 
        const base64Image = await convertImageToBase64(imageUri);      
        if (!base64Image) {
          return;
        }      
        try {
          const formData = new FormData();
          formData.append("api_key", "RFP1fxZYMmNlSirYrqjQa8Sq8qL467j_"); // Replace with your actual API key
          formData.append("api_secret", "LALROJ5OHZZ06NmO5qUfLpZESlDy7kYP"); // Replace with your actual API secret
          formData.append("image_base64", base64Image);
          formData.append("return_landmark", "1");
          formData.append("return_attributes", "gender,age");
      
          // Send the POST request to the API endpoint
          const response = await fetch('https://api-us.faceplusplus.com/facepp/v3/detect', {
            method: 'POST',
            body: formData,
          });
      
          const responseText = await response.text(); // Get the raw response as text
          const contentType = response.headers.get('Content-Type');
      
          if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
          }
      
          if (contentType && contentType.includes('application/json')) {
            const result = JSON.parse(responseText); // Parse the JSON if content is JSON
            //console.log('Upload face API result 2:', result);
      
            // if (result.face_num === 0) {
            //   setResponseMessage('No faces detected.');
            // } else {
            //   // Extract face data (tokens, rectangle, attributes, landmarks)
            //   const faces = result.faces;
            //   const faceData = faces.map((face) => ({
            //     face_token: face.face_token,
            //     face_rectangle: face.face_rectangle,
            //     attributes: face.attributes,
            //     landmarks: face.landmark,
            //   }));
      
            //    setFaceDetected(result.faces);
            //     return result.faces[0].face_token;
            // }


            
            if (!result.faces || result.faces.length === 0)
            throw new Error("No face detected");

            if (result.faces.length > 1)
            throw new Error("Multiple faces detected");

            const face = result.faces[0];

            if (face.attributes?.quality?.blur > 0.5)
            throw new Error("Image blurry. Hold phone steady");

            return face.face_token;

          } else {
            throw new Error('Response is not JSON format');
          }
        } catch (error) {
          //setResponseMessage(`Request failed: ${error.message}`);
          //console.error('Error:', error);
        } finally {
          //setLoading(false);
        }
  };

  /* ================= MAIN ACTION ================= */
  const handleRegister = async () => {
    try {
      setLoading(true);
      setStatus("Getting location...");
      const coords = await getLocation();

      setStatus("Opening camera...");
      const uri = await captureImage();

      const faceToken = await detectFace(uri);
      await registerFace(faceToken, coords);

      setAlert({ visible: true, title: "Success", message: "Face registered successfully", type: "success" });

    } catch (e) {
      setAlert({ visible: true, title: "Error", message: e.message, type: "error" });
    } finally {
      setLoading(false);
      setStatus("");
    }
  };

  /* ================= UI ================= */
  return (
   <ScrollView
           style={styles.container}
           contentContainerStyle={{ paddingBottom: 120, flexGrow: 1 }}
           showsVerticalScrollIndicator={false}
         >
      <View style={styles.card}>
        <Text style={styles.date}>
          {currentTime.toDateString()}
        </Text>
        <Text style={styles.title}>Hello, {username}</Text>
        <Text style={styles.time}>
          {currentTime.toLocaleTimeString()}
        </Text>

        {/* Distance Card */}
        <View style={styles.statusCard}>
          <Text style={styles.label}>Store Distance</Text>
          <Text style={styles.distance}>
            {distance.toFixed(1)} m
          </Text>
          <View
            style={[
              styles.badge,
              distance <= MASTER_LOCATION.allowedRadius
                ? styles.inRange
                : styles.outRange,
            ]}
          >
            <Text style={styles.badgeText}>
              {distance <= MASTER_LOCATION.allowedRadius
                ? "IN RANGE"
                : "OUT OF RANGE"}
            </Text>
          </View>
        </View>

        {/* Camera */}
        <View style={styles.cameraBox}>
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.image} />
          ) : (
            <Ionicons name="camera-outline" size={50} color="#94a3b8" />
          )}
        </View>

        {/* Buttons */}
        <View style={styles.buttonRow}>
          {/* <Pressable
            style={[styles.btn, styles.inBtn]}
            onPress={() => handlePunch("IN")}
          >
            <MaterialIcons name="login" size={24} color="#fff" />
            <Text style={styles.btnText}>PUNCH IN</Text>
          </Pressable>

          <Pressable
            style={[styles.btn, styles.outBtn]}
            onPress={() => handlePunch("OUT")}
          >
            <MaterialIcons name="logout" size={24} color="#fff" />
            <Text style={styles.btnText}>PUNCH OUT</Text>
          </Pressable> */}

          <Pressable style={[styles.btn, styles.inBtn]} onPress={handleRegister}>
            <MaterialIcons name="face" size={24} color="#fff" />
            <Text style={styles.btnText}>REGISTER FACE</Text>
            </Pressable>
        </View>
      </View>

      {/* Loader */}
      {loading && (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color="#4f46e5" />
          <Text style={styles.loaderText}>{status}</Text>
        </View>
      )}

      {/* Alert Modal */}
      <Modal visible={alert.visible} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modal}>
            <Ionicons
              name={alert.type === "success" ? "checkmark-circle" : "close-circle"}
              size={50}
              color={alert.type === "success" ? "#10b981" : "#ef4444"}
            />
            <Text style={styles.modalTitle}>{alert.title}</Text>
            <Text style={styles.modalMsg}>{alert.message}</Text>
            <Pressable
              style={styles.modalBtn}
              onPress={() => setAlert({ ...alert, visible: false })}
            >
              <Text style={{ color: "#fff", fontWeight: "bold" }}>OK</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

/* ================= STYLES ================= */
const styles = StyleSheet.create({
  container: { padding: 20, backgroundColor: "#f8fafc" },
  card: { alignItems: "center" },
  date: { color: "#94a3b8" },
  title: { fontSize: 16, fontWeight: "500", color: "#1c59ffff", marginBottom: 10, },
  time: { fontSize: 34, marginBottom: 20 },
  statusCard: {
    width: "100%",
    backgroundColor: "#4690ffff",
    padding: 20,
    borderRadius: 20,
    alignItems: "center",
  },
  label: { color: "#dbecffff", fontSize: 16, },
  distance: { fontSize: 18, color: "#fff", fontWeight: "500" },
  badge: { marginTop: 10, padding: 6, borderRadius: 20 },
  inRange: { backgroundColor: "#34d399", paddingHorizontal: 14 },
  outRange: { backgroundColor: "#fb923c", paddingHorizontal: 14 },
  badgeText: { fontWeight: "500", color: "#333" },
  cameraBox: {
    marginVertical: 20,
    height: 200,
    width: "100%",
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "#e2e8f0",
    justifyContent: "center",
    alignItems: "center",
},
  image: { width: "100%", height: "100%", borderRadius: 20 },
  buttonRow: { flexDirection: "row", gap: 15,  justifyContent: 'center',
    alignItems: 'center', },
  btn: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 30,
    borderRadius: 30,
    gap: 15,
    elevation: 5,
  },
  inBtn: { backgroundColor: "#eba000ff" },
  outBtn: { backgroundColor: "#00c076ff" },
  btnText: { color: "#fff", fontWeight: "bold", marginTop: 5 },
  loader: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(255,255,255,0.8)",
    justifyContent: "center",
    alignItems: "center",
  },
  loaderText: { marginTop: 10, fontWeight: "bold" },
  modalBg: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modal: {
    backgroundColor: "#fff",
    padding: 30,
    borderRadius: 20,
    alignItems: "center",
    width: "80%",
  },
  modalTitle: { fontSize: 20, fontWeight: "bold", marginVertical: 10 },
  modalMsg: { textAlign: "center", marginBottom: 15 },
  modalBtn: {
    backgroundColor: "#0f172a",
    padding: 10,
    borderRadius: 10,
    width: "100%",
    alignItems: "center",
  },
});

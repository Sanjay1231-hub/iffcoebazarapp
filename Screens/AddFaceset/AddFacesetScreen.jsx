import React, { useState, useEffect } from "react";
import { View, Text, Pressable, Image, ActivityIndicator, Alert, StyleSheet, ScrollView } from "react-native";
import { API_URL,FACE_KEY, FACE_SECRET } from "@env";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImageManipulator from 'expo-image-manipulator';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import AlertWithIcon from "../../Component/AlertWithIcon";
import { useNavigation  } from '@react-navigation/native';

const FACE_API = {
  KEY: FACE_KEY,
  SECRET: FACE_SECRET,
  DETECT_URL: "https://api-us.faceplusplus.com/facepp/v3/detect",
  ADD_FACE_URL: "https://api-us.faceplusplus.com/facepp/v3/faceset/addface",
  GET_DETAIL_URL: "https://api-us.faceplusplus.com/facepp/v3/faceset/getdetail",
};

export default function AddFacesetScreen({ route }) {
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

  // const getFaceSetDetails = async () => {
  //   const formData = new FormData();
  //   formData.append("api_key", FACE_KEY);
  //   formData.append("api_secret", FACE_SECRET);
  //   formData.append("faceset_token", masterloc.faceSetToken);

  //   // formData.append("face_tokens", "token1,token2"); // for removeface

  //   const res = await fetch(
  //     "https://api-us.faceplusplus.com/facepp/v3/faceset/getdetail", //POST /facepp/v3/faceset/removeface   //POST /facepp/v3/faceset/delete
  //     {
  //       method: "POST",
  //       body: formData,
  //     }
  //   );

  //   const data = await res.json();

  //   console.log("FaceSet:", data);

  //   return data;
  // };

//   const checkEmployeeFaceCount = async () => {
//   const user = await AsyncStorage.getItem("username");

//   const res = await fetch(API_URL, {
//     method: "POST",
//     body: JSON.stringify({
//       apiId: "GET_FACE_COUNT",
//       empId: user
//     })
//   });

//   const data = await res.json();

//   if (data.count >= 5) {
//     throw new Error("Max 5 faces already registered");
//   }
// };

  const getFaceSetTokens = async () => {
    const formData = new FormData();
    formData.append("api_key", FACE_API.KEY);
    formData.append("api_secret", FACE_API.SECRET);
    formData.append("faceset_token", masterloc.faceSetToken);

    const res = await fetch(FACE_API.GET_DETAIL_URL, {
      method: "POST",
      body: formData
    });

    const data = await res.json();
    //console.log("FaceSetDetails:", data);

    return data.face_tokens || [];
  };

  const addToFaceSet = async (faceToken) => {
  try {

    const employeeId = await AsyncStorage.getItem("username");

    const formData = new FormData();
    formData.append("api_key", FACE_API.KEY);
    formData.append("api_secret", FACE_API.SECRET);
    formData.append("faceset_token", masterloc.faceSetToken);
    formData.append("face_tokens", faceToken);
    formData.append("user_id", employeeId);

    const res = await fetch(FACE_API.ADD_FACE_URL, {
      method: "POST",
      body: formData,
    });

    const text = await res.text();
    const result = JSON.parse(text);   

    if (result.error_message) {
      throw new Error(result.error_message);
    }

    if (result.error_message === "FACE_EXIST") {
      return true; // already added, continue
    }

    // Optional check
    if (result.failure_detail?.length > 0) {
      throw new Error("Failed to add face to FaceSet");
    }

    return true;
  } catch (err) {
    throw err;
  }
};


const addFaceWithLimit = async (faceToken) => {
  const tokens = await getFaceSetTokens();

  if (tokens.length >= 5) {
    throw new Error("Maximum 5 face registrations allowed");
  }

  return await addToFaceSet(faceToken);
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
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Step Indicator */}
        <View style={styles.stepIndicator}>
          <Text style={styles.stepLabel}>STEP 2 OF 2</Text>
          {/* <Text style={styles.mainTitle}>Biometric Enrollment</Text> */}
        </View>

        {/* Guidance Card */}
        <View style={styles.guideCard}>
          <View style={styles.guideHeader}>
            <MaterialCommunityIcons name="face-recognition" size={22} color="#4f46e5" />
            <Text style={styles.guideTitle}>Capture Instructions</Text>
          </View>
          <View style={styles.guideItem}>
            <Ionicons name="checkmark-circle" size={16} color="#10b981" />
            <Text style={styles.guideText}>Look straight, remove masks/glasses</Text>
          </View>
          <View style={styles.guideItem}>
            <Ionicons name="checkmark-circle" size={16} color="#10b981" />
            <Text style={styles.guideText}>Ensure bright, even lighting</Text>
          </View>
          {/* <View style={styles.guideItem}>           
              <Text style={styles.instructionText}>👁  Blink your eyes slowly</Text>
          </View> */}
          <View style={styles.guideItem}>
             <Ionicons name="eye" size={16} color="#4f46e5" />
             <Text style={styles.guideText}>The liveness check requires eye blinking</Text>
          </View>
            <View style={styles.divider} />
            <Text style={styles.warningText}>🚫  Do NOT use photo or video</Text>
            {/* <Text style={styles.successText}>✔   Real face is required</Text> */}
        </View>

         {/* Image Preview Area */}
        <View style={styles.previewContainer}>
          {imageUri ? (
            <View style={styles.imageWrapper}>
              <Image source={{ uri: imageUri }} style={styles.previewImage} />
              {detectedToken && (
                <View style={styles.successBadge}>
                  <Ionicons name="checkmark" size={12} color="white" />
                  <Text style={styles.successBadgeText}>READY</Text>
                </View>
              )}
            </View>
          ) : (
            <Pressable 
              style={styles.emptyPreview} 
              onPress={() => navigation.navigate("FacesetLivenessCapture")}
            >
              <MaterialCommunityIcons name="camera-plus" size={48} color="#cbd5e1" />
              <Text style={styles.emptyText}>Tap to start liveness check</Text>
            </Pressable>
          )}
        </View> 
      
       {/* {responseMessage && <Text style={styles.status}>{responseMessage}</Text>} */}

       {/* Actions */}
        <View style={styles.footer}>
          {!detectedToken ? (
            <Pressable 
              style={[styles.btn, styles.btnPrimary]} 
              onPress={() => navigation.navigate("FacesetLivenessCapture")}
              disabled={loading}
            >
              <Ionicons name="camera" size={20} color="white" />
              <Text style={styles.btnText}>Open Camera</Text>
            </Pressable>
          ) : (
            <View style={styles.btnRow}>             
                <Pressable
                  style={[styles.btn, styles.btnOutline]} 
                  onPress={() => {
                    setPreviewBase64(null);
                    setDetectedToken(null);
                    setImageUri(null);
                    navigation.navigate("FacesetLivenessCapture");
                  }}
                  disabled={loading}
                >
              <Text style={styles.btnTextDark}>Capture Again</Text>
              </Pressable>

              <Pressable 
                style={[styles.btn, styles.btnSuccess]} 
                onPress={async () => {
                    setLoading(true);
                    try {
                      // 🔥 NEW STEP
                      if (!detectedToken) {
                        throw new Error("Face not detected properly");
                      }
                      // if (masterloc.faceToken) {
                      //   // already registered
                      //   Alert.alert("Face already exists, skip adding");
                      // } else {
                      //   await addToFaceSet(detectedToken);
                      // } 
                      // 🔥 STEP 1: Check count from DB
                      //await checkEmployeeFaceCount();
                      await addFaceWithLimit(detectedToken);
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
            </View>
          )}
        </View>
    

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
          <Text style={styles.loaderText}>{responseMessage}</Text>
        </View>
      )}
    </View>   
   
  );
}
const styles = StyleSheet.create({
 container: { flex: 1, backgroundColor: "#f8fafc",  marginBottom: 60 }, 
  scrollContent: { padding: 12 },
  stepIndicator: { marginBottom: 10, alignItems: 'center' },
  stepLabel: { fontSize: 10, fontWeight: "800", color: "#6366f1", letterSpacing: 1 },
  mainTitle: { fontSize: 22, fontWeight: "700", color: "#0f172a" },
  guideCard: { 
    backgroundColor: "white", 
    borderRadius: 16, 
    padding: 16, 
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0"
  },
  guideHeader: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  guideTitle: { fontSize: 15, fontWeight: "700", color: "#1e293b", marginLeft: 8 },
  guideItem: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
  guideText: { fontSize: 13, color: "#64748b", marginLeft: 8 },
  previewContainer: { alignItems: "center", marginBottom: 5 },
  imageWrapper: { 
    width: 140, 
    height: 200, 
    borderRadius: 20, 
    overflow: "hidden",
    elevation: 8,
    backgroundColor: "white",
    borderWidth: 4,
    borderColor: "white",
  },
  previewImage: { width: "100%", height: "100%" },
  successBadge: {
    position: "absolute",
    bottom: 12,
    alignSelf: "center",
    backgroundColor: "#10b981",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  successBadgeText: { color: "white", fontSize: 10, fontWeight: "800", marginLeft: 4 },
  emptyPreview: { 
    width: 220, 
    height: 280, 
    borderRadius: 20, 
    borderWidth: 2, 
    borderColor: "#e2e8f0", 
    borderStyle: "dashed",
    justifyContent: "center", 
    alignItems: "center",
    backgroundColor: "#f1f5f9"
  },
  emptyText: { color: "#94a3b8", fontSize: 12, marginTop: 12, textAlign: "center", paddingHorizontal: 20 },
  statusText: { textAlign: "center", color: "#6366f1", fontWeight: "600", marginBottom: 20 },
  footer: { marginTop: 10 },
  btn: { 
    height: 46, 
    borderRadius: 16, 
    flexDirection: "row", 
    justifyContent: "center", 
    alignItems: "center", 
    //padding: 6,
    gap: 8,
    elevation: 2
  },
  btnPrimary: { backgroundColor: "#3fa0fa" },
  btnSuccess: { backgroundColor: "#10b981", flex: 1 },
  btnOutline: { backgroundColor: "#f8c128", borderWidth: 1, borderColor: "#e2e8f0", flex: 1 },
  btnRow: { flexDirection: "row", gap: 12 },
  btnText: { color: "white", fontWeight: "500", fontSize: 16 },
  btnTextDark: { color: "#ffffff", fontWeight: "500", fontSize: 16 },
  overlay: { 
    position: "absolute", 
    top: 0, bottom: 0, left: 0, right: 0, 
    backgroundColor: "rgba(15, 23, 42, 0.7)", 
    justifyContent: "center", 
    alignItems: "center" 
  },
  loaderCard: { 
    backgroundColor: "white", 
    padding: 30, 
    borderRadius: 24, 
    alignItems: "center",
    width: "80%"
  },
  loaderText: { marginTop: 16, color: "#1e293b", fontWeight: "600" },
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
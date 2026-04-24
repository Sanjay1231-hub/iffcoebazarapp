import React, { useState, useEffect } from "react";
import { View, Text, Pressable, Image, ActivityIndicator, Alert, StyleSheet, ScrollView } from "react-native";
import { API_URL, AZURE_ENDPOINT, AZURE_KEY_1, PERSON_GROUP_ID } from "@env";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImageManipulator from 'expo-image-manipulator';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import AlertWithIcon from "../../Component/AlertWithIcon";
import { useNavigation  } from '@react-navigation/native';

const FACE_API = {
  AZURE_ENDPOINT: AZURE_ENDPOINT,
  AZURE_KEY_1: AZURE_KEY_1,
  PERSON_GROUP_ID: PERSON_GROUP_ID,
};

export default function CreateFaceset({ route }) {
  const navigation = useNavigation();  
  const coords = route?.params?.coords; // 👈 location from step 1
  const masterloc = route?.params?.masterloc; // 👈 location from step 1
  const [imageUri, setImageUri] = useState(null);
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [previewBase64, setPreviewBase64] = useState(null);  
  const [faces, setFaces] = useState([]); // store multiple faces
  const [detectedToken, setDetectedToken] = useState(null);
  const [alert, setAlert] = useState({ visible: false, title: '', message: '', type: '' });

       /* ================= RECEIVE BASE64 FROM LIVENESS ================= */



  useEffect(() => {
  if (route.params?.multiFaces) {

    const processAll = async () => {
      try {
        setLoading(true);

        const incoming = route.params.multiFaces;

        const processedFaces = [];

        for (let i = 0; i < incoming.length; i++) {
          const face = await processFace(incoming[i], i);
          processedFaces.push(face);
        }

        setFaces(processedFaces);

      } catch (err) {
        showError(err.message);
      } finally {
        setLoading(false);
      }
    };

    processAll();

    navigation.setParams({ multiFaces: undefined });
  }
}, [route.params?.multiFaces]);

const processFace = async (dataUrl, index) => {
  try {
    if (!dataUrl || !dataUrl.includes("base64")) {
      throw new Error("Invalid image received");
    }

    const cleanBase64 = dataUrl.replace("data:image/jpeg;base64,", "");

    if (!cleanBase64 || cleanBase64.length < 1000) {
      throw new Error("Base64 too small");
    }

    // ✅ LOCATION VALIDATION (RUN ONLY ONCE)
    if (index === 0) {
      const masterLat = masterloc.latitude;
      const masterLng = masterloc.longitude;

      const distance = getDistanceInMeters(
        masterLat,
        masterLng,
        coords.latitude,
        coords.longitude
      );

      if (distance > masterloc.allowedRadius) {
        throw new Error(
          `You are outside allowed ${masterloc.allowedRadius} radius`
        );
      }
    }

    // ✅ SAVE TEMP FILE
    const fileUri = await saveBase64ToFile(cleanBase64, index);

    // ✅ COMPRESS
    const compressed = await ImageManipulator.manipulateAsync(
      fileUri,
      [{ resize: { width: 600 } }],
      {
        compress: 0.4,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: true,
      }
    );

    return {
      base64: compressed.base64,
      uri: fileUri + `?${Date.now()}`
    };

  } catch (err) {
    throw err;
  }
};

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

  const saveBase64ToFile = async (base64, index) => {
    const fileUri = FileSystem.cacheDirectory + `face_${index}.jpg`;

    await FileSystem.writeAsStringAsync(
      fileUri,
      base64,
      { encoding: FileSystem.EncodingType.Base64 }
    );

    return fileUri;
  };


//   // ✅ CREATE GROUP ONLY IF NOT EXISTS
// const ensurePersonGroup = async () => {
//   try {
//     const res = await fetch(
//       `${FACE_API.AZURE_ENDPOINT}/face/v1.0/persongroups/${FACE_API.PERSON_GROUP_ID}`,
//       {
//         method: "GET",
//         headers: {
//           "Ocp-Apim-Subscription-Key": FACE_API.AZURE_KEY_1
//         }
//       }
//     );

//     if (res.status === 404) {
//       // 👉 Create group
//       await fetch(
//         `${FACE_API.AZURE_ENDPOINT}/face/v1.0/persongroups/${FACE_API.PERSON_GROUP_ID}`,
//         {
//           method: "PUT",
//           headers: {
//             "Ocp-Apim-Subscription-Key": FACE_API.AZURE_KEY_1,
//             "Content-Type": "application/json"
//           },
//           body: JSON.stringify({
//             name: "IEBL Employees",
//             recognitionModel: "recognition_04"
//           })
//         }
//       );
//     }
//   } catch (err) {
//     throw new Error("Failed to create/check person group");
//   }
// };

// const createPerson = async (employeeId) => {
//   const res = await fetch(
//     `${FACE_API.AZURE_ENDPOINT}/face/v1.0/persongroups/${FACE_API.PERSON_GROUP_ID}/persons`,
//     {
//       method: "POST",
//       headers: {
//         "Ocp-Apim-Subscription-Key": FACE_API.AZURE_KEY_1,
//         "Content-Type": "application/json"
//       },
//       body: JSON.stringify({
//         name: employeeId
//       })
//     }
//   );

//   const data = await res.json();

//   if (!data.personId) {
//     throw new Error("Failed to create person");
//   }

//   return data.personId;
// };

const addFaceToPerson = async (personGroupId,personId, base64) => {
  const blob = await fetch(`data:image/jpeg;base64,${base64}`).then(res => res.blob());

  const res = await fetch(
    `${FACE_API.AZURE_ENDPOINT}/face/v1.0/persongroups/${personGroupId}/persons/${personId}/persistedFaces`,
    {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": FACE_API.AZURE_KEY_1,
        "Content-Type": "application/octet-stream"
      },
      body: blob
    }
  );

  const data = await res.json();

  if (!data.persistedFaceId) {
    throw new Error("Face not added");
  }

  return data.persistedFaceId;
};

const trainModel = async (personGroupId) => {
  const res = await fetch(
    `${FACE_API.AZURE_ENDPOINT}/face/v1.0/persongroups/${personGroupId}/train`,
    {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": FACE_API.AZURE_KEY_1
      }
    }
  );

  if (!res.ok) {
    throw new Error("Training failed");
  }
};

const handleSubmitAllFaces = async () => {
  try {
    setLoading(true);

    if (faces.length < 3) {
      throw new Error("Minimum 3 faces required");
    }

    const employeeId = await AsyncStorage.getItem("username");
    if (!employeeId) throw new Error("Employee not found");

    const personId = masterloc?.personId;
    const personGroupId = masterloc?.personGroupId;

    if (!personId || !personGroupId) {
      throw new Error("Person mapping missing");
    }

    // 🔥 Get current Azure count
    let existingCount = await getFaceCount(personGroupId, personId);

    if (existingCount + faces.length > 5) {
      throw new Error("Max 5 faces allowed in Azure");
    }

    // 🔥 LOOP ALL FACES
    for (let i = 0; i < faces.length; i++) {
      const face = faces[i];

      setUploadProgress(`Uploading Face ${i + 1} of ${faces.length}...`);

      // STEP 1: Validate
      await detectFaceAzure(face.base64);

      // STEP 2: Upload
      const persistedFaceId = await addFaceToPerson(
        personGroupId,
        personId,
        face.base64
      );

      // STEP 3: Save DB
      await saveFaceToDB({
        employeeId,
        personId,
        persistedFaceId,
        base64: face.base64,
        faceIndex: existingCount + i + 1
      });
    }

    // 🔥 TRAIN ONLY ONCE
    setUploadProgress("Training AI Model...");
    await trainModel(personGroupId);

    setAlert({
      visible: true,
      title: "Success",
      message: "All faces registered successfully",
      type: "success"
    });

    setFaces([]);

  } catch (err) {
    showError(err.message);
  } finally {
    setLoading(false);
    setUploadProgress("");
  }
};

// const checkTrainingStatus = async () => {
//   const res = await fetch(
//     `${AZURE_ENDPOINT}/face/v1.0/persongroups/${PERSON_GROUP_ID}/training`,
//     {
//       headers: {
//         "Ocp-Apim-Subscription-Key": FACE_API.AZURE_KEY_1
//       }
//     }
//   );

//   return await res.json();
// };

const detectFaceAzure = async (base64) => {
  try {
    const blob = await fetch(`data:image/jpeg;base64,${base64}`).then(res => res.blob());

    const res = await fetch(`${FACE_API.AZURE_ENDPOINT}/face/v1.0/detect`, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": FACE_API.AZURE_KEY_1,
        "Content-Type": "application/octet-stream"
      },
      body: blob
    });

    const data = await res.json();

    if (!data.length) {
      throw new Error("No face detected");
    }

    return data[0].faceId;

  } catch (err) {
    throw err;
  }
};





// 🔥 NEW: Get face count
const getFaceCount = async (personGroupId, personId) => {
  const res = await fetch(
    `${FACE_API.AZURE_ENDPOINT}/face/v1.0/persongroups/${personGroupId }/persons/${personId}`,
    {
      headers: {
        "Ocp-Apim-Subscription-Key": FACE_API.AZURE_KEY_1
      }
    }
  );

  const data = await res.json();
  return data.persistedFaceIds?.length || 0;
};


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

  const getFaceAngle = (index) => {
  switch (index) {
    case 1: return "F"; // Front
    case 2: return "L"; // Left
    case 3: return "R"; // Right
    case 4: return "U"; // Up
    case 5: return "D"; // Down
    default: return "F";
  }
};

  const saveFaceToDB = async ({ employeeId, personId, persistedFaceId, base64, faceIndex}) => {
  try {
    const cleanBase64 = base64.replace(/^data:image\/\w+;base64,/, "");

    const chunkSize = 32000;
    const chunks = splitIntoChunks(cleanBase64, chunkSize);

    let successMessage = "";

    for (let i = 0; i < chunks.length; i++) {
      const payload = {
        token: "IEBL0001",
        apiId: "68",
        inApiParameters: [
          { label: "P_EMPLOYEE_ID", value: employeeId },
          { label: "P_PERSON_ID", value: personId },
          { label: "P_PERSON_GROUP_ID", value: FACE_API.PERSON_GROUP_ID },
          { label: "P_PERSISTED_FACE_ID", value: persistedFaceId },
          { label: "P_FACE_INDEX", value: String(faceIndex) },
          { label: "P_FACE_ANGLE", value: getFaceAngle(faceIndex) },
          { label: "P_QUALITY_SCORE", value: "" },
          { label: "P_TOTAL_CHUNKS", value: String(chunks.length) },
          { label: "P_FILE_BLOB", value: chunks[i] },
          { label: "P_REG_LAT", value: coords.latitude.toString() },
          { label: "P_REG_LONG", value: coords.longitude.toString() }
        ]
      };

      const res = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      const outVal = data?.output?.OUT_PARAM_1;
      const outMsg = data?.output?.OUT_PARAM_2;

      if (!outVal || outVal.includes("ERROR")) {
        throw new Error(outVal);
      }

      if (outMsg) successMessage = outMsg;
    }

    setAlert({
      visible: true,
      title: "Success",
      message: successMessage || "Face Registered Successfully",
      type: "success"
    });

    // Reset UI
    setPreviewBase64(null);
    setImageUri(null);

  } catch (err) {
    showError(err.message);
  }
};


  const instructions = [
  "Look straight",
  "Turn left",
  "Turn right",
  "Look up",
  "Look down"
];

    return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
      {/* Step Indicator */}
             <View style={styles.stepIndicator}>
               <View style={styles.stepBadge}>
                            <Text style={styles.stepLabel}>STEP 2 OF 2</Text>
                          </View>
             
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

             <Text style={{textAlign:'center', marginBottom:10, fontWeight:'600'}}>
              {`Capture: ${instructions[faces.length] || "Done"}`}
            </Text>
     
              {/* Image Preview Area */}
             {/* <View style={styles.previewContainer}>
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
                   onPress={() => navigation.navigate("AzLivenessCapture")}
                 >
                   <MaterialCommunityIcons name="camera-plus" size={48} color="#cbd5e1" />
                   <Text style={styles.emptyText}>Tap to start liveness check</Text>
                 </Pressable>
               )}
             </View> */}

             <View style={styles.previewContainer}>
              {faces.length > 0 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {faces.map((face, index) => (
                    <View key={index} style={styles.multiImageWrapper}>
                      <Image source={{ uri: face.uri }} style={styles.multiImage} />

                      <Pressable
                        style={styles.removeBtn}
                        onPress={() => {
                          setFaces(prev => prev.filter((_, i) => i !== index));
                        }}
                      >
                        <Ionicons name="close" size={14} color="white" />
                      </Pressable>

                      <Text style={styles.faceIndex}>#{index + 1}</Text>
                    </View>
                  ))}
                </ScrollView>
              ) : (
                <Pressable 
                  style={styles.emptyPreview} 
                  onPress={() => navigation.navigate("AzLivenessCapture")}
                >
                  <MaterialCommunityIcons name="camera-plus" size={48} color="#cbd5e1" />
                  <Text style={styles.emptyText}>Tap to start capture</Text>
                </Pressable>
              )}
            </View>
      
       {/* {responseMessage && <Text style={styles.status}>{responseMessage}</Text>} */}

       {/* Actions */}
        <View style={styles.footer}>
         {faces.length === 0 ? (
            <Pressable 
              style={[styles.btn, styles.btnPrimary]} 
              onPress={() => navigation.navigate("AzLivenessCapture")}
            >
              <Ionicons name="camera" size={20} color="white" />
              <Text style={styles.btnText}>Capture Face ({faces.length}/5)</Text>
            </Pressable>
          ) : (
            <View style={styles.btnRow}>             
                <Pressable
                  style={[styles.btn, styles.btnOutline]} 
                  onPress={() => {
                    setPreviewBase64(null);
                    setDetectedToken(null);
                    setImageUri(null);
                    navigation.navigate("AzLivenessCapture");
                  }}
                  disabled={loading}
                >
              <Text style={styles.btnTextDark}>Capture Again</Text>
              </Pressable>

              {/* <Pressable 
                style={[styles.btn, styles.btnSuccess]}  
                onPress={async () => {
                    setLoading(true);
                    try {
                      // if (!previewBase64) {
                      //   throw new Error("No image captured");
                      // }

                      if (faces.length < 3) {
                        showError("Please capture at least 3 faces");
                        return;
                      }

                     // await registerAzureFace(previewBase64);

                      for (let i = 0; i < faces.length; i++) {
                        await registerAzureFace(faces[i].base64, i + 1);
                      }

                    } catch (e) {
                      showError(e.message);
                    } finally {
                      setLoading(false);
                    }
                  }}
                  disabled={loading}
              >
                <Text style={styles.btnText}>Submit Registration</Text>
              </Pressable> */}

              <Pressable 
                style={[styles.btn, styles.btnSuccess]}  
                onPress={handleSubmitAllFaces}
                disabled={loading}
              >
                <Text style={styles.btnText}>Submit Registration</Text>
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
  stepBadge: {
      backgroundColor: "#e0e7ff",
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
    },
  stepLabel: { fontSize: 12, fontWeight: "700", color: "#6366f1", letterSpacing: 1 },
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
  multiImageWrapper: {
  marginRight: 10,
  alignItems: "center"
},
multiImage: {
  width: 100,
  height: 140,
  borderRadius: 12
},
removeBtn: {
  position: "absolute",
  top: 5,
  right: 5,
  backgroundColor: "red",
  borderRadius: 10,
  padding: 3
},
faceIndex: {
  marginTop: 4,
  fontSize: 12,
  fontWeight: "600"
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
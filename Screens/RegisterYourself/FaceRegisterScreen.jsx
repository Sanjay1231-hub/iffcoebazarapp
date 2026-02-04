import React, { useState } from "react";
import { View, Text, Pressable, Image, ActivityIndicator, Alert, StyleSheet, ScrollView } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import * as ImageManipulator from 'expo-image-manipulator';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';

const FACE_API = {
  KEY: 'RFP1fxZYMmNlSirYrqjQa8Sq8qL467j_',
  SECRET: 'LALROJ5OHZZ06NmO5qUfLpZESlDy7kYP',
  DETECT_URL: 'https://api-us.faceplusplus.com/facepp/v3/detect',
  COMPARE_URL: 'https://api-us.faceplusplus.com/facepp/v3/compare',
};

const FACE_MATCH_SCORE = 80;

export default function FaceRegisterScreen({ route }) {
     const navigation = useNavigation();
  const { coords } = route.params; // 👈 location from step 1
  const [imageUri, setImageUri] = useState(null);
  const [loading, setLoading] = useState(false);
  const [prevEyeDistance, setPrevEyeDistance] = useState(null);
const [eyeAspectRatioChanged, setEyeAspectRatioChanged] = useState(false);
const [headAngleChanged, setHeadAngleChanged] = useState(false);
const [liveness, setLiveness] = useState(false);
const [livenessPassed, setLivenessPassed] = useState(false);
//const [instruction, setInstruction] = useState("Blink your eyes");
const [instruction, setInstruction] = useState("Position your face inside the box");


   const processImage = async (uri, isFrontCamera = true) => {
      if (!uri) return null;
      //console.log("Uri is ", uri);
  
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
      //console.log(result.uri);
  
      return result.uri;
    };
  
    const captureImage = async () => {
      const { granted } = await ImagePicker.requestCameraPermissionsAsync();
      if (!granted) return null;     
  
      const result = await ImagePicker.launchCameraAsync({ quality: 1, base64: false });
      if (result.canceled) return null;
  
      const fixedUri = await processImage(result.assets[0].uri);
    //   setImageUri(result.assets[0].uri);
    //   return result.assets[0].uri;
      setImageUri(fixedUri);
      return fixedUri;
    }; 

  

    /* ==================== FACE DETECTION ==================== */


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

    const detectFace = async (uri) => {
    try {

        const base64Image = await convertImageToBase64(uri);      
        if (!base64Image) {
          return;
        } 
      const formData = new FormData();
      formData.append("api_key", "RFP1fxZYMmNlSirYrqjQa8Sq8qL467j_"); // Replace with your actual API key
          formData.append("api_secret", "LALROJ5OHZZ06NmO5qUfLpZESlDy7kYP"); // Replace with your actual API secret
          formData.append("image_base64", base64Image);
          formData.append("return_landmark", "1");
          formData.append("return_attributes", "gender,age");     
      // formData.append('return_attributes', 'gender,age,quality');

      const res = await fetch(FACE_API.DETECT_URL, { method: 'POST', headers: { 'Content-Type': 'multipart/form-data' }, body: formData });
      const text = await res.text();
      const result = JSON.parse(text);

      if (!result.faces || result.faces.length === 0) throw new Error('No face detected');

      return result.faces[0].face_token;

    } catch (err) {
      throw err;
    }
  };
  

    // const detectFace = async (uri) => {
    //     try {

    //         const base64Image = await convertImageToBase64(uri);      
    //         if (!base64Image) {
    //         return;
    //         } 
    //         const formData = new FormData();
    //         formData.append("api_key", "RFP1fxZYMmNlSirYrqjQa8Sq8qL467j_"); // Replace with your actual API key
    //         formData.append("api_secret", "LALROJ5OHZZ06NmO5qUfLpZESlDy7kYP"); // Replace with your actual API secret
    //         formData.append("image_base64", base64Image);
    //         formData.append("return_landmark", "1");
    //         formData.append("return_attributes", "headpose");
            
        

    //         const res = await fetch(FACE_API.DETECT_URL, { method: 'POST', headers: { 'Content-Type': 'multipart/form-data' }, body: formData });
    //         const text = await res.text();
    //         const result = JSON.parse(text);

    //         if (!result.faces || result.faces.length === 0) throw new Error('No face detected');

    //         const face = result.faces[0];
    //         const landmarks = face.landmark;
    //         const headpose = face.attributes.headpose;
    //          Alert.alert("Detect Face Token is", face);

    //         // 👁 Eye movement check
    //         const leftEyeTop = landmarks.left_eye_upper_left_quarter;
    //         const leftEyeBottom = landmarks.left_eye_lower_left_quarter;
    //         const eyeDistance = Math.abs(leftEyeTop.y - leftEyeBottom.y);

    //         // if (prevEyeDistance && Math.abs(prevEyeDistance - eyeDistance) > 3) {
    //         // setEyeAspectRatioChanged(true); // blink detected
    //         // }
    //         // setPrevEyeDistance(eyeDistance);

    //         // // 🤖 Head movement check
    //         // if (Math.abs(headpose.yaw_angle) > 10) {
    //         // setHeadAngleChanged(true);
    //         // }

    //         // // ✅ Final Liveness Check
    //         // if (eyeAspectRatioChanged && headAngleChanged) {
    //         // setLiveness(true);
    //         // }

    //         // //return result.faces[0].face_token;
    //         // return {
    //         //     eyeDistance: Math.abs(eyeTop.y - eyeBottom.y),
    //         //     yaw: Math.abs(face.attributes.headpose.yaw_angle),
    //         //     faceToken: face.face_token
    //         // };
    //         Alert.alert("Face Token is", result.faces[0].face_token);
    //         setPrevEyeDistance(prev => {
    //             if (prev && Math.abs(prev - eyeDistance) > 3 && !eyeAspectRatioChanged) {
    //             setEyeAspectRatioChanged(true);
    //             setInstruction("Good! Now turn your head left or right ↔");
    //             }
    //             return eyeDistance;
    //             });


    //             if (Math.abs(headpose.yaw_angle) > 10 && !headAngleChanged) {
    //             setHeadAngleChanged(true);
    //             setInstruction("Great! Blink your eyes 👁");
    //             }


    //             if (!liveness && eyeAspectRatioChanged && headAngleChanged) {
    //             setLiveness(true);
    //             setInstruction("Liveness Verified ✅");
    //             }


    //             return face.face_token;

    //     } catch (err) {
    //     throw err;
    //     }
    // };

    // const startLivenessCheck = async () => {
    //     try {
    //         setLoading(true);
    //         setInstruction("Blink your eyes");

    //         const frame1Uri = await captureImage();
    //         const frame1 = await detectFace(frame1Uri);

    //         await new Promise(r => setTimeout(r, 1500));

    //         setInstruction("Turn your head left or right");

    //         const frame2Uri = await captureImage();
    //         const frame2 = await detectFace(frame2Uri);

    //         const blinkDetected = Math.abs(frame1.eyeDistance - frame2.eyeDistance) > 3;
    //         const headMoveDetected = frame2.yaw > 10;

    //         if (blinkDetected && headMoveDetected) {
    //         setLivenessPassed(true);
    //         Alert.alert("Success", "Liveness Verified ✅");
    //         } else {
    //         setLivenessPassed(false);
    //         throw new Error("Liveness failed. Blink and turn head.");
    //         }

    //     } catch (e) {
    //         Alert.alert("Liveness Error", e.message);
    //     } finally {
    //         setLoading(false);
    //     }
    //     };


    /* ================= REGISTER FACE TO DB ================= */


      const registerFace = async (faceToken, coords) => {
    try {    
        console.log("Token value is", faceToken);
        console.log("coords value", coords);

      const user = await AsyncStorage.getItem('username');    

      const payload = {
        token: "IEBL0001",
        apiId: "60",
        inApiParameters: [
          { label: 'P_EMPLOYEE_ID', value: String(user) },
          { label: 'P_FACE_TOKEN', value: faceToken },
          { label: 'P_TOTAL_CHUNKS', value: "" },
          { label: 'P_FILE_BLOB', value: "" },          
          { label: 'P_REG_LAT', value: coords.latitude.toString() },          
          { label: 'P_REG_LONG', value: coords.longitude.toString() },          
        ]
      };

    //console.log('payload is:', payload);

      const res = await fetch("https://ebazarapi.iffco.in/API", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "ReactNativeApp/1.0",
          "Accept": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const text = await res.text();

      let data;
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error("Invalid JSON from server");
      }

      // console.log("data posted:", data);

      if (!res.ok) {
        throw new Error("Server error while saving attendance location");
      }

      const outVal = data?.output?.OUT_PARAM_1?.toString().trim();
      // console.log("outVal posted:", outVal);

      if (!outVal) {
        throw new Error("Invalid response from server");
      }

      if (/ORA-\d+/i.test(outVal) || outVal.toUpperCase().includes("ERROR")) {
        throw new Error(outVal);
      }      
    } catch (err) {
      //console.error('savePunchIn error:', err);
      throw err;
    }
  }; 

  const handleRegisterFace = async () => {
    try {
      setLoading(true);   

      //👇 your detectFace() here
      const token = await detectFace(imageUri);
      // 👇 your API call
       await registerFace(token, coords);
      //Alert.alert("Success", "Face Registered Successfully");

    } catch (e) {
      Alert.alert("Error", e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>

        {/* <View style={styles.header}>
            <Pressable onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={28} color="#000" />
            </Pressable>
            <Text style={styles.headerTitle}>Back to Register Location</Text>
        </View> */}

        <Text style={styles.stepText}>Step 2: Register Your Face</Text>

        {/* <View style={styles.instructionsBox}>
            <Text style={styles.instructionsTitle}>Face Registration Guide</Text>

            <Text style={styles.instructionText}>📍 Position your face inside the box</Text>
            <Text style={styles.instructionText}>💡 Ensure good lighting</Text>
            <Text style={styles.instructionText}>😎 Remove cap, mask, sunglasses</Text>

            <View style={styles.divider} />

            <Text style={styles.instructionsSubtitle}>Liveness Check</Text>
            <Text style={styles.instructionText}>👁 Blink your eyes slowly</Text>
            <Text style={styles.instructionText}>↔ Turn your head left or right</Text>

            <View style={styles.divider} />

            <Text style={styles.warningText}>🚫 Do NOT use photo or video</Text>
            <Text style={styles.successText}>✔ Real face movement is required</Text>
        </View> */}
      

        <View style={styles.cameraBox}>
            {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.image} />
            ) : (
            <Text style={styles.placeholderText}>No image captured</Text>
            )}
        </View>

        <Pressable style={styles.btnPrimary} onPress={captureImage}>
            <Text style={styles.btnText}>Capture Face</Text>
        </Pressable>
        {/* <Pressable style={styles.btnPrimary} onPress={startLivenessCheck}>
        <Text style={styles.btnText}>Start Liveness Check</Text>
        </Pressable> */}
        {/* <Text style={{ marginTop: 10, color: "#0f172a" }}>{instruction}</Text> */}

        <Pressable style={styles.btnSecondary} onPress={handleRegisterFace}>
            <Text style={styles.btnText}>REGISTER FACE</Text>
        </Pressable>

        {loading && <ActivityIndicator style={styles.loader} size="large" color="#1d4ed8" />}
      
     </ScrollView>
   
  );
}
const styles = StyleSheet.create({
 container: {
  flexGrow: 1,            // important for ScrollView
  alignItems: "center",
  //justifyContent: "center",
  padding: 20,
  paddingBottom: 60,
},
  /* 🔹 HEADER */
  header: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "500",
    marginLeft: 15,
    color: "#0f172a",
  },

  /* 🔹 STEP TITLE */
  stepText: {
    fontSize: 20,
    color: "#475569",
    marginBottom: 15,
  },

  instructionsBox: {
    width: "95%",
    backgroundColor: "#ffffff",
    padding: 10,
    borderRadius: 15,
    marginVertical: 10,
    elevation: 2,
    },

    instructionsTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#1e293b",
    marginBottom: 8,
    },

    instructionsSubtitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#0f172a",
    marginTop: 8,
    marginBottom: 4,
    },

    instructionText: {
    fontSize: 13,
    color: "#475569",
    marginVertical: 2,
    },

    warningText: {
    fontSize: 13,
    color: "#dc2626",
    marginTop: 5,
    fontWeight: "600",
    },

    successText: {
    fontSize: 13,
    color: "#16a34a",
    marginTop: 3,
    fontWeight: "600",
    },

    divider: {
    height: 1,
    backgroundColor: "#e2e8f0",
    marginVertical: 8,
    },

  /* 🔹 CAMERA PREVIEW BOX */
  cameraBox: {
    width: 220,
    height: 220,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "#e2e8f0",
    backgroundColor: "#ffffff",
    justifyContent: "center",
    alignItems: "center",
    marginVertical: 15,
    elevation: 3,
  },

  image: {
    width: "100%",
    height: "100%",
    borderRadius: 20,
  },

  placeholderText: {
    color: "#94a3b8",
    marginTop: 10,
  },

  /* 🔹 BUTTONS */
  btnPrimary: {
    width: "85%",
    backgroundColor: "#1d4ed8",
    paddingVertical: 14,
    borderRadius: 30,
    alignItems: "center",
    marginTop: 15,
    elevation: 3,
  },

  btnSecondary: {
    width: "85%",
    backgroundColor: "#0f172a",
    paddingVertical: 14,
    borderRadius: 30,
    alignItems: "center",
    marginTop: 10,
    elevation: 3,
  },

  btnText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 15,
  },

  /* 🔹 LOADER */
  loader: {
    marginTop: 20,
  },
  liveInstructionBox: {
  width: "90%",
  padding: 12,
  borderRadius: 12,
  backgroundColor: "#1d4ed8",
  marginVertical: 8,
  alignItems: "center",
},

liveInstructionText: {
  color: "#fff",
  fontSize: 15,
  fontWeight: "600",
},
});
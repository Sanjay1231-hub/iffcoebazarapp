// import React, { useEffect, useState } from 'react';
// import {
//   StyleSheet,
//   Text,
//   View,
//   Pressable,
//   Image,
//   Alert,
//   ActivityIndicator,
//   ScrollView,
// } from 'react-native';

// import * as Location from 'expo-location';
// import * as ImageManipulator from 'expo-image-manipulator';
// import * as ImagePicker from 'expo-image-picker';
// //import * as FileSystem from 'expo-file-system/legacy';
// //import * as FileSystem from 'expo-file-system';

// import AsyncStorage from '@react-native-async-storage/async-storage';
// import AlertWithIcon from '../Component/AlertWithIcon';
// import { Ionicons } from '@expo/vector-icons';


// /* ===================== CONSTANTS ===================== */

// const FACE_API = {
//   KEY: 'RFP1fxZYMmNlSirYrqjQa8Sq8qL467j_',
//   SECRET: 'LALROJ5OHZZ06NmO5qUfLpZESlDy7kYP',
//   DETECT_URL: 'https://api-us.faceplusplus.com/facepp/v3/detect',
//   COMPARE_URL: 'https://api-us.faceplusplus.com/facepp/v3/compare',
// };

// const FACE_MATCH_SCORE = 80;

// /* ===================== COMPONENT ===================== */

// export default function PunchInOutLocation() {
//   /* ---------- STATE ---------- */
//   const [username, setUsername] = useState('');
//   const [currentTime, setCurrentTime] = useState(new Date());
//   const [location, setLocation] = useState(null);
//   const [allowedRadius, setAllowedRadius] = useState(50);
//   const [distance, setDistance] = useState(0);
//   const [isHovered, setIsHovered] = useState(false);
//   const [isOutHovered, setOutIsHovered] = useState(false);
//   const [imageUri, setImageUri] = useState(null);
//   const [faceDetected, setFaceDetected] = useState(null);
//   //const [faceDetected, setFaceDetected] = useState([]); // MUST be empty array
//   const [responseMessage, setResponseMessage] = useState('');
//   const [loading, setLoading] = useState(false);
//   const [status, setStatus] = useState('');
//   const [masterLocation, setMasterLocation] = useState([]);



//   const [alert, setAlert] = useState({
//     visible: false,
//     title: '',
//     message: '',
//     type: '',
//   });

//   /* ---------- INIT ---------- */
//   useEffect(() => {
//     loadUser();
//   }, []);

//   useEffect(() => {
//     const init = async () => {
//       const storedTime = await AsyncStorage.getItem('serverTime');
//       if (storedTime) {
//         const serverDate = new Date(storedTime);
//         setCurrentTime(serverDate);
//       }
//     };
//     init();

//     const timer = setInterval(() => {
//       setCurrentTime(prev => new Date(prev.getTime() + 1000));
//     }, 1000);

//     return () => clearInterval(timer);
//   }, []);

//   const formatDate = (date) => {
//     if (!date) return '';
//     // Example: Jan 23, 2026
//     return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
//   };


//   const loadUser = async () => {
//     const user = await AsyncStorage.getItem('empname');
//     setUsername(user || 'User');
//   };

//   const formatTime12Hour = (date) => {
//     if (!date) return '';
//     return date.toLocaleTimeString('en-US', { hour12: true });
//   };

//   /* ===================== MAIN FLOW ===================== */



//   const handlePunch = async (type) => {
//     try {
//       setLoading(true);
//       setStatus('📍 Fetching location...');

//       const loc = await getAccurateLocation();
//       //if (!loc) return;
//       if (!loc) throw new Error("Location not available");
//       //console.log("Get Accurate Location Is", loc);

//       const livedistance = getDistanceInMeters(
//         masterLocation.latitude,
//         masterLocation.longitude,
//         loc.latitude,
//         loc.longitude
//       );

//       if (livedistance > allowedRadius) {
//         setAlert({
//           visible: true,
//           title: 'Outside Office Area',
//           message: `You are ${livedistance.toFixed(2)} meters away. Punch not allowed.`,
//           type: 'warning',
//         });
//         return;
//       }

//       // ✅ Continue punch flow
//       setStatus('📷 Capturing image...');
//       const uri = await captureImage();
//       if (!uri) return;
//       setImageUri(uri);

//       setStatus('👤 Detecting face...');

//       const detectedFace = await detectCapturedImage(uri);
//       const detectedToken  = await detectCapturedImage(uri);  

//       setStatus('Comparing face...');     
      
//       // 🔵 FACE COMPARE
//       setStatus('🧠 Verifying face...');
//       await compareOrRegisterFace(detectedToken);
//       //await compareOrRegisterFace(detectedFace);

//       setStatus('💾 Saving attendance...');

//       await savePunchIn(type, loc);

//       setAlert({
//         visible: true,
//         title: 'Success',
//         message: `Punch ${type === 'IN' ? 'In' : 'Out'} completed successfully!`,
//         type: 'success',
//       });

//       setStatus('✅ Completed');    
//       setStatus('');
//       setFaceDetected([]);
//       setImageUri(null);

//     } catch (err) {
//       setAlert({ visible: true, title: 'Error', message: err.message, type: 'error' });
//       setStatus('');
//     } finally {
//       setLoading(false);
//     }

   
    
//   };


//   /* ===================== LOCATION ===================== */

//   const getAccurateLocation = async (retries = 3) => {
//     for (let i = 0; i < retries; i++) {
//       const loc = await getCurrentLocation();
//       if (loc) return loc;
//       await new Promise(r => setTimeout(r, 2000));
//     }

//     setAlert({
//       visible: true,
//       title: 'Location Error',
//       message: 'Unable to get accurate GPS. Please enable GPS and try again.',
//       type: 'error',
//     });
//     return null;
//   };


  // const fetchMasterLocation = async () => {
  //   try {
  //     const loggedUser = await AsyncStorage.getItem('username');

  //     if (!loggedUser) {
  //       Alert.alert('Error', 'Username not found in storage');
  //       return;
  //     }

  //     const postData = {
  //       token: "IEBL0001",
  //       apiId: "59",
  //       inApiParameters: [
  //         { label: "P_EMPLOYEE_ID", value: loggedUser }
  //       ]
  //     };

  //     const response = await fetch('https://ebazarapi.iffco.in/API', {
  //       method: 'POST',
  //       headers: {
  //         'Content-Type': 'application/json',
  //         'User-Agent': 'ReactNativeApp/1.0',
  //         'Accept': 'application/json',
  //       },
  //       body: JSON.stringify(postData),
  //     });

  //     if (!response.ok) {
  //       throw new Error(`Server error: ${response.status}`);
  //     }

  //     const data = await response.json(); // JSON is valid from API
  //     const output = data?.output?.[0];

  //     //console.log("Master Face Details", output);

  //     if (!output) {
  //       Alert.alert('Error', 'No office location found');
  //       return;
  //     }

  //     setMasterLocation({
  //       latitude: parseFloat(output.LATITUDE) || 0,
  //       longitude: parseFloat(output.LONGITUDE) || 0,
  //       allowedRadius: parseFloat(output.DIST_MTRS) || 50,
  //       faceRegistered: output.FACE_DATA_FLAG === "Y",
  //       faceToken: output.FACE_TOKEN || null,
  //       storeName: output.STORE_NAME,
  //     });

  //   } catch (err) {
  //     console.log('Error fetching master location:', err);
  //     Alert.alert('Error', 'Unable to fetch office location');
  //   }
  // };

  // const getCurrentLocation = async () => {
  //   const { status } = await Location.requestForegroundPermissionsAsync();
  //   if (status !== 'granted') {
  //     Alert.alert('Permission Required', 'Location access required');
  //     return null;
  //   }

  //   const location = await Location.getCurrentPositionAsync({
  //     accuracy: Location.Accuracy.BestForNavigation, // 🔥 highest
  //     timeInterval: 1000,
  //     distanceInterval: 0,
  //   });

  //   const currentLoc = {
  //     latitude: location.coords.latitude,
  //     longitude: location.coords.longitude,
  //     mocked: location.mocked,
  //   };

  //   // const currentLoc = {
  //   //   latitude: 28.526936,
  //   //   longitude: 77.219565,
  //   //   mocked: location.mocked,
  //   // };

  //   // 🔒 Fake GPS detection (Android only)
  //   if (location.mocked) {
  //     setAlert({
  //       visible: true,
  //       title: 'Fake GPS Detected',
  //       message: 'Please disable mock location and try again.',
  //       type: 'warning',
  //     });
  //     return null;
  //   }
  //   setLocation(currentLoc);

  //   // Calculate distance if master location is available
  //   if (masterLocation.latitude && masterLocation.longitude) {
  //     const dist = getDistanceInMeters(
  //       masterLocation.latitude,
  //       masterLocation.longitude,
  //       currentLoc.latitude,
  //       currentLoc.longitude
  //     );
  //     // console.log("Get distance is", dist);
  //     setDistance(dist);
  //   }
  //   setAllowedRadius(masterLocation.allowedRadius);

  //   const { latitude, longitude, accuracy } = location.coords;

  //   //console.log('GPS accuracy:', accuracy);

  //   // ❌ Reject poor GPS
  //   if (accuracy > 50) {
  //     setAlert({
  //       visible: true,
  //       title: 'Low GPS Accuracy',
  //       message: `Location accuracy is ${Math.round(accuracy)}m. Please move outdoors.`,
  //       type: 'warning',
  //     });
  //     return null;
  //   }

  //   return {
  //     latitude,
  //     longitude,
  //     accuracy,
  //   };
  // };

  // useEffect(() => {
  //   const init = async () => {
  //     await fetchMasterLocation(); // fetch office location first
  //     await getAccurateLocation();  // then get user location
  //   };
  //   init();
  // }, []);


  // const getDistanceInMeters = (lat1, lon1, lat2, lon2) => {

  //   const R = 6371000;
  //   const toRad = v => (v * Math.PI) / 180;

  //   const dLat = toRad(lat2 - lat1);
  //   const dLon = toRad(lon2 - lon1);

  //   const a =
  //     Math.sin(dLat / 2) ** 2 +
  //     Math.cos(toRad(lat1)) *
  //     Math.cos(toRad(lat2)) *
  //     Math.sin(dLon / 2) ** 2;

  //   return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  // };



//   /* ===================== IMAGE ===================== */

//   const processImage = async (uri, isFrontCamera = true) => {
//     const result = await ImageManipulator.manipulateAsync(
//       uri,
//       [
//         { resize: { width: 600 } },
//         { rotate: 0 },
//         ...(isFrontCamera
//           ? [{ flip: ImageManipulator.FlipType.Horizontal }]
//           : []),
//       ],
//       {
//         compress: 0.6,
//         format: ImageManipulator.SaveFormat.JPEG,
//       }
//     );

//     return result.uri;
//   };

//   const captureImage = async () => {
//     const { granted } = await ImagePicker.requestCameraPermissionsAsync();
//     if (!granted) return null;

//     const result = await ImagePicker.launchCameraAsync({
//       quality: 1,
//       base64: false,
//       exif: false,
//     });

//     if (result.canceled) return null;

//     const fixedUri = await processImage(result.assets[0].uri, true);
//     return fixedUri;
//   };


//   /* ===================== FACE ===================== */

//     const getImageSizeUnder2MB = async (uri) => {
//       if (!uri) return false;

//       try {
//         const info = await FileSystem.getInfoAsync(uri, { size: true });
        

//         if (!info.exists || typeof info.size !== 'number') {
//           return false;
//         }

//         const sizeInMB = info.size / (1024 * 1024);
//         return sizeInMB < 2;
//       } catch {
//         return false;
//       }
//     };

//         const convertImageToBase64 = async (imageUri) => {
//           try {
//             return await FileSystem.readAsStringAsync(imageUri, {
//               encoding: FileSystem.EncodingType.Base64,
//             });
//           } catch (error) {
//             //console.error("Error converting image to base64:", error);
//             return null;
//           }
//         };


//           const detectCapturedImage = async (uri) => {
//     try {
//       let uploadUri = uri.startsWith('file://') ? uri : 'file://' + uri;
//       const formData = new FormData();
//       formData.append('api_key', FACE_API.KEY);
//       formData.append('api_secret', FACE_API.SECRET);
//       formData.append('image_file', { uri: uploadUri, name: 'face.jpg', type: 'image/jpeg' });
//       formData.append('return_landmark', '1');
//       formData.append('return_attributes', 'gender,age,quality');

//       const res = await fetch(FACE_API.DETECT_URL, { method: 'POST', headers: { 'Content-Type': 'multipart/form-data' }, body: formData });
//       const text = await res.text();
//       const result = JSON.parse(text);

//       if (!result.faces || result.faces.length === 0) throw new Error('No face detected');

//       setFaceDetected(result.faces);
//       return result.faces[0].face_token;

//     } catch (err) {
//       setResponseMessage(err.message);
//       throw err;
//     }
//   };

//   // const detectCapturedImage = async (imageUri) => {
//   //     setResponseMessage(null);
//   //       //console.log("detected Image URI:", imageUri);

//   //       // const isValidSize = await getImageSizeUnder2MB(imageUri);
        
//   //       // if (!isValidSize) {
//   //       //   //console.log("Image too large. Please choose a smaller file.");
//   //       //   return;
//   //       // }
      
//   //       //console.log("Image is less than 2MB, proceeding...");
      
//   //       const base64Image = await convertImageToBase64(imageUri);
      
//   //       if (!base64Image) {
//   //         return;
//   //       }
      
//   //       try {
//   //         const formData = new FormData();
//   //         formData.append("api_key", "RFP1fxZYMmNlSirYrqjQa8Sq8qL467j_"); // Replace with your actual API key
//   //         formData.append("api_secret", "LALROJ5OHZZ06NmO5qUfLpZESlDy7kYP"); // Replace with your actual API secret
//   //         formData.append("image_base64", base64Image);
//   //         formData.append("return_landmark", "1");
//   //         formData.append("return_attributes", "gender,age");
      
//   //         // Send the POST request to the API endpoint
//   //         const response = await fetch('https://api-us.faceplusplus.com/facepp/v3/detect', {
//   //           method: 'POST',
//   //           body: formData,
//   //         });
      
//   //         const responseText = await response.text(); // Get the raw response as text
//   //         const contentType = response.headers.get('Content-Type');
      
//   //         if (!response.ok) {
//   //           throw new Error(`HTTP error! Status: ${response.status}`);
//   //         }
      
//   //         if (contentType && contentType.includes('application/json')) {
//   //           const result = JSON.parse(responseText); // Parse the JSON if content is JSON
//   //           //console.log('Upload face API result 2:', result);
      
//   //           if (result.face_num === 0) {
//   //             setResponseMessage('No faces detected......');
//   //           } else {
//   //             // Extract face data (tokens, rectangle, attributes, landmarks)
//   //             const faces = result.faces;
//   //             const faceData = faces.map((face) => ({
//   //               face_token: face.face_token,
//   //               face_rectangle: face.face_rectangle,
//   //               attributes: face.attributes,
//   //               landmarks: face.landmark,
//   //             }));
      
//   //             setFaceDetected(faceData);              
//   //             setResponseMessage('Second Faces detected successfully!');
//   //             //await compareFaces();
//   //              return result.faces[0].face_token;
//   //           }
//   //         } else {
//   //           throw new Error('Response is not JSON format');
//   //         }
//   //       } catch (error) {
//   //         setResponseMessage(`Request failed: ${error.message}`);
//   //         //console.error('Error:', error);
//   //       } finally {
//   //         //setLoading(false);
//   //       }
//   // };

//   const compareOrRegisterFace = async (detectedFace) => {
//     try {
//       console.log("🧪 FACE COMPARE START");

//       /* ================= MASTER TOKEN ================= */

//       if (!masterLocation?.faceToken) {
//         throw new Error('Master face not registered');
//       }

//       const masterFaceToken = masterLocation.faceToken;   // ✅ correct

//       /* ================= DETECTED TOKEN ================= */

//       if (!detectedFace || detectedFace.length === 0) {
//         throw new Error('No detected face');
//       }

//       const detectedToken = detectedFace[0].face_token;   // ✅ correct

//       /* ================= COMPARE API ================= */

//       const formData = new FormData();
//       formData.append('api_key', FACE_API.KEY);
//       formData.append('api_secret', FACE_API.SECRET);
//       formData.append('face_token1', masterFaceToken);
//       formData.append('face_token2', detectedToken);

//       const res = await fetch(FACE_API.COMPARE_URL, {
//         method: 'POST',
//         body: formData,
//       });

//       const result = await res.json();

//       console.log("Face compare result:", result);

//       if (!result?.confidence) {
//         throw new Error('Face compare failed');
//       }

//       /* ================= SCORE CHECK ================= */

//       if (result.confidence < FACE_MATCH_SCORE) {
//         throw new Error(`Face mismatch (score: ${result.confidence})`);
//       }

//       return {
//         matched: true,
//         confidence: result.confidence,
//       };

//     } catch (error) {
//       throw error;
//     }
//   };

//   /* ===================== ATTENDANCE ===================== */



//   const resetPunchState = () => {
//     setImageUri(null);
//     setStatus('');
//     setResponseMessage('');
//     setLoading(false);
//     // DO NOT reset location — it’s captured at page load
//   };


//   /* ===================== UI ===================== */


import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  ActivityIndicator,
  Alert
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Location from 'expo-location';
//import * as FileSystem from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import AlertWithIcon from '../Component/AlertWithIcon';

const FACE_API = {
  KEY: 'RFP1fxZYMmNlSirYrqjQa8Sq8qL467j_',
  SECRET: 'LALROJ5OHZZ06NmO5qUfLpZESlDy7kYP',
  DETECT_URL: 'https://api-us.faceplusplus.com/facepp/v3/detect',
  COMPARE_URL: 'https://api-us.faceplusplus.com/facepp/v3/compare',
};

const FACE_MATCH_SCORE = 80;

export default function PunchInOutLocation() {
  const [username, setUsername] = useState('');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [location, setLocation] = useState(null);
  const [distance, setDistance] = useState(0);
  const [allowedRadius, setAllowedRadius] = useState(50);
  const [masterLocation, setMasterLocation] = useState({});
  const [imageUri, setImageUri] = useState(null);
  const [faceDetected, setFaceDetected] = useState([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [responseMessage, setResponseMessage] = useState('');
  const [alert, setAlert] = useState({ visible: false, title: '', message: '', type: '' });

  /* ==================== INIT ==================== */
  useEffect(() => {
    loadUser();
    fetchMasterLocation();
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadUser = async () => {
    const user = await AsyncStorage.getItem('empname');
    setUsername(user || 'User');
  };

  /* ==================== LOCATION ==================== */
  const getCurrentLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.BestForNavigation });
    setLocation({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
    return loc.coords;
  };

  const getDistanceInMeters = (lat1, lon1, lat2, lon2) => {
    const R = 6371000;
    const toRad = (v) => (v * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const fetchMasterLocation = async () => {
    try {
      const loggedUser = await AsyncStorage.getItem('username');
      if (!loggedUser) throw new Error('Username not found');

      const postData = {
        token: 'IEBL0001',
        apiId: '59',
        inApiParameters: [{ label: 'P_EMPLOYEE_ID', value: loggedUser }]
      };

      const res = await fetch('https://ebazarapi.iffco.in/API', {
        method: 'POST',
         headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'ReactNativeApp/1.0',
          'Accept': 'application/json',
        },
        body: JSON.stringify(postData)
      });

      const data = await res.json();
      const output = data?.output?.[0];

      if (!output) throw new Error('No office location found');

      setMasterLocation({
        latitude: parseFloat(output.LATITUDE),
        longitude: parseFloat(output.LONGITUDE),
        allowedRadius: parseFloat(output.DIST_MTRS) || 50,
        faceRegistered: output.FACE_DATA_FLAG === 'Y',
        faceToken: output.FACE_TOKEN || null,
        storeName: output.STORE_NAME
      });

    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  /* ==================== IMAGE ==================== */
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

   const handleImagePicker = async () => {
        try {
          // 1️⃣ Request camera permission
          const { granted } = await ImagePicker.requestCameraPermissionsAsync();
          if (!granted) {
            setAlert({
              visible: true,
              title: 'Permission Required',
              message: 'Camera access is required to capture image',
              type: 'warning',
            });
            return;
          }
  
          // 2️⃣ Launch camera
          const result = await ImagePicker.launchCameraAsync({
            //allowsEditing: true,
            quality: 0.6,     // reduces file size
            base64: false,    // base64 only if really required
          });
  
          if (result.canceled || !result.assets?.length) {
            return;
          }
  
          const imageUri = result.assets[0].uri;
  
          // 3️⃣ Save & process image
          setImageUri(imageUri);

          return imageUri;
  
        } catch (error) {
          Alert.alert('Camera Error', 'Unable to capture image');
        }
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
  const detectFace = async (imageUri) => {
    //setLoading(true);
        setResponseMessage(null); 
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
      
            if (result.face_num === 0) {
              setResponseMessage('No faces detected.');
            } else {
              // Extract face data (tokens, rectangle, attributes, landmarks)
              const faces = result.faces;
              const faceData = faces.map((face) => ({
                face_token: face.face_token,
                face_rectangle: face.face_rectangle,
                attributes: face.attributes,
                landmarks: face.landmark,
              }));
      
               setFaceDetected(result.faces);
                return result.faces[0].face_token;
            }
          } else {
            throw new Error('Response is not JSON format');
          }
        } catch (error) {
          setResponseMessage(`Request failed: ${error.message}`);
          //console.error('Error:', error);
        } finally {
          //setLoading(false);
        }
  };

  const compareFace = async (detectedToken) => {
    if (!masterLocation.faceToken) throw new Error('Master face not registered');
    const formData = new FormData();
    formData.append('api_key', FACE_API.KEY);
    formData.append('api_secret', FACE_API.SECRET);
    formData.append('face_token1', masterLocation.faceToken);
    formData.append('face_token2', detectedToken);

    const res = await fetch(FACE_API.COMPARE_URL, { method: 'POST', body: formData });
    const result = await res.json();

    if (!result.confidence || result.confidence < FACE_MATCH_SCORE) throw new Error(`Face mismatch (score: ${result.confidence || 0})`);
    return true;
  };

  /* ==================== ATTENDANCE ==================== */

    const saveAttendance = async (punchType, currentLoc) => {
    try {
      const distance = getDistanceInMeters(masterLocation.latitude, masterLocation.longitude, currentLoc.latitude, currentLoc.longitude);
      if (distance > allowedRadius) {
        throw new Error(`You are ${distance.toFixed(2)}m away from office. Punch not allowed.`);
      }

      const user = await AsyncStorage.getItem('username');
      const office = await AsyncStorage.getItem('officeCode');
      const safeDistance = Number(distance || 0).toFixed(2);

      const payload = {
        token: "IEBL0001",
        apiId: "61",
        inApiParameters: [
          { label: 'P_EMPLOYEE_ID', value: String(user) },
          { label: 'P_STORE_ID', value: String(office) },
          { label: 'P_PUNCH_TYPE', value: String(punchType) },
          { label: 'P_LATITUDE', value: currentLoc.latitude.toString() },
          { label: 'P_LONGITUDE', value: currentLoc.longitude.toString() },
          { label: 'P_DISTANCE_MTR', value: safeDistance.toString() },
        ]
      };

      // console.log('payload is:', payload);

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

      // ✅ Return success with distance
      return {
        matched: true,
        distance
      };
    } catch (err) {
      //console.error('savePunchIn error:', err);
      throw err;
    }
  };
 

  /* ==================== PUNCH HANDLER ==================== */
  const handlePunch = async (type) => {
    try {
      setLoading(true);
      setStatus('Fetching location...');
      const coords = await getCurrentLocation();
      if (!coords) throw new Error('Unable to get location');

      setStatus('Capturing image...');
      const uri = await captureImage();
      //const uri = await handleImagePicker();
      
      
      if (!uri) throw new Error('Image capture failed');

      setStatus('Detecting face...');
      const detectedToken = await detectFace(uri);

      setStatus('Comparing face...');
      await compareFace(detectedToken);

      setStatus('Saving attendance...');
      await saveAttendance(type, coords);

      setAlert({ visible: true, title: 'Success', message: `Punch ${type} completed!`, type: 'success' });
      setStatus('');
      setFaceDetected([]);
      setImageUri(null);

    } catch (err) {
      setAlert({ visible: true, title: 'Error', message: err.message, type: 'error' });
      setStatus('');
    } finally {
      setLoading(false);
    }
  };

  /* ==================== UI ==================== */
  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.user}>{username}</Text>
        <Text style={styles.time}>{currentTime.toLocaleTimeString()}</Text>
        <Text>{currentTime.toDateString()}</Text>
      </View>

      <View style={styles.card}>
        <Text>Latitude: {location?.latitude || '--'}</Text>
        <Text>Longitude: {location?.longitude || '--'}</Text>
        <Text>Distance: {distance.toFixed(2) || '--'}</Text>
        <Text>Allowed radius: {allowedRadius} m</Text>
      </View>

      <View style={styles.card}>
        {imageUri ? <Image source={{ uri: imageUri }} style={styles.image} /> : <Text>No image captured</Text>}
      </View>

      {loading && <ActivityIndicator size="large" />}
      {status && <Text style={styles.status}>{status}</Text>}
      {responseMessage && <Text style={styles.status}>{responseMessage}</Text>}

      <View style={styles.modalActions}>
        <Pressable style={styles.button} onPress={() => handlePunch('IN')}>
          <Ionicons name="log-in-outline" size={24} color="#fff" />
          <Text style={styles.buttonText}>PUNCH IN</Text>
        </Pressable>

        <Pressable style={styles.button2} onPress={() => handlePunch('OUT')}>
          <Ionicons name="log-out-outline" size={24} color="#fff" />
          <Text style={styles.buttonText}>PUNCH OUT</Text>
        </Pressable>
      </View>

      <AlertWithIcon
        visible={alert.visible}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => setAlert({ ...alert, visible: false })}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 12, backgroundColor: '#f5f5f5' },
  header: { marginBottom: 10, backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center', padding: 12 },
  user: { fontSize: 16, fontWeight: '600', marginBottom: 6, color: '#0466f8' },
  time: { fontSize: 28, fontWeight: '600', color: '#666' },
  card: { backgroundColor: '#fff', padding: 12, marginBottom: 10, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  image: { width: 160, height: 200, borderRadius: 6 },
  status: { marginTop: 10, textAlign: 'center', fontWeight: '500' },
  modalActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, gap: 8 },
  button: { flex: 1, backgroundColor: '#ffaf1bff', padding: 12, borderRadius: 30, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, elevation: 5 },
  button2: { flex: 1, backgroundColor: '#068b7a', padding: 12, borderRadius: 30, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, elevation: 5 },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 16 },
});


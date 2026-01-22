import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, Pressable, Image, Alert, TouchableOpacity, ActivityIndicator, ScrollView } from 'react-native';
import * as Location from 'expo-location';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons'; 
import AlertWithIcon from '../Component/AlertWithIcon';

const FACE_API = {
  key: 'RFP1fxZYMmNlSirYrqjQa8Sq8qL467j_',
  secret: 'LALROJ5OHZZ06NmO5qUfLpZESlDy7kYP',
  detect: 'https://api-us.faceplusplus.com/facepp/v3/detect',
  compare: 'https://api-us.faceplusplus.com/facepp/v3/compare',
};

const MAX_FILE_SIZE = 2 * 1024 * 1024;

const API_BASE_URL = process.env.API_URL || 'https://ebazarapi.iffco.in/API';

const TrackLocation = () => {
    const [location, setLocation] = useState(null);  
    const [locationDistance, setLocationDistance] = useState(null);  
    const [errorMsg, setErrorMsg] = useState(null);
    const [locationsList, setLocationsList] = useState([]);
    const [isHovered, setIsHovered] = useState(false);
    const [isOutHovered, setOutIsHovered] = useState(false);
    const [imageBase64, setImageBase64] = useState(null);
    const [isImgHovered, setIsImgHovered] = useState(false);
    const [imageUri, setImageUri] = useState(null); // State to hold image URI
    const [resizedImageUri, setResizedImageUri] = useState(null); // State to hold image URI
    const [imageUrl, setImageUrl] = useState(null); // To store image URL (base64 string)
    const [isProcessing, setIsProcessing] = useState(false);
    const [loading, setLoading] = useState(false);
    const [loadingImg, setLoadingImg] = useState(true);
    const [responseMessage, setResponseMessage] = useState(null);
    const [faceData, setFaceData] = useState(null);
    const [faceDetectedData, setFaceDetectedData] = useState(null);
    const [error, setError] = useState(null);
    const MAX_FILE_SIZE = 2 * 1024 * 1024; // MAX FILE SIZE is 2 MB    
    const [alert, setAlert] = useState({ visible: false, title: "", message: "", type: "" });

    

   useEffect(() => {
      fetchEmployeeImage();
    }, []);

    const fetchEmployeeImage = async () => {
      try {   
        const loggedInUser = await AsyncStorage.getItem('username'); // ✔ confirm key
        if (!loggedInUser) {
          Alert.alert('Error', 'No user found. Login again');
          return;
        }

        const postData = {
          token: 'IEBL0001',
          apiId: '4',
          inApiParameters: [
            { label: 'P_PERSONAL_NO', value: loggedInUser },
          ],
        };

        const response = await fetch(API_BASE_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(postData),
        });

        const result = await response.json();
        const photo = result?.output?.[0];

        if (photo?.EMP_PHOTO) {
          //console.log(`EMP_PHOTO`, photo?.EMP_PHOTO);
          setImageUrl(photo.EMP_PHOTO);
          uploadImage(photo.EMP_PHOTO);
        } else {
          setImageUrl(null);
        }
      } catch (err) {
        Alert.alert('Fetch Error', err.message);
      } 
    };
  

    const getLocation = async (buttonId) => {
      setErrorMsg(null); // Clear any previous error messages
      //console.log(`Button ${buttonId} pressed`);
  
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
            setErrorMsg('Permission to access location was denied');
            return;
        }
    
        let { coords } = await Location.getCurrentPositionAsync({});
        const newLocation = {
            latitude: coords.latitude,
            longitude: coords.longitude,
        };
        
        await saveLocation(newLocation, buttonId); // Pass buttonId directly
        setLocationsList((prevList) => [...prevList, newLocation]);
        setLocation(newLocation);
      } catch (error) {
        setErrorMsg('Error retrieving location: ' + error.message);
      }
    };
 
    const saveLocation = async (newLocation, buttonId) => {        
      if (!newLocation) {
        Alert.alert('Validation Error', 'Punched location not captured.');
        return;
      }
       
      const loggedUser = await AsyncStorage.getItem('username');
      const loggedFscCD = await AsyncStorage.getItem('officeCode');
      if (!loggedUser) {
        Alert.alert('Error', 'No user found');
        //setLoading(false); // End loading
        return;
      }
      const lat = newLocation.latitude;
      const long = newLocation.longitude;
      const latString = lat.toString();
      const longString = long.toString();
  
      const postData = {
        token: '8548528525568856',
        apiId: '6062',
        inApiParameters: [
          { label: 'P_LAT2', value: latString },
          { label: 'P_LON2', value: longString },
          { label: 'P_FLAG', value: buttonId },
          { label: 'P_PERSONAL_NO', value: loggedUser },
          { label: 'P_FSC_CD', value: loggedFscCD },
        ],
      };
      //console.log("Punched postData", postData);     
  
      try {
          
          const response = await fetch('https://ebazarapi.iffco.in/API', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(postData),
          });
        
              // Check if the response is ok and parse the JSON
          if (!response.ok) {
              const errorData = await response.json();
              throw new Error(`HTTP error! Status: ${response.status}. Message: ${errorData.message}`);
          }
          // Parse the response as JSON
          const responseData = await response.json();

           const text = await response.text();
      const result = JSON.parse(text);

      const out = result.output?.OUT_PARAM_1;
      if (out) {
        const outVal = out.toString().trim();
        const isError = /ORA-\d+/i.test(outVal) || outVal.toUpperCase().includes('ERROR');

        setAlert({
          visible: true,
          title: isError ? 'Warning' : 'Success',
          message: outVal,
          type: isError ? 'warning' : 'success',
        });
          setLocationDistance(responseData.distance);
          //Alert.alert('Punched postData', JSON.stringify(postData));
          await AsyncStorage.setItem('locations', JSON.stringify([...locationsList, newLocation]));
       
      } else throw new Error('Unexpected server response');
          //console.log("Punched response Data is:", responseData.Msg);    
          setLocationDistance(result.output.distance);
          await AsyncStorage.setItem('locations', JSON.stringify([...locationsList, newLocation]));
      } catch (error) {
          setErrorMsg('Error saving location: ' + error.message);
          //console.error(error); // Log the error for debugging
        Alert.alert('Error', error.message || 'An error occurred while Punching.');
      } 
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
        detectCapturedImage(imageUri);

      } catch (error) {
        Alert.alert('Camera Error', 'Unable to capture image');
      }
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

    const uploadImage = async (base64Image) => {     
        setResponseMessage(null);      
        try {
          const formData = new FormData();
          formData.append('api_key', 'RFP1fxZYMmNlSirYrqjQa8Sq8qL467j_'); // Replace with your actual API key
          formData.append('api_secret', 'LALROJ5OHZZ06NmO5qUfLpZESlDy7kYP'); // Replace with your actual API secret

      
          // Append the base64 string directly to the FormData
          formData.append('image_base64', base64Image);  // Key 'image_base64' as per Face++ documentation
      
          // Optionally, you can specify other parameters like return_landmark, return_attributes
           formData.append('return_landmark', '1');
           formData.append('return_attributes', 'gender,age');
      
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
            //console.log('Upload face API result:', result);
      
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
      
              setFaceData(faceData);
              setResponseMessage('Fetched Face detected successfully!');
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

    const getImageSizeUnder2MB = async (uri) => {
      if (!uri) return false;

      try {
        const info = await FileSystem.getInfoAsync(uri, { size: true });
        

        if (!info.exists || typeof info.size !== 'number') {
          return false;
        }

        const sizeInMB = info.size / (1024 * 1024);
        return sizeInMB < 2;
      } catch {
        return false;
      }
    };
        
    const detectCapturedImage = async (imageUri) => {
        //setLoading(true);
        setResponseMessage(null);
        //console.log("detected Image URI:", imageUri);

        const isValidSize = await getImageSizeUnder2MB(imageUri);
        
        if (!isValidSize) {
          //console.log("Image too large. Please choose a smaller file.");
          return;
        }
      
        //console.log("Image is less than 2MB, proceeding...");
      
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
      
              setFaceDetectedData(faceData);              
              setResponseMessage('Second Faces detected successfully!');
              await compareFaces();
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

    const compareFaces = async () => {
        //setLoading(true);
        setResponseMessage(null);
        //console.log("faceData.face_token", faceData[0].face_token);
        //console.log("faceDetectedData.face_token", faceDetectedData[0].face_token);
      
        try {
          const formData = new FormData();
          formData.append('api_key', 'RFP1fxZYMmNlSirYrqjQa8Sq8qL467j_'); // Replace with your actual API key
          formData.append('api_secret', 'LALROJ5OHZZ06NmO5qUfLpZESlDy7kYP'); // Replace with your actual API secret
          formData.append('face_token1', faceData[0].face_token); // The face token of the first face
          formData.append('face_token2', faceDetectedData[0].face_token); // The face token of the second face
      
          // Send the POST request to the Face++ Face Compare API
          const response = await fetch('https://api-us.faceplusplus.com/facepp/v3/compare', {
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
            //console.log('Face comparison result:', result);
      
            // Check if the comparison is successful and output the similarity score
            if (result.error_message) {
              throw new Error(result.error_message);
            }
      
            const similarityScore = result.confidence; // Similarity score between 0 and 100
            if (similarityScore > 80) {
              setResponseMessage('Faces are similar with a confidence of ' + similarityScore + '%');
            } else {
              setResponseMessage('Faces are not similar with a confidence of ' + similarityScore + '%');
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

  return (    
    <ScrollView style={styles.container}>   
      <View style={styles.modalContent}>
         {/* Conditionally render the image */}
       
          <View style={styles.modalActions}>
              <View style={styles.imageContainer}>
                  {imageUrl && (
                      <Image
                          source={{ uri: `data:image/jpeg;base64,${imageUrl}` }} // Assuming it's a JPEG image
                          style={styles.profileImage}
                      />
                      // ) : (
                      // <Text></Text>
                  )}
              </View> 
              <View style={styles.imageContainer}>
                  {imageUri && (
                      <View style={styles.imageContainer}>                
                          <Image source={{ uri: imageUri }} style={styles.imagePreview} />

                          {isProcessing && <Text>Processing...</Text>}
                      </View>
                  )}
              </View> 
        </View> 

        <View style={styles.iconContainer}>
          <Pressable 
              style={[styles.imagebutton, isImgHovered && styles.imgbuttonHovered]}                
              onPressIn={() => setIsImgHovered(true)}  // Detect when the button is pressed
              onPressOut={() => setIsImgHovered(false)} // Detect when the button press is released
              onPress={handleImagePicker}>                            
                    <Ionicons name="camera" size={30} color="#fff" /> 
              <Text style={{ paddingHorizontal: 10, color: '#ffffffd8' }}>Take Photo</Text> 
          </Pressable>  

                
          {loading && <ActivityIndicator size="large" />}
          {responseMessage && <Text style={{ marginTop: 20 }}>{responseMessage}</Text>}
        

          {faceData && faceData.length > 0 && (
            <View style={{ marginTop: 20 }}>
              {faceData.map((face, index) => (
                <View key={index}>
                  <Text>Face {index + 1}:</Text>
                  <Text>Face: {face.face_num}</Text>
                  <Text>Face Token: {face.face_token}</Text>
                  <Text>Face Rectangle: {JSON.stringify(face.face_rectangle)}</Text>
                  <Text>Gender: {face.attributes.gender.value}</Text>
                  <Text>Age: {face.attributes.age.value}</Text>
                  {/* <Text>Smile: {face.attributes.smile.value}</Text> */}
                  {/* <Text>Landmarks: {JSON.stringify(face.landmarks)}</Text> */}
                </View>
              ))}
            </View>
          )}  


          {faceDetectedData && faceDetectedData.length > 0 && (
              <View style={{ marginTop: 20 }}>
                {faceDetectedData.map((facedetected, index) => (
                  <View key={index}>
                    <Text>Face {index + 1}:</Text>
                    <Text>Face Token: {facedetected.face_token}</Text>
                    <Text>Face Rectangle: {JSON.stringify(facedetected.face_rectangle)}</Text>
                    <Text>Gender: {facedetected.attributes.gender.value}</Text>
                    <Text>Age: {facedetected.attributes.age.value}</Text>
                    {/* <Text>Smile: {facedetected.attributes.smile.value}</Text> */}
                    {/* <Text>Landmarks: {JSON.stringify(facedetected.landmarks)}</Text> */}
                  </View>
                ))}
              </View>
            )}

        </View> 

         {imageUri && (
                       <View style={styles.modalActions}>                 
              <Pressable
              style={[styles.button, isOutHovered && styles.buttonHovered]}                
              onPressIn={() => setOutIsHovered(true)}  // Detect when the button is pressed
              onPressOut={() => setOutIsHovered(false)} // Detect when the button press is released
              onPress={() => getLocation('I')} >                 
              {/* <Ionicons name="location-outline" size={24} color="#fff" /> */}
              <Text style={styles.buttonText}>Punch In</Text>           
              </Pressable>

              <Pressable 
              //style={styles.button} 
              style={[styles.callButton, isHovered && styles.callbuttonHovered]}
              onPressIn={() => setIsHovered(true)}  // Detect when the button is pressed
              onPressOut={() => setIsHovered(false)} // Detect when the button press is released
              onPress={() => getLocation('O')} >
              <Text style={styles.buttonText}>Punch Out</Text>
              </Pressable>                  
          </View>
                  )}
                      
         
        </View>
       

          {errorMsg ? (
            <Text style={styles.errortext}>{errorMsg}</Text>
            ) : location && (
            <>
                <Text style={styles.successtext}>
                Distance is - {locationDistance} (meters)
                </Text>
                <Text style={styles.successtext}>
                Current Location - Latitude: {location.latitude}, Longitude: {location.longitude}
                </Text>
            </>
          )}
    

           
         <AlertWithIcon
            visible={alert.visible}
            title={alert.title}
            message={alert.message}
            type={alert.type}
            onClose={() => setAlert({ ...alert, visible: false })}
        />       
    </ScrollView>    
  );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,        
        padding: 10,       
        paddingBottom: 10,       
      },
      errortext: {
        marginBottom: 10,
        fontSize: 15,
        color: '#f55516',  
        backgroundColor: '#fff',  
        padding: 10, 
        letterSpacing: 0.3, 
      },  
      successtext: {
        marginBottom: 10,
        fontSize: 15,
        color: '#757575',
        backgroundColor: '#fff',
        padding: 10, 
        letterSpacing: 0.3, 
      },  
      imageContainer: {
        marginBottom: 10,
        alignItems: 'center',
      },
      imagePreview: {
        width: 165,
      height: 220,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: "#ccc",
        resizeMode: 'contain',
      },
      item: {
        padding: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#ccc',
      },  
      modalContent: {
        backgroundColor: '#fff',
        padding: 10,
        borderRadius: 8,
        width: '100%',
        alignItems: 'center',
        marginBottom: 10,
      },
      modalTitle: {
        fontSize: 16,
        fontWeight: '400',
        marginBottom: 10,
        color: '#3c8bfa',
        letterSpacing: 0.3, 
      },  
      modalActions: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        width: '100%',
          marginTop: 10,
          //marginBottom: 60,
      },
      profileImage: {
        width: 180,
        height: 220,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: "#ccc",
      },
      callButton: {
        backgroundColor: '#068b7aff', 
        paddingVertical: 10,
        paddingHorizontal: 20,
        borderRadius: 30,
        borderWidth: 1,
        borderColor: '#f5f5f5',
        width: '47%',
        alignItems: 'center',
        justifyContent: 'space-around',
        // Shadow for iOS
        shadowColor: '#000', // Color of the shadow
        shadowOffset: { width: 0, height: 4 }, // Shadow offset (x, y)
        shadowOpacity: 0.1, // Transparency of the shadow
        shadowRadius: 5, // Blur effect of the shadow
        // Shadow for android
        elevation: 5
      },
      callbuttonHovered: {
        backgroundColor: '#05cab0ff', 
      },
      button: {
        backgroundColor: '#faae3c',
        paddingVertical: 10,
        paddingHorizontal: 20,
        width: '47%',
        borderRadius: 30,
        borderWidth: 1,
        borderColor: '#f5f5f5',
        alignItems: 'center',
        justifyContent: 'space-around',
        // Shadow for iOS
        shadowColor: '#000', // Color of the shadow
        shadowOffset: { width: 0, height: 4 }, // Shadow offset (x, y)
        shadowOpacity: 0.1, // Transparency of the shadow
        shadowRadius: 5, // Blur effect of the shadow
        // Shadow for android
        elevation: 5
      },

      buttonHovered: {
        backgroundColor: '#fabb5cff',
      },

      imagebutton: {  
        backgroundColor: '#696969ff',    
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#696969ff',
        alignItems: 'center',
        justifyContent: 'center',
        // Shadow for iOS
        shadowColor: '#000', // Color of the shadow
        shadowOffset: { width: 0, height: 4 }, // Shadow offset (x, y)
        shadowOpacity: 0.1, // Transparency of the shadow
        shadowRadius: 5, // Blur effect of the shadow
        // Shadow for android
        elevation: 5
      },
      imgbuttonHovered: {
        backgroundColor: '#818181ff',      
      },
      buttonText: {
        color: '#fff',
        fontSize: 18,
        fontFamily: 'sans-serif',
        fontWeight: '600',
        letterSpacing: 0.3, 
      },
      
      
      iconContainer: {
        justifyContent: 'center',
        alignItems: 'center', // Align icon and text horizontally
      },
      icon: {
        marginRight: 8, // Space between icon and text
      },
});

export default TrackLocation;

import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView,  KeyboardAvoidingView,  Platform, Image, Alert  } from 'react-native';
import CustomerIdProofType from '../Component/CustomerIdProofType';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AlertWithIcon from '../Component/AlertWithIcon';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system";
import { Ionicons } from "@expo/vector-icons";
import CustomerImageManager from './CustomerImageManager';

const AddCustomer = () => {
  
  const navigation = useNavigation();
  const [formData, setFormData] = useState({
    telephone: '',
    name: '',
    fatherSpouse: '',
    nominee: '',
    idProof: '',
    idNumber: '',
    address: '',    
  });
  
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState({ visible: false, title: "", message: "", type: "" });
  const [customerImage, setCustomerImage] = useState(null);
  const [uploading, setUploading] = useState(false);

  // const capturePhoto = async () => {
  //   const permission = await ImagePicker.requestCameraPermissionsAsync();
  //   if (!permission.granted) {
  //     setAlert({ visible: true, title: "Permission", message: "Camera permission required", type: "warning" });
  //     return;
  //   }    

  //   const result = await ImagePicker.launchCameraAsync({
  //     quality: 0.5,
  //     base64: true,
  //   });
  //    //console.log('Upload image result:', result.assets[0]);

  //   if (!result.canceled) {
  //     setCustomerImage(result.assets[0]);
  //   }
  // };

  // const CHUNK_SIZE = 32000; // ~32KB, adjust based on server limits
  
  // function splitBase64IntoChunks(base64String) {
  //   const chunks = [];
  //   for (let i = 0; i < base64String.length; i += CHUNK_SIZE) {
  //     chunks.push(base64String.slice(i, i + CHUNK_SIZE));
  //   }
  //   return chunks;
  // } 

  // const splitBase64 = (base64, chunkSize = 32000) => {
  //   const chunks = [];
  //   for (let i = 0; i < base64.length; i += chunkSize) {
  //     chunks.push(base64.substring(i, i + chunkSize));
  //   }
  //   return chunks;
  // };

// const uploadCustomerImageInChunks = async (customerId) => {
//   if (!customerImage?.base64) {
//      setAlert({ visible: true, title: 'No Image', message: "Please capture image first", type: 'success' });   
//     return;
//   }

//   try {
//     setUploading(true);
//     const loggedInEmpStore = await AsyncStorage.getItem('officeCode');
//       const loggedUser = await AsyncStorage.getItem('username');
  
//       if (!loggedInEmpStore || !loggedUser) {
//         setAlert({
//             visible: true,
//             title: "Missing Info",
//             message: "Unable to fetch employee information. Please try again later.",
//             type: "warning",
//           });
//         setLoading(false);
//         return;
//       }

//     const chunks = splitBase64IntoChunks(customerImage.base64);
//     const totalChunks = chunks.length;
//       const token = "IEBL0001";
//       const apiId = "57";

//     for (let i = 0; i < totalChunks; i++) {
//       const payload = {
//         token,
//         apiId,
//         inApiParameters: [
//           { label: "P_CUST_ID", value: customerId },
//           { label: 'P_FSC_CD', value: loggedInEmpStore },
//           { label: 'P_PNO', value: loggedUser },
//           { label: "P_IMAGE_CHUNK", value: chunks[i] },
//           { label: "P_CHUNK_INDEX", value: (i + 1).toString() },
//           { label: "P_TOTAL_CHUNKS", value: String(totalChunks)  },
//           { label: 'P_FILE_BLOB', value: chunks[index] },
//         ]
//       };      

//       const res = await fetch("https://ebazarapi.iffco.in/API", {
//         method: "POST",
//         headers: {
//             'Content-Type': 'application/json',
//             'User-Agent': 'ReactNativeApp/1.0',
//             'Accept': 'application/json',
//           },
//         body: JSON.stringify(payload),
//       });

//       const text = await res.text();
//       let data;
//       try {
//         data = JSON.parse(text);
//       } catch (error) {
//         throw new Error('Invalid JSON response from server');
//       }

//       if (!res.ok || data?.error || data?.status >= 400) {
//         throw new Error(data?.message || `Upload failed at chunk ${index + 1}`);
//       } 
      
//       //const result = JSON.parse(text);

//       // if (result.message !== "SUCCESS") {
//       //   throw new Error("Chunk upload failed");
//       // }
//     }

//     //Alert.alert("Success", "Image uploaded successfully");
//      setAlert({ visible: true, title: 'Success', message: "Image uploaded successfully", type: 'success' });
//   } catch (err) {
//     //console.log(err);
//     setAlert({ visible: true, title: 'Upload Failed', message: "Please try again", type: 'error' });
//     //Alert.alert("Upload Failed", "Please try again");
//   } finally {
//     setUploading(false);
//   }
// };




  // const uploadCustomerImage = async (customerId) => {
    
  //   if (!customerImage?.base64) return;

  //   setUploading(true);
  //   try {
  //     const payload = {
  //       token: "IEBL0001",
  //       apiId: "57",   // <-- YOUR IMAGE UPLOAD API ID
  //       inApiParameters: [
  //         { label: "P_CUST_ID", value: customerId },
  //         { label: "P_IMAGE_BASE64", value: customerImage.base64 },
  //       ],
  //     };

  //     await fetch("https://ebazarapi.iffco.in/API", {
  //       method: "POST",
  //       headers: { "Content-Type": "application/json" },
  //       body: JSON.stringify(payload),
  //     });
  //   } finally {
  //     setUploading(false);
  //   }
  // };


  const handleChange = (field, value) => {
    // For telephone, allow only digits and limit to 10 characters
    if (field === 'telephone') {
      value = value.replace(/[^0-9]/g, '').slice(0, 10);
    }
  
    setFormData((prev) => ({ ...prev, [field]: value }));
    setErrors({});
  };
  

  const validateForm = () => {
    const newErrors = {};
  
    if (!formData.telephone || formData.telephone.length !== 10) {
      newErrors.telephone = 'Enter a valid 10-digit number';
    }
  
    if (!formData.name) newErrors.name = 'Customer Name is required';

    if (!formData.fatherSpouse) newErrors.fatherSpouse = 'Father/Spouse Name is required';

    if (!formData.nominee) newErrors.nominee = 'Nominee Name is required';

    if (!formData.idProof || formData.idProof === "0") {
          newErrors.idProof = "ID Proof Name is required";
        }

    if (!formData.idNumber) newErrors.idNumber = 'id Number Name is required';

    if (!formData.address) newErrors.address = 'Address is required';
    //if (!customerImage) newErrors.photo = 'Add Customer Photo';
    
    setErrors(newErrors);
  
    return Object.keys(newErrors).length === 0;
  };


  const handleSubmit = async () => {
    setAlert(a => ({ ...a, visible: false }));
    if (!validateForm()) return;

    setLoading(true);
    try {
      const loggedInEmpStore = await AsyncStorage.getItem('officeCode') || '';
      const loggedState = await AsyncStorage.getItem('stateCd') || '';

      const requestData = {
        token: 'IEBL0001',
        apiId: '41',
        inApiParameters: [
          { label: 'P_CNAME', value: formData.name.trim().toUpperCase() },
          { label: 'P_PHONE', value: formData.telephone.trim().toUpperCase() },
          { label: 'P_FATHER', value: formData.fatherSpouse.trim().toUpperCase() },
          { label: 'P_NOMINEE', value: formData.nominee.trim().toUpperCase() },
          { label: 'P_VILLAGE', value: formData.address.trim().toUpperCase() },
          { label: 'P_FSC_CD', value: loggedInEmpStore.toString().trim().toUpperCase() },
          { label: 'P_STATE_CD', value: loggedState.toString().trim().toUpperCase() },
          { label: 'P_IDENTITY_TYPE', value: formData.idProof.trim().toUpperCase() },
          { label: 'P_IDENTITY_NO', value: formData.idNumber.trim().toUpperCase() },
        ],
      };

      const response = await fetch('https://ebazarapi.iffco.in/API', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestData),
      });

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

        if (!isError) {
          setFormData({
            telephone: '',
            name: '',
            fatherSpouse: '',
            nominee: '',
            idProof: '',
            idNumber: '',
            address: '',
          });
        }
      } else throw new Error('Unexpected server response');
    } catch (err) {
      setAlert({ visible: true, title: 'Error', message: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

//  const handleSubmit = async () => {
//   // Clear any previous alerts
//   setAlert(a => ({ ...a, visible: false }));

//   // Validate
//   if (!validateForm()) return;

//   setLoading(true);
//   try {
//     const loggedInEmpStore = await AsyncStorage.getItem('officeCode') || '';
//     const loggedState      = await AsyncStorage.getItem('stateCd')     || '';
//     //console.log("formdata is", formData);
    
//     const requestData = {
//       token: 'IEBL0001',
//       apiId: '41',
//       inApiParameters: [
//         { label: 'P_CNAME',         value: formData.name.trim().toUpperCase() },
//         { label: 'P_PHONE',         value: formData.telephone.trim().toUpperCase() },
//         { label: 'P_FATHER',        value: formData.fatherSpouse.trim().toUpperCase() },
//         { label: 'P_NOMINEE',       value: formData.nominee.trim().toUpperCase() },
//         { label: 'P_VILLAGE',       value: formData.address.trim().toUpperCase() },
//         { label: 'P_FSC_CD',        value: loggedInEmpStore?.toString().trim().toUpperCase() },
//         { label: 'P_STATE_CD',      value: loggedState?.toString().trim().toUpperCase() },
//         { label: 'P_IDENTITY_TYPE', value: formData.idProof.trim().toUpperCase() },
//         { label: 'P_IDENTITY_NO',   value: formData.idNumber.trim().toUpperCase() },
//       ],

//     };

//     const response = await fetch('https://ebazarapi.iffco.in/API', {
//       method:  'POST',
//       headers: {
//         'Content-Type': 'application/json',
//         'User-Agent':   'ReactNativeApp/1.0',
//         'Accept':       'application/json',
//       },
//       body: JSON.stringify(requestData),
//     });

//     if (!response.ok) {
//       throw new Error(`Server returned status ${response.status}`);
//     }

//     const text = await response.text();
//     let result;
//     try {
//       result = JSON.parse(text);
//     } catch {
//       throw new Error('Invalid JSON in server response');
//     }

//     const out = result.output?.OUT_PARAM_1;
//     if (out) {
//       const outVal = out.toString().trim();

//       if (/ORA-\d+/i.test(outVal) || outVal.toUpperCase().includes("ERROR")) {
//         setAlert({ visible: true, title: "Warning", message: outVal, type: "warning" });
//       } else {
//         // 👇 Upload photo AFTER customer created
//         await uploadCustomerImageInChunks(outVal);

//         setAlert({
//           visible: true,
//           title: "Success",
//           message: "Customer saved with photo",
//           type: "success",
//         });

//         setFormData({
//           telephone: '',
//           name: '',
//           fatherSpouse: '',
//           nominee: '',
//           idProof: '',
//           idNumber: '',
//           address: '',
//         });
//         setCustomerImage(null);
//       }
//     } else {
//       throw new Error('Unexpected server response');
//     }
//   } catch (err) {
//     setAlert({ visible: true, title: 'Error', message: err.message, type: 'error' });
//   } finally {
//     setLoading(false);
//   }
// };

  return (     
  <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
          <View style={styles.container}>
            <Text style={styles.heading}>Fill Customer Details</Text>           
              <View style={styles.row}>
                  <Text style={styles.label}>Customer Name <Text style={styles.asterisk}>*</Text></Text>
                  <TextInput
                  style={styles.input}
                  value={formData.name}
                  onChangeText={(text) => handleChange('name', text)}
                  />
                  {errors.name && <Text style={styles.errorText}>{errors.name}</Text>}
              </View>
              <View style={styles.row}>
                  <Text style={styles.label}>Customer Mobile No. <Text style={styles.asterisk}>*</Text></Text>
                  <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  maxLength={10}
                  value={formData.telephone}
                  onChangeText={(text) => handleChange('telephone', text)}
                  />
                  {errors.telephone && <Text style={styles.errorText}>{errors.telephone}</Text>}
              </View>
              <View style={styles.row}>
                  <Text style={styles.label}>Father/Spouse Name <Text style={styles.asterisk}>*</Text></Text>
                  <TextInput
                  style={styles.input}
                  value={formData.fatherSpouse}
                  onChangeText={(text) => handleChange('fatherSpouse', text)}
                  />
                  {errors.fatherSpouse && <Text style={styles.errorText}>{errors.fatherSpouse}</Text>}
              </View>
              <View style={styles.row}>
                  <Text style={styles.label}>Nominee Name <Text style={styles.asterisk}>*</Text></Text>
                  <TextInput
                  style={styles.input}
                  value={formData.nominee}
                  onChangeText={(text) => handleChange('nominee', text)}
                  />
                  {errors.nominee && <Text style={styles.errorText}>{errors.nominee}</Text>}
              </View>
              <View style={styles.row}>
                  <Text style={styles.label}>Customer ID Proof <Text style={styles.asterisk}>*</Text></Text>
                  <View style={{ marginBottom: 3,}}>
                    <CustomerIdProofType selectedValue={formData.idProof} onValueChange={(text) => handleChange('idProof', text)} />
                  </View>
                  {errors.idProof && <Text style={styles.errorText}>{errors.idProof}</Text>}
              </View>

              <View style={styles.row}>
                  <Text style={styles.label}>ID Proof No. <Text style={styles.asterisk}>*</Text></Text>
                  <TextInput
                  style={styles.input}
                  value={formData.idNumber}
                  onChangeText={(text) => handleChange("idNumber", text.toUpperCase())} // force uppercase
                  //autoCapitalize="characters" // ensures keyboard inputs in uppercase
                  />
                  {errors.idNumber && <Text style={styles.errorText}>{errors.idNumber}</Text>}
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>Full Address <Text style={styles.asterisk}>*</Text>
                </Text>
                <TextInput
                  style={[styles.input, { height: 70, textAlignVertical: 'top' }]}
                  value={formData.address}
                  onChangeText={(text) => handleChange('address', text)}
                  multiline={true}
                  numberOfLines={2}
                />
                {errors.address && <Text style={styles.errorText}>{errors.address}</Text>}
              </View>     

              {/* <View style={{ alignItems: "center", marginVertical: 15 }}>
                <TouchableOpacity onPress={capturePhoto} style={styles.photoBtn}>
                  <Ionicons name="camera" size={20} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={{ color: "#fff" }}>
                    {customerImage ? "Retake Photo" : "Capture Customer Photo"}
                  </Text>
                </TouchableOpacity>

                {customerImage && (
                  <View style={{ marginTop: 10, alignItems: "center" }}>
                    <Image
                      source={{ uri: customerImage.uri }}
                      style={styles.previewImage}
                    />
                    <Text style={{ marginTop: 6, color: "green" }}>
                      Customer photo captured ✔
                    </Text>
                  </View>
                )}
                {errors.photo && <Text style={styles.errorText}>{errors.photo}</Text>}
              </View>      */}

            <TouchableOpacity
              onPress={handleSubmit}
              disabled={loading}
              style={[styles.addButton, loading && { opacity: 0.6 }]}
            >
              {loading
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.addButtonText}>Save Customer</Text>}
            </TouchableOpacity>

             {/* Button to Manage Customer Image */}
          <TouchableOpacity
            onPress={() => navigation.navigate('CustomerImageManager')}
            style={[styles.addButton, { backgroundColor: '#28a745' }]}
          >
            <Text style={styles.addButtonText}>Manage Customer Image</Text>
          </TouchableOpacity>
              {/* Reusable Custom Alert */}
          <AlertWithIcon
            visible={alert.visible}
            title={alert.title}
            message={alert.message}
            type={alert.type}
            onClose={() => setAlert({ ...alert, visible: false })}
          />  
        </View> 
      </ScrollView>
    </KeyboardAvoidingView>     
  );
};

const styles = StyleSheet.create({    
    container: {
      flex: 1,  // Ensure the content container grows
      backgroundColor: '#ffffffff',    
      padding: 5,
    },
    
    heading: {      
      fontSize: 16,      
      color: '#3755ffff',
      fontWeight: '400',
      letterSpacing: 0.3,
      marginBottom: 10,
      // borderBottomWidth: 1,
      // borderBottomColor: '#ddd'
      backgroundColor: '#e5f5ffff',   
      paddingHorizontal: 8, 
      paddingVertical: 4, 
      textAlign: 'center'
      
    },
    addButton: {
      backgroundColor: '#208cf3',
      paddingVertical: 8,
      marginTop: 10,
      marginBottom: 10,
      borderRadius: 5,
      alignItems: 'center',
      fontWeight: '700',
      //flex: 1,
      justifyContent: 'center',
      // Shadow for iOS
      shadowColor: '#000', // Color of the shadow
      shadowOffset: { width: 0, height: 4 }, // Shadow offset (x, y)
      shadowOpacity: 0.1, // Transparency of the shadow
      shadowRadius: 5, // Blur effect of the shadow
      
      // Shadow for Android
      elevation: 5, // Elevation for Android shadow
    },
    addButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '500',
        fontFamily: 'sans-serif',
        letterSpacing: 0.3,
    },
    row: {
      marginBottom: 3,
    },
    asterisk: {
        color: 'red',
    },
    errorText: {
        marginBottom: 4,
        color: '#ff7703',
        //fontSize: 16,
        letterSpacing: 0.1,
    },
    label: {
       fontSize: 15,
      marginBottom: 5,
      color: '#424242',
      fontWeight: '400',
      letterSpacing: 0.3,
    },
    input: {
      fontSize: 16,
      lineHeight: 20,            // Ensures text fits vertically
      minHeight: 30,             // Use minHeight instead of fixed height
      color: '#333',
      backgroundColor: '#fff',
      borderColor: '#ccc',
      borderWidth: 1,
      borderRadius: 4,
      paddingHorizontal: 8,      // Left/right padding
      marginBottom: 2,
      textAlignVertical: 'center', // Vertical centering on Android
    }, 
    photoBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "#e9b405ff",
      paddingVertical: 10,
      paddingHorizontal: 18,
      borderRadius: 8,
      elevation: 3,
      //elevation: 5,
    },
    previewImage: {
      width: 160,
      height: 160,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: "#cacacaff",
      resizeMode: "cover",
    },
  });

export default AddCustomer;

  
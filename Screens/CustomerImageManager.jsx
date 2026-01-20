import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Modal, TextInput, ActivityIndicator, Alert, Image, ScrollView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons, MaterialIcons  } from "@expo/vector-icons";
import AlertWithIcon from '../Component/AlertWithIcon';


const CustomerImageManager = () => {
  const [customers, setCustomers] = useState([]);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [modalVisible, setModalVisible] = useState(false);
  const [imageBase64, setImageBase64] = useState(null);
  const [imageUri, setImageUri] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [filteredData, setFilteredData] = useState([]);
  const [searchQuery, setSearchQuery] = useState(''); // Search query state
  const [alert, setAlert] = useState({ visible: false, title: "", message: "", type: "" }); 

  useEffect(() => {
    fetchCustomers();
  }, []);

  const fetchCustomers = async () => {
      try {
          const loggedInEmpStore = await AsyncStorage.getItem('officeCode');
          if (!loggedInEmpStore) {
            throw new Error("Store not found");
          }
          const loggedState = await AsyncStorage.getItem('stateCd'); 
          const postData = {
              token: "IEBL0001",
              apiId: "32",                
              inApiParameters: [
                  { label: 'P_LOV_TYPE', value: "C" },               
                  { label: 'P_FSC_CD', value: loggedInEmpStore },               
                  { label: 'P_PRD_CD', value: "" },               
                  { label: 'P_BAG_CD', value: "" },               
                  { label: 'P_BILLNO', value: "" },
                  { label: 'P_STATE_CD', value: loggedState },
              ],
          };
          const response = await fetch('https://ebazarapi.iffco.in/API', {
              method: 'POST',
              headers: {
                  'Content-Type': 'application/json',
                  'User-Agent': 'ReactNativeApp/1.0',
                  'Accept': 'application/json',
              },
              body: JSON.stringify(postData),
              });       
      
              const responseText = await response.text();
          
              if (!response.ok) {              
              throw new Error(`HTTP error! Status: ${response.status}`);
              }
      
              let result;
              try {
              result = JSON.parse(responseText);
              } catch (jsonError) {
              
              throw new Error('Invalid JSON response received.');
              }
      //console.log('fetching data:', result.output);
              if (result?.output && Array.isArray(result.output)) {
                setCustomers(result.output);
                setFilteredData(result.output);
                setImageBase64(null);
                setImageUri(null);
              } else {
              throw new Error('Unexpected data format received.');
              }
      
      } catch (error) {
          //console.error('Error fetching data:', error);
          setAlert({ visible: true, title: "Fetch Error", message: error.message, type: "error" });

      } 
  };

  const handleSearch = (query) => {
  setSearchQuery(query);
  if (query.trim()) {
    const filtered = customers.filter(item => {
      // Make sure CUST_ID is a string and use optional chaining to safely access other fields
      const custId = item?.CUST_ID ? item.CUST_ID.toString().toLowerCase() : '';
      const cname = item?.CNAME?.toLowerCase() || '';
      const phone = item?.PHONE?.toLowerCase() || '';

      return cname.includes(query.toLowerCase()) ||
              phone.includes(query.toLowerCase()) ||
              custId.includes(query.toLowerCase());
    });
    setFilteredData(filtered);
  } else {
    setFilteredData(customers);
  }
  };   


 /* ================= PICK IMAGE ================= */



  const pickImage = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        //Alert.alert("Permission Required", "Camera access is required");
         setAlert({ visible: true, title: "Permission Required", message: "Camera access is required", type: "warning" });
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        base64: true,
        quality: 0.5,  //  reduces size
        allowsEditing: true,
      });

      if (result.canceled) return;

      const base64 = result.assets[0].base64;
      const asset = result.assets[0];
      setImageUri(asset.uri);        // ✅ For preview
      setImageBase64(base64);

      // Auto upload after capture
      //await uploadImage(base64);

    } catch (e) {
      Alert.alert("Error", "Camera failed");
    }
  };

  const retakeImage = async () => {
    setImageUri(null);
    setImageBase64(null);
    await pickImage();
  };


  /* ================= CHUNK UTILITY ================= */
  const CHUNK_SIZE = 32000; // ~32KB, adjust based on server limits 
  
  function splitBase64IntoChunks(base64String) {
    const chunks = [];
    for (let i = 0; i < base64String.length; i += CHUNK_SIZE) {
      chunks.push(base64String.slice(i, i + CHUNK_SIZE));
    }
    return chunks;
  } 

  /* ================= UPLOAD ================= */

  const uploadImage = async (base64) => {
    if (!base64 || !selectedItem) {
      //Alert.alert("Error", "Please select a customer and capture an image");
       setAlert({ visible: true, title: "Error", message: "Please select a customer and capture an image", type: "error" });
      return;
    }

    try {
      setUploading(true);

      const store = await AsyncStorage.getItem("officeCode");
      if (!store) {
        throw new Error("Store not found");
      }

      const chunks = splitBase64IntoChunks(base64);
      const totalChunks = chunks.length;

      let finalMessage = "";

      for (let index = 0; index < totalChunks; index++) {

        const progress = Math.round(((index + 1) / totalChunks) * 100);
        setUploadProgress(progress);

        const payload = {
          token: "IEBL0001",
          apiId: "58",
          inApiParameters: [
            { label: "P_FSC_CD", value: store },
            { label: "P_ID", value: selectedItem.CUST_ID },
            { label: "P_TOTAL_CHUNKS", value: String(totalChunks) },
            { label: "P_FILE_BLOB", value: chunks[index] }
          ]
        };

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

        if (!res.ok) {
          throw new Error("Server error while uploading chunk " + (index + 1));
        }

        const outVal = data?.output?.OUT_PARAM_1?.toString().trim();

        if (!outVal) {
          throw new Error("Invalid response from server");
        }

        // ❌ Oracle / API error
        if (/ORA-\d+/i.test(outVal) || outVal.toUpperCase().includes("ERROR")) {
          throw new Error(outVal);
        }

        // Save last chunk response
        finalMessage = outVal;
      }

      // ✅ All chunks uploaded successfully
      setAlert({
        visible: true,
        title: "Success",
        message: finalMessage || "Image uploaded successfully",
        type: "success"
      });

      setImageBase64(null);
      setImageUri(null);
      setSelectedItem(null);
      fetchCustomers();

    } catch (err) {
      setAlert({
        visible: true,
        title: "Upload Failed",
        message: err.message || "Image upload failed",
        type: "error"
      });
    } finally {
      setUploading(false);
      //resetAll();
    }
  };              

  const deleteImage = () => {
    Alert.alert("Confirm", "Remove this image?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          setImageUri(null);
          setImageBase64(null);
        },
      },
    ]);
  };

  
  const handleSelectItem = (item) => {
      setSelectedItem(item);
      setModalVisible(false);
  };

  const resetAll = () => {
    setSelectedItem(null);

    // image
    setImageUri(null);
    setImageBase64(null);

    // upload state
    setUploading(false);
    setUploadProgress(0);

    // alerts / modal
    setAlert({
      visible: false,
      title: "",
      message: "",
      type: "",
    });

    // optional
    setModalVisible(false);
  };

  const hasImage =  selectedItem?.CUST_IMAGE_AVL === "Y"; 

  return (
   <ScrollView
      style={{ flex: 1, backgroundColor: '#fff' }}
      contentContainerStyle={{ padding: 10 }}
      keyboardShouldPersistTaps="handled"
    >   
      <Text style={styles.label}>Filter Customer<Text style={styles.asterisk}>*</Text></Text>
        <View style={styles.modalContainer}>
            <TouchableOpacity 
              style={[ styles.buttonLov, uploading && styles.disabledBtn ]} 
              onPress={() => setModalVisible(true)} 
              disabled={uploading} >
                <Ionicons name="search" size={22} color="#fff" />
            </TouchableOpacity>
            <TextInput
                style={[styles.textInput, { backgroundColor: '#f0f0f0', width: '80%', paddingLeft: 40 }]}
                placeholder="--Select--"
                value={selectedItem ? selectedItem.CNAME : '---Select---'}
                editable={false}
                allowFontScaling={false}
            />
            <TextInput
                style={[styles.textInput, { backgroundColor: '#f0f0f0', width: '20%'}]}
                //placeholder="ID"
                value={selectedItem ? selectedItem.CUST_ID : 'ID'}
                editable={false}
                allowFontScaling={false}
            />
            
        </View>

        
     
        {/* CUSTOMER DETAIL */}
        {selectedItem && (
            <View style={styles.detailBox}>
              <View style={styles.tableBox}>
          
        
                <View style={styles.detailsrow}>
                    <Text style={styles.detailslabel}>Father Name:</Text>
                    <Text style={styles.value}>{selectedItem?.FATHER?.trim() ? selectedItem.FATHER : ""}</Text>
                </View>

                <View style={styles.detailsrow}>
                    <Text style={styles.detailslabel}>Mobile No:</Text>               
                    <Text style={styles.value}>{selectedItem?.PHONE?.trim() ? selectedItem.PHONE : ""}</Text>
                </View>

                <View style={styles.detailsrow}>
                    <Text style={styles.detailslabel}>Village:</Text>
                        <Text style={styles.value}>{selectedItem?.VILLAGE?.trim() ? selectedItem.VILLAGE : ""}</Text>
                </View>

                {/* <View style={styles.detailsrow}>
                    <Text style={styles.detailslabel}>State:</Text>
                        <Text style={styles.value}>{selectedItem?.CENSUS_STATE_NAME?.trim() ? selectedItem.CENSUS_STATE_NAME : ""}</Text>
                </View> */}

              </View>

              

                {hasImage ? (
                <>
                    <Text style={{ color: "green", marginTop: 10 }}>
                    Image Available
                    </Text>
                  
                </>
                ) : (
                  <>
                    <Text style={{ color: "red", marginTop: 10 }}>
                      Image Not Available
                    </Text>
                    <View style={{ justifyContent: 'center', alignItems: 'center', flexDirection: 'column', marginBottom: 10, paddingHorizontal: 5 }}>
                        <TouchableOpacity style={styles.captureBtn} onPress={pickImage} disabled={uploading}>
                            <Ionicons name="camera" size={24} onPress={() => setModalVisible(false)} style={styles.icon}/>
                            <Text style={{ color: "#fff" }}>Capture Image</Text>
                        </TouchableOpacity>

                        {imageUri && (
                          <View style={styles.previewBox}>
                            {/* <Text style={styles.previewTitle}>Captured Image Preview</Text> */}
                            <Image source={{ uri: imageUri }} style={styles.previewImage} />
                          </View>

                          
                        )}

                        {imageUri && (
                          <View style={styles.previewBox}>
                            <View style={styles.actionRow}>
                              <TouchableOpacity
                                  style={[ styles.retakeBtn, uploading && styles.disabledBtn ]}
                                  onPress={retakeImage}
                                  disabled={uploading}
                                >
                                <Ionicons name="camera-reverse-outline" size={22} color="#fff" style={styles.icon}/>
                                <Text style={styles.btnText}>Retake</Text>
                              </TouchableOpacity>
                              
                              <TouchableOpacity 
                                style={[ styles.btn, uploading && styles.disabledBtn ]} 
                                onPress={() => uploadImage(imageBase64)} 
                                disabled={uploading}
                                >
                                  {/* <Ionicons name="exit" size={22} onPress={() => setModalVisible(false)} style={styles.icon}/> */}
                                     {uploading ? (
                                        <ActivityIndicator size="small" style={styles.icon} />
                                      ) : (
                                        <Ionicons name="cloud-upload" size={20}  style={styles.icon} />
                                      )}
                                  <Text style={{ color: "#fff" }}>  {uploading ? `Uploading ${uploadProgress}%` : "Upload Image"}</Text>
                              </TouchableOpacity>                           
                    

                              {/* <TouchableOpacity style={[ styles.deleteBtn, uploading && styles.disabledBtn ]} onPress={deleteImage} disabled={uploading}>
                                <MaterialIcons name="delete-outline" size={22} color="#fff" style={styles.icon} />
                                <Text style={styles.btnText}>Remove</Text>
                              </TouchableOpacity> */}
                            </View>                       
                          </View>
                        )}

                        {/* {imageBase64 && (
                            <TouchableOpacity 
                              style={[ styles.btn, uploading && styles.disabledBtn ]} 
                              onPress={() => uploadImage(imageBase64)} 
                              disabled={uploading}
                              >
                                    <Ionicons name="exit" size={24} onPress={() => setModalVisible(false)} style={styles.icon}/>
                            <Text style={{ color: "#fff" }}>  {uploading ? `Uploading ${uploadProgress}%` : "Upload Image"}</Text>
                            </TouchableOpacity>
                            
                        )}  */}
                        {/* Preview */}
                        
                    </View>
                    
                  </>
                )}
                  <View style={styles.actionRow}>
                  <TouchableOpacity
                      style={[
                        styles.backBtn,
                        uploading && styles.disabledBtn
                      ]}
                      onPress={resetAll}
                    >
                      <Text style={{ color: '#6b6b6bff'}}>Cancel</Text>
                    </TouchableOpacity>
                  </View>
                
            </View>
        )}
        {uploading && (
          <View style={styles.uploadOverlay}>
            <ActivityIndicator size="large" color="#fff" />
            <Text style={{ color: "#fff", marginTop: 10 }}>
              {uploading ? `Uploading ${uploadProgress}%` : "Uploading image..."}
            </Text>
          </View>
        )}
        <Modal animationType="slide" transparent={true} visible={modalVisible} onRequestClose={() => setModalVisible(false)}>
            <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>Customer LOV</Text>
                        <Ionicons name="close" size={24} onPress={() => setModalVisible(false)} style={styles.lovclose} />
                    </View>
                    {/* Search Input */}
                    <View style={styles.prdRow}> 
                        <TextInput
                            style={[styles.searchInput,{ width: '100%'}]}
                            placeholder="Search by Name"
                            value={searchQuery}
                            onChangeText={handleSearch}
                            placeholderTextColor="#a3a3a3"
                                allowFontScaling={false}
                        />
                        {/* <Ionicons name="search" size={22} color="#a3a3a3" style={styles.Searchbtn} /> */}
                    </View>
                    <View style={styles.header}>
                        <Text style={styles.headerText}>Name</Text>
                        <Text style={styles.headerText}>Father Name</Text>
                        <Text style={styles.headerText}>Mobile No</Text>
                    </View>
                    <FlatList
                        data={filteredData}
                        keyExtractor={(item, index) => item.ID ? item.ID.toString() + index.toString() : index.toString()}  
                        renderItem={({ item }) => (
                            <TouchableOpacity onPress={() => handleSelectItem(item)}>
                                <View style={styles.row}>
                                    <Text style={[styles.cell, { textAlign: 'left' }]}>{item.CNAME}</Text>  
                                    <Text style={[styles.cell, { textAlign: 'left' }]}>{item.FATHER}</Text>  
                                    <Text style={[styles.cell, { textAlign: 'left' }]}>{item.PHONE}</Text>  
                                </View>
                                
                            </TouchableOpacity>
                        )}
                        scrollEnabled={true}   // ✅ KEEP TRUE INSIDE MODAL
                        keyboardShouldPersistTaps="handled"
                        style={styles.flatListCustomer}
                    />
                </View>
            </View>
        </Modal>  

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
    prdRow: {
        flexDirection: 'row',
        alignItems: 'center',
        width: '100%',
        borderWidth: 1,
        borderRadius: 3,
        borderColor: '#ccc',
        paddingHorizontal: 5,
    },
    Searchbtn: {
        marginLeft: 15,
    },
    searchInput: {
        minHeight: 36,
        paddingVertical: 6,
        //paddingHorizontal: 10,
        fontSize: 15,
        lineHeight: 22,
        letterSpacing: 0.25,
        color: '#333333',
        backgroundColor: '#FFFFFF',
        borderRadius: 4,
        },
    label: {
        fontSize: 16,
        marginBottom: 5,
        color: '#424242',
        fontWeight: '400',
        letterSpacing: 0.3, 
    },
    asterisk: {
        color: 'red',
        fontSize: 16,
        letterSpacing: 0.3, 
    },
    textInput: {
        //flex: 1,
        fontSize: 15,
        borderColor: '#ccc',
        borderWidth: 1,
        borderRadius: 4,
        paddingHorizontal: 8,
        //marginBottom: 2,
        height: 40,
        //width: '100%',
        color: '#000',
        letterSpacing: 0.3, 
        lineHeight: 18, 
    },
    modalContainer: {
        flexDirection: 'row',
        alignItems: 'center',
    },   
    buttonLov: {
        height: 40,
        width: 35,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#007BFF',
        //borderColor: '#007BFF',
        //borderWidth: 1,
        lineHeight: 22,
        borderRadius: 5,
        paddingHorizontal: 5,
        //marginBottom: 10,
        marginRight: -33,
        zIndex: 1,
        
    },
    modalOverlay: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
    },
    modalContent: {
        width: '90%',
        backgroundColor: '#e4e4e4',
        borderRadius: 2,
        padding: 5,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',        
        borderBottomWidth: 1,
        borderColor: '#ccc',
        
    },
    header: {
        flexDirection: 'row',
        width: '100%',
        justifyContent: 'space-between',
        paddingVertical: 3,
        backgroundColor: '#6c80ad',
        borderColor: '#ffffff',
        borderBottomWidth: 1,
    },
    headerText: {
        flex: 1,
        textAlign: 'center',
        fontSize: 13,
        color: '#fff',
        borderRightWidth: 1,
        borderColor: '#FFFFFF',
        letterSpacing: 0.3, 

    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        borderBottomWidth: 1,
        borderColor: '#ccc',
    },

    detailsrow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        //paddingVertical: 3,
        borderBottomWidth: 0.5,
        borderColor: '#b9b9b9ff',
    },
    detailslabel: {
        width: '40%',
        fontSize: 15,
        color: '#3168ffff',
        fontWeight: '400',
        borderRightWidth: 0.5,
        borderColor: '#b9b9b9ff',
        paddingHorizontal: 5,
        paddingVertical: 3,
    },
    value: {
        width: '60%',
        fontSize: 15,
        color: '#333',
        textAlign: 'left',
        paddingHorizontal: 5,
        paddingVertical: 3,
    },
    cell: {
        flex: 1,
        backgroundColor: '#f5f5f5',       
        paddingRight: 5,
        paddingVertical: 5,
        paddingLeft: 5,
        borderRightWidth: 1,
        borderColor: '#ccc',
    },
    modalTitle: {
        fontSize: 14,
        fontWeight: '500',
        color: '#000',
        letterSpacing: 0.3, 

    },
    lovclose: {
        fontSize: 24,
        letterSpacing: 0.3, 
        backgroundColor: '#e4e4e4',
        textAlign: 'center',

    },
  
    bankItem: {
        fontSize: 16,
        padding: 10,
        borderBottomWidth: 1,
        borderColor: '#ccc',
    },
  
    name: {
        fontSize: 16,
        fontWeight: "600"
    },
    detailBox: {
        //padding: 10,
    },
    tableBox: {
        marginTop: 5,
        paddingHorizontal: 2,
         borderWidth: 1,
        borderColor: '#e2e2e2ff',
        backgroundColor: "#f4fbffff",
        borderRadius: 5,
    },
    title: {
        fontSize: 17,
        letterSpacing: 0.3,
        color: '#545454',
        fontWeight: "500"
    },
   
    image: {
        width: 150,
        height: 150,
        borderRadius: 10,
        marginTop: 10,
        //backgroundColor: "#c5c5c5ff",
    },
    captureBtn: {
        backgroundColor: "#f0b924ff",
        paddingRight: 36,
        marginTop: 15, 
        elevation: 5,
        borderRadius: 5, // Rounded corners
        elevation: 5,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between', 
        width: 200,
    },
    btn: {
        backgroundColor: "#208cf3",
        paddingRight: 10,
        //marginTop: 20, 
        //gap: 5,     
        borderRadius: 5, // Rounded corners
        elevation: 5,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',         
    },
    
    
    icon: {
        marginRight: 3, // Add some space around the icon
        color: '#ffffff',
        padding: 5,
        borderWidth: 1,
        borderRadius: 5,
        borderColor: '#fff',
        backgroundColor: '#9c9c9cff',
    },
    
    previewBox: {
      marginTop: 10,
      alignItems: "center",
    },
    previewTitle: {
      fontSize: 16,
      color: '#555555ff',
      fontWeight: "500",
      marginBottom: 10,
    },
    previewImage: {
      width: 220,
      height: 220,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: "#ccc",
    },
    retakeBtn: { backgroundColor: "#6e6d6bff", borderRadius: 6, elevation: 5, justifyContent: 'center', gap: 5,  alignItems: 'center', flexDirection: "row", 
    paddingRight: 10 },
    deleteBtn: { backgroundColor: "#7a7a7aff", borderRadius: 6, elevation: 5, justifyContent: 'center', gap: 5,  alignItems: 'center', flexDirection: "row", 
    paddingRight: 10 },
    actionRow: { flexDirection: "row", gap: 10, marginTop: 5, justifyContent: 'center', alignItems: 'center' },
    disabledBtn: {
      opacity: 0.5,
    },

    btnText: { color: "#fff", fontWeight: "400", fontSize: 15, },
    backBtn: {
      marginTop: 10,
      padding: 6,
      alignItems: "center",
      borderWidth: 0.5,
      borderColor: "#6b6b6bff",
      borderRadius: 60,
      width: 160,     
      //backgroundColor: "#dfdfdfff", 
      //elevation: 3,
    },
    flatListCustomer: {
        flexGrow: 1, // This makes the FlatList take the available space
        maxHeight: 350, // Set a maximum height if needed
        width: '100%',
        backgroundColor: '#fff',
    },
    uploadOverlay: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(0,0,0,0.4)",
      justifyContent: "center",
      alignItems: "center",
      zIndex: 999,
    },

});

export default CustomerImageManager;

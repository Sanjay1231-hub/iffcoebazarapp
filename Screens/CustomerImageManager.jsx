import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Modal, TextInput, ActivityIndicator, Alert, Image } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from "@expo/vector-icons";
import AlertWithIcon from '../Component/AlertWithIcon';


const CustomerImageManager = () => {
  const [customers, setCustomers] = useState([]);
  //const [loading, setLoading] = useState(true); // previou set
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
   const [imageBase64, setImageBase64] = useState(null);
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
      Alert.alert("Permission Required", "Camera access is required");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      base64: true,
      quality: 0.6,
    });

    if (result.canceled) return;

    const base64 = result.assets[0].base64;
    setImageBase64(base64);

    // Auto upload after capture
    await uploadImage(base64);

  } catch (e) {
    Alert.alert("Error", "Camera failed");
  }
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
    Alert.alert("Error", "Please select a customer and capture an image");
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
  }
};

  
   const handleSelectItem = (item) => {
        setSelectedItem(item);
        setModalVisible(false);
    };

    const hasImage =  selectedItem?.CUST_IMAGE_AVL === "Y";
 

  return (
    <View style={{ flex: 1, padding: 10 }}>
   
        <Text style={styles.label}>Filter Customer<Text style={styles.asterisk}>*</Text></Text>
        <View style={styles.modalContainer}>
            <TouchableOpacity style={styles.buttonLov} onPress={() => setModalVisible(true)}>
                <Ionicons name="search" size={22} color="#fff" />
            </TouchableOpacity>
            <TextInput
                style={[styles.textInput, { backgroundColor: '#f0f0f0', width: '100%', paddingLeft: 40 }]}
                placeholder="--Select--"
                value={selectedItem ? selectedItem.CNAME : '---Select---'}
                editable={false}
                allowFontScaling={false}
            />
            <TextInput
                style={[styles.textInput, { backgroundColor: '#f0f0f0', width: '100%', paddingLeft: 40, display: 'none' }]}
                placeholder="--Select--"
                value={selectedItem ? selectedItem.CUST_ID : '---Select---'}
                editable={false}
                allowFontScaling={false}
            />
            
        </View>
     
        {/* CUSTOMER DETAIL */}
        {selectedItem && (
        <View style={styles.detailBox}>
     
            <View style={styles.detailsrow}>
                <Text style={styles.detailslabel}>Father Name</Text>
                <Text style={styles.value}>{selectedItem?.FATHER?.trim() ? selectedItem.FATHER : ""}</Text>
            </View>

            <View style={styles.detailsrow}>
                <Text style={styles.detailslabel}>Mobile No</Text>               
                <Text style={styles.value}>{selectedItem?.PHONE?.trim() ? selectedItem.PHONE : ""}</Text>
            </View>

            <View style={styles.detailsrow}>
                <Text style={styles.detailslabel}>Village Name</Text>
                    <Text style={styles.value}>{selectedItem?.VILLAGE?.trim() ? selectedItem.VILLAGE : ""}</Text>
            </View>

            <View style={styles.detailsrow}>
                <Text style={styles.detailslabel}>State Name</Text>
                    <Text style={styles.value}>{selectedItem?.CENSUS_STATE_NAME?.trim() ? selectedItem.CENSUS_STATE_NAME : ""}</Text>
            </View>

          

            {hasImage ? (
            <>
                <Text style={{ color: "green", marginTop: 20 }}>
                Image Available
                </Text>
               
            </>
            ) : (
              <>
                <Text style={{ color: "red", marginTop: 20 }}>
                  Image Not Available
                </Text>
                <View style={{ justifyContent: 'center', alignItems: 'center', flexDirection: 'row', marginBottom: 10, paddingHorizontal: 5 }}>
                    <TouchableOpacity style={styles.captureBtn} onPress={pickImage}>
                        <Ionicons name="image" size={24} onPress={() => setModalVisible(false)} style={styles.icon}/>
                        <Text style={{ color: "#fff" }}>Capture & Upload Image</Text>
                    </TouchableOpacity>

                    {/* {imageBase64 && (
                        <TouchableOpacity style={styles.btn} onPress={uploadImage}>
                                <Ionicons name="exit" size={24} onPress={() => setModalVisible(false)} style={styles.icon1}/>
                        <Text style={{ color: "#fff" }}>Upload Image</Text>
                        </TouchableOpacity>
                    )} */}
                </View>
                
              </>
            )}

            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => setSelectedItem(null)}
            >
              <Text>Cancel</Text>
            </TouchableOpacity>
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
    </View>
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
        flex: 1,
        fontSize: 15,
        borderColor: '#ccc',
        borderWidth: 1,
        borderRadius: 4,
        paddingHorizontal: 8,
        //marginBottom: 2,
        height: 40,
        width: '100%',
        color: '#000',
        letterSpacing: 0.3, 
        lineHeight: 22,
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
        paddingVertical: 3,
        borderBottomWidth: 0.5,
        borderColor: '#ddd',
    },
    detailslabel: {
        width: '40%',
        fontSize: 16,
        color: '#6e6e6eff',
        fontWeight: '400',
    },
    value: {
        width: '60%',
        fontSize: 16,
        color: '#333',
        textAlign: 'right',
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
        padding: 20
    },
    title: {
        fontSize: 17,
        letterSpacing: 0.3,
        color: '#545454',
        fontWeight: "500"
    },
    title2: {
        fontSize: 17,
        color: '#2339ffff',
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
        paddingRight: 32,
        marginTop: 15, 
        elevation: 5,
        borderRadius: 5, // Rounded corners
        elevation: 5,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between', 
        width: 250,
    },
    btn: {
        backgroundColor: "#6f7172ff",
        paddingRight: 12,
        marginTop: 10, 
        elevation: 5,
        borderRadius: 5, // Rounded corners
        elevation: 5,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between', 
    },
    icon: {
        marginRight: 30, // Add some space around the icon
        color: '#ffffff',padding: 5,
        borderWidth: 1,
        borderRadius: 5,
        borderColor: '#fff',
        backgroundColor: '#f0ba0aff'
    },
    icon1: {
        marginRight: 30, // Add some space around the icon
        color: '#ffffff',padding: 5,
        borderWidth: 1,
        borderRadius: 5,
        borderColor: '#fff',
        backgroundColor: '#9c9c9cff'
    },
    backBtn: {
        marginTop: 15,
        padding: 10,
        alignItems: "center"
    },
    flatListCustomer: {
        flexGrow: 1, // This makes the FlatList take the available space
        maxHeight: 350, // Set a maximum height if needed
        width: '100%',
        backgroundColor: '#fff',
    },

});

export default CustomerImageManager;

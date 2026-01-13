import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Modal, TextInput, ActivityIndicator, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from "@expo/vector-icons";
import AlertWithIcon from '../Component/AlertWithIcon';

const CustomerImageManager = () => {
  const [customers, setCustomers] = useState([{
    SRNO: "1001",
    NAME: "Ramesh Kumar",
    phone: "9876543210",
    village: "Mathura",
    image: null
  },
  {
    SRNO: "1002",
    NAME: "Suresh Singh",
    phone: "9988776655",
    village: "Agra",
    image: null
  },
  {
    SRNO: "1003",
    NAME: "Amit Sharma",
    phone: "9123456789",
    village: "Delhi",
    image: null
  }]);
  //const [loading, setLoading] = useState(true); // previou set
  const [searchText, setSearchText] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
    const [alert, setAlert] = useState({ visible: false, title: "", message: "", type: "" }); 

  useEffect(() => {
    //fetchCustomers();
  }, []);

  const fetchCustomers = async () => {
    //setLoading(true);
    try {
      const loggedInEmpStore = await AsyncStorage.getItem('officeCode');
      const response = await fetch('https://ebazarapi.iffco.in/API', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: 'IEBL0001',
          apiId: '56',
          inApiParameters: [{ label: 'P_FSC_CD', value: loggedInEmpStore }],
        }),
      });
      const result = await response.json();
      const data = result.output || [];
      setCustomers(
        data.map(c => ({
          ...c,
          imageAvailable: !!c.IMAGE,
        }))
      );
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to fetch customers');
    } finally {
      //setLoading(false);
    }
  };

  const pickImage = async (customerId) => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Permission to access media library is required!');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({ base64: true, quality: 0.5 });
    if (!result.canceled) {
      const base64 = result.assets[0].base64;
      // Save image
      await uploadImage(customerId, base64);
    }
  };

  const uploadImage = async (customerId, base64) => {
    try {
      await fetch('https://ebazarapi.iffco.in/API', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: 'IEBL0001',
          apiId: '77',
          inApiParameters: [
            { label: 'P_CUST_ID', value: customerId },
            { label: 'P_IMAGE_BASE64', value: base64 },
          ],
        }),
      });
      Alert.alert('Success', 'Image uploaded successfully');
      fetchCustomers();
    } catch (err) {
      Alert.alert('Error', 'Failed to upload image');
    }
  };
   const captureImage = async () => {
    const res = await ImagePicker.launchCameraAsync({
      quality: 0.6,
      base64: true
    });

    if (!res.canceled) {
      selectedItem.image = res.assets[0].uri;     // save locally
      setList([...list]);
      alert("Image captured & saved");
    }
  };
  
   const handleSelectItem = (item) => {
        setSelectedItem(item);
        setModalVisible(false);
    };
  const filteredCustomers = searchText
    ? customers.filter(c => c.NAME?.toLowerCase().includes(searchText.toLowerCase()))
    : customers;

  return (
    <View style={{ flex: 1, padding: 10 }}>
        {/* <TouchableOpacity style={styles.filterButton} onPress={() => setFilterModal(true)}>
            <Text style={{ color: '#fff' }}>Filter Customer</Text>
        </TouchableOpacity> */}
        <Text style={styles.label}>Filter Customer<Text style={styles.asterisk}>*</Text></Text>
        <View style={styles.modalContainer}>
            <TouchableOpacity style={styles.buttonLov} onPress={() => setModalVisible(true)}>
                <Ionicons name="search" size={22} color="#fff" />
            </TouchableOpacity>
            <TextInput
                style={[styles.textInput, { backgroundColor: '#f0f0f0', width: '100%', paddingLeft: 40 }]}
                placeholder="--Select--"
                value={selectedItem ? selectedItem.NAME : '---Select---'}
                editable={false}
                allowFontScaling={false}
            />
            
        </View>
     
 {/* CUSTOMER DETAIL */}
        {selectedItem && (
        <View style={styles.detailBox}>
            <Text style={styles.title}>{selectedItem.NAME}</Text>
            <Text>Mobile: {selectedItem.phone}</Text>
            <Text>Village: {selectedItem.village}</Text>

            {selectedItem.image ? (
              <>
                <Text style={{ color: "green", marginTop: 10 }}>
                  Image Available
                </Text>
                <Image source={{ uri: selectedItem.image }} style={styles.image} />
              </>
            ) : (
              <>
                <Text style={{ color: "red", marginTop: 10 }}>
                  Image Not Available
                </Text>

                <TouchableOpacity style={styles.captureBtn} onPress={captureImage}>
                  <Text style={{ color: "#fff" }}>Capture & Upload Image</Text>
                </TouchableOpacity>
              </>
            )}

            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => setSelectedItem(null)}
            >
              <Text>Back</Text>
            </TouchableOpacity>
          </View>
    )}
        <Modal animationType="slide" transparent={true} visible={modalVisible} onRequestClose={() => setModalVisible(false)}>
            <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>Bank LOV</Text>
                        <Ionicons name="close" size={24} onPress={() => setModalVisible(false)} style={styles.lovclose} />
                    </View>
                    <View style={styles.header}>
                        <Text style={styles.headerText}>Customer Name</Text>
                    </View>
                    <FlatList
                        data={customers}
                        keyExtractor={(item) => item.NAME}
                        renderItem={({ item }) => (
                            <TouchableOpacity onPress={() => handleSelectItem(item)}>
                                <View style={styles.row}>
                                    <Text style={[styles.cell, { textAlign: 'left' }]}>{item.NAME}</Text>  
                                </View>
                                
                            </TouchableOpacity>
                        )}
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
  row: { flexDirection: 'row', justifyContent: 'space-between', padding: 10, borderBottomWidth: 1, borderColor: '#ccc' },
  customerName: { fontSize: 16, flex: 1 },
  uploadButton: { backgroundColor: '#208cf3', padding: 6, borderRadius: 5 },
  filterButton: { backgroundColor: '#28a745', padding: 10, borderRadius: 5, marginBottom: 10, alignItems: 'center' },
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#00000099' },
  modalContent: { width: '90%', backgroundColor: '#fff', padding: 20, borderRadius: 10 },
  searchInput: { borderWidth: 1, borderColor: '#ccc', borderRadius: 5, padding: 8, marginBottom: 10 },
  modalButton: { backgroundColor: '#208cf3', padding: 10, borderRadius: 5, alignItems: 'center' },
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
        width: '80%',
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
    fontSize: 18,
    fontWeight: "700"
  },
  image: {
    width: 150,
    height: 150,
    borderRadius: 10,
    marginTop: 10
  },
  captureBtn: {
    backgroundColor: "#1976d2",
    padding: 12,
    marginTop: 15,
    borderRadius: 8,
    alignItems: "center"
  },
  backBtn: {
    marginTop: 15,
    padding: 10,
    alignItems: "center"
  },

});

export default CustomerImageManager;

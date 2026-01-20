import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { formatDate } from '../../Component/utils';
import AlertWithIcon from '../../Component/AlertWithIcon';

const CashDepositApproval = () => {
  const [fromDate, setFromDate] = useState(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [cashDeposit, setCashDeposit] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
   const [alert, setAlert] = useState({ visible: false, title: "", message: "", type: "" });

  const formatDate = (date) => {  
    if (!date) return '--Select--';
    const day = String(date.getDate()).padStart(2, '0');
    const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const month = monthNames[date.getMonth()];
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
  };

  /* ================= FETCH DATA ================= */

  const fetchCashDeposit = useCallback(async (date) => {
    try {
      setLoading(true);
      const store = await AsyncStorage.getItem('officeCode');

      if (!store) throw new Error('Store not found! Login again');

      const payload = {
        token: 'IEBL0001',
        apiId: '56',
        inApiParameters: [
          { label: 'P_FSC_CD', value: store },
          { label: 'P_DTDEPOSIT', value: formatDate(date) },
        ],
      };

      const res = await fetch('https://ebazarapi.iffco.in/API', {
        method: 'POST',
        headers: {
              'Content-Type': 'application/json',
              'User-Agent': 'ReactNativeApp/1.0',
              'Accept': 'application/json',
            },
        body: JSON.stringify(payload),
      });

      const text = await res.text();
      const result = JSON.parse(text);

      if (!Array.isArray(result.output)) {
        throw new Error('No data found');
      }

      // add editable field
       const rows = (result.output || [])
        .filter(r => r.APPROVE_STORE === 'N')
        .map(r => ({
            ...r,
            approvedAmount: '', // ✅ safe
        }));

        setCashDeposit(rows);
    } catch (e) {
      setAlert({
        visible: true,
        title: 'Error',
        message: e.message,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, []);


  /* ================= SAVE ================= */ 

  const handleSave = async () => {
    const rowToSave = cashDeposit.find((r) => r.approvedAmount);

    if (!rowToSave) {
      //Alert.alert('Validation', 'Enter amount to save');
      setAlert({
        visible: true,
        title: 'Validation',
        message: 'Enter amount to save',
        type: 'warning',
      });
      return;
    }

    try {
      setSaving(true);
      const store = await AsyncStorage.getItem('officeCode');
      //console.log("rowToSave DTDEPOSIT date", rowToSave.DTDEPOSIT);   

      const payload = {
        token: 'IEBL0001',
        apiId: '57',
        inApiParameters: [
          { label: 'P_SRNO', value: rowToSave.SRNO },
          { label: 'P_FSC_CD', value: store },
          { label: 'P_DTDEPOSIT', value: rowToSave.DTDEPOSIT},
          { label: 'P_AMOUNT', value: rowToSave.approvedAmount },
        ],
      };

      //console.log("playload is", payload);

      const res = await fetch('https://ebazarapi.iffco.in/API', {
        method: 'POST',
         headers: {
              'Content-Type': 'application/json',
              'User-Agent': 'ReactNativeApp/1.0',
              'Accept': 'application/json',
            },
        body: JSON.stringify(payload),
      });

      const text = await res.text();
      const result = JSON.parse(text);

      setAlert({
        visible: true,
        title: 'Success',
        message: result.output?.OUT_PARAM_1 || 'Saved successfully',
        type: 'success',
      });

      fetchCashDeposit(fromDate);
      setFromDate(null);
    } catch (e) {
      setAlert({
        visible: true,
        title: 'Error',
        message: e.message,
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  /* ================= RENDER ================= */  

  const renderItem = ({ item, index }) => (
    <>
        <View style={styles.card}>
            <Text style={styles.label}>Bank Name</Text>
            <TextInput
            style={styles.readOnly}
            editable={false}
            value={`${item.DEPOSIT_ENTITY || ''}`}
            allowFontScaling={false}
            />
        </View>
     
        <View style={styles.card}>
            <Text style={styles.label}>Deposit Date</Text>
            <TextInput
            style={styles.readOnly}
            editable={false}
            value={item.DTDEPOSIT || ''}           
            allowFontScaling={false}
            />
        </View>
        
        <View style={styles.card}>
            <Text style={styles.label}>Deposited Amount</Text>
            <TextInput
            style={styles.readOnly}
            editable={false}
            value={item.AMOUNT?.toString() || '0'}
            allowFontScaling={false}
            />
        </View>
      
        <View style={styles.card}>
            <Text style={styles.label}>Enter Deposited Amount *</Text>           
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={item.approvedAmount}
              onChangeText={(text) => {
                const updated = [...cashDeposit];
                updated[index].approvedAmount = text;
                setCashDeposit(updated);
              }}
              // onFocus={() => {
              //   const updated = [...cashDeposit];
              //   if (updated[index].approvedAmount === item.AMOUNT?.toString()) {
              //     updated[index].approvedAmount = '';
              //     setCashDeposit(updated);
              //   }
              // }}
              placeholder="Enter Amount to confirm"
              placeholderTextColor="#a3a3a3"
              allowFontScaling={false}
            />

        </View>        
    </>
  );

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* <Text style={styles.title}>Cash Deposit Approval</Text> */}

      <Text style={styles.label}>Select Date *</Text>
      <TouchableOpacity onPress={() => setShowDatePicker(true)} style={styles.dateBtn}>
        <Text style={styles.dateText}>{formatDate(fromDate)}</Text>
      </TouchableOpacity>

      {showDatePicker && (
        <DateTimePicker
          //value={fromDate}
          value={fromDate || new Date()}
          mode="date"
          maximumDate={new Date()}
          onChange={(e, date) => {
            setShowDatePicker(false);
            if (date) {
              setFromDate(date);
              fetchCashDeposit(date);
            }
          }}
        />
      )}

      {loading ? (
        <ActivityIndicator size="large" />
      ) : (
        <FlatList
        data={cashDeposit}
        keyExtractor={(item) => item.SRNO}
        renderItem={renderItem}
        //contentContainerStyle={styles.container}
        scrollEnabled={false}
        />
      )}

      

      <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
        {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Save</Text>}
      </TouchableOpacity>

      <AlertWithIcon
        visible={alert.visible}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        onClose={() => setAlert({ visible: false })}
      />
    </ScrollView>
  );
};

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  container: { backgroundColor: '#fff',
    paddingHorizontal: 10,
    paddingBottom: 20,
    paddingTop: 10,
  },
  title: { fontSize: 18, fontWeight: 'bold', marginBottom: 12 },
  label: { 
    fontSize: 16,
    marginBottom: 5,
    color: '#424242',
    fontWeight: '400',
    letterSpacing: 0.3,  
    },
  dateBtn: {
    backgroundColor: '#f0f0f0',
    padding: 5,
    borderRadius: 5,
    marginBottom: 10,
    borderColor: '#ccc',
    borderWidth: 1,
  },
  dateText: {
    fontSize: 15,
    textAlign: 'center',
    letterSpacing: 0.3, 
  },
  card: {
    marginBottom: 10
  },
  readOnly: {
    backgroundColor: '#f2f2f2',
    borderWidth: 1,
    padding: 8,
    borderRadius: 5,
  },
  input: {
    fontSize: 15,
    borderColor: '#ccc',
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 10,
    marginBottom: 10,
    minHeight: 40,
  },
  saveBtn: {
     backgroundColor: '#208cf3',
      paddingVertical: 8,
      marginTop: 20,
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
  saveText: { color: '#fff', fontWeight: 'bold' },
});

export default CashDepositApproval;


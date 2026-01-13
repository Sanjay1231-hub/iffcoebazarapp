

import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView
} from "react-native";
import AsyncStorage from '@react-native-async-storage/async-storage';
import AlertWithIcon from '../../Component/AlertWithIcon';

const API_TOKEN = 'IEBL0001'; // Move to environment variable in production
const API_BASE_URL = process.env.API_URL || 'https://ebazarapi.iffco.in/API';

const formatIndianNumber = (num) => {
  if (!num) return "0";
  return Number(num).toLocaleString("en-IN", { maximumFractionDigits: 2 });
};

export default function CashApprovalScreen() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [alert, setAlert] = useState({ visible: false, title: "", message: "", type: "" });

  // 🔹 Load unapproved deposits
   

    const fetchData = async () => {
        try {
            setLoading(true);

            const loggedInEmpStore = await AsyncStorage.getItem('officeCode');

            const postData = {
            token: API_TOKEN,
            apiId: "56",
            inApiParameters: [
                { label: 'P_FSC_CD', value: loggedInEmpStore }
            ],
            };

            const response = await fetch(API_BASE_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'User-Agent': 'ReactNativeApp/1.0',
                'Accept': 'application/json',
            },
            body: JSON.stringify(postData),
            });

            const text = await response.text();

            // Safety: Sometimes API sends HTML
            if (text.trim().startsWith("<")) {
            throw new Error("Server returned HTML instead of JSON");
            }

            const result = JSON.parse(text);

            if (!Array.isArray(result?.output)) {
            throw new Error("Invalid API response");
            }

            // Normalize rows for UI
            const normalized = result.output.map(r => ({
            ...r,

            // This is the editable field in UI
            enteredAmount: String(r.AMOUNT ?? ""),

            // Track user edits
            isDirty: false,
            }));

            setData(normalized);

        } catch (error) {
            Alert.alert("Error", error.message || "Unable to load data");
        } finally {
            setLoading(false);
        }
        };

    useEffect(() => {
        fetchData();
        }, []); 




    // 🔹 Update amount per row
    const updateAmount = (srno, value) => {
        setData(prev =>
            prev.map(row =>
            row.SRNO === srno
                ? { ...row, enteredAmount: value, isDirty: true }
                : row
            )
        );
        };

        // 🔹 Save only filled rows
    const saveDeposits = async () => {
        const rowsToSave = data.filter(
        r => r.isDirty && r.enteredAmount !== ""
        );

        if (rowsToSave.length === 0) {
        Alert.alert("No Data", "Enter at least one amount");
        return;
        }

        setSaving(true);

        try {

            const postData = {
            token: API_TOKEN,
            apiId: "56",
            inApiParameters: [],
            };

            const response = await fetch(API_BASE_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'User-Agent': 'ReactNativeApp/1.0',
                'Accept': 'application/json',
            },
            body: JSON.stringify(postData),
            });

            const text = await response.text();

        await fetch(API_BASE_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(
            rowsToSave.map(r => ({
                depositId: r.SRNO,
                depositedAmount: r.enteredAmount
            }))
            )
        });

        Alert.alert("Success", "Deposits saved");
        fetchData();
        } catch {
        Alert.alert("Error", "Save failed");
        }

        setSaving(false);
    };


  // 🔹 Row UI
  const renderItem = ({ item }) => {
    return (
      <View style={styles.row}>
        <Text style={[styles.cell, { flex: 2, textAlign: "left" }]}>
          {item.BRANCH}
        </Text>
        <Text style={[styles.cell, { flex: 1.2, textAlign: "left" }]}>
          {item.DTDEPOSIT}
        </Text>

        <Text style={[styles.cell, { flex: 1, textAlign: "right" }]}>
          {formatIndianNumber(item.AMOUNT)}
        </Text>

        <TextInput
          style={[styles.cell, { flex: 1, backgroundColor: "#fff" }]}
          keyboardType="numeric"
          value={item.enteredAmount}
          onChangeText={v => updateAmount(item.SRNO, v)}
        />

      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Cash Deposit Approval</Text>

      {/* HEADER */}
      <View style={styles.header}>
        <Text style={[styles.headerCell, { flex: 2 }]}>Bank Name</Text>
        <Text style={[styles.headerCell, { flex: 1 }]}>Deposited Date</Text>
        <Text style={[styles.headerCell, { flex: 1.2 }]}>Deposited Amount (Bank)</Text>
        <Text style={[styles.headerCell, { flex: 1 }]}>Deposited Amount (Store)</Text>       
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#1c84f3" />
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => item.SRNO}
          renderItem={renderItem}
         
        />
      )}

      {/* SAVE BUTTON */}
      <TouchableOpacity
        style={styles.saveBtn}
        onPress={saveDeposits}
        disabled={saving}
      >
        {saving ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.saveText}>Save</Text>
        )}
      </TouchableOpacity>
      <AlertWithIcon
            visible={alert.visible}
            title={alert.title}
            message={alert.message}
            type={alert.type}
            onClose={() => setAlert({ ...alert, visible: false })}
        />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1,
     backgroundColor: "#fff",
      padding: 4 ,
    },

  title: { 
    fontSize: 16,
     fontWeight: "400",
      color: "#363636ff",
       marginBottom: 6,
     },

  row: { 
    flexDirection: "row",
     borderBottomWidth: 1,
      borderColor: "#ccc",
     },
  cell: { 
    flex: 1,
     textAlign: "right",
      padding: 6,
       borderRightWidth: 1,
        borderColor: "#ccc",
     },
  celllastchild: { 
    flex: 1,
     textAlign: "right",
      padding: 6,
     },

  header: { 
    flexDirection: "row",
     backgroundColor: "#6c80ad",
     },
  headerCell: { 
    flex: 1, 
    textAlign: "center", 
    color: "#fff", 
    padding: 6, 
    borderRightWidth: 1, 
    borderColor: "#ccc",
 },
  headerlastCell: { 
    flex: 1, 
    textAlign: "center",
     color: "#fff", 
     padding: 6,
     },


  saveBtn: { backgroundColor: '#208cf3',
    marginTop: 10,
    marginBottom: 20,
    borderRadius: 5,
    minHeight: 35,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 3,
},
  saveText: { color: '#fff',
    fontSize: 16,
    fontWeight: '400',
    letterSpacing: 0.3,  }
});

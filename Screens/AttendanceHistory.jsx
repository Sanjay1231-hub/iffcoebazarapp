import React, { useState, useEffect, useCallback } from 'react';
import { Alert, View, Text, FlatList, StyleSheet, ActivityIndicator, TouchableOpacity,  UIManager, Platform  } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AlertWithIcon from '../Component/AlertWithIcon';
import DateTimePicker from "@react-native-community/datetimepicker";

const API_BASE_URL = process.env.API_URL || 'https://ebazarapi.iffco.in/API';

export default function AttendanceHistory() {
    const [fromDate, setFromDate] = useState(new Date());
  const [toDate, setToDate] = useState(new Date());

  const [showFrom, setShowFrom] = useState(false);
  const [showTo, setShowTo] = useState(false);
  
    const [attendanceData, setAttendanceData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [alert, setAlert] = useState({ visible: false, title: "", message: "", type: "" });

    useEffect(() => {
        fetchAttendance();
        if (Platform.OS === 'android') {
  UIManager.setLayoutAnimationEnabledExperimental?.(true);
}
    }, []);
      
    const fetchAttendance = async () => {
        try {
            setLoading(true); // Start loader when fetch begins

            if (!fromDate) {
          setAlert({ visible: true, title: "Validation Error", message: "Please select a From Date.", type: "warning" });
          return;
        }
        
        if (!toDate) {
          setAlert({ visible: true, title: "Validation Error", message: "Please select a To Date.", type: "warning" });
          return;
        }

         if (toDate < fromDate) {
          setAlert({ visible: true, title: "Validation Error", message: "To Date must be more than From Date.", type: "warning" });
          return;
        }
        
            const loggedUser = await AsyncStorage.getItem('username');
        
            if (!loggedUser) {
            setAlert({
                visible: true,
                title: "Session Expired",
                message: "Please login again",
                type: "error"
            });
            return;
            }
        
            const postData = {
            token: "IEBL0001",
            apiId: "66",
            inApiParameters: [
                { label: 'P_EMPLOYEE_ID', value: loggedUser },
                { label: "P_FROM_ATT_DT", value: formatDate(fromDate) },
                { label: "P_TO_ATT_DT", value: formatDate(toDate) }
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
        
            if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
            }
        
            let result;
            try {
            result = JSON.parse(text);
            } catch (jsonError) {
            throw new Error('Invalid JSON response received from server.');
            }
        
            if (!result || typeof result !== 'object' || !Array.isArray(result.output)) {
            throw new Error('Unexpected or invalid data format received.');
            }
        
            //console.log('✅ OD history fetched:', result.output);
            setAttendanceData(result.output); // Update your state with fetched data
        
        } catch (error) {
            //console.error('❌ Fetch error:', error.message);
            setAlert({
            visible: true,
            title: "Fetch Error",
            message: error.message || "Failed to fetch OD history.",
            type: "error",
            });
        } finally {
            setLoading(false); // Stop loader
        }
    };    



    const formatDate = useCallback((date) => {
        const d = new Date(date);
        const day = String(d.getDate()).padStart(2, "0");
        const month = d.toLocaleString("en-GB", { month: "short" }).toUpperCase();
        const year = d.getFullYear();
        return `${day}-${month}-${year}`; // 01-MAR-2026
    });
    
const AttendanceItem = React.memo(({ item }) => {
  return (
    <View style={styles.card}>
      <Text style={styles.date}>{item.ATTENDANCE_DATE}</Text>

      <View style={styles.row}>
        <View style={styles.column}>
          <Text style={styles.label}>Punch In</Text>
          <Text style={styles.value}>{item.IN_TIME || "--"}</Text>
        </View>

        <View style={styles.column}>
          <Text style={styles.label}>Punch Out</Text>
          <Text style={styles.value}>{item.OUT_TIME || "--"}</Text>
        </View>

        
         <View style={styles.column}>
             <Text style={styles.label}>Status</Text>
             {/* <View style={[styles.statusBadge, getStatusStyle(item.STATUS)]}>
                <Text style={styles.statusText}>{item.STATUS}</Text>
            </View> */}
            <View style={[styles.statusBadge, STATUS_STYLES[item.STATUS] || { backgroundColor: "#999" }]}>
              <Text style={styles.statusText}>{item.STATUS}</Text>
            </View>
            </View>
      </View>
    </View>
  );
}, (prev, next) => prev.item.SNO === next.item.SNO);

   

   const renderItem = useCallback(({ item }) => {
    return <AttendanceItem item={item} />;
  }, []);


   const handleDateChange = (type, date) => {
    if (date) {
      if (type === 'from') {
        setFromDate(date);
        if (toDate && date > toDate) {
          setAlert({ visible: true, title: "Validation Error", message: "From Date must be less than To Date.", type: "warning" });

          setToDate(new Date()); // Reset toDate
        }
      } else {
        setToDate(date);
        if (fromDate && date < fromDate) {
          setAlert({ visible: true, title: "Validation Error", message: "To Date must be more than From Date.", type: "warning" });
          setToDate(new Date()); // Reset toDate
        }
      }
    }
  };

  const ITEM_HEIGHT = 100;

  const STATUS_STYLES = {
  Present: { backgroundColor: "#4CAF50" },
  Absent: { backgroundColor: "#F44336" },
  default: { backgroundColor: "#999" },
  "Missed Punch Out": { backgroundColor: "#FF9800" },
};

  return (
    <View style={styles.container}>
      

        {loading && (
            <View style={styles.loaderOverlay}>
                <ActivityIndicator size="large" color="#f0831e" />
                <Text style={{ marginTop: 10 }}>Loading attendance...</Text>
            </View>
            )}
         
  {/* ---------- DATE FILTER ---------- */}
      <View style={styles.filterContainer}>

        {/* FROM DATE */}
        <Text style={styles.dtlabel}>From<Text style={styles.asterisk}>*</Text></Text>
        <TouchableOpacity
          style={styles.dateBox}
          onPress={() => setShowFrom(true)}
        >
          <Text style={styles.dateText}>
            {formatDate(fromDate)}
          </Text>
        </TouchableOpacity>

        {/* TO DATE */}
        <Text style={styles.dtlabel}>To<Text style={styles.asterisk}>*</Text></Text>
        <TouchableOpacity
          style={styles.dateBox}
          onPress={() => setShowTo(true)}
        >
          <Text style={styles.dateText}>
            {formatDate(toDate)}
          </Text>
        </TouchableOpacity>

     

        <TouchableOpacity
        style={[styles.applyBtn, loading && { opacity: 0.6 }]}
        onPress={fetchAttendance}
        disabled={loading}
        >
        {loading ? (
            <ActivityIndicator color="#fff" />
        ) : (
            <Text style={{ color: "#fff", fontWeight: "600" }}>Apply</Text>
        )}
        </TouchableOpacity>

      </View>

      {/* DATE PICKERS */}
      {showFrom && (
        <DateTimePicker
          value={fromDate || new Date()}
          mode="date"
          display="default"
        //   onChange={(e, selected) => {
        //     setShowFrom(false);
        //     if (selected) setFromDate(selected);
        //   }}

        onChange={(e, date) => { setShowFrom(false); handleDateChange('from', date); }}
        />
      )}

      {showTo && (
        <DateTimePicker
          value={toDate || new Date()}
          mode="date"
          display="default"
          onChange={(e, date) => { setShowTo(false); handleDateChange('to', date); }}
        />
      )}
    
    


<FlatList
  data={attendanceData}
  keyExtractor={(item) => item.SNO.toString()}
  renderItem={renderItem}
  //showsVerticalScrollIndicator={false}
  ListEmptyComponent={<Text style={styles.noData}>No records found</Text>}
  //style={{borderColor: '#ccc', borderWidth: 1, height: 'auto' }}
  contentContainerStyle={styles.listContainer}
getItemLayout={(data, index) => ({
    length: ITEM_HEIGHT,
    offset: ITEM_HEIGHT * index,
    index,
  })}
  initialNumToRender={8}
maxToRenderPerBatch={5}
windowSize={3}
removeClippedSubviews={true}
  
/>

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

/* ---------- STATUS COLOR ---------- */

const getStatusStyle = (status) => {
  switch (status) {
    case "Present":
      return { backgroundColor: "#4CAF50" };
    case "Absent":
      return { backgroundColor: "#F44336" };
    case "Missed Punch Out":
      return { backgroundColor: "#FF9800" };
    default:
      return { backgroundColor: "#999" };
  }
};

/* ---------- STYLES ---------- */

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: "#F5F7FB",
    padding: 12
  },

  header: {
    fontSize: 18,
    fontWeight: "400",
    marginBottom: 10
  },

  /* FILTER */
  filterContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 15,
    justifyContent: "space-between"
  },
  dtlabel: {
    fontSize: 13,
    color: "#424242",
    fontWeight: '400',
    letterSpacing: 0.3, 
  },
  asterisk: {
    color: 'red',
    fontSize: 16,
    letterSpacing: 0.3, 
  },

  dateBox: {
    backgroundColor: "#fff",
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderRadius: 4,
    elevation: 1,   
  },

  dateText: {
    fontSize: 14,   
  },

  applyBtn: {
    backgroundColor: "#007bff",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4
  },

  /* CARD */
  card: {
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 6,
    marginBottom: 8,
    //elevation: 1,
  },

  date: {
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 8,
    color: "#555",
    textAlign: "center",   // 👈 add this
    },

  row: {
    flexDirection: "row",  
  },

  column: {
    flex: 1,
  },

  label: {
    fontSize: 12,
    color: "#888",
  },

  value: {
    fontSize: 15,
    fontWeight: "500",
    color: "#333333",
  },

  statusBadge: {
    marginTop:0,
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
    //elevation: 1,
  },

  statusText: {
    color: "#fff",
    fontSize: 12,    
  },
  loaderOverlay: {
  position: "absolute",
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: "rgba(255,255,255,0.7)",
  justifyContent: "center",
  alignItems: "center",
  zIndex: 1000,
},

noData: {
  textAlign: "center",
  marginTop: 30,
  color: "#888",
},
listContainer: {
  // paddingBottom: 60,
  paddingHorizontal: 10,
  paddingVertical: 10,
  // height: 'auto',
}

});
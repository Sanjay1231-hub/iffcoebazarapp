import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Alert  } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons, AntDesign } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

const HomeButton = ({ onPress, children, icon }) => (
  <TouchableOpacity onPress={onPress} style={styles.button}>  
    <View style={styles.content}>      
        {icon && <AntDesign  name={icon} size={24} style={styles.icon} />}      
        {children} 
    </View>    
  </TouchableOpacity>
);

function Home() { 
  const navigation = useNavigation();
  const [loggedUser, setLoggedUser] = useState(null);   
  const [loggedEmpRole, setLoggedEmpRole] = useState(null);
  const rolesForODApply       = ["HO", "STORE", "HELPER"];   // allowed roles
  const rolesForApproval      = ["IF", "RM"];      // verified roles
  const rolesForBazarSoft     = ["STORE"];         // only store


  useEffect(() => {
    // load once on mount
    AsyncStorage.getItem('username')
      .then(user => {
        setLoggedUser(user);
      })
      .catch(err => {
        //console.error('Failed to load username', err);
      });
  }, []);

  useEffect(() => {
    // load once on mount
    AsyncStorage.getItem('empRole')
      .then(userOffice => {
        setLoggedEmpRole(userOffice);
      })
      .catch(err => {
        //console.error('Failed to load Employee Role', err);
      });
  }, []);

  const navigateToScreen = (screenName) => {
    navigation.navigate(screenName);
  };
  
  return (
<View style={{ flex: 1 }}>

 <ScrollView
    showsVerticalScrollIndicator={false}
    contentContainerStyle={styles.container}
  >
      <View style={styles.HeadingContainer}>
        <View style={styles.HeadingText}>
          <View style={styles.line} />
            <Text style={styles.text}>Attendance Dashboard</Text>
        </View>        
      </View>

      <View style={styles.buttonContainer}>    
        <View style={styles.buttonGrid}>        
          

          {rolesForODApply.includes(loggedEmpRole) && loggedEmpRole == "HO" && (
             <View style={styles.containerbutton}>
              <HomeButton onPress={() => navigateToScreen("LocationScreen")} title="LocationScreen" icon="robot">
              </HomeButton>
              <Text style={styles.buttonText}>Register Your Face</Text>
            </View>
          )}  
      
          {rolesForODApply.includes(loggedEmpRole) && loggedEmpRole == "HO" && (
             <View style={styles.containerbutton}>
              <HomeButton onPress={() => navigateToScreen("LiveAttendence")} title="LiveAttendence" icon="clock-circle">
              </HomeButton>
              <Text style={styles.buttonText}>Punch Attendance</Text>
            </View>
          )}  

          

          {rolesForODApply.includes(loggedEmpRole) && loggedEmpRole == "HO" && (
             <View style={styles.containerbutton}>
              <HomeButton onPress={() => navigateToScreen("AzLocationScreen")} title="AzLocationScreen" icon="audit">
              </HomeButton>
              <Text style={styles.buttonText}>Register Azureperson</Text>
            </View>
          )}  

          {rolesForODApply.includes(loggedEmpRole) && loggedEmpRole == "HO" && (
             <View style={styles.containerbutton}>
              <HomeButton onPress={() => navigateToScreen("PunchAttendanceScreen")} title="PunchAttendanceScreen" icon="eye">
              </HomeButton>
              <Text style={styles.buttonText}>AzurePunch Attendance</Text>
            </View>
          )}  

           {rolesForODApply.includes(loggedEmpRole) && loggedEmpRole == "HO" && (
             <View style={styles.containerbutton}>
              <HomeButton onPress={() => navigateToScreen("AttendanceHistory")} title="Attendance History" icon="history">
              </HomeButton>
              <Text style={styles.buttonText}>Attendance History</Text>
            </View>
          )} 


          {rolesForODApply.includes(loggedEmpRole) && loggedEmpRole == "HO" && (
             <View style={styles.containerbutton}>
              <HomeButton onPress={() => navigateToScreen("FacesetLocationScreen")} title="FacesetLocationScreen" icon="cloud-upload">
              </HomeButton>
              <Text style={styles.buttonText}>Register FaceSet</Text>
            </View>
          )}  

          {rolesForODApply.includes(loggedEmpRole) && loggedEmpRole == "HO" && (
             <View style={styles.containerbutton}>
              <HomeButton onPress={() => navigateToScreen("FacesetLiveAttendence")} title="FacesetLiveAttendence" icon="environment">
              </HomeButton>
              <Text style={styles.buttonText}>Mark Attendance</Text>
            </View>
          )}  

          {/* {rolesForODApply.includes(loggedEmpRole) && loggedEmpRole == "HO" && (
             <View style={styles.containerbutton}>
              <HomeButton onPress={() => navigateToScreen("AIAgentScreen")} title="AIAgentScreen" icon="environment">
              </HomeButton>
              <Text style={styles.buttonText}>AI Agent Screen</Text>
            </View>
          )}   */}

          {/* {rolesForODApply.includes(loggedEmpRole) && loggedEmpRole == "HO" && (
             <View style={styles.containerbutton}>
              <HomeButton onPress={() => navigateToScreen("AttendanceHistoryScreen")} title="Attendance History Screen" icon="book">
              </HomeButton>
              <Text style={styles.buttonText}>Attendance History</Text>
            </View>
          )}   */}

        
        </View> 
      </View>

    </ScrollView>  
</View>
      
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#ffffff',
    paddingTop: 2,
    paddingHorizontal: 10,
    paddingBottom: 120,
  },   
  button: {   
    width: 50,
    height: 50,
    borderRadius: 22,    
    backgroundColor: '#fcfeff',
    //backgroundColor: '#1c84f3',
    justifyContent: 'center',
    alignItems: 'center',   
    // Shadow for iOS
    shadowColor: '#000', // Color of the shadow
    shadowOffset: { width: 2, height: 4}, // Shadow offset (x, y)
    shadowOpacity: 0.1, // Transparency of the shadow
    shadowRadius: 5, // Blur effect of the shadow    
    // Shadow for Android
    elevation: 1, // Elevation for Android shadow
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {    
    color: '#3d89fc',  
    //color: '#ffffffff',  
  }, 
  HeadingContainer: {
    flexDirection: 'row',
    justifyContent: 'center',  
    width: '100%',
    paddingHorizontal: 10,
    marginVertical: 2,    
  },
  HeadingText: { 
    width: '100%',  
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',   
    
  }, 
  
  text: {
    fontSize: 15,
    fontWeight: 400,
    position: 'relative',
    zIndex: 1, // Ensures text is above the line
    //backgroundColor: '#5a8ed1', 
    backgroundColor: '#ffffff', 
    paddingHorizontal: 18,  
    color: '#424242',
    fontWeight: '500',
    letterSpacing: 0.3, 
    borderRadius: 50,
    borderWidth: 1, 
    //borderColor: '#5a8ed1',
    borderColor: '#eeeeeeff',
  },
  line: {
    position: 'absolute',
    width: '100%',
    height: 1,
    backgroundColor: '#eeeeeeff',
    bottom: 10, // Adjust distance from text
  }, 
  containerbutton: {    
    alignItems: 'center',
    width: '25%',   
    justifyContent: 'flex-start',
    marginVertical: 5,
    //height: 100,
  },
  buttonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: '100%',   
    justifyContent: 'flex-start',
   
  },
  buttonContainer: {
     marginVertical: 10,
    flexDirection: 'row',
    width: '100%',
    marginBottom: 5, 
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 13,
    borderWidth: 1, 
    //borderColor: '#5a8ed1', 
    borderColor: '#eeeeeeff', 
    backgroundColor: '#ffffff',
  },
  buttonText: {
    textAlign: 'center',
    color: '#424242',   
    fontSize: 13,
    fontWeight: '400',
    marginTop: 5,
    letterSpacing: 0.3,
  },   
  
});

export default Home;

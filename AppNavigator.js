import React from 'react';
//import { View, TouchableOpacity } from 'react-native';
//import Ionicons from '@expo/vector-icons/Ionicons';
import { createStackNavigator } from '@react-navigation/stack';
import { NavigationContainer } from '@react-navigation/native';
import { navigationRef } from './Component/navigationService';
import Header from './Component/Header';
import Home from './Screens/Home'; // Import your home screen

import LoginPage from './Screens/LoginPage';

import LocationScreen from './Screens/RegisterYourself/LocationScreen';
import FaceRegisterScreen from './Screens/RegisterYourself/FaceRegisterScreen';
import LiveAttendence from './Screens/Attendence/LiveAttendence';
import LivenessScreen from './Screens/Attendence/LivenessScreen';
import LivenessCapture from './Screens/RegisterYourself/LivenessCapture';
import AttendanceHistory from './Screens/AttendanceHistory';
import AttendanceHistoryScreen from './Screens/AttendanceHistoryScreen';
import CreateFaceset from './Screens/AzRegisterFace/CreateFaceset';
import AzLocationScreen from './Screens/AzRegisterFace/AzLocationScreen';
import PunchAttendanceScreen from './Screens/AzAttendance/PunchAttendanceScreen';
import AzLivenessCapture from './Screens/AzRegisterFace/AzLivenessCapture';
import AzLivenessScreen from './Screens/AzAttendance/AzLivenessScreen';
import AddFacesetScreen from './Screens/AddFaceset/AddFacesetScreen';
import FacesetLivenessCapture from './Screens/AddFaceset/FacesetLivenessCapture';
import FacesetLocationScreen from './Screens/AddFaceset/FacesetLocationScreen';
import FacesetLiveAttendence from './Screens/AddFacesetAttendance/FacesetLiveAttendence';
import FacesetLivenessScreen from './Screens/AddFacesetAttendance/FacesetLivenessScreen';
import AIAgentScreen from './Screens/AIAgentScreen';
import AzzureCapture from './Screens/AzRegisterFace/AzzureCapture';


const Stack = createStackNavigator();

const AppNavigator = ({ onLogout, userType }) => {
  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator
        initialRouteName="Home"
        //initialRouteName={userType === 'FRANCHISE' ? 'FranchisePage' : 'Home'} // Conditionally set initial route based on userType
        screenOptions={{
          headerStyle: {
            height: 80,
            backgroundColor: '#3d89fc', // Background color
            shadowColor: '#000', // Color of the shadow
            shadowOffset: { width: 0, height: 4 }, // Shadow offset (x, y)
            shadowOpacity: 0.1, // Transparency of the shadow
            shadowRadius: 5, // Blur effect of the shadow
            elevation: 5, // Elevation for Android shadow
            borderBottomWidth: 1, // Add bottom border for a clean line
            borderBottomColor: '#ccc', // Bottom border color            
          },
          headerTintColor: '#fff', // Header text color
          headerTitleStyle: {
            fontSize: 17,
            fontWeight: '300', // Font weight for title
            letterSpacing: 0.3,
            //lineHeight: 20,
          },
          //headerBackTitleVisible: false, // Hide back title text (iOS only)
          //headerTitleAlign: 'center', // Center the title (default is left-aligned)
          //headerShadowVisible: true, // Enable shadow in header (default on Android)
          //headerBackButtonDisplayMode: 'minimal',
          headerShown: true, // Hide the default header
          // headerRight: () => (
          //   <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 15 }}>
          //     {/* Notification Icon */}
          //     <TouchableOpacity style={{ marginRight: 15 }}>
          //       <Ionicons name="notifications-outline" size={24} color="#fff" />
          //     </TouchableOpacity>
          
          //     {/* Logout Button */}
          //     <TouchableOpacity onPress={onLogout}>
          //       <Ionicons name="log-out-outline" size={24} color="#fff" />
          //     </TouchableOpacity>
          //   </View>
          // ),
          // headerLeft: () => (
          //   // Optional: Add custom icon or button to the left of the header
          //   <TouchableOpacity style={{ marginLeft: 15 }}>
          //     <Ionicons name="menu-outline" size={24} color="#fff" />
          //   </TouchableOpacity>
          // ),
        }}

      >
        <Stack.Screen name="Home" component={Home} options={{
            header: () => <Header onLogout={onLogout} />, // Custom header with logout
          }}
        />        
      
        <Stack.Screen name="LoginPage" component={LoginPage} options={{ title: 'Login' }} />     
        <Stack.Screen name="LocationScreen" component={LocationScreen} options={{ title: 'Location Screen' }} />  
        <Stack.Screen name="FaceRegisterScreen" component={FaceRegisterScreen} options={{ title: 'FaceRegister Screen' }} />  
        <Stack.Screen name="LivenessCapture" component={LivenessCapture} options={{ title: 'Liveness Capture Screen' }} />  
        <Stack.Screen name="LiveAttendence" component={LiveAttendence} options={{ title: 'Live Attendence' }} />  
        <Stack.Screen name="LivenessScreen" component={LivenessScreen} options={{ title: 'Live Photo Capture Screen' }} />  
        <Stack.Screen name="AttendanceHistory" component={AttendanceHistory} options={{ title: 'Attendance History' }} />        
        <Stack.Screen name="AttendanceHistoryScreen" component={AttendanceHistoryScreen} options={{ title: 'Attendance History' }} />  
        <Stack.Screen name="CreateFaceset" component={CreateFaceset} options={{ title: 'Register your face' }} />  
        <Stack.Screen name="AzLocationScreen" component={AzLocationScreen} options={{ title: 'Verify Location' }} />  
        <Stack.Screen name="PunchAttendanceScreen" component={PunchAttendanceScreen} options={{ title: 'Punch Attendance' }} />  
        <Stack.Screen name="AzLivenessCapture" component={AzLivenessCapture} options={{ title: 'Azzure Liveness Capture' }} />  
        <Stack.Screen name="AzLivenessScreen" component={AzLivenessScreen} options={{ title: 'Azzure Liveness Screen' }} />  
        <Stack.Screen name="FacesetLocationScreen" component={FacesetLocationScreen} options={{ title: 'Faceset Location Screen' }} />  
        <Stack.Screen name="AddFacesetScreen" component={AddFacesetScreen} options={{ title: 'Add Faceset Screen' }} />  
        <Stack.Screen name="FacesetLivenessCapture" component={FacesetLivenessCapture} options={{ title: 'Faceset Liveness Capture' }} />  
        <Stack.Screen name="FacesetLiveAttendence" component={FacesetLiveAttendence} options={{ title: 'Faceset Liveness Attendance' }} />  
        <Stack.Screen name="FacesetLivenessScreen" component={FacesetLivenessScreen} options={{ title: 'Faceset Liveness Screen' }} />  
        <Stack.Screen name="AIAgentScreen" component={AIAgentScreen} options={{ title: 'AI Agent Screen' }} />  
        <Stack.Screen name="AzzureCapture" component={AzzureCapture} options={{ title: 'Azzure Capture' }} />  

      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;

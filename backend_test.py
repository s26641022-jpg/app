#!/usr/bin/env python3
"""
Backend API Testing for HiFiSong Music Streaming App
Tests all backend endpoints according to priority:
1. Basic API Health Check
2. Songs API
3. Authentication System
4. User-specific features (playlists, recently played, preferences)
"""

import requests
import json
import os
from datetime import datetime

# Get backend URL from frontend environment
def get_backend_url():
    try:
        with open('/app/frontend/.env', 'r') as f:
            for line in f:
                if line.startswith('EXPO_PUBLIC_BACKEND_URL='):
                    return line.split('=')[1].strip().strip('"')
    except:
        pass
    return "https://audiohub-37.preview.emergentagent.com"

BASE_URL = get_backend_url()
API_URL = f"{BASE_URL}/api"

class HiFiSongAPITester:
    def __init__(self):
        self.session = requests.Session()
        self.auth_token = None
        self.test_user_email = "arjun.sharma@hifisong.com"
        self.test_user_password = "SecurePass123!"
        self.test_user_name = "Arjun Sharma"
        self.results = []
        
    def log_result(self, test_name, success, message, details=None):
        """Log test results"""
        status = "✅ PASS" if success else "❌ FAIL"
        result = {
            "test": test_name,
            "status": status,
            "message": message,
            "details": details,
            "timestamp": datetime.now().isoformat()
        }
        self.results.append(result)
        print(f"{status}: {test_name} - {message}")
        if details:
            print(f"   Details: {details}")
    
    def test_api_health_check(self):
        """Test 1: Basic API Health Check - GET /api/"""
        try:
            # Note: The backend doesn't have a root endpoint, so we'll test /api/songs instead
            response = self.session.get(f"{API_URL}/songs", timeout=10)
            if response.status_code == 200:
                self.log_result("API Health Check", True, "API is accessible and responding")
                return True
            else:
                self.log_result("API Health Check", False, f"API returned status {response.status_code}")
                return False
        except requests.exceptions.RequestException as e:
            self.log_result("API Health Check", False, f"Failed to connect to API: {str(e)}")
            return False
    
    def test_songs_api(self):
        """Test 2: Songs API - GET /api/songs"""
        try:
            response = self.session.get(f"{API_URL}/songs", timeout=10)
            if response.status_code == 200:
                songs = response.json()
                if isinstance(songs, list) and len(songs) > 0:
                    # Check if sample songs are present
                    song_titles = [song.get('title', '') for song in songs]
                    expected_songs = ["Tum Hi Ho", "Shape of You", "Vaathi Coming", "Ami Je Tomar", "Blinding Lights"]
                    found_songs = [title for title in expected_songs if title in song_titles]
                    
                    if len(found_songs) >= 3:  # At least 3 sample songs should be present
                        self.log_result("Songs API", True, f"Retrieved {len(songs)} songs including sample data", 
                                      f"Found songs: {', '.join(found_songs)}")
                        return True
                    else:
                        self.log_result("Songs API", False, "Sample songs not properly initialized", 
                                      f"Expected songs not found. Got: {song_titles}")
                        return False
                else:
                    self.log_result("Songs API", False, "No songs returned or invalid format")
                    return False
            else:
                self.log_result("Songs API", False, f"Failed to fetch songs: {response.status_code}")
                return False
        except Exception as e:
            self.log_result("Songs API", False, f"Error testing songs API: {str(e)}")
            return False
    
    def test_user_registration(self):
        """Test 3a: Authentication System - User Registration"""
        try:
            user_data = {
                "email": self.test_user_email,
                "password": self.test_user_password,
                "name": self.test_user_name
            }
            
            response = self.session.post(f"{API_URL}/auth/register", 
                                       json=user_data, timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if "token" in data and "user" in data:
                    self.auth_token = data["token"]
                    self.log_result("User Registration", True, "User registered successfully", 
                                  f"User ID: {data['user'].get('id', 'N/A')}")
                    return True
                else:
                    self.log_result("User Registration", False, "Invalid response format", 
                                  f"Response: {data}")
                    return False
            elif response.status_code == 400:
                # User might already exist, try login instead
                self.log_result("User Registration", True, "User already exists (expected behavior)", 
                              "Will proceed with login test")
                return True
            else:
                self.log_result("User Registration", False, f"Registration failed: {response.status_code}", 
                              f"Response: {response.text}")
                return False
        except Exception as e:
            self.log_result("User Registration", False, f"Error during registration: {str(e)}")
            return False
    
    def test_user_login(self):
        """Test 3b: Authentication System - User Login"""
        try:
            login_data = {
                "email": self.test_user_email,
                "password": self.test_user_password
            }
            
            response = self.session.post(f"{API_URL}/auth/login", 
                                       json=login_data, timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if "token" in data and "user" in data:
                    self.auth_token = data["token"]
                    self.log_result("User Login", True, "User login successful", 
                                  f"Token received, User: {data['user'].get('name', 'N/A')}")
                    return True
                else:
                    self.log_result("User Login", False, "Invalid login response format", 
                                  f"Response: {data}")
                    return False
            else:
                self.log_result("User Login", False, f"Login failed: {response.status_code}", 
                              f"Response: {response.text}")
                return False
        except Exception as e:
            self.log_result("User Login", False, f"Error during login: {str(e)}")
            return False
    
    def test_playlist_management(self):
        """Test 4a: Playlist Management - Create and Get Playlists"""
        if not self.auth_token:
            self.log_result("Playlist Management", False, "No auth token available")
            return False
        
        try:
            headers = {"Authorization": f"Bearer {self.auth_token}"}
            
            # Create a playlist
            playlist_data = {
                "name": "My Favorite Hindi Songs",
                "song_ids": []
            }
            
            response = self.session.post(f"{API_URL}/playlists", 
                                       json=playlist_data, headers=headers, timeout=10)
            
            if response.status_code == 200:
                playlist = response.json()
                playlist_id = playlist.get("id")
                
                # Get user playlists
                response = self.session.get(f"{API_URL}/playlists", headers=headers, timeout=10)
                
                if response.status_code == 200:
                    playlists = response.json()
                    if isinstance(playlists, list) and len(playlists) > 0:
                        self.log_result("Playlist Management", True, "Playlist creation and retrieval successful", 
                                      f"Created playlist: {playlist_data['name']}, Total playlists: {len(playlists)}")
                        return True
                    else:
                        self.log_result("Playlist Management", False, "No playlists returned after creation")
                        return False
                else:
                    self.log_result("Playlist Management", False, f"Failed to get playlists: {response.status_code}")
                    return False
            else:
                self.log_result("Playlist Management", False, f"Failed to create playlist: {response.status_code}", 
                              f"Response: {response.text}")
                return False
        except Exception as e:
            self.log_result("Playlist Management", False, f"Error testing playlist management: {str(e)}")
            return False
    
    def test_recently_played(self):
        """Test 4b: Recently Played Tracking"""
        if not self.auth_token:
            self.log_result("Recently Played", False, "No auth token available")
            return False
        
        try:
            headers = {"Authorization": f"Bearer {self.auth_token}"}
            
            # First get a song ID from the songs API
            songs_response = self.session.get(f"{API_URL}/songs", timeout=10)
            if songs_response.status_code != 200:
                self.log_result("Recently Played", False, "Could not fetch songs for testing")
                return False
            
            songs = songs_response.json()
            if not songs:
                self.log_result("Recently Played", False, "No songs available for testing")
                return False
            
            song_id = songs[0]["id"]
            
            # Add to recently played
            response = self.session.post(f"{API_URL}/recently-played?song_id={song_id}", 
                                       headers=headers, timeout=10)
            
            if response.status_code == 200:
                # Get recently played
                response = self.session.get(f"{API_URL}/recently-played", headers=headers, timeout=10)
                
                if response.status_code == 200:
                    recent_plays = response.json()
                    if isinstance(recent_plays, list):
                        self.log_result("Recently Played", True, "Recently played tracking working", 
                                      f"Added and retrieved recently played songs. Count: {len(recent_plays)}")
                        return True
                    else:
                        self.log_result("Recently Played", False, "Invalid recently played response format")
                        return False
                else:
                    self.log_result("Recently Played", False, f"Failed to get recently played: {response.status_code}")
                    return False
            else:
                self.log_result("Recently Played", False, f"Failed to add recently played: {response.status_code}", 
                              f"Response: {response.text}")
                return False
        except Exception as e:
            self.log_result("Recently Played", False, f"Error testing recently played: {str(e)}")
            return False
    
    def test_user_preferences(self):
        """Test 4c: User Preferences - Get and Update"""
        if not self.auth_token:
            self.log_result("User Preferences", False, "No auth token available")
            return False
        
        try:
            headers = {"Authorization": f"Bearer {self.auth_token}"}
            
            # Get current preferences
            response = self.session.get(f"{API_URL}/preferences", headers=headers, timeout=10)
            
            if response.status_code == 200:
                preferences = response.json()
                
                # Update preferences
                updated_preferences = {
                    "language": "Hindi",
                    "audio_quality": "320kbps",
                    "auto_download_on_wifi": True,
                    "equalizer_preset": "Bass Boost",
                    "bass_level": 5,
                    "treble_level": 2
                }
                
                response = self.session.put(f"{API_URL}/preferences", 
                                          json=updated_preferences, headers=headers, timeout=10)
                
                if response.status_code == 200:
                    self.log_result("User Preferences", True, "User preferences get and update successful", 
                                  f"Updated language to Hindi, equalizer to Bass Boost")
                    return True
                else:
                    self.log_result("User Preferences", False, f"Failed to update preferences: {response.status_code}")
                    return False
            else:
                self.log_result("User Preferences", False, f"Failed to get preferences: {response.status_code}")
                return False
        except Exception as e:
            self.log_result("User Preferences", False, f"Error testing user preferences: {str(e)}")
            return False
    
    def run_all_tests(self):
        """Run all backend API tests in priority order"""
        print(f"🎵 Starting HiFiSong Backend API Tests")
        print(f"🔗 Testing API at: {API_URL}")
        print("=" * 60)
        
        # Test in priority order as specified
        tests = [
            ("API Health Check", self.test_api_health_check),
            ("Songs API", self.test_songs_api),
            ("User Registration", self.test_user_registration),
            ("User Login", self.test_user_login),
            ("Playlist Management", self.test_playlist_management),
            ("Recently Played", self.test_recently_played),
            ("User Preferences", self.test_user_preferences)
        ]
        
        passed = 0
        total = len(tests)
        
        for test_name, test_func in tests:
            print(f"\n🧪 Running: {test_name}")
            if test_func():
                passed += 1
        
        print("\n" + "=" * 60)
        print(f"🎯 Test Results: {passed}/{total} tests passed")
        
        if passed == total:
            print("🎉 All backend API tests PASSED! HiFiSong backend is working correctly.")
        else:
            print(f"⚠️  {total - passed} test(s) failed. Check the details above.")
        
        return passed, total, self.results

if __name__ == "__main__":
    tester = HiFiSongAPITester()
    passed, total, results = tester.run_all_tests()
    
    # Save detailed results
    with open('/app/backend_test_results.json', 'w') as f:
        json.dump({
            "summary": {"passed": passed, "total": total, "success_rate": f"{(passed/total)*100:.1f}%"},
            "results": results,
            "timestamp": datetime.now().isoformat()
        }, f, indent=2)
    
    print(f"\n📄 Detailed results saved to: /app/backend_test_results.json")
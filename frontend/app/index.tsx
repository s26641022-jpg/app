import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  TextInput,
  Alert,
  Modal,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Dimensions,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Audio } from 'expo-audio';

const { width, height } = Dimensions.get('window');
const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

// Types
interface Song {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  cover_image: string;
  audio_url: string;
  genre: string;
  language: string;
  quality: string;
}

interface User {
  id: string;
  email: string;
  name: string;
}

interface Playlist {
  id: string;
  name: string;
  song_ids: string[];
  cover_image?: string;
  is_favorite: boolean;
}

// Main App Component
export default function HiFiSong() {
  // State management
  const [user, setUser] = useState<User | null>(null);
  const [songs, setSongs] = useState<Song[]>([]);
  const [recentlyPlayed, setRecentlyPlayed] = useState<any[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [currentScreen, setCurrentScreen] = useState<'home' | 'explore' | 'library' | 'settings'>('home');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [searchQuery, setSearchQuery] = useState('');
  const [showPlayer, setShowPlayer] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showEqualizer, setShowEqualizer] = useState(false);
  const [bassLevel, setBassLevel] = useState(0);
  const [trebleLevel, setTrebleLevel] = useState(0);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState('English');
  const [isShuffled, setIsShuffled] = useState(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'one' | 'all'>('off');

  // Auth form state
  const [authForm, setAuthForm] = useState({
    email: '',
    password: '',
    name: '',
  });

  // Colors
  const colors = {
    black: '#191414',
    green: '#1DB954',
    orange: '#FF6B35',
    darkGray: '#121212',
    gray: '#282828',
    lightGray: '#b3b3b3',
    white: '#ffffff',
  };

  // Languages
  const languages = ['English', 'Hindi', 'Tamil', 'Bengali'];

  // Initialize app
  useEffect(() => {
    initializeApp();
  }, []);

  const initializeApp = async () => {
    try {
      // Check for saved user token
      const token = await AsyncStorage.getItem('authToken');
      if (token) {
        // Validate token and get user data
        await fetchUserData(token);
      }
      await fetchSongs();
    } catch (error) {
      console.error('Initialization error:', error);
    } finally {
      setLoading(false);
    }
  };

  // API calls
  const apiCall = async (endpoint: string, options: any = {}) => {
    const url = `${EXPO_PUBLIC_BACKEND_URL}/api${endpoint}`;
    const token = await AsyncStorage.getItem('authToken');
    
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
      ...options,
    };

    if (options.body && typeof options.body === 'object') {
      config.body = JSON.stringify(options.body);
    }

    const response = await fetch(url, config);
    if (!response.ok) {
      throw new Error(`API call failed: ${response.statusText}`);
    }
    return response.json();
  };

  const fetchUserData = async (token: string) => {
    try {
      // For demo purposes, we'll create a mock user
      setUser({ id: '1', email: 'demo@hifisong.com', name: 'Demo User' });
      await fetchRecentlyPlayed();
      await fetchPlaylists();
    } catch (error) {
      console.error('Failed to fetch user data:', error);
      await AsyncStorage.removeItem('authToken');
    }
  };

  const fetchSongs = async () => {
    try {
      const data = await apiCall('/songs');
      setSongs(data);
    } catch (error) {
      console.error('Failed to fetch songs:', error);
      // Use mock data if API fails
      setSongs([
        {
          id: '1',
          title: 'Tum Hi Ho',
          artist: 'Arijit Singh',
          album: 'Aashiqui 2',
          duration: 242,
          cover_image: '',
          audio_url: 'https://www.soundjay.com/misc/sounds/bell-ringing-05.wav',
          genre: 'Romantic',
          language: 'Hindi',
          quality: '320kbps'
        },
        {
          id: '2',
          title: 'Shape of You',
          artist: 'Ed Sheeran',
          album: '÷ (Divide)',
          duration: 233,
          cover_image: '',
          audio_url: 'https://www.soundjay.com/misc/sounds/bell-ringing-05.wav',
          genre: 'Pop',
          language: 'English',
          quality: '320kbps'
        }
      ]);
    }
  };

  const fetchRecentlyPlayed = async () => {
    try {
      const data = await apiCall('/recently-played');
      setRecentlyPlayed(data);
    } catch (error) {
      console.error('Failed to fetch recently played:', error);
    }
  };

  const fetchPlaylists = async () => {
    try {
      const data = await apiCall('/playlists');
      setPlaylists(data);
    } catch (error) {
      console.error('Failed to fetch playlists:', error);
    }
  };

  // Authentication
  const handleAuth = async () => {
    try {
      const endpoint = authMode === 'login' ? '/auth/login' : '/auth/register';
      const body = authMode === 'login' 
        ? { email: authForm.email, password: authForm.password }
        : authForm;
      
      const data = await apiCall(endpoint, { method: 'POST', body });
      
      await AsyncStorage.setItem('authToken', data.token);
      setUser(data.user);
      setShowAuthModal(false);
      setAuthForm({ email: '', password: '', name: '' });
      
      Alert.alert('Success', `${authMode === 'login' ? 'Logged in' : 'Registered'} successfully!`);
    } catch (error) {
      Alert.alert('Error', `${authMode} failed. Please try again.`);
    }
  };

  const handleLogout = async () => {
    await AsyncStorage.removeItem('authToken');
    setUser(null);
    setPlaylists([]);
    setRecentlyPlayed([]);
    if (sound) {
      await sound.unloadAsync();
      setSound(null);
    }
    setCurrentSong(null);
    setIsPlaying(false);
    setShowPlayer(false);
  };

  // Music playback
  const playPauseToggle = async (song?: Song) => {
    try {
      if (song && song.id !== currentSong?.id) {
        // Play new song
        if (sound) {
          await sound.unloadAsync();
        }
        
        const { sound: newSound } = await Audio.Sound.createAsync(
          { uri: song.audio_url },
          { shouldPlay: true }
        );
        
        setSound(newSound);
        setCurrentSong(song);
        setIsPlaying(true);
        setShowPlayer(true);
        
        // Add to recently played
        if (user) {
          try {
            await apiCall('/recently-played', { 
              method: 'POST', 
              body: { song_id: song.id } 
            });
          } catch (error) {
            console.error('Failed to add to recently played:', error);
          }
        }
        
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } else if (sound) {
        // Toggle play/pause for current song
        if (isPlaying) {
          await sound.pauseAsync();
          setIsPlaying(false);
        } else {
          await sound.playAsync();
          setIsPlaying(true);
        }
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    } catch (error) {
      console.error('Playback error:', error);
      Alert.alert('Error', 'Failed to play audio');
    }
  };

  // Format duration
  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Search songs
  const searchSongs = () => {
    if (!searchQuery.trim()) return songs;
    return songs.filter(song => 
      song.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      song.artist.toLowerCase().includes(searchQuery.toLowerCase()) ||
      song.album.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  // Song Item Component
  const SongItem = ({ song, index }: { song: Song; index: number }) => (
    <TouchableOpacity
      style={styles.songItem}
      onPress={() => playPauseToggle(song)}
      activeOpacity={0.7}
    >
      <View style={styles.songItemLeft}>
        <View style={styles.albumArt}>
          <Ionicons name="musical-notes" size={20} color={colors.lightGray} />
        </View>
        <View style={styles.songInfo}>
          <Text style={styles.songTitle} numberOfLines={1}>{song.title}</Text>
          <Text style={styles.songArtist} numberOfLines={1}>{song.artist}</Text>
        </View>
      </View>
      <View style={styles.songItemRight}>
        <Text style={styles.songDuration}>{formatDuration(song.duration)}</Text>
        <TouchableOpacity onPress={() => playPauseToggle(song)}>
          <Ionicons 
            name={currentSong?.id === song.id && isPlaying ? "pause" : "play"} 
            size={24} 
            color={colors.green} 
          />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  // Header Component
  const Header = () => (
    <View style={styles.header}>
      <TouchableOpacity onPress={() => setShowLanguageModal(true)}>
        <Ionicons name="menu" size={24} color={colors.white} />
      </TouchableOpacity>
      <Text style={styles.headerTitle}>HiFiSong</Text>
      <TouchableOpacity onPress={() => setCurrentScreen('explore')}>
        <Ionicons name="search" size={24} color={colors.white} />
      </TouchableOpacity>
    </View>
  );

  // Bottom Navigation
  const BottomNavigation = () => (
    <View style={styles.bottomNav}>
      {[
        { key: 'home', icon: 'home', label: 'Home' },
        { key: 'explore', icon: 'compass', label: 'Explore' },
        { key: 'library', icon: 'library', label: 'Library' },
        { key: 'settings', icon: 'settings', label: 'Settings' },
      ].map((tab) => (
        <TouchableOpacity
          key={tab.key}
          style={styles.navItem}
          onPress={() => setCurrentScreen(tab.key as any)}
          activeOpacity={0.7}
        >
          <Ionicons
            name={tab.icon as any}
            size={24}
            color={currentScreen === tab.key ? colors.green : colors.lightGray}
          />
          <Text
            style={[
              styles.navLabel,
              { color: currentScreen === tab.key ? colors.green : colors.lightGray }
            ]}
          >
            {tab.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  // Mini Player
  const MiniPlayer = () => {
    if (!showPlayer || !currentSong) return null;

    return (
      <TouchableOpacity
        style={styles.miniPlayer}
        onPress={() => {/* Open full player */}}
        activeOpacity={0.9}
      >
        <LinearGradient
          colors={[colors.gray, colors.darkGray]}
          style={styles.miniPlayerGradient}
        >
          <View style={styles.miniPlayerLeft}>
            <View style={styles.miniAlbumArt}>
              <Ionicons name="musical-notes" size={16} color={colors.lightGray} />
            </View>
            <View>
              <Text style={styles.miniSongTitle} numberOfLines={1}>
                {currentSong.title}
              </Text>
              <Text style={styles.miniSongArtist} numberOfLines={1}>
                {currentSong.artist}
              </Text>
            </View>
          </View>
          <View style={styles.miniPlayerRight}>
            <TouchableOpacity onPress={() => playPauseToggle()} style={styles.miniPlayButton}>
              <Ionicons
                name={isPlaying ? "pause" : "play"}
                size={24}
                color={colors.white}
              />
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </TouchableOpacity>
    );
  };

  // Home Screen
  const HomeScreen = () => (
    <ScrollView style={styles.screen} showsVerticalScrollIndicator={false}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recently Played</Text>
        {recentlyPlayed.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalScroll}>
            {recentlyPlayed.slice(0, 10).map((item, index) => (
              <TouchableOpacity key={index} style={styles.recentItem}>
                <View style={styles.recentAlbumArt}>
                  <Ionicons name="musical-notes" size={24} color={colors.lightGray} />
                </View>
                <Text style={styles.recentTitle} numberOfLines={1}>
                  {item.song?.title || 'Unknown'}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : (
          <Text style={styles.emptyText}>No recently played songs</Text>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>All Songs</Text>
        {songs.map((song, index) => (
          <SongItem key={song.id} song={song} index={index} />
        ))}
      </View>
    </ScrollView>
  );

  // Explore Screen
  const ExploreScreen = () => (
    <ScrollView style={styles.screen} showsVerticalScrollIndicator={false}>
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search songs, artists, albums..."
          placeholderTextColor={colors.lightGray}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        <Ionicons name="search" size={20} color={colors.lightGray} style={styles.searchIcon} />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          {searchQuery ? `Search Results (${searchSongs().length})` : 'Browse by Genre'}
        </Text>
        {searchQuery ? (
          searchSongs().map((song, index) => (
            <SongItem key={song.id} song={song} index={index} />
          ))
        ) : (
          <View style={styles.genreGrid}>
            {['Romantic', 'Pop', 'Classical', 'Rock'].map((genre) => (
              <TouchableOpacity key={genre} style={styles.genreCard}>
                <LinearGradient
                  colors={[colors.green, colors.orange]}
                  style={styles.genreGradient}
                >
                  <Text style={styles.genreText}>{genre}</Text>
                </LinearGradient>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );

  // Library Screen
  const LibraryScreen = () => (
    <ScrollView style={styles.screen} showsVerticalScrollIndicator={false}>
      {user ? (
        <>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Your Playlists</Text>
            <TouchableOpacity style={styles.createPlaylistButton}>
              <Ionicons name="add-circle-outline" size={24} color={colors.green} />
              <Text style={styles.createPlaylistText}>Create Playlist</Text>
            </TouchableOpacity>
            {playlists.map((playlist) => (
              <TouchableOpacity key={playlist.id} style={styles.playlistItem}>
                <View style={styles.playlistIcon}>
                  <Ionicons name="list" size={24} color={colors.green} />
                </View>
                <View>
                  <Text style={styles.playlistName}>{playlist.name}</Text>
                  <Text style={styles.playlistCount}>{playlist.song_ids.length} songs</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Favorites</Text>
            <TouchableOpacity style={styles.favoriteButton}>
              <Ionicons name="heart" size={24} color={colors.orange} />
              <Text style={styles.favoriteText}>Liked Songs</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : (
        <View style={styles.authPrompt}>
          <Ionicons name="person-circle-outline" size={80} color={colors.lightGray} />
          <Text style={styles.authPromptTitle}>Sign in to access your library</Text>
          <Text style={styles.authPromptText}>
            Create playlists, save your favorite songs, and sync across devices
          </Text>
          <TouchableOpacity
            style={styles.authPromptButton}
            onPress={() => setShowAuthModal(true)}
          >
            <Text style={styles.authPromptButtonText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );

  // Settings Screen
  const SettingsScreen = () => (
    <ScrollView style={styles.screen} showsVerticalScrollIndicator={false}>
      {user && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          <View style={styles.userInfo}>
            <Ionicons name="person-circle" size={60} color={colors.green} />
            <View style={styles.userDetails}>
              <Text style={styles.userName}>{user.name}</Text>
              <Text style={styles.userEmail}>{user.email}</Text>
            </View>
          </View>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Audio Settings</Text>
        <TouchableOpacity style={styles.settingItem} onPress={() => setShowEqualizer(true)}>
          <Ionicons name="options" size={24} color={colors.green} />
          <Text style={styles.settingText}>Equalizer</Text>
          <Ionicons name="chevron-forward" size={20} color={colors.lightGray} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.settingItem}>
          <Ionicons name="wifi" size={24} color={colors.green} />
          <Text style={styles.settingText}>Auto-download on WiFi</Text>
          <Ionicons name="chevron-forward" size={20} color={colors.lightGray} />
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Preferences</Text>
        <TouchableOpacity style={styles.settingItem} onPress={() => setShowLanguageModal(true)}>
          <Ionicons name="language" size={24} color={colors.green} />
          <Text style={styles.settingText}>Language</Text>
          <Text style={styles.settingValue}>{selectedLanguage}</Text>
        </TouchableOpacity>
      </View>

      {user ? (
        <View style={styles.section}>
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={24} color={colors.orange} />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.loginButton}
            onPress={() => setShowAuthModal(true)}
          >
            <Ionicons name="log-in-outline" size={24} color={colors.white} />
            <Text style={styles.loginButtonText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );

  // Auth Modal
  const AuthModal = () => (
    <Modal visible={showAuthModal} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.authModal}>
          <View style={styles.authHeader}>
            <Text style={styles.authTitle}>
              {authMode === 'login' ? 'Welcome Back' : 'Create Account'}
            </Text>
            <TouchableOpacity onPress={() => setShowAuthModal(false)}>
              <Ionicons name="close" size={24} color={colors.white} />
            </TouchableOpacity>
          </View>

          <View style={styles.authForm}>
            {authMode === 'register' && (
              <TextInput
                style={styles.authInput}
                placeholder="Full Name"
                placeholderTextColor={colors.lightGray}
                value={authForm.name}
                onChangeText={(text) => setAuthForm({ ...authForm, name: text })}
              />
            )}
            <TextInput
              style={styles.authInput}
              placeholder="Email"
              placeholderTextColor={colors.lightGray}
              value={authForm.email}
              onChangeText={(text) => setAuthForm({ ...authForm, email: text })}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <TextInput
              style={styles.authInput}
              placeholder="Password"
              placeholderTextColor={colors.lightGray}
              value={authForm.password}
              onChangeText={(text) => setAuthForm({ ...authForm, password: text })}
              secureTextEntry
            />

            <TouchableOpacity style={styles.authButton} onPress={handleAuth}>
              <Text style={styles.authButtonText}>
                {authMode === 'login' ? 'Sign In' : 'Create Account'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.authSwitchButton}
              onPress={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
            >
              <Text style={styles.authSwitchText}>
                {authMode === 'login' 
                  ? "Don't have an account? Sign up" 
                  : "Already have an account? Sign in"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  // Language Modal
  const LanguageModal = () => (
    <Modal visible={showLanguageModal} animationType="fade" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.languageModal}>
          <Text style={styles.modalTitle}>Select Language</Text>
          {languages.map((language) => (
            <TouchableOpacity
              key={language}
              style={[
                styles.languageOption,
                selectedLanguage === language && styles.selectedLanguageOption
              ]}
              onPress={() => {
                setSelectedLanguage(language);
                setShowLanguageModal(false);
              }}
            >
              <Text style={[
                styles.languageText,
                selectedLanguage === language && styles.selectedLanguageText
              ]}>
                {language}
              </Text>
              {selectedLanguage === language && (
                <Ionicons name="checkmark" size={20} color={colors.green} />
              )}
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </Modal>
  );

  // Equalizer Modal
  const EqualizerModal = () => (
    <Modal visible={showEqualizer} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.equalizerModal}>
          <View style={styles.equalizerHeader}>
            <Text style={styles.modalTitle}>Equalizer</Text>
            <TouchableOpacity onPress={() => setShowEqualizer(false)}>
              <Ionicons name="close" size={24} color={colors.white} />
            </TouchableOpacity>
          </View>
          
          <View style={styles.equalizerContent}>
            <View style={styles.equalizerControl}>
              <Text style={styles.equalizerLabel}>Bass</Text>
              <Text style={styles.equalizerValue}>{bassLevel > 0 ? '+' : ''}{bassLevel}</Text>
            </View>
            
            <View style={styles.equalizerControl}>
              <Text style={styles.equalizerLabel}>Treble</Text>
              <Text style={styles.equalizerValue}>{trebleLevel > 0 ? '+' : ''}{trebleLevel}</Text>
            </View>

            <View style={styles.equalizerPresets}>
              <Text style={styles.presetsTitle}>Presets</Text>
              {['Normal', 'Rock', 'Pop', 'Classical', 'Bass Boost'].map((preset) => (
                <TouchableOpacity key={preset} style={styles.presetButton}>
                  <Text style={styles.presetText}>{preset}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );

  // Loading Screen
  if (loading) {
    return (
      <View style={[styles.container, styles.loadingContainer]}>
        <LinearGradient
          colors={[colors.black, colors.darkGray]}
          style={styles.loadingGradient}
        >
          <Ionicons name="musical-notes" size={60} color={colors.green} />
          <Text style={styles.loadingTitle}>HiFiSong</Text>
          <ActivityIndicator size="large" color={colors.green} style={styles.loadingSpinner} />
          <Text style={styles.loadingText}>Loading your music...</Text>
        </LinearGradient>
      </View>
    );
  }

  // Render current screen
  const renderScreen = () => {
    switch (currentScreen) {
      case 'home':
        return <HomeScreen />;
      case 'explore':
        return <ExploreScreen />;
      case 'library':
        return <LibraryScreen />;
      case 'settings':
        return <SettingsScreen />;
      default:
        return <HomeScreen />;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar backgroundColor={colors.black} barStyle="light-content" />
      <LinearGradient colors={[colors.black, colors.darkGray]} style={styles.gradient}>
        <Header />
        {renderScreen()}
        <MiniPlayer />
        <BottomNavigation />
      </LinearGradient>
      
      <AuthModal />
      <LanguageModal />
      <EqualizerModal />
    </SafeAreaView>
  );
}

// Styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  gradient: {
    flex: 1,
  },
  loadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  loadingTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1DB954',
    marginTop: 16,
    marginBottom: 32,
  },
  loadingSpinner: {
    marginVertical: 16,
  },
  loadingText: {
    fontSize: 16,
    color: '#b3b3b3',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#282828',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1DB954',
  },
  screen: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    marginVertical: 16,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 16,
  },
  horizontalScroll: {
    marginBottom: 8,
  },
  recentItem: {
    width: 120,
    marginRight: 16,
    alignItems: 'center',
  },
  recentAlbumArt: {
    width: 100,
    height: 100,
    backgroundColor: '#282828',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  recentTitle: {
    fontSize: 12,
    color: '#ffffff',
    textAlign: 'center',
  },
  songItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#282828',
  },
  songItemLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  albumArt: {
    width: 50,
    height: 50,
    backgroundColor: '#282828',
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  songInfo: {
    flex: 1,
  },
  songTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 2,
  },
  songArtist: {
    fontSize: 14,
    color: '#b3b3b3',
  },
  songItemRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  songDuration: {
    fontSize: 12,
    color: '#b3b3b3',
    marginRight: 12,
  },
  searchContainer: {
    position: 'relative',
    marginVertical: 16,
  },
  searchInput: {
    backgroundColor: '#282828',
    borderRadius: 25,
    paddingHorizontal: 20,
    paddingVertical: 12,
    fontSize: 16,
    color: '#ffffff',
    paddingRight: 50,
  },
  searchIcon: {
    position: 'absolute',
    right: 20,
    top: 14,
  },
  genreGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  genreCard: {
    width: '48%',
    height: 100,
    borderRadius: 8,
    marginBottom: 16,
  },
  genreGradient: {
    flex: 1,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  genreText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  emptyText: {
    fontSize: 16,
    color: '#b3b3b3',
    textAlign: 'center',
    marginVertical: 32,
  },
  authPrompt: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  authPromptTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
    marginTop: 16,
    marginBottom: 8,
  },
  authPromptText: {
    fontSize: 14,
    color: '#b3b3b3',
    textAlign: 'center',
    marginBottom: 24,
    paddingHorizontal: 32,
  },
  authPromptButton: {
    backgroundColor: '#1DB954',
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 25,
  },
  authPromptButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
  createPlaylistButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 0.5,
    borderBottomColor: '#282828',
  },
  createPlaylistText: {
    fontSize: 16,
    color: '#ffffff',
    marginLeft: 12,
  },
  playlistItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#282828',
  },
  playlistIcon: {
    width: 50,
    height: 50,
    backgroundColor: '#282828',
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  playlistName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
  playlistCount: {
    fontSize: 12,
    color: '#b3b3b3',
  },
  favoriteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
  },
  favoriteText: {
    fontSize: 16,
    color: '#ffffff',
    marginLeft: 12,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
  },
  userDetails: {
    marginLeft: 16,
  },
  userName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  userEmail: {
    fontSize: 14,
    color: '#b3b3b3',
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 0.5,
    borderBottomColor: '#282828',
  },
  settingText: {
    flex: 1,
    fontSize: 16,
    color: '#ffffff',
    marginLeft: 12,
  },
  settingValue: {
    fontSize: 14,
    color: '#b3b3b3',
    marginRight: 8,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
  },
  logoutText: {
    fontSize: 16,
    color: '#FF6B35',
    marginLeft: 12,
  },
  loginButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1DB954',
    paddingVertical: 16,
    borderRadius: 8,
  },
  loginButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    marginLeft: 8,
  },
  miniPlayer: {
    position: 'absolute',
    bottom: 80,
    left: 0,
    right: 0,
    height: 64,
  },
  miniPlayerGradient: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  miniPlayerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniAlbumArt: {
    width: 40,
    height: 40,
    backgroundColor: '#121212',
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  miniSongTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
  },
  miniSongArtist: {
    fontSize: 12,
    color: '#b3b3b3',
  },
  miniPlayerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniPlayButton: {
    padding: 8,
  },
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 12,
    backgroundColor: '#121212',
    borderTopWidth: 1,
    borderTopColor: '#282828',
  },
  navItem: {
    alignItems: 'center',
  },
  navLabel: {
    fontSize: 10,
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  authModal: {
    width: width * 0.9,
    backgroundColor: '#282828',
    borderRadius: 16,
    padding: 24,
  },
  authHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  authTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  authForm: {
    gap: 16,
  },
  authInput: {
    backgroundColor: '#121212',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#ffffff',
  },
  authButton: {
    backgroundColor: '#1DB954',
    borderRadius: 25,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  authButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
  authSwitchButton: {
    alignItems: 'center',
    marginTop: 16,
  },
  authSwitchText: {
    fontSize: 14,
    color: '#1DB954',
  },
  languageModal: {
    width: width * 0.8,
    backgroundColor: '#282828',
    borderRadius: 16,
    padding: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 16,
    textAlign: 'center',
  },
  languageOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 0.5,
    borderBottomColor: '#121212',
  },
  selectedLanguageOption: {
    backgroundColor: '#1DB954',
    borderRadius: 8,
    paddingHorizontal: 16,
  },
  languageText: {
    fontSize: 16,
    color: '#ffffff',
  },
  selectedLanguageText: {
    fontWeight: '600',
  },
  equalizerModal: {
    width: width * 0.9,
    backgroundColor: '#282828',
    borderRadius: 16,
    padding: 24,
  },
  equalizerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  equalizerContent: {
    gap: 24,
  },
  equalizerControl: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  equalizerLabel: {
    fontSize: 16,
    color: '#ffffff',
  },
  equalizerValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1DB954',
  },
  equalizerPresets: {
    marginTop: 16,
  },
  presetsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 16,
  },
  presetButton: {
    backgroundColor: '#121212',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  presetText: {
    fontSize: 14,
    color: '#ffffff',
    textAlign: 'center',
  },
});
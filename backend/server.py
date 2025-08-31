from fastapi import FastAPI, APIRouter, HTTPException, Depends
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime
import bcrypt
import jwt
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import base64

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# JWT Secret
JWT_SECRET = "hifisong_secret_key_2025"
security = HTTPBearer()

# Models
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: str
    password_hash: str
    name: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    preferences: Dict[str, Any] = Field(default_factory=dict)

class UserCreate(BaseModel):
    email: str
    password: str
    name: str

class UserLogin(BaseModel):
    email: str
    password: str

class Song(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    artist: str
    album: str
    duration: int  # in seconds
    cover_image: str  # base64 encoded
    audio_url: str  # For demo, we'll use sample URLs
    genre: str
    language: str
    quality: str = "320kbps"  # 128kbps, 320kbps, FLAC
    created_at: datetime = Field(default_factory=datetime.utcnow)

class Playlist(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    user_id: str
    song_ids: List[str] = Field(default_factory=list)
    cover_image: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    is_favorite: bool = False

class PlaylistCreate(BaseModel):
    name: str
    song_ids: List[str] = Field(default_factory=list)

class RecentlyPlayed(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    song_id: str
    played_at: datetime = Field(default_factory=datetime.utcnow)

class UserPreferences(BaseModel):
    language: str = "English"
    audio_quality: str = "320kbps"
    auto_download_on_wifi: bool = True
    equalizer_preset: str = "Normal"
    bass_level: int = 0  # -10 to +10
    treble_level: int = 0  # -10 to +10

# Helper functions
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_jwt_token(user_id: str) -> str:
    payload = {"user_id": user_id, "exp": datetime.utcnow().timestamp() + 86400}  # 24 hours
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=["HS256"])
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        user = await db.users.find_one({"id": user_id})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        
        return User(**user)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# Initialize sample data
async def initialize_sample_data():
    # Check if songs already exist
    existing_songs = await db.songs.count_documents({})
    if existing_songs > 0:
        return
    
    # Sample cover image (small base64 image)
    sample_cover = "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k="
    
    sample_songs = [
        {
            "title": "Tum Hi Ho",
            "artist": "Arijit Singh",
            "album": "Aashiqui 2",
            "duration": 242,
            "cover_image": sample_cover,
            "audio_url": "https://www.soundjay.com/misc/sounds/bell-ringing-05.wav",
            "genre": "Romantic",
            "language": "Hindi"
        },
        {
            "title": "Shape of You",
            "artist": "Ed Sheeran",
            "album": "÷ (Divide)",
            "duration": 233,
            "cover_image": sample_cover,
            "audio_url": "https://www.soundjay.com/misc/sounds/bell-ringing-05.wav",
            "genre": "Pop",
            "language": "English"
        },
        {
            "title": "Vaathi Coming",
            "artist": "Anirudh Ravichander",
            "album": "Master",
            "duration": 195,
            "cover_image": sample_cover,
            "audio_url": "https://www.soundjay.com/misc/sounds/bell-ringing-05.wav",
            "genre": "Mass",
            "language": "Tamil"
        },
        {
            "title": "Ami Je Tomar",
            "artist": "Armaan Malik",
            "album": "Bhool Bhulaiyaa 2",
            "duration": 278,
            "cover_image": sample_cover,
            "audio_url": "https://www.soundjay.com/misc/sounds/bell-ringing-05.wav",
            "genre": "Classical",
            "language": "Bengali"
        },
        {
            "title": "Blinding Lights",
            "artist": "The Weeknd",
            "album": "After Hours",
            "duration": 200,
            "cover_image": sample_cover,
            "audio_url": "https://www.soundjay.com/misc/sounds/bell-ringing-05.wav",
            "genre": "Synthwave",
            "language": "English"
        }
    ]
    
    for song_data in sample_songs:
        song = Song(**song_data)
        await db.songs.insert_one(song.dict())

# Authentication endpoints
@api_router.post("/auth/register")
async def register_user(user_data: UserCreate):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    user = User(
        email=user_data.email,
        password_hash=hash_password(user_data.password),
        name=user_data.name,
        preferences=UserPreferences().dict()
    )
    
    await db.users.insert_one(user.dict())
    token = create_jwt_token(user.id)
    
    return {"token": token, "user": {"id": user.id, "email": user.email, "name": user.name}}

@api_router.post("/auth/login")
async def login_user(user_data: UserLogin):
    user = await db.users.find_one({"email": user_data.email})
    if not user or not verify_password(user_data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_jwt_token(user["id"])
    return {"token": token, "user": {"id": user["id"], "email": user["email"], "name": user["name"]}}

# Songs endpoints
@api_router.get("/songs", response_model=List[Song])
async def get_songs(skip: int = 0, limit: int = 50):
    songs = await db.songs.find().skip(skip).limit(limit).to_list(limit)
    return [Song(**song) for song in songs]

@api_router.get("/songs/{song_id}", response_model=Song)
async def get_song(song_id: str):
    song = await db.songs.find_one({"id": song_id})
    if not song:
        raise HTTPException(status_code=404, detail="Song not found")
    return Song(**song)

@api_router.get("/songs/search/{query}")
async def search_songs(query: str, limit: int = 20):
    songs = await db.songs.find({
        "$or": [
            {"title": {"$regex": query, "$options": "i"}},
            {"artist": {"$regex": query, "$options": "i"}},
            {"album": {"$regex": query, "$options": "i"}}
        ]
    }).limit(limit).to_list(limit)
    return [Song(**song) for song in songs]

# Playlist endpoints
@api_router.post("/playlists", response_model=Playlist)
async def create_playlist(playlist_data: PlaylistCreate, current_user: User = Depends(get_current_user)):
    playlist = Playlist(
        name=playlist_data.name,
        user_id=current_user.id,
        song_ids=playlist_data.song_ids
    )
    
    await db.playlists.insert_one(playlist.dict())
    return playlist

@api_router.get("/playlists", response_model=List[Playlist])
async def get_user_playlists(current_user: User = Depends(get_current_user)):
    playlists = await db.playlists.find({"user_id": current_user.id}).to_list(100)
    return [Playlist(**playlist) for playlist in playlists]

@api_router.get("/playlists/{playlist_id}", response_model=Playlist)
async def get_playlist(playlist_id: str, current_user: User = Depends(get_current_user)):
    playlist = await db.playlists.find_one({"id": playlist_id, "user_id": current_user.id})
    if not playlist:
        raise HTTPException(status_code=404, detail="Playlist not found")
    return Playlist(**playlist)

@api_router.post("/playlists/{playlist_id}/songs/{song_id}")
async def add_song_to_playlist(playlist_id: str, song_id: str, current_user: User = Depends(get_current_user)):
    playlist = await db.playlists.find_one({"id": playlist_id, "user_id": current_user.id})
    if not playlist:
        raise HTTPException(status_code=404, detail="Playlist not found")
    
    if song_id not in playlist["song_ids"]:
        await db.playlists.update_one(
            {"id": playlist_id},
            {"$push": {"song_ids": song_id}}
        )
    
    return {"message": "Song added to playlist"}

# Recently played endpoints
@api_router.post("/recently-played")
async def add_recently_played(song_id: str, current_user: User = Depends(get_current_user)):
    recently_played = RecentlyPlayed(user_id=current_user.id, song_id=song_id)
    await db.recently_played.insert_one(recently_played.dict())
    
    # Keep only last 50 recent plays per user
    recent_plays = await db.recently_played.find({"user_id": current_user.id}).sort("played_at", -1).to_list(100)
    if len(recent_plays) > 50:
        old_ids = [play["id"] for play in recent_plays[50:]]
        await db.recently_played.delete_many({"id": {"$in": old_ids}})
    
    return {"message": "Added to recently played"}

@api_router.get("/recently-played")
async def get_recently_played(current_user: User = Depends(get_current_user), limit: int = 20):
    recent_plays = await db.recently_played.find({"user_id": current_user.id}).sort("played_at", -1).limit(limit).to_list(limit)
    
    # Get song details
    song_ids = [play["song_id"] for play in recent_plays]
    songs = await db.songs.find({"id": {"$in": song_ids}}).to_list(100)
    songs_dict = {song["id"]: Song(**song) for song in songs}
    
    result = []
    for play in recent_plays:
        if play["song_id"] in songs_dict:
            result.append({
                "played_at": play["played_at"],
                "song": songs_dict[play["song_id"]]
            })
    
    return result

# User preferences endpoints
@api_router.get("/preferences")
async def get_user_preferences(current_user: User = Depends(get_current_user)):
    return current_user.preferences

@api_router.put("/preferences")
async def update_user_preferences(preferences: UserPreferences, current_user: User = Depends(get_current_user)):
    await db.users.update_one(
        {"id": current_user.id},
        {"$set": {"preferences": preferences.dict()}}
    )
    return {"message": "Preferences updated"}

# Initialize sample data on startup
@api_router.on_event("startup")
async def startup_event():
    await initialize_sample_data()

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
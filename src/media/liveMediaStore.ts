import { collection, onSnapshot, doc, setDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { PhotoItem, VideoItem } from './mediaTypes';
import { PHOTOS_DATA } from './photosData';
import { VIDEOS_DATA } from './videosData';

const PHOTOS_STORAGE_KEY = 'arps_live_photos_gallery_v2';
const VIDEOS_STORAGE_KEY = 'arps_live_videos_media_v2';
export const MEDIA_UPDATED_EVENT = 'arps_media_store_updated';

let memoryPhotosCache: PhotoItem[] = loadInitialPhotos();
let memoryVideosCache: VideoItem[] = loadInitialVideos();
let isFirestoreMediaInit = false;

function notifyMediaUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(MEDIA_UPDATED_EVENT));
  }
}

// ----------------- PHOTOS / IMAGES -----------------
function loadInitialPhotos(): PhotoItem[] {
  if (typeof window === 'undefined') {
    return PHOTOS_DATA;
  }
  try {
    const raw = localStorage.getItem(PHOTOS_STORAGE_KEY);
    if (raw) {
      const parsed: PhotoItem[] = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Failed to parse live photos from storage:', err);
  }
  return PHOTOS_DATA;
}

function persistPhotosLocal(photos: PhotoItem[]) {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(PHOTOS_STORAGE_KEY, JSON.stringify(photos));
    } catch {
      // ignore
    }
  }
}

// ----------------- VIDEOS -----------------
function loadInitialVideos(): VideoItem[] {
  if (typeof window === 'undefined') {
    return VIDEOS_DATA;
  }
  try {
    const raw = localStorage.getItem(VIDEOS_STORAGE_KEY);
    if (raw) {
      const parsed: VideoItem[] = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Failed to parse live videos from storage:', err);
  }
  return VIDEOS_DATA;
}

function persistVideosLocal(videos: VideoItem[]) {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(VIDEOS_STORAGE_KEY, JSON.stringify(videos));
    } catch {
      // ignore
    }
  }
}

async function seedDefaultMediaToFirestore() {
  try {
    const batch = writeBatch(db);
    PHOTOS_DATA.forEach((photo) => {
      const docRef = doc(db, 'media', photo.id);
      batch.set(docRef, {
        id: photo.id,
        title: (photo.title || '').trim().substring(0, 250),
        category: photo.category || 'Campus',
        url: photo.imageUrl || '',
        description: photo.description || '',
        type: 'photo',
        date: photo.date || '',
      });
    });
    VIDEOS_DATA.forEach((video) => {
      const docRef = doc(db, 'media', video.id);
      batch.set(docRef, {
        id: video.id,
        title: (video.title || '').trim().substring(0, 250),
        category: video.category || 'Campus Life',
        url: video.videoUrl || '',
        description: video.description || '',
        type: 'video',
        date: video.date || '',
      });
    });
    await batch.commit();
  } catch (err) {
    console.warn('Could not seed media to Firestore:', err);
  }
}

export function initFirestoreMediaSync(): () => void {
  if (isFirestoreMediaInit || typeof window === 'undefined') {
    return () => {};
  }
  isFirestoreMediaInit = true;

  try {
    const mediaCol = collection(db, 'media');
    return onSnapshot(
      mediaCol,
      (snapshot) => {
        if (snapshot.empty) {
          seedDefaultMediaToFirestore();
          return;
        }

        const cloudPhotos: PhotoItem[] = [];
        const cloudVideos: VideoItem[] = [];

        snapshot.forEach((snap) => {
          const data = snap.data();
          if (data.type === 'video') {
            cloudVideos.push({
              id: snap.id,
              title: data.title || '',
              category: data.category || 'Campus Life',
              videoUrl: data.url || '',
              thumbnailUrl: data.thumbnailUrl || 'https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=600&q=80',
              description: data.description || '',
              duration: data.duration || '3:30',
              date: data.date || new Date().toISOString().split('T')[0],
              type: data.videoType || 'youtube',
            });
          } else {
            cloudPhotos.push({
              id: snap.id,
              title: data.title || '',
              category: data.category || 'Campus',
              imageUrl: data.url || '',
              description: data.description || '',
              date: data.date,
            });
          }
        });

        if (cloudPhotos.length > 0) {
          memoryPhotosCache = cloudPhotos;
          persistPhotosLocal(cloudPhotos);
        }
        if (cloudVideos.length > 0) {
          memoryVideosCache = cloudVideos;
          persistVideosLocal(cloudVideos);
        }
        notifyMediaUpdated();
      },
      (err) => {
        console.warn('Firestore media sync warning:', err.message);
      }
    );
  } catch (err) {
    console.error('Failed to init media Firestore listener:', err);
    return () => {};
  }
}

if (typeof window !== 'undefined') {
  initFirestoreMediaSync();
}

export function getLivePhotos(): PhotoItem[] {
  return memoryPhotosCache && memoryPhotosCache.length > 0 ? memoryPhotosCache : loadInitialPhotos();
}

export function saveLivePhoto(data: Omit<PhotoItem, 'id'> & { id?: string }): PhotoItem[] {
  const current = getLivePhotos();
  const id = data.id || `photo-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const newPhoto: PhotoItem = {
    ...data,
    id,
    date: data.date || new Date().toISOString().split('T')[0],
  };

  const updated = [newPhoto, ...current];
  memoryPhotosCache = updated;
  persistPhotosLocal(updated);
  notifyMediaUpdated();

  try {
    const docRef = doc(db, 'media', id);
    setDoc(docRef, {
      id,
      title: newPhoto.title.substring(0, 250),
      category: newPhoto.category,
      url: newPhoto.imageUrl,
      description: newPhoto.description || '',
      type: 'photo',
      date: newPhoto.date,
    }).catch((err) => {
      console.warn('Firestore saveLivePhoto write error:', err);
    });
  } catch (e) {
    console.error('Failed to save photo to Firestore:', e);
  }

  return updated;
}

export function updateLivePhoto(updatedPhoto: PhotoItem): PhotoItem[] {
  const current = getLivePhotos();
  const updated = current.map((p) => (p.id === updatedPhoto.id ? { ...p, ...updatedPhoto } : p));
  memoryPhotosCache = updated;
  persistPhotosLocal(updated);
  notifyMediaUpdated();

  try {
    const docRef = doc(db, 'media', updatedPhoto.id);
    setDoc(docRef, {
      id: updatedPhoto.id,
      title: updatedPhoto.title.substring(0, 250),
      category: updatedPhoto.category,
      url: updatedPhoto.imageUrl,
      description: updatedPhoto.description || '',
      type: 'photo',
      date: updatedPhoto.date,
    }, { merge: true }).catch((err) => {
      console.warn('Firestore updateLivePhoto write error:', err);
    });
  } catch (e) {
    console.error('Failed to update photo in Firestore:', e);
  }

  return updated;
}

export function deleteLivePhoto(id: string): PhotoItem[] {
  const current = getLivePhotos();
  const updated = current.filter((p) => p.id !== id);
  memoryPhotosCache = updated;
  persistPhotosLocal(updated);
  notifyMediaUpdated();

  try {
    const docRef = doc(db, 'media', id);
    deleteDoc(docRef).catch((err) => {
      console.warn('Firestore deleteLivePhoto write error:', err);
    });
  } catch (e) {
    console.error('Failed to delete photo from Firestore:', e);
  }

  return updated;
}

export function resetPhotosToDefaults(): PhotoItem[] {
  memoryPhotosCache = PHOTOS_DATA;
  persistPhotosLocal(PHOTOS_DATA);
  notifyMediaUpdated();
  return PHOTOS_DATA;
}

export function getLiveVideos(): VideoItem[] {
  return memoryVideosCache && memoryVideosCache.length > 0 ? memoryVideosCache : loadInitialVideos();
}

export function saveLiveVideo(data: Omit<VideoItem, 'id'> & { id?: string }): VideoItem[] {
  const current = getLiveVideos();
  const id = data.id || `vid-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const newVideo: VideoItem = {
    ...data,
    id,
    date: data.date || new Date().toISOString().split('T')[0],
  };

  const updated = [newVideo, ...current];
  memoryVideosCache = updated;
  persistVideosLocal(updated);
  notifyMediaUpdated();

  try {
    const docRef = doc(db, 'media', id);
    setDoc(docRef, {
      id,
      title: newVideo.title.substring(0, 250),
      category: newVideo.category,
      url: newVideo.videoUrl,
      description: newVideo.description || '',
      type: 'video',
      date: newVideo.date,
    }).catch((err) => {
      console.warn('Firestore saveLiveVideo write error:', err);
    });
  } catch (e) {
    console.error('Failed to save video to Firestore:', e);
  }

  return updated;
}

export function updateLiveVideo(updatedVideo: VideoItem): VideoItem[] {
  const current = getLiveVideos();
  const updated = current.map((v) => (v.id === updatedVideo.id ? { ...v, ...updatedVideo } : v));
  memoryVideosCache = updated;
  persistVideosLocal(updated);
  notifyMediaUpdated();

  try {
    const docRef = doc(db, 'media', updatedVideo.id);
    setDoc(docRef, {
      id: updatedVideo.id,
      title: updatedVideo.title.substring(0, 250),
      category: updatedVideo.category,
      url: updatedVideo.videoUrl,
      description: updatedVideo.description || '',
      type: 'video',
      date: updatedVideo.date,
    }, { merge: true }).catch((err) => {
      console.warn('Firestore updateLiveVideo write error:', err);
    });
  } catch (e) {
    console.error('Failed to update video in Firestore:', e);
  }

  return updated;
}

export function deleteLiveVideo(id: string): VideoItem[] {
  const current = getLiveVideos();
  const updated = current.filter((v) => v.id !== id);
  memoryVideosCache = updated;
  persistVideosLocal(updated);
  notifyMediaUpdated();

  try {
    const docRef = doc(db, 'media', id);
    deleteDoc(docRef).catch((err) => {
      console.warn('Firestore deleteLiveVideo write error:', err);
    });
  } catch (e) {
    console.error('Failed to delete video from Firestore:', e);
  }

  return updated;
}

export function resetVideosToDefaults(): VideoItem[] {
  memoryVideosCache = VIDEOS_DATA;
  persistVideosLocal(VIDEOS_DATA);
  notifyMediaUpdated();
  return VIDEOS_DATA;
}

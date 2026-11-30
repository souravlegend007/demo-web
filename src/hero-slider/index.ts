import { collection, onSnapshot, doc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { HERO_SLIDES } from './slidesData';
import { HeroSlideItem } from './types';

export * from './types';
export * from './slidesData';

const STORAGE_KEY = 'arps_hero_custom_slides_v1';
export const SLIDES_UPDATED_EVENT = 'arps_hero_slides_updated';

let memorySlidesCache: HeroSlideItem[] = loadInitialSlides();
let isFirestoreSlidesInit = false;

function loadInitialSlides(): HeroSlideItem[] {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as HeroSlideItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
  }
  return HERO_SLIDES;
}

function persistLocal(slides: HeroSlideItem[]) {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(slides));
    } catch {
      // ignore
    }
  }
}

function notifySlidesUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SLIDES_UPDATED_EVENT));
  }
}

function sanitizeSlideForFirestore(slide: HeroSlideItem, index: number) {
  return {
    id: slide.id,
    title: (slide.title || '').trim().substring(0, 250),
    category: (slide.category || 'School Life').trim().substring(0, 100),
    image: (slide.image || '').trim().substring(0, 5000),
    fallbackImage: (slide.fallbackImage || '').trim().substring(0, 5000),
    description: (slide.description || '').trim().substring(0, 2000),
    active: slide.active !== false,
    order: typeof slide.order === 'number' ? slide.order : index,
  };
}

async function seedDefaultSlidesToFirestore() {
  try {
    const batch = writeBatch(db);
    HERO_SLIDES.forEach((slide, idx) => {
      const docRef = doc(db, 'slides', slide.id);
      batch.set(docRef, sanitizeSlideForFirestore(slide, idx));
    });
    await batch.commit();
  } catch (err) {
    console.warn('Could not seed slides to Firestore:', err);
  }
}

export function initFirestoreSlidesSync(): () => void {
  if (isFirestoreSlidesInit || typeof window === 'undefined') {
    return () => {};
  }
  isFirestoreSlidesInit = true;

  try {
    const slidesCol = collection(db, 'slides');
    return onSnapshot(
      slidesCol,
      (snapshot) => {
        if (snapshot.empty) {
          seedDefaultSlidesToFirestore();
          return;
        }

        const cloudSlides: HeroSlideItem[] = [];
        snapshot.forEach((snap) => {
          const data = snap.data();
          cloudSlides.push({
            id: snap.id,
            title: data.title || '',
            category: data.category || 'Campus Life',
            image: data.image || '',
            fallbackImage: data.fallbackImage || '',
            description: data.description || '',
            active: data.active !== false,
            order: typeof data.order === 'number' ? data.order : 999,
          });
        });

        cloudSlides.sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
        memorySlidesCache = cloudSlides;
        persistLocal(cloudSlides);
        notifySlidesUpdated();
      },
      (err) => {
        console.warn('Firestore slides sync warning:', err.message);
      }
    );
  } catch (err) {
    console.error('Failed to init slides Firestore listener:', err);
    return () => {};
  }
}

if (typeof window !== 'undefined') {
  initFirestoreSlidesSync();
}

/**
 * Returns all slides (from cloud memory cache, falling back to local storage or defaults).
 */
export function getAllHeroSlides(): HeroSlideItem[] {
  return memorySlidesCache && memorySlidesCache.length > 0 ? memorySlidesCache : loadInitialSlides();
}

/**
 * Returns all slides that are marked active, sorted by their order property.
 */
export function getActiveHeroSlides(): HeroSlideItem[] {
  return getAllHeroSlides()
    .filter((slide) => slide.active !== false)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
}

/**
 * Retrieve a specific slide by its ID.
 */
export function getHeroSlideById(id: string): HeroSlideItem | undefined {
  return getAllHeroSlides().find((slide) => slide.id === id);
}

/**
 * Total active slide count.
 */
export function getActiveSlideCount(): number {
  return getActiveHeroSlides().length;
}

/**
 * Save customized slides list (writes to Cloud Firestore and local storage).
 */
export function saveCustomHeroSlides(slides: HeroSlideItem[]): void {
  memorySlidesCache = slides;
  persistLocal(slides);
  notifySlidesUpdated();

  // Save to Cloud Firestore
  try {
    const batch = writeBatch(db);
    slides.forEach((slide, idx) => {
      const docRef = doc(db, 'slides', slide.id);
      batch.set(docRef, sanitizeSlideForFirestore(slide, idx), { merge: true });
    });
    batch.commit().catch((err) => {
      console.warn('Firestore slides batch write issue:', err);
    });
  } catch (e) {
    console.error('Failed to save hero slides to Cloud Firestore:', e);
  }
}

/**
 * Reset all slides back to the codebase defaults in Cloud Firestore.
 */
export function resetHeroSlidesToDefault(): void {
  memorySlidesCache = HERO_SLIDES;
  persistLocal(HERO_SLIDES);
  notifySlidesUpdated();
  seedDefaultSlidesToFirestore();
}

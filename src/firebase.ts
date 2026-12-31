import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  deleteDoc,
  getDocs,
  getDocFromServer,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { DurationSec, GameMode, LeaderboardEntry, WeaponId } from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function subscribeAuth(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function fetchLeaderboard(
  modeFilter: 'all' | GameMode = 'all'
): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const colRef = collection(db, path);
    const q =
      modeFilter === 'all'
        ? query(colRef, orderBy('score', 'desc'), limit(40))
        : query(colRef, where('mode', '==', modeFilter), orderBy('score', 'desc'), limit(40));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
      return {
        id: d.id,
        playerUid: String(data.playerUid || ''),
        playerName: String(data.playerName || 'Avcı'),
        score: Number(data.score || 0),
        mode: data.mode === 'versus' ? 'versus' : 'solo',
        durationSec: ([60, 90, 120].includes(Number(data.durationSec))
          ? Number(data.durationSec)
          : 60) as DurationSec,
        accuracy: Math.max(0, Math.min(100, Number(data.accuracy || 0))),
        birdsHit: Math.max(0, Math.round(Number(data.birdsHit || 0))),
        penalties: Math.max(0, Math.round(Number(data.penalties || 0))),
        topWeapon: ([
          'pistol',
          'revolver',
          'shotgun',
          'pump_shotgun',
          'carbine',
          'lever_rifle',
          'sniper',
          'semi_sniper',
        ].includes(String(data.topWeapon))
          ? String(data.topWeapon)
          : 'pistol') as WeaponId,
        createdAtMs: ts,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitLeaderboardScore(input: {
  playerName: string;
  score: number;
  mode: GameMode;
  durationSec: DurationSec;
  accuracy: number;
  birdsHit: number;
  penalties: number;
  topWeapon: WeaponId;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Skor kaydetmek için Google ile giriş yapmalısınız.');
  }
  const safeName = input.playerName.replace(/\s+/g, ' ').trim().slice(0, 24) || 'Avcı';
  const safeScore = Math.max(-50000, Math.min(500000, Math.round(input.score)));
  const safeAccuracy = Math.max(0, Math.min(100, Math.round(input.accuracy)));
  const safeBirds = Math.max(0, Math.min(5000, Math.round(input.birdsHit)));
  const safePenalties = Math.max(0, Math.min(1000, Math.round(input.penalties)));
  const safeDuration: DurationSec = [60, 90, 120].includes(input.durationSec)
    ? input.durationSec
    : 60;
  const safeWeapon: WeaponId = [
    'pistol',
    'revolver',
    'shotgun',
    'pump_shotgun',
    'carbine',
    'lever_rifle',
    'sniper',
    'semi_sniper',
  ].includes(input.topWeapon)
    ? input.topWeapon
    : 'pistol';

  const path = 'leaderboard';
  try {
    const docRef = await addDoc(collection(db, path), {
      playerUid: user.uid,
      playerName: safeName,
      score: safeScore,
      mode: input.mode,
      durationSec: safeDuration,
      accuracy: safeAccuracy,
      birdsHit: safeBirds,
      penalties: safePenalties,
      topWeapon: safeWeapon,
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteLeaderboardEntry(entryId: string): Promise<void> {
  const path = `leaderboard/${entryId}`;
  try {
    await deleteDoc(doc(db, 'leaderboard', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

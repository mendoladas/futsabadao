import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  deleteUser
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { UserProfile, PlayerCard, createDefaultCard } from '../types';
import { sanitizeImageField } from '../lib/imageCompressor';

interface AuthContextType {
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  playerCard: PlayerCard | null;
  loading: boolean;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  updateUserProfile: (data: Partial<UserProfile>) => Promise<void>;
  updatePlayerCard: (card: Partial<PlayerCard>) => Promise<void>;
  deleteUserAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [playerCard, setPlayerCard] = useState<PlayerCard | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Sync user profile & player card whenever auth state changes
  useEffect(() => {
    let unsubscribeProfile: (() => void) | null = null;
    let unsubscribeCard: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);

      if (user) {
        const userDocRef = doc(db, 'users', user.uid);
        const cardDocRef = doc(db, 'cards', user.uid);

        // Ensure user document exists
        try {
          const userSnap = await getDoc(userDocRef);
          if (!userSnap.exists()) {
            const newProfile: UserProfile = {
              id: user.uid,
              uid: user.uid,
              name: user.displayName || user.email?.split('@')[0] || 'Jogador',
              nick: user.displayName?.split(' ')[0] || user.email?.split('@')[0] || 'Jogador',
              email: user.email || '',
              photo: user.photoURL || `https://api.dicebear.com/7.x/thumbs/svg?seed=${encodeURIComponent(user.uid)}`,
              createdAt: Date.now(),
              updatedAt: Date.now()
            };
            await setDoc(userDocRef, newProfile);
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
        }

        // Listen in real-time to user profile changes
        unsubscribeProfile = onSnapshot(
          userDocRef,
          (snapshot) => {
            if (snapshot.exists()) {
              setUserProfile(snapshot.data() as UserProfile);
            }
          },
          (error) => {
            handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
          }
        );

        // Listen in real-time to player card changes
        unsubscribeCard = onSnapshot(
          cardDocRef,
          (snapshot) => {
            if (snapshot.exists()) {
              setPlayerCard(snapshot.data() as PlayerCard);
            } else {
              setPlayerCard(null);
            }
          },
          (error) => {
            handleFirestoreError(error, OperationType.GET, `cards/${user.uid}`);
          }
        );

        setLoading(false);
      } else {
        setUserProfile(null);
        setPlayerCard(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
      if (unsubscribeCard) unsubscribeCard();
    };
  }, []);

  const loginWithGoogle = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      const userDocRef = doc(db, 'users', user.uid);

      const userSnap = await getDoc(userDocRef);
      if (!userSnap.exists()) {
        const newProfile: UserProfile = {
          id: user.uid,
          uid: user.uid,
          name: user.displayName || user.email?.split('@')[0] || 'Jogador',
          nick: user.displayName?.split(' ')[0] || user.email?.split('@')[0] || 'Jogador',
          email: (user.email || '').toLowerCase(),
          photo: user.photoURL || `https://api.dicebear.com/7.x/thumbs/svg?seed=${encodeURIComponent(user.uid)}`,
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        await setDoc(userDocRef, newProfile);
      }
    } catch (error) {
      console.error('Google Sign-In Error:', error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Sign Out Error:', error);
      throw error;
    }
  };

  const updateUserProfile = async (data: Partial<UserProfile>) => {
    if (!firebaseUser) return;
    try {
      const sanitizedPhoto = data.photo ? await sanitizeImageField(data.photo, 512, 512, 0.86) : undefined;
      const userDocRef = doc(db, 'users', firebaseUser.uid);
      await updateDoc(userDocRef, {
        ...data,
        ...(sanitizedPhoto ? { photo: sanitizedPhoto } : {}),
        updatedAt: Date.now()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${firebaseUser.uid}`);
    }
  };

  const updatePlayerCard = async (cardData: Partial<PlayerCard>) => {
    if (!firebaseUser) return;
    try {
      const cleanPhoto = cardData.photo ? await sanitizeImageField(cardData.photo, 512, 512, 0.86) : undefined;
      const cleanLogo = cardData.clubLogo ? await sanitizeImageField(cardData.clubLogo, 512, 512, 0.88) : undefined;

      const cardDocRef = doc(db, 'cards', firebaseUser.uid);
      await setDoc(cardDocRef, {
        ...cardData,
        ...(cleanPhoto !== undefined ? { photo: cleanPhoto } : {}),
        ...(cleanLogo !== undefined ? { clubLogo: cleanLogo } : {}),
        userId: firebaseUser.uid,
        updatedAt: Date.now()
      }, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `cards/${firebaseUser.uid}`);
    }
  };

  const deleteUserAccount = async () => {
    if (!firebaseUser) return;
    try {
      const uid = firebaseUser.uid;
      // Delete user documents
      await deleteDoc(doc(db, 'users', uid));
      await deleteDoc(doc(db, 'cards', uid));
      await deleteUser(firebaseUser);
    } catch (error) {
      console.error('Delete Account Error:', error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        userProfile,
        playerCard,
        loading,
        loginWithGoogle,
        logout,
        updateUserProfile,
        updatePlayerCard,
        deleteUserAccount
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

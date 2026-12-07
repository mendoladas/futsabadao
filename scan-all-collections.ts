import { initializeApp } from 'firebase/app';
import { getFirestore, collectionGroup, getDocs, collection } from 'firebase/firestore';
import config from './firebase-applet-config.json' with { type: 'json' };

const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function scanAllCollections() {
  const gId = 'grp_7ide3e2_1787807395615';
  
  // Check all subcollections under groups/grp_7ide3e2_1787807395615
  const subcolls = ['lineups', 'matches', 'chat', 'ratings', 'auditLogs', 'totw', 'votes', 'history', 'rounds'];
  for (const sc of subcolls) {
    try {
      const snap = await getDocs(collection(db, 'groups', gId, sc));
      if (snap.docs.length > 0) {
        console.log(`Subcollection ${sc} has ${snap.docs.length} docs`);
        snap.docs.forEach(d => {
          console.log(`  [${d.id}]:`, JSON.stringify(d.data()).slice(0, 200));
        });
      }
    } catch (e: any) {
      // ignore
    }
  }

  // Also check top-level collections
  const topColls = ['totw', 'totwHistory', 'lineups', 'ballots', 'votes'];
  for (const tc of topColls) {
    try {
      const snap = await getDocs(collection(db, tc));
      if (snap.docs.length > 0) {
        console.log(`Top collection ${tc} has ${snap.docs.length} docs`);
      }
    } catch (e) {}
  }

  process.exit(0);
}

scanAllCollections();

import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, collection, getDocs } from 'firebase/firestore';
import config from './firebase-applet-config.json' with { type: 'json' };

const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function inspectPositionsAndMatches() {
  const gId = 'grp_7ide3e2_1787807395615';
  const gDoc = await getDoc(doc(db, 'groups', gId));
  const memberIds = gDoc.data()?.memberIds || [];
  
  const usersSnap = await getDocs(collection(db, 'users'));
  const cardsSnap = await getDocs(collection(db, 'cards'));
  
  const userMap: Record<string, string> = {};
  usersSnap.docs.forEach(d => { userMap[d.id] = d.data().nick || d.data().name || d.id; });

  const players: any[] = [];
  cardsSnap.docs.forEach(d => {
    if (memberIds.includes(d.id)) {
      const c = d.data();
      players.push({
        id: d.id,
        name: userMap[d.id] || c.name || d.id,
        position: c.position,
        secondaryPosition: c.secondaryPosition,
        isGK: c.isGK,
        special: c.special,
        ovr: c.overall
      });
    }
  });

  console.log('=== FUTSABADAO PLAYERS AND REAL POSITIONS ===');
  players.sort((a, b) => a.name.localeCompare(b.name)).forEach(p => {
    console.log(`${p.name.padEnd(16)} | pos: ${p.position || '?'}, sec: ${p.secondaryPosition || '-'}, isGK: ${p.isGK || false}, special: ${p.special}`);
  });

  process.exit(0);
}

inspectPositionsAndMatches();

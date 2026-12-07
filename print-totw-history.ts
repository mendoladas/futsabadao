import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, collection, getDocs } from 'firebase/firestore';
import config from './firebase-applet-config.json' with { type: 'json' };

const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function printTotwHistory() {
  const gId = 'grp_7ide3e2_1787807395615';
  const gDoc = await getDoc(doc(db, 'groups', gId));
  const gData = gDoc.data() || {};

  const usersSnap = await getDocs(collection(db, 'users'));
  const userMap: Record<string, string> = {};
  usersSnap.docs.forEach(d => {
    userMap[d.id] = d.data().nick || d.data().name || d.id;
  });

  const cardsSnap = await getDocs(collection(db, 'cards'));
  const cardMap: Record<string, any> = {};
  cardsSnap.docs.forEach(d => {
    cardMap[d.id] = d.data();
  });

  (gData.totwHistory || []).forEach((h: any) => {
    console.log(`\n=================== ROUND ${h.round} ===================`);
    console.log(`Formation: ${h.formation}`);
    console.log(`PublishedAt: ${h.publishedAt} (${new Date(h.publishedAt).toISOString()})`);
    console.log(`VotesCount: ${h.votesCount}`);
    console.log(`Winners:`, (h.winners || []).map((id: string) => `${userMap[id] || id} (${cardMap[id]?.position || '?'})`));
    console.log(`Slots:`);
    Object.entries(h.lineup?.slots || {}).forEach(([slot, id]) => {
      console.log(`  ${slot}: ${userMap[id as string] || id} [pos=${cardMap[id as string]?.position || '?'}, isGK=${cardMap[id as string]?.isGK}]`);
    });
  });
  process.exit(0);
}

printTotwHistory();

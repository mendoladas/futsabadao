import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, collection, getDocs } from 'firebase/firestore';
import config from './firebase-applet-config.json' with { type: 'json' };

const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function decodeHistory() {
  const gId = 'grp_7ide3e2_1787807395615';
  const gDoc = await getDoc(doc(db, 'groups', gId));
  const gData = gDoc.data() || {};

  const usersSnap = await getDocs(collection(db, 'users'));
  const userMap: Record<string, any> = {};
  usersSnap.docs.forEach(d => {
    userMap[d.id] = d.data();
  });

  const cardsSnap = await getDocs(collection(db, 'cards'));
  const cardMap: Record<string, any> = {};
  cardsSnap.docs.forEach(d => {
    cardMap[d.id] = d.data();
  });

  (gData.totwHistory || []).forEach((h: any) => {
    console.log(`\n=================== ROUND ${h.round} (${h.formation}) ===================`);
    console.log(`ID: ${h.id}, publishedAt: ${h.publishedAt}`);
    console.log('Winners:');
    (h.winners || []).forEach((id: string) => {
      const u = userMap[id];
      const c = cardMap[id];
      console.log(`  - ${u?.nick || u?.name} (${id}): pos=${c?.position}, isGK=${c?.isGK}`);
    });
    console.log('Slots:');
    Object.entries(h.lineup?.slots || {}).forEach(([slot, id]) => {
      const u = userMap[id as string];
      const c = cardMap[id as string];
      console.log(`  ${slot}: ${u?.nick || u?.name} (${id}) [Card Position: ${c?.position}, isGK: ${c?.isGK}]`);
    });
  });

  // Also check Match totwWinners
  const matchesSnap = await getDocs(collection(db, 'groups', gId, 'matches'));
  matchesSnap.docs.forEach(d => {
    const m = d.data();
    console.log(`\nMatch ${m.matchNumber || m.id} (Date: ${m.date}, totwRound: ${m.totwRound}):`);
    console.log('  totwWinners on match:', (m.totwWinners || []).map((id: string) => `${userMap[id]?.nick || userMap[id]?.name || id}`));
    console.log('  motmWinners on match:', (m.motmWinners || []).map((id: string) => `${userMap[id]?.nick || userMap[id]?.name || id}`));
  });

  process.exit(0);
}

decodeHistory();

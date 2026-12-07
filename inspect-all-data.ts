import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, collection, getDocs } from 'firebase/firestore';
import config from './firebase-applet-config.json' with { type: 'json' };

const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function inspectAllMatchesAndCollections() {
  const gId = 'grp_7ide3e2_1787807395615';
  
  // 1. All fields on all matches
  const matchesSnap = await getDocs(collection(db, 'groups', gId, 'matches'));
  console.log('--- ALL MATCHES KEYS & DATA ---');
  matchesSnap.docs.forEach(d => {
    const data = d.data();
    console.log(`\nMatch Doc ID: ${d.id}, Match Number: ${data.matchNumber}, Date: ${data.date}`);
    console.log('Keys:', Object.keys(data));
    if (data.totwVotes) console.log('data.totwVotes:', JSON.stringify(data.totwVotes));
    if (data.totwLineup) console.log('data.totwLineup:', JSON.stringify(data.totwLineup));
    if (data.lineup) console.log('data.lineup:', JSON.stringify(data.lineup));
    if (data.ballots) console.log('data.ballots:', JSON.stringify(data.ballots));
    if (data.votes) console.log('data.votes:', JSON.stringify(data.votes));
    if (data.tieBreakDecision) console.log('data.tieBreakDecision:', JSON.stringify(data.tieBreakDecision));
    if (data.totwWinners) console.log('data.totwWinners:', JSON.stringify(data.totwWinners));
  });

  // 2. Check all subcollections of groups/gId
  // In web SDK we cannot listCollections directly, but we can check common ones:
  const subcols = ['matches', 'lineups', 'chat', 'totw', 'totwVotes', 'history', 'votes', 'auditLogs', 'rounds'];
  for (const sub of subcols) {
    try {
      const snap = await getDocs(collection(db, 'groups', gId, sub));
      console.log(`Subcollection ${sub}: docs count = ${snap.docs.length}`);
      if (snap.docs.length > 0 && sub !== 'matches' && sub !== 'chat' && sub !== 'auditLogs') {
        snap.docs.forEach(sd => console.log(`  ${sd.id}:`, JSON.stringify(sd.data())));
      }
    } catch (e) {}
  }

  // 3. Check group doc root fields
  const gDoc = await getDoc(doc(db, 'groups', gId));
  const gData = gDoc.data() || {};
  console.log('\nGroup doc keys:', Object.keys(gData));
  Object.keys(gData).forEach(k => {
    if (k.toLowerCase().includes('totw') || k.toLowerCase().includes('history') || k.toLowerCase().includes('lineup') || k.toLowerCase().includes('vote') || k.toLowerCase().includes('round')) {
      console.log(`group.${k}:`, JSON.stringify(gData[k]));
    }
  });

  process.exit(0);
}

inspectAllMatchesAndCollections().catch(e => {
  console.error(e);
  process.exit(1);
});

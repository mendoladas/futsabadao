import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, collection, getDocs } from 'firebase/firestore';
import config from './firebase-applet-config.json' with { type: 'json' };

const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function inspectAll() {
  const gId = 'grp_7ide3e2_1787807395615';
  const gDoc = await getDoc(doc(db, 'groups', gId));
  const gData = gDoc.data();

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

  console.log('=== GROUP TOTW HISTORY ===');
  const history = gData?.totwHistory || [];
  history.forEach((h: any) => {
    console.log(`\n--- ROUND ${h.round} ---`);
    console.log(`id: ${h.id}`);
    console.log(`formation: ${h.formation}`);
    console.log(`publishedAt: ${h.publishedAt} (${new Date(h.publishedAt).toISOString()})`);
    console.log(`votesCount: ${h.votesCount}`);
    console.log(`winners (${h.winners?.length}):`, (h.winners || []).map((w: string) => `${userMap[w] || w} (pos:${cardMap[w]?.position || '?'})`));
    console.log(`lineup formation: ${h.lineup?.formation}`);
    console.log(`lineup slots:`, JSON.stringify(h.lineup?.slots));
    if (h.lineup?.slots) {
      Object.entries(h.lineup.slots).forEach(([slot, uid]: [string, any]) => {
        console.log(`  slot [${slot}]: ${userMap[uid] || uid} (${cardMap[uid]?.position || '?'})`);
      });
    }
    console.log(`customPositions:`, JSON.stringify(h.lineup?.customPositions));
  });

  console.log('\n=== CURRENT TOTW ===');
  console.log(JSON.stringify(gData?.currentTotw, null, 2));

  console.log('\n=== MATCHES ===');
  const matchesSnap = await getDocs(collection(db, 'groups', gId, 'matches'));
  matchesSnap.docs.forEach(mDoc => {
    const m = mDoc.data();
    console.log(`\nMatch Doc ID: ${mDoc.id}, Match #${m.matchNumber}, Date: ${m.date}`);
    console.log(`  totwRound: ${m.totwRound}`);
    console.log(`  totwWinners:`, (m.totwWinners || []).map((w: string) => userMap[w] || w));
    console.log(`  motmWinners:`, (m.motmWinners || []).map((w: string) => userMap[w] || w));
    console.log(`  mvpVotes count: ${Object.keys(m.mvpVotes || {}).length}`);
    if (m.mvpVotes) {
      console.log(`  mvpVotes voters:`, Object.keys(m.mvpVotes).map(k => userMap[k] || k));
    }
  });

  console.log('\n=== LINEUPS SUBCOLLECTION ===');
  const lineupsSnap = await getDocs(collection(db, 'groups', gId, 'lineups'));
  lineupsSnap.docs.forEach(lDoc => {
    console.log(`Lineup Doc ID: ${lDoc.id}`, JSON.stringify(lDoc.data()));
  });

  process.exit(0);
}

inspectAll().catch(e => {
  console.error(e);
  process.exit(1);
});

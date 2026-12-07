import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, collection, getDocs } from 'firebase/firestore';
import config from './firebase-applet-config.json' with { type: 'json' };

const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function inspectMatchesAndLogs() {
  const gId = 'grp_7ide3e2_1787807395615';
  
  // 1. Audit logs
  console.log('=== AUDIT LOGS ===');
  const logsSnap = await getDocs(collection(db, 'groups', gId, 'auditLogs'));
  console.log(`Total logs: ${logsSnap.docs.length}`);
  logsSnap.docs.forEach(d => {
    const l = d.data();
    console.log(`[${new Date(l.timestamp || l.createdAt || 0).toISOString()}] action: ${l.action}, details: ${l.details || JSON.stringify(l)}`);
  });

  // 2. Matches full details
  console.log('\n=== MATCHES FULL DETAILS ===');
  const matchesSnap = await getDocs(collection(db, 'groups', gId, 'matches'));
  const usersSnap = await getDocs(collection(db, 'users'));
  const userMap: Record<string, string> = {};
  usersSnap.docs.forEach(d => { userMap[d.id] = d.data().nick || d.data().name || d.id; });

  const cardsSnap = await getDocs(collection(db, 'cards'));
  const cardMap: Record<string, any> = {};
  cardsSnap.docs.forEach(d => { cardMap[d.id] = d.data(); });

  matchesSnap.docs.forEach(d => {
    const m = d.data();
    console.log(`\n--- MATCH #${m.matchNumber || '?'} (${m.date}) ---`);
    console.log(`Team A (${m.teamAName || 'A'}):`, (m.teamA || []).map((id: string) => `${userMap[id]} (${cardMap[id]?.position || '?'})`));
    console.log(`Team B (${m.teamBName || 'B'}):`, (m.teamB || []).map((id: string) => `${userMap[id]} (${cardMap[id]?.position || '?'})`));
    console.log(`Bench:`, (m.bench || []).map((id: string) => `${userMap[id]} (${cardMap[id]?.position || '?'})`));
    console.log(`Events:`, (m.events || []).map((e: any) => `${e.type} by ${userMap[e.userId]} (minute ${e.minute || '?'})`));
    console.log(`totwWinners:`, (m.totwWinners || []).map((id: string) => `${userMap[id]} (${cardMap[id]?.position || '?'})`));
    console.log(`motmWinners:`, (m.motmWinners || []).map((id: string) => `${userMap[id]} (${cardMap[id]?.position || '?'})`));
    if (m.mvpVotes) {
      console.log(`MVP Votes details:`);
      Object.entries(m.mvpVotes).forEach(([voter, v]: [string, any]) => {
        console.log(`  ${userMap[voter]}: 1st=${userMap[v.top1]}, 2nd=${userMap[v.top2]}, 3rd=${userMap[v.top3]}, surprise=${userMap[v.surprise] || v.surprise}`);
      });
    }
  });

  process.exit(0);
}

inspectMatchesAndLogs().catch(e => {
  console.error(e);
  process.exit(1);
});

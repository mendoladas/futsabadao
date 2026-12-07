import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, collection, getDocs } from 'firebase/firestore';
import config from './firebase-applet-config.json' with { type: 'json' };

const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function inspectChatAndLogs() {
  const gId = 'grp_7ide3e2_1787807395615';

  console.log('--- CHAT MESSAGES ---');
  const chatSnap = await getDocs(collection(db, 'groups', gId, 'chat'));
  chatSnap.docs.forEach(d => {
    console.log(d.id, JSON.stringify(d.data()));
  });

  console.log('\n--- ALL AUDIT LOGS ---');
  const auditSnap = await getDocs(collection(db, 'groups', gId, 'auditLogs'));
  auditSnap.docs.forEach(d => {
    console.log(d.id, JSON.stringify(d.data()));
  });

  process.exit(0);
}

inspectChatAndLogs();

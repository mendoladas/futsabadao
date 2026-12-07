import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, collection, getDocs } from 'firebase/firestore';
import config from './firebase-applet-config.json' with { type: 'json' };

const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function checkGroupFields() {
  const gId = 'grp_7ide3e2_1787807395615';
  const gDoc = await getDoc(doc(db, 'groups', gId));
  const data = gDoc.data();
  console.log('Group keys:', Object.keys(data || {}));
  console.log('totwVotes:', JSON.stringify(data?.totwVotes));
  console.log('totwCustomPositions:', JSON.stringify(data?.totwCustomPositions));
  console.log('totwFormation:', data?.totwFormation);
  console.log('totwCandidates:', data?.totwCandidates);
  console.log('totwDeadline:', data?.totwDeadline);
  console.log('totwHistory length:', data?.totwHistory?.length);
  
  process.exit(0);
}

checkGroupFields();

import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, updateDoc, collection, getDocs, setDoc } from 'firebase/firestore';
import config from './firebase-applet-config.json' with { type: 'json' };

const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

const USER_IDS = {
  FILIPE: 'mbbKAXk0YZfQmwOlkjOVUMMft5N2',
  GIAN: 'ENgePSBB4Phs4LlEbuaVlEv9MD12',
  HENRIQUE: '0Dsjj3mQ4vWFDt2UtjvDmdSTwf52',
  MENDES: 'kA2OxOfjfnZp7eWzAI679cxyCZS2',
  LEO: 'RWYjWaJ1EeR6Kmk2cKfYO4jgHNl1',
  ENZOLA: 'ELFVkhxSYeSY7WbCpTZ3MOi8eAe2',
  ENILSON: '69ks8YjIEgd1oXEytTYyV6Cd8eV2',
  HOYER: '7ZTXTS9gYIbRz2yNtWDIfsspCay1',
  DANI: 'z5QpKHBBJEUNBzDzStgfldLu0Tc2',
  GIOVANNI: '4tEZ3chbgGM33n1HylWv7SDv7Qh1',
  ARTHUR: 'yPXmLE7YvyL0ql76cT1jdMaqcRi1',
  JAIRO_CUPIM: 'bzk98ijfHRgzVMYQgzs1K9nS88D2',
  GUI: '037B6f6lLkRIVXNmq95u4t86V7w2',
  YANNIS: 'vkteLkdDrAX04c3NzXkAABfNXz63',
  NICOLAS: 'AROJHFX1eQdH1K3rPKkR5E2HFCJ3',
  SENNA: 'Wh3yA0I5l9WcuBik7gWWqWtEUrz1',
  JOAO: '7ExEQ8UZ8bR33SztefrfP89PiMz1',
  CAIO: 'VyFEKfNAXWcHzQbbspvstZHwjhH2',
  FLAVIO: 'qTMRJmiEBEXOSn1uMMoiGdUJRtK2',
};

async function updateTotwHistory() {
  const gId = 'grp_7ide3e2_1787807395615';
  console.log('Connecting to group:', gId);

  const gDocRef = doc(db, 'groups', gId);
  const gSnap = await getDoc(gDocRef);
  if (!gSnap.exists()) {
    throw new Error('Group not found: ' + gId);
  }
  const groupData = gSnap.data() || {};
  const currentHistory = (groupData.totwHistory || []).slice();

  // 1. RECONSTRUCT ROUND 1 (31/08/2026)
  // Gian in GOL, HENRIQUE (MVP), Mendes, Leo, Enzola, Enilson, Hoyer in outfield
  const round1Slots: Record<string, string> = {
    gol: USER_IDS.GIAN,
    def1: USER_IDS.ENZOLA,
    def2: USER_IDS.ENILSON,
    mei1: USER_IDS.LEO,
    mei2: USER_IDS.MENDES,
    ata1: USER_IDS.HENRIQUE,
    ata2: USER_IDS.HOYER,
  };
  const round1Winners = [
    USER_IDS.GIAN,
    USER_IDS.ENZOLA,
    USER_IDS.ENILSON,
    USER_IDS.LEO,
    USER_IDS.MENDES,
    USER_IDS.HENRIQUE,
    USER_IDS.HOYER,
  ];

  // 2. RECONSTRUCT ROUND 2 (05/09/2026)
  // Filipe in GOL (MVP & TOTW GK), Leo, Dani, Giovanni, Mendes, Arthur + Jairo Cupim (Vice-MVP)
  const round2Slots: Record<string, string> = {
    gol: USER_IDS.FILIPE,
    def1: USER_IDS.DANI,
    def2: USER_IDS.GIOVANNI,
    mei1: USER_IDS.LEO,
    mei2: USER_IDS.MENDES,
    ata1: USER_IDS.ARTHUR,
    ata2: USER_IDS.JAIRO_CUPIM,
  };
  const round2Winners = [
    USER_IDS.FILIPE,
    USER_IDS.DANI,
    USER_IDS.GIOVANNI,
    USER_IDS.LEO,
    USER_IDS.MENDES,
    USER_IDS.ARTHUR,
    USER_IDS.JAIRO_CUPIM,
  ];

  // 3. RECONSTRUCT ROUND 3 (07/09/2026)
  // Filipe in GOL (MVP & TOTW GK), GUI, Giovanni, Nicolas, SENNA, HENRIQUE, Yannis
  const round3Slots: Record<string, string> = {
    gol: USER_IDS.FILIPE,
    def1: USER_IDS.GUI,
    def2: USER_IDS.GIOVANNI,
    mei1: USER_IDS.NICOLAS,
    mei2: USER_IDS.SENNA,
    ata1: USER_IDS.HENRIQUE,
    ata2: USER_IDS.YANNIS,
  };
  const round3Winners = [
    USER_IDS.FILIPE,
    USER_IDS.GUI,
    USER_IDS.GIOVANNI,
    USER_IDS.NICOLAS,
    USER_IDS.SENNA,
    USER_IDS.HENRIQUE,
    USER_IDS.YANNIS,
  ];

  // Find or create Round 1, 2, 3 records in history
  const round1Hist = currentHistory.find((h: any) => h.round === 1) || {};
  const round2Hist = currentHistory.find((h: any) => h.round === 2) || {};
  const round3Hist = currentHistory.find((h: any) => h.round === 3) || {};
  const round4Hist = currentHistory.find((h: any) => h.round === 4) || {};

  const updatedHistory = [
    {
      ...round1Hist,
      id: round1Hist.id || 'totw_rd_1_1788188400000',
      round: 1,
      formation: '1-2-2-2',
      publishedAt: round1Hist.publishedAt || 1788188400000,
      winners: round1Winners,
      lineup: {
        formation: '1-2-2-2',
        slots: round1Slots,
        isManualOverride: true,
      },
    },
    {
      ...round2Hist,
      id: round2Hist.id || 'totw_rd_2_1788620400000',
      round: 2,
      formation: '1-2-2-2',
      publishedAt: round2Hist.publishedAt || 1788620400000,
      winners: round2Winners,
      lineup: {
        formation: '1-2-2-2',
        slots: round2Slots,
        isManualOverride: true,
      },
    },
    {
      ...round3Hist,
      id: round3Hist.id || 'totw_rd_3_1788793200000',
      round: 3,
      formation: '1-2-2-2',
      publishedAt: round3Hist.publishedAt || 1788793200000,
      winners: round3Winners,
      lineup: {
        formation: '1-2-2-2',
        slots: round3Slots,
        isManualOverride: true,
      },
    },
    ...(round4Hist.round ? [round4Hist] : currentHistory.filter((h: any) => h.round >= 4)),
  ].sort((a: any, b: any) => a.round - b.round);

  console.log('Writing updated totwHistory to group doc...');
  await updateDoc(gDocRef, {
    totwHistory: updatedHistory,
    updatedAt: Date.now(),
  });
  console.log('Group doc updated successfully!');

  // 4. UPDATE MATCH DOCUMENTS
  const matchesSnap = await getDocs(collection(db, 'groups', gId, 'matches'));
  for (const d of matchesSnap.docs) {
    const m = d.data();
    if (m.matchNumber === 1 || m.totwRound === 1 || m.date === '2026-08-31') {
      console.log('Updating Match 1 doc:', d.id);
      // Remove Filipe from evaluations if present
      const evaluations = { ...(m.evaluations || {}) };
      delete evaluations[USER_IDS.FILIPE];

      await updateDoc(doc(db, 'groups', gId, 'matches', d.id), {
        totwWinners: round1Winners,
        motmWinners: [USER_IDS.HENRIQUE, USER_IDS.GIAN, USER_IDS.GUI],
        evaluations,
        totwRound: 1,
        matchNumber: 1,
        updatedAt: Date.now(),
      });
    } else if (m.matchNumber === 2 || m.totwRound === 2 || m.date === '2026-09-05') {
      console.log('Updating Match 2 doc:', d.id);
      await updateDoc(doc(db, 'groups', gId, 'matches', d.id), {
        totwWinners: round2Winners,
        motmWinners: [USER_IDS.FILIPE, USER_IDS.JAIRO_CUPIM, USER_IDS.MENDES],
        totwRound: 2,
        matchNumber: 2,
        updatedAt: Date.now(),
      });
    } else if (m.matchNumber === 3 || m.totwRound === 3 || m.date === '2026-09-07') {
      console.log('Updating Match 3 doc:', d.id);
      await updateDoc(doc(db, 'groups', gId, 'matches', d.id), {
        totwWinners: round3Winners,
        motmWinners: [USER_IDS.FILIPE, USER_IDS.LEO, USER_IDS.MENDES],
        totwRound: 3,
        matchNumber: 3,
        updatedAt: Date.now(),
      });
    }
  }

  // 5. UPDATE PLAYER CARDS FOR ALL MEMBERS TO KEEP TOTW COUNTS AND MVP COUNTS IN PERFECT SYNC
  console.log('Recalculating card statistics from verified matches and totwHistory...');
  const allWinnersAcrossRounds = updatedHistory.flatMap((h: any) => h.winners || []);
  const totwCountPerUser: Record<string, number> = {};
  for (const uid of allWinnersAcrossRounds) {
    totwCountPerUser[uid] = (totwCountPerUser[uid] || 0) + 1;
  }

  const matchesAfterUpdate = await getDocs(collection(db, 'groups', gId, 'matches'));
  const mvpCountPerUser: Record<string, number> = {};
  matchesAfterUpdate.docs.forEach((d) => {
    const m = d.data();
    const mvpId = m.motmWinners?.[0];
    if (mvpId) {
      mvpCountPerUser[mvpId] = (mvpCountPerUser[mvpId] || 0) + 1;
    }
  });

  const cardsSnap = await getDocs(collection(db, 'cards'));
  for (const cDoc of cardsSnap.docs) {
    const uid = cDoc.id;
    const cardData = cDoc.data();
    const totwCount = totwCountPerUser[uid] || 0;
    const mvpCount = mvpCountPerUser[uid] || 0;

    const updates: Record<string, any> = {
      totwAppearances: totwCount,
      totwCount: totwCount,
      motmTitles: mvpCount,
      updatedAt: Date.now(),
    };

    // If user has totw appearances, ensure special status is totw if not tots/totm
    if (totwCount > 0 && (!cardData.special || cardData.special === 'none')) {
      updates.special = 'totw';
    }

    await setDoc(doc(db, 'cards', uid), updates, { merge: true });
  }

  console.log('Done! All matches, totwHistory, and player cards successfully updated.');
  process.exit(0);
}

updateTotwHistory().catch((err) => {
  console.error('Error updating TOTW history:', err);
  process.exit(1);
});

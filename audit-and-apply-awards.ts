import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, updateDoc, collection, getDocs, setDoc, deleteField } from 'firebase/firestore';
import config from './firebase-applet-config.json' with { type: 'json' };

const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

const USER_IDS = {
  FILIPE: 'mbbKAXk0YZfQmwOlkjOVUMMft5N2',
  GIAN: 'ENgePSBB4Phs4LlEbuaVlEv9MD12',
  HENRIQUE: '0Dsjj3mQ4vWFDt2UtjvDmdSTwf52',
  MENDES: 'kA2OxOfjfnZp7eWzAI679cxyCZS2',
  MENDES_SESSION: 'XrtJgsGFKsSiMWNtL2r8zCpHXqs2',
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

async function auditAndApplyAwards() {
  const gId = 'grp_7ide3e2_1787807395615';
  console.log('Auditing group:', gId);

  const gDocRef = doc(db, 'groups', gId);
  const gSnap = await getDoc(gDocRef);
  if (!gSnap.exists()) {
    throw new Error('Group not found');
  }
  const groupData = gSnap.data() || {};

  // 1. Ensure user's session UID is in moderators and memberIds
  const currentMods = Array.isArray(groupData.moderators) ? [...groupData.moderators] : [];
  if (!currentMods.includes(USER_IDS.MENDES_SESSION)) {
    currentMods.push(USER_IDS.MENDES_SESSION);
  }
  const currentMembers = Array.isArray(groupData.memberIds) ? [...groupData.memberIds] : [];
  if (!currentMembers.includes(USER_IDS.MENDES_SESSION)) {
    currentMembers.push(USER_IDS.MENDES_SESSION);
  }

  // 2. Define exact, verified TOTW history
  const round1Winners = [
    USER_IDS.GIAN,
    USER_IDS.ENZOLA,
    USER_IDS.GUI,
    USER_IDS.LEO,
    USER_IDS.MENDES,
    USER_IDS.HENRIQUE,
    USER_IDS.HOYER,
  ];
  const round1Slots = {
    gol: USER_IDS.GIAN,
    def1: USER_IDS.ENZOLA,
    def2: USER_IDS.GUI,
    mei1: USER_IDS.LEO,
    mei2: USER_IDS.MENDES,
    ata1: USER_IDS.HENRIQUE,
    ata2: USER_IDS.HOYER,
  };

  const round2Winners = [
    USER_IDS.FILIPE,
    USER_IDS.DANI,
    USER_IDS.ENZOLA,
    USER_IDS.HOYER,
    USER_IDS.MENDES,
    USER_IDS.GUI,
    USER_IDS.JAIRO_CUPIM,
  ];
  const round2Slots = {
    gol: USER_IDS.FILIPE,
    def1: USER_IDS.DANI,
    def2: USER_IDS.ENZOLA,
    mei1: USER_IDS.HOYER,
    mei2: USER_IDS.MENDES,
    ata1: USER_IDS.GUI,
    ata2: USER_IDS.JAIRO_CUPIM,
  };

  const round3Winners = [
    USER_IDS.FILIPE,
    USER_IDS.GUI,
    USER_IDS.ENZOLA,
    USER_IDS.HOYER,
    USER_IDS.MENDES,
    USER_IDS.LEO,
    USER_IDS.DANI,
  ];
  const round3Slots = {
    gol: USER_IDS.FILIPE,
    def1: USER_IDS.GUI,
    def2: USER_IDS.ENZOLA,
    mei1: USER_IDS.HOYER,
    mei2: USER_IDS.MENDES,
    ata1: USER_IDS.LEO,
    ata2: USER_IDS.DANI,
  };

  const round4Winners = [
    USER_IDS.JOAO,
    USER_IDS.CAIO,
    USER_IDS.MENDES,
    USER_IDS.FLAVIO,
    USER_IDS.DANI,
    USER_IDS.ENZOLA,
    USER_IDS.HENRIQUE,
  ];
  const round4Slots = {
    gol: USER_IDS.DANI,
    def1: USER_IDS.ENZOLA,
    def2: USER_IDS.CAIO,
    mei1: USER_IDS.JOAO,
    mei2: USER_IDS.MENDES,
    ata1: USER_IDS.FLAVIO,
    ata2: USER_IDS.HENRIQUE,
  };

  const auditedHistory = [
    {
      id: 'totw_rd_1_1788188400000',
      round: 1,
      formation: '1-2-2-2',
      publishedAt: 1788188400000,
      winners: round1Winners,
      lineup: {
        formation: '1-2-2-2',
        slots: round1Slots,
        isManualOverride: true,
      },
    },
    {
      id: 'totw_rd_2_1788620400000',
      round: 2,
      formation: '1-2-2-2',
      publishedAt: 1788620400000,
      winners: round2Winners,
      lineup: {
        formation: '1-2-2-2',
        slots: round2Slots,
        isManualOverride: true,
      },
    },
    {
      id: 'totw_rd_3_1788793200000',
      round: 3,
      formation: '1-2-2-2',
      publishedAt: 1788793200000,
      winners: round3Winners,
      lineup: {
        formation: '1-2-2-2',
        slots: round3Slots,
        isManualOverride: true,
      },
    },
    {
      id: 'totw_rd_4_1789828798537',
      round: 4,
      formation: '1-2-2-2',
      publishedAt: 1789828798537,
      winners: round4Winners,
      lineup: {
        formation: '1-2-2-2',
        slots: round4Slots,
        isManualOverride: true,
      },
    },
  ];

  // 3. TOP 7 TOTM (Team of the Month - Cycle 1):
  // Mendes (4 TOTWs), Enzola (4 TOTWs), Dani (3 TOTWs), Hoyer (3 TOTWs), GUI (3 TOTWs), Filipe (2 TOTWs, 2 MVPs), HENRIQUE (2 TOTWs, 1 MVP)
  const top7TotmWinners = [
    USER_IDS.MENDES,
    USER_IDS.ENZOLA,
    USER_IDS.DANI,
    USER_IDS.HOYER,
    USER_IDS.GUI,
    USER_IDS.FILIPE,
    USER_IDS.HENRIQUE,
  ];

  const totsHistory = [
    {
      cycle: 1,
      status: 'completed',
      awardedAt: 1789828798537,
      winners: top7TotmWinners,
    },
  ];

  console.log('Updating group document with audited totwHistory, totsHistory, and moderators...');
  await updateDoc(gDocRef, {
    totwHistory: auditedHistory,
    totsHistory,
    moderators: currentMods,
    memberIds: currentMembers,
    currentTotw: auditedHistory[3],
    totwRound: 5,
    updatedAt: Date.now(),
  });

  // 4. Update match documents
  const matchesSnap = await getDocs(collection(db, 'groups', gId, 'matches'));
  for (const d of matchesSnap.docs) {
    const m = d.data();
    if (m.matchNumber === 1 || m.totwRound === 1 || m.date === '2026-08-31') {
      await updateDoc(doc(db, 'groups', gId, 'matches', d.id), {
        totwWinners: round1Winners,
        motmWinners: [USER_IDS.HENRIQUE, USER_IDS.GIAN, USER_IDS.GUI],
        totwRound: 1,
        matchNumber: 1,
        updatedAt: Date.now(),
      });
    } else if (m.matchNumber === 2 || m.totwRound === 2 || m.date === '2026-09-05') {
      await updateDoc(doc(db, 'groups', gId, 'matches', d.id), {
        totwWinners: round2Winners,
        motmWinners: [USER_IDS.FILIPE, USER_IDS.JAIRO_CUPIM, USER_IDS.MENDES],
        totwRound: 2,
        matchNumber: 2,
        updatedAt: Date.now(),
      });
    } else if (m.matchNumber === 3 || m.totwRound === 3 || m.date === '2026-09-07') {
      await updateDoc(doc(db, 'groups', gId, 'matches', d.id), {
        totwWinners: round3Winners,
        motmWinners: [USER_IDS.FILIPE, USER_IDS.LEO, USER_IDS.MENDES],
        totwRound: 3,
        matchNumber: 3,
        updatedAt: Date.now(),
      });
    } else if (m.matchNumber === 4 || m.totwRound === 4 || m.date === '2026-09-19') {
      await updateDoc(doc(db, 'groups', gId, 'matches', d.id), {
        totwWinners: round4Winners,
        motmWinners: [USER_IDS.JOAO, USER_IDS.CAIO, USER_IDS.MENDES],
        totwRound: 4,
        matchNumber: 4,
        updatedAt: Date.now(),
      });
    }
  }

  // 5. Accurate TOTW counts and awards map
  const totwCountMap: Record<string, number> = {
    [USER_IDS.MENDES]: 4,
    [USER_IDS.MENDES_SESSION]: 4,
    [USER_IDS.ENZOLA]: 4,
    [USER_IDS.DANI]: 3,
    [USER_IDS.HOYER]: 3,
    [USER_IDS.GUI]: 3,
    [USER_IDS.FILIPE]: 2,
    [USER_IDS.HENRIQUE]: 2,
    [USER_IDS.LEO]: 2,
    [USER_IDS.JOAO]: 1,
    [USER_IDS.CAIO]: 1,
    [USER_IDS.FLAVIO]: 1,
    [USER_IDS.JAIRO_CUPIM]: 1,
    [USER_IDS.GIAN]: 1,
  };

  const motmTitlesMap: Record<string, number> = {
    [USER_IDS.FILIPE]: 2,
    [USER_IDS.HENRIQUE]: 1,
    [USER_IDS.JOAO]: 1,
  };

  const totmSet = new Set(top7TotmWinners);
  totmSet.add(USER_IDS.MENDES_SESSION); // Session account of Mendes

  console.log('Auditing and updating cards in database...');
  const cardsSnap = await getDocs(collection(db, 'cards'));
  let updatedCount = 0;
  let revokedCount = 0;

  for (const cDoc of cardsSnap.docs) {
    const uid = cDoc.id;
    const cardData = cDoc.data();
    const totwCount = totwCountMap[uid] || 0;
    const motmCount = motmTitlesMap[uid] || 0;
    const isTotm = totmSet.has(uid);

    let newSpecial = 'none';
    if (isTotm) {
      newSpecial = 'totm';
    } else if (totwCount > 0) {
      newSpecial = 'totw';
    } else if (cardData.special === 'icon' || cardData.special === 'evento') {
      newSpecial = cardData.special;
    }

    const updates: Record<string, any> = {
      totwCount: totwCount,
      totwAppearances: totwCount,
      totmCount: isTotm ? 1 : 0,
      motmTitles: motmCount,
      special: newSpecial,
      updatedAt: Date.now(),
    };

    if (isTotm) {
      updates.totmAwardedAt = Date.now();
      updates.totmExpiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000;
    } else {
      updates.totmAwardedAt = deleteField();
      updates.totmExpiresAt = deleteField();
    }

    if (totwCount > 0) {
      updates.totwAwardedAt = Date.now();
      updates.totwExpiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
    } else {
      updates.totwAwardedAt = deleteField();
      updates.totwExpiresAt = deleteField();
    }

    if (cardData.special !== newSpecial || cardData.totwCount !== totwCount || cardData.totmCount !== (isTotm ? 1 : 0)) {
      if (newSpecial === 'none' && (cardData.special === 'totw' || cardData.special === 'totm' || cardData.special === 'tots')) {
        revokedCount++;
      } else {
        updatedCount++;
      }
    }

    await updateDoc(doc(db, 'cards', uid), updates);
  }

  console.log(`Cards updated: ${updatedCount} awarded/synced, ${revokedCount} revoked from non-winners.`);
  console.log('Audit and awards application complete!');
  process.exit(0);
}

auditAndApplyAwards().catch((err) => {
  console.error('Error in auditAndApplyAwards:', err);
  process.exit(1);
});

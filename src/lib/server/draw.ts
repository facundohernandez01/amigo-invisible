import { randomInt } from 'node:crypto';
import { Timestamp, type DocumentReference, type Transaction } from 'firebase-admin/firestore';

export interface DrawParticipant {
  uid: string;
  displayName: string;
}

export function assignParticipants(
  tx: Transaction,
  sessionRef: DocumentReference,
  participants: DrawParticipant[],
): void {
  if (participants.length < 3) {
    throw new Error('Se necesitan al menos 3 participantes para sortear.');
  }

  // Fisher-Yates con crypto.randomInt: aleatorio criptográficamente y sin sesgo.
  const shuffled = [...participants];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }

  // Ciclo único: cada persona regala una vez y recibe exactamente una vez.
  const drawnAt = Timestamp.now();
  shuffled.forEach((giver, index) => {
    const receiver = shuffled[(index + 1) % shuffled.length]!;
    tx.set(sessionRef.collection('assignments').doc(giver.uid), {
      receiverUid: receiver.uid,
      receiverName: receiver.displayName,
      drawnAt,
    });
  });
}

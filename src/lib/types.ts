// Tipos compartidos entre servidor y cliente. 100% serializables: nunca importar
// desde acá código del servidor (Firebase Admin, Nodemailer, secretos).

export type SessionStatus = 'open' | 'full' | 'drawn';

export interface WishlistItem {
  text: string;
  url?: string;
}

export interface PublicSession {
  id: string;
  name: string;
  maxParticipants: number;
  participantCount: number;
  spotsLeft: number;
  suggestedAmount: number;
  currency: string;
  eventDate: string | null;
  status: SessionStatus;
  joinedNames: string[];
  // Estos tres flags se calculan SERVER-SIDE comparando el uid del ID token.
  // Nunca exponemos emails ni wishlists de terceros.
  isAdmin: boolean;
  isParticipant: boolean;
  hasWishlist: boolean;
  // SOLO la lista del usuario autenticado; nunca la de terceros.
  myWishlist?: WishlistItem[];
}

export interface CreateSessionResponse {
  id: string;
  url: string;
}

export interface JoinResponse {
  ok: true;
  completed: boolean;
  status: SessionStatus;
}

export interface MyAssignment {
  sessionName: string;
  receiverName: string;
  receiverWishlist: WishlistItem[];
  suggestedAmount: number;
  currency: string;
  eventDate: string | null;
}

export interface MyAssignmentResponse {
  drawn: boolean;
  assignment?: MyAssignment;
}

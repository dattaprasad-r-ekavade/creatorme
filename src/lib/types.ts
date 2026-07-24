export type UserRole = 'fan' | 'creator';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  created_at: string;
}

export interface CreatorProfile {
  id: string;
  user_id: string;
  username: string;
  display_name: string;
  bio: string;
  upi_id: string;
  unlock_price_inr: number;
  is_active: number;
  created_at: string;
}

export interface Post {
  id: string;
  creator_id: string;
  content: string;
  media_type: 'text' | 'image';
  is_locked: number;
  created_at: string;
}

export type UnlockStatus = 'pending' | 'confirmed' | 'rejected';

export interface Unlock {
  id: string;
  fan_user_id: string;
  creator_id: string;
  amount_inr: number;
  utr: string;
  status: UnlockStatus;
  created_at: string;
  confirmed_at: string | null;
}

export interface Conversation {
  id: string;
  fan_user_id: string;
  creator_id: string;
  created_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isAdmin: boolean;
}

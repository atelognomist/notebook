// ============================================================================
// Auth Store — Our Infinite Notebook
// ============================================================================
// Zustand store for authentication state with localStorage persistence.
// Manages notebook creation, invite codes, and membership.
// ============================================================================

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AuthState {
  // State
  isAuthenticated: boolean;
  notebookId: string | null;
  memberId: string | null;
  displayName: string | null;
  inviteCode: string | null;
  isOwner: boolean;

  // Actions
  createNotebook: (displayName: string) => void;
  joinNotebook: (inviteCode: string, displayName: string) => boolean;
  logout: () => void;
}

/** Generate a simple random ID */
function generateId(): string {
  return crypto.randomUUID ? crypto.randomUUID() : 
    'xxxx-xxxx-xxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
}

/** Generate a human-friendly 6-character invite code */
function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // No ambiguous chars (0/O, 1/I/L)
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      // Initial state
      isAuthenticated: false,
      notebookId: null,
      memberId: null,
      displayName: null,
      inviteCode: null,
      isOwner: false,

      createNotebook: (displayName: string) => {
        const notebookId = generateId();
        const memberId = generateId();
        const inviteCode = generateInviteCode();

        // Store the notebook data in localStorage for the partner to validate against
        if (typeof window !== 'undefined') {
          const notebookData = {
            id: notebookId,
            inviteCode,
            members: [{ id: memberId, displayName }],
          };
          localStorage.setItem(`notebook_${inviteCode}`, JSON.stringify(notebookData));
        }

        set({
          isAuthenticated: true,
          notebookId,
          memberId,
          displayName,
          inviteCode,
          isOwner: true,
        });
      },

      joinNotebook: (inviteCode: string, displayName: string) => {
        // Look up the notebook by invite code in localStorage
        // (In production, this would validate against Supabase)
        if (typeof window !== 'undefined') {
          const stored = localStorage.getItem(`notebook_${inviteCode.toUpperCase()}`);
          if (!stored) return false;

          const notebookData = JSON.parse(stored);

          // Check max 2 members
          if (notebookData.members.length >= 2) return false;

          const memberId = generateId();
          notebookData.members.push({ id: memberId, displayName });
          localStorage.setItem(`notebook_${inviteCode.toUpperCase()}`, JSON.stringify(notebookData));

          set({
            isAuthenticated: true,
            notebookId: notebookData.id,
            memberId,
            displayName,
            inviteCode: inviteCode.toUpperCase(),
            isOwner: false,
          });
          return true;
        }
        return false;
      },

      logout: () => {
        set({
          isAuthenticated: false,
          notebookId: null,
          memberId: null,
          displayName: null,
          inviteCode: null,
          isOwner: false,
        });
      },
    }),
    {
      name: 'our-notebook-auth',
    }
  )
);

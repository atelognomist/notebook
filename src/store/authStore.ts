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
  initializeSession: (notebookId: string) => Promise<void>;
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

      initializeSession: async (notebookId: string) => {
        const state = get();
        // If we are already authenticated for this notebook, nothing to do
        if (state.isAuthenticated && state.notebookId === notebookId && state.memberId) {
          return;
        }

        // Generate or reuse memberId and displayName
        const memberId = state.notebookId === notebookId && state.memberId ? state.memberId : generateId();
        const displayName = state.notebookId === notebookId && state.displayName ? state.displayName : `Visitor-${Math.floor(100 + Math.random() * 900)}`;

        // If Supabase is configured, create the notebook and register member in background
        const { supabase, isSupabaseConfigured } = await import('@/lib/supabase');
        if (isSupabaseConfigured() && supabase) {
          try {
            // 1. Ensure notebook exists in the database
            const { data: notebook, error: notebookErr } = await supabase
              .from('notebooks')
              .select('id')
              .eq('id', notebookId)
              .maybeSingle();

            if (notebookErr) {
              console.error('[AuthStore] Error checking notebook existence:', notebookErr);
            }

            if (!notebook) {
              // Create the notebook
              const { error: insertErr } = await supabase
                .from('notebooks')
                .insert({ id: notebookId, invite_code_hash: notebookId });
              
              if (insertErr) {
                console.error('[AuthStore] Error creating notebook:', insertErr);
              }
            }

            // 2. Register member
            // First check if user_token is already registered in this notebook
            const { data: member, error: memberErr } = await supabase
              .from('notebook_members')
              .select('id')
              .eq('notebook_id', notebookId)
              .eq('user_token', memberId)
              .maybeSingle();

            if (memberErr) {
              console.error('[AuthStore] Error checking member existence:', memberErr);
            }

            if (!member) {
              // Check existing members to not violate check_max_members trigger
              const { data: members } = await supabase
                .from('notebook_members')
                .select('id')
                .eq('notebook_id', notebookId);

              if (!members || members.length < 2) {
                const { error: insertMemberErr } = await supabase
                  .from('notebook_members')
                  .insert({
                    id: memberId,
                    notebook_id: notebookId,
                    user_token: memberId,
                    display_name: displayName,
                  });

                if (insertMemberErr) {
                  console.error('[AuthStore] Error registering member:', insertMemberErr);
                }
              } else {
                console.warn('[AuthStore] Notebook is full, using local fallback credentials');
              }
            }
          } catch (err) {
            console.error('[AuthStore] Supabase initialization failed:', err);
          }
        }

        set({
          isAuthenticated: true,
          notebookId,
          memberId,
          displayName,
          inviteCode: notebookId.substring(0, 6).toUpperCase(),
          isOwner: true,
        });
      },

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

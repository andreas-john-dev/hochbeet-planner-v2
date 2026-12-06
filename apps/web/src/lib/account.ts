import type { AssistantAccountRequest } from '@hochbeet/contracts';
import { ASSISTANT_SESSION_HEADER } from '@hochbeet/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiFetch } from './api';
import { useApi } from './api-context';
import { ASSISTANT_PATH, canUseAssistant, newSessionId } from './assistant';
import { useAuth } from './auth/context';
import { currentLanguage } from './i18n';

/**
 * Deletes the signed-in user's data in every service (T-84): garden, catalog and, for accounts
 * that can use it, the assistant's memory and quota. Stops at the first failure; every step is
 * idempotent, so the whole sequence can simply be repeated. The Cognito user is deleted
 * afterwards (`useDeleteAccount()`), never before the data, so no data is left without account.
 */
export async function deleteAccountData(
  api: ApiFetch,
  { assistant }: { assistant: boolean },
): Promise<void> {
  // Garden before catalog: if the user gives up after a failure, no planting is left pointing
  // to a deleted own plant (such plantings would silently disappear from the beds).
  await api('/api/garden/account', { method: 'DELETE' });
  await api('/api/catalog/account', { method: 'DELETE' });
  if (assistant) {
    const body: AssistantAccountRequest = { account: 'delete', language: currentLanguage() };
    await api(ASSISTANT_PATH, {
      method: 'POST',
      headers: { [ASSISTANT_SESSION_HEADER]: newSessionId() },
      body: JSON.stringify(body),
    });
  }
}

/** Deletes all data, then the account itself; afterwards the user is signed out. */
export function useDeleteAccount() {
  const api = useApi();
  const { user, guest, deleteAccount } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await deleteAccountData(api, { assistant: canUseAssistant(user, guest) });
      await deleteAccount();
    },
    onSuccess: () => {
      queryClient.clear();
    },
  });
}

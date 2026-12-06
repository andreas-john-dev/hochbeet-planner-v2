import { useNavigate } from '@tanstack/react-router';
import { Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FormMessage } from '@/components/FormField';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDeleteAccount } from '@/lib/account';
import { apiErrorMessage } from '@/lib/api';
import { AuthFailure, authErrorMessage } from '@/lib/auth/errors';

const sameEmail = (typed: string, email: string) =>
  typed.trim().toLowerCase() === email.trim().toLowerCase();

/**
 * Deletes the account with all its data (T-84), after the user typed their email address.
 * While deleting, the dialog stays open; a failed step can simply be tried again.
 */
export function DeleteAccountCard({ email }: { email: string }) {
  const { t } = useTranslation(['profile', 'common']);
  const navigate = useNavigate();
  const deletion = useDeleteAccount();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const inputId = useId();
  const busy = deletion.isPending;

  const close = (open: boolean) => {
    if (busy) return;
    setConfirming(open);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('deleteAccount.title')}</CardTitle>
        <CardDescription>{t('deleteAccount.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          variant="outline"
          onClick={() => {
            deletion.reset();
            setTyped('');
            setConfirming(true);
          }}
        >
          <Trash2 aria-hidden />
          {t('deleteAccount.open')}
        </Button>
      </CardContent>
      <Dialog open={confirming} onOpenChange={close}>
        <DialogContent role="alertdialog">
          <DialogHeader>
            <DialogTitle>{t('deleteAccount.confirmTitle')}</DialogTitle>
            <DialogDescription>{t('deleteAccount.confirmText')}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor={inputId}>{t('deleteAccount.emailLabel')}</Label>
            <Input
              id={inputId}
              type="email"
              autoComplete="off"
              value={typed}
              disabled={busy}
              onChange={(event) => {
                setTyped(event.target.value);
              }}
            />
          </div>
          {deletion.isError && (
            <FormMessage tone="error">
              {deletion.error instanceof AuthFailure
                ? authErrorMessage(deletion.error)
                : apiErrorMessage(deletion.error)}
            </FormMessage>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                close(false);
              }}
            >
              {t('common:cancel')}
            </Button>
            <Button
              className="bg-red-700 text-white hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-700"
              disabled={busy || !sameEmail(typed, email)}
              onClick={() => {
                void deletion
                  .mutateAsync()
                  .then(() => navigate({ to: '/anmelden', search: { hinweis: 'geloescht' } }))
                  .catch(() => undefined);
              }}
            >
              {busy ? t('deleteAccount.deleting') : t('deleteAccount.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

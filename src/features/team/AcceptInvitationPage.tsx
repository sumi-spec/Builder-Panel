import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { apiRequest } from '@/lib/apiClient';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function AcceptInvitationPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { firebaseUser, isConfigured, signInWithEmail, registerWithEmail, refreshClaims, signOut } =
    useAuth();
  const token = searchParams.get('token') ?? '';
  const [mode, setMode] = useState<'sign-in' | 'register'>('sign-in');
  const [email, setEmail] = useState(firebaseUser?.email ?? '');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleAccountSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token) {
      toast.error('This invitation link is invalid or expired.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        if (password.length < 8 || password !== confirmPassword) {
          throw new Error('Use a password of at least 8 characters and confirm it correctly.');
        }
        await registerWithEmail({ email: email.trim(), password, displayName: displayName.trim() });
      } else {
        await signInWithEmail(email.trim(), password);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to authenticate this account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAccept = async () => {
    if (!token || !firebaseUser) return;
    setSubmitting(true);
    try {
      await apiRequest<{ accepted: boolean }>('/team/accept-invite', {
        method: 'POST',
        body: JSON.stringify({ token }),
      });
      await refreshClaims();
      toast.success('Invitation accepted. You can now access your assigned project.');
      navigate('/team', { replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Invitation could not be accepted.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-2 flex flex-col justify-between p-4 sm:p-8">
      <div className="flex items-center justify-between max-w-5xl w-full mx-auto">
        <BrandLogo />
        <ThemeToggle />
      </div>

      <div className="mx-auto w-full max-w-md my-8">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Accept Team Invitation</CardTitle>
            <CardDescription>
              Sign in or create an account using the email address that received this invitation.
              Invitation links are single-use and expire after 7 days.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!token ? (
              <p role="alert" className="text-sm text-destructive">
                This invitation link is invalid or expired.
              </p>
            ) : firebaseUser ? (
              <>
                <p className="text-sm text-muted-foreground">
                  Signed in as <strong>{firebaseUser.email}</strong>. The server will verify this
                  matches the invited address before activating membership.
                </p>
                <Button className="w-full" disabled={submitting || !isConfigured} onClick={() => void handleAccept()}>
                  Accept Invitation
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={submitting}
                  onClick={() => void signOut()}
                >
                  Sign out and use a different account
                </Button>
              </>
            ) : (
              <>
                <form onSubmit={handleAccountSubmit} className="space-y-4">
                  {mode === 'register' && (
                    <div className="space-y-1.5">
                      <Label htmlFor="invite-name">Full Name</Label>
                      <Input
                        id="invite-name"
                        autoComplete="name"
                        required
                        value={displayName}
                        onChange={(event) => setDisplayName(event.target.value)}
                      />
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Label htmlFor="invite-email">Invited Email</Label>
                    <Input
                      id="invite-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="invite-password">Password</Label>
                    <Input
                      id="invite-password"
                      type="password"
                      autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                      minLength={mode === 'register' ? 8 : undefined}
                      required
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                    />
                  </div>
                  {mode === 'register' && (
                    <div className="space-y-1.5">
                      <Label htmlFor="invite-confirm-password">Confirm Password</Label>
                      <Input
                        id="invite-confirm-password"
                        type="password"
                        autoComplete="new-password"
                        minLength={8}
                        required
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                      />
                    </div>
                  )}
                  <Button type="submit" className="w-full" disabled={submitting || !isConfigured}>
                    {mode === 'register' ? 'Create Account' : 'Sign In'}
                  </Button>
                </form>
                <p className="text-center text-xs text-muted-foreground">
                  {mode === 'register' ? 'Already registered?' : 'Need an account?'}{' '}
                  <button
                    type="button"
                    className="font-bold text-brand hover:underline"
                    onClick={() => setMode(mode === 'register' ? 'sign-in' : 'register')}
                  >
                    {mode === 'register' ? 'Sign in' : 'Create one'}
                  </button>
                </p>
                <p className="text-center text-xs text-muted-foreground">
                  <Link to="/login" className="hover:underline">
                    Go to sign in
                  </Link>
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

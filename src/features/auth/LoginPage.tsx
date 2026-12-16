import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function LoginPage() {
  const { signInWithEmail, signInWithGoogle, isConfigured } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setSubmitting(true);
    try {
      await signInWithEmail(email.trim(), password);
      toast.success('Signed in to BuildMore Builder Panel');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setSubmitting(true);
    try {
      await signInWithGoogle();
      toast.success('Signed in with Google');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-2 flex flex-col justify-between p-4 sm:p-8">
      <div className="flex items-center justify-between max-w-5xl w-full mx-auto">
        <BrandLogo />
        <div className="flex items-center gap-3">
          <a
            href="https://www.buildmore.in/"
            target="_blank"
            rel="noreferrer"
            className="text-xs font-semibold text-ink-2 hover:text-brand"
          >
            Back to buildmore.in
          </a>
          <ThemeToggle />
        </div>
      </div>

      <div className="mx-auto w-full max-w-md my-8">
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Builder Panel Sign In</CardTitle>
            <CardDescription>
              Access your construction projects, BOQ material lists, quotations, and orders.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!isConfigured && (
              <div className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-amber-500/30 bg-[var(--warning-soft)] p-3 text-xs text-[var(--warning)]">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Firebase client environment variables are not configured yet. Copy{' '}
                  <code>.env.example</code> to <code>.env</code> and add your Firebase &amp; Supabase
                  project keys.
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Business Email</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-brand hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <Input
                  id="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <Button type="submit" className="w-full" disabled={submitting || !isConfigured}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                Sign In
              </Button>
            </form>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">Or continue with</span>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={submitting || !isConfigured}
              onClick={handleGoogle}
            >
              Continue with Google
            </Button>

            <p className="text-center text-xs text-muted-foreground">
              New builder or contractor?{' '}
              <Link to="/register" className="font-bold text-brand hover:underline">
                Create a Builder Account
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        BuildMore Builder Management Portal · Bengaluru, Karnataka
      </p>
    </div>
  );
}

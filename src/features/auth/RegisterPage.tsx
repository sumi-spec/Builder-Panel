import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { INDIAN_PHONE_REGEX } from '@/utils/validators';

export function RegisterPage() {
  const { registerWithEmail, isConfigured } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }
    if (phone && !INDIAN_PHONE_REGEX.test(phone.trim())) {
      toast.error('Enter a valid 10-digit Indian mobile number.');
      return;
    }

    setSubmitting(true);
    try {
      await registerWithEmail({
        email: email.trim(),
        password,
        displayName: displayName.trim(),
        phone: phone.trim(),
      });
      toast.success('Account created! Please check your email to verify your address.');
      navigate('/profile', { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Registration failed');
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
            <CardTitle className="text-xl">Register Builder Account</CardTitle>
            <CardDescription>
              Create your account to complete business KYC, manage projects, and request trade quotes.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!isConfigured && (
              <div className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-amber-500/30 bg-[var(--warning-soft)] p-3 text-xs text-[var(--warning)]">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Firebase Web App keys (<code>VITE_FIREBASE_API_KEY</code> and{' '}
                  <code>VITE_FIREBASE_APP_ID</code>) are missing in <code>.env</code>. Add your{' '}
                  <code>builder-panel</code> Web App config and restart Vite to enable registration.
                </span>
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="displayName">Full Name</Label>
                <Input
                  id="displayName"
                  required
                  placeholder="Rajesh Sharma"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-email">Business Email</Label>
                <Input
                  id="reg-email"
                  type="email"
                  required
                  placeholder="rajesh@sharmabuilders.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone">Mobile Number (India)</Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-password">Password</Label>
                  <Input
                    id="reg-password"
                    type="password"
                    required
                    minLength={8}
                    placeholder="Min 8 chars"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="confirm-password">Confirm Password</Label>
                  <Input
                    id="confirm-password"
                    type="password"
                    required
                    placeholder="Repeat password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={submitting || !isConfigured}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                Create Builder Account
              </Button>

              <p className="text-center text-xs text-muted-foreground">
                Already registered?{' '}
                <Link to="/login" className="font-bold text-brand hover:underline">
                  Sign In
                </Link>
              </p>
            </form>
          </CardContent>
        </Card>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        BuildMore Builder Management Portal
      </p>
    </div>
  );
}

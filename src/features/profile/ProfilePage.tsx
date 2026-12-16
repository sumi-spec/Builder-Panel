import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { apiRequest } from '@/lib/apiClient';
import {
  getBuilderById,
  upsertBuilderProfile,
} from '@/services/firestore/buildersService';
import { builderProfileSchema } from '@/utils/validators';
import type { BuilderProfile } from '@/types/domain';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function ProfilePage() {
  const { firebaseUser, userProfile, builderProfile, resendVerification, refreshClaims } = useAuth();
  const [saving, setSaving] = useState(false);
  const [savedBuilderProfile, setSavedBuilderProfile] = useState<BuilderProfile | null>(null);
  const activeBuilderProfile = savedBuilderProfile ?? builderProfile;

  const [form, setForm] = useState({
    companyName: '',
    ownerName: '',
    businessAddress: '',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '',
    gstNumber: '',
    panNumber: '',
    phone: '',
    email: '',
  });

  useEffect(() => {
    if (builderProfile) {
      setSavedBuilderProfile(builderProfile);
      setForm({
        companyName: builderProfile.companyName || '',
        ownerName: builderProfile.ownerName || '',
        businessAddress: builderProfile.businessAddress || '',
        city: builderProfile.city || 'Bengaluru',
        state: builderProfile.state || 'Karnataka',
        pincode: builderProfile.pincode || '',
        gstNumber: builderProfile.gstNumber || '',
        panNumber: builderProfile.panNumber || '',
        phone: builderProfile.phone || '',
        email: builderProfile.email || '',
      });
    } else if (firebaseUser) {
      setForm((prev) => ({
        ...prev,
        ownerName: userProfile?.displayName || prev.ownerName,
        email: firebaseUser.email || prev.email,
        phone: userProfile?.phone || prev.phone,
      }));
    }
  }, [builderProfile, firebaseUser, userProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const parsed = builderProfileSchema.safeParse(form);
    if (!parsed.success) {
      toast.error(parsed.error.errors[0]?.message || 'Check highlighted business fields.');
      return;
    }

    setSaving(true);
    try {
      const savedBuilderId = await upsertBuilderProfile({
        ownerUid: firebaseUser.uid,
        existingBuilderId: activeBuilderProfile?.id,
        payload: parsed.data,
      });
      const savedProfile = await getBuilderById(savedBuilderId);
      if (!savedProfile) {
        throw new Error('Profile was saved, but could not be reloaded. Refresh and try again.');
      }
      setSavedBuilderProfile(savedProfile);
      await refreshClaims().catch(() => undefined);
      toast.success('Builder business profile saved.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitForVerification = async () => {
    if (!activeBuilderProfile) return;
    try {
      await apiRequest('/builders/kyc', {
        method: 'POST',
        body: JSON.stringify({
          builderId: activeBuilderProfile.id,
          gstNumber: form.gstNumber.trim().toUpperCase(),
          panNumber: form.panNumber.trim().toUpperCase(),
        }),
      });
      setSavedBuilderProfile((prev) =>
        prev ? { ...prev, verificationStatus: 'under_review' } : prev,
      );
      toast.success('KYC submitted for BuildMore Admin review.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'KYC submission failed');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Builder Profile & Verification"
        description="Manage your company details, GSTIN, PAN, and business verification status."
        actions={
          activeBuilderProfile && <StatusBadge status={activeBuilderProfile.verificationStatus} />
        }
      />

      {firebaseUser && !firebaseUser.emailVerified && (
        <Card className="border-amber-500/30 bg-[var(--warning-soft)]">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
            <div className="flex items-center gap-2 text-[var(--warning)] font-semibold">
              <ShieldAlert className="h-4 w-4" />
              <span>Your email ({firebaseUser.email}) is not verified yet.</span>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                void resendVerification()
                  .then(() => toast.success('Verification email sent.'))
                  .catch((e) => toast.error(e.message))
              }
            >
              Resend Verification Email
            </Button>
          </CardContent>
        </Card>
      )}

      {activeBuilderProfile?.verificationStatus === 'rejected' && activeBuilderProfile.rejectionReason && (
        <Card className="border-red-500/30 bg-[var(--danger-soft)]">
          <CardContent className="p-4 text-sm text-[var(--danger)]">
            <strong>KYC Rejection Reason:</strong> {activeBuilderProfile.rejectionReason}
          </CardContent>
        </Card>
      )}

      <Card className="w-full">
        <CardHeader>
          <CardTitle>Company & Statutory Details</CardTitle>
          <CardDescription>
            Used for GST invoices, quotation headers, and BuildMore trade credit verification.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Company / Firm Name</Label>
              <Input
                required
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                placeholder="Apex Civil & Interiors Pvt Ltd"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Owner / Authorized Signatory</Label>
              <Input
                required
                value={form.ownerName}
                onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Registered Business Address</Label>
              <Input
                required
                value={form.businessAddress}
                onChange={(e) => setForm({ ...form, businessAddress: e.target.value })}
                placeholder="Indiranagar 100ft Road, Bengaluru"
              />
            </div>
            <div className="space-y-1.5">
              <Label>City</Label>
              <Input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>State</Label>
              <Input required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Pincode</Label>
              <Input
                required
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                placeholder="560038"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Contact Phone</Label>
              <Input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="9876543210"
              />
            </div>
            <div className="space-y-1.5">
              <Label>GSTIN (15 chars)</Label>
              <Input
                required
                value={form.gstNumber}
                onChange={(e) => setForm({ ...form, gstNumber: e.target.value.toUpperCase() })}
                placeholder="29ABCDE1234F1Z5"
              />
            </div>
            <div className="space-y-1.5">
              <Label>PAN Number (10 chars)</Label>
              <Input
                required
                value={form.panNumber}
                onChange={(e) => setForm({ ...form, panNumber: e.target.value.toUpperCase() })}
                placeholder="ABCDE1234F"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Business Email</Label>
              <Input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2 flex flex-wrap gap-3 pt-2">
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Business Profile
              </Button>
              {activeBuilderProfile && activeBuilderProfile.verificationStatus === 'pending' && (
                <Button type="button" variant="soft" onClick={() => void handleSubmitForVerification()}>
                  <CheckCircle2 className="h-4 w-4" /> Submit KYC for Verification
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

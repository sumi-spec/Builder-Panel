import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Firebase Security Configuration', () => {
  it('prevents client privilege escalation and immutable log edits in firestore.rules', () => {
    const rules = fs.readFileSync(
      path.resolve(__dirname, '../firebase/firestore.rules'),
      'utf8',
    );
    expect(rules).toContain("request.resource.data.role in ['builder_owner', 'viewer']");
    expect(rules).toContain("areImmutableFieldsUnchanged(['role', 'builderId', 'emailVerified'])");
    expect(rules).toContain('allow update, delete: if false;');
    expect(rules).toContain("request.resource.data.verificationStatus in ['pending', 'under_review']");
    expect(rules).toContain('function isRecentOrValidDateString(time)');
    expect(rules).toContain('resource.data.ownerUid == request.auth.uid');
    expect(rules).toContain('match /auditLogs/{logId}');
    expect(rules).toContain('allow read: if isAdmin();');
    expect(rules).toContain('match /teamInvitations/{invitationId}');
    expect(rules).toContain('allow read, write: if false;');
    expect(rules).toContain('function isActiveProjectMember(projectId)');
    expect(rules).toContain('// Membership creation and activation are performed by trusted Functions.');
    expect(rules).toContain('areImmutableFieldsUnchanged([\n                         \'id\', \'projectId\', \'builderId\', \'createdAt\',\n                         \'userUid\', \'email\', \'inviteStatus\'');
  });

  it('does not expose private server keys in frontend .env.example', () => {
    const envExample = fs.readFileSync(path.resolve(__dirname, '../.env.example'), 'utf8');
    expect(envExample).not.toContain('SERVICE_ROLE');
    expect(envExample).not.toContain('OPENAI_API_KEY');
  });
});

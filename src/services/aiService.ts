import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { apiRequest } from '@/lib/apiClient';
import type { AIMessage, AIThread } from '@/types/domain';

export async function listAIThreads(userUid: string): Promise<AIThread[]> {
  if (!db) return [];
  const q = query(
    collection(db, 'aiThreads'),
    where('userUid', '==', userUid),
    orderBy('updatedAt', 'desc'),
    limit(20),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as AIThread), id: d.id }));
}

export async function listAIMessages(threadId: string): Promise<AIMessage[]> {
  if (!db) return [];
  const q = query(collection(db, 'aiThreads', threadId, 'messages'), orderBy('createdAt', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as AIMessage), id: d.id }));
}

export async function sendAIChatMessage(params: {
  message: string;
  projectId?: string;
  threadId?: string;
}) {
  return apiRequest<{
    threadId: string;
    reply: string;
    citedProducts: Array<{ id: string; name: string; tradePrice: number }>;
  }>('/ai/chat', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function analyzeDocumentWithAI(params: {
  documentId: string;
  textContent: string;
}) {
  return apiRequest<{
    summary: string;
    extractedMaterials: Array<{
      itemName: string;
      estimatedQuantity: string;
      unit: string;
      notes?: string;
    }>;
  }>('/ai/analyze-document', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

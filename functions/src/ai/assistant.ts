import OpenAI from 'openai';
import { adminDb } from '../utils/firebaseAdmin.js';

function getOpenAIClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not configured in Cloud Functions.');
  }
  return new OpenAI({ apiKey });
}

interface CatalogDoc extends Record<string, unknown> {
  id: string;
  sku?: string;
  name?: string;
  brand?: string;
  category?: string;
  subcategory?: string;
  unit?: string;
  tradePrice?: number;
  gstRate?: number;
  inStock?: boolean;
}

export async function searchGroundedCatalog(queryText: string, category?: string): Promise<CatalogDoc[]> {
  const col = adminDb.collection('materials');
  const snap = category
    ? await col.where('category', '==', category).limit(40).get()
    : await col.where('isActive', '==', true).limit(60).get();

  const terms = queryText
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 2);

  const docs: CatalogDoc[] = snap.docs.map((d) => ({
    ...(d.data() as Record<string, unknown>),
    id: d.id,
  }));
  if (terms.length === 0) return docs.slice(0, 10);

  const scored = docs
    .map((item) => {
      const hay = `${item.name ?? ''} ${item.brand ?? ''} ${item.category ?? ''} ${item.subcategory ?? ''}`.toLowerCase();
      const score = terms.reduce((acc, term) => (hay.includes(term) ? acc + 1 : acc), 0);
      return { item, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
    .map((x) => x.item);

  return scored.length > 0 ? scored : docs.slice(0, 8);
}

export async function runBuilderAIChat(params: {
  builderId: string | null;
  projectId?: string;
  userUid: string;
  threadId?: string;
  message: string;
}): Promise<{ threadId: string; reply: string; citedProducts: Array<{ id: string; name: string; tradePrice: number }> }> {
  const openai = getOpenAIClient();
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

  let projectContextText = 'No specific project selected.';
  if (params.projectId && params.builderId) {
    const pSnap = await adminDb.collection('projects').doc(params.projectId).get();
    if (pSnap.exists && pSnap.data()?.builderId === params.builderId) {
      const p = pSnap.data()!;
      projectContextText = `Project: ${p.name} (${p.projectType}, ${p.location}), Status: ${p.status}, Budget: INR ${p.budgetAmount}, Progress: ${p.progressPercent}%.`;
    }
  }

  const catalogMatches = await searchGroundedCatalog(params.message);
  const catalogContext = catalogMatches
    .map(
      (m) =>
        `- [${m.sku ?? m.id}] ${m.name} | Brand: ${m.brand} | Category: ${m.category} | Trade Price: INR ${m.tradePrice}/${m.unit} | GST: ${m.gstRate}% | In Stock: ${m.inStock}`,
    )
    .join('\n');

  const threadRef = params.threadId
    ? adminDb.collection('aiThreads').doc(params.threadId)
    : adminDb.collection('aiThreads').doc();

  const now = new Date().toISOString();
  if (!params.threadId) {
    await threadRef.set({
      id: threadRef.id,
      builderId: params.builderId,
      projectId: params.projectId ?? null,
      userUid: params.userUid,
      title: params.message.slice(0, 60),
      createdAt: now,
      updatedAt: now,
    });
  } else {
    const existingThread = await threadRef.get();
    if (!existingThread.exists || existingThread.data()?.userUid !== params.userUid) {
      throw new Error('AI thread not found or access denied.');
    }
  }

  const historySnap = await threadRef
    .collection('messages')
    .orderBy('createdAt', 'desc')
    .limit(10)
    .get();
  const history = historySnap.docs
    .reverse()
    .map((d) => ({
      role: d.data().role as 'user' | 'assistant',
      content: String(d.data().content),
    }));

  const systemPrompt = [
    'You are the BuildMore AI Construction Assistant inside the BuildMore Builder Panel (Bengaluru, India).',
    'Rules:',
    '1. Ground ALL product recommendations and prices ONLY in the BuildMore Catalog Context provided below. Do not invent SKUs or prices.',
    '2. Mark all quantity and budget estimates clearly as APPROXIMATE and explicitly ask the builder for missing site dimensions, grades, or assumptions.',
    '3. Keep responses concise, structured with bullet points, and practical for contractors, civil engineers, and architects.',
    '',
    `Active Project Context: ${projectContextText}`,
    '',
    'BuildMore Catalog Context:',
    catalogContext || 'No matching catalog records found; state this clearly and suggest browsing the catalog or requesting a custom quote.',
  ].join('\n');

  const completion = await openai.chat.completions.create({
    model,
    temperature: 0.3,
    messages: [
      { role: 'system', content: systemPrompt },
      ...history,
      { role: 'user', content: params.message },
    ],
  });

  const reply = completion.choices[0]?.message?.content?.trim() || 'Unable to generate a response.';

  const msgCol = threadRef.collection('messages');
  await msgCol.add({ role: 'user', content: params.message, createdAt: now });
  await msgCol.add({
    role: 'assistant',
    content: reply,
    createdAt: new Date().toISOString(),
  });
  await threadRef.update({ updatedAt: new Date().toISOString() });

  return {
    threadId: threadRef.id,
    reply,
    citedProducts: catalogMatches.slice(0, 5).map((m) => ({
      id: String(m.id),
      name: String(m.name ?? ''),
      tradePrice: Number(m.tradePrice ?? 0),
    })),
  };
}

export async function analyzeProjectDocumentContent(params: {
  fileName: string;
  rawText: string;
}): Promise<{
  summary: string;
  extractedMaterials: Array<{ itemName: string; estimatedQuantity: string; unit: string; notes?: string }>;
}> {
  const openai = getOpenAIClient();
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

  const completion = await openai.chat.completions.create({
    model,
    temperature: 0.1,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content:
          'Extract a concise construction document summary and any material line items as JSON: { "summary": string, "extractedMaterials": [{ "itemName": string, "estimatedQuantity": string, "unit": string, "notes": string }] }.',
      },
      {
        role: 'user',
        content: `Document: ${params.fileName}\n\nContent:\n${params.rawText.slice(0, 12000)}`,
      },
    ],
  });

  const text = completion.choices[0]?.message?.content || '{}';
  const parsed = JSON.parse(text) as {
    summary?: string;
    extractedMaterials?: Array<{ itemName: string; estimatedQuantity: string; unit: string; notes?: string }>;
  };

  return {
    summary: parsed.summary || 'Document analyzed.',
    extractedMaterials: Array.isArray(parsed.extractedMaterials) ? parsed.extractedMaterials : [],
  };
}

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, FileSearch, Loader2, MessageSquarePlus, Send, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { listProjectsByBuilder } from '@/services/firestore/projectsService';
import { listProjectDocuments } from '@/services/firestore/documentsService';
import {
  analyzeDocumentWithAI,
  listAIMessages,
  listAIThreads,
  sendAIChatMessage,
} from '@/services/aiService';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { formatINR } from '@/utils/formatters';

const QUICK_PROMPTS = [
  'Suggest cement & TMT steel options from the catalog for a G+2 residential slab.',
  'Compare available vitrified tile options and estimate boxes for 1,200 sq.ft (approx).',
  'Help me break down an approximate material budget for a 2,400 sq.ft Bengaluru duplex.',
];

export function AIAssistantPage() {
  const { firebaseUser, userProfile } = useAuth();
  const builderId = userProfile?.builderId ?? '';
  const queryClient = useQueryClient();

  const [selectedProjectId, setSelectedProjectId] = useState<string>('none');
  const [activeThreadId, setActiveThreadId] = useState<string | undefined>(undefined);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [citedProducts, setCitedProducts] = useState<
    Array<{ id: string; name: string; tradePrice: number }>
  >([]);

  // Document analyzer state
  const [selectedDocId, setSelectedDocId] = useState('');
  const [docText, setDocText] = useState('');
  const [analyzingDoc, setAnalyzingDoc] = useState(false);
  const [docAnalysis, setDocAnalysis] = useState<{
    summary: string;
    extractedMaterials: Array<{ itemName: string; estimatedQuantity: string; unit: string; notes?: string }>;
  } | null>(null);

  const { data: projects = [] } = useQuery({
    queryKey: ['projects', builderId],
    queryFn: () => listProjectsByBuilder(builderId),
    enabled: Boolean(builderId),
  });

  const { data: documents = [] } = useQuery({
    queryKey: ['documents', builderId],
    queryFn: () => listProjectDocuments(builderId),
    enabled: Boolean(builderId),
  });

  const { data: threads = [] } = useQuery({
    queryKey: ['ai-threads', firebaseUser?.uid],
    queryFn: () => listAIThreads(firebaseUser!.uid),
    enabled: Boolean(firebaseUser?.uid),
  });

  const { data: messages = [], isFetching: loadingMessages } = useQuery({
    queryKey: ['ai-messages', activeThreadId],
    queryFn: () => listAIMessages(activeThreadId!),
    enabled: Boolean(activeThreadId),
  });

  const handleSend = async (e?: React.FormEvent, overridePrompt?: string) => {
    e?.preventDefault();
    const prompt = (overridePrompt ?? input).trim();
    if (!prompt) return;

    setSending(true);
    try {
      const res = await sendAIChatMessage({
        message: prompt,
        projectId: selectedProjectId !== 'none' ? selectedProjectId : undefined,
        threadId: activeThreadId,
      });
      setActiveThreadId(res.threadId);
      setCitedProducts(res.citedProducts);
      if (!overridePrompt) setInput('');
      await queryClient.invalidateQueries({ queryKey: ['ai-threads', firebaseUser?.uid] });
      await queryClient.invalidateQueries({ queryKey: ['ai-messages', res.threadId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'AI request failed');
    } finally {
      setSending(false);
    }
  };

  const handleAnalyzeDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDocId || docText.trim().length < 10) {
      toast.error('Select a project document and paste text/BOQ excerpt (min 10 chars).');
      return;
    }
    setAnalyzingDoc(true);
    try {
      const result = await analyzeDocumentWithAI({
        documentId: selectedDocId,
        textContent: docText.trim(),
      });
      setDocAnalysis(result);
      toast.success('Document analyzed and summary saved.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Document analysis failed');
    } finally {
      setAnalyzingDoc(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Builder Assistant"
        description="Catalog-grounded construction advisor, approximate budget estimator, and project document extractor."
      />

      <Tabs defaultValue="chat">
        <TabsList>
          <TabsTrigger value="chat">Project AI Chat</TabsTrigger>
          <TabsTrigger value="documents">Document Analyzer</TabsTrigger>
        </TabsList>

        <TabsContent value="chat">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Sidebar: Context & History */}
            <Card className="lg:col-span-4 h-fit">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle>Conversations</CardTitle>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setActiveThreadId(undefined);
                      setCitedProducts([]);
                    }}
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" /> New
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Project Context</Label>
                  <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                    <SelectTrigger>
                      <SelectValue placeholder="All projects" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">General (No Project Selected)</SelectItem>
                      {projects.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Recent Threads</Label>
                  {threads.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No AI conversations yet.</p>
                  ) : (
                    <div className="space-y-1 max-h-64 overflow-y-auto">
                      {threads.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setActiveThreadId(t.id)}
                          className={`w-full rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                            activeThreadId === t.id
                              ? 'bg-brand-soft text-brand-ink'
                              : 'hover:bg-surface-2 text-ink-2'
                          }`}
                        >
                          <p className="truncate font-semibold">{t.title}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {citedProducts.length > 0 && (
                  <div className="space-y-1.5 border-t border-border pt-3">
                    <Label>Catalog Grounding</Label>
                    <div className="space-y-1.5">
                      {citedProducts.map((p) => (
                        <div key={p.id} className="flex items-center justify-between text-xs rounded-md bg-surface-2 p-2">
                          <span className="truncate font-medium text-ink">{p.name}</span>
                          <Badge variant="secondary">{formatINR(p.tradePrice)}</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Chat Panel */}
            <Card className="lg:col-span-8 flex flex-col min-h-[540px]">
              <CardHeader className="border-b border-border pb-3">
                <CardTitle className="flex items-center gap-2">
                  <Bot className="h-5 w-5 text-brand" /> BuildMore AI Construction Advisor
                </CardTitle>
                <CardDescription>
                  Server-side LLM grounded in BuildMore catalog prices. Quantity and cost estimates are approximate.
                </CardDescription>
              </CardHeader>

              <CardContent className="flex-1 flex flex-col justify-between p-4 gap-4">
                <div className="flex-1 space-y-3 overflow-y-auto max-h-[380px] pr-1">
                  {!activeThreadId && messages.length === 0 && (
                    <div className="space-y-3 py-6">
                      <p className="text-sm text-muted-foreground">
                        Ask about construction workflows, material specs, approximate budgets, or catalog alternatives:
                      </p>
                      <div className="grid gap-2">
                        {QUICK_PROMPTS.map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => void handleSend(undefined, q)}
                            className="flex items-center gap-2 rounded-lg border border-border bg-surface-2 p-3 text-left text-xs font-medium text-ink-2 hover:border-brand-line hover:text-brand-ink transition-colors"
                          >
                            <Sparkles className="h-4 w-4 shrink-0 text-brand" />
                            <span>{q}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {loadingMessages && <p className="text-xs text-muted-foreground">Loading messages...</p>}

                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap ${
                          m.role === 'user'
                            ? 'bg-brand text-white'
                            : 'bg-surface-2 text-ink border border-border'
                        }`}
                      >
                        {m.content}
                      </div>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleSend} className="flex gap-2 border-t border-border pt-3">
                  <Textarea
                    rows={2}
                    placeholder="Ask about cement grades, tile coverage, project budgeting, or material specs..."
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    className="min-h-[54px] resize-none"
                  />
                  <Button type="submit" disabled={sending || !input.trim()} className="self-end">
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="documents">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileSearch className="h-4 w-4 text-brand" /> Extract BOQ & Summary
                </CardTitle>
                <CardDescription>
                  Select an uploaded project document (checked against your builder permissions) and paste its specification or BOQ text.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAnalyzeDocument} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label>Permitted Project Document</Label>
                    <Select value={selectedDocId} onValueChange={setSelectedDocId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose uploaded document..." />
                      </SelectTrigger>
                      <SelectContent>
                        {documents.map((d) => (
                          <SelectItem key={d.id} value={d.id}>
                            {d.fileName} ({d.folder})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Document Text / Specification Excerpt</Label>
                    <Textarea
                      rows={6}
                      placeholder="Paste specification notes, BOQ table text, or structural schedule..."
                      value={docText}
                      onChange={(e) => setDocText(e.target.value)}
                    />
                  </div>
                  <Button type="submit" disabled={analyzingDoc || !selectedDocId}>
                    {analyzingDoc && <Loader2 className="h-4 w-4 animate-spin" />}
                    Analyze & Extract Materials
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Analysis Output</CardTitle>
              </CardHeader>
              <CardContent>
                {!docAnalysis ? (
                  <p className="text-sm text-muted-foreground">
                    Run an analysis to view the executive summary and extracted material requirements.
                  </p>
                ) : (
                  <div className="space-y-4 text-sm">
                    <div className="rounded-lg bg-surface-2 p-3">
                      <p className="text-xs font-bold uppercase text-muted-foreground">Summary</p>
                      <p className="mt-1 text-ink">{docAnalysis.summary}</p>
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase text-muted-foreground mb-2">
                        Extracted Material Line Items
                      </p>
                      {docAnalysis.extractedMaterials.length === 0 ? (
                        <p className="text-xs text-muted-foreground">No structured material lines detected.</p>
                      ) : (
                        <ul className="space-y-2">
                          {docAnalysis.extractedMaterials.map((item, idx) => (
                            <li key={idx} className="rounded-md border border-border p-2.5 flex items-center justify-between">
                              <div>
                                <p className="font-semibold text-ink">{item.itemName}</p>
                                {item.notes && <p className="text-xs text-muted-foreground">{item.notes}</p>}
                              </div>
                              <Badge variant="default">
                                {item.estimatedQuantity} {item.unit}
                              </Badge>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

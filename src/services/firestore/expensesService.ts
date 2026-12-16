import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Expense, ExpenseCategory, Project } from '@/types/domain';

export interface ProjectBudgetRow {
  project_id: string;
  project_name: string;
  budget_amount: number;
  actual_spent: number;
  utilization_percent: number;
}

function requireDb() {
  if (!db) throw new Error('Firestore is not configured.');
  return db;
}

export async function listExpenses(
  builderId: string,
  projectId?: string,
): Promise<Expense[]> {
  const filters = [where('builderId', '==', builderId)];
  if (projectId) filters.push(where('projectId', '==', projectId));
  const q = query(collection(requireDb(), 'expenses'), ...filters, orderBy('expenseDate', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((expense) => ({ ...(expense.data() as Expense), id: expense.id }));
}

export async function createExpense(params: {
  firestoreBuilderId: string;
  firestoreProjectId: string;
  category: ExpenseCategory;
  vendorName: string;
  description: string;
  amount: number;
  expenseDate: string;
  createdByUid: string;
}): Promise<void> {
  const firestore = requireDb();
  const projectRef = doc(firestore, 'projects', params.firestoreProjectId);
  const projectSnap = await getDoc(projectRef);
  if (!projectSnap.exists() || projectSnap.data().builderId !== params.firestoreBuilderId) {
    throw new Error('The selected project was not found in this builder account.');
  }

  const expenseRef = doc(collection(firestore, 'expenses'));
  await setDoc(expenseRef, {
    id: expenseRef.id,
    builderId: params.firestoreBuilderId,
    projectId: params.firestoreProjectId,
    projectName: String(projectSnap.data().name),
    category: params.category,
    vendorName: params.vendorName.trim(),
    description: params.description.trim(),
    amount: params.amount,
    expenseDate: params.expenseDate,
    createdByUid: params.createdByUid,
    createdAt: new Date().toISOString(),
  });
}

export async function deleteExpense(expenseId: string): Promise<void> {
  await deleteDoc(doc(requireDb(), 'expenses', expenseId));
}

export async function fetchProjectBudgetSummary(
  builderId: string,
): Promise<ProjectBudgetRow[]> {
  const firestore = requireDb();
  const [projectSnap, expenseSnap] = await Promise.all([
    getDocs(query(collection(firestore, 'projects'), where('builderId', '==', builderId))),
    getDocs(query(collection(firestore, 'expenses'), where('builderId', '==', builderId))),
  ]);
  const spentByProject = new Map<string, number>();
  for (const expense of expenseSnap.docs) {
    const data = expense.data();
    spentByProject.set(
      data.projectId,
      (spentByProject.get(data.projectId) ?? 0) + Number(data.amount),
    );
  }

  return projectSnap.docs.map((project) => {
    const data = project.data() as Project;
    const actualSpent = spentByProject.get(project.id) ?? 0;
    return {
      project_id: project.id,
      project_name: data.name,
      budget_amount: data.budgetAmount,
      actual_spent: actualSpent,
      utilization_percent:
        data.budgetAmount > 0 ? Number(((actualSpent / data.budgetAmount) * 100).toFixed(1)) : 0,
    };
  });
}

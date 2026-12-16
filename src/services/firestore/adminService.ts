import { apiRequest } from '@/lib/apiClient';
import type { VerificationStatus } from '@/types/domain';

export {
  listAllOrdersAdmin,
  listAllQuotationsAdmin,
  priceQuotationAdmin,
  updateOrderAdmin,
} from '@/services/firestore/commerceService';

export async function verifyBuilderAdmin(
  builderId: string,
  status: Extract<VerificationStatus, 'verified' | 'rejected' | 'under_review'>,
  rejectionReason?: string,
): Promise<void> {
  await apiRequest(`/admin/builders/${builderId}/verify`, {
    method: 'POST',
    body: JSON.stringify({ status, rejectionReason }),
  });
}

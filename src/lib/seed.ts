import { apiRequest } from './api';

export async function seedSampleBusinessData(_uid?: string) {
  await apiRequest<{ ok: boolean }>('/api/seed', {
    method: 'POST',
  });
}

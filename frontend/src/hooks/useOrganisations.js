import { useQuery } from '@tanstack/react-query';
import { organisationsApi } from '@/api/organisations';

export function useOrganisations() {
  return useQuery({
    queryKey: ['organisations'],
    queryFn: organisationsApi.list,
    staleTime: Infinity,
  });
}

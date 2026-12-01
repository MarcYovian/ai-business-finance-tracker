import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { accountTypeStorage } from '@/lib/storage';

export const useAccountTypes = (userId?: string) => {
  return useQuery({
    queryKey: ['account_types', userId ?? 'current'],
    queryFn: () => accountTypeStorage.getAll(userId),
    enabled: userId === undefined ? true : !!userId,
  });
};

export const useAddAccountType = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: {
      name: string;
      code?: string;
      icon?: string | null;
      color?: string | null;
      sortOrder?: number;
    }) => accountTypeStorage.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['account_types'] });
      queryClient.invalidateQueries({ queryKey: ['fund_sources'] });
      queryClient.invalidateQueries({ queryKey: ['fundSources'] });
    },
  });
};

export const useUpdateAccountType = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      updates,
    }: {
      id: string;
      updates: {
        name?: string;
        icon?: string | null;
        color?: string | null;
        sortOrder?: number;
      };
    }) => accountTypeStorage.update(id, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['account_types'] });
      queryClient.invalidateQueries({ queryKey: ['fund_sources'] });
      queryClient.invalidateQueries({ queryKey: ['fundSources'] });
    },
  });
};

export const useDeleteAccountType = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => accountTypeStorage.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['account_types'] });
      queryClient.invalidateQueries({ queryKey: ['fund_sources'] });
      queryClient.invalidateQueries({ queryKey: ['fundSources'] });
    },
  });
};

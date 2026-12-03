import { useMutation, type UseMutationOptions } from '@tanstack/react-query';
import { usePermissions, type Operation, type Requirements } from './usePermissions';

/** Recheck at execution time as well as disabling controls (including keyboard and drop actions). */
export function usePermissionMutation<TData, TError = Error, TVariables = void, TContext = unknown>(
  operation: Operation, options: UseMutationOptions<TData, TError, TVariables, TContext>, requirements: Requirements | ((variables: TVariables) => Requirements) = {},
) {
  const { can, reason } = usePermissions();
  return useMutation({ ...options, mutationFn: async (variables, context) => {
    const required = typeof requirements === 'function' ? requirements(variables) : requirements;
    if (!can(operation, required)) throw new Error(reason(operation, required));
    return options.mutationFn!(variables, context);
  } });
}

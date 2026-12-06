import { useContext, type Context } from 'react';

/** Returns the value of the nearest provider of the context. Errors when no provider is above the caller. */
export function useProvided<T>(context: Context<T | null>): T {
  const value = useContext(context);
  if (value === null) throw new Error(`${context.displayName ?? 'A context'} has no provider`);
  return value;
}

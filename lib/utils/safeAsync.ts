export async function safeAsync<T>(fn: () => Promise<T>): Promise<{ success: true; data: T } | { success: false; error: string }> {
   try {
      const data = await fn();
      return { success: true, data };
   } catch (err: any) {
      return {
         success: false,
         error: err instanceof Error ? err.message : (typeof err === "string" ? err : JSON.stringify(err))
      };
   }
}

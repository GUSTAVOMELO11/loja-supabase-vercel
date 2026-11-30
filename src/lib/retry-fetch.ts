/** Repete chamadas de leitura quando a conexão cai por instantes ("Failed to fetch"); outros erros sobem na hora. */
export async function retryOnNetworkError<T>(run: () => Promise<T>, attempts = 3, delayMs = 600): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await run();
    } catch (error) {
      const network = error instanceof TypeError && /fetch|network|load failed/i.test(error.message);
      if (!network || i >= attempts) throw error;
      await new Promise((r) => setTimeout(r, delayMs * i));
    }
  }
}

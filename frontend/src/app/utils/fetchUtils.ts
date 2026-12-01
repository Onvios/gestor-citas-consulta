export async function fetchWithRetry(url: string, options?: RequestInit, maxRetries: number = 3): Promise<Response> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            // credentials: 'include' -> el navegador envía la cookie de sesión aunque la API
            // esté en otro puerto. Va primero para que options pueda cambiarlo si hiciera falta.
            const response = await fetch(url, { credentials: 'include', ...options });
            if (response.ok) {
                return response;
            }
            if (response.status !== 503 && response.status !== 502 && response.status !== 504) {
                return response;
            }
            lastError = new Error(`HTTP ${response.status}`);
        } catch (error) {
            lastError = error instanceof Error ? error : new Error(String(error));
            if (attempt < maxRetries) {
                const delay = Math.min(1000 * Math.pow(2, attempt - 1), 5000);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
    }

    throw lastError || new Error('Fetch failed after retries');
}

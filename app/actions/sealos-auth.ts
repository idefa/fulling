'use server'

export async function authenticateWithSealos(
  sealosToken: string,
  sealosKubeconfig: string
): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}
